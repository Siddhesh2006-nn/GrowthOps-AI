# Test evidence
Executed locally using Node.js v24.24.0: 14 tests, 14 passed, 0 failed.
Coverage: CSV duplicate update, atomic validation, CSV quoting and malformed input, currency separation, integer minor units, zero denominator, alert idempotence, approval transitions/version, revision feedback, lead score and dedupe, client report filter, CSV formula injection, script fidelity and seeded data.
FFmpeg 7.1.6 rendered a real 12-second H.264 720×1280 clip from a synthetic test image using the local renderer. ffprobe confirmed width, height, codec and duration.
Supabase migration applied successfully to isolated GrowthOps project. Owner-only policy is implemented; live cross-account test is still due.

## Hosted browser test
Live production URL: https://growthops-ai-gules.vercel.app/
- Added a synthetic agency client; saved and visible.
- Imported three sample CSV rows producing two campaign aggregates, with correct spend, ROAS, CPL and lead counts.
- Uploaded a synthetic PNG, previewed script, rendered video, downloaded the resulting video and saved script as draft.
- Submitted version 1 to review and approved; history showed both transitions.
- All demo edits remain in the isolated browser workspace.
- RLS catalog inspection: enabled, anonymous SELECT denied, authenticated SELECT permitted, four owner-scoped policies. Verified account sign-in and cross-user isolation still require a live account test.
- n8n campaign monitoring QA execution 42251 succeeded: two alerts for the zero-leads underperforming synthetic USD campaign; INR launch ROAS 2.6x. This is an independent manual QA workflow, not a scheduled live integration.
- Dark-theme deployment verified separately: overview rendered correctly, INR/USD selection updated KPIs and chart; product image preview worked after redesign.
- Actual workflow and successful execution screenshots are in docs/screenshots, from the connected n8n editor.