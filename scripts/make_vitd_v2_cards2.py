"""Vitamin D v2 graphic cards, round 2 (owner feedback: premium, kinetic, no empty geometry).
s03-gfx-scoreboard-v2: quiz-show scoreboard, 3 rounds x 1.5 s (question, answer pills, ticking clock, round strip).
s14-gfx-stat-v2: "1 in 4" stat with solid figures, liquid gold fill, counters and slides.
Brand kit only (Source Sans 3; ink/gold/cream). Drawn at 2x and downsampled; H.264 via FFmpeg. No AI.
Usage: python make_vitd_v2_cards2.py KIT OUT"""
import math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

KIT, O = sys.argv[1], sys.argv[2]
W, H, FPS, S = 1080, 1920, 30, 2
INK, INK2, GOLD, GOLD2, CREAM, MUTED, RED = (34, 25, 17), (58, 43, 30), (201, 146, 52), (236, 190, 98), (250, 244, 233), (168, 152, 132), (214, 98, 60)
_fc = {}
def F(w, s):
    k = (w, int(s * S))
    if k not in _fc: _fc[k] = ImageFont.truetype(os.path.join(KIT, "fonts", f"SourceSans3-{w}.ttf"), k[1])
    return _fc[k]
cl = lambda x: max(0.0, min(1.0, x))
eo = lambda x: 1 - (1 - cl(x)) ** 3            # ease out cubic
eio = lambda x: 0.5 - 0.5 * math.cos(math.pi * cl(x))
def back(x, s=1.70158):                         # ease out back (overshoot)
    x = cl(x) - 1; return 1 + (s + 1) * x ** 3 + s * x ** 2
def mix(a, b, t): t = cl(t); return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def bg_ink():
    y, x = np.mgrid[0:H * S, 0:W * S].astype(np.float32)
    cx, cy = W * S / 2, H * S * 0.42
    r = np.sqrt((x - cx) ** 2 + (y - cy) ** 2) / (H * S * 0.75)
    g = np.clip(1 - r, 0, 1) ** 1.6
    a = np.array(INK, np.float32)[None, None] * (1 - g[..., None]) + np.array((74, 55, 37), np.float32)[None, None] * g[..., None]
    rng = np.random.default_rng(7); a += rng.normal(0, 2.2, a.shape[:2])[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
BG = bg_ink()

def P(v): return v * S
def text(d, xy, t, f, fill, anchor="la"): d.text((P(xy[0]), P(xy[1])), t, font=f, fill=fill, anchor=anchor)
def tw(d, t, f): return d.textlength(t, font=f) / S
def rrect(d, box, r, **kw): d.rounded_rectangle(tuple(P(v) for v in box), int(P(r)), **kw)

def streaks(im, t, alpha=36):
    """Slow diagonal light streaks for motion in the background."""
    lay = Image.new("L", im.size, 0); ld = ImageDraw.Draw(lay)
    for k in range(5):
        x = ((k * 340 + t * 260) % 1700) - 400
        ld.polygon([(P(x), 0), (P(x + 90), 0), (P(x - 600), P(H)), (P(x - 690), P(H))], fill=alpha - k * 4)
    lay = lay.filter(ImageFilter.GaussianBlur(P(30)))
    im.paste(Image.new("RGB", im.size, (120, 92, 58)), (0, 0), lay)

def finish(im): return im.resize((W, H), Image.LANCZOS)

def encode(name, frame, dur, poster_t):
    n = round(dur * FPS); path = os.path.join(O, name + ".mp4")
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", path], stdin=subprocess.PIPE)
    pi = min(n - 1, round(poster_t * FPS))
    for i in range(n):
        im = frame(i / FPS)
        if i == pi: im.save(os.path.join(O, name + ".png"))
        p.stdin.write(im.tobytes())
    p.stdin.close(); assert p.wait() == 0, name
    print(name, n, "frames", flush=True)

# ---------------------------------------------------------------- s03 scoreboard
SEG = 1.5
ROUNDS = [
    ("MAKING VITAMIN D", "BEHIND GLASS?", [("YES", ""), ("NO", "")]),
    ("MOST VITAMIN D", "FROM SALMON?", [("YES", ""), ("NO", "")]),
    ("TAKE A SUPPLEMENT", "WHEN?", [("A", "EMPTY STOMACH"), ("B", "WITH A MEAL")]),
]
def scoreboard(t):
    k = min(2, int(t / SEG)); u = t - k * SEG
    im = BG.copy(); streaks(im, t); d = ImageDraw.Draw(im)
    # header: QUIZ TIME pill, then ROUND n/3 centred, numeral slams in
    a = eo(u / 0.25)
    fq = F("Bold", 40); qw = tw(d, "QUIZ TIME", fq)
    rrect(d, (W / 2 - qw / 2 - 30, 200 - 30 * (1 - a), W / 2 + qw / 2 + 30, 266 - 30 * (1 - a)), 33, fill=mix(INK, GOLD, a))
    text(d, (W / 2, 233 - 30 * (1 - a)), "QUIZ TIME", fq, mix(INK, INK, a), "mm")
    s = back(u / 0.32)
    fR = F("Bold", 120); fN = F("Bold", 280); fS = F("Bold", 70)
    wR, wN, wS = tw(d, "ROUND", fR), tw(d, str(k + 1), fN), tw(d, "/3", fS)
    gap = 36; x0 = (W - (wR + gap + wN + 8 + wS)) / 2; yb = 560
    text(d, (x0 - 500 * (1 - eo(u / 0.28)), yb), "ROUND", fR, mix(INK, CREAM, u / 0.2), "ls")
    nx = x0 + wR + gap + 500 * (1 - eo(u / 0.3))
    fN2 = F("Bold", int(280 * (0.7 + 0.3 * s)))
    text(d, (nx + wN / 2, yb + 18), str(k + 1), fN2, GOLD2, "ms")
    text(d, (x0 + wR + gap + wN + 8, yb), "/3", fS, mix(INK, MUTED, u / 0.3), "ls")
    # question, two lines sliding up with stagger
    q1, q2, opts = ROUNDS[k]
    for j, (line, f, col) in enumerate([(q1, F("Bold", 84), CREAM), (q2, F("Bold", 104), GOLD2)]):
        aj = eo((u - 0.06 - 0.07 * j) / 0.28); y = 700 + j * 112 + 50 * (1 - aj)
        if aj > 0: text(d, (W / 2, y), line, f, mix(INK, col, aj), "ma")
    # answer pills slide in from the sides
    for j, (lab, sub) in enumerate(opts):
        aj = eo((u - 0.16 - 0.08 * j) / 0.28)
        if aj <= 0: continue
        wide = bool(sub)
        pw, ph = (820, 120) if wide else (400, 150)
        if wide: x0p = (W - pw) / 2 + (-1 if j == 0 else 1) * 900 * (1 - aj); y0 = 990 + j * 140
        else: x0p = (90 if j == 0 else W - 90 - pw) + (-1 if j == 0 else 1) * 600 * (1 - aj); y0 = 1010
        rrect(d, (x0p, y0, x0p + pw, y0 + ph), ph / 2, fill=(255, 250, 240))
        if wide:
            rrect(d, (x0p + 12, y0 + 12, x0p + ph - 12, y0 + ph - 12), (ph - 24) / 2, fill=GOLD)
            text(d, (x0p + ph / 2, y0 + ph / 2), lab, F("Bold", 58), CREAM, "mm")
            text(d, (x0p + ph + 16, y0 + ph / 2), sub, F("Bold", 56), INK, "lm")
        else:
            text(d, (x0p + pw / 2, y0 + ph / 2), lab, F("Bold", 84), INK, "mm")
    # ticking clock: digital countdown + draining bar with tick marks
    ty = 1540
    rem = max(0.0, 5.0 - u * (5.0 / SEG) )  # 5.0 s game clock compressed into the segment
    ab = eo((u - 0.1) / 0.25)
    rrect(d, (120, ty, W - 120, ty + 36), 18, fill=mix(INK, INK2, ab))
    fillw = (W - 240) * (rem / 5.0) * ab
    col = GOLD if rem > 1.5 else mix(GOLD, RED, (1.5 - rem) / 1.5)
    if fillw > 36: rrect(d, (120, ty, 120 + fillw, ty + 36), 18, fill=col)
    for q in range(1, 5):
        x = 120 + (W - 240) * q / 5; d.rectangle((P(x - 2), P(ty + 4), P(x + 2), P(ty + 32)), fill=INK)
    # clock readout with a per-tick pulse
    tenth = int(rem * 10 + 0.999) / 10
    ph = (u * (5.0 / SEG) * 10) % 1
    sc = 1.0 + 0.06 * (1 - ph) if u > 0.1 else 1.0
    text(d, (W / 2, ty - 150), f"0:0{tenth:.1f}".replace("0:0", "0:0" if tenth < 10 else "0:"), F("Bold", int(110 * sc)), mix(INK, CREAM, ab), "mm")
    # stopwatch glyph left of the readout (solid)
    cx, cy, r = W / 2 - 230, ty - 150, 36
    d.ellipse((P(cx - r), P(cy - r), P(cx + r), P(cy + r)), fill=mix(INK, GOLD, ab))
    ang = -math.pi / 2 + 2 * math.pi * (u * (5.0 / SEG) % 1)
    d.line((P(cx), P(cy), P(cx + 26 * math.cos(ang)), P(cy + 26 * math.sin(ang))), fill=INK, width=P(7))
    d.rectangle((P(cx - 10), P(cy - r - 16), P(cx + 10), P(cy - r - 4)), fill=mix(INK, GOLD, ab))
    # round strip: 3 solid chips, current one gold and pulsing, done ones cream
    for j in range(3):
        cx = W / 2 + (j - 1) * 190; cy = 1700
        aj = eo((u - 0.05 * j) / 0.25)
        if j < k: fill, tc = CREAM, INK
        elif j == k: fill, tc = GOLD, CREAM
        else: fill, tc = INK2, MUTED
        rr = 62 * (1 + (0.08 * math.sin(u * 14) if j == k else 0)) * aj
        if rr > 1: d.ellipse((P(cx - rr), P(cy - rr), P(cx + rr), P(cy + rr)), fill=fill)
        if aj > 0.5: text(d, (cx, cy), "✓" if j < k else str(j + 1), F("Bold", 58), tc, "mm")
    text(d, (W / 2, 1800), "YOUR SCORE · KEEP COUNT", F("Semibold", 36), mix(INK, MUTED, eo(u / 0.4)), "ma")
    return finish(im)

# ---------------------------------------------------------------- s14 stat
def person(d, cx, base, h, fill):
    hr = h * 0.15; body_w = h * 0.46; body_top = base - h * 0.62
    d.ellipse((P(cx - hr), P(body_top - hr * 2 - h * 0.04), P(cx + hr), P(body_top - h * 0.04)), fill=fill)
    d.rounded_rectangle((P(cx - body_w / 2), P(body_top), P(cx + body_w / 2), P(base)), int(P(body_w * 0.42)), fill=fill)
def stat(t):
    im = BG.copy(); streaks(im, t, 28); d = ImageDraw.Draw(im)
    a = eo(t / 0.3)
    text(d, (W / 2, 300 - 40 * (1 - a)), "ALMOST", F("Bold", 64), mix(INK, MUTED, a), "ma")
    # hero: "1 in 4" — numbers slam in, "in" fades
    s1 = back((t - 0.1) / 0.35); s4 = back((t - 0.25) / 0.35)
    if s1 > 0: text(d, (W / 2 - 250, 560), "1", F("Bold", int(330 * max(0.01, s1))), GOLD2, "mm")
    text(d, (W / 2, 590), "in", F("Bold", 120), mix(INK, CREAM, (t - 0.25) / 0.25), "mm")
    if s4 > 0: text(d, (W / 2 + 250, 560), "4", F("Bold", int(330 * max(0.01, s4))), CREAM, "mm")
    # four solid figures slide up; the first fills with liquid gold
    base, hgt = 1230, 370
    for j in range(4):
        aj = eo((t - 0.45 - 0.09 * j) / 0.35)
        if aj <= 0: continue
        cx = 195 + j * 230; yo = 160 * (1 - aj)
        col = mix(INK, (92, 74, 56), aj)
        person(d, cx, base + yo, hgt, col)
        if j == 0:
            f = eio((t - 1.0) / 0.8)
            if f > 0:
                m = Image.new("L", im.size, 0); md = ImageDraw.Draw(m); person(md, cx, base + yo, hgt, 255)
                lvl = base + yo - (hgt * 1.08) * f
                wave = Image.new("L", im.size, 0); wd = ImageDraw.Draw(wave)
                pts = [(P(x), P(lvl + 10 * math.sin(x / 26 + t * 9) * (1 - f * 0.7))) for x in range(int(cx - 120), int(cx + 121), 6)]
                wd.polygon(pts + [(P(cx + 120), P(H)), (P(cx - 120), P(H))], fill=255)
                m = Image.fromarray(np.minimum(np.array(m), np.array(wave)))
                im.paste(Image.new("RGB", im.size, GOLD), (0, 0), m); d = ImageDraw.Draw(im)
    # counter chip under the figures: 0% -> 25% ticking (= 1 in 4)
    c = eo((t - 1.0) / 0.8); pct = int(round(25 * c))
    if t > 0.95:
        ac = eo((t - 0.95) / 0.2)
        rrect(d, (W / 2 - 170, 1290, W / 2 + 170, 1390), 50, fill=mix(INK, GOLD, ac))
        text(d, (W / 2, 1340), f"≈ {pct}%", F("Bold", 64), mix(GOLD, INK, ac), "mm")
    # caption slides
    for j, (line, f, col) in enumerate([("LOW OR INADEQUATE", F("Bold", 84), CREAM), ("vitamin D levels in the U.S.", F("Semibold", 54), MUTED)]):
        aj = eo((t - 1.6 - 0.12 * j) / 0.35); x = W / 2 + 200 * (1 - aj)
        if aj > 0: text(d, (x, 1470 + j * 100), line, f, mix(INK, col, aj), "ma")
    if t > 2.1:
        ac = eo((t - 2.1) / 0.3); src = "Source: NIH Office of Dietary Supplements"; fs = F("Semibold", 32); w = tw(d, src, fs)
        rrect(d, ((W - w) / 2 - 24, 1745, (W + w) / 2 + 24, 1805), 30, outline=mix(INK, MUTED, ac), width=P(2))
        text(d, (W / 2, 1775), src, fs, mix(INK, MUTED, ac), "mm")
    return finish(im)

os.makedirs(O, exist_ok=True)
which = sys.argv[3:] or ["s03", "s14"]
if "preview" in which:
    for t in (0.15, 0.4, 1.0, 1.6, 2.1, 3.3):
        scoreboard(t).save(os.path.join(O, f"pv_s03_{t:.2f}.png"))
    for t in (0.3, 0.8, 1.3, 1.9, 2.9):
        stat(t).save(os.path.join(O, f"pv_s14_{t:.2f}.png"))
else:
    if "s03" in which: encode("s03-gfx-scoreboard-v2", scoreboard, 3 * SEG, 1.2)
    if "s14" in which: encode("s14-gfx-stat-v2", stat, 3.0, 2.95)
