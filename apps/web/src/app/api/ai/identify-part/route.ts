import { NextResponse } from "next/server";
import { z } from "zod";
import { identifyPartFromImage, isGroqConfigured } from "@/lib/groq";

const identifySchema = z.object({
  imageBase64: z.string().min(10, "Image data is required"),
  imageMime: z.string().default("image/jpeg"),
});

export async function POST(req: Request) {
  if (!isGroqConfigured()) {
    return NextResponse.json(
      {
        error: "GROQ_API_KEY is not set. Add it to .env to enable Groq Vision Snap-to-Part.",
        aiConfigured: false,
      },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = identifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid image payload" },
        { status: 400 }
      );
    }

    const result = await identifyPartFromImage(
      parsed.data.imageBase64,
      parsed.data.imageMime
    );

    return NextResponse.json({
      aiConfigured: true,
      engine: "groq-vision",
      result,
    });
  } catch (err) {
    console.error("AI identify-part error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to identify part with Groq Vision",
      },
      { status: 500 }
    );
  }
}
