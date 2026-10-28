"""Early Bird statics. Run: python -I build.py [ID ...]  -> ../ads/<ID>.png (1080x1350)."""
import json, math, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
PH = os.path.join(HERE, "..", "photos")
OUT = os.path.join(HERE, "..", "ads")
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


SHARED = os.path.join(HERE, "..", "..", "_photos")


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

    def save(self):
        bad = [(s, bb) for s, bb in self.boxes
               if bb[0] < SAFE[0] - 1 or bb[1] < SAFE[1] - 1 or bb[2] > SAFE[2] + 1 or bb[3] > SAFE[3] + 1]
        for s, bb in bad:
            print(f"  SAFE-ZONE {self.id}: {s!r} {tuple(int(v) for v in bb)}")
        os.makedirs(OUT, exist_ok=True)
        self.im.save(os.path.join(OUT, self.id + ".png"), optimize=True)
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


# ---------------------------------------------------------------- A: the beanie
def eb_a1():
    a = Ad("EB-A1", (214, 216, 218))
    a.text((W / 2, 150), "EARLY BIRD", font("bahn", 150), anchor="ma")
    a.text((W / 2, 290), "GETS THE BEANIE.", font("bahn", 112), anchor="ma")
    hood = cover(photo("136_"), 450, 520, 0.5, 0.25)
    bean = cover(photo("beanie_grey"), 450, 520, 0.5, 0.0)
    paste_round(a.im, hood, (64, 470), 28, shadow=10)
    paste_round(a.im, bean, (566, 470), 28, shadow=10)
    a.d.ellipse((W / 2 - 44, 686, W / 2 + 44, 774), fill=INK)
    a.text((W / 2, 728), "+", font("bahn", 80), WHITE, anchor="mm")
    a.pill((90, 500), "$79", font("bahn", 46), INK, WHITE)
    a.pill((592, 500), "FREE", font("bahn", 46), INK, GOLD)
    a.offer_band(1060, text="Any Playmaker or Breakaway hoodie $79 + free Player Beanie")
    a.text((W / 2, 1160), "Player Beanie is a $30 value. Ends Nov 25.", font("bahn-reg", 32), (60, 62, 66), anchor="ma")
    return a


def eb_a2():
    a = Ad("EB-A2", (29, 35, 41))
    x0, x1, y0, y1 = 170, 910, 150, 1205
    paper = (250, 249, 245)
    a.d.rectangle((x0, y0, x1, y1 - 14), fill=paper)
    for i in range(int((x1 - x0) / 20)):  # torn bottom edge
        xx = x0 + i * 20
        a.d.polygon([(xx, y1 - 14), (xx + 10, y1), (xx + 20, y1 - 14)], fill=paper)
    pic = cover(photo("beanie_grey"), 600, 330, 0.5, 0.1)
    pic = ImageOps.grayscale(pic).convert("RGB")
    a.im.paste(pic, (240, 250))
    m, mb = font("mono", 40), font("mono-b", 44)
    a.text((W / 2, 180), "YAK SPORTS  *  EARLY BIRD", font("mono-b", 38), anchor="ma")
    y = 615
    a.text((240, y), "-" * 30, m); y += 56
    for l_, r_ in [("PLAYMAKER HOODIE", "$79.00"), ("PLAYER BEANIE", "$30.00"), ("EARLY BIRD", "-$30.00")]:
        a.text((240, y), l_, m); a.text((840, y), r_, m, anchor="ra"); y += 58
    a.text((240, y), "-" * 30, m); y += 60
    a.text((240, y), "TOTAL", mb); a.text((840, y), "$79.00", mb, anchor="ra"); y += 92
    a.text((W / 2, y), "BEANIE FREE WITH ANY", font("mono-b", 38), anchor="ma"); y += 50
    a.text((W / 2, y), "PLAYMAKER OR BREAKAWAY", font("mono-b", 38), anchor="ma"); y += 50
    a.text((W / 2, y), "THRU NOV 25", font("mono-b", 38), RED, anchor="ma")
    return a


def eb_a3():
    a = Ad("EB-A3")
    a.im.paste(cover(photo("beanie_white"), W, H, 0.5, 0.0))
    # tag hangs off the beanie cuff
    a.d.line(((650, 380), (760, 470)), fill=(60, 60, 60), width=4)
    tx0, ty0, tx1, ty1 = 700, 460, 1000, 850
    a.d.rounded_rectangle((tx0, ty0, tx1, ty1), 26, fill=WHITE, outline=(40, 40, 40), width=3)
    a.d.ellipse((tx0 + 130, ty0 + 22, tx0 + 170, ty0 + 62), fill=(180, 180, 180))
    c = (tx0 + tx1) / 2
    bb = a.text((c, ty0 + 90), "$30", font("bahn", 90), (120, 120, 120), anchor="ma")
    a.d.line((bb[0] - 6, (bb[1] + bb[3]) / 2, bb[2] + 6, (bb[1] + bb[3]) / 2), fill=RED, width=8)
    a.text((c, ty0 + 200), "FREE", font("bahn", 104), RED, anchor="ma")
    a.text((c, ty0 + 318), "with any hoodie", font("bahn-semi", 34), anchor="ma")
    a.text((64, 150), "The beanie's", font("bahn", 108), anchor="la")
    a.text((64, 258), "on us.", font("bahn", 108), anchor="la")
    a.offer_band(1060)
    a.text((W / 2, 1160), "Player Beanie. Double-layer knit. Made in Minnesota.", font("bahn-semi", 32), INK, anchor="ma")
    return a


# ---------------------------------------------------------------- B: rink cold
def eb_b1():
    a = Ad("EB-B1")
    a.im.paste(cover(photo("163_"), W, H, 0.5, 0.0))
    card = Image.new("RGBA", (470, 380), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    for i in range(380):
        t = i / 379
        cd.line((0, i, 470, i), fill=(int(52 + 30 * t), int(86 + 20 * t), int(140 + 20 * t), 235))
    card.putalpha(Image.composite(card.getchannel("A"), Image.new("L", card.size, 0), rmask(470, 380, 36)))
    a.im.paste(card, (64, 150), card)
    a.text((96, 180), "Rink", font("ui-sb", 46), WHITE)
    a.text((96, 238), "6:02 AM", font("ui", 30), (225, 235, 245))
    a.text((92, 270), "31°", font("ui", 150), WHITE)
    a.text((96, 460), "Feels colder in the stands", font("ui-sb", 30), WHITE)
    gradient(a.im, 820, H, a1=230)
    a.text((64, 905), "Hoodie on.", font("bahn", 104), WHITE)
    a.text((64, 1005), "Beanie on.", font("bahn", 104), WHITE)
    a.text((64, 1130), "Any hoodie $79 + free Player Beanie. Ends Nov 25.", font("bahn-semi", 38), WHITE)
    return a


def eb_b2():
    a = Ad("EB-B2", (255, 255, 255))
    y_ = (224, 168, 0)
    a.text((64, 150), "‹ Notes", font("ui", 38), y_)
    a.text((64, 225), "Saturday 6am", font("ui-b", 70))
    a.text((64, 320), "Nov 7, 5:12 AM", font("ui", 28), (140, 140, 140))
    items = [("Skates (sharpened?)", True), ("Tape, black and white", True), ("Water bottle", True),
             ("Coffee for me", True), ("Hoodie + beanie for me", False)]
    y = 390
    for s, done in items:
        cx, cy = 86, y + 24
        if done:
            a.d.ellipse((cx - 22, cy - 22, cx + 22, cy + 22), fill=y_)
            a.d.line(((cx - 10, cy), (cx - 3, cy + 8), (cx + 11, cy - 8)), fill=WHITE, width=5)
        else:
            a.d.ellipse((cx - 22, cy - 22, cx + 22, cy + 22), outline=(190, 190, 190), width=3)
        a.text((126, y), s, font("ui", 42), (150, 150, 150) if done else INK)
        y += 72
    a.text((126, y - 12), "(beanie's free till Nov 25)", font("ui", 34), (110, 110, 110))
    pic = cover(photo("259_"), 952, 410, 0.5, 0.12)
    paste_round(a.im, pic, (64, 790), 24)
    a.pill((84, 1130), "Any Yak hoodie $79 + free Player Beanie", font("ui-sb", 32), WHITE, INK)
    return a


def eb_b3():
    a = Ad("EB-B3")
    a.im.paste(cover(photo("34_"), W, H, 0.5, 0.0))
    f = font("ui-b", 50)
    a.pill((W / 2, 680), "it's colder in the stands", f, INK, WHITE, (26, 12), 16, anchor="c")
    a.pill((W / 2, 768), "than it is on the ice", f, INK, WHITE, (26, 12), 16, anchor="c")
    a.pill((W / 2, 1070), "Playmaker $79 + free Player Beanie", font("ui-b", 40), WHITE, INK, (26, 14), 16, anchor="c")
    a.pill((W / 2, 1145), "till Nov 25", font("ui-b", 40), WHITE, INK, (26, 10), 16, anchor="c")
    return a


# ---------------------------------------------------------------- C: gift done early
def eb_c1():
    a = Ad("EB-C1")
    a.im.paste(cover(photo("238_"), W, H, 0.5, 0.15))
    a.text((64, 150), "Done before", font("bahn", 86))
    a.text((64, 236), "the turkey.", font("bahn", 86))
    tag = Image.new("RGBA", (380, 300), (0, 0, 0, 0))
    td = ImageDraw.Draw(tag)
    kraft = (201, 162, 122)
    td.polygon([(60, 0), (380, 0), (380, 300), (60, 300), (0, 150)], fill=kraft)
    td.ellipse((30, 135, 60, 165), fill=(150, 120, 90))
    for i, (s, sz) in enumerate([("To: Jake", 52), ("From: Mom", 52), ("P.S. there's a", 36), ("beanie too", 36)]):
        td.text((90, 28 + [0, 64, 140, 186][i]), s, font=font("hand", sz), fill=(40, 30, 20))
    tag = tag.rotate(-8, expand=True, resample=Image.BICUBIC)
    a.d.line(((520, 740), (600, 800)), fill=(120, 20, 30), width=5)
    a.im.paste(tag, (580, 700), tag)
    a.boxes.append(("tag", (580 + 30, 700, 580 + tag.width - 10, 700 + tag.height - 20)))
    a.offer_band(1110)
    return a


def eb_c2():
    a = Ad("EB-C2", (226, 222, 214))
    a.d.rectangle((40, 100, 1040, 1300), fill=WHITE)
    a.im.paste(cover(photo("144_"), 1000, 440, 0.5, 0.12), (40, 100))
    a.d.ellipse((520, 82, 560, 122), fill=(90, 90, 90))
    a.text((W / 2, 570), "NOVEMBER 2026", font("bahn", 60), anchor="ma")
    gx, gy, cw, ch = 70, 660, 134, 84
    for i, dname in enumerate("SMTWTFS"):
        a.text((gx + cw * i + cw / 2, gy), dname, font("bahn-semi", 28), (120, 120, 120), anchor="ma")
    for day in range(1, 31):
        idx = day - 1  # Nov 1 2026 is a Sunday
        r, c = divmod(idx, 7)
        x, y = gx + c * cw, gy + 44 + r * ch
        a.d.rectangle((x, y, x + cw, y + ch), outline=(225, 225, 225), width=2)
        a.text((x + 12, y + 8), str(day), font("bahn-semi", 30), INK)
        if day == 25:
            a.d.ellipse((x + 2, y + 2, x + cw - 2, y + ch - 2), outline=RED, width=6)
        if day == 26:
            a.text((x + cw / 2, y + 48), "turkey", font("hand", 30), (120, 80, 40), anchor="ma")
    a.text((300, 1080), "last day for the free beanie", font("marker", 38), RED)
    arrow(a.d, (470, 1085), (520, 1046), fill=RED, w=5, head=18)
    a.text((W / 2, 1160), "Any hoodie $79 + free Player Beanie", font("bahn-semi", 34), (70, 70, 70), anchor="ma")
    return a


def eb_c3():
    a = Ad("EB-C3", (122, 92, 62))
    noise = Image.effect_noise((W, H), 22).convert("L")
    a.im = Image.composite(a.im, Image.new("RGB", (W, H), (98, 72, 48)), noise.point(lambda v: 160 + v // 3))
    a.d = ImageDraw.Draw(a.im)
    pol = Image.new("RGB", (700, 840), (252, 252, 250))
    pol.paste(cover(photo("94_"), 620, 620, 0.5, 0.2), (40, 40))
    pd = ImageDraw.Draw(pol)
    pd.text((350, 720), "the one he'll actually wear", font=font("hand", 50), fill=(30, 30, 60), anchor="mm")
    pol = pol.convert("RGBA").rotate(3, expand=True, resample=Image.BICUBIC)
    sh = Image.new("RGBA", pol.size, (0, 0, 0, 0))
    sh.paste((0, 0, 0, 110), mask=pol.getchannel("A"))
    sh = sh.filter(ImageFilter.GaussianBlur(14))
    px, py = (W - pol.width) // 2, 150
    a.im.paste(sh, (px + 10, py + 18), sh)
    a.im.paste(pol, (px, py), pol)
    a.boxes.append(("caption", (px + 60, py + 700, px + pol.width - 60, py + 780)))
    tape = Image.new("RGBA", (200, 60), (235, 230, 200, 170)).rotate(-12, expand=True)
    a.im.paste(tape, (px + 240, py - 30), tape)
    a.text((W / 2, 1080), "Free Player Beanie with any hoodie.", font("bahn", 50), WHITE, anchor="ma")
    a.text((W / 2, 1145), "$79. Ends Nov 25.", font("bahn", 50), GOLD, anchor="ma")
    return a


# ---------------------------------------------------------------- D: Playmaker vs Breakaway
def eb_d1():
    a = Ad("EB-D1")
    a.im.paste(cover(photo("176_"), W // 2, H, 0.5, 0.1), (0, 0))
    a.im.paste(cover(photo("360_"), W // 2, H, 0.5, 0.1), (W // 2, 0))
    a.d.line((W / 2, 0, W / 2, H), fill=WHITE, width=6)
    a.pill((290 - 0, 150), "PLAYMAKER", font("bahn", 52), WHITE, INK, anchor="c")
    a.pill((790, 150), "BREAKAWAY", font("bahn", 52), WHITE, INK, anchor="c")
    gradient(a.im, 900, H, a1=235)
    f = font("bahn-semi", 36)
    a.para((64, 1010), "3-piece hood. Hidden zip phone pocket. 13 colors.", f, 400, WHITE)
    a.para((W / 2 + 40, 1010), "Soft face fleece. UPF 50. 5 colors.", f, 400, WHITE)
    a.d.ellipse((W / 2 - 120, 560, W / 2 + 120, 800), fill=GOLD, outline=INK, width=6)
    a.text((W / 2, 610), "$79", font("bahn", 84), anchor="ma")
    a.text((W / 2, 705), "+ FREE", font("bahn", 40), anchor="ma")
    a.text((W / 2, 745), "BEANIE", font("bahn", 40), anchor="ma")
    a.text((W / 2, 1170), "Free Player Beanie with either one. Ends Nov 25.", font("bahn-semi", 32), GOLD, anchor="ma")
    return a


def eb_d2():
    a = Ad("EB-D2", (200, 204, 210))
    a.im.paste(cover(photo("225_"), W, H, 0.5, 0.0))
    gradient(a.im, 0, 420, a0=150, a1=0)
    a.text((70, 150), "Your phone gets", font("bahn", 92), WHITE)
    a.text((70, 245), "its own pocket.", font("bahn", 92), WHITE)
    lab = font("bahn", 40)
    b = a.pill((600, 420), "Hidden zip pocket", lab, INK, WHITE, r=14)
    arrow(a.d, (b[0] + 20, b[3]), (450, 500), INK, 6)
    b = a.pill((560, 900), "Stretch, tapered fit", lab, INK, WHITE, r=14)
    arrow(a.d, (b[0] + 40, b[1]), (500, 760), INK, 6)
    a.offer_band(1100, text="Playmaker $79  +  free Player Beanie  |  ends Nov 25")
    return a


def eb_d3():
    a = Ad("EB-D3", (24, 24, 28))
    top = cover(photo("208_"), 952, 470, 0.5, 0.5)
    bot = cover(photo("353_"), 952, 470, 0.5, 0.18)
    paste_round(a.im, top, (64, 150), 30)
    paste_round(a.im, bot, (64, 640), 30)
    a.pill((90, 172), "PLAYMAKER", font("bahn", 40), WHITE, INK)
    a.pill((90, 1030), "BREAKAWAY", font("bahn", 40), WHITE, INK)
    # poll sticker
    x0, y0, x1, y1 = 190, 520, 890, 760
    a.d.rounded_rectangle((x0, y0 + 6, x1, y1 + 6), 28, fill=(0, 0, 0))
    a.d.rounded_rectangle((x0, y0, x1, y1), 28, fill=WHITE)
    a.text((W / 2, y0 + 26), "Which one are you?", font("ui-b", 44), anchor="ma")
    a.d.rounded_rectangle((x0 + 30, y0 + 110, W / 2 - 10, y1 - 30), 20, fill=(240, 240, 242))
    a.d.rounded_rectangle((W / 2 + 10, y0 + 110, x1 - 30, y1 - 30), 20, fill=(240, 240, 242))
    a.text(((x0 + 30 + W / 2 - 10) / 2, y0 + 165), "RINK RAT", font("ui-b", 38), (60, 110, 220), anchor="mm")
    a.text(((W / 2 + 10 + x1 - 30) / 2, y0 + 165), "WEAR IT ANYWHERE", font("ui-b", 32), (230, 70, 110), anchor="mm")
    a.text((W / 2, 1150), "Same $79. Same free Player Beanie. Ends Nov 25.", font("bahn-semi", 38), WHITE, anchor="ma")
    return a


# ---------------------------------------------------------------- E: hockey family
def eb_e1():
    a = Ad("EB-E1")
    a.im.paste(cover(photo("21_"), W, H, 0.5, 0.35))
    a.text((W / 2, 150), "YOUTH IS $79 TOO.", font("bahn", 116), anchor="ma")
    gradient(a.im, 960, H, a1=220)
    a.text((W / 2, 1040), "Same hoodie. Same free beanie.", font("bahn", 56), WHITE, anchor="ma")
    a.text((W / 2, 1120), "Playmaker or Breakaway, youth and adult. Ends Nov 25.", font("bahn-semi", 34), WHITE, anchor="ma")
    return a


def eb_e2():
    a = Ad("EB-E2", (255, 255, 255))
    a.d.ellipse((64, 150, 124, 210), fill=INK)
    a.text((94, 180), "Y", font("bahn", 34), WHITE, anchor="mm")
    a.text((140, 162), "yaksports", font("ui-b", 32))
    a.text((990, 180), "•••", font("ui-b", 30), anchor="rm")
    a.im.paste(cover(photo("174_"), W, 660, 0.5, 0.28), (0, 235))
    y = 925

    def comment(user, s, y, indent=0, brand=False):
        x = 64 + indent
        a.d.ellipse((x, y, x + 56, y + 56), fill=INK if brand else (196, 204, 214))
        if brand:
            a.text((x + 28, y + 28), "Y", font("bahn", 30), WHITE, anchor="mm")
        f = font("ui", 38)
        lines = a.wrap(s, f, 1016 - x - 76)
        a.text((x + 76, y), user, font("ui-b", 32))
        for i, l in enumerate(lines):
            a.text((x + 76, y + 44 + i * 48), l, f)
        return y + 44 + len(lines) * 48 + 30

    y = comment("hockeymom_kara", "is the youth one the same price??", y)
    y = comment("yaksports", "Yep, $79 for youth or adult. And any hoodie order before Nov 25 gets a free Player Beanie.", y, 80, True)
    return a


def eb_e3():
    a = Ad("EB-E3", (238, 236, 230))
    a.im.paste(cover(photo("88_"), W, 420, 0.5, 0.5), (0, 0))
    a.d.rectangle((64, 380, 1016, 1215), fill=WHITE, outline=INK, width=4)
    a.d.rectangle((64, 380, 1016, 480), fill=INK)
    a.text((W / 2, 430), "LINEUP  |  EARLY BIRD", font("bahn", 56), WHITE, anchor="mm")
    rows = [("#", "PLAYER", "SIZE", "COLOR"), ("1", "Dad", "L", "Black"), ("2", "Mom", "M", "Ash, Breakaway"),
            ("3", "Jack", "YM", "Navy"), ("4", "Ella", "YL", "Red")]
    xs = [100, 190, 520, 650]
    y = 510
    for i, r in enumerate(rows):
        f = font("bahn", 38) if i == 0 else font("hand", 50)
        for x, s in zip(xs, r):
            a.text((x, y + (6 if i else 14)), s, f, (90, 90, 90) if i == 0 else (20, 30, 80))
        y += 92
        a.d.line((64, y - 8, 1016, y - 8), fill=(210, 210, 210), width=2)
    a.text((100, y + 20), "Every hoodie $79, youth or adult.", font("bahn-semi", 40), INK)
    a.text((100, y + 80), "Free Player Beanie with any hoodie.", font("bahn-semi", 40), INK)
    a.text((100, y + 140), "Ends Nov 25.", font("bahn", 40), RED)
    return a


BUILDERS = {f"EB-{k.upper()}": v for k, v in
            {"a1": eb_a1, "a2": eb_a2, "a3": eb_a3, "b1": eb_b1, "b2": eb_b2, "b3": eb_b3,
             "c1": eb_c1, "c2": eb_c2, "c3": eb_c3, "d1": eb_d1, "d2": eb_d2, "d3": eb_d3,
             "e1": eb_e1, "e2": eb_e2, "e3": eb_e3}.items()}

if __name__ == "__main__":
    ids = sys.argv[1:] or list(BUILDERS)
    for i in ids:
        ad = BUILDERS[i]()
        ok = ad.save()
        print(i, "ok" if ok else "CHECK")
