# n8n automation proof
[Open the actual GrowthOps campaign QA workflow](https://siddhesh.n8ns.host/workflow/FGfeameC1dD7Ez5j) in the user's personal n8n project.
Validated 5-node SDK workflow; synthetic execution 42251 completed successfully.
Fixture → validation → campaign aggregation/threshold checks → assertion and report.
This is a manual QA workflow, separate from the browser application; it uses no customer records, credentials, live ad APIs, or external dispatch. It remains a draft while authenticated cloud integration is pending. See source and sanitized execution output in this directory.

## Actual n8n editor
![Original n8n workflow](../docs/screenshots/n8n-workflow.jpg)

## Successful execution 42251
![Original successful execution](../docs/screenshots/n8n-success.jpg)

## Outreach delivery workers (version 3)
| Workflow | Actual n8n editor | Importable sanitized export |
|---|---|---|
| Gmail approved dispatch | [Open](https://siddhesh.n8ns.host/workflow/3I4LPuA6zU1mLti3) | [JSON](gmail-dispatch.json) |
| Twilio WhatsApp Sandbox dispatch | [Open](https://siddhesh.n8ns.host/workflow/FN5wnI3KsEFOkSpS) | [JSON](twilio-sandbox-dispatch.json) |
| Secure outreach QA | [Open](https://siddhesh.n8ns.host/workflow/emEXxOu4llXTvC7e) | [JSON](secure-outreach-qa.json) |

The workers were published in the owner's personal project with no retained execution payloads. Attach your own credential when importing. The configured Gateway is private and fail-closed; no public webhook request can send without a valid single-use ticket. The [actual synthetic QA result](outreach-qa-result.json) proves 5 health/unauthorized-path assertions passed, no provider send actions reached. This is not a real email or WhatsApp delivery test. See [operator setup](../docs/OUTREACH.md).


### Gmail — published 7-node worker
![Actual original n8n canvas](../docs/screenshots/v3-n8n-gmail.jpg)

### Twilio WhatsApp Sandbox — published 5-node worker
![Actual original n8n canvas](../docs/screenshots/v3-n8n-twilio.jpg)

### Security validation — execution 42403
![Actual success screen in n8n](../docs/screenshots/v3-n8n-security-qa.jpg)

Both workers are published; the owner has subsequently configured verified Gmail and the single-device Twilio Sandbox. Live dispatch remains explicitly gated by owner approval. These editor screenshots prove configuration, and the QA screenshot proves an actual synthetic rejection/health test, **not** delivery to any real recipient.

### Actual approved-template delivery verification
Read-only n8n execution 45044 matched the independently authorized single owner Sandbox template dispatched through the GrowthOps dashboard. Provider state: read; no error. The delivery ledger was reconciled without resending. [Sanitized outcome](whatsapp-template-qa-result.json). No bulk or production message.

## Daily owner reporting
[Published daily owner digest](https://siddhesh.n8ns.host/workflow/9HYni3x8iGylzusx) · [Importable credential-free export](daily-owner-digest.json). Private daily snapshot scheduled at 20:00 IST via Supabase cron. Verified owner-only Gmail digest is opt-in; external email not enabled during QA.

[Reporting security QA workflow](https://siddhesh.n8ns.host/workflow/AhGA22iaN0ZkpEBB) · [QA export](reporting-security-qa.json) · [Execution 45606: five checks passed, zero messages](reporting-qa-result.json). See [reporting setup](../docs/REPORTING.md).

## Instagram and team security QA
[Actual 8-node workflow](https://siddhesh.n8ns.host/workflow/imaF379azlJY6L6X) · [Sanitized workflow export](connections-security-qa.json) · [Synthetic live execution 45814](connections-security-qa-result.json). Six assertions passed, zero outbound messages and persisted contacts. This manual QA does not activate Manychat or ad accounts.
