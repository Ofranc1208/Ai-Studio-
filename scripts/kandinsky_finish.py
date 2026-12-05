#!/usr/bin/env python3
"""Finish one image with Kandinsky ImageSR 2.0 (MIT): x2, creativity 0 (or 2).

Runs ONLY in the side venv
  D:\\AI-Movie-Studio\\_experiments\\upscale-cutout-eval\\venv-imagesr
never in ComfyUI's environment. Started by src/lib/finish/kandinsky.ts, which
holds the studio GPU lock and has already checked that the ComfyUI queue is
empty and enough VRAM is free.

Settings match the approved eval (docs/07-research/UPSCALE_AND_CUTOUT_RESEARCH.md §12):
BF16 transformer, official Diffusers VAE in the model folder, tile 1024,
overlap 0.25, tile batch 1, no compile, local files only. Deterministic.

Never overwrites: the output is written to a temporary name and renamed onto
the destination only if the destination does not exist yet.

Usage: kandinsky_finish.py --input IN.png --output OUT.png --model-dir DIR [--scale 2] [--creativity 0]
Prints one line "RESULT {json}" on success.
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import threading
import time
from pathlib import Path

OFFICIAL_VAE_SIZE = 167_666_902


class VramMonitor:
    """Samples whole-GPU used memory with nvidia-smi every 0.25 s (same method as the eval)."""

    def __init__(self, interval: float = 0.25) -> None:
        self.interval = interval
        self.samples: list[int] = []
        self._stop = threading.Event()
        self._t: threading.Thread | None = None

    @staticmethod
    def used_mib() -> int | None:
        try:
            out = subprocess.run(
                ["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader,nounits"],
                capture_output=True, text=True, timeout=5,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            ).stdout.strip().splitlines()
            return int(out[0]) if out else None
        except Exception:
            return None

    def _run(self) -> None:
        while not self._stop.is_set():
            v = self.used_mib()
            if v is not None:
                self.samples.append(v)
            self._stop.wait(self.interval)

    def start(self) -> None:
        self._t = threading.Thread(target=self._run, daemon=True)
        self._t.start()

    def stop(self) -> dict:
        self._stop.set()
        if self._t:
            self._t.join(timeout=2)
        return {"peak_mib": max(self.samples) if self.samples else None, "samples": len(self.samples)}


def log(msg: str) -> None:
    print(f"[kandinsky-finish] {msg}", file=sys.stderr, flush=True)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True)
    ap.add_argument("--output", required=True)
    ap.add_argument("--model-dir", required=True)
    ap.add_argument("--scale", type=int, default=2, choices=[2])
    ap.add_argument("--creativity", type=int, default=0, choices=[0, 2])
    a = ap.parse_args()

    src = Path(a.input)
    dst = Path(a.output)
    model_dir = Path(a.model_dir)
    if not src.is_file():
        log(f"input not found: {src}")
        return 2
    if dst.exists():
        log(f"output already exists, refusing to overwrite: {dst}")
        return 3
    vae = model_dir / "vae" / "diffusion_pytorch_model.safetensors"
    if not vae.is_file() or vae.stat().st_size != OFFICIAL_VAE_SIZE:
        log(f"official Diffusers VAE missing or wrong size at {vae}; Comfy ae.safetensors is not compatible")
        return 4

    import torch
    from PIL import Image
    from kandinsky_image_sr import KandinskyImageSRPipeline

    baseline = VramMonitor.used_mib()
    mon = VramMonitor()
    mon.start()
    t_load = time.perf_counter()
    pipe = KandinskyImageSRPipeline.from_pretrained(str(model_dir), dtype=torch.bfloat16, local_files_only=True)
    pipe = pipe.to("cuda")
    pipe.set_progress_bar_config(disable=True)
    load_s = time.perf_counter() - t_load

    im = Image.open(src).convert("RGB")
    torch.cuda.reset_peak_memory_stats()
    t0 = time.perf_counter()
    out = pipe(im, upscale_factor=a.scale, creativity=a.creativity, tile_size=1024, overlap=0.25, tile_batch_size=1).images[0]
    torch.cuda.synchronize()
    infer_s = time.perf_counter() - t0
    torch_peak = torch.cuda.max_memory_allocated() // (1024 * 1024)
    vram = mon.stop()
    if out.mode != "RGB":
        out = out.convert("RGB")

    tmp = dst.with_name(dst.name + ".partial")
    out.save(tmp, format="PNG", optimize=False)
    try:
        os.rename(tmp, dst)  # Windows: fails if dst exists, so nothing is ever overwritten.
    except FileExistsError:
        tmp.unlink(missing_ok=True)
        log(f"output appeared while running, refusing to overwrite: {dst}")
        return 3
    del pipe
    torch.cuda.empty_cache()

    result = {
        "input_size": list(im.size),
        "output_size": list(out.size),
        "load_seconds": round(load_s, 3),
        "seconds": round(infer_s, 3),
        "peak_vram_mib": vram["peak_mib"],
        "baseline_vram_mib": baseline,
        "torch_peak_allocated_mib": int(torch_peak),
        "torch": torch.__version__,
    }
    print("RESULT " + json.dumps(result), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
