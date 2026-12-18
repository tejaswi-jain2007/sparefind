import { NextResponse } from "next/server";
import { isGroqConfigured, transcribeAndParseVoiceSos } from "@/lib/groq";

export async function POST(req: Request) {
  if (!isGroqConfigured()) {
    return NextResponse.json(
      {
        error:
          "GROQ_API_KEY is not set. Add it to .env to enable Groq Whisper Voice SOS.",
        aiConfigured: false,
      },
      { status: 503 }
    );
  }

  try {
    const formData = await req.formData();
    const audio = formData.get("audio");

    if (!audio || !(audio instanceof Blob)) {
      return NextResponse.json(
        { error: "Audio file field 'audio' is required" },
        { status: 400 }
      );
    }

    if (audio.size === 0) {
      return NextResponse.json(
        { error: "Recorded audio is empty" },
        { status: 400 }
      );
    }

    const arrayBuffer = await audio.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const filename =
      audio instanceof File && audio.name ? audio.name : "voice-sos.webm";
    const mimeType = audio.type || "audio/webm";

    const result = await transcribeAndParseVoiceSos(buffer, filename, mimeType);

    return NextResponse.json({
      aiConfigured: true,
      engine: "groq-whisper-llm",
      result,
    });
  } catch (err) {
    console.error("AI voice-sos error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to process voice SOS with Groq",
      },
      { status: 500 }
    );
  }
}
