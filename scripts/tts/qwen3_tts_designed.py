"""Qwen3-TTS 1.7B designed voices (official qwen-tts package, Apache-2.0 weights).

Runs with the isolated runtime venv (runtimes/qwen3-tts/venv); never ComfyUI's Python.

Request JSON (--request), one of:
  {"mode": "design", "text", "instruct", "language", "seed", "device"}
      -> Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign renders a new voice from a written description.
  {"mode": "clone", "text", "ref_audio", "ref_text", "language", "seed", "device"}
      -> Qwen/Qwen3-TTS-12Hz-1.7B-Base speaks new text in the voice of the reference take (ICL clone prompt),
         so every line of a designed voice keeps the same timbre.
Writes a 16-bit WAV to --output (refuses to overwrite) and prints one JSON line of engine metadata.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

DESIGN_MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign"
CLONE_MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-Base"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--request", required=True)
    ap.add_argument("--output", required=True)
    args = ap.parse_args()
    runtime = Path(os.environ.get("STUDIO_TTS_RUNTIME_ROOT") or Path(sys.executable).resolve().parents[2])
    os.environ.setdefault("HF_HOME", str(runtime / "hf-cache"))
    os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")

    req = json.loads(Path(args.request).read_text(encoding="utf-8"))
    mode = req.get("mode")
    text = (req.get("text") or "").strip()
    if mode not in ("design", "clone") or not text:
        print("mode must be design|clone and text is required", file=sys.stderr)
        return 2
    if mode == "design" and not (req.get("instruct") or "").strip():
        print("design mode needs a voice description (instruct)", file=sys.stderr)
        return 2
    if mode == "clone" and not (req.get("ref_audio") and (req.get("ref_text") or "").strip()):
        print("clone mode needs ref_audio and ref_text", file=sys.stderr)
        return 2
    out = Path(args.output)
    if out.exists():
        print(f"refusing to overwrite {out}", file=sys.stderr)
        return 3
    out.parent.mkdir(parents=True, exist_ok=True)

    import torch
    import soundfile as sf
    from qwen_tts import Qwen3TTSModel

    device = req.get("device") or "cuda:0"
    cuda = device.startswith("cuda") and torch.cuda.is_available()
    if not cuda:
        device = "cpu"
        torch.set_num_threads(int(req.get("threads") or 16))
    model_id = DESIGN_MODEL if mode == "design" else CLONE_MODEL
    started = time.time()
    model = Qwen3TTSModel.from_pretrained(
        model_id, device_map=device, dtype=torch.bfloat16 if cuda else torch.float32, attn_implementation="sdpa"
    )
    seed = req.get("seed")
    if seed is not None:
        torch.manual_seed(int(seed))
        if cuda:
            torch.cuda.manual_seed_all(int(seed))
    language = req.get("language") or "English"
    if mode == "design":
        wavs, sr = model.generate_voice_design(text=text, instruct=req["instruct"].strip(), language=language)
    else:
        prompt = model.create_voice_clone_prompt(ref_audio=req["ref_audio"], ref_text=req["ref_text"].strip(), x_vector_only_mode=False)
        wavs, sr = model.generate_voice_clone(text=text, language=language, voice_clone_prompt=prompt)
    audio = wavs[0] if isinstance(wavs, (list, tuple)) else wavs
    if hasattr(audio, "detach"):
        audio = audio.detach().cpu().float().numpy()
    sf.write(str(out), audio, sr, subtype="PCM_16")
    meta = {
        "output": str(out),
        "mode": mode,
        "speaker": "designed",
        "model": model_id,
        "sample_rate": int(sr),
        "language": language,
        "seed": seed,
        "device": device,
        "torch": torch.__version__,
        "seconds": round(time.time() - started, 1),
        "sampling": "qwen-tts defaults",
    }
    if cuda:
        meta["vram_peak_gb"] = round(torch.cuda.max_memory_allocated() / 1e9, 2)
    print(json.dumps(meta))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
