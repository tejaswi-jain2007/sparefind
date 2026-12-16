# SpareFind — Hyperlocal Emergency Spare Parts Network

> **Find the part. Confirm the stock. Restart the line.**

SpareFind is a **WhatsApp-first, hyperlocal spare-parts discovery and fulfillment network**. When an industrial factory faces an unplanned machine breakdown, SpareFind connects them with verified nearby dealers, repair shops, and surplus factories within a **5 km radius** — directly over WhatsApp and a real-time operations web platform.

---

## Key Highlights

- **5 km WhatsApp Bridge Bot (`@whiskeysockets/baileys`):**
  - Maintenance heads send a part number or photo on WhatsApp (`Hi` → `1` → part → qty → machine → location → urgency).
  - SpareFind automatically broadcasts the requirement to all verified suppliers within **5 km**.
  - Any nearby supplier replies `HAA` (or `HAA SF-2026-XXXX 320`), and the buyer immediately receives the supplier's **Name, Contact Number, Address, and Google Maps Location Link** on WhatsApp.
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
└── package.json          # pnpm workspace scripts
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, Tailwind CSS v4, Three.js, Lucide Icons |
| **Backend** | Next.js Route Handlers, Zod validation, `jose` JWT (15m access + 7d refresh) |
| **WhatsApp** | `@whiskeysockets/baileys`, Express, `qrcode`, HMAC-SHA256 signed webhooks |
| **Database** | PostgreSQL + Prisma ORM |
| **Monorepo** | `pnpm` workspaces + TypeScript |

---

## Local Setup

### 1. Prerequisites
- Node.js 20+ and `pnpm`
- PostgreSQL 16+ (or Docker Desktop)

### 2. Install & Configure
```bash
git clone https://github.com/tejaswi-jain2007/sparefind.git
cd sparefind
pnpm install
cp .env.example .env
```

### 3. Start Database, Push Schema & Seed
```bash
docker compose up -d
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

## Demo Accounts (Mock OTP in Dev)

Sign in at **`/login`** (the 6-digit dev OTP is displayed right on screen when `OTP_PROVIDER=mock`):

| Role | Phone Number | Organization |
|---|---|---|
| **Ops Admin** | `9822000001` | SpareFind Operations Hub |
| **Dealer (Seller)** | `9822002001` | Salim Bearings & Power Transmission |
| **Factory (Buyer)** | `9822001001` | Vidarbha Precision Fabricators |

---

## Key Routes

| Route | Purpose |
|---|---|
| `/` | 3D Industrial Landing Page + Language Switcher + Guide |
| `/wa-bridge` | Live WhatsApp QR Login + Dual Slim-iPhone 5 km Bridge Simulator |
| `/seller/dashboard` | Supplier Dashboard (live nearby requests + 1-click WhatsApp reply) |
| `/seller/inventory` | Manual stock entry, Excel/CSV bulk upload & freshness tracking |
| `/requests/new` | Buyer emergency spare request form with photo upload |
| `/ops/requests` | Ops request queue with urgency sorting & SLA breach flags |
| `/ops/orders` | Order & delivery status tracker |
| `/ops/analytics` | Funnel metrics, SLA breaches, top parts & CSV export |
| `/admin/sellers` | Seller verification & quick-add real WhatsApp suppliers |

---

## Documentation

- **[Product Requirements Document (PRD)](docs/PRD.md)** — Vision, personas, user journeys, functional requirements, and pilot metrics.
- **[Technical Requirements Document (TRD)](docs/TRD.md)** — Monorepo architecture, 13-table PostgreSQL schema, matching algorithm, security, and API specs.

---

## License

Built by **Tejaswi Jain**.
