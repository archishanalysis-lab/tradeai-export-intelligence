# TradeAI status audit

Audit date: 26 Nov 2026. Code was read, not changed. Production Render, Vercel, Razorpay dashboard, and Mongo data were not checked.

## Executive summary

1. Paid-launch readiness: **2 / 5**. The acquisition site, auth, reports, and trade tools exist. Taking money does not.
2. Biggest blocker to taking payments: no public INR price is set, and pricing buttons go to registration, not checkout. `TRADEAI_BETA_SINGLE_BASIC_REPORT_PRICE_INR` is blank in `backend/.env.example`, and `createCheckoutSession` rejects a missing price.
3. Biggest product risk: a paying exporter can treat rule-engine, master, or sample HS, duty, compliance, and buyer output as official customs or buyer intelligence.
4. Single most important next task: publish one INR price for **Single Basic Report** and send that pricing button into the existing Razorpay order checkout.
5. Do not add features until that one paid report can be bought, fulfilled, and invoiced by hand.

---

## 1. What we have done so far

| Area | Feature | Status | Evidence (files) | Notes |
| --- | --- | --- | --- | --- |
| Acquisition | Landing page | Done | `index.html` hero “Find the best export country for your product.” | Public page exists. Copy is product-country fit, not a “first shipment” wizard. |
| Acquisition | Countries and corridors | Done | `pages/countries.html`, `pages/corridors.html` | Linked from the acquisition flow described in `TASKS.md`. |
| Acquisition | 9 corridor pages | Done | `pages/india-kenya.html`, `india-tanzania.html`, `india-uganda.html`, `india-rwanda.html`, `india-uae.html`, `india-saudi-arabia.html`, `india-oman.html`, `india-qatar.html`, `india-china.html` | Listed as complete in `TASKS.md`. Page-by-page content quality was not re-read. |
| Acquisition | Pricing page | Partial | `pages/pricing.html` plans Free / Single Basic / Detailed Assisted / Monthly Pilot | Paid cards show **Rs. Invite**. Buttons go to `register.html`, and the page says payments are coming soon. |
| Acquisition | Register tracking | Partial | `pages/register.html` hidden fields `selectedPlan`, `selectedBilling`, `signupSource`, `signupIntent`, `selectedCountry`, `selectedProduct`, `selectedReportType`; `js/auth.js` `register` body | Plan, billing, and report type stay in the form and `localStorage`. The API body sends only `signupSource`, `signupIntent`, `interestCountry`, `interestProduct`. |
| Acquisition | Sitemap and robots | Done | `sitemap.xml` includes pricing and `india-kenya` / `india-china`; `robots.txt` points at the Vercel sitemap | Deployed URL in the files is `tradeai-export-intelligence.vercel.app`. Live crawl was not verified. |
| Acquisition | i18n | Partial | `js/i18n.js` languages en, hi, gu, mr, ta, te, bn, es, ar, zh; `ENABLE_LANGUAGE_SWITCHER = false` | Dictionaries exist. The switcher is off, so visitors stay on English. |
| Auth | JWT session | Partial | `backend/controllers/authController.js` `setAuthCookie`; `backend/middleware/authMiddleware.js` `protect` | Login sets an httpOnly `tradeai_token` cookie. Middleware also accepts `Authorization: Bearer`. `js/auth.js` `loginUser` removes any stored token. Cross-site cookies between Vercel and Render were not verified in production. |
| Auth | Auth guard | Done | `js/authGuard.js`, `js/auth.js` protected page list | Frontend still keys off a logged-in flag and user object, not a readable JWT. |
| Auth | Roles | Done | `backend/models/User.js` enum `admin`, `explorer`, `exporter`, `importer`, `consultant`, `sme` | Public register does not offer admin. `docs/USER_FLOW.md` maps dashboards. |
| Auth | Suspension | Done | `authMiddleware.js` blocks `status === "suspended"`; `loginUser` returns 403 for suspended users | Deleted-user path is “user not found”, not a separate deleted state. |
| Auth | Password reset | Scaffold/Stub | `authController.js` `requestPasswordReset`; `backend/services/emailService.js` `sendEmail` | Email is logged outside production. No reset token or link is created. |
| Trade tools | HS directory and classification | Partial | `backend/routes/tradeRoutes.js` HS limiter; `backend/models/HsCode.js`; `docs/PUSH_READY_CHECKLIST.md` | Master/curated data. Checklist requires sample/manual labels. Not an official live classifier. |
| Trade tools | Duty and tariff | Partial | `backend/services/integrations/tariffAdapter.js`; `js/duty-tariff.js` | Stored tariff records, or an explicit “no sample substitute” message. WTO live API is not configured (`docs/AUTHORITATIVE_DATA_INTEGRATIONS.md`). |
| Trade tools | Documents, compliance, country recommendation, Incoterms, payment risk, customs, logistics, email templates | Partial | `docs/USER_FLOW.md` trade tools; `backend/routes/tradeRoutes.js` `generateCommunicationMessage`; `backend/controllers/reportController.js` rule-engine payment and Incoterm text | Guidance exists and is mostly rule-engine or curated. It is decision-support, not a customs ruling. |
| AI | Copilot | Partial | `backend/routes/copilot.js`; `backend/server.js` mounts `/api/copilot` | Protected ask/history, usage limits, OpenAI when configured, rule-engine fallback. Provider readiness in production is Unverified. |
| AI | Export opportunity and trade readiness reports | Partial | `backend/routes/reportRoutes.js` `POST /generate`, `/opportunity`, `/trade-readiness`; `reportController.js` | Logged-in reports can be saved. Content is AI or rule-engine. Public generate routes have rate limits and no Zod schema. |
| AI | Export formats | Partial | `reportController.js` export sets `text/csv` or `txt` (`format === "csv"`) | CSV and plain text only. PDF and XLSX report export are not implemented (`docs/PUSH_READY_CHECKLIST.md`). |
| Marketplace | Companies, suppliers, importers, products | Partial | `docs/USER_FLOW.md` `/api/marketplace/*`; `backend/models/CompanyProfile.js`, `Product.js` | Backend connected. Empty states can show sample cards. |
| Marketplace | Inquiries, deals, reviews, KYC, intro requests | Partial | `Inquiry.js`, `Deal.js`, `CompanyReview.js`, `KycDocument.js`, `MarketplaceIntroRequest.js`; admin routes in `docs/USER_FLOW.md` | MVP review tools exist. Operational policy is still open (`TASKS.md` item 4). |
| Billing | Plan catalog | Partial | `billingController.js` `planCatalog`; `usageLimitService.js` `PLAN_LIMITS` | Checkout only allows `single_basic_report`, `detailed_assisted_report`, `monthly_pilot`. `growth` / `pro` / `enterprise` prices exist in code and are not sellable. |
| Billing | Razorpay order, verify, webhook | Scaffold/Stub | `createCheckoutSession` calls `https://api.razorpay.com/v1/orders`; `verifyRazorpayPayment`; `handleRazorpayWebhook` accepts `payment.captured` and `payment.failed` | HMAC verify and webhook signature checks exist. This is a one-time Order, not a Razorpay Subscription. Live keys are blocked unless `RAZORPAY_ALLOW_LIVE=true`. Env values were not opened. |
| Billing | Usage limits | Done | `backend/services/usageLimitService.js` `isActiveForPlan`, feature counters | Limits are enforced in code. `currentPeriodEnd` is not one of the checks. |
| Billing | Subscription model | Partial | `backend/models/Subscription.js` | Stores plan, status, `currentPeriodEnd`, `providerSubscriptionId`, usage. No code path creates a Razorpay subscription. |
| Billing | Cancel | Partial | `billingRoutes.js` `POST /cancel`; `cancelSubscription` | Downgrades to free immediately. Refunds are a support message, not an automated refund. |
| Data | UN Comtrade | Partial | `backend/services/integrations/comtradeAdapter.js` classification `live` or `unavailable` | Live only when the key works. Failure does not invent sample rows. Whether the key is set in Render is Unverified. |
| Data | Tariff | Partial | `tariffAdapter.js` uses stored record classification or `unavailable` | Synchronized only after an import job. Not a live WTO pull. |
| Data | Regulatory | Partial | `regulatoryAdapter.js` classification `synchronized` or `unavailable` | Manual authorised import. AI summaries stay non-authoritative until reviewed (`docs/AUTHORITATIVE_DATA_INTEGRATIONS.md`). |
| Data | Exchange rates | Partial | `exchangeRateAdapter.js` `live`, then cache `synchronized`, else `unavailable` | Depends on `EXCHANGE_RATE_API_URL`. Not verified externally. |
| Data | Import jobs | Partial | `backend/package.json` scripts `job:regulatory`, `job:exchange-rates`, `job:tariffs`, `job:trade-statistics`, `job:stale-records`, `job:failed-retry` | Scripts exist. `render.yaml` has no cron service. Scheduling is Unverified. |
| Admin | Admin panel | Partial | `pages/admin-panel.html`; `docs/USER_FLOW.md` `/api/admin/*` | Users, KYC, buyers, products, inquiries, reports, contacts. Operational completeness was not clicked through. |
| Analytics | Event ingest | Partial | `js/analytics.js` `track` sends `page_view` and `[data-track]` clicks; `POST /api/analytics/events` in `analyticsController.js` `trackAnalyticsEvents` | Public write. No dedicated funnel events for register, first report, or payment were found. |
| Security | Middleware | Partial | `backend/server.js` helmet, CORS allowlist, `apiRateLimit` 300/15 min, mongo sanitize, CSRF when the session cookie exists | Global limit exists. Contact and marketplace-intro posts have Zod validation and no route-specific throttle (`contactRoutes.js`, `marketplaceIntroRoutes.js`). |
| Security | Upload limits | Done | `backend/middleware/uploadMiddleware.js` 8 MB and an allowlist of image/pdf/xlsx/docx | Login required on upload routes per `docs/USER_FLOW.md`. |
| Security | Secrets ignore | Done | `.gitignore` lists `.env` and `backend/.env` | File contents were not opened. |
| Deploy | Render and Vercel | Partial | `render.yaml` web service `tradeai-backend`; `vercel.json` static site | Config is in repo. Live health, Atlas, Cloudinary, and Razorpay were not verified. `ALLOW_DEMO_SEED` is not set in `render.yaml`. |

---

## 2. Changes we require

| Issue | Evidence | Impact | Recommended fix | Effort |
| --- | --- | --- | --- | --- |
| Subscriptions are not recurring. Confirmed. | `createCheckoutSession` posts to `/v1/orders`. Webhook ignores every event except `payment.captured` and `payment.failed`. No `subscription.charged`, `halted`, or `cancelled`. `getCurrentPeriodEnd` writes a date; `usageLimitService.js` `isActiveForPlan` never reads `currentPeriodEnd`. `cancelSubscription` sets free immediately. No upgrade or downgrade between paid plans. | High | For the first customers, sell the one-time report that the code already supports. Add Razorpay Subscriptions, dunning, and period-end expiry only after that offer has paying users. | L for real auto-renewal. S to keep selling one-time reports honestly. |
| Plan catalog is inconsistent. Confirmed. | `planCatalog.pro.priceMonthly` is 4999 and `growth` is 14999, while Pro has higher Copilot and report limits in `PLAN_LIMITS`. `Subscription.plan` enum has 11 values. `PLAN_ALIASES` folds `premium_exporter` and `verified_supplier` into growth, and `ai_insights` / `ai_pro` into pro. `pages/pricing.html` shows “Rs. Invite /month” on three paid cards. There is no `GET /api/billing/plans`. `GET /api/billing/status` is login-only. | High | One catalog: the beta offers already in `planCatalog`, with INR amounts from env, returned by a public plans endpoint. Delete or hide `growth` / `pro` prices until you intend to sell them. Pricing page should render that payload. | M |
| No GST invoicing. Confirmed. | `Payment.invoiceUrl` is an unused string field. No GSTIN capture, tax rate, invoice number, or invoice PDF in billing code. | High for Indian B2B | For the first 10–20 payments, issue a numbered GST invoice outside the app (or a one-page PDF you send by email). Build in-app GST only after the price and checkout work. | S manual, L in-app |
| Duplicate report and saved-item models. Confirmed, do not merge yet. | `docs/MODEL_STATUS.md`: `GeneratedReport.js`, `DemoIntelligence.js`, and `Shipment.js` have no controller/route import. `Report.js` and `AiReport.js` are both active. `SavedItem.js`, `SavedCompany.js`, and `SavedProduct.js` are all used by `savedItemController.js`. Seed still writes `DemoIntelligence`. | Med | Leave active models alone. Stop writing new code against `GeneratedReport`, `Shipment`, and `DemoIntelligence`. Remove them only in a later migration after confirming no Mongo collections are still queried by scripts. | M |
| Oversized files. Confirmed. | `backend/controllers/reportController.js` 83,978 bytes, 1,902 lines. `js/dashboard.js` 51,260 bytes, 1,815 lines. `css/main.css` 61 KB, `css/responsive.css` 46 KB, `css/dashboard.css` 41 KB. | Med | Follow `docs/REPORT_REFACTOR_PLAN.md`: extract exporter, then limiter, then generator. Do this after the first paid offer, not before. | L |
| Email, queue, and realtime are stubs. Confirmed. | `emailService.js` `sendEmail` only logs. Callers: password reset and `inquiryController.js`. `queueService.js` is an in-memory array; only `tradeDataController.js` calls `runJobInline`. `realtimeService.js` `publishEvent` has no other importer. | High for reset and receipts; Low for realtime | A receipt email matters once someone pays. Password reset can stay “contact support” until then. Do not block the first sale on Redis or websockets. | M for one email provider |
| Positioning drift. Confirmed. | `PROJECT_OVERVIEW.md`, `AGENTS.md`, and `pages/pricing.html` still address exporters, importers, and consultants. `index.html` is closer to the ICP. No first-export wizard (`IEC → HS → market → documents → buyer → quote`) exists in `js/`. | Med | Keep the public homepage on first-time export. Do not rebuild the importer and China flows in the next two weeks. Hide or relabel them only if you choose that in the questions below. | M |
| Trust labels. Partial, not fully clean. | Report page states SAMPLE / DEMO / Rule Engine (`pages/export-opportunity-report.html`). `duty-tariff.js` refuses to invent a tariff. `buyerController.js` labels `isDemo` as Sample/demo. `tradeDataService.js` can still say “Showing MVP sample data”. Some dashboard copy says “TradeAI report” when `isDemo` is false (`js/dashboard.js`). | High | On the paid report, keep source, date, and “not customs or legal advice” on the first screen. Do not remove those labels to make the page look more official. | S |
| Security and production readiness. Mixed. | Cookie auth is implemented (`setAuthCookie`, `credentials: "include"` in `js/api.js`). Bearer tokens still work. CORS is an exact allowlist in `server.js`. Report generation routes have no Zod (`reportRoutes.js`). Public contact, report-request, marketplace-intro, and analytics writes rely on the global limiter. `.env` files are gitignored. | Med | Zod on report generation and tighter limits on public writes are worth doing, but they are not the payment blocker. Confirm in a browser that login survives Vercel → Render before calling cookie auth done. | M |
| No automated tests. Confirmed. | `backend/package.json` has no `test` script. No `.github` workflow files. `docs/API_TEST_CHECKLIST.md` and `docs/TESTING_WORKFLOWS.md` are manual. | Med | Add a small API smoke script after the paid path is stable. Do not start with a large suite. | M |
| Signup plan is dropped. Extra, confirmed. | `pages/register.html` fills `selectedPlan`, `selectedBilling`, `selectedReportType`. `js/auth.js` does not send them. `User.js` has no plan/billing/reportType signup fields. `TASKS.md` `signupMeta` object is not in the backend. | High for knowing who to charge | Persist `selectedPlan` on the user or organization at register, and show that plan on the dashboard with a pay button. | S |
| Pricing copy contradicts checkout. Extra, confirmed. | `pages/pricing.html` says “Payments are coming soon” and “Register Interest”. `createCheckoutSession` can create an order when a price and Razorpay test key exist. | High | One sentence and one button: price, then pay. Until the price exists, say “Price not published” rather than “Invite /month”. | S |

---

## 3. Tasks not yet touched

| Task | Why it matters for revenue or trust | Depends on | Effort | Priority |
| --- | --- | --- | --- | --- |
| Razorpay Subscriptions, UPI AutoPay, renewal reminders, failed-payment retries | Needed for a true monthly subscription. Not needed to sell the first report. | A published price and a working one-time order | L | P1 after the first paid report |
| GST invoices and a billing history page with download | Indian businesses expect a tax invoice before they pay again. `GET /api/billing/payments` exists; invoice PDF does not. | Legal GSTIN and price inclusive or exclusive of 18% GST | M | P0 as a manual invoice; P1 in-app |
| Self-serve cancel, upgrade, downgrade, billing-cycle change | `POST /api/billing/cancel` only drops the user to free. No plan change. | Real recurring plans | M | P2 |
| Transactional email and WhatsApp for signup, report ready, renewal, limit reached | `sendEmail` does not deliver. WhatsApp send is not implemented. Company profile WhatsApp is a contact field only. | An email or WhatsApp provider account | M | P1 for the payment receipt |
| PDF report export | Export is csv/txt only (`reportController.js`). Checklist already says PDF/XLSX are out of scope. | Paid report content you are willing to freeze | M | P1, only if buyers ask for a file they can forward |
| Real buyer-lead source and lead-unlock credits | Buyer discovery can be sample/demo (`buyerController.js`, marketplace empty states). Charging for leads before the source is real will break trust. | A data partner or a verified list you already have | L | P2 until the report itself is paid |
| First-export guided onboarding | The ICP path is not a product flow. Dashboard personalization is localStorage (`TASKS.md`, `js/dashboard.js`). | Persisted signup plan and country | M | P1 after checkout |
| Funnel analytics: visit → register → first report → paid | `page_view` and some `data-track` clicks exist. No payment or report event names were found in `js/analytics.js`. | The checkout button | S | P0 |
| API smoke tests and CI | No test runner and no GitHub Actions workflow. | Stable auth, billing, and report routes | M | P1 |
| Hindi and regional copy beyond `js/i18n.js` | Dictionaries exist and the switcher is disabled. | A decision to turn the switcher on for Hindi only | M | P2 |
| Refund policy, data-source disclaimer page, DPDP privacy update | `pages/terms-and-conditions.html` and `pages/privacy-policy.html` exist. Privacy file has no DPDP text. Refunds are a support sentence in `billingController.js`. | Your GST and refund rules | S | P0 for a short refund and data-source note before the first charge |
| Monitoring, backups, cron for data imports | Health check is in `render.yaml`. No Sentry (or similar) reference in app code. Jobs are npm scripts only. Atlas backups were not verified. | Render and Atlas access | M | P1 |
| Partner and referral hooks (freight, CHA, ECGC, EPC) | Not found as a revenue flow. | A named partner | L | P2 |

---

## 4. Recommended next 2 weeks

Goal: 10–20 people paying for one report. Not a subscription platform.

1. **Publish one price and one pay button.** Set `TRADEAI_BETA_SINGLE_BASIC_REPORT_PRICE_INR` locally (do not commit it). Change `pages/pricing.html` so Single Basic Report shows that rupee amount and, for a logged-in user, calls checkout. Files: `pages/pricing.html`, `js/pricing.js`, `js/api/billingApi.js`, `backend/.env.example` (name only). Hand test: logged-out click goes to register with `plan=single_basic_report`; logged-in click reaches Razorpay test checkout or a clear “price not configured” error, never a blank failure.
2. **Complete test-mode payment on the existing order flow.** Files: `backend/controllers/billingController.js` (`createCheckoutSession`, `verifyRazorpayPayment`, `handleRazorpayWebhook`), `backend/routes/billingRoutes.js`. Hand test: pay with a Razorpay test card, refresh `GET /api/billing/status`, confirm plan `single_basic_report` and status active. Then send a fake `payment.failed` webhook and confirm the plan does not activate.
3. **Save the chosen plan at registration.** Files: `js/auth.js` register payload, `backend/controllers/authController.js` `registerUser`, `backend/models/User.js`. Hand test: open `register.html?plan=single_basic_report&source=india-kenya&country=kenya&product=turmeric`, register, and confirm those values are on the user document. Dashboard should show “Your next step: pay for the Kenya turmeric report.”
4. **Write the two sentences a buyer needs before paying.** A refund rule (even “email us within 7 days”) and a data-source line on the pricing card and the report result. Files: `pages/pricing.html`, `pages/export-opportunity-report.html`, `pages/terms-and-conditions.html`. Hand test: the paid card and the report both say the output is decision-support and name sample, rule-engine, or live only when the API says so.
5. **Send yourself the first invoice by hand.** After a test payment, create one GST invoice PDF outside the app and store the link only if you later add `invoiceUrl` for real. No code required for the first copy. Hand test: the PDF shows your GSTIN, the buyer name, taxable value, 18% GST, and the report name.
6. **Instrument four events.** Files: `js/analytics.js`, `js/auth.js`, `js/api/billingApi.js`, report submit in `pages/export-opportunity-report.html`. Events: `register_success`, `report_generated`, `checkout_started`, `payment_verified`. Hand test: register and generate a report, then see those event names in `AnalyticsEvent` via the admin overview or a one-off database read you run yourself.
7. **Receipt email, still one provider.** Files: `backend/services/emailService.js`, the success path in `verifyRazorpayPayment`. Hand test: a test payment sends one email to the buyer with amount, plan, and “invoice follows”. If the provider is not ready, you send that email yourself and leave the code for week 3.
8. **Talk to 20 exporters before any new feature.** No code. Use the corridor pages and a sample report. Hand test: a simple sheet of who opened pricing, who registered, who asked for the paid report, and the objection (price, trust, or “I need a real buyer”).

Stop after item 2 if checkout still cannot take a test payment. Items 3–8 are useless until a rupee can move.

---

## 5. Open questions for me

1. What is the first price, in INR, for Single Basic Report, and is it inclusive of 18% GST? The code will not charge until this number exists.
2. Are you GST-registered, and will you issue the first invoices yourself? In-app GST should wait on that answer.
3. Should Phase 1 public pages keep importer, consultant, and India–China sourcing, or should the next two weeks show only first-time export into East Africa and the GCC?
4. Do you already have Razorpay test keys, and has Razorpay approved live payments? This audit did not open `.env` or the Razorpay dashboard.
5. Who are the first 20 people: manufacturers you can call, or cold visitors from the corridor pages? That choice decides whether week 2 is checkout polish or outreach.

---

## Verified vs not verified

Verified in code only: billing is one-time Orders; beta prices default to empty; pricing UI does not check out; report export is csv/txt; email delivery is a stub; no test script; cookie auth is implemented beside Bearer tokens; `currentPeriodEnd` is stored and not enforced.

Not verified: live Vercel and Render behaviour, Mongo contents, whether Comtrade or OpenAI keys are set, Razorpay webhook delivery, Atlas backups, and whether third-party cookies work between the Vercel site and the Render API.
