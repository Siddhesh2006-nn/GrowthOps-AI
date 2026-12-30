# Reference-to-video UGC Studio — v5

The old three-scene still-image animator is no longer the default. The new Studio creates a real video-generation job from one product photo and optionally an authorized adult model photo, generates a four-shot, 20-second storyboard with editable voiceover and captions, and renders moving scenes through Wan2.1 VACE. Generated ads are synthetic brand creative, not genuine customer testimonials.

## How to use the deployed app

1. Open [GrowthOps Creative Studio](https://growthops-ai-gules.vercel.app/) and choose Creative Studio in the menu.
2. Upload the product image; optionally upload an adult model photo and confirm commercial depiction consent. Set the product facts, style, audience and CTA.
3. Build the storyboard and review the four editable narration lines (each at most 14 words).
4. **Download GPU job**. This JSON includes the two reference photos, brief and narration; do not post it publicly or commit it to GitHub.
5. Render on a CUDA GPU with the worker below. The [interactive product-only Colab notebook](https://colab.research.google.com/github/Siddhesh2006-nn/GrowthOps-AI/blob/main/ugc/GrowthOps-Product-Ad.ipynb) is a free-first option if a GPU and sufficient RAM/time are actually allocated. It is intentionally product-only: Colab prohibits deepfakes, so do not use photos of people there. Free allocations are not guaranteed; no paid API or billing has been configured. For a model photo, use a permitted private CUDA environment. Kaggle is another notebook environment with limited free GPU quotas; read its current terms and keep client assets private before using it.
6. Import the resulting MP4 into Creative Studio, play it, check the visual fidelity and then save the *brief* to approvals. Download/retain the actual video separately; it is not stored in Supabase, and saving a brief is not an approval of the media file.

## Direct generation with your own GPU machine

A Linux CUDA system with compatible CUDA/PyTorch, sufficient VRAM, system RAM and disk space is necessary; the official 1.3B VACE checkpoint supports 480p generation. Start with 16 GB VRAM or more as a practical starting point (not a verified minimum); CPU offloading trades memory for time. The 4 sequential shots may take substantial time. Use the official Wan installation guide; version mismatches, especially FlashAttention, must be resolved for your hardware. No external API credentials are necessary.

```bash
git clone https://github.com/Siddhesh2006-nn/GrowthOps-AI.git
git clone https://github.com/Wan-Video/Wan2.1.git
cd Wan2.1
# Install supported PyTorch for your CUDA environment as directed by Wan.
pip install -r requirements.txt
pip install -U huggingface_hub "kokoro>=0.9.2" soundfile
hf download Wan-AI/Wan2.1-VACE-1.3B --local-dir ./Wan2.1-VACE-1.3B
# Install ffmpeg, ffprobe, espeak-ng and DejaVu fonts with your OS package manager.
cd ../GrowthOps-AI
python ugc/render.py /absolute/path/growthops-ugc-job.json /absolute/path/result.mp4 \
    --wan-dir ../Wan2.1 --model-dir ../Wan2.1/Wan2.1-VACE-1.3B
```

For the integrated local app (Node 22+), configure **absolute** environment paths and start the local server:
```bash
export UGC_WAN_DIR=/absolute/path/Wan2.1
export UGC_MODEL_DIR=/absolute/path/Wan2.1/Wan2.1-VACE-1.3B
export UGC_PYTHON=/absolute/path/to/your/python
npm start
```
Open http://127.0.0.1:3000. Build your storyboard, click **Generate AI video**, and wait for progress. The local API is loopback-only, same-origin, single active job, temporary files cleaned an hour after completion. It is not a public GPU hosting service. The static Vercel app detects that its worker is unavailable and never produces fake success or silently falls back to a slideshow.

## Free-first T4 compatibility route

The notebook uses the official [Diffusers VACE conversion](https://huggingface.co/Wan-AI/Wan2.1-VACE-1.3B-diffusers), FP16, and a 4-bit text encoder rather than requiring FlashAttention 2. The alternative uses [Kokoro-ONNX](https://github.com/thewh1teagle/kokoro-onnx) for stock neural voiceover because the original Kokoro package rejected Colab Python 3.13. A free Colab Tesla T4 (15.6 GB) was allocated during development, but native dependency installation failed. The revised backend installed successfully (Diffusers 0.39.0, Transformers 4.57.6, bitsandbytes 0.51.0, Kokoro-ONNX 0.7.0); all four imports passed on the T4. A Gradio dependency warning is irrelevant to this notebook, which does not use Gradio. Full inference still needs live GPU validation; it is not a promise of free production compute. It does not use image zoom or still-image animation. A draft profile generates 320×576 at 10 fps (48+1 frames) per shot; the full profile uses 480×832 at 16 fps (81 frames). Both compose to 720×1280. The draft is explicitly lower quality.

An original, fictional product-only sample job is included in `ugc/fixtures/tumbler-job.json` for development QA. It is not a real client upload or a generated ad. On a permitted CUDA machine the alternate backend can be run manually:
```bash
pip install -U "diffusers>=0.35" "transformers>=4.49,<5" accelerate bitsandbytes kokoro-onnx soundfile imageio-ffmpeg ftfy sentencepiece
python ugc/render.py job.json result.mp4 --backend diffusers --profile draft
# Optional single-shot smoke test, NOT a final ad:
python ugc/render.py job.json smoke.mp4 --backend diffusers --profile draft --smoke
```
For integrated local web generation set UGC_BACKEND=diffusers and optionally UGC_PROFILE=draft. Colab remains restricted to product-only jobs.

## Rendering pipeline

```mermaid
flowchart LR
  A[Product photo + optional model] --> B[Consent and brief validation]
  B --> C[Editable 4-shot storyboard]
  C --> D[Job export or local queue]
  D --> E[Wan VACE reference-to-video]
  D --> F[Kokoro neural narration]
  E --> G[FFmpeg composition]
  F --> G
  G --> H[720 x 1280 H264 AAC MP4]
  H --> I[Human media review]
  I --> J[Save brief to existing approvals]
```

Four independent 5-second generated video shots with product references; first two also use the model reference when present. AI motion can alter package lettering, hands, facial likeness and object proportions. Never publish an inaccurate shot. Voiceover is off-camera stock English narration (not voice cloning or lip-sync), generated by Kokoro. It is not a claim that the depicted model personally used, endorses or spoke about the product. The compositor normalizes actual moving footage to 720×1280, 24 fps, H.264/AAC; it burns safe-area captions and a small AI-generated label. No copyrighted music or fake reviews are added. Never use an image without the required rights. No automated ad publication or campaign sends.

**Verification boundary:** unit tests exercise the brief and job validators. The FFmpeg compositor is tested with explicitly synthetic moving test fixtures, not a generated UGC model result. CUDA and model weights are unavailable in the development environment. A separate Colab T4 allocation was verified; native dependencies failed, then the revised Diffusers + Kokoro-ONNX dependencies installed and imports passed. Actual motion generation has not yet completed. No actual generated video is supplied as proof until a GPU render succeeds.

## Research and reference docs

- Meta [Reels creative lessons](https://www.facebook.com/business/learn/lessons/create-fb-ig-reels) — hooks, natural creator presence, quick edits, audio, readable vertical safe zones.
- [TikTok for Business](https://ads.tiktok.com/business/en/guides/best-ad-campaign-ideas) — hook, product early, benefit, CTA and purposeful voiceover.
- [UGC unboxing and product demo example](https://www.youtube.com/watch?v=8hD0Oj02BMU) — creator-described hook, demonstration, benefit and CTA structure. Not copied as footage or audio.
- [Wan2.1 official repository](https://github.com/Wan-Video/Wan2.1) and [VACE](https://github.com/ali-vilab/VACE) — 1.3B and 14B reference-to-video; multiple reference images.
- [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) — Apache-licensed neural TTS weights.
- [Colab limitations](https://research.google.com/colaboratory/faq.html) — GPU allocations fluctuate, no hosted service or deepfakes.
- [Kaggle efficient GPU use](https://www.kaggle.com/docs/efficient-gpu-usage) — quota-limited GPU notebooks.

No n8n changes needed: video inference is a compute job, not a messaging workflow. Creative approval metadata and event logging remain in the app; existing campaign workers are untouched.
