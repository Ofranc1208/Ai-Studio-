"""s18: real Zynava vitamin D page in a phone frame, slow scroll to prices. 1080x1920, 30 fps."""
import math, os, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

KIT = "/workspace/vitd-v2/kit"
SRC = "/workspace/vitd-v2/zynava/vitd.png"
OUT = "/workspace/vitd-v2/gfx"
W, H, FPS, DUR = 1080, 1920, 30, 2.5
INK, GOLD, GREY, CREAM, SOFT = (52, 38, 26), (201, 146, 52), (150, 146, 140), (250, 244, 233), (95, 80, 66)
F = lambda w, s: ImageFont.truetype(os.path.join(KIT, "fonts", f"SourceSans3-{w}.ttf"), s)

SCREEN_W, SCREEN_H = 780, 1160
BEZEL_X, BEZEL_TOP, BEZEL_BOT = 18, 18, 22
PHONE_W = SCREEN_W + 2 * BEZEL_X
PHONE_H = SCREEN_H + BEZEL_TOP + BEZEL_BOT
PHONE_X = (W - PHONE_W) // 2
PHONE_Y = 150
SCREEN_X, SCREEN_Y = PHONE_X + BEZEL_X, PHONE_Y + BEZEL_TOP
OUTER_R, INNER_R = 64, 48

page = Image.open(SRC).convert("RGB")
assert page.size == (390, 844), page.size
page = page.resize((SCREEN_W, int(round(844 * SCREEN_W / 390))), Image.Resampling.LANCZOS)
PAGE_H = page.size[1]  # 1688 at scale 2
MAX_SCROLL = PAGE_H - SCREEN_H  # 528
# "Current Vitamin D3 prices" is at source y≈604 → scaled y=1208; at max scroll it's 1208-528=680 from the screen top (mid-frame).

def ease(x):
    x = max(0.0, min(1.0, x))
    return 0.5 * (1 - math.cos(math.pi * x))  # sine ease in-out

def gradient():
    y = np.linspace(0, 1, H)[:, None, None]
    a = np.array(CREAM, float) * (1 - y) + np.array((238, 220, 190), float) * y
    return Image.fromarray(np.broadcast_to(a, (H, W, 3)).astype(np.uint8))

BG = gradient()

# prebuild shadow and phone body
shadow = Image.new("L", (W, H), 0)
sd = ImageDraw.Draw(shadow)
sd.rounded_rectangle((PHONE_X + 10, PHONE_Y + 18, PHONE_X + PHONE_W + 10, PHONE_Y + PHONE_H + 18), OUTER_R, fill=90)
shadow = shadow.filter(ImageFilter.GaussianBlur(28))

phone_body = Image.new("RGBA", (W, H), (0, 0, 0, 0))
pd = ImageDraw.Draw(phone_body)
pd.rounded_rectangle((PHONE_X, PHONE_Y, PHONE_X + PHONE_W, PHONE_Y + PHONE_H), OUTER_R, fill=INK + (255,))
# subtle inner hairline
pd.rounded_rectangle((SCREEN_X - 2, SCREEN_Y - 2, SCREEN_X + SCREEN_W + 2, SCREEN_Y + SCREEN_H + 2), INNER_R + 2, fill=(30, 22, 16, 255))

# screen hole mask (white = page visible)
screen_mask = Image.new("L", (W, H), 0)
ImageDraw.Draw(screen_mask).rounded_rectangle((SCREEN_X, SCREEN_Y, SCREEN_X + SCREEN_W, SCREEN_Y + SCREEN_H), INNER_R, fill=255)

# tiny home indicator drawn on top of the page, inside the bezel bottom — skip to keep prices clear

HOLD_START, SCROLL_END = 0.30, 1.80
CAPTION_IN = 1.70
CAPTION = "Find the best price at Zynava"
cf = F("Bold", 54)
# measure caption
_tmp = ImageDraw.Draw(Image.new("RGB", (1, 1)))
cw = _tmp.textlength(CAPTION, font=cf)

def frame(t):
    im = BG.copy()
    im.paste((40, 30, 22), mask=shadow)
    im.paste(phone_body, (0, 0), phone_body)

    if t <= HOLD_START:
        scroll = 0
    elif t >= SCROLL_END:
        scroll = MAX_SCROLL
    else:
        scroll = MAX_SCROLL * ease((t - HOLD_START) / (SCROLL_END - HOLD_START))
    sy = int(round(scroll))
    crop = page.crop((0, sy, SCREEN_W, sy + SCREEN_H))
    canvas = Image.new("RGB", (W, H), INK)
    canvas.paste(crop, (SCREEN_X, SCREEN_Y))
    im.paste(canvas, (0, 0), screen_mask)

    # caption
    a = max(0.0, min(1.0, (t - CAPTION_IN) / 0.35))
    if a > 0:
        d = ImageDraw.Draw(im)
        col = tuple(int(CREAM[i] + (INK[i] - CREAM[i]) * a) for i in range(3))
        # gold rule
        rule = tuple(int(CREAM[i] + (GOLD[i] - CREAM[i]) * a) for i in range(3))
        rw = 160
        cy = PHONE_Y + PHONE_H + 80
        d.rectangle(((W - rw) // 2, cy, (W + rw) // 2, cy + 4), fill=rule)
        d.text((W / 2, cy + 28), CAPTION, font=cf, fill=col, anchor="ma")
    return im

# preview stills + encode
os.makedirs(OUT, exist_ok=True)
for t, name in [(0.0, "s18_t0"), (1.05, "s18_tmid"), (2.4, "s18_tend")]:
    frame(t).save(os.path.join(OUT, name + ".png"))

n = round(DUR * FPS)
path = os.path.join(OUT, "s18-screen-zynava.mp4")
poster_i = n - 1  # last frame: prices + caption fully in
p = subprocess.Popen(
    ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
     "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
     "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p",
     "-movflags", "+faststart", path],
    stdin=subprocess.PIPE,
)
for i in range(n):
    im = frame(i / FPS)
    if i == poster_i:
        im.save(os.path.join(OUT, "s18-screen-zynava.png"))
    p.stdin.write(im.tobytes())
p.stdin.close()
assert p.wait() == 0
print("wrote", path, n, "frames, scroll", MAX_SCROLL, "poster last")
