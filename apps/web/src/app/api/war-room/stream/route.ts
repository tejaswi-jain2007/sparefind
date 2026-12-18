import { prisma } from "@sparefind/db";

export const dynamic = "force-dynamic";

async function buildWarRoomSnapshot() {
  const [activeRequests, recentSms, supplierCount] = await Promise.all([
    prisma.request.findMany({
      where: {
        status: {
          in: ["OPEN", "MATCHING", "QUOTED", "CONFIRMED", "DISPATCHED"],
        },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 12,
      include: {
        buyerOrg: {
          select: {
            id: true,
            name: true,
            address: true,
            latitude: true,
            longitude: true,
          },
        },
        items: {
          include: {
            matches: {
              include: {
                sellerOrg: {
                  select: {
                    id: true,
                    name: true,
                    phone: true,
                    verified: true,
                    latitude: true,
                    longitude: true,
                  },
                },
                inventory: {
                  select: {
                    quantity: true,
                    unitPrice: true,
                  },
                },
              },
              orderBy: { confidence: "desc" },
              take: 8,
            },
          },
        },
      },
    }),
    prisma.smsLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.organization.count({
      where: {
        verified: true,
        type: { in: ["DEALER", "REPAIR_SHOP", "FACTORY"] },
      },
    }),
  ]);

  return {
    timestamp: new Date().toISOString(),
    supplierCount,
    activeRequests: activeRequests.map((r) => ({
      id: r.id,
      requestNumber: r.requestNumber,
      machineName: r.machineName,
      urgency: r.urgency,
      status: r.status,
      deliveryAddress: r.deliveryAddress,
      createdAt: r.createdAt.toISOString(),
      buyerOrg: {
        id: r.buyerOrg.id,
        name: r.buyerOrg.name,
        address: r.buyerOrg.address,
      },
      items: r.items.map((it) => ({
        id: it.id,
        rawPartNumber: it.rawPartNumber,
        description: it.description,
        quantity: it.quantity,
        matches: it.matches.map((m) => ({
          id: m.id,
          status: m.status,
          confidence: Number(m.confidence),
          distanceKm: Number(m.distanceKm),
          sellerName: m.sellerOrg.name,
          sellerPhone: m.sellerOrg.phone,
          verified: m.sellerOrg.verified,
          availableQty: m.inventory.quantity,
          unitPrice: m.inventory.unitPrice ? Number(m.inventory.unitPrice) : null,
        })),
      })),
      quotesCount: r.items.reduce(
        (acc, it) =>
          acc + it.matches.filter((m) => m.status === "CONFIRMED").length,
        0
      ),
    })),
    recentSms: recentSms.map((s) => ({
      id: s.id,
      to: s.to,
      message: s.message,
      status: s.status,
      createdAt: s.createdAt.toISOString(),
    })),
  };
}

export async function GET(req: Request) {
  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const sendSnapshot = async () => {
        if (closed) return;
        try {
          const payload = await buildWarRoomSnapshot();
          controller.enqueue(
            encoder.encode(`event: snapshot\ndata: ${JSON.stringify(payload)}\n\n`)
          );
        } catch (err) {
          if (!closed) {
            controller.enqueue(
              encoder.encode(
                `event: error\ndata: ${JSON.stringify({
                  message: err instanceof Error ? err.message : "Stream error",
                })}\n\n`
              )
            );
          }
        }
      };

      await sendSnapshot();
      const interval = setInterval(sendSnapshot, 2500);

      req.signal.addEventListener("abort", () => {
        closed = true;
        clearInterval(interval);
        try {
          controller.close();
        } catch {
          // ignore
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
