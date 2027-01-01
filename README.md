# GrowthOps AI

A workspace for marketing agencies to spot campaigns that need attention, make narrated product ads and get the right version approved.

[Open the live demo](https://growthops-ai-gules.vercel.app/) · [Watch the 40-second walkthrough](docs/growthops-release-demo.mp4) · [Verification log](docs/TEST-EVIDENCE.md) · [Release checklist](docs/CHECKLIST.md)

![Live GrowthOps dashboard showing campaign spend, returns and alerts for synthetic clients](docs/screenshots/release-overview.jpg)

## Try it without signing in

1. Open **Reports**. Find the campaign that missed its return target. INR and USD are shown separately.
2. Open **Creative Studio** and choose **Build sample ad with voice**. Keep the tab visible until the preview is ready. The browser assembles four saved AI clips with speech and captions. This sample does not require a GPU account.
3. In **Approvals**, review the submitted copy. Request a change, revise it and submit the new version. Approval applies only to the version reviewed.
4. In **Outreach Hub**, preview a campaign with the [sample contacts](examples/outreach-audience-demo.csv). The public demo uses fictional data and cannot dispatch a live campaign.

## Quick ad with voice · LTX 2.5 beta

1. In **Creative Studio**, choose a product photo and fill in the ad brief. Add an optional adult presenter only with permission. The quick path skips the four-shot storyboard.
2. Open **Quick ad with voice** and write up to 12 words. Preview the prompt locally. A product alone gets an off-camera voice. A second photo requests a speaking presenter.
3. For direct generation, enter a read-only Hugging Face token and authorize the transfer. The browser sends resized copies and the prompt to the [LTX Space](https://huggingface.co/spaces/hugging-apps/ltx25-multi-subject-reference). It clears the token field when starting. Free GPU quota and API access vary. There is no automatic retry or paid fallback.
4. If direct generation is unavailable, use the same prompt in the Space with product first, presenter second if applicable, portrait size, six seconds and 33 reference frames. Download the clip and use **Creator cut** for an optional closing card.

The two test renders used the Space UI with fictional espresso concentrate and a synthetic adult presenter, separately testing one and two inputs. Both contained speech. The bottle label distorted during movement, and the pour cropped part of the bottle. Check the actual sound, framing, label, identity and claims before publication. The direct browser integration has mock API coverage. The quick path generates one take. A multi-shot ad with captions requires a separate edit.

## Two narrated ads

[Product only · 20 seconds](https://growthops-ai-gules.vercel.app/assets/product-ad.mp4) · [Presenter and product · 17 seconds](https://growthops-ai-gules.vercel.app/assets/presenter-ad.mp4) · [Source clip evidence](docs/evidence/)

![Completed browser assembly with four shots and a voiceover](docs/screenshots/release-render.jpg)

New footage uses hosted inference with separate upload consent and a session token. The presenter example starts with an independently combined, reviewed image animated with Wan Fast. It uses off-camera narration. Automatically combining two independent uploads still depends on available GPU capacity and review of the resulting likeness and product. See [hosted inference and limitations](docs/HUGGING-FACE-STUDIO.md) and [worker setup](docs/UGC-STUDIO.md).

![Presenter sample in Creative Studio](docs/screenshots/release-presenter.jpg)

## What runs privately

| Feature | Scope |
| --- | --- |
| [Client roles](docs/TEAM-ACCESS.md) | Grant a verified teammate report viewing, copy editing or review for one client. Revoke access from the owner account. |
| [Media vault](docs/MEDIA-VAULT.md) | Explicit owner-only uploads and downloads. A team role does not share files. |
| [Daily digest](docs/REPORTING.md) | Private snapshot and optional Gmail delivery at 8 PM IST. One verification reached the deployment owner's inbox. |
| [Campaign data](docs/AD-CONNECTIONS.md) | CSV, Meta and Google report imports with an optional private batch runner. Both provider paths were tested with fixtures. Live ad accounts are disconnected. |
| [Outreach](docs/OUTREACH.md) | Opt-in checks, approval, suppression, simulation and gated dispatch. Gmail and one Twilio WhatsApp Sandbox recipient were tested separately. |
| [Enquiry forms](docs/STANDALONE-ENQUIRIES.md) | Explicit contact requests for a client. A request does not grant marketing permission. Instagram and Manychat activation is deferred. |

![Client-specific review and editing permissions](docs/screenshots/release-team.jpg)
![Daily report preview using sample data](docs/screenshots/release-reports.jpg)

## Actual n8n workflows

[Sanitized exports and setup](workflows/README.md) · [Daily digest workflow](workflows/daily-owner-digest.json) · [More screenshots](docs/screenshots/)

![Gmail dispatch workflow in n8n](docs/screenshots/v3-n8n-gmail.jpg)
![Twilio Sandbox workflow in n8n](docs/screenshots/v3-n8n-twilio.jpg)
![Security checks in n8n](docs/screenshots/v3-n8n-security-qa.jpg)

## Run locally

Node.js 22+ is sufficient for the dashboard and JavaScript tests. Open http://127.0.0.1:3000 after starting the server.

```sh
npm test
node tools/sync-ads.js --fixtures
npm start
```

For the optional compositor tests, install the Python worker dependencies and FFmpeg with ffprobe, then run `cd ugc && python3 -m unittest test_render`.

| Directory | Contents |
| --- | --- |
| public/ | Vercel web root, application modules and demo assets |
| tools/ | Local server, render utilities and provider read jobs |
| supabase/ | Ordered database migrations, security checks and Edge Functions |
| workflows/ | Sanitized n8n workflows and execution evidence |
| ugc/ | Optional rendering worker and tests |
| tests/ and examples/ | Regression tests and synthetic inputs |
| docs/ | Setup guides, evidence, videos and screenshots |

For an independent deployment, configure your own Supabase project, apply the migrations in order, deploy the Edge Functions, replace deployment-specific URLs and public client configuration, and attach your own credentials to the imported n8n nodes. Keep private keys and access tokens out of the browser bundle and repository. Leave live sending disabled until the owner has verified the sender and consent controls.

### Creator cut

In Creative Studio, expand **Creator cut**. Fill in the product name, one verified fact and a short call to action. An optional adult presenter photo requires permission. **Prepare prompt** creates a 10-second shot list for either a selfie or a hands-only demo. Review the text, then manually attach your images in your chosen video tool. Gemini video availability and costs depend on your account. GrowthOps does not submit a Gemini job or request a Google key.

**Finish ad on device** accepts a vertical 4–18 second MP4 or WebM and a product or closing photo. Supported browsers export timestamped WebM with VP8 and Opus. Other browsers try the native recorder. It records a 720 × 1280 edit with the original audio, an AI ad disclosure and a two-second closing card. A silent clip stays silent. Keep the tab visible, preview the result, then download or explicitly save to your private vault. **Try sample edit** uses only the bundled fictional assets. This editor requires browser recording support and does not animate still images.
