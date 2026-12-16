import { Prisma, RequestStatus, Urgency } from "@sparefind/db";

export async function generateRequestNumber(
  tx: Prisma.TransactionClient
): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `SF-${year}-`;

  const latest = await tx.request.findFirst({
    where: { requestNumber: { startsWith: prefix } },
    orderBy: { requestNumber: "desc" },
    select: { requestNumber: true },
  });

  const lastSeq = latest
    ? Number(latest.requestNumber.slice(prefix.length)) || 0
    : 0;
  const nextSeq = String(lastSeq + 1).padStart(4, "0");
  return `${prefix}${nextSeq}`;
}

export const URGENCY_RANK: Record<Urgency, number> = {
  BREAKDOWN: 0,
  TODAY: 1,
  THIS_WEEK: 2,
};

export const BUYER_CANCELLABLE_STATUSES: ReadonlySet<RequestStatus> = new Set([
  RequestStatus.DRAFT,
  RequestStatus.OPEN,
  RequestStatus.MATCHING,
]);
