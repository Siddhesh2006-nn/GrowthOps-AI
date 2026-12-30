# Market research — 30 December 2026
Goal: build something demonstrable for AI automation/marketing operations internship applications rather than another generic CRM.

## Public job-listing evidence
- [GrowthSpree — AI Automation Intern](https://in.linkedin.com/jobs/view/ai-automation-intern-at-growthspree-best-marketing-agency-for-b2b-saas-and-b2b-4501502458): workflow construction, n8n, CRM/marketing/reporting, AI tools. GrowthOps applies this to campaign intake, reporting and monitors.
- [FruitBowl Digital — AI-First Marketer](https://in.linkedin.com/jobs/view/ai-first-marketer-at-fruitbowl-digital-4502946147): AI-enabled content, paid media, reporting and agency operations with human oversight; strong freshers with relevant projects are considered. GrowthOps includes a human creative approval queue.
- [GrowthSpree — Revenue Operations Internship](https://in.linkedin.com/jobs/view/revenue-operations-revops-internship-growthspree-best-marketing-agency-for-b2b-saas-and-b2b-4500874443): CRM hygiene, segmentation, reporting, workflow troubleshooting; GrowthOps demonstrates validation, deduplication and qualification.
- [GrowthSpree — RevOps Executive](https://in.linkedin.com/jobs/view/revops-executive-at-growthspree-best-marketing-agency-for-b2b-saas-and-b2b-4500881295): attribution, campaign operations, automation and reporting. This motivates normalized imports and per-currency reports.
Listings are snapshots, not proof that roles are still accepting applications or that specific business ROI has been achieved.

## Why CSV first
[Meta Insights documentation](https://developers.facebook.com/docs/marketing-api/insights/v2.7/) identifies the ad performance API and ads_read access requirements. A real client integration requires their authorization and an approved account/app. Google Ads also needs authorized account access. Rather than invent tokens/results, start with an import format from exports. No ad platform is modified.
## Technical references
- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Google Ads API reporting](https://developers.google.com/google-ads/api/docs/reporting/overview)
- [FFmpeg filters](https://ffmpeg.org/ffmpeg-filters.html)
- [Canvas captureStream](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/captureStream)
- [MediaRecorder](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder)
