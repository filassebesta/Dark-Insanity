"""Interim 2x realm map: the painted kingdom plus five new kraje composed from
pieces of the original painting, fading into parchment like the original does.

Usage: python3 tools/map/compose_realm.py <repo> <out.jpg> [preview.png]
Coordinates are map units (1800 x 1200, the image is rendered at 2x). The old
painting keeps its own coordinates shifted down by DY = 352 units.
Replace the result with a real painting when one exists (docs/gemini-prompts.md, section 17).
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

REPO, OUT = sys.argv[1], sys.argv[2]
PREVIEW = sys.argv[3] if len(sys.argv) > 3 else None
S = 2
W, H = 1800 * S, 1200 * S
DY = 352
SRC = Image.open(f'{REPO}/assets/map/kingdom_map.jpg').convert('RGB')  # 2528 x 1696, 2x of 1264 x 848
rng = np.random.default_rng(11)


def mirror_tile(tex, w, h):
    tw, th = tex.size
    quad = Image.new('RGB', (tw * 2, th * 2))
    quad.paste(tex, (0, 0))
    quad.paste(tex.transpose(Image.FLIP_LEFT_RIGHT), (tw, 0))
    quad.paste(tex.transpose(Image.FLIP_TOP_BOTTOM), (0, th))
    quad.paste(tex.transpose(Image.ROTATE_180), (tw, th))
    out = Image.new('RGB', (w, h))
    for y in range(0, h, th * 2):
        for x in range(0, w, tw * 2):
            out.paste(quad, (x, y))
    return out


def noise(scale, seed, w=W, h=H):
    r = np.random.default_rng(seed)
    small = r.random((max(2, h // scale), max(2, w // scale))).astype(np.float32)
    return np.asarray(Image.fromarray((small * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), dtype=np.float32) / 255


def poly_mask(points, blur, ragged=10, seed=1):
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).polygon([(x * S, y * S) for x, y in points], fill=255)
    arr = np.asarray(m.filter(ImageFilter.GaussianBlur(ragged * S)), dtype=np.float32) / 255
    nz = noise(70, seed)
    arr = np.clip((arr - 0.5 + (nz - 0.5) * 0.55) * 2.6 + 0.5, 0, 1)
    return Image.fromarray((arr * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur * S))


def paperness(canvas):
    """1 where the canvas is still bare parchment, 0 where something is painted."""
    a = np.asarray(canvas, dtype=np.float32)
    paper = np.array([222, 208, 178], dtype=np.float32)
    d = np.sqrt(((a - paper) ** 2).sum(axis=2))
    k = np.clip(1 - (d - 22) / 30, 0, 1)
    return Image.fromarray((k * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6))


# brush-stroke detail without large forms: the high frequencies of a painted meadow
def strokes(seed):
    r = np.random.default_rng(seed)
    a = r.random((H // 14, W // 34)).astype(np.float32)
    img = Image.fromarray((a * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
    b = r.random((H // 3, W // 3)).astype(np.float32)
    fine = Image.fromarray((b * 255).astype(np.uint8)).resize((W, H), Image.BILINEAR)
    return (np.asarray(img, dtype=np.float32) - 128) * 0.12 + (np.asarray(fine, dtype=np.float32) - 128) * 0.06


DETAIL_ARR = strokes(5)[..., None]
OCCUPIED = None  # where the old painting has paint (set after the core is placed)


def wash(canvas, points, colors, seed, blur=14, ragged=10, only_paper=True, strength=1.0):
    """A painted wash: two colours mixed by noise, with brush detail, faded at the edges."""
    c1, c2 = (np.array(c, dtype=np.float32) for c in colors)
    nz = noise(110, seed)[..., None]
    nz2 = noise(26, seed + 50)[..., None]
    base = c1 * (1 - nz) + c2 * nz + (nz2 - 0.5) * 18 + DETAIL_ARR * 0.9
    layer = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
    m = poly_mask(points, blur, ragged, seed)
    if only_paper and OCCUPIED is not None:
        m = ImageChops.multiply(m, OCCUPIED)
    if strength < 1:
        m = m.point(lambda v: int(v * strength))
    canvas.paste(layer, (0, 0), m)


def sprite(canvas, box, at, scale=1.0, feather=0.25, key=False, flip=False, only_paper=False):
    piece = SRC.crop(box)
    if flip:
        piece = piece.transpose(Image.FLIP_LEFT_RIGHT)
    if scale != 1.0:
        piece = piece.resize((max(1, int(piece.width * scale)), max(1, int(piece.height * scale))), Image.LANCZOS)
    w, h = piece.size
    m = Image.new('L', (w, h), 0)
    fx, fy = int(w * feather / 2), int(h * feather / 2)
    ImageDraw.Draw(m).ellipse((fx, fy, w - fx, h - fy), fill=255)
    m = m.filter(ImageFilter.GaussianBlur(max(2, min(w, h) * feather / 2.5)))
    if key:  # drop bare parchment around the motif (castles in the original stand on paper)
        a = np.asarray(piece, dtype=np.float32)
        d = np.sqrt(((a - np.array([226, 214, 186])) ** 2).sum(axis=2))
        km = Image.fromarray((np.clip((d - 20) / 25, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))
        m = ImageChops.multiply(m, km)
    x, y = int(at[0] * S - w / 2), int(at[1] * S - h / 2)
    if only_paper and OCCUPIED is not None:
        pm = OCCUPIED.crop((x, y, x + w, y + h))
        m = ImageChops.multiply(m, pm)
    canvas.paste(piece, (x, y), m)


def inside(poly, x, y):
    c = False
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            c = not c
    return c


def scatter(canvas, poly, pool, n, seed, scale=(0.8, 1.1)):
    """Quilt a region with overlapping, feathered pieces of painted land."""
    r = np.random.default_rng(seed)
    xs, ys = [q[0] for q in poly], [q[1] for q in poly]
    region = poly_mask(poly, 6, 6, seed)
    placed = 0
    while placed < n:
        x, y = r.uniform(min(xs), max(xs)), r.uniform(min(ys), max(ys))
        if not inside(poly, x, y):
            continue
        b = pool[r.integers(len(pool))]
        piece = SRC.crop(b)
        if r.random() < 0.5:
            piece = piece.transpose(Image.FLIP_LEFT_RIGHT)
        sc = r.uniform(*scale)
        piece = piece.resize((int(piece.width * sc), int(piece.height * sc)), Image.LANCZOS)
        w, h = piece.size
        m = Image.new('L', (w, h), 0)
        ImageDraw.Draw(m).ellipse((w * 0.12, h * 0.12, w * 0.88, h * 0.88), fill=255)
        m = m.filter(ImageFilter.GaussianBlur(min(w, h) * 0.14))
        px, py = int(x * S - w / 2), int(y * S - h / 2)
        m = ImageChops.multiply(m, region.crop((px, py, px + w, py + h)))
        canvas.paste(piece, (px, py), m)
        placed += 1


# ---------- pieces of the original (source pixels) ----------
MTN_W = (650, 70, 1210, 400)      # the Iron Ridge, west half
MTN_E = (1300, 70, 1700, 420)     # the Iron Ridge, east half
PEAKS_E = (2190, 600, 2500, 1100)  # the eastern range
SPUR = (2060, 440, 2330, 820)     # the watchtower spur
TOWER = (2120, 430, 2210, 540)
CASTLE = (2230, 85, 2410, 240)    # small castle standing on paper
ABBEY = (510, 930, 670, 1110)     # the cliff castle
MINE = (1190, 190, 1330, 310)
HILL_BIG = (690, 400, 960, 640)
HILL_SMALL = (360, 360, 620, 520)
SPOIL = (1020, 300, 1220, 400)    # a lone rocky hill
VILLAGE = (1400, 530, 1540, 620)
VILLAGE2 = (1400, 870, 1610, 990)
HAMLET = (1030, 520, 1250, 700)
FIELDS = (720, 1200, 1130, 1420)
FIELDS2 = (1500, 560, 1660, 640)
GROVE = (1560, 1070, 1710, 1150)
FOREST = (1720, 820, 2150, 1150)
TOWN = (1290, 1190, 1590, 1390)
SEA = (60, 900, 460, 1500)


def land_pool(kind):
    """Pieces of open land from the painting: no water, no bare paper, no forest."""
    a = np.asarray(SRC, dtype=np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    water = (b > r + 4) | ((abs(r - g) < 10) & (abs(g - b) < 12) & (r > 120))
    paper = np.sqrt(((a - np.array([221, 205, 176])) ** 2).sum(axis=2)) < 30
    forest = (g < 80) & (r < 75)
    out = []
    for y in range(120, 1560, 50):
        for x in range(120, 2380, 50):
            sl = (slice(y, y + 180), slice(x, x + 240))
            if water[sl].mean() > 0.004 or paper[sl].mean() > 0.01 or forest[sl].mean() > 0.05:
                continue
            m = a[sl].reshape(-1, 3).mean(0)
            yellow = m[0] - m[2] > 85 and m[0] > 150
            if (kind == 'gold') == yellow:
                out.append((x, y, x + 240, y + 180))
    return out


LAND_HILLS = [(300, 200, 600, 420), (420, 300, 720, 520), (560, 400, 860, 640), (700, 560, 980, 760), (400, 100, 640, 300)]
LAND_MEADOW = land_pool('green')
LAND_GOLD = land_pool('gold')
print('pools', len(LAND_MEADOW), len(LAND_GOLD))

# ---------- parchment ----------
paper_tex = mirror_tile(SRC.crop((1900, 60, 2200, 380)), W, H)
stain = noise(180, 3)[..., None]
p = np.asarray(paper_tex, dtype=np.float32)
p = p * (1 - np.clip(stain - 0.62, 0, 1) * 0.5)
canvas = Image.fromarray(np.clip(p, 0, 255).astype(np.uint8))

# ---------- seas ----------
sea_layer = mirror_tile(SRC.crop(SEA), W, H)
canvas.paste(sea_layer, (0, 0), poly_mask([(0, 0), (130, 0), (115, 90), (70, 190), (36, 300), (30, 400), (0, 420)], 4, 6, 5))
canvas.paste(sea_layer, (0, 0), poly_mask([(1180, 1060), (1300, 1046), (1400, 1066), (1500, 1040), (1620, 1062), (1720, 1040), (1800, 1030), (1800, 1200), (1180, 1200)], 4, 6, 6))

GREEN = ((128, 116, 70), (160, 146, 90))
OLIVE = ((118, 106, 66), (150, 136, 88))
HIGH = ((134, 118, 82), (164, 148, 104))
FEN = ((104, 108, 78), (140, 134, 92))
GOLD = ((150, 124, 64), (178, 148, 80))

# region outlines (map units) — the same polygons the game uses for the new kraje (js/map.js)
R_FENS = [(70, 30), (360, 30), (390, 150), (370, 290), (340, 405), (130, 425), (50, 330), (70, 200)]
R_HIGH = [(360, 30), (1010, 26), (1060, 150), (1030, 300), (960, 410), (700, 405), (440, 400), (370, 290), (390, 150)]
R_MARCH = [(1010, 26), (1600, 26), (1660, 200), (1620, 420), (1520, 540), (1260, 560), (1170, 560), (1100, 470), (960, 410), (1030, 300), (1060, 150)]
R_SILVER = [(1260, 560), (1520, 540), (1700, 560), (1780, 680), (1770, 880), (1560, 900), (1300, 890), (1230, 760), (1210, 640)]
R_WINE = [(1100, 860), (1300, 890), (1560, 900), (1770, 880), (1795, 1020), (1700, 1040), (1600, 1064), (1500, 1044), (1400, 1070), (1300, 1050), (1180, 1066), (1100, 1000)]
# under-painting reaches into the bare paper of the old painting so nothing pale is left between the lands
UNDER = [(50, 30), (1620, 26), (1680, 200), (1650, 440), (1790, 640), (1795, 1030), (1700, 1040), (1600, 1064), (1500, 1044), (1400, 1070), (1180, 1066), (1060, 1000), (1100, 860), (1250, 760), (1260, 640), (1180, 610), (1060, 580), (960, 530), (900, 440), (400, 420), (130, 430), (40, 330)]
wash(canvas, UNDER, GREEN, 9, blur=8, ragged=4, only_paper=False)
for poly, col, seed in [(R_HIGH, HIGH, 21), (R_FENS, FEN, 31), (R_MARCH, GREEN, 41), (R_SILVER, OLIVE, 51), (R_WINE, GOLD, 61)]:
    wash(canvas, poly, col, seed, blur=24, ragged=14, only_paper=False)
scatter(canvas, R_HIGH, LAND_HILLS, 46, 101, (0.85, 1.15))
scatter(canvas, R_FENS, LAND_HILLS + LAND_MEADOW, 22, 102, (0.7, 1.0))
scatter(canvas, R_MARCH, LAND_MEADOW + LAND_HILLS[:2], 52, 103, (0.8, 1.1))
scatter(canvas, [(900, 430), (1100, 470), (1260, 560), (1260, 650), (1180, 610), (1060, 580), (960, 530)], LAND_MEADOW, 10, 106, (0.7, 0.9))
scatter(canvas, R_SILVER, LAND_HILLS + LAND_MEADOW[:2], 34, 104, (0.7, 1.0))
scatter(canvas, R_WINE, LAND_GOLD, 34, 105, (0.7, 1.0))
fen_shade = poly_mask(R_FENS, 18, 10, 33)  # the fens are wetter and darker
canvas = Image.composite(Image.blend(canvas, Image.new('RGB', (W, H), (70, 84, 70)), 0.28), canvas, fen_shade)

# ---------- the painted core: only its painted parts; its bare paper lets the new lands through ----------
core = SRC.crop((44, 44, 2484, 1652))
g = np.ones((core.size[1], core.size[0]), dtype=np.float32)
g[:50, :] *= np.linspace(0, 1, 50)[:, None]
g[:, -70:] *= np.linspace(1, 0, 70)[None, :]
cp = np.asarray(core, dtype=np.float32)
dist = np.sqrt(((cp - np.array([221, 205, 176])) ** 2).sum(axis=2))
paint = np.clip((dist - 30) / 40, 0, 1)
cmask = Image.fromarray((g * paint * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))
canvas.paste(core, (44, 44 + DY * S), cmask)
painted = Image.new('L', (W, H), 0)
painted.paste(cmask, (44, 44 + DY * S))
OCCUPIED = ImageChops.invert(painted.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(8)))

# ---------- Severní Vysočina: highland pastures north of the Iron Ridge ----------
for at, sc, fl in [((640, 270), 1.0, True), ((900, 170), 0.9, False)]:
    sprite(canvas, HILL_BIG, at, sc, 0.5, flip=fl)
sprite(canvas, MTN_W, (690, 80), 0.9, 0.42)
sprite(canvas, MTN_E, (960, 80), 0.85, 0.42, flip=True)
sprite(canvas, ABBEY, (720, 190), 1.0, 0.3)             # Kamenná Brána, the highland keep
sprite(canvas, HAMLET, (540, 220), 0.85, 0.35)
sprite(canvas, VILLAGE, (880, 250), 1.1, 0.35)
sprite(canvas, FIELDS2, (430, 210), 1.3, 0.35)

# ---------- Mlžná Blata: fens on the north-west coast ----------
for at, sc in [((180, 170), 0.55), ((260, 300), 0.5), ((300, 110), 0.45), ((150, 300), 0.5), ((230, 230), 0.4)]:
    sprite(canvas, (120, 1000, 380, 1200), at, sc, 0.65)  # pools of open water in the fens
for at in [(220, 230), (300, 200), (180, 370), (120, 230), (320, 360)]:
    sprite(canvas, GROVE, at, 1.0, 0.4)
sprite(canvas, VILLAGE, (240, 90), 0.95, 0.4)
sprite(canvas, VILLAGE2, (300, 290), 0.6, 0.4)

# ---------- Orlí Stráž: the north-east march and its horse plains ----------
sprite(canvas, MTN_E, (1460, 80), 0.95, 0.42)
sprite(canvas, MTN_W, (1170, 70), 0.75, 0.42, flip=True)
sprite(canvas, CASTLE, (1300, 260), 1.5, 0.2, key=True)  # Orlí Stráž castle
sprite(canvas, FIELDS2, (1150, 320), 1.6, 0.35)
sprite(canvas, FIELDS2, (1440, 330), 1.4, 0.35)
sprite(canvas, VILLAGE2, (1180, 440), 0.9, 0.35)
sprite(canvas, GROVE, (1540, 250), 1.3, 0.4)
sprite(canvas, GROVE, (1060, 230), 1.1, 0.4)
sprite(canvas, HILL_BIG, (1560, 420), 0.7, 0.5, flip=True)
sprite(canvas, HILL_SMALL, (1360, 430), 0.8, 0.5)

# ---------- Stříbrná Kotlina: the silver valley behind the eastern range ----------
sprite(canvas, PEAKS_E, (1710, 690), 0.85, 0.35)
sprite(canvas, MTN_E, (1560, 600), 0.65, 0.42, flip=True)
sprite(canvas, PEAKS_E, (1300, 650), 0.55, 0.4, flip=True, only_paper=True)
sprite(canvas, MINE, (1610, 770), 1.4, 0.3)
sprite(canvas, TOWN, (1430, 790), 0.85, 0.3)              # Stříbrník, the mint town
sprite(canvas, SPOIL, (1560, 850), 0.8, 0.4)
sprite(canvas, FOREST, (1320, 860), 0.45, 0.45)

# ---------- Vinořecko: vineyards and a second port on the south-east coast ----------
sprite(canvas, FIELDS, (1350, 960), 0.6, 0.3, only_paper=True)
sprite(canvas, FIELDS, (1540, 950), 0.55, 0.3, flip=True)
sprite(canvas, TOWN, (1700, 990), 0.75, 0.3)              # the port of Ústí
sprite(canvas, GROVE, (1220, 940), 1.1, 0.4, only_paper=True)
sprite(canvas, GROVE, (1430, 1020), 0.9, 0.4)
sprite(canvas, HILL_SMALL, (1640, 910), 0.6, 0.5)

# ---------- borders between kraje, drawn like the original's thin ink lines ----------
ink = Image.new('L', (W, H), 0)
d = ImageDraw.Draw(ink)
def wobble(pts, seed):
    r = np.random.default_rng(seed)
    out = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        for t in np.linspace(0, 1, 8, endpoint=False):
            out.append(((x0 + (x1 - x0) * t) * S + r.normal(0, 3), (y0 + (y1 - y0) * t) * S + r.normal(0, 3)))
    out.append((pts[-1][0] * S, pts[-1][1] * S))
    return out
for i, line in enumerate([
    [(360, 40), (390, 150), (370, 290), (340, 400)],               # fens | highlands
    [(1010, 30), (1060, 150), (1030, 300), (960, 410)],            # highlands | march
    [(1170, 560), (1260, 560), (1520, 540), (1620, 470)],           # march | silver valley
    [(1230, 880), (1300, 890), (1560, 900), (1770, 880)],           # silver valley | vineyards
]):
    d.line(wobble(line, 70 + i), fill=170, width=3)
ink = ImageChops.multiply(ink.filter(ImageFilter.GaussianBlur(1.2)), OCCUPIED)
canvas = Image.composite(Image.new('RGB', (W, H), (70, 52, 34)), canvas, ink)

# ---------- torn frame ----------
inner = Image.new('L', (W, H), 0)
ImageDraw.Draw(inner).rectangle((40, 40, W - 40, H - 40), fill=255)
ia = np.asarray(inner.filter(ImageFilter.GaussianBlur(10)), dtype=np.float32) / 255
torn = noise(30, 13)
mask = np.clip((ia - 0.5 + (torn - 0.5) * 0.5) * 6 + 0.5, 0, 1)
canvas = Image.composite(canvas, Image.new('RGB', (W, H), (30, 23, 18)), Image.fromarray((mask * 255).astype(np.uint8)))

canvas.save(OUT, quality=84, optimize=True)
if PREVIEW:
    canvas.resize((W // 3, H // 3), Image.LANCZOS).save(PREVIEW)
print('saved', OUT, canvas.size)
