"""Mouth-movement check for talking clips (PyAV + numpy only; no face model, nothing new installed).

With a stationary camera, a speaking mouth makes the brightness of a small patch
of the face flicker at syllable rate (about 2-8 Hz) as the mouth opens and closes.
We split the frame (grey, 96 px wide) into 6x6 blocks, band-pass each block's
brightness over time to 2-8 Hz, and take the strongest block in the face area
(centre 70% width, top 80% height). Calibrated on the six approved-looking LTX-2.5
A2V samples (peak 36-110) and on frozen copies of them (peak < 0.1); a take whose
mouth barely opens lands far below the real ones. Below --threshold: "flag".

Output JSON: {"score", "block", "grid", "median", "frames", "fps", "audio": bool, "verdict": "ok"|"flag", "threshold"}
"""
import argparse, json
import av
import numpy as np

def frames_grey(path, width=96):
    c = av.open(path); vs = c.streams.video[0]; fps = float(vs.average_rate or 24); has_audio = bool(c.streams.audio)
    out = []
    for f in c.decode(vs):
        g = f.to_ndarray(format="gray").astype(np.float32)
        h, w = g.shape; s = max(1, w // width)
        g = g[: h - h % s, : w - w % s].reshape(h // s, s, w // s, s).mean(axis=(1, 3))
        out.append(g)
    c.close(); return np.stack(out), fps, has_audio

def band_rms(sig, fps, lo=2.0, hi=8.0):
    s = sig - sig.mean(); F = np.fft.rfft(s * np.hanning(len(s))); f = np.fft.rfftfreq(len(s), 1 / fps)
    return float(np.sqrt((np.abs(F[(f >= lo) & (f <= hi)]) ** 2).sum() / len(s)))

def analyse(path, block=6):
    v, fps, has_audio = frames_grey(path)
    n = len(v)
    if n < 12: return {"verdict": "flag", "score": 0.0, "reason": "clip too short", "frames": n}
    H, W = v.shape[1] // block, v.shape[2] // block
    m = v[:, : H * block, : W * block].reshape(n, H, block, W, block).mean(axis=(2, 4))
    x0, x1, y1 = int(W * 0.15), int(W * 0.85), int(H * 0.8)
    vals = np.array([[band_rms(m[:, y, x], fps) for x in range(x0, x1)] for y in range(y1)])
    y, x = np.unravel_index(int(vals.argmax()), vals.shape)
    return {"score": round(float(vals.max()), 2), "block": [int(y), int(x + x0)], "grid": [H, W], "median": round(float(np.median(vals)), 2), "frames": n, "fps": fps, "audio": has_audio}

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--clip", required=True); ap.add_argument("--out"); ap.add_argument("--threshold", type=float, default=15.0)
    r = ap.parse_args(); res = analyse(r.clip)
    if "verdict" not in res: res["verdict"] = "ok" if res["score"] >= r.threshold else "flag"
    res["threshold"] = r.threshold
    s = json.dumps(res, indent=1)
    if r.out: open(r.out, "w").write(s)
    print(s)
