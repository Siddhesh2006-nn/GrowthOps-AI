# Quick ad with voice

The live demo offers an LTX 2.5 beta for a six-second vertical talking-presenter or product-only ad. It uses the third-party public Hugging Face Space at https://huggingface.co/spaces/hugging-apps/ltx25-multi-subject-reference. Free quota and successful rendering are subject to the provider's availability.

1. Choose a client, product image, product name, verified fact, and call to action in Creative Studio.
2. Optionally add a permitted adult presenter image. Use the individual remove buttons to replace or clear a reference.
3. Expand Quick ad with voice. Enter one 1–12-word spoken line (100 characters maximum). Preview and copy the prompt locally.
4. Authorize the external transfer. Leave the token blank for guest access, or use a free account's read-only token. No token is persisted. No paid fallback or automatic retry.
5. Review the returned clip with sound. Download it, save a draft for approval, or explicitly save the video in the private media vault if signed in. The saved brief is a six-second brief. It contains no provider credential or photo.

If the shared GPU fails, the same prompt can be run in the linked Space. Select the product as reference one and the optional model as reference two. Choose six seconds, portrait and 33 reference frames. Import the resulting video or use Creator cut for finishing. Avoid confidential assets on public Spaces.

## Verification status

Two real six-second reference clips (one product-only, one with a presenter) were generated through the upstream Space. A guest test through the deployed app reached the GPU queue and received an abort; a second guest test was rejected by quota. These are distinct from simulated API tests. Fresh dashboard rendering with authenticated free account quota still requires a completed provider run. Review generated text, packaging, speech and likeness before publication.

The scheduled owner digest was observed in the inbox after its 20:00 IST run. The earlier manual QA delivery is separate. Live social/advertising account onboarding remains subject to the account owner's authorization and availability.
