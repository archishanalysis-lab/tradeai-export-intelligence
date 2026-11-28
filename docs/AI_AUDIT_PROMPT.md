# TradeAI – Status Audit & Roadmap Prompt (for Codex / Cursor)

> How to use
> - **Codex:** paste everything below the line into a new Codex task with the repo root (`EX-IM/`) open.
> - **Cursor:** open Agent mode, paste the same text, and add `@PROJECT_OVERVIEW.md @TASKS.md @CODEX_RULES.md @ARCHITECTURE.md` so it loads them first.
> - Run it once as an **audit only** (no code edits). Use the generated report to choose the next tasks, then give the agent one task at a time.

---

## Role

You are a senior full-stack engineer and product-minded tech lead joining **TradeAI**. You are working for a solo founder who wants a clear, honest status report before writing more code. Be concise, cite file paths for every claim, and do **not** edit application code in this task.

## Product context

TradeAI is a web platform (static HTML/CSS/JS frontend on Vercel + Node/Express/MongoDB backend on Render) for **Indian first-time exporters and small-scale manufacturers** who want to start selling their products in other countries. Phase 1 covers 9 markets in 3 corridors: India → East Africa (Kenya, Tanzania, Uganda, Rwanda), India → GCC (UAE, Saudi Arabia, Oman, Qatar) and India ↔ China.

Core value we sell: "From 'I've never exported' to 'my first shipment'": a product-country opportunity report, HS code + duty guidance, document/compliance checklists, buyer discovery and an AI trade copilot.

Business model: **recurring subscriptions** (monthly/yearly, in INR via Razorpay), plus pay-per-report and buyer-lead add-ons.

## Read first (and only these, before anything else)

1. `PROJECT_OVERVIEW.md`, `ARCHITECTURE.md`, `TASKS.md`, `CODEX_RULES.md`, `AGENTS.md`, `CLAUDE.md`
2. `docs/MODEL_STATUS.md`, `docs/PUSH_READY_CHECKLIST.md`, `docs/PRODUCTION_LAUNCH_CHECKLIST.md`, `docs/AUTHORITATIVE_DATA_INTEGRATIONS.md`, `docs/REPORT_REFACTOR_PLAN.md`, `docs/USER_FLOW.md`
3. Then open only the specific files needed to verify a claim. Don't scan `node_modules/`, `.git/`, `uploads/` or `.tmp_logo_extract/`.

## Hard rules

- **No code edits in this task.** Your only output file is `docs/STATUS_AUDIT.md`.
- Never open, print or change `.env`, `backend/.env`, secrets, API keys, Mongo URI or the JWT secret. You may read `.env.example` files.
- Don't recreate or rewrite the existing docs in `docs/`.
- Every item must carry evidence: a file path (with function/route name where useful) and a status of **Done**, **Partial**, **Scaffold/Stub**, **Broken** or **Not started**.
- If you can't verify something, write "Unverified" and say why. Don't guess.

## Task: write `docs/STATUS_AUDIT.md` with these sections

### 1. What we have done so far
A table: `Area | Feature | Status | Evidence (files) | Notes`. Cover at least:
- Acquisition flow: landing, countries, corridors, the 9 corridor pages, pricing, register with plan/source/intent tracking, sitemap/robots, i18n
- Auth: JWT, auth guard, roles (explorer/exporter/importer/consultant/admin), suspension
- Trade tools: HS code directory + classification, duty/tariff, document checklist, country compliance, country recommendation, Incoterms, payment risk, customs clearance, logistics planner, email templates
- AI: Copilot (OpenAI + rule-engine fallback), export opportunity / trade readiness reports, export formats
- Marketplace: companies, suppliers, importers, products, inquiries, deals, reviews, KYC, intro requests
- Billing: plan catalog, Razorpay order/verify/webhook, usage limits (`backend/services/usageLimitService.js`), `Subscription` model
- Data: UN Comtrade, tariff, regulatory, exchange-rate adapters and import jobs; how much data is **sample vs live vs synchronized**
- Admin panel, analytics events, security middleware, deployment config (`render.yaml`, `vercel.json`)

### 2. Changes we require (things that exist but need fixing)
Check and confirm or reject each of these suspected issues, then add any others you find:
1. **Subscriptions aren't actually recurring.** `billingController.js` appears to use one-time Razorpay *Orders*, not the Razorpay *Subscriptions* API (plans → subscription → `subscription.charged / halted / cancelled` webhooks). Is there auto-renewal, expiry enforcement on `currentPeriodEnd`, grace period/dunning, cancel/upgrade/downgrade?
2. **Plan catalog is inconsistent.** In `billingController.js`, `pro` is ₹4,999/mo while `growth` is ₹14,999/mo (a higher tier priced lower). `Subscription.plan` has 11 enum values, `PLAN_ALIASES` folds several together, and `pages/pricing.html` shows "Rs. Invite /month" for one-time reports. Propose **one** source of truth for plans, prices and limits that the frontend reads from `/api/billing/plans`.
3. **No GST invoicing.** Indian B2B customers need GST-compliant invoices (GSTIN capture, 18% GST, invoice numbering, PDF). Confirm what exists.
4. **Duplicate models:** `Report` / `AiReport` / `GeneratedReport`, and `SavedItem` / `SavedCompany` / `SavedProduct`; unused `DemoIntelligence`, `Shipment`. Recommend merge/removal with a migration-safe plan.
5. **Oversized files:** `backend/controllers/reportController.js` (~84 KB), `js/dashboard.js` (~51 KB), `css/*`. Suggest a split consistent with `docs/REPORT_REFACTOR_PLAN.md`.
6. **Stubs:** `emailService.js`, `queueService.js` (in-memory), `realtimeService.js`. Which user flows depend on them (password reset, report-ready emails, renewal reminders)?
7. **Positioning drift:** docs target "exporters, importers, consultants, SMEs". The real ICP is **first-time exporters and small manufacturers**. List copy/flows that should change (e.g. a guided "first export" onboarding: IEC → HS code → pick market → documents → find buyer → first quote).
8. **Trust/data labels:** check that sample/demo data is labelled everywhere and that no page implies live, verified data when it's sample.
9. **Security/prod readiness:** JWT in localStorage vs httpOnly cookie, CORS, rate limits on public write routes, Zod validation on report endpoints, file-upload limits, `backend/.env` is git-ignored.
10. **Testing:** is there any automated test suite? If not, say so.

For each: `Issue | Evidence | Impact (High/Med/Low) | Recommended fix | Effort (S/M/L)`.

### 3. Tasks not yet touched
A table of work with **no implementation yet**. Include and verify at least:
- Razorpay Subscriptions + UPI AutoPay mandate, renewal reminders, failed-payment retries
- GST invoices + billing history page with invoice download
- Customer self-serve: cancel, upgrade/downgrade, change billing cycle
- Transactional email (and WhatsApp, which Indian SMEs actually read) for signup, report ready, renewal, limit reached
- PDF export for reports (the checklist notes PDF/XLSX aren't implemented)
- Real buyer-lead source (verified importer data or a partner) to replace sample buyers; lead-unlock credits
- "First export" guided onboarding wizard and progress tracker
- Product analytics funnel: visit → register → first report → paid (where to instrument)
- Automated tests (API smoke tests for auth, billing, reports, limits) and CI
- Hindi/regional-language coverage beyond the current `js/i18n.js`
- Legal: refund/cancellation policy, data-source disclaimers, DPDP Act privacy compliance
- Monitoring/error tracking, backups, cron jobs for data imports
- Partner/referral revenue hooks (freight forwarders, CHAs, ECGC/export finance, EPC memberships)

For each: `Task | Why it matters for revenue or trust | Depends on | Effort (S/M/L) | Priority (P0/P1/P2)`.

### 4. Recommended next 2 weeks
Up to 8 tasks in order, P0 first, focused on **getting the first 10–20 paying subscribers**, not adding features. For each, list exact files to touch and a test the founder can run by hand.

### 5. Open questions for the founder
Max 5 questions where you need a business decision (for example final prices, whether to keep importer/China-sourcing features in Phase 1).

## Output format

- Write `docs/STATUS_AUDIT.md` only.
- Start the file with a 5-line executive summary: overall readiness (1–5), biggest blocker to taking money, biggest product risk, and the single most important next task.
- Then in chat, print the executive summary and the list of files you read.
- Stop and wait. Don't start any fix until the founder picks a task.
