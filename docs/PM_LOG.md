# TradeAI PM Log

## Current roadmap (Stage 1)
1. [x] Publish Single Basic Report price + pay button (Razorpay Orders, test mode)
2. [ ] Test-mode payment verify + webhook — IN PROGRESS (test payment succeeded; webhook script accepted)
3. [ ] Persist signup plan/source/country/product
4. [ ] Refund + data-source disclaimers
5. [ ] Manual GST invoice process
6. [ ] Funnel analytics events (register_success, report_generated, checkout_started, payment_verified)
7. [ ] Receipt email (one provider)
8. [ ] Customer interviews (founder, no code)

Then Stage 2: Razorpay Subscriptions + UPI AutoPay, period-end enforcement, in-app GST invoices, PDF export, data-driven expansion beyond Phase 1, real buyer leads, API smoke tests + CI.

## Decisions
- 2026-11-28: 30-day test, budget ₹25,000. ChatGPT Plus (not Pro) + top-up credits only if blocked. Keep 9 markets; lead marketing with UAE + Kenya. YouTube faceless channel (AI avatar intro/outro + animations) for East Africa; Udemy deferred to month 2.

## Task entries
| Date | Engineer | Task | Verdict | Files | Next |
|---|---|---|---|---|---|
| 2026-11-28 | Codex | Step 1: public plans endpoint + price on pricing page + pay button | Accept (pending founder manual test). Real diff 86 lines; verify/webhook/HMAC unchanged; no hardcoded price. Branch codex/single-basic-report-checkout | billingController.js, billingRoutes.js, billingApi.js, pricing.js, pages/pricing.html | Founder: manual test + commit. Cursor: remove 'payments coming soon' line |
| 2026-11-28 | Codex | Step 2: local signed webhook test script (scripts/testRazorpayWebhook.js, npm run test:webhook) | Accept (pending founder run: 3 PASS). 90-line script, secret redacted, no app code changed | backend/scripts/testRazorpayWebhook.js, backend/package.json | Founder: run script, confirm dashboard plan, commit, merge to main. Next Codex: step 3 |
