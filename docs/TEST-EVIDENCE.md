# Test evidence

## 1 January 2027 release

- Local runs passed 86 of 86 JavaScript tests and 3 of 3 Python tests. The worker fixture produced a 720×1280 H.264/AAC file. No live ad accounts were used.
- The Meta and Google fixture replay inserted one row each and updated both on rerun. A currency mismatch in the second report and dates outside the import window both prevented a save.
- On the public Vercel deployment, both sample ads played. Building the sample ad from four saved clips produced a fresh 720×1280 browser download with about 20 seconds of VP9 video and Opus audio. The [saved browser result](screenshots/release-render.jpg) shows the assembled ad. This test does not establish fresh two-photo inference.
- Authenticated synthetic QA passed 13 checks across private media and team access. It covered file byte equality, cross-owner denial, deletion, report scope, role changes, draft and review actions, stale-version rejection, feedback, approval and revocation. The first deletion check was inconclusive and the repeat checked a fresh listing. Temporary sessions and users were removed. Final counts were zero QA users, grants and objects. The temporary QA handler was retired with HTTP 410. Visual preview in a signed-in browser was not separately tested.
- One owner-only digest used the saved 31 December snapshot. The delivery receipt and matching Gmail inbox message were both verified. The daily scheduler was active at 14:30 UTC (20:00 IST). A scheduled arrival has not yet been observed.
- The public screenshots contain only the demo workspace. No bulk messages or Instagram automation were activated.

## Historical runs

Earlier entries below describe the state on their respective dates. The release notes above supersede previous pending checks.

Original suite executed locally using Node.js v24.24.0: 14 tests, 14 passed, 0 failed.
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


## Outreach and current deployment — 30 December 2026
- Re-executed the current automated suite: **30 passed / 0 failed** (domain, outreach rules, mocked gateway authorization).
- Actual Vercel UI verified: dashboard loaded; Outreach Hub listed Gmail, WhatsApp and Instagram. Opened the synthetic subscriber campaign and ran simulation: 2 eligible, 2 skipped, 2 simulated, 0 sends.
- The actual live n8n worker canvases display Published status. Gmail has 7 nodes, WhatsApp 5 nodes.
- Real n8n synthetic security execution 42403 succeeded in 5.354s; health and rejection checks all passed. Sanitized machine-readable evidence: [outreach-qa-result.json](../workflows/outreach-qa-result.json). This is not a live delivery test.
- A transient n8n init request returned HTTP 503 during capture; the workflow canvas subsequently loaded. No workflow was modified during capture.
- Read-only Twilio account connectivity check succeeded previously; Gmail OAuth failed and needs reauthorization. Live provider sends remain disabled; no real messages sent.
- Current original [dashboard](screenshots/v3-overview.jpg), [outreach hub](screenshots/v3-outreach.jpg), [campaign review](screenshots/v3-campaign-review.jpg), [Gmail canvas](screenshots/v3-n8n-gmail.jpg), [Twilio canvas](screenshots/v3-n8n-twilio.jpg), and [security execution](screenshots/v3-n8n-security-qa.jpg) screenshots captured from the live apps.
- [Current evidence montage](growthops-v3-walkthrough.mp4): H.264, 1280 × 900, 42.1 seconds, silent; includes the actual earlier rendered vertical product-ad sample. Not a continuous recording.
- Full authenticated cross-account isolation, real inbox delivery, joined-device WhatsApp delivery, and Manychat live channel connection remain unverified.

## Alpine glass design release
34 Node tests passed locally, including the four new chart aggregation/normalization tests. The original 30 tests continue to pass. The data model, provider gateway and credential settings are unchanged.

- Actual Vercel desktop browser smoke check: INR ₹65,930 spend, 2.49× ROAS; USD $749 spend, $2,022.30 revenue, Meta 100% allocation; selected example client Kinfolk Coffee ₹33,390 spend and 112 leads with Google 100% allocation.
- Outreach campaign simulation returned 2 eligible, 2 skipped, 2 simulated, 0 messages sent. Creative Studio navigation and form rendered.
- Actual deployed screenshots: [overview](screenshots/v4-overview.jpg), [outreach](screenshots/v4-outreach.jpg), [creative studio](screenshots/v4-creative-studio.jpg).
- Responsive CSS and reduced-motion handling implemented; physical mobile-device and full authenticated regression tests were not run in this design release.

## Reference-to-video Creative Studio (v5)
- Node: 40 passed (6 new UGC validation and scene-plan tests; previous 34 retained).
- Python: 3 passed. Reference-to-video command construction, consent enforcement and actual moving-fixture FFmpeg composition verified. ffprobe: H.264, AAC, 720×1280, 20.021333 s. This was a synthetic test pattern/tone, not a model result.
- CUDA and model weights not available in the development host; actual VACE and Kokoro model inference and the interactive notebook are not yet verified.
- No new n8n workflows are needed; no changes to live messaging, authentication or campaign data.
- Actual Vercel desktop QA: uploaded a synthetic product image, filled the brief, selected Product demo style, generated the 4-scene editable storyboard, downloaded the 20-second private JSON job; decoded the exported JPEG with the Python worker. Public app explicitly reported no GPU worker, with generation disabled. No real model or customer photos uploaded.
- Colab notebook loaded successfully in the connected Google account and displayed T4 as selected. Actual runtime allocation and model installation not yet verified.
- Browser imported a 20-second vertical moving test fixture; the player accepted it, enabled download and labeled it user-imported (generation not verified). The test media was not saved as an ad.


### Free-first GPU environment check
- Allocated a real Tesla T4 (15.6 GB VRAM, 12.67 GB system RAM) in an interactive free Colab runtime. Original native requirements failed; alternate install initially failed because Kokoro 0.9.2+ excludes Python 3.13.
- Replaced the voice runtime with Kokoro-ONNX. Actual pip install succeeded (exit 0), with Diffusers 0.39.0, Transformers 4.57.6, bitsandbytes 0.51.0 and Kokoro-ONNX 0.7.0. Fresh-process imports succeeded (exit 0). Gradio dependencies warned about hub version; Gradio is not used by this worker.
- Loaded the original fictional tumbler reference fixture (no real person, no customer data). A single-shot real VACE test advanced to "Job validated", "Loading video model", and downloading checkpoint files. **Actual generated motion/video is not yet verified.** Do not present the prior still-image animation, synthetic compositor fixture, or generated input photo as proof of AI video inference.
- The current notebook pins the tested packages, offers the fictional fixture or private product job, and transparently distinguishes a single-shot smoke test from a complete 20-second ad. The free notebook does not serve a production API.

## Hosted Hugging Face release
Verified the running VACE 14B Space UI and uploaded an original fictional tumbler photograph. Submitted a low-resolution, 2-second anonymous motion test; it displayed Error and no video. The Space publishes a token-authenticated queue contract; an authenticated test remains pending. Four new mock tests verify the client protocol and failure safety. No paid inference, external production sender, or actual video output is claimed.


## Authenticated hosted motion inference — 30 December 2026
**PASS: real product-only motion generation and end-to-end browser export; partial for dual-reference and voice.** The earlier anonymous and VACE failures above are historical. Model: Wan 2.2 Fast via the free shared Hugging Face Space; token scope restricted to public repositories, entered only in the Studio session. No paid provider was configured. All inputs are fictional demo assets. Four final scenes used separately consented product-only generation; the first shows a genuine moving hand picking up/rotating the product. The actual returned clips, not simulated images, were downloaded directly from the Studio.
 
| Evidence | Codec / resolution | Duration |
|---|---|---:|
| [Draft](evidence/wan22-draft-authenticated.mp4) | H.264, 480 × 832 | 2.0625 s |
| [Hook](evidence/wan22-final-hook-authenticated.mp4) | H.264, 480 × 832 | 5.0625 s |
| [Demonstration](evidence/wan22-final-demonstration.mp4) | H.264, 480 × 832 | 5.0625 s |
| [Benefit](evidence/wan22-final-benefit.mp4) | H.264, 480 × 832 | 5.0625 s |
| [CTA](evidence/wan22-final-cta.mp4) | H.264, 480 × 832 | 5.0625 s |
| [Browser-exported final ad](evidence/growthops-real-ugc-demo.mp4) | VP9 in MP4, 720 × 1280, silent | 19.759767 s |

The final ad includes timed captions and AI-generated disclosure. Download and media metadata verified via FFprobe; the UI displayed "Ad ready" and enabled download. Saved brief for approval in the demo workspace, not a real client workspace. [Actual Vercel screenshot](screenshots/growthops-real-ugc-result.jpg). No output footage or personal data sent to an external ad platform. No outreach delivery triggered.
 
- Node: 47/47 passed. Python: 3/3 passed. The local FFmpeg fixture verifies separate native compositor functionality, not hosted inference.
- VACE two-image attempted, provider RuntimeError; no successful two-reference footage.
- Kokoro public UI generated 18.125s of narration, but browser download failed. The final ad is captions-only; no audio claim. A user-imported voice track remains supported.
- Free GPU queue availability varies; no guaranteed free throughput or production SLA.
- SHA256 for the unmodified downloaded files:
  - `growthops-real-ugc-demo.mp4`: `7ef555754a4e8f5311ca7ce67e6a172ffff3983de97e7ef4a81db20a14357e9f`
  - `wan22-draft-authenticated.mp4`: `4896cfcc368547425260f1a8ff2d1dd3d3f34e48e93ea306020e568115172887`
  - `wan22-final-benefit.mp4`: `8800efc37f286b16f91d744c2be380dbb25fc8dbc5aa567ff923ea075bb565df`
  - `wan22-final-cta.mp4`: `fed63e7d7038c629cdb2ece02f756760c7290708563fb5929b946a79c11dafc1`
  - `wan22-final-demonstration.mp4`: `80eb74cb6effb8ffff342d495fdd6f75b2d9da5f986da2783da57fce2c5474c3`
  - `wan22-final-hook-authenticated.mp4`: `d8869fc525b61369019a461ea5ff51a72df2024fd3e17b52a20d68f65daef420`

## Voice and combined reference release — 31 December 2026
54/54 JavaScript tests passed, including new tests for exact 20-second PCM scene alignment, overlength rejection without truncation, worker isolation and cancellation, fixed Qwen API contract with rewriting disabled, and explicit Wan Fast combined-reference routing. These tests mock model inference. The previously published product-only real footage remains the independently verified video evidence. Live narration succeeded in the next test; Qwen reference inference remains separate.


### Actual browser-local voice and narrated video proof — PASS
The live Vercel app loaded the Kokoro 82M ONNX q8 model using the WASM browser worker, generated all four storyboard lines for the fictional olive tumbler, previewed the 20-second WAV, then imported the four real Wan-generated motion clips from the previous run. Browser generated a final 720 × 1280 video with captions, AI disclosure and audible local synthetic speech. The Studio output label accurately said mixed/imported scenes + local Kokoro narration because files were re-imported; the input clips are the original authenticated hosted outputs already published in this repository.
- Actual downloaded WAV: PCM signed 16-bit mono, 24 kHz, 20.000000s, SHA256 `e4c8995522daadbdfa89a8a261d75833256fb5e025ae66c5409c6d61320c260e`. [Lossless FLAC copy](evidence/growthops-kokoro-narration.flac) preserves the same PCM audio.
- Actual browser MP4: VP9 + Opus stereo, 720 × 1280, 20.000467s, SHA256 `f0012229f8cd706124cb57d3224c8da47712b3990420f38fb89fa758e43bc909`. FFprobe verifies both video and audio streams, FFmpeg verifies non-silent audio.
- [Portfolio-ready MP4](evidence/growthops-narrated-ugc-portfolio.mp4): actual exported video transcoded to H.264/AAC for wider player compatibility; 720 × 1280, 20.018854s, SHA256 `dce5dc0e8ef85e49ad09ba8f9a952186eb4d1f4e9d33711848bfa9a64c04eb04`. Nothing generated from stills or substituted for the actual footage.
- [Actual screenshot](screenshots/growthops-narrated-ad-proof.jpg) shows Ad ready and local Kokoro narration in the live UI.
- No customer assets, paid provider, or external campaign delivery used for this test. No talking-head lip-sync claim.


### Actual Supabase owner-isolation SQL verification — PASS
Ran [the rollback-only QA script](../supabase/qa_owner_isolation.sql) against the isolated GrowthOps project after owner approval. It creates temporary synthetic identities and rows, simulates PostgreSQL authenticated JWT subjects, asserts owner CRUD, denial of cross-owner read/update/delete/insert/reassignment, delivery-log and suppression isolation, forged delivery denial, and anonymous privilege denial; an intentionally raised sentinel rolls the synthetic records back and verifies no synthetic Auth identities remain. Database connector returned: PASS: owner isolation, cross-owner read/update/delete/insert/reassign denial, ledger and suppression isolation, forged delivery rejection, anonymous denial, rollback. No real users or messages touched. This is an actual database RLS test, not end-to-end browser/email-verification sign-in.


### Provider connection and Qwen checkpoint
- Official Qwen Image Edit 2509 returned "The requested GPU duration (600s) is larger than the maximum allowed" in authenticated live QA using fictional product and presenter; no paid quota used. Switched UI to the HF Staff Qwen Image Edit 2511 Fast Lightning Space (4 steps, default shared GPU duration, rewrite disabled) after inspecting its current documented source. This is a separate provider, not a retry of the rejected request.
- The owner explicitly authorized one email to their own address. Manual, unpublished two-node n8n [one-time QA workflow](https://siddhesh.n8ns.host/workflow/iPfErvRDtE1oadT3) execution 43864 failed before delivery with `credential-invalid`: Gmail account 2 requires OAuth reconnection. No email was sent. Send node disabled after failure. No production campaign touched.

- Authenticated Qwen 2511 Fast reached the image-edit operation but returned a GPU memory/runtime error. No combined image was returned and no two-reference ad was created. The temporary QA token was revoked. The manual combined-reference import remains available; the validated hosted Wan motion path remains product-only. No paid GPU was provisioned.

### Actual Twilio Sandbox delivery — PASS (one owner test)
31 December 2026 IST. The authorized existing Twilio credential returned HTTP 200 on a read-only inbound eligibility check (execution 43882), confirming the specific joined test device was inside the 24-hour window. One private manual n8n test (execution 43884) then received HTTP 201. The POST response body was not available as parsed JSON in this execution, so the receipt alone was not treated as delivery. A separately executed read-only lookup matched the exact outbound test and returned **read**, no error (execution 43886). Reported charge magnitude: USD 0.00140. The manual send node was disabled immediately after the attempt. No other recipients, no bulk campaign, no production sender changes. Personal number, account and message identifiers, credentials and raw logs are excluded from this public repository.
- This verifies provider delivery to one joined owner device, not bulk delivery or the production approved-template gateway path. If the latter returns HTTP 201 without a message ID, the existing implementation deliberately records an uncertain outcome rather than retrying or falsely asserting success. A verified template Content SID and owner configuration were still prerequisites at the time of the manual test; see the subsequent configuration result below.

### Actual Gmail inbox delivery — PASS (one owner test)
31 December 2026 IST. After the owner reauthorized the existing Gmail account 2 credential, the disabled manual QA node was re-enabled for a single attempt. Execution 43897 succeeded; Gmail returned a message ID and INBOX/SENT labels. An independent, exact-subject Gmail inbox search matched that same message identifier and the authorized sender and recipient. The owner test email was present in the intended inbox. The send node was then disabled. No bulk campaign, customer message, or scheduled send was triggered. The previously failed OAuth execution 43864 is historical. A read-only database check confirmed the GrowthOps owner email is configured, but the corresponding verified Supabase Auth identity does not yet exist, and both gateway delivery toggles remain off. The owner must register, verify, sign in, and deliberately configure delivery. Personal email addresses, message identifiers, and raw logs are excluded from the public evidence.

### Private account confirmation and gateway configuration — 31 December 2026
- Supabase read-only metadata confirmed that the exact configured agency owner registered, verified email, and signed in. This corrects the historical pre-registration state above. The browser session is memory-only, so a fresh tab may show the isolated demo until the owner signs in again.
- The active Gmail n8n worker still uses the authorized credential and independently verifies the approved sender. The server-only configuration was updated with the same inbox-verified owner address and Gmail enabled, conditional on confirmed owner identity and the configured worker. The returned database row confirmed the sender matches and Gmail is enabled. No send endpoint or campaign was executed.
- Read-only Twilio Content and Approvals QA (execution 44874) returned HTTP 200 with 16 content records and zero exact matches for the three official Sandbox-provided template families; no next page. This did not make a delivery request. The approved Sandbox template ID must be obtained from the correct Twilio Console Sandbox interface, not guessed from unrelated account templates. The gateway was disabled at the time of that check. Historical one-device free-form read-status proof remains valid.

### Approved Sandbox template configuration — PASS (31 December 2026)
- Owner-provided live Twilio Console showed the actual pre-approved Appointment Reminders template, matching the existing authorized Twilio account and the joined owner test number. The public repository deliberately excludes the screenshot, private destination, account identifiers and exact template SID.
- Updated only the isolated GrowthOps server-side configuration. Independent SQL readback confirmed ready=true, exactly one allowlisted owner test device, matching test variables, complete template preview, preserved Gmail enablement and private configuration access. Zero active WhatsApp dispatch tickets.
- Published five-node Twilio worker remains active, requires single-use gateway tickets, and has no automatic schedule or retries.
- Updated the Edge Function to version 2 to preserve the full appointment-template preview on future configuration. Tested locally with mocked requests; no external dispatch in the regression test. 55 JavaScript and 3 Python tests passed.
- Test values are explicitly labelled demonstration-only, not a real appointment. No additional messages sent. Gateway configuration readiness is verified; a real live template dispatch is not yet verified. Sandbox membership may expire and must be rejoined as needed.
- Post-deployment n8n synthetic security recheck **45007** completed successfully: health HTTP 200, anonymous owner controls HTTP 403, invalid ticket HTTP 403, Gmail and Twilio fake-ticket workers rejected with HTTP 500 (fail-closed execution errors, not a provider send). Five assertions passed, zero external messages. [Sanitized evidence](../workflows/outreach-qa-result-2026-12-31.json).


### Authenticated dashboard-to-Twilio approved-template QA — PASS (31 December 2026)
- Verified email owner signed in to the actual Vercel dashboard. A private QA client and one explicitly consented recipient were imported. The campaign was approved, and simulation reported 1 eligible, 0 skipped, 0 sends. A refresh/relogin confirmed persisted records.
- Fixed a browser form bug: a hidden field named id shadowed the form element id property, preventing approved send routing. Read the actual id attribute instead and show an in-flight disabled send button. Two regression tests passed; total **57 JavaScript tests**.
- After the separately authorized one-recipient confirmation, the actual gateway created one delivery reservation. The post-dispatch response was initially uncertain; no automatic or manual resend occurred.
- Independent read-only n8n lookup matched the exact appointment test, returned **read**, no error and charge magnitude USD 0.00140 (execution 45044). The private ledger was reconciled to accepted with the verified provider reference. The app's accepted label refers to API acceptance; provider read status was verified separately.
- No production or bulk messages were sent. Recipient, message SID, security tokens and raw logs are not in public proof. This verifies one Sandbox template only. The response ambiguity remains a known provider acknowledgement limitation.

### 31 December — genuine model-and-product motion draft
Two separately uploaded fictional images reached VACE, which failed with GPU runtime error; Qwen likewise failed. A separately generated combined reference was imported and approved, then the live Creative Studio requested Wan 2.2 Fast. Five-second generation was rejected for quota; the smaller two-second request succeeded. The original downloaded H.264 clip is 480×832, 16 fps, 2.0625 seconds, silent. Visual inspection shows the presenter lifting the olive tumbler toward the camera (not a still zoom). SHA-256: `48d7864834004db31c771063b4e479a3a6ab852de25e5d84f3275e64cbd172c7`. This proves the imported-reference motion path, not automatic two-photo composition or a completed new twenty-second ad. Temporary public-only HF token revoked.

### Daily reports and media vault — 31 December 2026
- Applied reporting migrations 005/006 and deployed reporting Edge Function v2. Generated one private snapshot without sending; 8 rollback-only summary and permission assertions passed. Rollback-only one-use claim/ack replay assertions passed.
- n8n security QA execution **45606** passed 5 checks (200, 403, 403, 403, 500 fail-closed rejection); no provider messages. [Sanitized result](../workflows/reporting-qa-result.json). The production digest worker is published; sending remains disabled pending owner opt-in.
- Scheduled private snapshot at 20:00 IST with Postgres cron. Storage migration 007 installed a private 20 MB media bucket and authenticated owner-folder read/insert/delete policies, no overwrite policy. File validation and path traversal tests pass.
- 69 JavaScript tests passed. Authenticated live file upload and the first real daily email delivery have not been verified; no actual media or report payload is included in public proof.

### Instagram, team access and ad adapters — 31 December 2026
- Applied isolated migration 008; deployed growthops-connections v1. RLS private tables have no direct end-user grants. Security advisory RLS-without-policy is intentional for service-only access; no direct public grants.
- Rollback-only live SQL test passed direct access denial, consent, actual service-role acceptance, case-insensitive duplicate prevention, per-hour cap, paused link, rollback.
- n8n test execution 45814 succeeded; six deployed endpoint checks (200, 403, 403, 404, 400, 404). No messages, no contacts persisted.
- All 75 local JS tests passed, including narrow team-report projection, provider fixture conversion, currency mismatch/fractional leads rejection and rename/idempotence.
- Actual provider account connection, live Manychat trigger and two-account authenticated team access are unverified. No paid plan or outbound Instagram campaign activated.
