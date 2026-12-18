# Product Requirements Document (PRD)
## SpareFind — Hyperlocal Emergency Spare Parts Network

**Version:** 2.0 (AI-Powered Hackathon Edition)  
**Owner:** Tejaswi Jain  
**Repository:** https://github.com/tejaswi-jain2007/sparefind

---

## 1. Product Overview

SpareFind is a WhatsApp-first, hyperlocal spare-parts discovery and fulfillment network. It connects factories facing an unplanned breakdown with nearby factories, dealers, and repair shops within a **5 km radius** that already have the required part in stock.

> **One-line pitch:** Find the part. Confirm the stock. Restart the line.

### Problem Statement
A single bearing, sensor, belt, or valve can stop an entire production line. The required part often exists within a few kilometres, but the buyer cannot see it and the seller does not know anyone needs it. The result is 2–7 days of downtime for a part that could have been delivered the same day.

### Why Now
- MSMEs in industrial clusters already use WhatsApp daily.
- Small dealers and repair shops have no affordable inventory visibility tool.
- Existing B2B marketplaces are broad and quote-based, not built for same-day breakdown response.

---

## 2. Goals and Non-Goals

### Product Goals (MVP)
1. Reduce time-to-part for urgent requests to under 4 working hours.
2. Achieve a 60%+ match rate for requests within a 5–10 km radius.
3. Make it possible for a factory to raise a request in under 60 seconds on WhatsApp.
4. Automatically broadcast breakdown requirements to all verified suppliers within 5 km on WhatsApp.
5. Give the operations team a single dashboard to verify, match, quote, track, and analyze requests.

### Non-Goals (MVP)
- No full ERP or accounting system.
- No automated online payments or escrow (offline / COD tracked manually in MVP).
- No native Play Store / App Store mobile app.

---

## 3. Target Personas

1. **Ramesh — Maintenance Head (Factory Buyer):** Needs an exact spare part verified and delivered before the next shift. Uses WhatsApp daily and will not install a new app during a breakdown.
2. **Salim — Industrial Dealer (Supplier):** Runs a 2-person bearing/power-transmission shop with slow-moving stock. Wants high-intent local leads via WhatsApp without hiring a sales team.
3. **Priya — SpareFind Operations Executive (Ops):** Handles incoming requests, verifies suppliers, confirms stock/pricing, issues quotes, and monitors >2h SLA breaches.
4. **Factory Owner / Procurement Lead:** Needs transparent pricing, verified suppliers, and an audit trail of orders.

---

## 4. Core User Journeys

### Journey A: 5 km WhatsApp Bridge (Buyer ↔ Bot ↔ Suppliers)
1. Buyer sends `Hi` to the SpareFind WhatsApp bot.
2. Bot collects: Part Number / Photo → Quantity → Machine Name → Delivery Location / GPS Pin → Urgency (`BREAKDOWN` / `TODAY` / `THIS_WEEK`).
3. System creates request `SF-2026-XXXX` and **automatically broadcasts** an alert on WhatsApp to all verified suppliers within **5 km**.
4. Any nearby supplier replies `HAA` (or `HAA SF-2026-XXXX 320` with unit price) on WhatsApp — or clicks **"HAA! Mere Paas Hai"** in the Supplier Dashboard (`/seller/dashboard`).
5. Buyer immediately receives the supplier's **Name, Contact Number, Address, and Google Maps Location Link** on WhatsApp.
6. If a price quote is sent, Buyer replies `CONFIRM` to lock the order.

### Journey B: Seller Inventory Upload & Freshness
1. Dealer logs in with Phone OTP (`/login`) and completes onboarding (`/onboarding`) with location pin.
2. Dealer adds items manually or uploads `.xlsx`/`.xls`/`.csv` at `/seller/inventory`.
3. System normalizes part numbers (removing spaces, dashes, brand prefixes), flags duplicates, and tracks freshness (`CONFIRMED_TODAY`, `RECENT`, `STALE`, `EXPIRED`).
4. Dealer can confirm all stock in 1 click or via WhatsApp (`STOCK` → `3` → `YES`).

### Journey C: Ops Triage, Matching, Quote & Analytics
1. Ops views prioritized queue at `/ops/requests` (sorted by urgency and >2h SLA breach).
2. Runs matching engine (`/ops/requests/[id]`) across 5–50 km radius, confirms match, builds and sends quote.
3. Tracks order lifecycle (`CONFIRMED` → `PACKED` → `DISPATCHED` → `DELIVERED`) at `/ops/orders`.
4. Reviews funnel metrics, SLA breaches, top requested/unfilled parts, and exports CSV at `/ops/analytics`.

---

## 5. Functional Requirements Summary

- **Auth & Onboarding (`FR-AUTH`):** Phone + 6-digit OTP (10m expiry, 60s resend cooldown), organization types (`FACTORY`, `DEALER`, `REPAIR_SHOP`, `ADMIN`), admin seller verification (`FR-AUTH-05`).
- **Requests & Multimodal AI Triage (`FR-REQ`, `FR-AI`):** Multi-line requests (`SF-YYYY-XXXX`), Line-Down SOS broadcast (WhatsApp + SMS), **Groq Vision Snap-to-Part** (photo → part number/specs/equivalents), **Groq Whisper Voice SOS** (Hindi/Marathi/Gujarati/Hinglish/English voice note → structured SOS), and **AI Cross-Reference Equivalents** with live nearby stock lookup.
- **Inventory & AI Register OCR (`FR-INV`):** Manual + Excel/CSV upload (<30s for 100 rows) + **Groq Vision Photo-to-Stock OCR** (with Tesseract.js fallback), normalized part numbers, freshness labels, bulk-zero & confirm-all.
- **Matching (`FR-MATCH`):** 4-tier matching: Exact normalized match → alias/fuzzy fallback → **AI Semantic Cross-Reference Equivalents** → Haversine radius filter → weighted score (`35%` freshness, `30%` distance, `20%` quantity, `15%` reliability).
- **Agentic WhatsApp Bot (`FR-WA`):** Understands natural Hinglish/Hindi/English messages and part photos directly (fast-tracking SOS creation & 5 km broadcast) with deterministic menu fallback.
- **Live Line-Down War Room (`FR-WAR`):** Real-time SSE dashboard (`/war-room`) featuring an expanding `5 km → 25 km` sonar radar, live `₹` downtime loss ticker & savings estimate, matched suppliers, and SMS broadcast feed.
- **Quotes & Orders (`FR-QUOTE`):** 2-hour quote validity, idempotent order creation on `CONFIRM`, photo-on-delivery verification, offline payment status (`PENDING`, `COD`, `PAID`), full audit logging.
- **Multi-Language & Accessibility:** Full UI support in **English, हिन्दी (Hindi), मराठी (Marathi), and ગુજરાતી (Gujarati)** plus an interactive **Guide** modal.

---

## 6. Success Metrics (Pilot Targets)

| Metric | Target |
|---|---|
| Requests per week | 30+ |
| Match rate | 60%+ |
| Quote-to-order conversion | 40%+ |
| Median request-to-quote time | < 2 hours |
| Median quote-to-delivery time | < 6 hours |
| Stale inventory | < 30% |
