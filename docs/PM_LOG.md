# TradeAI PM Log

## Current roadmap (Stage 1)
1. [x] Publish Single Basic Report price + pay button (Razorpay Orders, test mode)
2. [x] Test-mode payment verify + webhook (real test payment verified; webhook script 3 PASS; merged to main 28 Nov)
3. [x] Persist signup plan/source/country/product (merged + pushed to main 29 Nov)
4. [ ] Refund + data-source disclaimers - IN PROGRESS (branch codex/disclaimers)
5. [ ] Manual GST invoice process
6. [ ] Funnel analytics events (register_success, report_generated, checkout_started, payment_verified)
7. [ ] Receipt email (one provider)
8. [ ] Customer interviews (founder, no code)

Then Stage 2: Razorpay Subscriptions + UPI AutoPay, period-end enforcement, in-app GST invoices, PDF export, data-driven expansion beyond Phase 1, real buyer leads, API smoke tests + CI.

## Decisions
- 2026-11-28: 30-day test, budget ₹25,000. ChatGPT Plus (not Pro) + top-up credits only if blocked. Keep 9 markets; lead marketing with UAE + Kenya. YouTube faceless channel (AI avatar intro/outro + animations) for East Africa; Udemy deferred to month 2.

- 2026-11-29: Team = Codex on ChatGPT Plus only. No Cursor. One task at a time, kept small for Plus limits. Step 4 moved to Codex.

## Task entries
| Date | Engineer | Task | Verdict | Files | Next |
|---|---|---|---|---|---|
| 2026-11-28 | Codex | Step 1: public plans endpoint + price on pricing page + pay button | Accept (pending founder manual test). Real diff 86 lines; verify/webhook/HMAC unchanged; no hardcoded price. Branch codex/single-basic-report-checkout | billingController.js, billingRoutes.js, billingApi.js, pricing.js, pages/pricing.html | Founder: manual test + commit. Cursor: remove 'payments coming soon' line |
| 2026-11-28 | Codex | Step 2: local signed webhook test script (scripts/testRazorpayWebhook.js, npm run test:webhook) | Accept (pending founder run: 3 PASS). 90-line script, secret redacted, no app code changed | backend/scripts/testRazorpayWebhook.js, backend/package.json | Founder: run script, confirm dashboard plan, commit, merge to main. Next Codex: step 3 |
| 2026-11-28 | Codex | Step 3: persist signup plan/source/country/product (signupContext on User) | Accept with fixes (PM reviewed branch diff directly). Real change ~52 lines in 3 files, data-driven, sanitised. Fixes: paid-plan signups skip privacy step; plan id hardcoded in auth.js; CRLF churn across 10 files incl. billing | authController.js, User.js, js/auth.js | Founder: restore 7 untouched files. Codex: fix-up prompt. Cursor: step 4 disclaimers after fix-up committed |
| 2026-11-28 | Codex | Step 3 re-check (23:58 IST) | Fix-up NOT yet applied: diff unchanged since review, CRLF churn still in 7 files | same | Founder: restore 7 files, paste fix-up v2 (privacy step kept for all, plan via safe next= param). Cursor holds |
| 2026-11-29 | Codex | Step 3 fix-up: privacy step for all signups, plan via next=pricing (literal only) | Accept (PM read diff: 16+/10- in js/auth.js only, no hardcoded plan, no open redirect). Pending founder manual test | js/auth.js | Founder: 4-step test, commit, merge to main. Cursor: step 4 refund + data-source lines (founder confirms refund rule) |
| 2026-11-29 | Codex | Step 4: refund rule (terms #refunds) + data-source line on pricing and report | Accept (PM read diff: 40+/2- in 3 HTML files, honest wording, labels kept). Founder must confirm support@tradeai.com is a real inbox | pricing.html, export-opportunity-report.html, terms-and-conditions.html | Founder: 375px test, commit, merge. Next Codex: step 6 (analytics.js not loaded on register/pricing/report, so existing checkout events are dropped) |
| 2026-11-29 | Codex | Step 4 fix-up: checkout only for plans with published priceInr, others Register Interest; founder hand-fixed #currentYear crash + 'payments coming soon' copy | Accept (PM read diff; data-driven via /billing/plans; Prettier reformat churn in pricing.html from format-on-save, harmless). Typo 'usage,document' to fix | js/pricing.js, pages/pricing.html | Founder: test backend on/off, commit Step 4, merge, start step 6 |
