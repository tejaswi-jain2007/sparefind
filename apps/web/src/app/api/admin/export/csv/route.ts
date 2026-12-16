import { NextResponse } from "next/server";
import { prisma } from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

function csvCell(val: unknown): string {
  const str = String(val ?? "").replace(/"/g, '""');
  return `"${str}"`;
}

export async function GET(req: Request) {
  const session = await getSession(req);
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const requests = await prisma.request.findMany({
    include: {
      buyerOrg: { select: { name: true } },
      items: { select: { rawPartNumber: true, quantity: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const header = [
    "request_number",
    "buyer_org",
    "contact_phone",
    "machine_name",
    "urgency",
    "status",
    "parts",
    "delivery_address",
    "created_at",
  ].join(",");

  const rows = requests.map((r) => {
    const parts = r.items
      .map((i) => `${i.rawPartNumber} (${i.quantity})`)
      .join("; ");
    return [
      csvCell(r.requestNumber),
      csvCell(r.buyerOrg.name),
      csvCell(r.contactPhone),
      csvCell(r.machineName),
      csvCell(r.urgency),
      csvCell(r.status),
      csvCell(parts),
      csvCell(r.deliveryAddress),
      csvCell(r.createdAt.toISOString()),
    ].join(",");
  });

  const csv = [header, ...rows].join("\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="sparefind-requests.csv"',
    },
  });
}
