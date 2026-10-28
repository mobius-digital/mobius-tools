"""Round 3 additions (Oct 29 re-audit): 11 new Early Black Friday, 4 new Black Friday.
Bar: deal at a glance, phase named big, the lettering is the idea.
Run: python -I build_r3.py [ID ...]"""
import os, sys, random, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yak2 import *
from yakads import arrow
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
random.seed(29)
OE = os.path.join(ROOT, "ads", "out", "early-bird"); OB = os.path.join(ROOT, "ads", "out", "black-friday")
EBF, BF = "EARLY BLACK FRIDAY", "BLACK FRIDAY"
OFFER = "FREE $30 BEANIE WITH ANY HOODIE"
NAVY = (18, 34, 66)

# ---------------------------------------------------------------- textures
def knit(w, h, base=(150, 153, 158)):
    """3x1 rib knit: vertical ribs with stitch V's"""
    im = Image.new("RGB", (w, h), base); px = ImageDraw.Draw(im)
    rib = 22
    for x in range(0, w, rib):
        for i in range(rib):
            t = i / rib; v = 0.62 + 0.5 * math.sin(math.pi * t) ** 0.8
            px.line((x + i, 0, x + i, h), fill=tuple(int(c * v) for c in base))
    st = Image.new("L", (w, h), 0); sd = ImageDraw.Draw(st)
    for y in range(0, h, 12):
        for x in range(0, w, rib):
            sd.line((x + 4, y, x + rib // 2, y + 8), fill=90, width=2); sd.line((x + rib - 4, y, x + rib // 2, y + 8), fill=90, width=2)
    im = ImageChops.subtract(im, Image.merge("RGB", (st, st, st)).filter(ImageFilter.GaussianBlur(0.8)))
    n = Image.effect_noise((w, h), 18).convert("L").point(lambda v: 225 + v // 8)
    return ImageChops.multiply(im, Image.merge("RGB", (n, n, n)))

def ice(w, h):
    im = Image.new("RGB", (w, h), (226, 238, 245)); d = ImageDraw.Draw(im, "RGBA")
    for _ in range(140):
        cx, cy, r = random.randint(-300, w + 300), random.randint(-300, h + 300), random.randint(200, 900)
        a0 = random.randint(0, 360); d.arc((cx - r, cy - r, cx + r, cy + r), a0, a0 + random.randint(15, 60), fill=(255, 255, 255, random.randint(60, 150)), width=random.choice([1, 2, 3]))
    for _ in range(60):
        cx, cy, r = random.randint(-300, w + 300), random.randint(-300, h + 300), random.randint(200, 900)
        a0 = random.randint(0, 360); d.arc((cx - r, cy - r, cx + r, cy + r), a0, a0 + random.randint(10, 40), fill=(150, 175, 195, random.randint(40, 90)), width=1)
    n = Image.effect_noise((w, h), 26).convert("L").point(lambda v: 228 + v // 10)
    return ImageChops.multiply(im, Image.merge("RGB", (n, n, n))).filter(ImageFilter.GaussianBlur(0.6))

def carve(base, s, f, xy, fill=(160, 188, 208), anchor_center=False):
    """letters cut into ice: dark floor, inner shadow, bright lip"""
    m = text_mask(s, f, pad=30); x, y = xy
    if anchor_center: x = int(x - m.width / 2)
    floor = Image.new("RGBA", m.size, fill + (255,)); floor.putalpha(m)
    sh = ImageChops.subtract(m, ImageChops.offset(m, 7, 7)).filter(ImageFilter.GaussianBlur(3))
    shadow = Image.new("RGBA", m.size, (70, 95, 120, 255)); shadow.putalpha(sh.point(lambda v: min(255, v * 2)))
    lip = ImageChops.subtract(m, ImageChops.offset(m, -4, -4)).filter(ImageFilter.GaussianBlur(1.5))
    hi = Image.new("RGBA", m.size, (255, 255, 255, 255)); hi.putalpha(lip.point(lambda v: min(255, v * 2)))
    base.paste(floor, (x, y), floor); base.paste(shadow, (x, y), shadow); base.paste(hi, (x - 2, y - 2), hi)
    return (x, y, x + m.width, y + m.height)

def textured_text(s, f, tex, pad=30, shadow=True):
    m = text_mask(s, f, pad=pad); t = cover(tex, m.width, m.height)
    out = Image.new("RGBA", m.size, (0, 0, 0, 0)); out.paste(t, (0, 0), m)
    edge = ImageChops.subtract(m, ImageChops.offset(m, 3, 3)); hl = Image.new("RGBA", m.size, (255, 255, 255, 255)); hl.putalpha(edge.point(lambda v: v // 3))
    out.alpha_composite(hl)
    if shadow:
        sh = Image.new("RGBA", (m.width + 40, m.height + 40), (0, 0, 0, 0)); sm = Image.new("RGBA", m.size, (0, 0, 0, 170)); sm.putalpha(m.point(lambda v: v * 170 // 255))
        sh.paste(sm, (14, 22), sm); sh = sh.filter(ImageFilter.GaussianBlur(14)); sh.alpha_composite(out, (0, 0)); return sh
    return out

def fabric(color, w=W, h=H, amt=34):
    im = Image.new("RGB", (w, h), color); n = Image.effect_noise((w, h), amt).convert("L").point(lambda v: 220 + v // 7)
    im = ImageChops.multiply(im, Image.merge("RGB", (n, n, n))); d = ImageDraw.Draw(im, "RGBA")
    for i in range(-h, w, 6): d.line((i, 0, i + h, h), fill=(255, 255, 255, 10), width=2)
    return im

def fleece_from_photo():
    ph = photo("136_"); w, h = ph.size
    return ph.crop((int(w * .34), int(h * .48), int(w * .62), int(h * .66))).resize((900, 600), Image.LANCZOS)

def ph(a, xy, color, size=92, anchor="la", text=EBF):
    return a.text(xy, text, F("anton", size), color, anchor=anchor)

# ================================================================ EARLY BLACK FRIDAY: NEW
def e16():
    """FREE knitted out of the beanie's own 3x1 rib."""
    a = Ad("E16", MAROON); a.im = fabric(MAROON)
    t = textured_text("FREE", F("anton", 430), knit(900, 600)); a.paste(t, ((W - t.width) // 2, 70))
    ph(a, (W / 2, 560), CREAM, 92, "ma")
    a.text((W / 2, 685), "$30 BEANIE. ANY HOODIE.", F("barlow", 70), WHITE, anchor="ma")
    place(a, cut("beanie_grey"), 540, H, h=560, blur=40, alpha=170, feet=False)
    return a

def e17():
    """$109 taped over. Hockey tape, marker, $79."""
    a = Ad("E17", (240, 237, 230))
    ph(a, (64, 120), YRED, 92)
    a.text((W / 2, 220), "$109", F("anton", 300), (150, 150, 150), anchor="ma")
    s = tape_strip(700, 60, -12, color=(200, 20, 40)); a.paste(s, ((W - s.width) // 2, 300))
    s2 = tape_strip(520, 150, 4, text="$79", f=F("marker", 130), ink=(20, 20, 24)); a.paste(s2, ((W - s2.width) // 2, 500)); a.boxes.append(("tape", (260, 500, 820, 680)))
    a.text((W / 2, 700), "HOODIE + $30 BEANIE. YOU PAY $79.", F("barlow", 60), INK, anchor="ma")
    place(a, cut("pm_Playmaker_Hoodie_Red"), 330, H, h=500, blur=30, alpha=110, feet=False)
    place(a, cut("beanie_grey"), 780, H, h=430, blur=30, alpha=110, feet=False)
    return a

def e18():
    """FREE BEANIE carved into fresh ice."""
    a = Ad("E18"); a.im = ice(W, H)
    ph(a, (W / 2, 120), NAVY, 96, "ma")
    carve(a.im, "FREE", F("anton", 360), (W / 2, 250), anchor_center=True)
    carve(a.im, "BEANIE", F("anton", 300), (W / 2, 640), anchor_center=True)
    a.boxes.append(("carve", (120, 250, 960, 1000)))
    a.text((W / 2, 1060), "WITH ANY $79 HOODIE", F("barlow", 76), NAVY, anchor="ma")
    a.text((W / 2, 1160), "Player Beanie, a $30 lid. Nov 5 to 25.", F("barlow-sb", 34), (60, 80, 110), anchor="ma")
    return a

def e19():
    """Jersey lettering: tackle twill FREE BEANIE on maroon fleece."""
    a = Ad("E19"); a.im = fabric(MAROON)
    t0 = twill(EBF, F("anton", 84), WHITE, GOLD, INK, w1=5, w2=5); a.paste(t0, ((W - t0.width) // 2, 110))
    t1 = twill("FREE", F("ops", 330), WHITE, GOLD, INK, w1=12, w2=12); a.paste(t1, ((W - t1.width) // 2, 270))
    t2 = twill("BEANIE", F("ops", 230), WHITE, GOLD, INK, w1=10, w2=10); a.paste(t2, ((W - t2.width) // 2, 640))
    a.text((W / 2, 1000), "WITH ANY $79 HOODIE", F("barlow", 80), CREAM, anchor="ma")
    a.text((W / 2, 1110), "The $30 Player Beanie rides free. Nov 5 to 25.", F("barlow-sb", 34), (235, 205, 210), anchor="ma")
    a.boxes.append(("twill", (60, 110, 1020, 980)))
    return a

def e20():
    """The early yak gets the beanie."""
    a = Ad("E20", (214, 232, 244))
    n = Image.effect_noise((W, H), 20).convert("L").point(lambda v: 236 + v // 14); a.im = ImageChops.multiply(a.im, Image.merge("RGB", (n, n, n)))
    ph(a, (64, 115), YRED, 84)
    a.text((64, 225), "THE EARLY YAK", F("anton", 150), NAVY)
    a.text((64, 380), "GETS THE", F("anton", 150), NAVY)
    a.text((64, 535), "FREE BEANIE.", F("anton", 150), YRED)
    a.text((64, 715), "Any $79 hoodie. $30 Player Beanie free. Nov 5 to 25.", F("barlow-sb", 34), (50, 60, 80))
    place(a, cut("beanie_white"), 760, H, h=560, blur=40, alpha=110, feet=False)
    return a

def e21():
    """Last call. Free beanie ends Nov 25."""
    a = Ad("E21", (14, 14, 16))
    ph(a, (W / 2, 120), GOLD, 96, "ma")
    a.text((W / 2, 220), "LAST", F("anton", 250), WHITE, anchor="ma"); a.text((W / 2, 460), "CALL.", F("anton", 250), YRED, anchor="ma")
    a.text((W / 2, 830), "FREE BEANIE ENDS NOV 25", F("barlow", 74), WHITE, anchor="ma")
    a.text((W / 2, 925), "Any $79 hoodie gets the $30 Player Beanie till Wednesday night.", F("barlow-sb", 32), (190, 190, 195), anchor="ma")
    place(a, cut("beanie_grey"), 540, H, h=320, blur=30, alpha=150, feet=False)
    return a

def e22():
    """Order confirmation email. Player Beanie $30, then FREE."""
    a = Ad("E22", (255, 255, 255)); d = a.d
    ph(a, (64, 120), YRED, 80)
    a.text((64, 225), "Your Yak order: the beanie's on us", sf("Semibold", 40), INK)
    d.ellipse((64, 300, 136, 372), fill=YRED); a.text((100, 336), "Y", sf("Bold", 38), WHITE, anchor="mm")
    a.text((156, 300), "Yak Sports", sf("Semibold", 32), INK); a.text((156, 342), "orders@yaksports.com", sf("Regular", 26), (130, 130, 135)); a.text((W - 64, 304), "Nov 6", sf("Regular", 26), (130, 130, 135), anchor="ra")
    d.line((64, 400, W - 64, 400), fill=(232, 232, 234), width=2)
    rows = [("136", "Playmaker Hoodie", "Maroon / L", "$79.00", None), ("beanie_grey", "Player Beanie", "Grey", "$30.00", "FREE")]
    y = 430
    for c, name, var, price, free in rows:
        d.rounded_rectangle((64, y, 244, y + 180), 16, fill=(244, 244, 246))
        th = trim(cut(c)); th = fit_h(th, 170)
        if th.width > 170: th = th.resize((170, int(th.height * 170 / th.width)))
        a.paste(th, (154 - th.width // 2, y + 180 - th.height))
        a.text((280, y + 40), name, sf("Semibold", 38), INK); a.text((280, y + 95), var, sf("Regular", 30), (130, 130, 135))
        if free:
            bb = a.text((W - 64, y + 30), price, sf("Regular", 32), (150, 150, 155), anchor="ra"); d.line((bb[0], (bb[1] + bb[3]) / 2, bb[2], (bb[1] + bb[3]) / 2), fill=(150, 150, 155), width=3)
            a.text((W - 64, y + 80), free, sf("Bold", 44), (30, 140, 70), anchor="ra")
        else: a.text((W - 64, y + 40), price, sf("Semibold", 38), INK, anchor="ra")
        y += 210
    d.line((64, y + 10, W - 64, y + 10), fill=(232, 232, 234), width=2)
    a.text((64, y + 40), "Early Black Friday", sf("Semibold", 34), (30, 140, 70)); a.text((W - 64, y + 40), "-$30.00", sf("Semibold", 34), (30, 140, 70), anchor="ra")
    a.text((64, y + 110), "Total", sf("Bold", 52), INK); a.text((W - 64, y + 110), "$79.00", sf("Bold", 52), INK, anchor="ra")
    d.rounded_rectangle((64, 1100, W - 64, 1200), 50, fill=INK); a.text((W / 2, 1150), OFFER.title().replace("$30", "$30"), sf("Semibold", 34), WHITE, anchor="mm")
    return a

def e23():
    """Lock screen at 6:02am. The notification is the deal."""
    plate, _ = scene("34_nightrink", zoom=1.0, fx=0.5, fy=0.3)
    a = Ad("E23"); a.im.paste(ImageEnhance.Brightness(plate.filter(ImageFilter.GaussianBlur(3))).enhance(0.62))
    a.text((W / 2, 150), "Thursday, November 5", sf("Semibold", 40), WHITE, anchor="ma")
    a.text((W / 2, 200), "6:02", sf("Bold", 230), WHITE, anchor="ma")
    def note(y, app, when, title, body, ic):
        card = Image.new("RGBA", (952, 230), (0, 0, 0, 0)); cd = ImageDraw.Draw(card)
        cd.rounded_rectangle((0, 0, 951, 229), 40, fill=(245, 245, 247, 225))
        cd.rounded_rectangle((28, 30, 98, 100), 18, fill=ic + (255,)); cd.text((63, 65), app[0], font=sf("Bold", 40), fill=(255, 255, 255), anchor="mm")
        cd.text((120, 34), app.upper(), font=sf("Semibold", 26), fill=(110, 110, 115)); cd.text((924, 34), when, font=sf("Regular", 26), fill=(110, 110, 115), anchor="ra")
        cd.text((120, 76), title, font=sf("Semibold", 36), fill=INK)
        for i, ln in enumerate(a.wrap(body, sf("Regular", 32), 780)[:2]): cd.text((120, 124 + i * 42), ln, font=sf("Regular", 32), fill=(40, 40, 45))
        a.paste(card, (64, y)); a.boxes.append((title, (64, y, 1016, y + 230)))
    note(560, "Yak Sports", "now", "Early Black Friday is live", "Free $30 Player Beanie with any hoodie. Nov 5 to 25.", YRED)
    note(810, "Mom", "2m ago", "Mom", "did you order the hoodie yet. it comes with a free hat", (60, 160, 90))
    a.text((W / 2, 1110), OFFER, F("barlow", 62), WHITE, anchor="ma")
    return a

def e24():
    """Night rink, fire pit, string lights. EARLY BLACK FRIDAY set behind him."""
    plate, mask = scene("34_nightrink", zoom=0.86)
    a = Ad("E24"); a.im.paste(plate)
    gradient(a.im, 0, 560, color=(6, 10, 22), a0=170, a1=0)
    l1 = solid_text("EARLY BLACK", F("anton", 170), (255, 232, 190)); l2 = solid_text("FRIDAY", F("anton", 170), (255, 232, 190))
    for L, y in ((l1, 100), (l2, 280)):
        a.paste(L.filter(ImageFilter.GaussianBlur(18)), ((W - L.width) // 2, y)); behind(a, L, ((W - L.width) // 2, y), plate, mask)
    gradient(a.im, 960, H, color=(8, 8, 14), a0=0, a1=240)
    a.text((64, 1030), OFFER, F("barlow", 70), WHITE)
    a.text((64, 1120), "Hoodies $79. Nov 5 to 25.", F("barlow-sb", 32), (230, 210, 180))
    a.grain(5); return a

def e25():
    """Arena lot at dawn. FREE BEANIE behind him, pink sky."""
    plate, mask = scene("163_lot", zoom=0.86)
    a = Ad("E25"); a.im.paste(plate)
    l1 = solid_text("FREE", F("anton", 300), (255, 240, 225)); l2 = solid_text("BEANIE.", F("anton", 200), (255, 240, 225))
    behind(a, l1, ((W - l1.width) // 2, 70), plate, mask); behind(a, l2, ((W - l2.width) // 2, 350), plate, mask)
    gradient(a.im, 900, H, color=(10, 10, 20), a0=0, a1=240)
    ph(a, (64, 960), (255, 200, 190), 100)
    a.text((64, 1090), "WITH ANY $79 HOODIE. NOV 5 TO 25.", F("barlow", 60), WHITE)
    a.grain(5); return a

def e26():
    """Protect the flow."""
    a = Ad("E26", (30, 36, 48))
    n = Image.effect_noise((W, H), 22).convert("L").point(lambda v: 228 + v // 9); a.im = ImageChops.multiply(a.im, Image.merge("RGB", (n, n, n)))
    ph(a, (64, 115), GOLD, 84)
    a.text((64, 220), "PROTECT", F("anton", 190), WHITE); a.text((64, 405), "THE FLOW.", F("anton", 190), GOLD)
    a.text((64, 660), OFFER, F("barlow", 58), WHITE)
    a.text((64, 735), "Yaks have terrible teeth and amazing flow. Cover it. Nov 5 to 25.", F("barlow-sb", 30), (190, 195, 205))
    place(a, cut("beanie_white"), 700, H, h=520, blur=40, alpha=150, feet=False)
    t = solid_text("flow, protected", F("marker", 48), (255, 215, 120)); a.paste(rotate(t, 8), (80, 930))
    arrow(a.d, (420, 960), (600, 880), fill=(255, 215, 120), w=6, head=22)
    return a

# ================================================================ BLACK FRIDAY: NEW
def b21():
    """$129 built out of hockey tape."""
    a = Ad("B21", (18, 24, 40))
    n = Image.effect_noise((W, H), 22).convert("L").point(lambda v: 228 + v // 9); a.im = ImageChops.multiply(a.im, Image.merge("RGB", (n, n, n)))
    a.text((W / 2, 115), BF, F("anton", 130), WHITE, anchor="ma")
    w1 = rotate(tape_word("2 FOR", letter_h=150, stroke_w=40), -2); a.paste(w1, ((W - w1.width) // 2, 300))
    w2 = rotate(tape_word("$129", letter_h=270, stroke_w=62), 2); a.paste(w2, ((W - w2.width) // 2, 540))
    a.boxes.append(("tape", (80, 300, 1000, 960)))
    a.text((W / 2, 1010), "ANY 2 HOODIES OR JOGGERS", F("barlow", 72), WHITE, anchor="ma")
    a.text((W / 2, 1110), "Or any 3 for $179. Nov 27 to 30.", F("barlow-sb", 36), (190, 200, 220), anchor="ma")
    return a

def b22():
    """2 FOR $129 cut out of the real Playmaker fleece."""
    a = Ad("B22", (240, 236, 228))
    tex = fleece_from_photo()
    a.text((64, 115), BF, F("anton", 120), INK)
    t1 = textured_text("2 FOR", F("anton", 260), tex); a.paste(t1, (40, 230))
    t2 = textured_text("$129", F("anton", 420), tex); a.paste(t2, (40, 470))
    a.boxes.append(("fleece", (60, 230, 1000, 1000)))
    a.text((64, 1040), "ANY 2 HOODIES OR JOGGERS.", F("barlow", 70), INK)
    a.text((64, 1130), "Any 3 for $179. Youth or adult. Nov 27 to 30.", F("barlow-sb", 34), (90, 90, 90))
    return a

def b23():
    """BLACK FRIDAY carved into the ice."""
    a = Ad("B23"); a.im = ice(W, H)
    carve(a.im, "BLACK", F("anton", 270), (W / 2, 120), anchor_center=True)
    carve(a.im, "FRIDAY", F("anton", 270), (W / 2, 420), anchor_center=True)
    a.boxes.append(("carve", (120, 120, 960, 760)))
    a.text((W / 2, 830), "2 FOR $129", F("anton", 140), NAVY, anchor="ma")
    a.text((W / 2, 990), "3 FOR $179", F("anton", 140), YRED, anchor="ma")
    a.text((W / 2, 1160), "Any hoodies or joggers. Nov 27 to 30.", F("barlow-sb", 36), (60, 80, 110), anchor="ma")
    return a

def b24():
    """Thermal receipt. Three hoodies, $237, HAT TRICK $179, you saved $58."""
    a = Ad("B24", (34, 36, 40)); d = a.d
    x0, x1 = 170, 910; paper = (250, 249, 245)
    d.rectangle((x0, 110, x1, 1200), fill=paper)
    for i in range(int((x1 - x0) / 20)):
        xx = x0 + i * 20; d.polygon([(xx, 1200), (xx + 10, 1216), (xx + 20, 1200)], fill=paper)
    m, mb = F("mono", 38), F("mono-b", 40)
    a.text((W / 2, 140), "YAK SPORTS", F("mono-b", 46), INK, anchor="ma")
    a.text((W / 2, 205), BF, F("anton", 110), INK, anchor="ma")
    y = 350; a.text((210, y), "-" * 30, m); y += 54
    for l_, r_ in [("PLAYMAKER HOODIE", "79.00"), ("YOUTH PLAYMAKER", "79.00"), ("BREAKAWAY JOGGER", "99.00")]:
        a.text((210, y), l_, m); a.text((870, y), r_, m, anchor="ra"); y += 58
    a.text((210, y), "-" * 30, m); y += 54
    a.text((210, y), "SUBTOTAL", m); a.text((870, y), "257.00", m, anchor="ra"); y += 58
    a.text((210, y), "HAT TRICK (ANY 3)", mb); a.text((870, y), "-78.00", mb, anchor="ra"); y += 70
    a.text((210, y), "TOTAL", F("mono-b", 56)); a.text((870, y), "179.00", F("mono-b", 56), anchor="ra"); y += 110
    a.text((W / 2, y), "YOU SAVED $78", F("anton", 96), YRED, anchor="ma"); y += 130
    a.text((W / 2, y), "ANY 2 $129  /  ANY 3 $179", F("mono-b", 34), INK, anchor="ma"); y += 50
    a.text((W / 2, y), "NOV 27 TO 30", F("mono-b", 34), INK, anchor="ma")
    return a

NEW_EB = [e16, e17, e18, e19, e20, e21, e22, e23, e24, e25, e26]; NEW_BF = [b21, b22, b23, b24]
if __name__ == "__main__":
    want = [w.upper() for w in sys.argv[1:]]
    for fns, out in ((NEW_EB, OE), (NEW_BF, OB)):
        for fn in fns:
            if want and fn.__name__.upper() not in want: continue
            try: a = fn(); a.save(out); print("ok", a.id)
            except Exception as e: print("FAIL", fn.__name__, repr(e))
