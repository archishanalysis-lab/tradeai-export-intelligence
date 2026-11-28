# TradeAI Tasks

## Main Goal

Build TradeAI as an AI-powered export-import intelligence platform for Indian exporters, importers, SMEs, consultants and trade teams.

Current focus is not random feature building. The acquisition journey is connected at MVP level:

```txt
Landing Page
->
Countries / Corridors / Country Pages
->
Export Opportunity Report / Pricing
->
Register
->
Dashboard Personalization
->
Buyer discovery / Reports / Marketplace MVP
->
Billing, secure auth and production readiness
```

## Important Existing Docs

Do not recreate these files. They already exist inside `docs/`:

```txt
docs/API_TEST_CHECKLIST.md
docs/TESTING_WORKFLOWS.md
docs/DEPLOYMENT_STAGING.md
docs/PRODUCTION_LAUNCH_CHECKLIST.md
```

Use them for API testing, staging deployment, smoke tests and production launch checks.

## Completed Pages / Work

### Acquisition Flow

- [x] `index.html` updated for 9 target countries and corridors
- [x] `pages/register.html` updated for selected plan/source tracking
- [x] `pages/pricing.html` updated for TradeAI pricing flow
- [x] `pages/countries.html` created
- [x] `pages/corridors.html` created
- [x] `pages/export-opportunity-report.html` created

### Corridor Pages

- [x] `pages/india-kenya.html`
- [x] `pages/india-tanzania.html`
- [x] `pages/india-uganda.html`
- [x] `pages/india-rwanda.html`
- [x] `pages/india-uae.html`
- [x] `pages/india-saudi-arabia.html`
- [x] `pages/india-oman.html`
- [x] `pages/india-qatar.html`
- [x] `pages/india-china.html`

### Core MVP Workflows

- [x] JWT authentication and protected page guard flow
- [x] Trade Copilot backend route with protected ask/history, usage limits and rule-engine fallback
- [x] Export Opportunity Report and Trade Readiness Report MVP flows
- [x] Saved report history, download/export support and report usage limits
- [x] Marketplace MVP for companies, suppliers, importers and products with sample/demo fallback labeling
- [x] Contact page smart prefill from acquisition query parameters
- [x] Dashboard personalization from signup/acquisition metadata in localStorage
- [x] `sitemap.xml` created for public pages
- [x] `robots.txt` created with sitemap reference

## Register Tracking Requirements

The register page should capture and preserve these values from URL query parameters and localStorage:

```txt
plan
billing
source
intent
country
product
reportType
```

Example URL:

```txt
register.html?plan=Free&source=india-kenya&intent=kenya-report&country=kenya&product=turmeric
```

## Next Priority Tasks

### 1. Razorpay / Billing Readiness

Verify Razorpay environment variables, checkout readiness, webhook configuration and final plan rules before enabling real paid flows.

### 2. httpOnly Secure Cookie Auth Strategy

Move production auth toward secure httpOnly cookies where deployment policy requires it, while preserving current JWT behavior until migration is planned and tested.

### 3. Redis / Upstash Queue Wiring

Replace memory-queue assumptions with Redis-backed jobs when report, AI or notification workloads need durable background processing.

### 4. KYC, Moderation And Admin Workflow Completion

Finish operational policy and workflow details for KYC review, marketplace moderation, admin review queues and trust signals.

### 5. Route-Specific Anti-Spam Throttles

Add route-specific throttles for public write endpoints such as contact, report-request and marketplace-intro submissions.

### 6. Zod Validation For Report Generation

Add request-body validation to report-generation endpoints so AI/report payloads are constrained like buyer, product and inquiry endpoints.

### 7. Production Launch Verification

Verify the full deployed stack: Vercel frontend, Render backend, MongoDB Atlas, Cloudinary uploads and Razorpay readiness.

### 8. Header/Footer Cleanup

Make major pages consistently link to:

```txt
Home
Countries
Corridors
Reports
Pricing
Contact
Login
Register
```

Important pages to check first:

```txt
index.html
pages/register.html
pages/login.html
pages/pricing.html
pages/contact.html
pages/countries.html
pages/corridors.html
pages/export-opportunity-report.html
```

Do not edit every page randomly. Work in small batches.

## Backend Status Notes

The frontend acquisition flow is now stable enough for backend hardening. Several previously planned backend pieces are already implemented at MVP/scaffold level:

- Signup/acquisition metadata is accepted during registration, with dashboard personalization still driven by frontend localStorage.
- Report request model, API and admin review surface exist.
- Razorpay checkout, verification and webhook scaffold exist, but production billing readiness is still pending environment verification and final plan rules.
- AI report generation/export and saved dashboard report history exist at MVP level with OpenAI/rule-engine fallback behavior.

Existing user metadata shape:

```js
signupMeta: {
  selectedPlan: String,
  selectedBilling: String,
  source: String,
  intent: String,
  country: String,
  product: String,
  reportType: String
}
```

Existing report request shape:

```js
ReportRequest {
  user,
  product,
  country,
  corridor,
  reportType,
  status,
  paymentStatus,
  createdAt
}
```

## Do Not Touch Unless Specifically Asked

```txt
.env
backend/.env
node_modules/
backend/node_modules/
package-lock.json
payment secrets
API keys
MongoDB URI
JWT secret
existing docs inside docs/
```

## Current Priority Order

```txt
1. Razorpay/billing - env var verification and final plan rules
2. httpOnly secure cookie auth strategy
3. Redis/Upstash queue wiring
4. KYC, moderation and admin workflow completion
5. Route-specific anti-spam throttles on contact/report-request/marketplace-intro
6. Zod validation on report-generation request bodies
7. Production launch verification across Vercel, Render, MongoDB, Cloudinary and Razorpay
8. Header/footer cleanup on major pages
```

## Working Rule For Codex

For every task:

```txt
1. Read PROJECT_OVERVIEW.md, ARCHITECTURE.md, TASKS.md and CODEX_RULES.md first.
2. Identify exact files needed.
3. Explain planned changes.
4. Ask permission before major edits.
5. Edit only necessary files.
6. Summarize changed files.
7. Suggest exact next test.
```
