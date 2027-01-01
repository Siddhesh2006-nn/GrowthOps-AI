# Meta and Google Ads — read-only reporting adapters
Live ad accounts have not been connected. The included CLI fetches authorized account performance with fixed read-only endpoint paths; it never creates ads, changes campaign status, targets audiences or changes budgets. Account owner must configure API permissions and credentials. No token in GitHub, browser local storage, or command arguments.

## Meta
- Authorize an app with ads_read and access to the correct account; see [Insights API](https://developers.facebook.com/docs/marketing-api/insights/).
- In a securely configured environment set META_GRAPH_VERSION to a supported Graph version and META_ADS_TOKEN to the authorized token.
- Run: `node tools/fetch-ad-report.js meta ACCOUNT_ID 2026-12-01 2026-12-30 meta-report.json`
- Fetches campaign-level daily Insights, account currency, spend, impressions, clicks, actions, action_values. Select the exact lead and attributed-value action type when importing (default lead/purchase). Do not add overlapping action types together.

## Google Ads
- Obtain authorized OAuth access and an approved developer token for the account; manager ID if required. See [Google Ads API reporting](https://developers.google.com/google-ads/api/docs/reporting/overview) and [conversion reporting](https://developers.google.com/google-ads/api/docs/conversions/reporting).
- Set GOOGLE_ADS_VERSION (supported version such as v25), GOOGLE_ADS_ACCESS_TOKEN, GOOGLE_ADS_DEVELOPER_TOKEN, optional GOOGLE_ADS_MANAGER_ID in secure environment.
- Run: `node tools/fetch-ad-report.js google ACCOUNT_ID 2026-12-01 2026-12-30 google-report.json`
- Fixed GAQL campaign/day query. Cost micros converted to account currency units. Only import if configured account conversions actually count leads, and conversion value represents the intended attributed value. Fractional attribution is rejected instead of pretending fractional conversions are integer leads. If definitions differ, use a custom reviewed CSV report and disclose the mapping.

## Import
Dashboard → Ad connections → Import provider JSON. Choose client, provider, file, metric definitions; confirm currency/definitions. Adapter validates report, account currency, one row per provider campaign/day and deduplication by stable provider ID. Imported values are provider-attributed, not verified accounting revenue. Do not mix an already-imported CSV for the same campaign/dates with these adapters. Reimporting provider rows updates them, including renamed campaigns. The CLI limits report range to 91 days and report size to 2,000 rows; use smaller batches.

Use synthetic examples in the separate demo workspace: `examples/meta-insights.json` and `examples/google-ads.json` (INR). Fixture tests prove normalization, currency mismatch/consent rejection, deduplication, and micros-to-currency conversion. Live API request testing and automated scheduled ingestion need real authorized ad accounts.

## Daily import job

Run `node tools/sync-ads.js --fixtures` locally. Both example providers run twice in memory. The first pass inserts two rows and the second updates them. No login or provider calls are involved.

The live command is `node tools/sync-ads.js --live`. Leave it disabled until the account owner verifies definitions, reporting currency and access. A private scheduler must supply fresh short-lived credentials per run. There is no built-in OAuth refresh service.

- Inject GROWTHOPS_OWNER_ID, GROWTHOPS_CLIENT_ID, GROWTHOPS_USER_TOKEN (verified owner's short-lived Supabase access token) and GROWTHOPS_AD_SYNC=confirmed. Never use a service key for this job.
- Supply META_ACCOUNT_ID, META_LEAD_ACTION and META_VALUE_ACTION for Meta and/or GOOGLE_ADS_CUSTOMER_ID for Google alongside the provider variables above. Use numeric IDs. Match ADS_REPORT_TIME_ZONE to the accounts, default Asia/Kolkata. Split jobs when time zones differ.
- Example UTC cron entry for a private runner with credentials injected externally, at 6.30 PM IST each day

```cron
0 13 * * * cd /srv/growthops && node tools/sync-ads.js --live
```

Each invocation imports the previous seven complete days, staging both reports before one version-checked workspace save. Empty or invalid batches stop the job. The job never writes to the ad platforms. Investigate a failed run before retrying and check the saved workspace if a network response was lost. Existing rows absent from a provider response are retained. The hosted demo has no live ad scheduler.
