# Daily agency reporting
Cloud mode uses the actual saved client/campaign CSV records, not live Meta or Google Ads access. The report groups currencies without conversion and includes seven-day spend, revenue, leads, ROAS/CPL signals, latest metric date, creative review count and high-intent lead count.

## Operator
Sign in, open Reports, review the daily briefing, then use the owner-only delivery controls. One private snapshot per owner per India calendar date at 20:00 IST; the initial snapshot was created with email sending off. Only the matching verified Gmail sender/owner can opt in, and the recipient is that same verified owner. Pause at any time. An accepted email means Gmail accepted the request, not inbox delivery. Uncertain acknowledgements are not automatically retried.

## Setup for a new project
Apply reporting migrations 005 and 006, deploy the growthops-reporting Edge Function with its documented Supabase environment, import the sanitized daily-owner-digest workflow, attach your own verified Gmail OAuth credential to both Gmail nodes, publish the workflow and update the fixed gateway URL in your isolated deployment. Configure the private scheduler for 14:30 UTC daily. The report delivery table is server-only; never expose a service key in the browser or GitHub. Do not turn on email until the owner opts in.

## Verification
[Actual workflow](https://siddhesh.n8ns.host/workflow/9HYni3x8iGylzusx) · [Sanitized export](../workflows/daily-owner-digest.json) · [Security results](../workflows/reporting-qa-result.json).
Single-use short-lived ticket and single-use acknowledgement, verified sender check, private history. Delivery is enabled for the verified deployment owner. On 1 January 2027 a single verification using the prior saved snapshot reached the inbox. The next scheduled run still needs separate confirmation. Other owners must opt in.
