"""Early Black Friday v2 (Nov 5 to 25): any hoodie $79, free $30 Player Beanie with it.
Three lanes, five each: AI scene (real product pixels restored onto an AI world) / Personality / Clean deal.
Run: python -I build_eb2.py [ID ...] -> ../out/early-bird/<ID>.png"""
import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yak2 import *
from PIL import Image, ImageDraw, ImageFilter, ImageChops
random.seed(7)
OUT = os.path.join(ROOT, "ads", "out", "early-bird")
EBF = "EARLY BLACK FRIDAY"

def kicker(a, xy, color=WHITE, anchor="la", size=30):
    """the phase, said out loud, as a tracked mono label"""
    return a.text(xy, EBF, F("mono1", size), color, anchor=anchor)

# ================================================================ AI SCENE LANE
def e01():
    """6AM. The rink at dawn, giant 6AM set behind the guy in the grey Player Beanie."""
    plate, mask = scene("136_rink", zoom=1.06, fx=0.62, fy=0.35)
    a = Ad("E01"); a.im.paste(plate)
    gradient(a.im, 0, 520, color=(10, 16, 26), a0=150, a1=0)
    big = solid_text("6AM", F("anton", 560), (232, 240, 248))
    behind(a, big, (40, 70), plate, mask)
    gradient(a.im, 900, H, color=(8, 10, 14), a0=0, a1=235)
    kicker(a, (64, 960), (200, 222, 240), size=26)
    a.text((64, 1000), "FREE $30 BEANIE", F("barlow", 96), WHITE)
    a.text((64, 1090), "WITH ANY HOODIE.", F("barlow", 96), (200, 222, 240))
    a.text((64, 1182), "Hoodies $79. Get it before Black Friday. Nov 5 to 25.", F("barlow-sb", 28), (190, 200, 210))
    a.grain(5); return a

def e02():
    """Pond's open. Golden hour on the backyard rink, POND set behind him in sun-warm cream."""
    plate, mask = scene("176_pond", zoom=1.0, fx=0.5, fy=0.4)
    a = Ad("E02"); a.im.paste(plate)
    big = solid_text("POND", F("anton", 470), (255, 238, 205))
    glow = big.filter(ImageFilter.GaussianBlur(26)); a.paste(glow, (30, 70))
    behind(a, big, (30, 70), plate, mask)
    t = solid_text("is open.", F("marker", 110), (255, 205, 120)); a.paste(rotate(t, -4), (640, 600))
    kicker(a, (64, 150), (70, 40, 20))
    gradient(a.im, 980, H, color=(20, 14, 10), a0=0, a1=220)
    a.text((64, 1060), "FREE BEANIE WITH ANY HOODIE.", F("barlow", 76), (255, 238, 205))
    a.text((64, 1150), "Get it before Black Friday. Hoodies $79, Nov 5 to 25.", F("barlow-sb", 30), (230, 210, 180))
    a.grain(5); return a

def e03():
    """Stall tape. Every locker stall has a name on white tape. This one says FREE BEANIE."""
    plate, mask = scene("360_locker", zoom=1.0, fx=0.5, fy=0.5)
    a = Ad("E03"); a.im.paste(plate)
    a.im = ImageEnhance.Brightness(a.im).enhance(0.92)
    f = F("marker", 50)
    for (txt, w, ang, xy, ink) in [("EARLY BLACK FRIDAY", 470, 2, (470, 150), (20, 20, 24)),
                                    ("FREE BEANIE", 400, -2, (520, 262), (160, 20, 30)),
                                    ("W/ ANY HOODIE", 420, 1, (500, 372), (20, 20, 24))]:
        w = int(ImageDraw.Draw(Image.new("L", (1, 1))).textlength(txt, font=f)) + 70
        s = tape_strip(w, 96, ang, text=txt, f=f, ink=ink); a.paste(s, (min(xy[0], 1000 - s.width), xy[1]))
    gradient(a.im, 1040, H, color=(10, 8, 6), a0=0, a1=220)
    a.text((64, 1130), "Hoodies $79. That's a $30 beanie, free. Nov 5 to 25.", F("barlow-sb", 32), (235, 220, 200))
    a.grain(6); return a

def e04():
    """Colder in the stands. The couple on the concourse, frost type behind them."""
    plate, mask = scene("349_bleachers", zoom=0.78)
    a = Ad("E04"); a.im.paste(plate)
    gradient(a.im, 0, 600, color=(8, 14, 24), a0=170, a1=0)
    l1 = frost_text("COLDER IN", F("anton", 150)); l2 = frost_text("THE STANDS.", F("anton", 150))
    behind(a, l1, ((W - l1.width) // 2, 80), plate, mask, feather=2); behind(a, l2, ((W - l2.width) // 2, 235), plate, mask, feather=2)
    gradient(a.im, 1000, H, color=(6, 10, 18), a0=0, a1=230)
    a.text((64, 1060), "BEANIE'S FREE WITH ANY HOODIE.", F("barlow", 72), WHITE)
    a.text((64, 1148), EBF + ". Hoodies $79, Nov 5 to 25.", F("barlow-sb", 32), (180, 205, 230))
    a.grain(5); return a

def e05():
    """Youth is $79 too. The kids in the snow outside the arena (cropped above the sandals)."""
    plate, mask = scene("222_arena", zoom=1.32, fx=0.55, fy=0.18)
    a = Ad("E05"); a.im.paste(plate)
    gradient(a.im, 0, 520, color=(6, 10, 24), a0=170, a1=0)
    t1 = extrude("YOUTH IS", F("anton", 160), (255, 240, 214), (110, 70, 30), depth=14)
    t2 = extrude("$79 TOO.", F("anton", 160), (255, 205, 110), (110, 70, 30), depth=14)
    behind(a, t1, (48, 110), plate, mask); behind(a, t2, (48, 270), plate, mask)
    sn = Image.new("RGBA", (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(sn)
    for _ in range(220):
        x, y, r = random.randint(0, W), random.randint(0, H), random.choice([2, 2, 3, 4])
        sd.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, random.randint(80, 200)))
    a.paste(sn.filter(ImageFilter.GaussianBlur(1)))
    gradient(a.im, 1010, H, color=(6, 8, 18), a0=0, a1=230)
    a.text((64, 1070), "SAME FREE BEANIE. KID SIZES TOO.", F("barlow", 66), WHITE)
    a.text((64, 1150), EBF + ". Any hoodie, youth or adult, Nov 5 to 25.", F("barlow-sb", 30), (200, 210, 230))
    a.grain(5); return a

# ================================================================ PERSONALITY LANE
def e06():
    """FREE spelled in hockey tape. The tape is the type."""
    a = Ad("E06", YRED)
    n = Image.effect_noise((W, H), 30).convert("L").point(lambda v: 232 + v // 12)
    a.im = ImageChops.multiply(a.im, Image.merge("RGB", (n, n, n)))
    word = rotate(tape_word("FREE", letter_h=250, stroke_w=58), -3)
    a.paste(word, ((W - word.width) // 2, 120))
    a.text((W / 2, 460), "beanie. any hoodie. that's the deal.", F("marker", 46), CREAM, anchor="ma")
    kicker(a, (W / 2, 540), CREAM, anchor="ma", size=26)
    bean = cut("beanie_grey"); place(a, bean, 540, H, h=720, blur=40, alpha=170, feet=False)
    return a

def e07():
    """Scoreboard. HOME: HOODIE 79. GUEST: BEANIE 0."""
    a = Ad("E07", (14, 15, 18)); d = a.d
    d.rounded_rectangle((44, 120, W - 44, 1230), 28, fill=(28, 30, 36), outline=(70, 74, 84), width=6)
    def panel(x, y, w, h): d.rounded_rectangle((x, y, x + w, y + h), 14, fill=(6, 6, 8), outline=(60, 62, 70), width=3)
    def put(txt, f, color, cx, y, dot, pitch):
        L = led_text(txt, f, color=color, dot=dot, pitch=pitch); a.paste(L, (int(cx - L.width / 2), y)); return L
    panel(84, 150, 912, 150); put(EBF, F("anton", 96), (255, 215, 90), W / 2, 168, 4, 5)
    panel(84, 330, 440, 470); panel(556, 330, 440, 470)
    for cx, word, num in ((304, "HOODIE", "79"), (776, "BEANIE", "0")):
        put(word, F("anton", 110), (255, 215, 90), cx, 350, 5, 6)
        put(num, F("anton", 290), (255, 70, 50), cx, 480, 8, 10)
    panel(84, 830, 912, 360); put("BEANIE'S", F("anton", 140), (120, 230, 120), W / 2, 850, 5, 7); put("ON US.", F("anton", 140), (120, 230, 120), W / 2, 1010, 5, 7)
    return a

def e08():
    """The game sheet. Penalty box, Early Black Friday edition."""
    a = Ad("E08", (238, 236, 228)); d = a.d
    paper = (250, 249, 244); d.rectangle((60, 120, W - 60, 1230), fill=paper, outline=(40, 40, 40), width=3)
    a.text((W / 2, 150), "OFFICIAL GAME SHEET", F("bahn", 44), INK, anchor="ma")
    a.text((W / 2, 205), "HOME: THE HERD    VISITOR: FULL PRICE", F("mono-b", 26), (60, 60, 60), anchor="ma")
    d.line((60, 250, W - 60, 250), fill=(40, 40, 40), width=3)
    cols = [(80, "PER"), (170, "NO."), (260, "OFFENCE"), (790, "MIN")]
    for x, t in cols: a.text((x, 270), t, F("mono-b", 24), (90, 90, 90))
    d.line((60, 308, W - 60, 308), fill=(40, 40, 40), width=2)
    rows = [("1", "12", "too many sweaters in the cart", "2"), ("1", "4", "hoodie without a beanie", "2"), ("2", "79", "paying for your own lid", "5"), ("3", "--", "waiting till Black Friday", "10")]
    y = 330
    for p, n, o, m in rows:
        for x, t in ((95, p), (180, n), (270, o), (800, m)): a.text((x, y), t, F("caveat", 48, 700), (20, 30, 120))
        d.line((60, y + 66, W - 60, y + 66), fill=(200, 200, 196), width=2); y += 84
    stamp = Image.new("RGBA", (760, 300), (0, 0, 0, 0)); sd = ImageDraw.Draw(stamp)
    sd.rounded_rectangle((10, 10, 750, 290), 22, outline=YRED + (230,), width=10)
    sd.text((380, 95), "FREE BEANIE", font=F("anton", 110), fill=YRED + (230,), anchor="mm")
    sd.text((380, 210), "WITH ANY HOODIE", font=F("anton", 76), fill=YRED + (230,), anchor="mm")
    n = Image.effect_noise(stamp.size, 80).convert("L").point(lambda v: 255 if v > 70 else 0)
    stamp.putalpha(ImageChops.multiply(stamp.split()[3], n)); stamp = rotate(stamp, -8)
    a.paste(stamp, ((W - stamp.width) // 2, 700)); a.boxes.append(("stamp", (180, 700, 900, 1060)))
    a.text((W / 2, 1110), EBF + "  |  HOODIES $79  |  NOV 5 TO 25", F("mono-b", 26), INK, anchor="ma")
    a.text((W / 2, 1160), "Referee: the yak", F("caveat", 40, 700), (20, 30, 120), anchor="ma")
    return a

def e09():
    """The group chat is named Safety Meeting (after the lid)."""
    a = Ad("E09", (255, 255, 255)); d = a.d
    d.rectangle((0, 0, W, 300), fill=(247, 247, 249)); d.line((0, 300, W, 300), fill=(220, 220, 224), width=2)
    for i, c in enumerate([(200, 60, 60), (60, 120, 200), (90, 160, 90)]): d.ellipse((470 + i * 46, 130, 540 + i * 46, 200), fill=c)
    a.text((W / 2, 240), "Safety Meeting", sf("Semibold", 34), INK, anchor="mm")
    a.text((W / 2, 282), "4 people", sf("Regular", 24), (140, 140, 145), anchor="mm")
    def bub(y, who, s, me=False):
        f = sf("Regular", 36); lines = a.wrap(s, f, 640); h = len(lines) * 46 + 30
        w_ = max(d.textlength(l, font=f) for l in lines) + 48; x0 = W - 64 - w_ if me else 64
        if not me and who: a.text((x0 + 14, y), who, sf("Regular", 24), (140, 140, 145)); y += 32
        d.rounded_rectangle((x0, y, x0 + w_, y + h), 28, fill=(0, 122, 255) if me else (233, 233, 235)); yy = y + 15
        for l in lines: a.text((x0 + 24, yy), l, f, WHITE if me else INK); yy += 46
        return y + h + 14
    y = 320
    y = bub(y, "Deano", "yak's got early black friday going. free beanie with any hoodie")
    y = bub(y, "Tanner", "like a $30 beanie?")
    y = bub(y, None, "ordered 2 hoodies. don't tell Steph", me=True)
    y = bub(y, "Mike", "already told her")
    pic = cover(photo("34_"), 460, 300, 0.5, 0.05); mm = Image.new("L", pic.size, 0); ImageDraw.Draw(mm).rounded_rectangle((0, 0, 459, 299), 24, fill=255)
    a.im.paste(pic, (64, y), mm); y += 314
    y = bub(y, "Mike", "fine. that's a good lid")
    return a

def e10():
    """Terrible teeth. Amazing flow. The yak line, in ice-blue 3D type."""
    a = Ad("E10", (18, 22, 30))
    n = Image.effect_noise((W, H), 24).convert("L").point(lambda v: 225 + v // 8); a.im = ImageChops.multiply(a.im, Image.merge("RGB", (n, n, n)))
    t1 = extrude("TERRIBLE", F("anton", 200), ICE, (40, 80, 110), depth=20); a.paste(t1, ((W - t1.width) // 2, 100))
    t2 = extrude("TEETH.", F("anton", 200), ICE, (40, 80, 110), depth=20); a.paste(t2, ((W - t2.width) // 2, 300))
    guy = cut("34"); place(a, guy, 560, 1350, h=820, blur=36, alpha=150, feet=False)
    t3 = extrude("AMAZING", F("anton", 140), WHITE, (60, 60, 70), depth=14); a.paste(t3, (40, 640))
    t4 = extrude("FLOW.", F("anton", 140), GOLD, (110, 80, 20), depth=14); a.paste(t4, (W - 40 - t4.width, 790))
    gradient(a.im, 1050, H, color=(10, 12, 18), a0=0, a1=230)
    a.text((W / 2, 1110), "FREE BEANIE WITH ANY HOODIE.", F("barlow", 64), WHITE, anchor="ma")
    a.text((W / 2, 1180), EBF + "  |  NOV 5 TO 25", F("mono1", 24), ICE, anchor="ma")
    return a

# ================================================================ CLEAN DEAL LANE
def e11():
    """Primo-clean. Red Playmaker and the grey beanie on warm grey. Two lines, nothing else."""
    a = Ad("E11", (224, 221, 215))
    hood = cut("pm_Playmaker_Hoodie_Red"); place(a, hood, 330, H, h=880, blur=40, alpha=110, feet=False)
    bean = cut("beanie_grey"); place(a, bean, 820, H, h=600, blur=30, alpha=110, feet=False)
    kicker(a, (64, 140), (110, 30, 40), size=24)
    a.text((64, 180), "ANY HOODIE.", F("barlow", 132), INK)
    a.text((64, 300), "FREE BEANIE.", F("barlow", 132), YRED)
    a.text((64, 450), "PLAYMAKER OR BREAKAWAY $79  /  PLAYER BEANIE $0", F("mono-b", 24), (70, 70, 70))
    return a

def e12():
    """The rack. 13 colors, 1 free beanie."""
    a = Ad("E12"); a.im.paste(cover(photo("88_"), W, 960, 0.5, 0.5))
    a.d.rectangle((0, 960, W, H), fill=(246, 245, 242))
    kicker(a, (64, 995), (140, 40, 50), size=24)
    a.text((64, 1030), "13 COLORS. 1 FREE BEANIE.", F("barlow", 88), INK)
    a.text((64, 1135), "Any hoodie, $79. The $30 Player Beanie rides along free. Nov 5 to 25.", F("barlow-sb", 28), (90, 90, 90))
    return a

def e13():
    """ON US. The white Player Beanie, enormous, on maroon."""
    a = Ad("E13", MAROON)
    a.text((W / 2, 140), "ON US.", F("barlow", 230), WHITE, anchor="ma")
    a.text((W / 2, 380), "$30 BEANIE. FREE WITH ANY HOODIE.", F("barlow", 60), WHITE, anchor="ma")
    a.text((W / 2, 460), EBF + "  |  NOV 5 TO 25", F("mono1", 24), (235, 200, 205), anchor="ma")
    bean = cut("beanie_white"); place(a, bean, 540, H, h=800, blur=50, alpha=150, feet=False)
    return a

def e14():
    """Playmaker | Breakaway. Pick one. Beanie either way."""
    a = Ad("E14", (246, 246, 244))
    a.d.line((W / 2, 260, W / 2, 980), fill=(205, 205, 200), width=2)
    band = True
    pm = cut("pm_Playmaker_Hoodie_RoyalBlue"); place(a, pm, 290, 980, h=700, blur=40, alpha=90, feet=False)
    ba = cut("ba_Breakaway_Hoodie_Sand"); place(a, ba, 790, 980, h=700, blur=40, alpha=90, feet=False)
    kicker(a, (W / 2, 140), (120, 30, 40), anchor="ma", size=24)
    a.text((290, 190), "PLAYMAKER", F("bebas", 58), INK, anchor="ma"); a.text((790, 190), "BREAKAWAY", F("bebas", 58), INK, anchor="ma")
    a.d.rectangle((0, 980, W, H), fill=INK)
    a.text((W / 2, 1030), "PICK ONE. BEANIE EITHER WAY.", F("barlow", 82), WHITE, anchor="ma")
    a.text((W / 2, 1130), "Both $79. Free $30 Player Beanie with either. Nov 5 to 25.", F("barlow-sb", 30), (255, 140, 150), anchor="ma")
    return a

def e15():
    """Swing tag the size of a poster, hanging off the navy Playmaker."""
    a = Ad("E15", (250, 249, 246))
    guy = cut("238"); place(a, guy, 400, 1350, h=1220, blur=40, alpha=80, feet=False)
    tag = Image.new("RGBA", (500, 660), (0, 0, 0, 0)); td = ImageDraw.Draw(tag)
    td.polygon([(0, 70), (70, 0), (500, 0), (500, 660), (0, 660)], fill=(214, 186, 150, 255))
    td.ellipse((30, 100, 70, 140), fill=(120, 95, 70, 255)); td.ellipse((36, 106, 64, 134), fill=(250, 249, 246, 255))
    td.text((250, 120), "EARLY BLACK FRIDAY", font=F("mono-b", 26), fill=(80, 60, 40), anchor="mm")
    td.text((250, 250), "$79", font=F("barlow", 190), fill=INK, anchor="mm")
    td.text((250, 390), "+ FREE $30", font=F("barlow", 70), fill=YRED, anchor="mm")
    td.text((250, 460), "BEANIE", font=F("barlow", 70), fill=YRED, anchor="mm")
    td.line((40, 520, 460, 520), fill=(120, 95, 70, 255), width=3)
    td.text((250, 570), "any hoodie. nov 5 to 25.", font=F("type", 32), fill=(60, 50, 40), anchor="mm")
    tag = rotate(tag, -7); sh, dx, dy = shadow_of(tag, blur=24, alpha=120, dx=8, dy=18)
    a.paste(sh, (440 + dx, 420 + dy)); a.paste(tag, (440, 420))
    a.d.line((488, 460, 610, 0), fill=(150, 150, 150), width=4)
    a.boxes.append(("tag", (460, 430, 1010, 1150)))
    return a

ALL = [e01, e02, e03, e04, e05, e06, e07, e08, e09, e10, e11, e12, e13, e14, e15]
LANE = {**{"E%02d" % i: "AI scene" for i in range(1, 6)}, **{"E%02d" % i: "Personality" for i in range(6, 11)}, **{"E%02d" % i: "Clean deal" for i in range(11, 16)}}
if __name__ == "__main__":
    want = [w.upper() for w in sys.argv[1:]]
    for fn in ALL:
        if want and fn.__name__.upper() not in want: continue
        try: a = fn(); a.save(OUT); print("ok", a.id)
        except Exception as e: print("FAIL", fn.__name__, e)
