import { NextResponse } from "next/server";
import { prisma } from "@sparefind/db";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSession(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.needsOnboarding || !session.userId) {
    return NextResponse.json({
      needsOnboarding: true,
      phone: session.phone,
      user: null,
    });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    include: { organization: true },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 401 });
  }

  return NextResponse.json({
    needsOnboarding: false,
    user: {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      organization: user.organization,
    },
  });
}
