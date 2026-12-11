"""Illustrations du site Coach Children (couleurs du logo). Usage : python3 tools/illustrations.py"""
import math, random
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "img"; OUT.mkdir(exist_ok=True)
NAVY, GREEN, YEL, WHITE = (43, 47, 122), (69, 154, 85), (221, 226, 90), (255, 255, 255)
ORANGE, BROWN, SKIN = (232, 122, 40), (140, 80, 45), (240, 200, 160)
S = 2
random.seed(7)

def canvas(w, h, col):
    im = Image.new("RGB", (w * S, h * S), col); return im, ImageDraw.Draw(im, "RGBA")
def P(*v): return [x * S for x in v]
def save(im, w, h, name): im.resize((w, h), Image.LANCZOS).save(OUT / name, quality=84, optimize=True)

def rays(d, cx, cy, col, n=22, r=3000):
    for i in range(n):
        a1, a2 = 2 * math.pi * i / n, 2 * math.pi * (i + .5) / n
        d.polygon(P(cx, cy, cx + math.cos(a1) * r, cy + math.sin(a1) * r, cx + math.cos(a2) * r, cy + math.sin(a2) * r), fill=col)

def football(d, cx, cy, r):
    d.ellipse(P(cx - r, cy - r, cx + r, cy + r), fill=WHITE, outline=(25, 25, 25), width=max(2, int(r * .06)) * S)
    pent = [(cx + math.cos(math.radians(a - 90)) * r * .35, cy + math.sin(math.radians(a - 90)) * r * .35) for a in range(0, 360, 72)]
    d.polygon([(x * S, y * S) for x, y in pent], fill=(25, 25, 25))
    for a in range(0, 360, 72):
        ox, oy = cx + math.cos(math.radians(a - 90)) * r * .35, cy + math.sin(math.radians(a - 90)) * r * .35
        ex, ey = cx + math.cos(math.radians(a - 90)) * r * .85, cy + math.sin(math.radians(a - 90)) * r * .85
        d.line(P(ox, oy, ex, ey), fill=(25, 25, 25), width=max(2, int(r * .06)) * S)
        d.ellipse(P(ex - r * .14, ey - r * .14, ex + r * .14, ey + r * .14), fill=(25, 25, 25))

def basket(d, cx, cy, r):
    d.ellipse(P(cx - r, cy - r, cx + r, cy + r), fill=ORANGE, outline=(40, 20, 10), width=int(r * .05) * S)
    w = int(r * .05) * S
    d.line(P(cx - r, cy, cx + r, cy), fill=(40, 20, 10), width=w); d.line(P(cx, cy - r, cx, cy + r), fill=(40, 20, 10), width=w)
    d.arc(P(cx - r * 1.6, cy - r, cx - r * .25, cy + r), -60, 60, fill=(40, 20, 10), width=w)
    d.arc(P(cx + r * .25, cy - r, cx + r * 1.6, cy + r), 120, 240, fill=(40, 20, 10), width=w)

def tennis(d, cx, cy, r):
    d.ellipse(P(cx - r, cy - r, cx + r, cy + r), fill=(205, 230, 60))
    d.arc(P(cx - r * 1.7, cy - r * .9, cx - r * .1, cy + r * .9), -50, 50, fill=WHITE, width=int(r * .09) * S)
    d.arc(P(cx + r * .1, cy - r * .9, cx + r * 1.7, cy + r * .9), 130, 230, fill=WHITE, width=int(r * .09) * S)

def volley(d, cx, cy, r):
    d.ellipse(P(cx - r, cy - r, cx + r, cy + r), fill=WHITE, outline=(60, 60, 90), width=int(r * .05) * S)
    for a in (0, 120, 240):
        d.arc(P(cx - r * .9 + math.cos(math.radians(a)) * r * .6, cy - r * .9 + math.sin(math.radians(a)) * r * .6,
                cx + r * .9 + math.cos(math.radians(a)) * r * .6, cy + r * .9 + math.sin(math.radians(a)) * r * .6),
              a + 120, a + 240, fill=(60, 60, 90), width=int(r * .05) * S)
    d.ellipse(P(cx - r * .45, cy - r * .9, cx + r * .2, cy - r * .3), fill=(70, 110, 220, 140))

def oval(d, cx, cy, r, ang=-25):
    lay = Image.new("RGBA", (int(r * 3.2) * S, int(r * 3.2) * S), (0, 0, 0, 0)); ld = ImageDraw.Draw(lay)
    c = r * 1.6
    ld.ellipse(P(c - r * 1.4, c - r * .85, c + r * 1.4, c + r * .85), fill=BROWN)
    ld.line(P(c - r * .6, c, c + r * .6, c), fill=WHITE, width=int(r * .07) * S)
    for k in range(-2, 3): ld.line(P(c + k * r * .22, c - r * .17, c + k * r * .22, c + r * .17), fill=WHITE, width=int(r * .06) * S)
    lay = lay.rotate(ang, resample=Image.BICUBIC)
    d._image.paste(lay, (int((cx - c) * S), int((cy - c) * S)), lay)

def baseball(d, cx, cy, r):
    d.ellipse(P(cx - r, cy - r, cx + r, cy + r), fill=WHITE, outline=(200, 200, 200), width=int(r * .04) * S)
    for side in (-1, 1):
        d.arc(P(cx + side * r * .55 - r * .9, cy - r * .9, cx + side * r * .55 + r * .9, cy + r * .9),
              (100 if side > 0 else -80), (260 if side > 0 else 80), fill=(210, 40, 50), width=int(r * .06) * S)

def kid(d, x, base, h, shirt, arm_up=False, leg=0):
    """Silhouette d'enfant simple, style plat."""
    hr = h * .13
    d.ellipse(P(x - hr, base - h, x + hr, base - h + 2 * hr), fill=SKIN)
    d.rounded_rectangle(P(x - h * .16, base - h + 2.1 * hr, x + h * .16, base - h * .38), radius=int(h * .06) * S, fill=shirt)
    lw = int(h * .07) * S
    d.line(P(x - h * .08, base - h * .38, x - h * .12 - leg, base), fill=NAVY, width=lw)
    d.line(P(x + h * .08, base - h * .38, x + h * .12 + leg, base), fill=NAVY, width=lw)
    ay = base - h * .62
    d.line(P(x - h * .15, ay - h * .08, x - h * .32, ay - (h * .3 if arm_up else -h * .05)), fill=SKIN, width=lw)
    d.line(P(x + h * .15, ay - h * .08, x + h * .32, ay - (h * .3 if arm_up else -h * .05)), fill=SKIN, width=lw)

def grass(d, w, h, y, col=GREEN):
    d.rectangle(P(0, y, w, h), fill=col)
    for i in range(0, w, 120): d.rectangle(P(i, y, i + 60, h), fill=(255, 255, 255, 22))

# --- Galerie (800x600) ---
W, H = 800, 600
scenes = [
    ("galerie-football.jpg", GREEN, lambda d: (grass(d, W, H, 0), d.rectangle(P(560, 170, 780, 400), outline=WHITE, width=8 * S),
        [d.line(P(560 + i * 22, 170, 560 + i * 22, 400), fill=(255, 255, 255, 110), width=2 * S) for i in range(11)],
        kid(d, 250, 470, 260, NAVY, leg=25), football(d, 380, 440, 38),
        [d.line(P(300 - i * 30, 430 + i * 6, 340, 440), fill=(255, 255, 255, 160), width=4 * S) for i in range(3)])),
    ("galerie-basket.jpg", NAVY, lambda d: (rays(d, 560, 200, (55, 60, 140)), d.rectangle(P(560, 120, 700, 210), outline=WHITE, width=6 * S),
        d.ellipse(P(570, 200, 690, 230), outline=ORANGE, width=8 * S), [d.line(P(580 + i * 25, 222, 595 + i * 20, 300), fill=WHITE, width=3 * S) for i in range(5)],
        d.rectangle(P(0, 500, W, H), fill=(200, 140, 70)), kid(d, 300, 520, 280, GREEN, arm_up=True), basket(d, 470, 230, 45))),
    ("galerie-tennis.jpg", (60, 130, 200), lambda d: (d.rectangle(P(0, 380, W, H), fill=GREEN), d.line(P(0, 380, W, 380), fill=WHITE, width=6 * S),
        d.rectangle(P(380, 300, 392, 520), fill=WHITE), [d.line(P(392, 300 + i * 20, 780, 300 + i * 20), fill=(255, 255, 255, 150), width=2 * S) for i in range(12)],
        kid(d, 230, 540, 260, YEL), d.ellipse(P(290, 270, 370, 350), outline=NAVY, width=8 * S), d.line(P(310, 340, 280, 400), fill=NAVY, width=10 * S),
        tennis(d, 470, 200, 30))),
    ("galerie-volley.jpg", YEL, lambda d: (rays(d, 400, 150, (235, 238, 130)), d.rectangle(P(0, 470, W, H), fill=(240, 215, 150)),
        d.rectangle(P(395, 260, 405, 520), fill=NAVY), [d.line(P(150, 280 + i * 18, 650, 280 + i * 18), fill=(43, 47, 122, 170), width=2 * S) for i in range(6)],
        d.line(P(150, 280, 650, 280), fill=WHITE, width=6 * S), kid(d, 240, 500, 250, NAVY, arm_up=True), kid(d, 560, 500, 250, GREEN, arm_up=True), volley(d, 400, 150, 45))),
    ("galerie-ovale.jpg", (230, 90, 60), lambda d: (rays(d, 420, 300, (240, 110, 80)), grass(d, W, H, 470),
        kid(d, 270, 500, 260, NAVY, leg=30), kid(d, 560, 500, 250, YEL, leg=-10), oval(d, 420, 260, 55),
        [d.line(P(330 + i * 10, 300 - i * 25, 370, 280 - i * 20), fill=(255, 255, 255, 170), width=4 * S) for i in range(3)])),
    ("galerie-club.jpg", NAVY, lambda d: (rays(d, 400, 330, (55, 60, 140)), grass(d, W, H, 480),
        [kid(d, 160 + i * 120, 510, 230 + (i % 2) * 20, [GREEN, YEL, ORANGE, (200, 60, 70), WHITE][i], arm_up=True) for i in range(5)],
        [d.rectangle(P(x, y, x + 12, y + 22), fill=random.choice([YEL, WHITE, GREEN, ORANGE])) for x, y in [(random.randint(0, W), random.randint(0, 260)) for _ in range(90)]])),
]
for name, bg, draw in scenes:
    im, d = canvas(W, H, bg); draw(d); save(im, W, H, name)

# --- Bandeau d'accueil (1600x520) : les 6 ballons qui rebondissent ---
W, H = 1600, 520
im, d = canvas(W, H, (236, 245, 238))
grass(d, W, H, 420)
balls = [(football, 200, 300, 60), (basket, 450, 220, 62), (tennis, 690, 330, 36), (volley, 930, 200, 58), (oval, 1180, 290, 48), (baseball, 1400, 340, 40)]
for i, (fn, x, y, r) in enumerate(balls):
    for k in range(8):  # trajectoire en pointillés
        t = k / 8; px = x - 160 + t * 160; py = y - math.sin(t * math.pi) * 120 + (1 - t) * 60
        d.ellipse(P(px - 4, py - 4, px + 4, py + 4), fill=(43, 47, 122, 70))
    d.ellipse(P(x - r, 425, x + r, 445), fill=(0, 0, 0, 40))
    fn(d, x, y, r)
save(im, W, H, "bandeau-sports.jpg")
print("ok")
