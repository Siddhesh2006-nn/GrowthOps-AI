# Master blueprint — GrowthOps AI
## Objective
Reduce manual agency operational work: scattered campaign exports, inconsistent account checks, approval handoffs, product-creative preparation and lead prioritization. Scope: agency owner manages multiple client brands in one private workspace.
## Data model
Private Supabase row: owner_id (auth UUID), version, state JSON, updated_at. Client IDs scope business records; metrics key = client ID + day + platform + campaign. Money stored in integer minor units. Currency is never mixed. Creative revision number guards decisions. Runs capture timestamps, operation and outcome; alerts use stable issue keys. 
## Workflows and acceptance criteria
| Workflow | Trigger | Steps | Result / guardrail |
|---|---|---|---|
| Client onboarding | Add client form | Validate unique name, supported currency, persist | Client selection everywhere |
| Campaign intake | User imports CSV | Format validation, date and metric checks, idempotent insert/update, monitor | All-or-nothing validation; no double counts |
| Performance monitoring | Import/manual run/settings save | Aggregate by client/campaign/currency, compare ROAS & INR CPL, zero-lead signal | Stable signals, acknowledgement, no spend mutation |
| Creative studio | Product image and brief | Create supplied-fact script, render 3 scenes, preview/download | Real 12-second vertical media; no false testimonials |
| Human approval | Submit draft | Version-aware review, approve/request changes, record history | New edits invalidate approval |
| Lead qualification | Add lead | Validate contact, dedupe per client, score declared intent/budget | Explainable score and editable status |
| Report | Export | Client filter, separate currency, export formatted CSV | Formula injection mitigation |
| Activity history | Domain operation | Record run time and outcome | Debugging visibility, not immutable audit |
## Security 
RLS denies anonymous users, isolates verified owner accounts. Public publishable key only. No service-role key or paid provider secrets in the browser. In-memory token; sign in again after reload. Save version compared before update. Demo sample data stays in localStorage. Avoid real info in public demo.
## Next release
- Real Meta/Google read-only connectors, stable platform IDs, automated daily import and retry/backoff, failure logs.
- Invite roles, external client approval links, server authorization and immutable audit.
- Scheduled owner/client email digest with opt-in and credentials.
- Private media storage with signed URLs, rendering job queue, optional AI script and avatar providers subject to budget and likeness consent.
- Add automated browser integration tests and real cross-user RLS tests; normalize data into tables for scale.
