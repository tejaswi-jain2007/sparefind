# SpareFind — Hyperlocal Emergency Spare Parts Network

> **Find the part. Confirm the stock. Restart the line.**

SpareFind is a **WhatsApp-first, hyperlocal spare-parts discovery and fulfillment network**. When an industrial factory faces an unplanned machine breakdown, SpareFind connects them with verified nearby dealers, repair shops, and surplus factories within a **5 km radius** — directly over WhatsApp and a real-time operations web platform.

---

## Key Highlights

- **5 km WhatsApp Bridge Bot (`@whiskeysockets/baileys`):**
  - Maintenance heads send a part number or photo on WhatsApp (`Hi` → `1` → part → qty → machine → location → urgency).
  - SpareFind automatically broadcasts the requirement to all verified suppliers within **5 km**.
  - Any nearby supplier replies `HAA` (or `HAA SF-2026-XXXX 320`), and the buyer immediately receives the supplier's **Name, Contact Number, Address, and Google Maps Location Link** on WhatsApp.
- **🚨 Line Down SOS Broadcast + SMS Fallback:**
  - One-tap emergency broadcast for production-line breakdowns — alerts all verified suppliers within 5 km via WhatsApp **and SMS** simultaneously.
  - Built for urgency: a part found in a day may already be too late.
- **Photo-to-Stock OCR (`/seller/inventory`):**
  - Snap a photo of a handwritten stock register, parts shelf, or invoice — Tesseract.js OCR reads part numbers and quantities and auto-creates inventory rows.
  - Works with imperfect MSME data (paper records, basic spreadsheets).
- **Industrial Zone Map (MIDC / MIHAN):**
  - Zone-aware deployments: MIDC Hingna, MIDC Butibori, MIHAN SEZ with configurable radius.
  - Start with a handful of factories in one industrial area, then grow cluster by cluster.
- **Photo-on-Delivery + Verified Badges:**
  - Suppliers upload proof-of-delivery photos before payment release — builds trust between buyers and sellers.
  - Verified supplier badge (green check) for vetted dealers and repair shops.
- **Dual Slim-iPhone Simulator & QR Login (`/wa-bridge`):**
  - Scan a live QR code directly in the browser to pair a real WhatsApp bot number, or test the full Buyer ↔ 5 km Bridge ↔ Seller flow in the side-by-side iPhone simulator.
- **3D Interactive Landing Page (`Three.js` WebGL):**
  - 6-second 3D chrome wrench-tightening-nut preloader followed by scroll-driven 3D Ball Bearing, Tightening Nut & Bolt, and Spur Gear models.
- **Multi-Language UI (`EN` · `हिन्दी` · `मराठी` · `ગુજરાતી`):**
  - Instant language switcher + interactive **Guide** modal for first-time users.
- **Weighted Matching Engine:**
  - Exact normalized part number search → alias & fuzzy fallback → Haversine radius filter (`5`, `10`, `25`, `50` km) → weighted ranking (`35%` freshness, `30%` distance, `20%` quantity, `15%` reliability).
- **Seller Portal & Excel/CSV Bulk Upload:**
  - Upload `.xlsx`/`.xls`/`.csv` stock sheets with row-level validation, duplicate detection, freshness labels (`CONFIRMED_TODAY`, `RECENT`, `STALE`, `EXPIRED`), and 1-click **Confirm All Stock**.
- **Ops Queue, Quote-to-Order & Analytics:**
  - SLA breach tracking (`>2h` without quote), Quote Builder, idempotent Order creation, delivery & offline payment tracking, and CSV export.

---

## Architecture

```mermaid
flowchart LR
  B["Needy Buyer (WhatsApp / Web)"] -->|Part + Location| WA["apps/wa-service (Baileys)"]
  WA -->|HMAC Signed Webhook| WEB["apps/web (Next.js 15 + APIs)"]
  WEB -->|Prisma ORM| DB[(PostgreSQL)]
  WEB -->|5 km Broadcast| WA
  WA -->|Alert + Map Link| S["Nearby Verified Suppliers"]
  S -->|HAA / Dashboard| WEB
  WEB -->|Contact + Location + Quote| B
  WEB -->|SMS Alert| SMS[("SMS Fallback")]
```

### Monorepo Structure

```text
sparefind/
├── apps/
│   ├── web/              # Next.js 15 App Router (UI + REST APIs + WA State Machine)
│   └── wa-service/       # Long-running Node.js + Baileys WebSocket service
├── packages/
│   ├── db/               # Prisma schema, PostgreSQL client, seed script
│   └── shared/           # Part-number normalizer, Haversine geo & match scoring
├── docker-compose.yml    # Local PostgreSQL 16 container
├── package.json          # pnpm workspace scripts
└── README.md
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, Tailwind CSS v4, Three.js, Lucide Icons, Leaflet |
| **Backend** | Next.js Route Handlers, Zod validation, `jose` JWT (15m access + 7d refresh) |
| **WhatsApp** | `@whiskeysockets/baileys`, Express, `qrcode`, HMAC-SHA256 signed webhooks |
| **OCR** | Tesseract.js (photo-to-stock digitization) |
| **SMS** | Twilio (optional, falls back to mock/console logging) |
| **Database** | PostgreSQL + Prisma ORM |
| **Monorepo** | `pnpm` workspaces + TypeScript |

---

## Local Setup

### 1. Prerequisites
- Node.js 20+ and `pnpm`
- PostgreSQL 16+ (Docker Desktop, or install via Scoop/winget on Windows)

### 2. Install & Configure
```bash
git clone https://github.com/tejaswi-jain2007/sparefind.git
cd sparefind
pnpm install
cp .env.example .env
```

### 3. Start Database, Push Schema & Seed
```bash
# Using Docker
docker compose up -d

# OR using local PostgreSQL (Windows example via Scoop)
# scoop install postgresql
# pg_ctl start -D <pgdata>

pnpm db:generate
pnpm db:push
pnpm db:seed
```

### 4. Run Web & WhatsApp Services
```bash
# Terminal 1: Next.js Web App (http://localhost:3000)
pnpm dev:web

# Terminal 2: WhatsApp Baileys Service (http://localhost:3001)
pnpm dev:wa
```

---

## New Features Quick Start

### 🚨 Line Down SOS
From the landing page or `/requests/new`, toggle **"LINE DOWN - SOS BROADCAST"** before submitting. This:
1. Creates a `BREAKDOWN` urgency request with `isSos = true`
2. Broadcasts to all verified suppliers within 5 km via WhatsApp
3. Sends SMS alerts to zone suppliers (Twilio or mock)

### 📸 Photo-to-Stock (OCR)
On `/seller/inventory`, click **"Upload Stock Photo for OCR"**:
1. Snap a photo of your handwritten stock register or parts shelf
2. Tesseract.js reads part numbers and quantities
3. Review detected parts, then import them to inventory with one click

### 📍 Industrial Zones
On the landing page, click a zone (MIDC Hingna, MIDC Butibori, MIHAN SEZ) to see verified suppliers within that zone's radius. New organizations are assigned to zones during onboarding.

### 📸 Photo-on-Delivery
On `/ops/orders`, when an order status is `DISPATCHED`:
1. Supplier uploads a delivery photo
2. Sets meet-point location (e.g., MIDC Hingna Center)
3. Confirms delivery → order marked `DELIVERED`, payment can be released

---

## Demo Accounts (Mock OTP in Dev)

Sign in at **`/login`** (the 6-digit dev OTP is displayed right on screen when `OTP_PROVIDER=mock`):

| Role | Phone Number | Organization | Zone |
|---|---|---|---|
| **Ops Admin** | `9822000001` | SpareFind Operations Hub | MIHAN SEZ |
| **Dealer (Seller)** | `9822002001` | Salim Bearings & Power Transmission | MIDC Butibori |
| **Factory (Buyer)** | `9822001001` | Vidarbha Precision Fabricators | MIDC Butibori |

---

## Key Routes

| Route | Purpose |
|---|---|
| `/` | 3D Industrial Landing Page + Language Switcher + Guide |
| `/wa-bridge` | Live WhatsApp QR Login + Dual Slim-iPhone 5 km Bridge Simulator |
| `/wa-login` | WhatsApp-first login page |
| `/supplier/join` | Supplier onboarding with zone selection |
| `/seller/dashboard` | Supplier Dashboard (live nearby requests + 1-click WhatsApp reply) |
| `/seller/inventory` | Manual stock entry, Excel/CSV bulk upload, **Photo-to-Stock OCR** & freshness tracking |
| `/requests/new` | Buyer emergency spare request form with **Groq AI Snap-to-Part**, **Voice SOS**, **AI Equivalents**, & **SOS toggle** |
| `/war-room` | **Live Line-Down War Room** (SSE real-time radar, ₹ downtime cost ticker & SMS/WhatsApp feed) |
| `/ops/requests` | Ops request queue with urgency sorting & SLA breach flags |
| `/ops/orders` | Order & delivery status tracker + **Photo-on-Delivery** |
| `/ops/analytics` | Funnel metrics, SLA breaches, top parts & CSV export |
| `/admin/sellers` | Seller verification & quick-add real WhatsApp suppliers |

### API Routes

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/requests/sos` | Session | Create LINE DOWN SOS broadcast request |
| POST | `/api/inventory/ocr-upload` | Session | OCR photo-to-stock inventory import |
| PATCH | `/api/orders/[id]/delivery-photo` | Admin/Ops | Upload delivery photo + confirm delivery |
| POST | `/api/sms/send` | Admin/Ops | Send SMS (Twilio or mock) |
| GET/POST | `/api/zones` | Session/Admin | Manage industrial zones |
| GET | `/api/uploads?filename=` | Session | Serve uploaded images |

---

## Environment Variables

| Variable | Example | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/sparefind?schema=public` | PostgreSQL connection |
| `JWT_SECRET` | `dev-jwt-secret-change-in-production` | JWT signing secret |
| `OTP_PROVIDER` | `mock` | `mock` or `twilio` |
| `WA_SERVICE_URL` | `http://localhost:3001` | WhatsApp service URL |
| `WEB_APP_URL` | `http://localhost:3000` | Web app URL |
| `WA_WEBHOOK_SECRET` | `dev-webhook-secret-change-in-production` | HMAC webhook secret |
| `STORAGE_PROVIDER` | `local` | `local` or `supabase` |
| `UPLOAD_DIR` | `./uploads` | Upload directory |
| `GROQ_API_KEY` | (optional) | Groq API key for Snap-to-Part Vision, Whisper Voice SOS, AI Equivalents & Agentic WhatsApp |
| `TWILIO_ACCOUNT_SID` | (optional) | Twilio account SID for SMS |
| `TWILIO_AUTH_TOKEN` | (optional) | Twilio auth token for SMS |
| `TWILIO_FROM_NUMBER` | (optional) | Twilio from number for SMS |

---

## Troubleshooting (For Judges & Local Reviewers)

### "Failed to send OTP" or `/api/health` shows `db: "disconnected"`
1. **PostgreSQL is not running:**
   * **Docker:** `docker compose up -d`
   * **Windows (Scoop PostgreSQL):** Run `.\start-web.ps1` (auto-starts PostgreSQL on port `5432`) or manually start it:
     ```powershell
     pg_ctl -D "$env:USERPROFILE\scoop\persist\postgresql\data" -l "$env:USERPROFILE\scoop\persist\postgresql\data\logfile" start
     ```
   * **Hosted DB:** Set `DATABASE_URL` in `.env` to your Supabase/Neon PostgreSQL URL.
2. **Schema not pushed / seeded yet:**
   ```bash
   pnpm db:generate
   pnpm db:push
   pnpm db:seed
   ```
3. **Verify connection:** Open `http://localhost:3000/api/health` — it should return `"status": "ok"` and `"db": "connected"`.

---

## Documentation

- **[Product Requirements Document (PRD)](docs/PRD.md)** — Vision, personas, user journeys, functional requirements, and pilot metrics.
- **[Technical Requirements Document (TRD)](docs/TRD.md)** — Monorepo architecture, 13-table PostgreSQL schema, matching algorithm, security, and API specs.

---

## License

Built by **Tejaswi Jain & Yashraj Singh Chouhan**.
