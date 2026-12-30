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

Both workers are published, but real delivery remains disabled pending provider setup. These editor screenshots prove configuration, and the QA screenshot proves an actual synthetic rejection/health test, **not** delivery to any real recipient.
