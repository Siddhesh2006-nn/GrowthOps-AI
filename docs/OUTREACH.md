# Outreach Hub · deployment and operator guide

## What is implemented
- Client-scoped campaign drafts, approval, CSV consent validation, duplicate removal, preview, dry run, suppression, and real-delivery history.
- Gmail: one-to-one personalized MIME email, sender identity, business address and per-recipient opt-out links, plus RFC 8058 one-click header. An approved batch is at most five contacts; only a verified configured owner can confirm a send. Gmail credential reauthorization, verified owner sign-in, and matching sender configuration succeeded on this deployment.
- Twilio: authenticated n8n worker using the approved existing Twilio credential. The Sandbox is **testing only**: up to three specifically allowlisted joined devices, one test per click, at least three seconds between reservations. Only supported pre-approved test template families, with configured Content SID and variables. No production marketing blast.
- Instagram: Manychat comment keyword → private reply brief. This is an operator-assisted integration: connect an eligible professional account in Manychat, create and publish the native automation. User interaction opens the permitted messaging window. No scraped lists, password sharing, or verification bypass.

## Try the public demo
Open Outreach Hub. The fictional sample campaigns show approved, draft and simulated states. Create a campaign, choose the channel, enter message details, use the synthetic CSV, save, open, approve, and run a simulation. Nothing is sent in demo mode. For Instagram approve and download the partner setup brief.

## Private owner setup
1. Sign up with the configured agency owner's email, verify it, and sign in. Demo and private data are isolated.
2. Add a client, then open Outreach Hub → Connection status.
3. Gmail: reconnect the selected authorized Gmail OAuth credential in n8n. Run the read-only provider check; the sender must match the address you configure. On the current deployment the verified owner is already configured and Gmail is enabled; for a new deployment, keep the gateway disabled until this is done. Select Configure Gmail, enter the exact authorized sender, then confirm. Each dispatch checks the Google profile again before the send.
4. WhatsApp: open Twilio's [Sandbox console](https://console.twilio.com/) and activate the test environment; the user must join using the displayed join code. In GrowthOps select Configure Sandbox, enter the joined E.164 test number(s), approved Content SID and its corresponding variables from the console. Save; this does not send anything. Use a real production-approved sender and separate approved marketing templates before production. The app intentionally does not enable production WhatsApp sending.
5. Import your permission-based CSV using the template in the app. The date and source must identify real per-channel consent. Invalid, missing consent, duplicates and local suppression are excluded. The server also checks its durable suppression list before send. Verify business sender identity, actual content and audience. Approve; simulate; explicitly confirm one batch.
6. Use the delivery history to see accepted/failed/uncertain/reserved status. An accepted API request is **not proof of inbox delivery or read**. Provider callbacks, bounce processing, WhatsApp inbound STOP synchronization and production deliverability monitoring remain production follow-up work. Sandbox recipients can reply STOP through Twilio; also record manual suppression in GrowthOps. The service does not automatically retry uncertain or failed reservations.
7. The Instagram brief can be configured using Manychat's supported Instagram comment trigger. Follow its current account and messaging requirements. A real Instagram account must be connected by its owner; no third-party bypass. 
8. To pause, disable the provider in Connection status.

## Architecture
```mermaid
flowchart LR
  A[Verified owner and opted-in CSV] --> B[Campaign approval and explicit batch confirmation]
  B --> C[Supabase Edge gateway]
  C --> D[Check consent and durable suppression]
  D --> E[Atomic unique reservation and rolling cap]
  E --> F[Short-lived one-use capability]
  F --> G[n8n ticket redemption]
  G --> H[Gmail OAuth profile match or Twilio Sandbox]
  H --> I[Provider acceptance ledger]
  J[Email unsubscribe link] --> D
  K[Instagram approved brief] --> L[Manychat native comment trigger]
```
The raw ticket is 256-bit random and never stored in the database; only its SHA-256 hash is. It expires in 90 seconds, is consumed atomically and has a single channel. No direct provider secret is in the app or repository. The Edge Function checks Supabase Auth on owner routes and one-time credentials on worker routes. The gateway does not accept arbitrary client-supplied URLs or message payloads. Successful/error/manual worker payload retention is disabled. Access roles are explicit and RLS enabled. 
The database config is deliberately server-only; migrations create it with all live sending off. Deployment-specific owner, account SID, and provider webhook URLs should be populated by the authorized administrator, never committed to a repository. Unsubscribe is global to the sending workspace/address; the token can only suppress its mapped address, and GET asks for confirmation.
The configured n8n workers use the user's existing credentials; import exports from workflows and attach your own credential in the editor. The exports have credential IDs removed. Do not publish an import before its gateway and private config are ready.

## Verification
- 30 Node tests (domain, outreach and mocked gateway checks).
- Real n8n [secure outreach QA](https://siddhesh.n8ns.host/workflow/emEXxOu4llXTvC7e), execution 42403: 5 assertions passed. Gateway responded 200, anonymous owner controls and invalid ticket responded 403, both actual published webhooks rejected the fake ticket with HTTP 500 (n8n intentionally stops on the upstream 403). No provider action was reached; no messages were sent.
- Read-only provider check 42387: Twilio returned HTTP 200; Gmail OAuth failed. Neither was used to send a message. The health workflow was subsequently modified to avoid full account objects and no longer retain execution payloads.
- Prior QA 42251 remains evidence for campaign monitoring.
- Read-only Twilio template check execution 44874 returned HTTP 200, 16 content records and no exact Sandbox-family match. Obtain the correct pre-approved Content SID from the Sandbox Console; do not use an unrelated template.
- 31 December: one owner-authorized WhatsApp Sandbox delivery test reached read status (executions 43882, 43884, 43886); manually tested only, no bulk campaign. The separate send node was disabled. A 201 response without a parsed message ID must remain uncertain in the gateway; never blind-retry. The approved appointment-template configuration was subsequently completed from the owner’s actual Twilio Console. It remains Sandbox-only and limited to the one allowlisted owner test device. No additional live send was made during configuration.
- Gmail test execution 43864 returned invalid OAuth before delivery; after owner reauthorization, execution 43897 succeeded and an independent inbox search confirmed the exact message. The one-time test send node was disabled; the gateway was subsequently enabled only after the owner verified and signed in, with the matching sender. No campaign was dispatched.

## Provider documentation
- [Google Gmail API send](https://developers.google.com/workspace/gmail/api/guides/sending)
- [Google email sender guidelines](https://support.google.com/a/answer/81126)
- [Twilio WhatsApp Sandbox](https://www.twilio.com/docs/whatsapp/sandbox)
- [Manychat help](https://help.manychat.com/) — Instagram comments and messaging eligibility
- [Supabase Edge Function auth](https://supabase.com/docs/guides/functions/auth)

Post-configuration live security QA execution 45007 passed all five synthetic assertions with zero external messages. The gateway is ready for one explicitly approved joined-device template test; it is not a production marketing sender.

- Follow-up live dashboard QA (31 December): exactly one separately authorized Sandbox template was dispatched from the authenticated owner workspace after approval and simulation. The gateway correctly reserved it against duplicates and initially marked uncertainty. A read-only lookup matched the exact template and returned **read**, no error (n8n execution 45044). The single private ledger row was reconciled to accepted with its verified provider reference; no resend. Provider charge magnitude USD 0.00140. This is Sandbox-only, not bulk or production delivery.
