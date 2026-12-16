import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const waUrl = process.env.WA_SERVICE_URL ?? "http://localhost:3001";
  try {
    const res = await fetch(`${waUrl}/api/wa/health`, { cache: "no-store" });
    if (!res.ok) {
      return NextResponse.json({ baileys: "offline", qrDataUrl: null });
    }
    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ baileys: "offline", qrDataUrl: null });
  }
}

export async function POST() {
  const waUrl = process.env.WA_SERVICE_URL ?? "http://localhost:3001";
  try {
    const res = await fetch(`${waUrl}/api/wa/reconnect`, { method: "POST" });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      { error: "WA service unreachable" },
      { status: 503 }
    );
  }
}
