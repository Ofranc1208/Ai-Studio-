"""Technical A/V validator for talking clips (read-only).

Runs with any Python that has PyAV + numpy (the app uses ComfyUI's bundled
standalone-env interpreter; nothing is installed or modified).
Usage: python validate_av.py --clip clip.mp4 --source take.wav --trim 3.7083 [--out report.json]
Measures stream facts, decodes the final MP4 audio and correlates it with the
source WAV (constant offset + windowed drift). It does NOT score lip sync.
"""
import argparse, json, sys
import av
import numpy as np

SR = 24000


def decode_audio(path):
    with av.open(path) as c:
        if not c.streams.audio:
            return None
        rs = av.AudioResampler(format="flt", layout="mono", rate=SR)
        out = []
        for frame in c.decode(audio=0):
            for f in rs.resample(frame):
                out.append(f.to_ndarray().reshape(-1))
        for f in rs.resample(None):
            out.append(f.to_ndarray().reshape(-1))
        return np.concatenate(out).astype(np.float32) if out else np.zeros(0, np.float32)


def nch(cc):
    ch = getattr(cc, "channels", None)
    if not ch:
        ch = cc.layout.nb_channels
    return int(ch)


def ncc(a, b):
    a = a - a.mean(); b = b - b.mean()
    return float((a * b).sum() / (np.sqrt((a * a).sum() * (b * b).sum()) + 1e-12))


def silence_edges(x):
    fr = int(0.02 * SR)
    if len(x) < fr:
        return None, None
    rms = np.sqrt(np.mean(x[: len(x) // fr * fr].reshape(-1, fr) ** 2, axis=1))
    v = np.where(rms > 0.01)[0]
    if not len(v):
        return None, None
    return round(v[0] * 0.02, 3), round((len(rms) - 1 - v[-1]) * 0.02, 3)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--clip", required=True)
    ap.add_argument("--source", required=True)
    ap.add_argument("--trim", type=float, required=True)
    ap.add_argument("--out")
    a = ap.parse_args()

    with av.open(a.clip) as c:
        vs = c.streams.video[0] if c.streams.video else None
        audio_streams = list(c.streams.audio)
        video = None
        if vs is not None:
            n = 0; first_pts = None
            for fr in c.decode(video=0):
                if first_pts is None and fr.pts is not None:
                    first_pts = float(fr.pts * fr.time_base)
                n += 1
            video = {"codec": vs.codec_context.name, "width": vs.codec_context.width, "height": vs.codec_context.height,
                     "frames": n, "fps": float(vs.guessed_rate or vs.average_rate or 0),
                     "startS": float(vs.start_time * vs.time_base) if vs.start_time is not None else (first_pts or 0.0),
                     "durationS": float(vs.duration * vs.time_base) if vs.duration else n / float(vs.guessed_rate or 24)}
        audio = None
        if audio_streams:
            s = audio_streams[0]
            audio = {"codec": s.codec_context.name, "sampleRate": s.codec_context.sample_rate, "channels": nch(s.codec_context),
                     "startS": float(s.start_time * s.time_base) if s.start_time is not None else 0.0,
                     "durationS": float(s.duration * s.time_base) if s.duration else 0.0}

    with av.open(a.source) as sc:
        ss = sc.streams.audio[0]
        src_info = {"sampleRate": ss.codec_context.sample_rate, "channels": nch(ss.codec_context)}
    src_full = decode_audio(a.source)
    src = src_full[: int(round(a.trim * SR))]
    fin = decode_audio(a.clip) if audio_streams else None

    corr = None
    final = {"peak": 0.0, "clippedSamples": 0, "leadingSilenceS": None, "trailingSilenceS": None}
    if fin is not None and len(fin) > SR // 10:
        n = min(len(fin), len(src))
        A = np.fft.rfft(fin[:n] - fin[:n].mean(), 2 * n); B = np.fft.rfft(src[:n] - src[:n].mean(), 2 * n)
        cc = np.fft.irfft(A * np.conj(B))
        k = int(np.argmax(cc)); lag = k if k < n else k - 2 * n
        if lag >= 0: r = ncc(fin[lag:n], src[: n - lag])
        else: r = ncc(fin[: n + lag], src[-lag:n])
        win = SR // 2; windows = []
        for st in range(0, n - win, win):
            seg = src[st: st + win]
            if np.sqrt(np.mean(seg ** 2)) < 0.02:
                continue
            best = (-2.0, 0)
            for L in range(-480, 481, 2):
                s0 = st + L
                if s0 < 0 or s0 + win > len(fin):
                    continue
                rr = ncc(fin[s0: s0 + win], seg)
                if rr > best[0]:
                    best = (rr, L)
            windows.append({"t": round(st / SR, 2), "lagMs": round(best[1] / SR * 1000, 3), "r": round(best[0], 5)})
        corr = {"lagMs": round(lag / SR * 1000, 3), "r": round(r, 5), "windows": windows}
        lead, trail = silence_edges(fin)
        final = {"peak": round(float(np.abs(fin).max()), 4), "clippedSamples": int((np.abs(fin) >= 0.999).sum()),
                 "leadingSilenceS": lead, "trailingSilenceS": trail}

    report = {
        "schema": "studio.technical-report.v1",
        "video": video,
        "audioTracks": len(audio_streams),
        "audio": audio,
        "source": {"durationS": round(len(src_full) / SR, 4), "trimmedS": round(len(src) / SR, 4), **src_info,
                   "peak": round(float(np.abs(src).max()), 4) if len(src) else 0.0,
                   "clippedSamples": int((np.abs(src) >= 0.999).sum())},
        "final": final,
        "correlation": corr,
        "tool": {"pyav": av.__version__, "numpy": np.__version__},
    }
    text = json.dumps(report, indent=2)
    if a.out:
        with open(a.out, "w", encoding="utf-8") as f:
            f.write(text)
    print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
