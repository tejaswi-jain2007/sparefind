import Groq, { toFile } from "groq-sdk";
import { z } from "zod";

const DEFAULT_VISION_MODEL =
  process.env.GROQ_VISION_MODEL || "meta-llama/llama-4-scout-17b-16e-instruct";
const DEFAULT_TEXT_MODEL =
  process.env.GROQ_TEXT_MODEL || "openai/gpt-oss-120b";
const DEFAULT_WHISPER_MODEL =
  process.env.GROQ_WHISPER_MODEL || "whisper-large-v3-turbo";

export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length > 0);
}

function getGroqClient(): Groq {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured");
  }
  return new Groq({ apiKey });
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("AI response did not contain valid JSON");
  }
}

export const PartIdentificationSchema = z.object({
  partNumber: z.string().default("UNKNOWN"),
  partName: z.string().default("Industrial Spare Part"),
  brand: z.string().nullable().optional(),
  category: z.string().default("General"),
  specs: z.string().nullable().optional(),
  machineHint: z.string().nullable().optional(),
  equivalents: z.array(z.string()).default([]),
  confidence: z.number().min(0).max(1).default(0.75),
  reasoning: z.string().default(""),
});

export type PartIdentificationResult = z.infer<typeof PartIdentificationSchema> & {
  model: string;
  latencyMs: number;
};

export async function identifyPartFromImage(
  imageBase64: string,
  imageMime = "image/jpeg"
): Promise<PartIdentificationResult> {
  const started = Date.now();
  const groq = getGroqClient();
  const dataUrl = imageBase64.startsWith("data:")
    ? imageBase64
    : `data:${imageMime};base64,${imageBase64}`;

  try {
    const completion = await groq.chat.completions.create({
      model: DEFAULT_VISION_MODEL,
      temperature: 0.1,
      max_tokens: 700,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are an expert industrial maintenance engineer and spare-parts cataloguer for Indian MSME factories (bearings, motors, belts, seals, valves, relays, CNC/hydraulic parts). Analyze the photo of a spare part, nameplate, or damaged component and return ONLY valid JSON with keys: partNumber (string, best OEM/standard code or 'UNKNOWN'), partName (string), brand (string|null), category (string), specs (string|null, e.g. dimensions/voltage/rating), machineHint (string|null), equivalents (string[] of 2-5 cross-brand equivalent part numbers like FAG/NSK/NTN/SKF), confidence (0..1 number), reasoning (short 1-sentence explanation).",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Identify this industrial spare part, extract any visible part number or nameplate specs, and suggest cross-brand equivalents.",
            },
            {
              type: "image_url",
              image_url: { url: dataUrl },
            },
          ],
        },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = PartIdentificationSchema.parse(extractJsonObject(raw));
    return {
      ...parsed,
      model: DEFAULT_VISION_MODEL,
      latencyMs: Date.now() - started,
    };
  } catch (visionErr) {
    // Fallback: Tesseract OCR -> Groq Text LLM structured identification
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng");
    const imgBuf = Buffer.from(
      imageBase64.replace(/^data:image\/\w+;base64,/, ""),
      "base64"
    );
    const { data: ocrResult } = await worker.recognize(imgBuf);
    await worker.terminate();

    const ocrText = (ocrResult.text || "").trim();
    if (!ocrText) {
      throw visionErr;
    }

    const completion = await groq.chat.completions.create({
      model: DEFAULT_TEXT_MODEL,
      temperature: 0.1,
      max_tokens: 700,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are an expert industrial spare-parts engineer. Given OCR text read from a spare part, label, or nameplate, return ONLY valid JSON with keys: partNumber (string or 'UNKNOWN'), partName (string), brand (string|null), category (string), specs (string|null), machineHint (string|null), equivalents (string[] of 2-5 cross-brand equivalents), confidence (0..1 number), reasoning (short 1-sentence explanation).",
        },
        {
          role: "user",
          content: `OCR text from spare part photo:\n"""${ocrText.slice(0, 1500)}"""`,
        },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = PartIdentificationSchema.parse(extractJsonObject(raw));
    return {
      ...parsed,
      model: `tesseract+${DEFAULT_TEXT_MODEL}`,
      latencyMs: Date.now() - started,
    };
  }
}

const RegisterRowSchema = z.object({
  rawPartNumber: z.string().min(1),
  description: z.string().default(""),
  brand: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  quantity: z.number().int().min(1).max(100000).default(1),
  unitPrice: z.number().nonnegative().nullable().optional(),
  confidence: z.number().min(0).max(1).default(0.85),
});

const RegisterExtractionSchema = z.object({
  items: z.array(RegisterRowSchema).default([]),
});

export async function extractStockRegisterFromImage(
  imageBase64: string,
  imageMime = "image/jpeg"
) {
  const started = Date.now();
  const groq = getGroqClient();
  const dataUrl = imageBase64.startsWith("data:")
    ? imageBase64
    : `data:${imageMime};base64,${imageBase64}`;

  const completion = await groq.chat.completions.create({
    model: DEFAULT_VISION_MODEL,
    temperature: 0.1,
    max_tokens: 1400,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "You are an OCR & inventory digitization AI for industrial spare-parts dealers. Read handwritten stock registers, printed invoices, or shelf labels. Return ONLY valid JSON: { \"items\": [ { \"rawPartNumber\": string, \"description\": string, \"brand\": string|null, \"category\": string|null, \"quantity\": integer>=1, \"unitPrice\": number|null, \"confidence\": number 0..1 } ] }.",
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: "Extract all spare-part inventory rows (part numbers, descriptions, brands, quantities, prices) from this image.",
          },
          {
            type: "image_url",
            image_url: { url: dataUrl },
          },
        ],
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content ?? "{}";
  const parsed = RegisterExtractionSchema.parse(extractJsonObject(raw));
  return {
    items: parsed.items,
    model: DEFAULT_VISION_MODEL,
    latencyMs: Date.now() - started,
  };
}

export const VoiceSosSchema = z.object({
  detectedLanguage: z.string().default("en"),
  machineName: z.string().default(""),
  urgency: z.enum(["BREAKDOWN", "TODAY", "THIS_WEEK"]).default("BREAKDOWN"),
  deliveryAddress: z.string().default(""),
  items: z
    .array(
      z.object({
        rawPartNumber: z.string().min(1),
        description: z.string().default(""),
        quantity: z.number().int().min(1).max(10000).default(1),
      })
    )
    .default([]),
  equivalents: z.array(z.string()).default([]),
  confidence: z.number().min(0).max(1).default(0.8),
});

export async function transcribeAndParseVoiceSos(
  audioBuffer: Buffer,
  filename: string,
  mimeType = "audio/webm"
) {
  const started = Date.now();
  const groq = getGroqClient();

  const file = await toFile(audioBuffer, filename, { type: mimeType });
  const transcription = await groq.audio.transcriptions.create({
    file,
    model: DEFAULT_WHISPER_MODEL,
    response_format: "verbose_json",
    prompt:
      "Industrial spare parts emergency request in English, Hindi, Marathi, Gujarati, or Hinglish. Common terms: bearing, SKF 6205, FAG, V-belt, oil seal, solenoid valve, CNC lathe, MIDC Hingna, Butibori, MIHAN.",
  });

  const transcript = (transcription.text || "").trim();
  const detectedLanguage =
    (transcription as unknown as { language?: string }).language || "auto";

  if (!transcript) {
    throw new Error("Could not transcribe any speech from the audio");
  }

  const completion = await groq.chat.completions.create({
    model: DEFAULT_TEXT_MODEL,
    temperature: 0.1,
    max_tokens: 700,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "You parse factory maintenance voice notes (often in Hindi, Marathi, Gujarati, Hinglish, or English) into a structured emergency spare-parts request. Return ONLY valid JSON with keys: detectedLanguage (string), machineName (string, e.g. 'CNC Lathe #3'), urgency ('BREAKDOWN'|'TODAY'|'THIS_WEEK'), deliveryAddress (string, extract industrial area/gate if mentioned), items (array of { rawPartNumber, description, quantity }), equivalents (string[] of 2-4 cross-brand equivalent part numbers), confidence (0..1).",
      },
      {
        role: "user",
        content: `Transcript (${detectedLanguage}): "${transcript}"`,
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content ?? "{}";
  const parsed = VoiceSosSchema.parse(extractJsonObject(raw));

  return {
    transcript,
    ...parsed,
    detectedLanguage: parsed.detectedLanguage || detectedLanguage,
    whisperModel: DEFAULT_WHISPER_MODEL,
    llmModel: DEFAULT_TEXT_MODEL,
    latencyMs: Date.now() - started,
  };
}

export const EquivalentsResponseSchema = z.object({
  normalizedQuery: z.string().default(""),
  equivalents: z
    .array(
      z.object({
        partNumber: z.string().min(1),
        brand: z.string().default("Generic/OEM"),
        matchReason: z.string().default(""),
        compatibilityScore: z.number().min(0).max(1).default(0.9),
        specs: z.string().nullable().optional(),
      })
    )
    .default([]),
});

export async function findSemanticPartEquivalents(
  rawPartNumber: string,
  description?: string,
  machineName?: string
) {
  const started = Date.now();
  const groq = getGroqClient();

  const completion = await groq.chat.completions.create({
    model: DEFAULT_TEXT_MODEL,
    temperature: 0.1,
    max_tokens: 700,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "You are an industrial spare-parts cross-reference specialist. Given a requested part number/description, return ONLY valid JSON with drop-in or dimensionally compatible equivalent part numbers across major industrial brands (SKF, FAG, NSK, NTN, Timken, Gates, Optibelt, Fenner, Parker, Bosch Rexroth, Schneider, Siemens). Format: { \"normalizedQuery\": string, \"equivalents\": [ { \"partNumber\": string, \"brand\": string, \"matchReason\": string, \"compatibilityScore\": number 0..1, \"specs\": string|null } ] }.",
      },
      {
        role: "user",
        content: `Part: ${rawPartNumber}${description ? ` | Description: ${description}` : ""}${machineName ? ` | Machine: ${machineName}` : ""}`,
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content ?? "{}";
  const parsed = EquivalentsResponseSchema.parse(extractJsonObject(raw));
  return {
    ...parsed,
    model: DEFAULT_TEXT_MODEL,
    latencyMs: Date.now() - started,
  };
}

export const WhatsAppIntentSchema = z.object({
  intent: z
    .enum(["NEW_REQUEST", "STATUS_CHECK", "GREETING", "UNKNOWN"])
    .default("UNKNOWN"),
  rawPartNumber: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  quantity: z.number().int().min(1).max(10000).nullable().optional(),
  machineName: z.string().nullable().optional(),
  urgency: z.enum(["BREAKDOWN", "TODAY", "THIS_WEEK"]).default("BREAKDOWN"),
  deliveryAddress: z.string().nullable().optional(),
  equivalents: z.array(z.string()).default([]),
});

export async function parseWhatsAppIntent(text: string) {
  const started = Date.now();
  const groq = getGroqClient();

  const completion = await groq.chat.completions.create({
    model: DEFAULT_TEXT_MODEL,
    temperature: 0.1,
    max_tokens: 500,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "You are SpareFind's WhatsApp AI dispatcher for Indian industrial zones (MIDC Hingna, Butibori, MIHAN). Parse a buyer's natural message (English, Hindi, Hinglish, Marathi, or Gujarati) into JSON: { \"intent\": \"NEW_REQUEST\"|\"STATUS_CHECK\"|\"GREETING\"|\"UNKNOWN\", \"rawPartNumber\": string|null, \"description\": string|null, \"quantity\": integer|null, \"machineName\": string|null, \"urgency\": \"BREAKDOWN\"|\"TODAY\"|\"THIS_WEEK\", \"deliveryAddress\": string|null, \"equivalents\": string[] }.",
      },
      {
        role: "user",
        content: text,
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content ?? "{}";
  const parsed = WhatsAppIntentSchema.parse(extractJsonObject(raw));
  return {
    ...parsed,
    model: DEFAULT_TEXT_MODEL,
    latencyMs: Date.now() - started,
  };
}
