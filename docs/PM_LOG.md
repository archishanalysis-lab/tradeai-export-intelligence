# TradeAI PM Log

## Current roadmap (Stage 1)
1. [x] Publish Single Basic Report price + pay button (Razorpay Orders, test mode)
2. [x] Test-mode payment verify + webhook (real test payment verified; webhook script 3 PASS; merged to main 28 Nov)
3. [x] Persist signup plan/source/country/product (merged + pushed to main 29 Nov)
4. [x] Refund + data-source disclaimers (merged + pushed 29 Nov, 72d2a1c)
5. [ ] Manual GST invoice process
6. [x] Funnel analytics events (6a accepted 29 Nov after founder browser test; branch codex/funnel-events) (register_success, report_generated, checkout_started, payment_verified)
7. [ ] Receipt email (one provider)
8. [ ] Customer interviews (founder, no code)

Then Stage 2: Razorpay Subscriptions + UPI AutoPay, period-end enforcement, in-app GST invoices, PDF export, data-driven expansion beyond Phase 1, real buyer leads, API smoke tests + CI.

## Founder checklist: legal + business setup (no code)
Not legal advice; confirm with a CA / trademark agent.

### This week (before live payments)
- [ ] Search 'TradeAI' on IP India public trademark search (classes 42, 35). If taken, pick a distinctive name NOW, before launch
- [ ] Buy own domain (e.g. .in) and point Vercel to it
- [ ] Udyam (MSME) registration: free, PAN + Aadhaar
- [ ] IEC from DGFT (~Rs 500); also counts as Razorpay business proof
- [ ] Razorpay live activation as Individual/Unregistered: PAN, Aadhaar, video KYC, 2 docs (Udyam + IEC), bank account in own name
- [ ] File trademark TM-A in OWN name as individual: classes 42 + 35 (Rs 4,500/class govt fee). Use TM until registered
- [ ] Do NOT use friend's trademark. If friend already holds the wanted name: signed assignment deed to founder
- [ ] Ask CA: voluntary GST registration? (mandatory only above Rs 20 lakh services turnover). No GST charged on invoices until registered
- [ ] Terms + privacy pages show seller's real name and address

### Ownership hygiene (ongoing)
- [ ] GitHub repo private; all accounts (GitHub, Vercel, Render, Atlas, Razorpay, domain, YouTube, email) in founder's name, no shared logins
- [ ] Anyone who helps signs a 1-page IP assignment + NDA
- [ ] No patent filing now: idea/software/business method excluded under Patents Act s.3(k). Protection = copyright (automatic), trade secrets, trademark, speed

### After Level 1 has steady paying customers
- [ ] Incorporate Private Limited (founder majority)
- [ ] Assign trademark + code to the company by deed
- [ ] DPIIT Startup India recognition
- [ ] New Razorpay account + fresh KYC under company PAN (Razorpay can't change PAN on an existing account)
- [ ] Patent agent only if a genuinely technical invention emerges

## Decisions
- 2026-11-29: Step 7 provider = Resend (RESEND_API_KEY/FROM_EMAIL already in .env.example; plain fetch, no SDK; free 100/day, 3,000/month; no branding). Needs own domain verified before emailing real buyers; until then founder emails receipts by hand.
- 2026-11-29: Keep Codex busy on two tracks. Track A = Stage 1 roadmap on short branches from main (folder EX-IM). Track B = Stage 2 on branch stage2/foundation in a git worktree (folder EX-IM-stage2). Track B touches only new files or files Track A is not touching; merge main into stage2 weekly; tests/CI may merge to main early, paid features stay on the branch until Level 1 has paying customers.

- 2026-11-29: Founder NOT GST-registered; Rs 799 is a flat price (no GST charged). Step 5 = plain numbered payment receipt (TAI-0001...), no GSTIN, never titled 'Tax Invoice'. If GST registration happens later: decide reprice (799 incl. GST = 677.12 + 121.88) vs 799 + 18%; then in-app GST invoices in Stage 2.

- 2026-11-28: 30-day test, budget ₹25,000. ChatGPT Plus (not Pro) + top-up credits only if blocked. Keep 9 markets; lead marketing with UAE + Kenya. YouTube faceless channel (AI avatar intro/outro + animations) for East Africa; Udemy deferred to month 2.

- 2026-11-29: Team = Codex on ChatGPT Plus only. No Cursor. One task at a time, kept small for Plus limits. Step 4 moved to Codex.

- 2026-11-29: Vercel (frontend) and Render (backend) both auto-deploy from main. Every push to main is live. Razorpay keys on Render must stay rzp_test_ until launch.

- 2026-11-29: Render env has NO Razorpay keys, NO TRADEAI_BETA_* price, NO OPENAI_API_KEY. Live pricing = 'Price not published', checkout off. Next: founder adds rzp_test_ keys + price 799 + webhook secret for a live test-mode run. Backend blocks rzp_live_ unless RAZORPAY_ALLOW_LIVE=true.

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
| 2026-11-29 | PM | Review of 28-29 Nov + live site check (375px) | Steps 1-4 done and on main. Step 6 branch codex/funnel-events has NO real change yet: 5 files show ~4000-line CRLF-only churn. Live site: guest-gate modal blocks first visit and re-appears on preview submit; 'Basmati rice' scored as 'General goods'; Comtrade 'Not available' on live; pricing still 'Price not published', 'Invite /month', and importer/consultant/China copy | — | Founder: `git checkout -- .` on funnel-events (keep PM_LOG), set Render test env. Codex: step 6a (analytics.js on pricing/register/report + 4 events), then frontend fix-up task |

## 2026-11-29 · Morning brief
- Done yesterday (28-29 Nov): Steps 1-4 committed and on main (52fe0ed, cb400da, d64355e, 69cb7af, 72d2a1c). No new commits since 72d2a1c (01:01 IST).
- Current step: 6 (funnel analytics), on branch codex/funnel-events. Not started: the 4 modified files (pricing.js, pricing.html, export-opportunity-report.html, terms-and-conditions.html) are CRLF-only churn (0 real lines with --ignore-cr-at-eol). Only real uncommitted change: this PM_LOG.
- No open Codex task awaiting verdict. No red flags in the 36h diffs (no .env tracked, no keys, verify/webhook HMAC untouched).
- Next task: Codex step 6a. Load analytics.js on register/pricing/report pages and fire register_success, report_generated, checkout_started, payment_verified. Files: pages/register.html, pages/pricing.html, pages/export-opportunity-report.html, js/auth.js, js/pricing.js.
- Founder first: `git checkout -- js/pricing.js pages/` then commit PM_LOG.
- Weekly review: planned week 1 = steps 1-4; accepted = steps 1-4 (on plan). Next week: 6, then 5 (GST manual process), 7 (receipt email), Render test-mode env + one live test payment, start 5 customer interviews (step 8).

## 2026-11-29 · Morning brief (re-run 12:03 IST)
- Done since 06:16 brief: nothing. No new commits after 72d2a1c; branch still codex/funnel-events.
- Uncommitted: 4 files still CRLF-only churn (0 real lines with --ignore-cr-at-eol); PM_LOG has real uncommitted edits. Untracked PM_BRIEF_TODAY.md.
- Step 6a not yet pasted to Codex; analytics.js still not loaded on register/pricing/report. No open task awaiting verdict. No new red flags.
- Next task: unchanged, Codex step 6a (same prompt as 06:16 brief).

| 2026-11-29 | Codex | Step 6a: load analytics.js on register/pricing/report; register_success, report_generated, checkout_started, payment_verified | Accept with fixes (PM read diff: real change 25+/11- in the 5 allowed files; events guarded, no PII, payment verify/HMAC untouched; payment_verified only after verify success). Fix: Codex claimed line endings preserved but all 5 files went LF→CRLF (5109/5095 raw churn; register.html mixed). Also added api.js to register.html (needed for flush; accepted) and dropped error.message from failure events (privacy-positive, accepted) | js/auth.js, js/pricing.js, pages/register.html, pages/pricing.html, pages/export-opportunity-report.html | Founder: convert 5 files back to LF, run manual test, commit. Next: step 5 (manual GST invoice process) |
| 2026-11-29 | PM | Legal/business setup advice: no patent (s.3(k)), own trademark not friend's, launch as individual (Udyam + IEC for Razorpay), Pvt Ltd after Level 1 | Added founder checklist section | docs/PM_LOG.md | Founder: trademark search + Udyam + IEC + Razorpay live application this week |
| 2026-11-29 | Codex | Step 6a final | Accept. Founder ran browser test with local backend: events POST 202, all 4 events confirmed by founder. Line endings restored to LF (clean 25+/11-) | same 5 files | Founder: commit, merge to main, push. Step 5 = founder-only (GST answers + one hand-made invoice). Next Codex: .gitattributes to stop CRLF churn, then step 7 once email provider chosen |
| 2026-11-29 | Codex | .gitattributes (LF default, binaries, CRLF for .bat/.cmd/.ps1) | Accept (PM read file: 20 LF lines, exactly as specified, no other files touched). Index already all LF, so renormalize stages nothing extra. 140 working copies still CRLF/mixed on disk but git now treats them as clean; VS Code LF check dropped. Done on main, not a branch (harmless). Step 6a confirmed merged + pushed (origin/main 296efb5) | .gitattributes | Founder: renormalize check, commit + push. Step 5: founder makes receipt TAI-0001. Next Codex: step 7 receipt email once provider chosen |
| 2026-11-29 | PM | Step 5 receipt template (Claude Doc: TradeAI Payment Receipt Template, no-GST receipt + register). Step 7 task written (Resend). Stage 2 track opened: S2-1 API smoke test script | — | docs only | Founder: TAI-0001 for a test payment; paste Step 7 (Track A) and S2-1 (Track B) |
