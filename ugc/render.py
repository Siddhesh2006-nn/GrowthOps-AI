#!/usr/bin/env python3
"""Local reference-to-video worker. No mock or still-animation fallback."""
import argparse, base64, json, os, re, shutil, subprocess, sys, tempfile, textwrap
from pathlib import Path

NAMES = ["Hook", "Demonstration", "Benefit", "Call to action"]
STYLES = {"Creator / lifestyle": "natural smartphone lifestyle reel, window light, candid handheld camera",
          "Unboxing": "casual unboxing reel, tabletop, natural hands and a dynamic close-up",
          "Product demo": "authentic how-it-looks product demonstration, natural lighting, handheld camera",
          "Cinematic product": "realistic product commercial, cinematic lighting and moving camera"}

def field(value, limit):
    if not isinstance(value, str) or not value.strip() or len(value.strip()) > limit or any(ord(c) < 32 or ord(c) == 127 for c in value):
        raise ValueError("Invalid or missing brief/narration text")
    return value.strip()

def load_job(path, work):
    if path.stat().st_size > 29_000_000:
        raise ValueError("Job exceeds 29 MB")
    job = json.loads(path.read_text("utf-8"))
    if job.get("version") != 1 or job.get("kind") != "growthops-ugc":
        raise ValueError("Unsupported job package")
    b = job["brief"]
    for key, limit in (("product", 45), ("benefit", 85), ("cta", 65)):
        b[key] = field(b[key], limit)
    b["style"] = b["style"] if b.get("style") in STYLES else "Creator / lifestyle"
    model = bool(job.get("images", {}).get("model"))
    if model and b.get("consent") is not True:
        raise ValueError("Model permission is required")
    if len(job["scenes"]) != 4:
        raise ValueError("Exactly four scenes required")
    files = {}
    for role in (["product", "model"] if model else ["product"]):
        value = job["images"].get(role, "")
        if len(value) > 14_000_000:
            raise ValueError("Image exceeds limit")
        m = re.fullmatch(r"data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})", value)
        if not m:
            raise ValueError("Invalid image")
        raw = base64.b64decode(m.group(2), validate=True)
        src = work / f"{role}.{m.group(1)}"
        src.write_bytes(raw)
        # Decode and re-encode; a base64 prefix alone does not prove valid image content.
        dest = work / f"{role}.jpg"
        run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-vf",
             "scale=1280:1280:force_original_aspect_ratio=decrease", "-frames:v", "1", "-update", "1", str(dest)], timeout=60)
        if not dest.is_file() or not dest.stat().st_size:
            raise ValueError("Image could not be decoded")
        files[role] = dest
    lines = [field(s["narration"], 90) for s in job["scenes"]]
    if any(len(x.split()) > 14 for x in lines):
        raise ValueError("Each narration line must fit within five seconds")
    return b, files, lines

def run(args, cwd=None, timeout=3600):
    # No shell, no user-controlled filenames in command options.
    subprocess.run(args, cwd=cwd, timeout=timeout, check=True)

def probe(path):
    return json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)], timeout=30))

def prompt(b, i, model):
    style = STYLES[b["style"]]
    subject = ("Use the supplied product reference and adult presenter reference together. "
               "Preserve facial identity naturally; no speaking or lip-sync. The presenter visibly handles the reference product. "
               if model and i < 2 else
               "Use the supplied product as the main subject, without inventing a presenter. ")
    shots = [
        "Opening: dynamic close-up or natural presenter revealing the product, immediate visual hook.",
        "Demonstration: show physical handling or product details from a second angle, slow believable movement, no unsupported performance claim.",
        "Benefit: detailed moving close-up in a natural setting, show visible characteristics only.",
        "End: clean hero shot with gentle camera movement, keep the product centered and leave room for a caption."
    ]
    return (f"{style}. Vertical 9:16, 5 seconds, realistic motion. Product subject: {b['product']}. {subject}{shots[i]} "
            "Match the reference packaging, colors, labels and proportions as closely as possible. "
            "Natural anatomy, coherent object geometry, no overlays, no logos added, no invented endorsements, no written text.")

def wan_command(wan, model, refs, destination, p, seed):
    return [sys.executable, str(wan / "generate.py"), "--task", "vace-1.3B", "--size", "480*832",
            "--ckpt_dir", str(model), "--src_ref_images", ",".join(str(r) for r in refs),
            "--prompt", p, "--frame_num", "81", "--offload_model", "True", "--t5_cpu",
            "--base_seed", str(seed), "--save_file", str(destination)]

# Draft is explicit; native 480p/81 frames remains the default for full-quality jobs.
PROFILES = {"full": (832, 480, 81, 16, 30), "draft": (576, 320, 49, 10, 18)}

def diffusers_pipeline():
    import torch
    from diffusers import WanVACEPipeline, AutoencoderKLWan
    from diffusers.quantizers import PipelineQuantizationConfig
    model_id = "Wan-AI/Wan2.1-VACE-1.3B-diffusers"
    # T4 supports fp16, not native bf16. Keep the VAE in float32 for numerical stability.
    vae = AutoencoderKLWan.from_pretrained(model_id, subfolder="vae", torch_dtype=torch.float32)
    quant = PipelineQuantizationConfig(
        quant_backend="bitsandbytes_4bit",
        quant_kwargs={"load_in_4bit": True, "bnb_4bit_quant_type": "nf4",
                      "bnb_4bit_compute_dtype": torch.float16},
        components_to_quantize=["text_encoder"],
    )
    pipe = WanVACEPipeline.from_pretrained(
        model_id, vae=vae, torch_dtype=torch.float16,
        quantization_config=quant, device_map="cuda",
    )
    pipe.vae.enable_tiling()
    return pipe

def diffusers_shot(pipe, refs, destination, p, seed, profile):
    import torch
    from PIL import Image
    from diffusers.utils import export_to_video
    h, w, frames, fps, steps = PROFILES[profile]
    images = []
    for ref in refs:
        with Image.open(ref) as img:
            images.append(img.convert("RGB"))
    with torch.inference_mode():
        video = pipe(prompt=p, reference_images=images, height=h, width=w,
                     num_frames=frames, num_inference_steps=steps,
                     guidance_scale=5.0,
                     generator=torch.Generator(device="cpu").manual_seed(seed)).frames[0]
    export_to_video(video, str(destination), fps=fps)

def synthesize_onnx(lines, directory):
    from kokoro_onnx import Kokoro
    import soundfile as sf
    from urllib.request import urlretrieve
    cache = Path.home() / ".cache" / "growthops-ugc" / "kokoro-v1.0"
    cache.mkdir(parents=True, exist_ok=True)
    base = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/"
    for name in ("kokoro-v1.0.onnx", "voices-v1.0.bin"):
        target = cache / name
        if not target.is_file():
            tmp = cache / (name + ".partial")
            urlretrieve(base + name, tmp)
            tmp.replace(target)
    os.environ.setdefault("ONNX_PROVIDER", "CPUExecutionProvider")
    voice = Kokoro(str(cache / "kokoro-v1.0.onnx"), str(cache / "voices-v1.0.bin"))
    paths = []
    for i, line in enumerate(lines):
        audio, rate = voice.create(line, voice="af_heart", speed=1.05, lang="en-us")
        if not len(audio):
            raise RuntimeError("No speech generated")
        f = directory / f"voice{i}.wav"
        sf.write(f, audio, rate)
        paths.append(f)
    return paths

def synthesize(lines, directory):
    from kokoro import KPipeline
    import numpy as np
    import soundfile as sf
    pipeline = KPipeline(lang_code="a", device="cpu")
    paths = []
    for i, line in enumerate(lines):
        chunks = [np.asarray(audio) for _, _, audio in pipeline(line, voice="af_heart", speed=1.05)]
        if not chunks:
            raise RuntimeError("No speech generated")
        f = directory / f"voice{i}.wav"
        sf.write(f, np.concatenate(chunks), 24000)
        paths.append(f)
    return paths

def render_segment(video, voice, text, i, work):
    # Normalize the actual moving source clip; no image zoom fallback.
    meta = probe(video)
    if not any(s.get("codec_type") == "video" for s in meta["streams"]):
        raise ValueError("Generated shot has no video")
    if float(meta["format"]["duration"]) < 4.75:
        raise ValueError("Generated shot is too short")
    audio_duration = float(probe(voice)["format"]["duration"])
    tempo = max(1.0, audio_duration / 4.75)
    if tempo > 1.5:
        raise ValueError(f"Scene {i+1}: narration too long; shorten the line")
    # Captions are written to a file and not interpolated into FFmpeg's filter syntax.
    cap = work / f"caption{i}.txt"
    cap.write_text("\n".join(textwrap.wrap(text, width=31, break_long_words=True)), "utf-8")
    font = os.getenv("UGC_FONT", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
    if not Path(font).is_file():
        raise ValueError("Configure UGC_FONT to a readable bold TTF font")
    vf = ("scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,setsar=1,fps=24,"
          "tpad=stop_mode=clone:stop_duration=0.3,"
          f"drawtext=fontfile='{font}':textfile={cap.name}:expansion=none:fontsize=34:fontcolor=white:"
          "x=(w-tw)/2:y=735-th:box=1:boxcolor=black@0.72:boxborderw=13:line_spacing=8,"
          f"drawtext=fontfile='{font}':text='AI-generated ad':fontsize=20:fontcolor=white:"
          "x=50:y=195:box=1:boxcolor=black@0.6:boxborderw=8")
    out = work / f"segment{i}.mp4"
    run(["ffmpeg", "-v", "error", "-y", "-i", str(video), "-i", str(voice),
         "-map", "0:v:0", "-map", "1:a:0", "-vf", vf, "-af", f"atempo={tempo:.6f},apad",
         "-t", "5", "-c:v", "libx264", "-preset", "fast", "-crf", "19", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "160k", str(out)], cwd=work, timeout=180)
    return out

def finish(shots, voices, lines, output, work):
    parts = [render_segment(v, a, line, i, work) for i, (v,a,line) in enumerate(zip(shots, voices, lines))]
    concat = work / "concat.txt"
    concat.write_text("".join(f"file '{p.name}'\n" for p in parts))
    run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "1", "-i", str(concat),
         "-c", "copy", "-movflags", "+faststart", str(output)], cwd=work, timeout=120)
    result = probe(output)
    v = next(s for s in result["streams"] if s["codec_type"] == "video")
    if (v["width"], v["height"]) != (720,1280) or abs(float(result["format"]["duration"])-20)>0.5 or not any(s["codec_type"]=="audio" for s in result["streams"]):
        raise RuntimeError("Final video failed validation")

def main():
    p = argparse.ArgumentParser()
    p.add_argument("job", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--backend", choices=["native", "diffusers"], default="native")
    p.add_argument("--profile", choices=list(PROFILES), default="full")
    p.add_argument("--wan-dir", type=Path)
    p.add_argument("--model-dir", type=Path)
    p.add_argument("--smoke", action="store_true", help="Generate only one moving shot; not a completed ad")
    args = p.parse_args()
    wan, model = (args.wan_dir.resolve() if args.wan_dir else None), (args.model_dir.resolve() if args.model_dir else None)
    output = args.output.resolve()
    if output.suffix.lower() != ".mp4":
        raise ValueError("Output must be MP4")
    if args.backend == "native" and (not wan or not model or not (wan / "generate.py").is_file() or not model.is_dir()):
        raise ValueError("Install Wan2.1 and download the VACE 1.3B checkpoint first")
    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        raise RuntimeError("FFmpeg and ffprobe are required")
    import torch
    if not torch.cuda.is_available():
        raise RuntimeError("NVIDIA CUDA GPU required for AI motion; no slideshow fallback")
    output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="growthops-ugc-") as tmp:
        work = Path(tmp)
        b, photos, lines = load_job(args.job.resolve(), work)
        print("PROGRESS:0:Job validated",flush=True)
        if args.profile != "full" and args.backend != "diffusers":
            raise ValueError("Draft profile requires Diffusers")
        voices = [] if args.smoke else (synthesize_onnx(lines, work) if args.backend == "diffusers" else synthesize(lines, work))
        print("PROGRESS:10:Loading video model",flush=True)
        pipe = diffusers_pipeline() if args.backend == "diffusers" else None
        shots = []
        for i in range(1 if args.smoke else 4):
            dst = work / f"shot{i}.mp4"
            refs = [photos["product"]]
            if "model" in photos and i < 2:
                refs.append(photos["model"])
            if pipe is not None:
                diffusers_shot(pipe, refs, dst, prompt(b,i,"model" in photos), 33901+i, args.profile)
            else:
                run(wan_command(wan, model, refs, dst, prompt(b,i,"model" in photos), 33901+i), cwd=wan)
            if not dst.is_file():
                raise RuntimeError(f"Wan did not write shot {i+1}")
            shots.append(dst)
            print(f"PROGRESS:{25+15*i}:Generated scene {i+1} of 4",flush=True)
        if args.smoke:
            shutil.copyfile(shots[0], output)
            print("SMOKE: Single motion shot; not a final UGC ad", flush=True)
            return
        finish(shots, voices, lines, output, work)
        print("PROGRESS:100:MP4 ready for human review",flush=True)

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Render failed: {exc}", file=sys.stderr)
        sys.exit(1)
