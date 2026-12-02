"""Vitamin D v2 animated cards (1080x1920, 30 fps, H.264) drawn frame by frame from the
Zynava brand kit (Source Sans 3; ink/gold/grey/cream) and encoded with FFmpeg. No AI.
Usage: python make_vitd_v2_cards.py BRAND_KIT_DIR OUT_DIR   (needs Pillow, numpy, ffmpeg on PATH)
Writes <id>.mp4 plus <id>.png (poster frame) for s03-gfx-scoreboard, s04-gfx-uvb, s14-gfx-stat,
s19-gfx-endcard-v2. The top third (y < 640) of s03 stays clear for the editor's cut text."""
import math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

KIT, O = sys.argv[1], sys.argv[2]
W, H, FPS = 1080, 1920, 30
INK, GOLD, GREY, CREAM, SOFT, UVB, LIGHT = (52, 38, 26), (201, 146, 52), (150, 146, 140), (250, 244, 233), (95, 80, 66), (232, 120, 40), (250, 236, 200)
F = lambda w, s: ImageFont.truetype(os.path.join(KIT, "fonts", f"SourceSans3-{w}.ttf"), s)
LOGO = Image.open(os.path.join(KIT, "zynava-logo.png")).convert("RGBA")
clamp = lambda x: max(0.0, min(1.0, x))
ease = lambda x: 1 - (1 - clamp(x)) ** 3
def pop(x):  # 0->1 with a small overshoot
    x = clamp(x); return 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2 if x < 1 else 1.0
def mix(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * clamp(t)) for i in range(3))

def gradient(top, bottom):
    y = np.linspace(0, 1, H)[:, None, None]
    a = np.array(top, float) * (1 - y) + np.array(bottom, float) * y
    return Image.fromarray(np.broadcast_to(a, (H, W, 3)).astype(np.uint8))
BG_CREAM, BG_INK = gradient(CREAM, (238, 220, 190)), gradient((70, 52, 36), (34, 25, 17))

def ctext(d, y, t, f, fill=INK, x=W / 2):
    d.text((x, y), t, font=f, fill=fill, anchor="ma")
def chip(d, t, y=1780, fill=SOFT, a=1.0, bg=CREAM):
    f = F("Semibold", 32); w = d.textlength(t, font=f); x = (W - w) / 2 - 20
    col = mix(bg, fill, a); d.rounded_rectangle((x, y, x + w + 40, y + 56), 28, outline=col, width=2); d.text((x + 20, y + 10), t, font=f, fill=col)

def encode(name, frames, dur, poster_t):
    n = round(dur * FPS); path = os.path.join(O, name + ".mp4")
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", path], stdin=subprocess.PIPE)
    pi = min(n - 1, round(poster_t * FPS))
    for i in range(n):
        im = frames(i / FPS)
        if i == pi: im.save(os.path.join(O, name + ".png"))
        p.stdin.write(im.tobytes())
    p.stdin.close(); assert p.wait() == 0, name
    print(name, n, "frames")

# ---- s03 scoreboard: 3 x 1 s segments (round 1, 2, 3); a 3-2-1 countdown ring each round.
def scoreboard(t):
    k = min(2, int(t)); u = t - k
    im = BG_CREAM.copy(); d = ImageDraw.Draw(im)
    for j in range(3):  # round pips
        cx, cy, r = 360 + j * 180, 760, 46
        if j < k: d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=INK); ctext(d, cy - 30, str(j + 1), F("Bold", 54), CREAM, cx)
        elif j == k:
            s = pop(u / 0.18); rr = r * s; d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=GOLD); ctext(d, cy - 30, str(j + 1), F("Bold", 54), CREAM, cx)
        else: d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=GREY, width=5); ctext(d, cy - 30, str(j + 1), F("Bold", 54), GREY, cx)
    ctext(d, 840, "ROUND", F("Semibold", 40), SOFT)
    cx, cy, r = 540, 1240, 270
    d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(228, 214, 194), width=40)
    sweep = 360 * ease(u / 0.9)
    if sweep > 1: d.arc((cx - r, cy - r, cx + r, cy + r), -90, -90 + sweep, fill=GOLD, width=40)
    for q in range(3):  # tick marks at thirds flash when passed
        a = math.radians(-90 + q * 120); hit = sweep >= q * 120 + 1
        x1, y1, x2, y2 = cx + (r - 52) * math.cos(a), cy + (r - 52) * math.sin(a), cx + (r + 26) * math.cos(a), cy + (r + 26) * math.sin(a)
        d.line((x1, y1, x2, y2), fill=INK if hit else GREY, width=10)
    num = 3 - min(2, int(u / 0.333)); ph = (u % 0.333) / 0.333
    f = F("Bold", int(250 * (1.12 - 0.12 * ease(ph / 0.4))))
    d.text((cx, cy), str(num), font=f, fill=INK, anchor="mm")
    sf = F("Semibold", 44); label = "YOUR SCORE:  _ / 3"; w = d.textlength(label, font=sf)
    d.rounded_rectangle(((W - w) / 2 - 34, 1620, (W + w) / 2 + 34, 1700), 40, fill=(255, 255, 255), outline=(214, 200, 180), width=3)
    ctext(d, 1636, label, sf, INK)
    return im

# ---- s04 UVB vs glass (dark card): rays travel, UVB stops at glass, visible light passes, D ring stays empty.
def uvb(t):
    im = BG_INK.copy(); d = ImageDraw.Draw(im)
    sx, sy, gx = 200, 860, 600
    for q in range(12):
        a = math.radians(q * 30 + t * 20); d.line((sx + 105 * math.cos(a), sy + 105 * math.sin(a), sx + 140 * math.cos(a), sy + 140 * math.sin(a)), fill=GOLD, width=9)
    d.ellipse((sx - 82, sy - 82, sx + 82, sy + 82), fill=GOLD)
    d.rectangle((gx, 700, gx + 30, 1700), fill=(120, 160, 175)); d.line((gx + 8, 730, gx + 8, 1670), fill=(220, 240, 245), width=4)
    ctext(d, 1716, "window glass", F("Semibold", 34), (200, 190, 175), gx + 15)
    rays = [(1010, "UVB"), (1180, "light"), (1300, "UVB"), (1440, "light"), (1560, "UVB")]
    travel = ease(t / 0.8)
    for y1, kind in rays:
        x0, y0 = sx + 90, sy + 40
        if kind == "UVB":
            fx = x0 + (gx - 4 - x0) * travel; fy = y0 + (y1 - y0) * travel
            d.line((x0, y0, fx, fy), fill=UVB, width=12)
            if t > 0.8:
                fl = clamp((t - 0.8) / 0.25); s = 30 + 40 * fl
                if fl < 1: d.ellipse((gx - s, fy - s, gx + s, fy + s), outline=mix(UVB, (70, 52, 36), fl), width=6)
                d.line((gx - 34, fy - 24, gx - 10, fy + 24), fill=CREAM, width=8); d.line((gx - 34, fy + 24, gx - 10, fy - 24), fill=CREAM, width=8)
        else:
            fx = x0 + (gx - x0) * travel; fy = y0 + (y1 - y0) * travel
            d.line((x0, y0, fx, fy), fill=LIGHT, width=8)
            if t > 1.2:
                pass_t = ease((t - 1.2) / 0.8); ex = gx + 30 + (900 - gx - 30) * pass_t
                d.line((gx + 30, y1, ex, y1 + 40 * pass_t), fill=LIGHT, width=8)
    if t > 0.85:
        a = clamp((t - 0.85) / 0.3); d.text((380, 940), "UVB", font=F("Bold", 70), fill=mix((70, 52, 36), UVB, a))
    if t > 1.3:
        a = clamp((t - 1.3) / 0.3); d.text((660, 1080), "visible light", font=F("Semibold", 40), fill=mix((60, 45, 31), LIGHT, a))
    px, py = 880, 800  # vitamin D ring on the room side: stays empty
    if t > 1.9:
        a = clamp((t - 1.9) / 0.3); col = mix((50, 37, 25), CREAM, a); r = 96
        for q in range(16):
            a0 = q * 22.5; d.arc((px - r, py - r, px + r, py + r), a0, a0 + 12, fill=col, width=10)
        ctext(d, py - 34, "D", F("Bold", 70), mix((50, 37, 25), GREY, a), px); ctext(d, py + 112, "no vitamin D made", F("Semibold", 34), col, px)
    lines = ["UVB CAN'T PASS", "THROUGH GLASS"]; full = " ".join(lines); n = int(len(full) * clamp((t - 2.0) / 0.6)) if t > 2.0 else 0
    shown = full[:n].split(" ")
    l1 = " ".join(shown[:3]) if n else ""; l2 = " ".join(shown[3:]) if len(shown) > 3 else ""
    if l1: d.text((90, 330), l1, font=F("Bold", 92), fill=CREAM)
    if l2: d.text((90, 440), l2, font=F("Bold", 92), fill=GOLD)
    chip(d, "Source: NIH Office of Dietary Supplements", 1800, (200, 190, 175), 1.0, (40, 30, 20))
    return im

# ---- s14 one in four: figures pop in, the first fills gold, "1 in 4" lands, line slides up, source fades in.
def figure(d, cx, top, s, outline, fill=None, fillfrac=0.0):
    hr, bw, bh = 52 * s, 82 * s, 280 * s
    head = (cx - hr, top, cx + hr, top + 2 * hr); body = (cx - bw, top + 2 * hr + 24 * s, cx + bw, top + 2 * hr + 24 * s + bh)
    d.ellipse(head, outline=outline, width=8); d.rounded_rectangle(body, 70 * s, outline=outline, width=8)
    if fill and fillfrac > 0:
        y0 = body[3] - (body[3] - head[1]) * fillfrac
        m = Image.new("L", (W, H), 0); md = ImageDraw.Draw(m); md.ellipse(head, fill=255); md.rounded_rectangle(body, 70 * s, fill=255)
        md.rectangle((0, 0, W, y0), fill=0)
        d._image.paste(Image.new("RGB", (W, H), fill), (0, 0), m)
def stat(t):
    im = BG_CREAM.copy(); d = ImageDraw.Draw(im)
    for k in range(4):
        appear = clamp((t - 0.15 * k) / 0.35)
        if appear <= 0: continue
        s = pop(appear); cx = 180 + k * 240
        figure(d, cx, 1000 + (1 - s) * 60, s, GOLD if k == 0 and t > 1.2 else GREY, GOLD if k == 0 else None, ease((t - 1.2) / 0.5) if k == 0 else 0)
    if t > 0.9:
        s = pop((t - 0.9) / 0.3); f = F("Bold", int(210 * s)); d.text((W / 2, 760), "1 in 4", font=f, fill=INK, anchor="mm")
    ctext(d, 300, "ALMOST", F("Semibold", 64), mix(CREAM, SOFT, clamp((t - 0.9) / 0.3)))
    if t > 1.8:
        a = ease((t - 1.8) / 0.4); y = 1560 + 40 * (1 - a)
        ctext(d, y, "LOW OR INADEQUATE", F("Bold", 72), mix(CREAM, INK, a)); ctext(d, y + 86, "vitamin D levels in the U.S.", F("Semibold", 44), mix(CREAM, SOFT, a))
    chip(d, "Source: NIH Office of Dietary Supplements", 1790, SOFT, clamp((t - 2.1) / 0.4))
    return im

# ---- s19 end card v2: score chips pop in, logo settles, site and line fade up, disclaimer readable.
def endcard(t):
    im = BG_CREAM.copy(); d = ImageDraw.Draw(im)
    ctext(d, 380, "YOUR SCORE?", F("Bold", 96), mix(CREAM, INK, clamp(t / 0.25)))
    for k, lab in enumerate(["0/3", "1/3", "2/3", "3/3"]):
        a = clamp((t - 0.15 - 0.15 * k) / 0.25)
        if a <= 0: continue
        s = pop(a); cx = 210 + k * 220; w, h = 180 * s, 100 * s
        d.rounded_rectangle((cx - w / 2, 560 - h / 2, cx + w / 2, 560 + h / 2), 50 * s, fill=GOLD if k == 3 else (255, 255, 255), outline=(214, 200, 180), width=3)
        d.text((cx, 560), lab, font=F("Bold", int(56 * s)), fill=CREAM if k == 3 else INK, anchor="mm")
    if t > 0.8:
        a = ease((t - 0.8) / 0.6); lw = int(760 * (0.92 + 0.08 * a)); lh = int(LOGO.height * lw / LOGO.width)
        logo = LOGO.resize((lw, lh), Image.LANCZOS); al = logo.getchannel("A").point(lambda v: int(v * a)); logo.putalpha(al)
        im.paste(logo, ((W - lw) // 2, 960 - lh // 2), logo); d = ImageDraw.Draw(im)
    if t > 1.4:
        a = ease((t - 1.4) / 0.4)
        ctext(d, 1180 + 20 * (1 - a), "zynava.com", F("Bold", 76), mix(CREAM, INK, a))
        ctext(d, 1290 + 20 * (1 - a), "We never sell supplements.", F("Semibold", 50), mix(CREAM, SOFT, a))
    if t > 1.2:
        ctext(d, 1760, "Educational only • not medical advice", F("Semibold", 40), mix(CREAM, SOFT, clamp((t - 1.2) / 0.3)))
    return im

os.makedirs(O, exist_ok=True)
encode("s03-gfx-scoreboard", scoreboard, 3.0, 0.75)
encode("s04-gfx-uvb", uvb, 2.9, 2.85)
encode("s14-gfx-stat", stat, 2.9, 2.85)
encode("s19-gfx-endcard-v2", endcard, 3.0, 2.9)
