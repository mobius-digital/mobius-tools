"""Yak v2 drawing kit: display fonts, typography effects (tape, LED, extrude, twill, frost), cut-out compositing."""
import os, math, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops, ImageEnhance, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")               # docs/bfcm-yak
PHOTOS = os.path.join(ROOT, "photos")
CUTS = os.path.join(ROOT, "cutouts")
AI = os.path.join(ROOT, "ai")
FONTS = r"C:\Users\wetzl\AppData\Local\Temp\claude\C--Users-wetzl-OneDrive-Apps-Desktop-Mobius-Digital-Mobius-Digital-Tools--claude-worktrees-yak-bfcm-ads-06da75\099d898d-4882-4780-8760-06e258b91acf\scratchpad\fonts"
W, H = 1080, 1350
SAFE = (64, 135, 1016, 1215)

INK = (16, 17, 20); WHITE = (255, 255, 255); PAPER = (240, 237, 230)
YRED = (190, 20, 40); MAROON = (104, 24, 40); GOLD = (255, 196, 40); ICE = (168, 214, 236); CREAM = (242, 232, 210)

_FONT = {"anton": "Anton-Regular.ttf", "bebas": "BebasNeue-Regular.ttf", "barlow": "BarlowCondensed-Black.ttf",
         "barlow-i": "BarlowCondensed-BlackItalic.ttf", "barlow-sb": "BarlowCondensed-SemiBold.ttf", "archivo": "ArchivoBlack-Regular.ttf",
         "marker": "PermanentMarker-Regular.ttf", "rock": "RockSalt-Regular.ttf", "type": "SpecialElite-Regular.ttf",
         "mono1": "RubikMonoOne-Regular.ttf", "passion": "PassionOne-Black.ttf", "bungee": "Bungee-Regular.ttf",
         "slab": "AlfaSlabOne-Regular.ttf", "ops": "BlackOpsOne-Regular.ttf", "teko": "Teko[wght].ttf", "shoulders": "BigShouldersDisplay[wght].ttf",
         "oswald": "Oswald[wght].ttf", "caveat": "Caveat[wght].ttf", "inter": "Inter[opsz,wght].ttf", "righteous": "Righteous-Regular.ttf"}
_cache = {}
def F(kind, size, wght=None):
    k = (kind, size, wght)
    if k in _cache: return _cache[k]
    if kind in _FONT:
        f = ImageFont.truetype(os.path.join(FONTS, _FONT[kind]), size)
        if wght is not None:
            try: f.set_variation_by_axes([wght] if kind != "inter" else [14, wght])
            except Exception: pass
    else:
        f = ImageFont.truetype("C:/Windows/Fonts/" + {"ui": "segoeui.ttf", "ui-b": "segoeuib.ttf", "ui-sb": "seguisb.ttf", "mono": "consola.ttf", "mono-b": "consolab.ttf", "bahn": "bahnschrift.ttf"}[kind], size)
    _cache[k] = f; return f

def sf(name, size):
    return ImageFont.truetype(r"C:\Users\wetzl\AppData\Local\Microsoft\Windows\Fonts\SFProDisplay-%s.ttf" % name, size)

def load(name, d=None):
    for folder in ([d] if d else [CUTS, PHOTOS, AI]):
        for f in sorted(os.listdir(folder)):
            nxt = f[len(name):len(name) + 1]
            if f.startswith(name) and (name.endswith("_") or nxt in (".", "_", "-")) and os.path.isfile(os.path.join(folder, f)):
                return Image.open(os.path.join(folder, f))
    raise FileNotFoundError(name)
def cut(name, defringe=2):
    im = load(name, CUTS).convert("RGBA")
    if defringe:
        a = im.split()[3].filter(ImageFilter.MinFilter(defringe * 2 + 1)).filter(ImageFilter.GaussianBlur(0.7))
        im.putalpha(a)
    return im
def photo(name): return load(name, PHOTOS).convert("RGB")
def bg(name): return load(name, AI).convert("RGB")

def cover(img, w, h, fx=0.5, fy=0.5):
    s = max(w / img.width, h / img.height)
    img = img.resize((math.ceil(img.width * s), math.ceil(img.height * s)), Image.LANCZOS)
    x = int((img.width - w) * fx); y = int((img.height - h) * fy)
    return img.crop((x, y, x + w, y + h))

def fit_h(img, h):
    return img.resize((round(img.width * h / img.height), h), Image.LANCZOS)

def trim(img):
    bbox = img.split()[3].getbbox(); return img.crop(bbox) if bbox else img

# ---------------------------------------------------------------- canvas
class Ad:
    def __init__(self, ad_id, color=PAPER):
        self.id = ad_id; self.im = Image.new("RGB", (W, H), color); self.boxes = []
    @property
    def d(self): return ImageDraw.Draw(self.im)
    def paste(self, layer, xy=(0, 0)):
        if layer.mode == "RGBA": self.im.paste(layer, xy, layer)
        else: self.im.paste(layer, xy)
    def text(self, xy, s, f, fill=INK, anchor="la", stroke=0, stroke_fill=None, track=0):
        d = self.d
        if track:
            x, y = xy;
            for ch in s:
                d.text((x, y), ch, font=f, fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=stroke_fill); x += d.textlength(ch, font=f) + track
            bb = (xy[0], xy[1], x, xy[1] + f.size); self.boxes.append((s, bb)); return bb
        bb = d.textbbox(xy, s, font=f, anchor=anchor, stroke_width=stroke)
        d.text(xy, s, font=f, fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=stroke_fill)
        self.boxes.append((s, bb)); return bb
    def lines(self, x, y, items, align="l"):
        """items: [(text, font, fill, gap)] stacked; returns bottom y"""
        for s, f, fill, gap in items:
            ax = {"l": x, "c": x, "r": x}[align]; anc = {"l": "la", "c": "ma", "r": "ra"}[align]
            self.text((ax, y), s, f, fill, anchor=anc); y += f.size + gap
        return y
    def wrap(self, s, f, maxw):
        d = self.d; words, lines, cur = s.split(), [], ""
        for w_ in words:
            t = (cur + " " + w_).strip()
            if d.textlength(t, font=f) <= maxw: cur = t
            else: lines.append(cur); cur = w_
        lines.append(cur); return lines
    def para(self, xy, s, f, maxw, fill=INK, lh=1.15, align="l"):
        x, y = xy
        for ln in self.wrap(s, f, maxw):
            ax = {"l": x, "c": x + maxw / 2, "r": x + maxw}[align]
            self.text((ax, y), ln, f, fill, anchor={"l": "la", "c": "ma", "r": "ra"}[align]); y += int(f.size * lh)
        return y
    def chip(self, xy, s, f, fill=WHITE, bgc=INK, pad=(18, 8), r=6, anchor="l"):
        d = self.d; tw = d.textlength(s, font=f); asc, desc = f.getmetrics()
        w_, h_ = tw + pad[0] * 2, asc + desc + pad[1] * 2; x, y = xy
        if anchor == "c": x -= w_ / 2
        if anchor == "r": x -= w_
        d.rounded_rectangle((x, y, x + w_, y + h_), r, fill=bgc)
        self.text((x + pad[0], y + pad[1]), s, f, fill); return (x, y, x + w_, y + h_)
    def grain(self, amt=10):
        n = Image.effect_noise((W, H), amt).convert("L")
        self.im = ImageChops.add(self.im, Image.merge("RGB", (n, n, n)), scale=1.0, offset=-128)
    def save(self, out):
        bad = [(s, bb) for s, bb in self.boxes if bb[0] < SAFE[0] - 1 or bb[1] < SAFE[1] - 1 or bb[2] > SAFE[2] + 1 or bb[3] > SAFE[3] + 1]
        for s, bb in bad: print(f"  SAFE-ZONE {self.id}: {s!r} {tuple(int(v) for v in bb)}")
        os.makedirs(out, exist_ok=True); self.im.save(os.path.join(out, self.id + ".png"), optimize=True)

# ---------------------------------------------------------------- compositing
def shadow_of(layer, blur=30, alpha=140, dx=0, dy=20, squash=1.0):
    a = layer.split()[3]
    sh = Image.new("RGBA", layer.size, (0, 0, 0, 0)); sh.putalpha(a.point(lambda v: v * alpha // 255))
    if squash != 1.0:
        sh = sh.resize((sh.width, max(1, int(sh.height * squash))), Image.LANCZOS)
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    return sh, dx, dy

def contact_shadow(base, x, y, w, blur=26, alpha=150, h=60):
    """soft ellipse under feet at (x..x+w, y)"""
    sh = Image.new("RGBA", (w + blur * 4, h + blur * 4), (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse((blur * 2, blur * 2, blur * 2 + w, blur * 2 + h), fill=(0, 0, 0, alpha))
    sh = sh.filter(ImageFilter.GaussianBlur(blur)); base.paste(sh, (x - blur * 2, y - h // 2 - blur * 2), sh)

def grade(layer, tint=(0, 0, 0), amt=0.0, contrast=1.0, bright=1.0, sat=1.0):
    rgb = layer.convert("RGB")
    if amt: rgb = Image.blend(rgb, Image.new("RGB", rgb.size, tint), amt)
    rgb = ImageEnhance.Contrast(rgb).enhance(contrast); rgb = ImageEnhance.Brightness(rgb).enhance(bright); rgb = ImageEnhance.Color(rgb).enhance(sat)
    out = rgb.convert("RGBA"); out.putalpha(layer.split()[3]); return out

def place(ad, layer, x, y, h=None, shadow=True, feet=True, blur=28, alpha=120):
    """paste a cut-out so its bottom-centre sits at (x, y); h = target height"""
    layer = trim(layer)
    if h: layer = fit_h(layer, h)
    px, py = int(x - layer.width / 2), int(y - layer.height)
    if feet: contact_shadow(ad.im, px + layer.width // 5, y - 6, layer.width * 3 // 5, blur=blur, alpha=alpha)
    if shadow:
        sh, dx, dy = shadow_of(layer, blur=blur, alpha=alpha // 2, dx=10, dy=16); ad.paste(sh, (px + dx, py + dy))
    ad.paste(layer, (px, py)); return (px, py, px + layer.width, py + layer.height)

def match_scene(layer, scene_rgb, region, amt=0.22, bright=None):
    """pull a cut-out's colour toward the mean of the scene behind it (region = x0,y0,x1,y1)"""
    crop = scene_rgb.crop(region).resize((1, 1), Image.BOX).getpixel((0, 0))
    rgb = layer.convert("RGB")
    lum_scene = sum(crop) / 3; lum_l = sum(rgb.resize((1, 1), Image.BOX).getpixel((0, 0))) / 3
    if bright is None: bright = max(0.72, min(1.08, 0.55 + 0.45 * lum_scene / max(1, lum_l)))
    rgb = ImageEnhance.Brightness(rgb).enhance(bright)
    tint = Image.new("RGB", rgb.size, crop); rgb = Image.blend(rgb, ImageChops.multiply(rgb, tint).point(lambda v: min(255, int(v * 1.6))), amt)
    out = rgb.convert("RGBA"); out.putalpha(layer.split()[3]); return out

def light_wrap(base, layer, px, py, radius=18, amt=0.55):
    """bleed blurred background light over the cut-out's edges (after pasting)"""
    a = layer.split()[3]
    inner = a.filter(ImageFilter.MinFilter(radius // 2 * 2 + 1))
    edge = ImageChops.subtract(a, inner).filter(ImageFilter.GaussianBlur(radius / 3))
    bgcrop = base.crop((px, py, px + layer.width, py + layer.height)).filter(ImageFilter.GaussianBlur(radius))
    wrap = bgcrop.convert("RGBA"); wrap.putalpha(edge.point(lambda v: int(v * amt)))
    base.paste(wrap, (px, py), wrap)

def place2(ad, layer, x, y, h, scene_region=None, wrap=True, feet=True, shadow_alpha=150, amt=0.22):
    """pro composite: trim, scale, grade toward scene, contact shadow, paste, light-wrap"""
    layer = fit_h(trim(layer), h); px, py = int(x - layer.width / 2), int(y - layer.height)
    reg = scene_region or (max(0, px - 80), max(0, py), min(W, px + layer.width + 80), min(H, py + layer.height))
    layer = match_scene(layer, ad.im, reg, amt=amt)
    if feet: contact_shadow(ad.im, px + layer.width // 5, y - 4, layer.width * 3 // 5, blur=30, alpha=shadow_alpha)
    ad.paste(layer, (px, py))
    if wrap: light_wrap(ad.im, layer, px, py)
    return (px, py, px + layer.width, py + layer.height)

def scene(name, zoom=1.0, fx=0.5, fy=0.5):
    """an AI scene with real product pixels restored (ai/fix_<name>.png) + its person mask, cropped to 1080x1350"""
    img = Image.open(os.path.join(AI, "fix_%s.png" % name)).convert("RGB")
    msk = Image.open(os.path.join(AI, "fix_%s_mask.png" % name)).convert("L")
    if zoom < 1:
        # pull back: scene shrinks to the bottom, the top is extended with a blurred stretch of its own top edge
        s = max(W / img.width, H / img.height) * zoom
        nw, nh = math.ceil(img.width * s), math.ceil(img.height * s)
        sm = img.resize((nw, nh), Image.LANCZOS); mm = msk.resize((nw, nh), Image.LANCZOS)
        ext = cover(img, W, H).filter(ImageFilter.GaussianBlur(28))
        canvas = ext.copy(); x0, y0 = (W - nw) // 2, H - nh
        fm = Image.new("L", (nw, nh), 0); fd = ImageDraw.Draw(fm)
        edge = 110
        fd.rectangle((edge, edge, nw - edge, nh), fill=255)
        fm = fm.filter(ImageFilter.GaussianBlur(edge / 2.2))
        # keep the people fully sharp whatever the feather does
        fm = ImageChops.lighter(fm, mm.point(lambda v: 255 if v > 20 else 0).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(6)))
        canvas.paste(sm, (x0, y0), fm)
        full = Image.new("L", (W, H), 0); full.paste(mm, (x0, y0))
        return canvas, full
    s = max(W / img.width, H / img.height) * zoom
    nw, nh = math.ceil(img.width * s), math.ceil(img.height * s)
    img = img.resize((nw, nh), Image.LANCZOS); msk = msk.resize((nw, nh), Image.LANCZOS)
    x, y = int((nw - W) * fx), int((nh - H) * fy)
    return img.crop((x, y, x + W, y + H)), msk.crop((x, y, x + W, y + H))

def behind(ad, layer, xy, plate, mask, feather=3):
    """paste a type layer, then put the person back on top so the type sits behind them"""
    ad.paste(layer, xy)
    m = mask.filter(ImageFilter.GaussianBlur(feather)) if feather else mask
    ad.im.paste(plate, (0, 0), m)

def rim_light(layer, color=(200, 230, 255), width=6, alpha=150, side="right"):
    a = layer.split()[3]; shifted = ImageChops.offset(a, -width if side == "right" else width, 0)
    edge = ImageChops.subtract(a, shifted).filter(ImageFilter.GaussianBlur(3))
    rim = Image.new("RGBA", layer.size, color + (0,)); rim.putalpha(edge.point(lambda v: v * alpha // 255))
    out = layer.copy(); out.alpha_composite(rim); return out

def fog(base, y0, y1, color=(220, 232, 240), a0=0, a1=120):
    ov = Image.new("RGBA", (base.width, y1 - y0)); d = ImageDraw.Draw(ov)
    for i in range(y1 - y0):
        a = int(a0 + (a1 - a0) * i / max(1, y1 - y0 - 1)); d.line((0, i, base.width, i), fill=color + (a,))
    base.paste(ov, (0, y0), ov)

def vignette(base, strength=120):
    m = Image.new("L", (base.width, base.height), 0); d = ImageDraw.Draw(m)
    d.ellipse((-base.width // 3, -base.height // 3, base.width * 4 // 3, base.height * 4 // 3), fill=255)
    m = m.filter(ImageFilter.GaussianBlur(220)).point(lambda v: 255 - (255 - v) * strength // 255)
    dark = Image.new("RGB", base.size, (0, 0, 0)); return Image.composite(base, dark, m)

def gradient(base, y0, y1, color=(0, 0, 0), a0=0, a1=200):
    ov = Image.new("RGBA", (base.width, y1 - y0)); d = ImageDraw.Draw(ov)
    for i in range(y1 - y0):
        a = int(a0 + (a1 - a0) * i / max(1, y1 - y0 - 1)); d.line((0, i, base.width, i), fill=color + (a,))
    base.paste(ov, (0, y0), ov)

# ---------------------------------------------------------------- typography effects
def text_mask(s, f, pad=40, stroke=0):
    d0 = ImageDraw.Draw(Image.new("L", (1, 1))); bb = d0.textbbox((0, 0), s, font=f, stroke_width=stroke)
    m = Image.new("L", (bb[2] - bb[0] + pad * 2, bb[3] - bb[1] + pad * 2), 0)
    ImageDraw.Draw(m).text((pad - bb[0], pad - bb[1]), s, font=f, fill=255, stroke_width=stroke); return m

def extrude(s, f, fill, side, depth=18, dx=1, dy=1, top_fill=None):
    """3D block letters: returns RGBA layer"""
    m = text_mask(s, f, pad=depth + 30); layer = Image.new("RGBA", (m.width + depth, m.height + depth), (0, 0, 0, 0))
    for i in range(depth, 0, -1):
        c = tuple(max(0, int(v * (0.55 + 0.45 * (1 - i / depth)))) for v in side)
        col = Image.new("RGBA", m.size, c + (255,)); col.putalpha(m); layer.alpha_composite(col, (i * dx if dx > 0 else 0, i * dy))
    col = Image.new("RGBA", m.size, fill + (255,)); col.putalpha(m); layer.alpha_composite(col, (0, 0))
    return layer

def tape_strip(w, h, angle=0, color=(236, 234, 226), text=None, f=None, ink=(20, 20, 24)):
    """a strip of white hockey tape with fibre texture and torn ends, optional marker text"""
    base = Image.new("RGBA", (w, h), color + (255,)); d = ImageDraw.Draw(base)
    n = Image.effect_noise((w, h), 18).convert("L").point(lambda v: 200 + v // 5)
    base = Image.composite(base, Image.new("RGBA", (w, h), (215, 212, 200, 255)), n)
    d = ImageDraw.Draw(base)
    for y in range(0, h, 3): d.line((0, y, w, y), fill=(0, 0, 0, 12))
    # torn ends
    for side in (0, 1):
        for y in range(0, h, 4):
            tear = random.randint(0, 9); x = tear if side == 0 else w - 1 - tear
            d.line(((0, y), (x, y)) if side == 0 else ((x, y), (w, y)), fill=(0, 0, 0, 0), width=4)
    if text:
        d.text((w / 2, h / 2 + 2), text, font=f, fill=ink, anchor="mm")
    sh = Image.new("RGBA", (w + 40, h + 40), (0, 0, 0, 0)); ImageDraw.Draw(sh).rectangle((20, 24, 20 + w, 24 + h), fill=(0, 0, 0, 110))
    sh = sh.filter(ImageFilter.GaussianBlur(10)); out = sh.copy(); out.alpha_composite(base, (20, 20))
    return out.rotate(angle, expand=True, resample=Image.BICUBIC)

def tape_word(word, letter_h=220, stroke_w=None, color=(236, 234, 226)):
    """letters built from straight tape strips: returns RGBA"""
    sw = stroke_w or letter_h // 4
    segs = {  # unit-square strokes (x0,y0,x1,y1) per letter
        "F": [(0, 0, 0, 1), (0, 0, 1, 0), (0, .5, .8, .5)], "R": [(0, 0, 0, 1), (0, 0, .9, 0), (.9, 0, .9, .5), (0, .5, .9, .5), (.2, .5, 1, 1)],
        "E": [(0, 0, 0, 1), (0, 0, 1, 0), (0, .5, .8, .5), (0, 1, 1, 1)], "L": [(0, 0, 0, 1), (0, 1, 1, 1)], "I": [(.5, 0, .5, 1)],
        "D": [(0, 0, 0, 1), (0, 0, .7, 0), (.7, 0, 1, .3), (1, .3, 1, .7), (1, .7, .7, 1), (0, 1, .7, 1)], "S": [(1, 0, 0, 0), (0, 0, 0, .5), (0, .5, 1, .5), (1, .5, 1, 1), (1, 1, 0, 1)],
        "N": [(0, 0, 0, 1), (0, 0, 1, 1), (1, 0, 1, 1)], "O": [(0, 0, 1, 0), (1, 0, 1, 1), (1, 1, 0, 1), (0, 1, 0, 0)], "U": [(0, 0, 0, 1), (0, 1, 1, 1), (1, 1, 1, 0)],
        "T": [(0, 0, 1, 0), (.5, 0, .5, 1)], "A": [(0, 1, .5, 0), (.5, 0, 1, 1), (.2, .6, .8, .6)], "H": [(0, 0, 0, 1), (1, 0, 1, 1), (0, .5, 1, .5)],
        "C": [(1, 0, 0, 0), (0, 0, 0, 1), (0, 1, 1, 1)], "K": [(0, 0, 0, 1), (1, 0, 0, .5), (0, .5, 1, 1)], "Y": [(0, 0, .5, .5), (1, 0, .5, .5), (.5, .5, .5, 1)],
        "B": [(0, 0, 0, 1), (0, 0, .8, 0), (.8, 0, .8, .5), (0, .5, .9, .5), (.9, .5, .9, 1), (0, 1, .9, 1)], "P": [(0, 0, 0, 1), (0, 0, .9, 0), (.9, 0, .9, .5), (0, .5, .9, .5)],
        "W": [(0, 0, .25, 1), (.25, 1, .5, .3), (.5, .3, .75, 1), (.75, 1, 1, 0)], "M": [(0, 1, 0, 0), (0, 0, .5, .6), (.5, .6, 1, 0), (1, 0, 1, 1)], "G": [(1, 0, 0, 0), (0, 0, 0, 1), (0, 1, 1, 1), (1, 1, 1, .5), (.5, .5, 1, .5)],
        "$": [(1, .05, 0, .05), (0, .05, 0, .5), (0, .5, 1, .5), (1, .5, 1, .95), (1, .95, 0, .95), (.5, -.08, .5, 1.08)],
        "7": [(0, 0, 1, 0), (1, 0, .4, 1)], "9": [(1, .5, 0, .5), (0, .5, 0, 0), (0, 0, 1, 0), (1, 0, 1, 1), (1, 1, .2, 1)], "1": [(.5, 0, .5, 1), (.2, .2, .5, 0)], "2": [(0, 0, 1, 0), (1, 0, 1, .5), (1, .5, 0, .5), (0, .5, 0, 1), (0, 1, 1, 1)], "0": [(0, 0, 1, 0), (1, 0, 1, 1), (1, 1, 0, 1), (0, 1, 0, 0)],
        " ": [],
    }
    lw = int(letter_h * 0.78); gap = int(letter_h * 0.22)
    widths = [lw if ch not in "I1 " else (sw if ch != " " else lw // 2) for ch in word]
    total = sum(widths) + gap * (len(word) - 1) + sw * 2
    layer = Image.new("RGBA", (total + 80, letter_h + sw * 2 + 80), (0, 0, 0, 0)); x = 40 + sw
    for ch, wch in zip(word, widths):
        for (x0, y0, x1, y1) in segs.get(ch, []):
            if ch in "I1": x0 = x1 = 0.5 if ch == "I" else x0
            ax, ay, bx, by = x + x0 * (wch if ch not in "I" else 0) + (0 if ch != "I" else 0), 40 + sw + y0 * letter_h, x + x1 * (wch if ch not in "I" else 0), 40 + sw + y1 * letter_h
            L = math.hypot(bx - ax, by - ay) + sw * 0.9; ang = -math.degrees(math.atan2(by - ay, bx - ax))
            strip = tape_strip(int(L), sw, ang, color=color)
            cx, cy = (ax + bx) / 2, (ay + by) / 2
            layer.alpha_composite(strip, (int(cx - strip.width / 2), int(cy - strip.height / 2)))
        x += wch + gap
    return trim(layer)

def led_text(s, f, color=(255, 70, 50), dot=7, pitch=9, glow=True, bgc=None):
    """dot-matrix scoreboard lettering"""
    m = text_mask(s, f, pad=10); gw, gh = m.width // pitch, m.height // pitch
    layer = Image.new("RGBA", (gw * pitch + pitch, gh * pitch + pitch), (0, 0, 0, 0)); d = ImageDraw.Draw(layer)
    small = m.resize((gw, gh), Image.BOX)
    for j in range(gh):
        for i in range(gw):
            v = small.getpixel((i, j))
            if v > 90:
                x, y = i * pitch + pitch // 2, j * pitch + pitch // 2
                d.ellipse((x - dot / 2, y - dot / 2, x + dot / 2, y + dot / 2), fill=color + (255,))
            elif bgc:
                x, y = i * pitch + pitch // 2, j * pitch + pitch // 2
                d.ellipse((x - dot / 2, y - dot / 2, x + dot / 2, y + dot / 2), fill=bgc + (255,))
    if glow:
        g = layer.filter(ImageFilter.GaussianBlur(8)); g.alpha_composite(layer); return g
    return layer

def twill(s, f, fill, outline1, outline2, w1=10, w2=10, stitch=True):
    """tackle-twill jersey lettering with two stacked outlines and a stitch line"""
    m0 = text_mask(s, f, pad=w1 + w2 + 20); m1 = text_mask(s, f, pad=w1 + w2 + 20, stroke=w1); m2 = text_mask(s, f, pad=w1 + w2 + 20, stroke=w1 + w2)
    layer = Image.new("RGBA", m0.size, (0, 0, 0, 0))
    for m, c in ((m2, outline2), (m1, outline1), (m0, fill)):
        col = Image.new("RGBA", m.size, c + (255,)); col.putalpha(m); layer.alpha_composite(col)
    if stitch:
        edge = ImageChops.subtract(m0, ImageChops.offset(m0, 0, 0).filter(ImageFilter.MinFilter(5)))
        st = Image.new("RGBA", m0.size, (0, 0, 0, 0)); st.putalpha(edge.point(lambda v: v * 120 // 255))
        # dashed look: multiply with a stripe pattern
        pat = Image.new("L", m0.size, 0); pd = ImageDraw.Draw(pat)
        for x in range(0, m0.width, 8): pd.line((x, 0, x - m0.height, m0.height), fill=255, width=4)
        st.putalpha(ImageChops.multiply(st.split()[3], pat)); layer.alpha_composite(st)
    return layer

def frost_text(s, f, fill=(235, 245, 255), glow=(180, 220, 255), blur=18):
    m = text_mask(s, f, pad=60); layer = Image.new("RGBA", m.size, (0, 0, 0, 0))
    g = Image.new("RGBA", m.size, glow + (255,)); g.putalpha(m.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: min(255, v * 2)))
    layer.alpha_composite(g); col = Image.new("RGBA", m.size, fill + (255,)); col.putalpha(m); layer.alpha_composite(col)
    # frost crystals: noise inside letters
    n = Image.effect_noise(m.size, 60).convert("L").point(lambda v: 255 if v > 150 else 0)
    sp = Image.new("RGBA", m.size, (255, 255, 255, 255)); sp.putalpha(ImageChops.multiply(m, n).point(lambda v: v * 160 // 255)); layer.alpha_composite(sp)
    return layer

def skew(layer, k=-0.18):
    w, h = layer.size; nw = int(w + abs(k) * h)
    return layer.transform((nw, h), Image.AFFINE, (1, k, -k * h if k > 0 else 0, 0, 1, 0), Image.BICUBIC)

def rotate(layer, deg): return layer.rotate(deg, expand=True, resample=Image.BICUBIC)

def solid_text(s, f, fill, pad=20, stroke=0, stroke_fill=None):
    m = text_mask(s, f, pad=pad, stroke=stroke)
    layer = Image.new("RGBA", m.size, (0, 0, 0, 0))
    if stroke:
        o = Image.new("RGBA", m.size, (stroke_fill or INK) + (255,)); o.putalpha(m); layer.alpha_composite(o)
        m0 = text_mask(s, f, pad=pad); col = Image.new("RGBA", m0.size, fill + (255,)); col.putalpha(m0); layer.alpha_composite(col, (0, 0))
    else:
        col = Image.new("RGBA", m.size, fill + (255,)); col.putalpha(m); layer.alpha_composite(col)
    return trim(layer)

def wrap_text_layer(s, f, maxw, fill, lh=1.05, align="l"):
    d0 = ImageDraw.Draw(Image.new("L", (1, 1))); words, lines, cur = s.split(), [], ""
    for w_ in words:
        t = (cur + " " + w_).strip()
        if d0.textlength(t, font=f) <= maxw: cur = t
        else: lines.append(cur); cur = w_
    lines.append(cur); hh = int(f.size * lh)
    layer = Image.new("RGBA", (maxw + 40, hh * len(lines) + 40), (0, 0, 0, 0)); d = ImageDraw.Draw(layer)
    for i, ln in enumerate(lines):
        x = {"l": 20, "c": 20 + maxw / 2, "r": 20 + maxw}[align]
        d.text((x, 20 + i * hh), ln, font=f, fill=fill + (255,), anchor={"l": "la", "c": "ma", "r": "ra"}[align])
    return layer
