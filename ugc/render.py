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
    p.add_argument("--wan-dir", required=True, type=Path)
    p.add_argument("--model-dir", required=True, type=Path)
    args = p.parse_args()
    wan, model, output = args.wan_dir.resolve(), args.model_dir.resolve(), args.output.resolve()
    if output.suffix.lower() != ".mp4":
        raise ValueError("Output must be MP4")
    if not (wan / "generate.py").is_file() or not model.is_dir():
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
        voices = synthesize(lines, work)
        print("PROGRESS:10:Voiceover generated",flush=True)
        shots = []
        for i in range(4):
            dst = work / f"shot{i}.mp4"
            refs = [photos["product"]]
            if "model" in photos and i < 2:
                refs.append(photos["model"])
            run(wan_command(wan, model, refs, dst, prompt(b,i,"model" in photos), 33901+i), cwd=wan)
            if not dst.is_file():
                raise RuntimeError(f"Wan did not write shot {i+1}")
            shots.append(dst)
            print(f"PROGRESS:{25+15*i}:Generated scene {i+1} of 4",flush=True)
        finish(shots, voices, lines, output, work)
        print("PROGRESS:100:MP4 ready for human review",flush=True)

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Render failed: {exc}", file=sys.stderr)
        sys.exit(1)
