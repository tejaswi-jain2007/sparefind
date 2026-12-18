import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  OrderStatus,
  OrgType,
  QuoteStatus,
  RequestStatus,
  Urgency,
  UserRole,
  prisma,
} from "@sparefind/db";
import { normalizePartNumber } from "@sparefind/shared";
import { normalizePhone } from "@/lib/phone";
import { generateRequestNumber } from "@/lib/requests";
import { verifyWebhookSignature } from "@/lib/wa-webhook";
import {
  broadcastRequestToSellers,
  handleSellerYesReply,
} from "@/lib/wa-bridge";
import {
  identifyPartFromImage,
  isGroqConfigured,
  parseWhatsAppIntent,
} from "@/lib/groq";

const incomingSchema = z.object({
  from: z.string().min(8),
  text: z.string().optional().default(""),
  imageBase64: z.string().optional().nullable(),
  imageMime: z.string().optional().nullable(),
  location: z
    .object({
      latitude: z.number(),
      longitude: z.number(),
      address: z.string().optional(),
    })
    .optional()
    .nullable(),
});

interface BuyerDraft {
  rawPartNumber?: string;
  description?: string;
  photoUrl?: string | null;
  quantity?: number;
  machineName?: string;
  deliveryAddress?: string;
  latitude?: number | null;
  longitude?: number | null;
}

async function saveIncomingImage(
  base64: string,
  mime?: string | null
): Promise<string> {
  const ext = mime === "image/png" ? ".png" : ".jpg";
  const uploadDir = path.resolve(
    process.cwd(),
    process.env.UPLOAD_DIR ?? "../../uploads"
  );
  await mkdir(uploadDir, { recursive: true });
  const filename = `wa-${Date.now()}-${randomUUID().slice(0, 8)}${ext}`;
  await writeFile(path.join(uploadDir, filename), Buffer.from(base64, "base64"));
  return `/api/uploads/${filename}`;
}

async function ensureBuyerOrg(phone: string) {
  const existingUser = await prisma.user.findUnique({
    where: { phone },
    include: { organization: true },
  });
  if (existingUser) return existingUser.organization;

  const existingOrg = await prisma.organization.findUnique({ where: { phone } });
  if (existingOrg) return existingOrg;

  return prisma.organization.create({
    data: {
      name: `WhatsApp Buyer (${phone})`,
      type: OrgType.FACTORY,
      phone,
      address: "Nagpur MIDC (via WhatsApp)",
      verified: true,
      users: {
        create: {
          name: `Buyer ${phone.slice(-4)}`,
          phone,
          role: UserRole.MAINTENANCE,
        },
      },
    },
  });
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-webhook-signature");

  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  let parsedBody: z.infer<typeof incomingSchema>;
  try {
    parsedBody = incomingSchema.parse(JSON.parse(rawBody));
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const phone = normalizePhone(parsedBody.from);
  const text = parsedBody.text.trim();
  const upper = text.toUpperCase();

  let uploadedPhotoUrl: string | null = null;
  if (parsedBody.imageBase64) {
    uploadedPhotoUrl = await saveIncomingImage(
      parsedBody.imageBase64,
      parsedBody.imageMime
    );
  }

  // 1. Check pending quote confirmation (CONFIRM / CANCEL)
  if (upper === "CONFIRM" || upper === "CANCEL") {
    const latestQuotedReq = await prisma.request.findFirst({
      where: { contactPhone: phone, status: RequestStatus.QUOTED },
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          include: {
            matches: {
              include: {
                quotes: {
                  where: { status: QuoteStatus.SENT },
                  orderBy: { createdAt: "desc" },
                },
              },
            },
          },
        },
      },
    });

    const sentQuote = latestQuotedReq?.items
      .flatMap((i) => i.matches)
      .flatMap((m) => m.quotes)[0];

    if (sentQuote && latestQuotedReq) {
      if (upper === "CANCEL") {
        await prisma.quote.update({
          where: { id: sentQuote.id },
          data: { status: QuoteStatus.REJECTED },
        });
        return NextResponse.json({
          reply: `Quote cancel ho gaya (${latestQuotedReq.requestNumber}). Nayi request ke liye Hi bhejein.`,
        });
      }

      if (sentQuote.validUntil.getTime() < Date.now()) {
        await prisma.quote.update({
          where: { id: sentQuote.id },
          data: { status: QuoteStatus.EXPIRED },
        });
        return NextResponse.json({
          reply: `Quote expire ho gaya hai. Ops team naya quote bhejegi.`,
        });
      }

      await prisma.$transaction(async (tx) => {
        await tx.quote.update({
          where: { id: sentQuote.id },
          data: { status: QuoteStatus.ACCEPTED },
        });
        await tx.request.update({
          where: { id: latestQuotedReq.id },
          data: { status: RequestStatus.CONFIRMED },
        });
        await tx.order.upsert({
          where: { quoteId: sentQuote.id },
          update: {},
          create: { quoteId: sentQuote.id, status: OrderStatus.CONFIRMED },
        });
      });

      return NextResponse.json({
        reply: `Order confirm (${latestQuotedReq.requestNumber})! Dispatch par update milega.`,
      });
    }
  }

  // 2. Load or initialize session
  let session = await prisma.waSession.findUnique({ where: { phone } });
  if (!session) {
    session = await prisma.waSession.create({
      data: { phone, flow: "BUYER", state: "IDLE", draftPayload: {} },
    });
  }

  // 1b. Nearby person/seller quick-reply: HAA / HAAN / YES [SF-2026-XXXX] [price]
  const sellerYesMatch = text.match(
    /^(?:HAA|HAAN|YES)(?:\s+(SF-\d{4}-\d{4}))?(?:\s+(\d+(?:\.\d+)?))?$/i
  );
  if (sellerYesMatch && session.state !== "CONFIRM_STOCK") {
    const reqNum = sellerYesMatch[1];
    const unitPrice = sellerYesMatch[2] ? Number(sellerYesMatch[2]) : null;
    const result = await handleSellerYesReply({
      sellerPhone: phone,
      requestNumber: reqNum,
      unitPrice,
    });
    return NextResponse.json(result);
  }

  // Global reset commands
  if (upper === "RESET" || upper === "HI" || upper === "HELLO" || upper === "NAMASTE") {
    await prisma.waSession.update({
      where: { phone },
      data: { flow: "BUYER", state: "IDLE", draftPayload: {} },
    });
    return NextResponse.json({
      reply:
        "Namaste! SpareFind mein swagat hai.\n1 - New spare request\n2 - Order status\n(Dealers: type STOCK)",
    });
  }

  // Seller keyword
  if (upper === "STOCK") {
    await prisma.waSession.update({
      where: { phone },
      data: { flow: "SELLER", state: "STOCK_MENU", draftPayload: {} },
    });
    return NextResponse.json({
      reply:
        "Stock update menu:\n1 - Excel/CSV upload link\n2 - Manual entry\n3 - Confirm all stock",
    });
  }

  // 3. Seller Flow
  if (session.flow === "SELLER") {
    const webUrl = process.env.WEB_APP_URL ?? "http://localhost:3000";
    if (session.state === "STOCK_MENU") {
      if (text === "1" || text === "2") {
        await prisma.waSession.update({
          where: { phone },
          data: { flow: "BUYER", state: "IDLE", draftPayload: {} },
        });
        return NextResponse.json({
          reply: `Yeh link kholiye aur stock update karein: ${webUrl}/seller/inventory`,
        });
      }
      if (text === "3") {
        const org = await prisma.organization.findUnique({ where: { phone } });
        if (!org) {
          return NextResponse.json({
            reply: `Aapka dealer account nahi mila. Register karein: ${webUrl}/onboarding`,
          });
        }
        const count = await prisma.inventory.count({
          where: { organizationId: org.id, quantity: { gt: 0 } },
        });
        await prisma.waSession.update({
          where: { phone },
          data: { state: "CONFIRM_STOCK" },
        });
        return NextResponse.json({
          reply: `Aapka ${count} items ka stock confirm hai? Reply YES ya NO.`,
        });
      }
    }

    if (session.state === "CONFIRM_STOCK") {
      if (upper === "YES") {
        const org = await prisma.organization.findUnique({ where: { phone } });
        if (org) {
          await prisma.inventory.updateMany({
            where: { organizationId: org.id, quantity: { gt: 0 } },
            data: { lastConfirmedAt: new Date() },
          });
        }
        await prisma.waSession.update({
          where: { phone },
          data: { flow: "BUYER", state: "IDLE", draftPayload: {} },
        });
        return NextResponse.json({
          reply: "Dhanyavaad! Aapka saara stock aaj ke liye confirm ho gaya hai.",
        });
      }
      await prisma.waSession.update({
        where: { phone },
        data: { flow: "BUYER", state: "IDLE", draftPayload: {} },
      });
      return NextResponse.json({
        reply: `Theek hai. Update karne ke liye kholiye: ${webUrl}/seller/inventory`,
      });
    }
  }

  // 4. Buyer Flow
  const draft = (session.draftPayload as BuyerDraft | null) ?? {};

  if (session.state === "IDLE") {
    if (text === "1") {
      await prisma.waSession.update({
        where: { phone },
        data: { state: "AWAIT_PART", draftPayload: {} },
      });
      return NextResponse.json({
        reply: "Part number ya photo bhejein (e.g. 6205-2RS bearing).",
      });
    }
    if (text === "2") {
      const latestReq = await prisma.request.findFirst({
        where: { contactPhone: phone },
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json({
        reply: latestReq
          ? `Latest request ${latestReq.requestNumber}: Status ${latestReq.status}.`
          : "Aapki koi active request nahi mili. Nayi request ke liye 1 bhejein.",
      });
    }

    // Agentic Groq AI NLU + Vision for natural WhatsApp messages
    const isMenuGreeting = ["HI", "HELLO", "NAMASTE", "MENU", "START", ""].includes(upper);
    if (isGroqConfigured() && (!isMenuGreeting || parsedBody.imageBase64)) {
      try {
        let aiPart: string | null = null;
        let aiDesc: string | null = null;
        let aiQty = 1;
        let aiMachine: string | null = null;
        let aiAddress: string | null = null;
        let aiEquivs: string[] = [];

        if (parsedBody.imageBase64) {
          const vision = await identifyPartFromImage(
            parsedBody.imageBase64,
            parsedBody.imageMime ?? "image/jpeg"
          );
          if (vision.partNumber !== "UNKNOWN") {
            aiPart = vision.partNumber;
          } else {
            aiPart = vision.partName;
          }
          aiDesc = [vision.partName, vision.brand, vision.specs]
            .filter(Boolean)
            .join(" · ");
          aiMachine = vision.machineHint ?? null;
          aiEquivs = vision.equivalents ?? [];
        }

        if (text.length > 2) {
          const nlu = await parseWhatsAppIntent(text);
          if (nlu.intent === "STATUS_CHECK") {
            const latestReq = await prisma.request.findFirst({
              where: { contactPhone: phone },
              orderBy: { createdAt: "desc" },
            });
            return NextResponse.json({
              reply: latestReq
                ? `Latest request ${latestReq.requestNumber}: Status ${latestReq.status}.`
                : "Aapki koi active request nahi mili. Part number ya photo bhejein.",
            });
          }
          if (nlu.rawPartNumber) aiPart = nlu.rawPartNumber;
          if (nlu.description) aiDesc = aiDesc ?? nlu.description;
          if (nlu.quantity) aiQty = nlu.quantity;
          if (nlu.machineName) aiMachine = nlu.machineName;
          if (nlu.deliveryAddress) aiAddress = nlu.deliveryAddress;
          if (nlu.equivalents?.length) aiEquivs = nlu.equivalents;
        }

        if (aiPart) {
          const nextDraft: BuyerDraft = {
            rawPartNumber: aiPart,
            description: aiDesc || aiPart,
            photoUrl: uploadedPhotoUrl ?? null,
            quantity: aiQty,
            machineName: aiMachine || "General Machine",
            deliveryAddress: aiAddress || undefined,
          };

          const eqText =
            aiEquivs.length > 0
              ? `\nEquivalents: ${aiEquivs.slice(0, 3).join(", ")}`
              : "";

          if (aiAddress) {
            // Fast-track: create request and broadcast immediately!
            const org = await ensureBuyerOrg(phone);
            const normalized = normalizePartNumber(aiPart);
            const part = normalized
              ? await prisma.part.findUnique({ where: { partNumber: normalized } })
              : null;

            const created = await prisma.request.create({
              data: {
                requestNumber: await generateRequestNumber(prisma),
                buyerOrgId: org.id,
                machineName: nextDraft.machineName!,
                urgency: Urgency.BREAKDOWN,
                deliveryAddress: aiAddress,
                contactPhone: phone,
                status: RequestStatus.OPEN,
                items: {
                  create: {
                    partId: part?.id ?? null,
                    rawPartNumber: aiPart,
                    description: nextDraft.description || aiPart,
                    quantity: aiQty,
                    photoUrl: uploadedPhotoUrl ?? null,
                  },
                },
              },
            });
            const matches = await broadcastRequestToSellers(created.id, 5);
            return NextResponse.json({
              reply: `AI SOS Created: *${created.requestNumber}*\nPart: ${aiPart} (${aiQty} pcs)${eqText}\n5 km ke andar *${matches.notifiedCount}* verified suppliers ko alert bhej diya gaya hai!`,
            });
          }

          await prisma.waSession.update({
            where: { phone },
            data: { state: "AWAIT_LOCATION", draftPayload: nextDraft as object },
          });
          return NextResponse.json({
            reply: `AI ne part pehchana: *${aiPart}* (${aiQty} pcs, ${nextDraft.machineName})${eqText}\nAb apna factory location ya plot address bhejein (e.g. MIDC Hingna Plot 14).`,
          });
        }
      } catch (aiErr) {
        console.warn("WhatsApp Groq AI fallback to menu:", aiErr);
      }
    }

    return NextResponse.json({
      reply:
        "Namaste! Part chahiye?\n1 - New request\n2 - Order status\n(Ya seedha part photo / Hinglish message bhejein! Dealers: STOCK bhejein)",
    });
  }

  if (session.state === "AWAIT_PART") {
    let partText = text || "Photo attached";
    let aiDesc = partText;
    if (parsedBody.imageBase64 && isGroqConfigured()) {
      try {
        const vision = await identifyPartFromImage(
          parsedBody.imageBase64,
          parsedBody.imageMime ?? "image/jpeg"
        );
        if (vision.partNumber !== "UNKNOWN") {
          partText = vision.partNumber;
        } else {
          partText = vision.partName;
        }
        aiDesc = [vision.partName, vision.brand, vision.specs]
          .filter(Boolean)
          .join(" · ");
      } catch {
        // fallback to text
      }
    }
    const nextDraft: BuyerDraft = {
      ...draft,
      rawPartNumber: partText,
      description: aiDesc,
      photoUrl: uploadedPhotoUrl ?? draft.photoUrl ?? null,
    };
    await prisma.waSession.update({
      where: { phone },
      data: { state: "AWAIT_QTY", draftPayload: nextDraft as object },
    });
    return NextResponse.json({
      reply:
        partText !== "Photo attached"
          ? `Part detected: *${partText}*. Kitne pieces chahiye?`
          : "Kitne pieces chahiye?",
    });
  }

  if (session.state === "AWAIT_QTY") {
    const qty = Number(text.replace(/\D/g, ""));
    if (!qty || qty <= 0) {
      return NextResponse.json({
        reply: "Kripya sahi number bhejein (e.g. 4).",
      });
    }
    const nextDraft: BuyerDraft = { ...draft, quantity: qty };
    await prisma.waSession.update({
      where: { phone },
      data: { state: "AWAIT_MACHINE", draftPayload: nextDraft as object },
    });
    return NextResponse.json({ reply: "Kaunsi machine mein lagta hai?" });
  }

  if (session.state === "AWAIT_MACHINE") {
    const nextDraft: BuyerDraft = { ...draft, machineName: text || "General" };
    await prisma.waSession.update({
      where: { phone },
      data: { state: "AWAIT_LOCATION", draftPayload: nextDraft as object },
    });
    return NextResponse.json({
      reply: "Delivery location share karein (address ya WhatsApp location pin).",
    });
  }

  if (session.state === "AWAIT_LOCATION") {
    const nextDraft: BuyerDraft = {
      ...draft,
      deliveryAddress:
        parsedBody.location?.address || text || "Nagpur MIDC",
      latitude: parsedBody.location?.latitude ?? null,
      longitude: parsedBody.location?.longitude ?? null,
    };
    await prisma.waSession.update({
      where: { phone },
      data: { state: "AWAIT_URGENCY", draftPayload: nextDraft as object },
    });
    return NextResponse.json({
      reply: "Urgency?\n1 - Breakdown (Line band hai)\n2 - Today\n3 - This week",
    });
  }

  if (session.state === "AWAIT_URGENCY") {
    const urgency =
      text === "1"
        ? Urgency.BREAKDOWN
        : text === "2"
        ? Urgency.TODAY
        : Urgency.THIS_WEEK;

    const org = await ensureBuyerOrg(phone);
    const rawPart = draft.rawPartNumber ?? "Spare Part";
    const normalized = normalizePartNumber(rawPart);

    const created = await prisma.$transaction(async (tx) => {
      const requestNumber = await generateRequestNumber(tx);
      const part = normalized
        ? await tx.part.findUnique({ where: { partNumber: normalized } })
        : null;

      const reqRow = await tx.request.create({
        data: {
          requestNumber,
          buyerOrgId: org.id,
          contactPhone: phone,
          machineName: draft.machineName ?? "Machine",
          urgency,
          deliveryAddress: draft.deliveryAddress ?? org.address,
          latitude: draft.latitude ?? org.latitude ?? null,
          longitude: draft.longitude ?? org.longitude ?? null,
          status: RequestStatus.OPEN,
          items: {
            create: [
              {
                partId: part?.id ?? null,
                rawPartNumber: rawPart,
                description: draft.description ?? rawPart,
                quantity: draft.quantity ?? 1,
                photoUrl: draft.photoUrl ?? null,
              },
            ],
          },
        },
      });

      await tx.auditLog.create({
        data: {
          action: "WA_REQUEST_CREATED",
          entityType: "Request",
          entityId: reqRow.id,
          metadata: { requestNumber, phone, channel: "WHATSAPP" },
        },
      });

      return reqRow;
    });

    await prisma.waSession.update({
      where: { phone },
      data: { state: "IDLE", draftPayload: {} },
    });

    const broadcast = await broadcastRequestToSellers(created.id, 5);

    return NextResponse.json({
      reply: `Request ${created.requestNumber} create ho gayi! Humne 5 km ke radius mein ${broadcast.notifiedCount} nearby logon/dealers ko WhatsApp par alert bhej diya hai.`,
      requestNumber: created.requestNumber,
      broadcast,
    });
  }

  return NextResponse.json({
    reply: "Namaste! Nayi request ke liye 1 bhejein ya STOCK likhein.",
  });
}
