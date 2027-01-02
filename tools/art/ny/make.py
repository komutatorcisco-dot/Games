# Рамка «Новый год»: рельеф золотой рамки красится в лёд, сверху иней по краям и снежинки. Плюс плитка падающего снега.
# Запуск: python3 tools/art/ny/make.py  →  img/cards2/{back,front}-ny.webp, img/cards2/snow.webp
import math, random
from PIL import Image, ImageOps, ImageDraw, ImageFilter, ImageChops
random.seed(7)
H = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def gmap(img, stops):
    a = img.split()[3]; g = ImageOps.autocontrast(ImageOps.grayscale(img.convert('RGB')), cutoff=1); lut = []
    for ch in range(3):
        for v in range(256):
            t = v / 255
            for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
                if t0 <= t <= t1: lut.append(round(c0[ch] + (c1[ch] - c0[ch]) * (t - t0) / (t1 - t0 or 1))); break
    o = Image.merge('RGB', [g, g, g]).point(lut).convert('RGBA'); o.putalpha(a); return o
def flake(r, w, kind=0):
    S = 3; n = int(r * 2.3) * S; im = Image.new('L', (n, n)); d = ImageDraw.Draw(im); c = n / 2
    for k in range(6):
        a = math.pi / 3 * k + math.pi / 6; u = (math.cos(a), math.sin(a)); R = r * S; d.line([c, c, c + u[0] * R, c + u[1] * R], fill=255, width=int(w * S))
        for t, l in ([(.45, .3), (.72, .22)] if kind == 0 else [(.35, .34), (.6, .3), (.84, .16)]):
            for s in (-1, 1):
                b = a + s * math.pi / 3; x, y = c + u[0] * R * t, c + u[1] * R * t; d.line([x, y, x + math.cos(b) * R * l, y + math.sin(b) * R * l], fill=255, width=int(w * S))
    if kind: d.regular_polygon((c, c, r * S * .22), 6, rotation=30, outline=255, width=int(w * S))
    return im.resize((n // S, n // S), Image.LANCZOS)
def put(m, f, x, y, k): L = Image.new('L', m.size); L.paste(f.point(lambda v: int(v * k)), (int(x - f.width / 2), int(y - f.height / 2))); return ImageChops.lighter(m, L)
B = Image.open('img/cards2/back-gold.webp').convert('RGBA'); F = Image.open('img/cards2/front-gold.webp').convert('RGBA'); W, Ht = B.size
# фон: ночное небо сверху, свет за игроком, крупные снежинки вместо сот
sm = B.filter(ImageFilter.GaussianBlur(26)); sm.putalpha(B.split()[3])
back = gmap(sm, [(0, H('#0a2a6e')), (.5, H('#1f6fd0')), (.8, H('#63c4f5')), (1, H('#e6fbff'))])
glow = Image.new('L', (W, Ht)); ImageDraw.Draw(glow).ellipse([W * .2, Ht * .06, W * 1.0, Ht * .62], fill=190); glow = glow.filter(ImageFilter.GaussianBlur(60))
back = Image.composite(Image.new('RGBA', (W, Ht), H('#bdf0ff') + (255,)), back, glow.point(lambda v: int(v * .62)))
m = Image.new('L', (W, Ht)); m = put(m, flake(150, 5, 1), W * .8, Ht * .2, .5); m = put(m, flake(84, 4, 0), W * .16, Ht * .44, .5); m = put(m, flake(56, 3, 1), W * .45, Ht * .09, .45)
for _ in range(26): m = put(m, flake(random.randint(7, 18), 1.6, random.randint(0, 1)), random.randint(20, W - 20), random.randint(20, int(Ht * .62)), random.uniform(.35, .8))
sh = Image.new('RGBA', (W, Ht), (6, 30, 90, 255)); back = Image.composite(sh, back, ImageChops.offset(m.filter(ImageFilter.GaussianBlur(3)), 3, 5).point(lambda v: int(v * .55))); back = Image.composite(Image.new('RGBA', (W, Ht), (245, 253, 255, 255)), back, m)
back.putalpha(B.split()[3]); back.save('img/cards2/back-ny.webp', quality=90, method=6)
# рамка: белый лёд, плашка тёмно-синяя, по верхнему краю плашки шапка снега
front = gmap(F, [(0, H('#06184a')), (.45, H('#0d2f7c')), (.72, H('#1b52b4')), (.88, H('#9fe2ff')), (1, H('#ffffff'))]); a = F.split()[3]
y0 = next(y for y in range(Ht // 2, Ht) if a.getpixel((W // 2, y)) > 200); snow = Image.new('L', (W, Ht)); d = ImageDraw.Draw(snow); x = 14
while x < W - 10:
    r = random.randint(9, 19); d.ellipse([x - r, y0 + 2 - r * .8, x + r, y0 + 2 + r * .75], fill=255); x += random.randint(9, 17)
snow = snow.filter(ImageFilter.GaussianBlur(1.1)); inner = Image.new('L', (W, Ht)); ImageDraw.Draw(inner).rectangle([12, y0 - 18, W - 13, y0 + 18], fill=255); snow = ImageChops.multiply(ImageChops.multiply(snow, inner), B.split()[3])
fz = Image.new('L', (W, Ht))
for _ in range(9): fz = put(fz, flake(random.randint(12, 40), 2, random.randint(0, 1)), random.choice([random.randint(0, 80), random.randint(W - 80, W)]), random.randint(int(Ht * .76), int(Ht * .97)), .3)
fz = ImageChops.multiply(fz, a); front = Image.composite(Image.new('RGBA', (W, Ht), (190, 232, 255, 255)), front, fz); front.putalpha(a)
sd = Image.new('RGBA', (W, Ht), (4, 20, 70, 0)); sd.putalpha(ImageChops.offset(snow.filter(ImageFilter.GaussianBlur(4)), 0, 7).point(lambda v: int(v * .5))); front = Image.alpha_composite(front, sd)
g = Image.linear_gradient('L').resize((W, 40)); top = Image.new('RGBA', (W, Ht), (255, 255, 255, 255)); shade = Image.new('L', (W, Ht)); shade.paste(g, (0, y0 - 16)); top = Image.composite(Image.new('RGBA', (W, Ht), (168, 216, 246, 255)), top, shade); top.putalpha(snow)
front = Image.alpha_composite(front, top); front.save('img/cards2/front-ny.webp', quality=92, method=6)
# падающий снег: бесшовная плитка
s = Image.new('L', (240, 240))
for _ in range(20):
    k = random.choice([2, 2, 3, 3, 4, 7]); x, y = random.randint(10, 230), random.randint(10, 230); f = flake(k * 1.6, 1.3, 0) if k > 5 else Image.new('L', (k * 4, k * 4))
    if k <= 5: ImageDraw.Draw(f).ellipse([k, k, k * 3, k * 3], fill=255); f = f.filter(ImageFilter.GaussianBlur(.8))
    s = put(s, f, x, y, random.uniform(.6, 1))
o = Image.new('RGBA', s.size, (255, 255, 255, 0)); o.putalpha(s); o.save('img/cards2/snow.webp', quality=85, method=6); print('ok', y0)
