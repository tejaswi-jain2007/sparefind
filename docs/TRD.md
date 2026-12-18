# Technical Requirements Document (TRD)
## SpareFind — System Architecture & Engineering Specification

**Version:** 2.0  
**Repository:** https://github.com/tejaswi-jain2007/sparefind

---

## 1. System Architecture

SpareFind is structured as a **TypeScript `pnpm` monorepo** separating the stateless Next.js web application from the stateful WhatsApp WebSocket service:

```text
sparefind/
├── apps/
│   ├── web/              # Next.js 15 App Router (UI, REST APIs, WA State Machine)
│   └── wa-service/       # Long-running Node.js + Baileys WebSocket service
├── packages/
│   ├── db/               # Prisma schema, PostgreSQL client singleton, seed script
│   └── shared/           # Part-number normalizer, Haversine & match scoring
└── docker-compose.yml    # Local PostgreSQL 16 container
```

### Why `apps/wa-service` is Separate
`@whiskeysockets/baileys` maintains a persistent WebSocket connection and multi-file session state (`auth_info/`), which cannot run inside serverless Next.js route handlers. `apps/wa-service` runs as a dedicated Node.js process on port `3001` and communicates with `apps/web` over HMAC-SHA256 signed HTTP webhooks.

---

## 2. Technology Stack

| Component | Implementation |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, Tailwind CSS v4, Three.js (`WebGL`), Leaflet, Lucide Icons |
| **API Layer** | Next.js Route Handlers with `zod` schema validation + Server-Sent Events (`/api/war-room/stream`) |
| **AI Layer** | Groq SDK (`groq-sdk`): Vision (`llama-4-scout`), Voice (`whisper-large-v3-turbo`), Equivalents & NLU (`llama-3.3-70b-versatile`) + Tesseract.js OCR fallback |
| **Auth** | `jose` HS256 JWT (`sf_access_token` 15m + `sf_refresh_token` 7d HTTP-only cookies & Bearer header) |
| **Database** | PostgreSQL 16+ with Prisma ORM v6 |
| **WhatsApp** | `@whiskeysockets/baileys` v7 (`@s.whatsapp.net` + `@lid` / `remoteJidAlt` support), Express, `qrcode` |
| **File Parsing** | `xlsx` (`.xlsx`, `.xls`, `.csv`) |
| **i18n** | React Context (`LanguageProvider`) persisted to `localStorage` (`en`, `hi`, `mr`, `gu`) |

---

## 3. Database Schema (`packages/db/prisma/schema.prisma`)

15 PostgreSQL tables (including `zones` and `sms_logs` for industrial clusters and SOS SMS fallback):
- **`organizations`**: `id`, `name`, `type` (`FACTORY | DEALER | REPAIR_SHOP | ADMIN`), `phone` (unique), `address`, `latitude`, `longitude`, `gst_number`, `verified`, `created_at`
- **`users`**: `id`, `organization_id`, `name`, `phone` (unique), `role` (`OWNER | MAINTENANCE | OPS | SALES | ADMIN | SUPER_ADMIN`)
- **`parts`**: `id`, `part_number` (normalized unique), `name`, `brand`, `category`, `aliases[]`
- **`inventory`**: `id`, `organization_id`, `part_id`, `quantity`, `condition`, `unit_price`, `location_in_shop`, `last_confirmed_at`, `status` (`AVAILABLE | LOW | OUT`)
- **`requests`**: `id`, `request_number` (`SF-YYYY-XXXX`), `buyer_org_id`, `contact_phone`, `machine_name`, `urgency`, `delivery_address`, `latitude`, `longitude`, `status`
- **`request_items`**: `id`, `request_id`, `part_id`, `raw_part_number`, `description`, `quantity`, `photo_url`
- **`matches`**: `id`, `request_item_id`, `seller_org_id`, `inventory_id`, `confidence`, `distance_km`, `status`
- **`quotes`**: `id`, `match_id`, `unit_price`, `quantity`, `delivery_fee`, `tax`, `total`, `valid_until`, `status`
- **`orders`**: `id`, `quote_id` (unique — enforces idempotency), `status`, `payment_status`, `tracking_note`
- **`notifications`**, **`audit_logs`**, **`otp_codes`**, **`wa_sessions`**

---

## 4. Core Algorithms & Security

### 4.1 Part Number Normalization (`packages/shared/src/part-number.ts`)
Uppercases input, strips leading known brand prefixes (`SKF`, `FAG`, `NTN`, `NSK`, `TIMKEN`, `OMRON`, `SIEMENS`, `SCHNEIDER`, `ABB`, `GATES`, `FENNER`, `SMC`, `FESTO`, etc.), and removes spaces, dashes, slashes, and underscores.

### 4.2 Matching & Ranking (`packages/shared/src/geo.ts`, `apps/web/src/lib/matching.ts`)
1. Queries `inventory` where `quantity > 0`, `status != OUT`, `organization.verified == true`, and `organizationId != buyerOrgId`.
2. Filters by Haversine distance `<= radiusKm`.
3. Computes weighted score:
   $$\text{score} = 0.35 \cdot S_{\text{freshness}} + 0.30 \cdot S_{\text{distance}} + 0.20 \cdot S_{\text{quantity}} + 0.15 \cdot S_{\text{reliability}}$$
4. Returns top 5 matches to Ops and top 3 to buyers.

### 4.3 Security Controls
- **Webhook Authentication:** `apps/wa-service` signs every `POST /api/wa/incoming` payload with `X-Webhook-Signature` (`HMAC-SHA256` using `WA_WEBHOOK_SECRET`), verified via `crypto.timingSafeEqual`.
- **OTP Rate Limiting:** 60-second resend cooldown (`429 Too Many Requests`), 10-minute expiry, single-use `consumed` flag.
- **RBAC:** Admin routes (`/api/admin/*`, `/api/analytics/*`, `/api/quotes`, `/api/matches/*`) enforce `ADMIN | SUPER_ADMIN | OPS | SALES`.
- **Path Traversal Guard:** `/api/uploads/[filename]` sanitizes filenames via `path.basename()`.

---

## 5. API Endpoints

- **Health:** `GET /api/health`, `GET /api/wa/health`
- **Auth:** `POST /api/auth/otp/send`, `POST /api/auth/otp/verify`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Organizations & Admin:** `POST /api/organizations`, `GET/PATCH /api/organizations/:id`, `GET/POST /api/admin/organizations`, `POST /api/admin/organizations/:id/verify`, `GET /api/admin/export/csv`
- **Inventory:** `GET/POST /api/inventory`, `PATCH /api/inventory/:id`, `POST /api/inventory/upload`, `POST /api/inventory/confirm-all`, `POST /api/inventory/bulk-zero`
- **Requests & Matching:** `GET/POST /api/requests`, `GET /api/requests/:id`, `PATCH /api/requests/:id/status`, `GET/POST /api/requests/:id/matches`, `PATCH /api/matches/:id`
- **Quotes & Orders:** `POST /api/quotes`, `POST /api/quotes/:id/send`, `POST /api/quotes/:id/accept`, `GET /api/orders`, `PATCH /api/orders/:id/status`
- **Supplier Portal:** `GET /api/seller/requests`, `POST /api/seller/requests/:id/respond`, `POST /api/seller/seed-sample-parts`
- **AI Multimodal & Equivalents:** `POST /api/ai/identify-part`, `POST /api/ai/voice-sos`, `POST /api/ai/equivalents`
- **Live War Room (SSE):** `GET /api/war-room/stream`
- **WhatsApp Bridge:** `POST /api/wa/incoming` (Groq NLU + Vision + deterministic fallback), `POST /api/wa/simulate`, `GET/POST /api/wa/status`, `POST /api/wa/send`, `POST /api/wa/reconnect`
- **Analytics:** `GET /api/analytics/summary`, `GET /api/analytics/parts/top`, `GET /api/analytics/sla`

---

## 6. Local Environment & Database Reliability

- `apps/web/next.config.ts` automatically loads the monorepo root `.env` (`DATABASE_URL`, `GROQ_API_KEY`, `JWT_SECRET`, etc.) so `pnpm dev:web` works from any directory.
- `start-web.ps1` checks port `5432` and auto-starts Docker Compose or local Scoop PostgreSQL before launching `pnpm dev:web`.

---

## 6. Deployment Topology

- **`apps/web`:** Vercel (or Node.js container) with `DATABASE_URL`, `JWT_SECRET`, `WA_SERVICE_URL`, `WA_WEBHOOK_SECRET`.
- **`apps/wa-service`:** Render / Railway with a persistent disk mounted at `./auth_info` to preserve WhatsApp pairing across deploys.
- **Database:** Supabase PostgreSQL (`ap-south-1` Mumbai) with daily automated backups.
