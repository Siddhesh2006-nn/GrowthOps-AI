# GrowthOps AI
**Multi-client agency operations and UGC-style product creative studio.**

GrowthOps brings campaign imports, exception monitoring, creative version approvals, lead qualification, consent-based multi-channel outreach and reporting into one client-aware workspace. The reference-to-video UGC Studio prepares product and optional authorized model photos for open-source GPU generation, narrated vertical ads and human review.

**Live demo:** https://growthops-ai-gules.vercel.app/ (synthetic demo mode).

**Original caption-only AI-motion ad proof:** [Watch/download the actual 19.76-second vertical UGC-style video](docs/evidence/growthops-real-ugc-demo.mp4) · [Original generated clips](docs/evidence/) · [Verification](docs/TEST-EVIDENCE.md#authenticated-hosted-motion-inference--30-december-2026). The fictional product-only ad was generated through Wan 2.2 Fast in the deployed Creative Studio, not a photo slideshow. Historical captions-only proof; see the narrated follow-up below.

![Actual live Creative Studio with completed AI-generated ad](docs/screenshots/growthops-real-ugc-result.jpg)

## Start locally
Requires Node.js 22+ (tested with 24). No npm dependencies.
```bash
npm test
npm start
```
Open http://127.0.0.1:3000. A synthetic demo is available without signing in. To keep real agency data, create/verify your own account and sign in to the private Supabase workspace. Demo data and cloud data are separate. 

## How to try the system
1. **Clients:** add a client with reporting currency.
2. **Campaigns:** import `examples/campaigns.csv` for an INR client. Re-import updates the matching client/date/platform/campaign. Invalid files do not partially apply.
3. **Overview:** inspect currency-separated spend/revenue, alerts and pending reviews.
4. **Creative Studio:** upload a product photo and an optional authorized adult model photo, build four editable narration scenes, render using a configured GPU worker or export the job, import the finished MP4 and save the brief for review. [UGC setup](docs/UGC-STUDIO.md).
5. **Approvals:** submit the draft, approve the current version or request changes. An edited creative always returns to Draft.
6. **Leads:** add a lead, score declared intent and budget readiness; update the status.
7. **Reports:** filter by client, export CSV, view the automated private daily snapshot and optionally enable the verified owner-only digest at 8 PM IST. [Reporting guide](docs/REPORTING.md).
   **Media vault:** explicitly save finished ads or authorized reference images in private storage; preview/download/delete after sign-in. [Media guide](docs/MEDIA-VAULT.md). 
8. **Outreach Hub:** create Gmail, Twilio Sandbox or Instagram/Manychat campaigns. Review an opt-in CSV, approve, simulate, and confirm owner-only sending once configured. [Read the setup and delivery guide](docs/OUTREACH.md).
9. **Automation runs:** review workflow events; configure thresholds in Settings.

## Reference-to-video generation (v5)

The current Studio uses Wan2.1 VACE reference-to-video, Kokoro voiceover and FFmpeg composition. It requires a CUDA GPU for genuine motion; Vercel alone cannot run the model. The browser exports a private job JSON and imports the finished vertical MP4. Local GPU users can generate directly via the loopback API. [Full guide](docs/UGC-STUDIO.md) · [Product-only free GPU notebook](ugc/GrowthOps-Product-Ad.ipynb). No actor lip-sync or customer testimonial is fabricated.

### Legacy template renderer (historical, not the current UGC engine)
Browser rendering: Canvas + MediaRecorder (WebM or MP4 depending on browser). Keep tab in foreground during recording. Image stays in the browser; output is locally downloaded. The script is a deterministic template, not an LLM or synthetic human testimonial. No music or voice.
Local H.264 MP4 alternative requires FFmpeg with drawtext and DejaVu fonts:
```bash
npm run render -- product.png output.mp4 'Product name' 'Verified benefit' 'Explore collection'
```
Verified 720 × 1280, 12.000 s H.264 output. [Synthetic sample](docs/sample-product-ad.mp4).

## Architecture
```mermaid
flowchart TD
  A[Campaign CSV] --> B[Validate and normalize]
  B --> C[Idempotent campaign records]
  C --> D[ROAS and CPL monitor]
  D --> E[Alerts and reports]
  F[Product photo + approved facts] --> G[Template script and real video]
  G --> H[Versioned creative draft]
  H --> I[Human approval]
  J[Lead data] --> K[Deterministic lead score]
  C --> L[Private Supabase workspace]
  H --> L
  K --> L
```
- `public/`: responsive ESM application and deterministic domain logic
- `supabase/`: RLS workspace and outreach migrations, secure Edge gateway, owner-only configuration and one-time worker dispatch tickets
- `tools/`: local HTTP server, GPU job API and legacy FFmpeg renderer
- `ugc/`: real reference-to-video GPU worker, CPU compositor test and interactive product-only research notebook
- `tests/`: automated domain, outreach and gateway authorization tests
- `examples/`: synthetic campaign CSV
- `docs/`: research, blueprint, checklist, evidence
- `.github/workflows/`: CI test workflow
- `vercel.json`: static Vercel build configuration

## Evidence and boundaries
64 local Node tests passed; 3 Python worker/compositor tests passed (synthetic motion fixtures, not model inference); local FFmpeg output verified with ffprobe. Live browser checks passed for client creation, CSV import, video generation/download, saving draft, review and approval. An independent 5-node [n8n QA workflow](workflows/README.md) passed execution 42251. See [blueprint](docs/BLUEPRINT.md), [research](docs/RESEARCH.md), [checklist](docs/CHECKLIST.md), [test evidence](docs/TEST-EVIDENCE.md).
Private cloud workspace uses verified email/password and owner-only RLS; app session is memory-only. The public browser demo uses localStorage and synthetic data. This is a single-agency-owner MVP, not a full team permissions system. For real client data, use private mode only.
New secure Gmail and Twilio Sandbox n8n workers are deployed; 5 actual security checks passed again after the gateway update in n8n execution 45007 (previously 42403). Gmail OAuth was reauthorized and one authorized test email appeared in the intended owner inbox (31 December 2026); Twilio account responded 200 and one actual authorized owner Sandbox test was delivered and read (31 December 2026); the approved Sandbox appointment template is now configured in the private gateway for one joined owner test device. Instagram uses an exported Manychat setup brief (partner account not connected). No bulk campaign messages were sent during QA; the explicitly approved private email and Sandbox delivery tests succeeded. The verified owner has signed in and Gmail is now configured with the matching sender; the interface still requires explicit approved-batch confirmation. WhatsApp Sandbox template dispatch is configured for the verified owner and limited to the single allowlisted test device. The authorized one-recipient appointment-template campaign was exercised through the actual private Vercel dashboard: Twilio reported read status in read-only n8n execution 45044. The gateway initially recorded an uncertain response; the matching provider receipt was independently reconciled into the private ledger. No retry or bulk campaign was sent. Live Meta/Google Ads, unattended scheduled ingestion, team invitations, durable video storage and paid avatar/LLM providers are not connected. No ad publishing or spend changes. Audit events are application history, not tamper-proof logs. 

## Demo walkthrough
[Watch the version 3 42-second GrowthOps walkthrough](docs/growthops-v3-walkthrough.mp4) — actual Vercel screenshots, approved-campaign simulation, published Gmail and WhatsApp Sandbox canvases, successful security QA and actual rendered vertical product-ad clip. It is a silent evidence montage, not a continuous screen recording. No live campaign messages were sent.

[Watch the original 27-second walkthrough](docs/growthops-walkthrough.mp4) — actual deployed screenshots, the rendered product clip, and the original successful n8n execution. This is an evidence montage, not an interactive screen recording.

## Screenshots — original version (historical deployment evidence)
![GrowthOps dark dashboard](docs/screenshots/dashboard.jpg)

![Creative Studio with a product preview](docs/screenshots/creative-studio.jpg)

![Original n8n campaign QA canvas](docs/screenshots/n8n-workflow.jpg)

![Successful n8n execution](docs/screenshots/n8n-success.jpg)

## Version 3 — outreach release (historical visual design)
![GrowthOps version 3 performance dashboard](docs/screenshots/v3-overview.jpg)

![Outreach Hub with all three channels](docs/screenshots/v3-outreach.jpg)

![Approved subscriber campaign — 2 eligible, 2 excluded, 2 simulated](docs/screenshots/v3-campaign-review.jpg)

### Published n8n workers and security QA

![Actual Gmail dispatch canvas](docs/screenshots/v3-n8n-gmail.jpg)

![Actual Twilio Sandbox dispatch canvas](docs/screenshots/v3-n8n-twilio.jpg)

![Actual successful security execution 42403](docs/screenshots/v3-n8n-security-qa.jpg)

See [Outreach Hub](docs/OUTREACH.md), [design rationale](docs/DESIGN.md), and [sanitized workflow exports and QA evidence](workflows/README.md).

Portfolio: [LinkedIn draft](docs/LINKEDIN-POST.md) · [latest evidence](docs/TEST-EVIDENCE.md) · [delivery checklist](docs/CHECKLIST.md).

## Version 4 — Alpine glass design
The live dashboard now uses an original atmospheric glass theme inspired by the user-selected Dribbble visual direction. The bar chart and spend-by-platform allocation reflect imported data, date range, client and selected currency. See [design rationale](docs/DESIGN.md).

Actual live screenshots (30 December 2026):

![Version 4 performance overview](docs/screenshots/v4-overview.jpg)

![Version 4 outreach hub](docs/screenshots/v4-outreach.jpg)

![Version 4 creative studio](docs/screenshots/v4-creative-studio.jpg)

## Version 5 — UGC generation
See [reference-to-video architecture and setup](docs/UGC-STUDIO.md). The new 20-second pipeline needs a GPU; neither VACE nor Kokoro model inference has been executed in the development environment. The CPU compositor test used moving test patterns and synthetic tones only. Previous screenshots and walkthroughs are historical evidence, not proof of AI motion.

### Creative Studio: hosted Hugging Face route
The dashboard now defaults to a free-account ZeroGPU reference-to-video integration with per-shot progress and a browser composition step. No Colab is needed for this route. See [setup and verification boundary](docs/HUGGING-FACE-STUDIO.md). Hosted services have quota and availability constraints. An authenticated Wan 2.2 Fast run succeeded: four motion clips, captioned browser assembly, download and draft approval save; the VACE two-image path and dubbed export remain unverified. [Actual rendered ad](docs/evidence/growthops-real-ugc-demo.mp4).

### Browser voice and combined-reference pipeline (31 December 2026)
Creative Studio now has a local Kokoro voice generator, per-scene timing and WAV preview/download. **[Watch the narrated 20-second AI-motion product ad](docs/evidence/growthops-narrated-ugc-portfolio.mp4)** · [Actual dashboard proof](docs/screenshots/growthops-narrated-ad-proof.jpg) · [Model-generated voice audio](docs/evidence/growthops-kokoro-narration.flac). Real Kokoro narration was generated in the live app and matched with the four previously verified actual Wan clips. If direct VACE fails, Qwen Image Edit can create a single combined product/model reference (separate upload consent), or the user can import their own authorized reference. Human visual approval is required before passing the combined photo to the verified Wan Fast animation pipeline. Live Kokoro inference and narrated browser assembly have now been verified. Live Qwen 2509 and Qwen Fast attempts failed because of shared GPU duration/runtime limits; no genuine dual-reference output is claimed. An authorized combined image can be imported manually for Wan Fast motion. See [Hosted Studio guide](docs/HUGGING-FACE-STUDIO.md) and [test evidence](docs/TEST-EVIDENCE.md).

## Instagram inbound, client report sharing and read-only ads
- [Instagram contact-request inbox](docs/INSTAGRAM-INBOX.md): approved Instagram campaign → Manychat comment-triggered reply → consent form → private inbox → lead queue. Free-first handoff, no cold DM or automatic marketing opt-in.
- [Team access](docs/TEAM-ACCESS.md): grant/revoke a verified email's read-only access to one client's reports without sharing the full workspace.
- [Ad connections](docs/AD-CONNECTIONS.md): read-only Meta and Google Ads CLI + provider JSON import, synthetic fixtures and strict metric/currency validation. Actual ad accounts not connected.
