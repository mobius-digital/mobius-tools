"""Shared drawing helpers for Yak BFCM statics. Phase scripts set OUT before saving."""
import json, math, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
PH = os.path.join(HERE, "..", "01 Early Bird", "photos")
OUT = None  # set by the phase build script
W, H = 1080, 1350
SAFE = (64, 135, 1016, 1215)  # text must stay inside (1:1 centre zone, 64px side margin)

INK = (17, 18, 20)
PAPER = (244, 241, 234)
WHITE = (255, 255, 255)
RED = (200, 16, 46)
GOLD = (255, 199, 44)
GREY = (205, 207, 209)

F = "C:/Windows/Fonts/"
_cache = {}


def font(kind, size):
    key = (kind, size)
    if key in _cache:
        return _cache[key]
    if kind.startswith("bahn"):
        f = ImageFont.truetype(F + "bahnschrift.ttf", size)
        f.set_variation_by_name({"bahn": "Bold Condensed", "bahn-semi": "SemiBold Condensed",
                                 "bahn-reg": "Regular", "bahn-wide": "Bold"}[kind])
    else:
        f = ImageFont.truetype(F + {"ui": "segoeui.ttf", "ui-sb": "seguisb.ttf", "ui-b": "segoeuib.ttf",
                                    "mono": "consola.ttf", "mono-b": "consolab.ttf",
                                    "hand": "Inkfree.ttf", "marker": "segoeprb.ttf"}[kind], size)
    _cache[key] = f
    return f


SHARED = os.path.join(HERE, "..", "_photos")


def photo(name):
    for d in (PH, SHARED, os.path.join(SHARED, "site")):
        for f in os.listdir(d):
            if f.startswith(name) and os.path.isfile(os.path.join(d, f)):
                return Image.open(os.path.join(d, f)).convert("RGB")
    raise FileNotFoundError(name)


def cover(img, w, h, fx=0.5, fy=0.5):
    s = max(w / img.width, h / img.height)
    img = img.resize((math.ceil(img.width * s), math.ceil(img.height * s)), Image.LANCZOS)
    x = int((img.width - w) * fx)
    y = int((img.height - h) * fy)
    return img.crop((x, y, x + w, y + h))


def rmask(w, h, r):
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), r, fill=255)
    return m


def paste_round(base, img, xy, r, shadow=0):
    if shadow:
        sh = Image.new("RGBA", (img.width + shadow * 4, img.height + shadow * 4), (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle((shadow * 2, shadow * 2, shadow * 2 + img.width, shadow * 2 + img.height), r, fill=(0, 0, 0, 90))
        sh = sh.filter(ImageFilter.GaussianBlur(shadow))
        base.paste(sh, (xy[0] - shadow * 2, xy[1] - shadow * 2 + shadow // 2), sh)
    base.paste(img, xy, rmask(img.width, img.height, r))


class Ad:
    def __init__(self, ad_id, bg=PAPER):
        self.id = ad_id
        self.im = Image.new("RGB", (W, H), bg)
        self.d = ImageDraw.Draw(self.im)
        self.boxes = []

    def text(self, xy, s, f, fill=INK, anchor="la", check=True, **kw):
        bb = self.d.textbbox(xy, s, font=f, anchor=anchor, **kw)
        self.d.text(xy, s, font=f, fill=fill, anchor=anchor, **kw)
        if check:
            self.boxes.append((s, bb))
        return bb

    def wrap(self, s, f, maxw):
        words, lines, cur = s.split(), [], ""
        for w_ in words:
            t = (cur + " " + w_).strip()
            if self.d.textlength(t, font=f) <= maxw:
                cur = t
            else:
                lines.append(cur)
                cur = w_
        lines.append(cur)
        return lines

    def para(self, xy, s, f, maxw, fill=INK, lh=1.15, align="l"):
        x, y = xy
        for ln in self.wrap(s, f, maxw):
            ax = {"l": x, "c": x + maxw / 2, "r": x + maxw}[align]
            self.text((ax, y), ln, f, fill, anchor={"l": "la", "c": "ma", "r": "ra"}[align])
            y += int(f.size * lh)
        return y

    def pill(self, xy, s, f, fill=WHITE, bg=INK, pad=(22, 12), r=None, anchor="l"):
        tw = self.d.textlength(s, font=f)
        asc, desc = f.getmetrics()
        w_, h_ = tw + pad[0] * 2, asc + desc + pad[1] * 2
        x, y = xy
        if anchor == "c":
            x -= w_ / 2
        self.d.rounded_rectangle((x, y, x + w_, y + h_), r if r is not None else h_ / 2, fill=bg)
        self.text((x + pad[0], y + pad[1]), s, f, fill)
        return (x, y, x + w_, y + h_)

    def offer_band(self, y=1095, dark=True, text="Any hoodie $79  +  free Player Beanie  |  ends Nov 25"):
        bg, fg = (INK, WHITE) if dark else (WHITE, INK)
        f = font("bahn-semi", 38)
        tw = self.d.textlength(text, font=f)
        x0 = (W - tw) / 2 - 30
        self.d.rounded_rectangle((x0, y, W - x0, y + 74), 37, fill=bg)
        self.text((W / 2, y + 37), text, f, fg, anchor="mm")

    def save(self, out=None):
        bad = [(s, bb) for s, bb in self.boxes
               if bb[0] < SAFE[0] - 1 or bb[1] < SAFE[1] - 1 or bb[2] > SAFE[2] + 1 or bb[3] > SAFE[3] + 1]
        for s, bb in bad:
            print(f"  SAFE-ZONE {self.id}: {s!r} {tuple(int(v) for v in bb)}")
        out = out or OUT
        os.makedirs(out, exist_ok=True)
        self.im.save(os.path.join(out, self.id + ".png"), optimize=True)
        return not bad


def gradient(im, y0, y1, color=(0, 0, 0), a0=0, a1=200):
    ov = Image.new("RGBA", (W, y1 - y0))
    dr = ImageDraw.Draw(ov)
    for i in range(y1 - y0):
        a = int(a0 + (a1 - a0) * i / max(1, y1 - y0 - 1))
        dr.line((0, i, W, i), fill=color + (a,))
    im.paste(ov, (0, y0), ov)


def arrow(d, p0, p1, fill=WHITE, w=6, head=22):
    d.line((p0, p1), fill=fill, width=w)
    ang = math.atan2(p1[1] - p0[1], p1[0] - p0[0])
    for s in (-1, 1):
        a = ang + math.pi + s * 0.45
        d.line((p1, (p1[0] + head * math.cos(a), p1[1] + head * math.sin(a))), fill=fill, width=w)
    d.ellipse((p1[0] - 8, p1[1] - 8, p1[0] + 8, p1[1] + 8), fill=fill)


