"""Order by Christmas v2 (Dec 7 to 16, full price, order by Dec 17) and 2027 lids tease v2 (Dec 29 to Jan 5, list signup).
Christmas lanes: AI scene 4 / Personality 3 / Clean deal 3. Tease: AI scene 1 / Personality 2 / Clean 2.
Run: python -I build_xt2.py [ID ...]"""
import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yak2 import *
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
random.seed(23)
OX = os.path.join(ROOT, "ads", "out", "christmas"); OT = os.path.join(ROOT, "ads", "out", "tease-2027")
PINE = (22, 58, 44); CRANBERRY = (150, 24, 40)

def blur(img, r=24): return img.filter(ImageFilter.GaussianBlur(r))

# ================================================================ CHRISTMAS: AI SCENE
def x01():
    """Christmas morning. The kids by the tree."""
    plate, mask = scene("174_tree", zoom=1.2, fx=0.5, fy=0.1)
    a = Ad("X01"); a.im.paste(plate)
    gradient(a.im, 0, 520, color=(30, 14, 6), a0=170, a1=0)
    gradient(a.im, 900, H, color=(20, 10, 6), a0=0, a1=240)
    a.text((64, 950), "UNDER THE TREE.", F("anton", 80), (255, 220, 160))
    a.text((64, 1040), "ORDER BY DEC 17.", F("barlow", 112), WHITE)
    a.text((64, 1160), "Hoodies $79, youth and adult. Standard shipping gets it there.", F("barlow-sb", 30), (240, 220, 190))
    a.grain(5); return a

def x02():
    """Christmas Eve at the cabin. Stockings, fire, the navy Playmaker."""
    plate, mask = scene("238_cabin", zoom=0.8)
    a = Ad("X02"); a.im.paste(plate)
    gradient(a.im, 0, 560, color=(26, 12, 4), a0=190, a1=0)
    l1 = solid_text("THE GIFT HE", F("anton", 130), (255, 225, 175)); l2 = solid_text("ACTUALLY WEARS.", F("anton", 130), (255, 225, 175))
    behind(a, l1, ((W - l1.width) // 2, 90), plate, mask); behind(a, l2, ((W - l2.width) // 2, 230), plate, mask)
    gradient(a.im, 1000, H, color=(16, 8, 4), a0=0, a1=235)
    a.text((64, 1060), "PLAYMAKER $79. ORDER BY DEC 17.", F("barlow", 72), WHITE)
    a.text((64, 1150), "To the rink, to school, to bed. Ships standard in time for the 25th.", F("barlow-sb", 30), (240, 215, 180))
    a.grain(5); return a

def x03():
    """Main Street in December. ORDER BY DEC 17 set like a marquee behind him."""
    plate, mask = scene("9_street", zoom=0.8)
    a = Ad("X03"); a.im.paste(plate)
    gradient(a.im, 0, 560, color=(6, 10, 22), a0=170, a1=0)
    l1 = solid_text("ORDER BY", F("anton", 170), (255, 225, 170)); l2 = solid_text("DEC 17.", F("anton", 250), (255, 225, 170))
    for L, y in ((l1, 90), (l2, 250)):
        a.paste(L.filter(ImageFilter.GaussianBlur(20)), ((W - L.width) // 2, y)); behind(a, L, ((W - L.width) // 2, y), plate, mask)
    gradient(a.im, 1010, H, color=(6, 8, 16), a0=0, a1=235)
    a.text((64, 1060), "UNDER THE TREE BY CHRISTMAS.", F("barlow", 72), WHITE)
    a.text((64, 1150), "Hoodies $79, joggers from $78. Standard shipping.", F("barlow-sb", 32), (210, 210, 225))
    a.grain(5); return a

def x04():
    """Snow outside the arena. Kids grow. Order their size by Dec 17."""
    plate, mask = scene("222_arena", zoom=1.32, fx=0.55, fy=0.18)
    a = Ad("X04"); a.im.paste(plate)
    gradient(a.im, 0, 520, color=(6, 10, 24), a0=170, a1=0)
    t1 = extrude("THEY GREW", F("anton", 150), (255, 240, 214), (110, 70, 30), depth=14); t2 = extrude("AGAIN.", F("anton", 150), (255, 205, 110), (110, 70, 30), depth=14)
    behind(a, t1, (48, 110), plate, mask); behind(a, t2, (48, 260), plate, mask)
    gradient(a.im, 1010, H, color=(6, 8, 18), a0=0, a1=230)
    a.text((64, 1060), "NEW SIZE BY CHRISTMAS.", F("barlow", 80), WHITE)
    a.text((64, 1150), "Youth hoodies $79. Order by Dec 17 for standard shipping.", F("barlow-sb", 30), (200, 210, 230))
    a.grain(5); return a

# ================================================================ CHRISTMAS: PERSONALITY
def x05():
    """The kid's Christmas list on lined paper. Mom's note in the margin."""
    a = Ad("X05", (240, 236, 226)); d = a.d
    d.rectangle((90, 110, W - 90, 1240), fill=(253, 252, 246))
    for y in range(240, 1220, 64): d.line((90, y, W - 90, y), fill=(170, 200, 230), width=2)
    d.line((200, 110, 200, 1240), fill=(230, 140, 150), width=3)
    a.text((230, 150), "Jack's Christmas list", F("caveat", 76, 700), (30, 40, 120))
    items = ["1. yak hoodie (NAVY)", "2. another yak hoodie (red)", "3. joggers like dad's", "4. new tape", "5. a dog", "6. ok fine no dog"]
    y = 266
    for it in items: a.text((230, y), it, F("caveat", 60, 600), (30, 40, 120)); y += 128
    note = Image.new("RGBA", (420, 260), (0, 0, 0, 0)); nd = ImageDraw.Draw(note)
    nd.rectangle((0, 0, 419, 259), fill=(255, 236, 120, 255))
    nd.text((24, 24), "ORDER BY DEC 17!!", font=F("marker", 40), fill=(170, 20, 30))
    nd.text((24, 96), "hoodies $79", font=F("caveat", 48, 700), fill=(40, 40, 40)); nd.text((24, 160), "joggers from $78", font=F("caveat", 48, 700), fill=(40, 40, 40))
    note = rotate(note, 6); sh, dx, dy = shadow_of(note, blur=14, alpha=110, dx=6, dy=10)
    a.paste(sh, (590 + dx, 900 + dy)); a.paste(note, (590, 900)); a.boxes.append(("note", (600, 910, 1010, 1180)))
    return a

def x06():
    """Mom asks the group chat what the kid wants."""
    a = Ad("X06", (255, 255, 255)); d = a.d
    d.ellipse((W / 2 - 40, 140, W / 2 + 40, 220), fill=(150, 150, 160)); a.text((W / 2, 180), "D", sf("Semibold", 40), WHITE, anchor="mm")
    a.text((W / 2, 232), "Dad", sf("Regular", 26), (130, 130, 135), anchor="ma")
    def bub(y, s, me):
        f = sf("Regular", 38); lines = a.wrap(s, f, 640); h = len(lines) * 48 + 30
        w_ = max(d.textlength(l, font=f) for l in lines) + 50; x0 = W - 64 - w_ if me else 64
        d.rounded_rectangle((x0, y, x0 + w_, y + h), 30, fill=(0, 122, 255) if me else (233, 233, 235)); yy = y + 15
        for l in lines: a.text((x0 + 25, yy), l, f, WHITE if me else INK); yy += 48
        return y + h + 16
    y = bub(290, "what does Jack want for christmas", True)
    y = bub(y, "the yak hoodie. navy. youth L. he's said it 40 times", False)
    pic = cover(photo("36_"), 520, 380, 0.5, 0.0); mm = Image.new("L", pic.size, 0); ImageDraw.Draw(mm).rounded_rectangle((0, 0, 519, 379), 26, fill=255)
    a.im.paste(pic, (64, y), mm); y += 396
    y = bub(y, "site says order by dec 17 and it ships standard", True)
    y = bub(y, "so order it today", False)
    return a

def x07():
    """A kraft gift tag on candy-stripe wrapping paper."""
    a = Ad("X07", (250, 246, 240)); d = a.d
    paper = Image.new("RGB", (W * 2, H * 2), (250, 246, 240)); pd = ImageDraw.Draw(paper)
    for i in range(-H * 2, W * 2, 90): pd.polygon([(i, 0), (i + 45, 0), (i + 45 + H * 2, H * 2), (i + H * 2, H * 2)], fill=CRANBERRY)
    paper = paper.resize((W, H), Image.LANCZOS); a.im.paste(paper)
    ribbon = (24, 70, 52); d.rectangle((W // 2 - 50, 0, W // 2 + 50, H), fill=ribbon)
    tag = Image.new("RGBA", (720, 900), (0, 0, 0, 0)); td = ImageDraw.Draw(tag)
    td.polygon([(120, 0), (720, 0), (720, 900), (120, 900), (0, 450)], fill=(214, 186, 150, 255)); td.ellipse((50, 425, 100, 475), fill=(150, 120, 90, 255))
    td.text((170, 70), "To:", font=F("caveat", 70, 700), fill=(40, 30, 20)); td.text((170, 150), "the kid who lives", font=F("caveat", 70, 700), fill=(40, 30, 20)); td.text((170, 230), "at the rink", font=F("caveat", 70, 700), fill=(40, 30, 20))
    td.text((170, 350), "From:", font=F("caveat", 70, 700), fill=(40, 30, 20)); td.text((170, 430), "Santa (it's Mom)", font=F("caveat", 70, 700), fill=(40, 30, 20))
    td.line((160, 560, 680, 560), fill=(120, 95, 70, 255), width=3)
    td.text((170, 600), "ORDER BY DEC 17", font=F("anton", 74), fill=CRANBERRY)
    td.text((170, 730), "Yak hoodies $79. Standard", font=F("barlow-sb", 40), fill=(60, 50, 40)); td.text((170, 780), "shipping gets it there.", font=F("barlow-sb", 40), fill=(60, 50, 40))
    tag = rotate(tag, -6); sh, dx, dy = shadow_of(tag, blur=26, alpha=140, dx=10, dy=20)
    x0 = (W - tag.width) // 2; a.paste(sh, (x0 + dx, 200 + dy)); a.paste(tag, (x0, 200)); a.boxes.append(("tag", (100, 220, 980, 1150)))
    return a

# ================================================================ CHRISTMAS: CLEAN DEAL
def x08():
    """The Yak gift guide. Four people, four pieces."""
    a = Ad("X08", (244, 241, 234)); d = a.d
    a.text((64, 130), "THE GIFT GUIDE.", F("anton", 120), INK); a.text((64, 270), "Order by Dec 17 for Christmas.", F("barlow-sb", 34), CRANBERRY)
    tiles = [("The player", "Playmaker hoodie $79", "pm_Playmaker_Hoodie_RoyalBlue"), ("Rink dad", "Breakaway hoodie $79", "ba_Breakaway_Hoodie_Sand"),
             ("The kid", "Youth Playmaker $79", "pm_Playmaker_Hoodie_GlacierBlue"), ("Beer leaguer", "Breakaway jogger $99", "breakaway-jogger_3")]
    for i, (who, what, ph) in enumerate(tiles):
        x, y = 64 + (i % 2) * 486, 350 + (i // 2) * 420
        d.rounded_rectangle((x, y, x + 466, y + 300), 16, fill=(232, 228, 220))
        it = trim(cut(ph)); it = fit_h(it, 290)
        if it.width > 440: it = it.resize((440, int(it.height * 440 / it.width)))
        a.paste(it, (x + 233 - it.width // 2, y + 300 - it.height))
        a.text((x, y + 312), who, F("barlow", 36), INK); a.text((x + 466, y + 316), what, F("barlow-sb", 26), (100, 100, 100), anchor="ra")
    return a

def x09():
    """Last day to order. DEC 17, enormous."""
    a = Ad("X09", PINE)
    n = Image.effect_noise((W, H), 26).convert("L").point(lambda v: 232 + v // 12); a.im = ImageChops.multiply(a.im, Image.merge("RGB", (n, n, n)))
    a.text((W / 2, 140), "LAST DAY TO ORDER FOR CHRISTMAS", F("barlow", 50), (230, 220, 190), anchor="ma")
    a.text((W / 2, 200), "DEC 17", F("anton", 260), (240, 200, 120), anchor="ma")
    h1 = cut("pm_Playmaker_Hoodie_Red"); place(a, h1, 300, H, h=640, blur=30, alpha=120, feet=False)
    h2 = cut("pm_Playmaker_Hoodie_GlacierBlue"); place(a, h2, 780, H, h=640, blur=30, alpha=120, feet=False)
    a.text((W / 2, 520), "Hoodies $79. Joggers from $78. Standard shipping.", F("barlow-sb", 34), (230, 220, 190), anchor="ma")
    return a

def x10():
    """The hockey gift, $79. Maroon on pine."""
    a = Ad("X10", PINE)
    guy = cut("136"); place(a, guy, 700, H, h=1080, blur=40, alpha=140, feet=False)
    a.text((64, 150), "THE", F("anton", 150), (240, 225, 195)); a.text((64, 300), "HOCKEY", F("anton", 150), (240, 225, 195)); a.text((64, 450), "GIFT.", F("anton", 150), (240, 200, 120))
    a.text((64, 660), "$79.", F("anton", 200), WHITE)
    a.text((64, 1110), "Playmaker hoodie. Order by Dec 17", F("barlow-sb", 34), (230, 220, 190)); a.text((64, 1156), "for Christmas.", F("barlow-sb", 34), (230, 220, 190))
    return a

# ================================================================ 2027 TEASE
def t01():
    """2027, huge, over a blurred lid. List gets the first look."""
    a = Ad("T01", (20, 22, 26)); a.im.paste(blur(cover(photo("pond-hockey-snapback"), W, H, 0.5, 0.5), 30))
    gradient(a.im, 0, H, color=(10, 12, 16), a0=140, a1=200)
    a.text((W / 2, 130), "2027", F("anton", 360), WHITE, anchor="ma")
    a.text((W / 2, 560), "NEW LIDS. YOU SEE THEM FIRST.", F("barlow", 64), (240, 205, 120), anchor="ma")
    a.text((W / 2, 1060), "JOIN THE LIST.", F("anton", 110), WHITE, anchor="ma")
    a.text((W / 2, 1180), "First look Jan 5. Stores get them in the spring.", F("barlow-sb", 30), (200, 205, 215), anchor="ma")
    return a

def t02():
    """THE HERD GETS IT FIRST. Over the dark colour rack."""
    a = Ad("T02", (16, 16, 18)); a.im.paste(cover(photo("93_"), W, H, 0.5, 0.5))
    gradient(a.im, 0, H, color=(8, 8, 10), a0=150, a1=210)
    for i, (t, c) in enumerate((("THE HERD", WHITE), ("GETS IT", WHITE), ("FIRST.", (240, 205, 120)))):
        L = extrude(t, F("anton", 200), c, (40, 40, 46), depth=16); a.paste(L, (50, 120 + i * 220))
    a.text((64, 1080), "New 2027 lids go to the list on Jan 5.", F("barlow-sb", 36), WHITE)
    a.text((64, 1130), "Everyone else waits for the stores.", F("barlow-sb", 36), (200, 200, 205))
    return a

def t03():
    """A text from Rob. The samples landed."""
    a = Ad("T03", (255, 255, 255)); d = a.d
    d.ellipse((W / 2 - 40, 140, W / 2 + 40, 220), fill=(200, 16, 46)); a.text((W / 2, 180), "R", sf("Semibold", 40), WHITE, anchor="mm")
    a.text((W / 2, 232), "Rob (Yak)", sf("Regular", 26), (130, 130, 135), anchor="ma")
    def bub(y, s, me):
        f = sf("Regular", 38); lines = a.wrap(s, f, 640); h = len(lines) * 48 + 30
        w_ = max(d.textlength(l, font=f) for l in lines) + 50; x0 = W - 64 - w_ if me else 64
        d.rounded_rectangle((x0, y, x0 + w_, y + h), 30, fill=(0, 122, 255) if me else (233, 233, 235)); yy = y + 15
        for l in lines: a.text((x0 + 25, yy), l, f, WHITE if me else INK); yy += 48
        return y + h + 16
    y = bub(290, "2027 samples just landed", False)
    lid = photo("dink-town-lid"); lid = lid.crop((int(lid.width * .28), 0, int(lid.width * .72), int(lid.height * .38))); pic = blur(cover(lid, 560, 420, 0.5, 0.5), 16); mm = Image.new("L", pic.size, 0); ImageDraw.Draw(mm).rounded_rectangle((0, 0, 559, 419), 26, fill=255)
    a.im.paste(pic, (64, y), mm); y += 436
    y = bub(y, "can i see", True)
    y = bub(y, "list gets them jan 5. stores in the spring", False)
    y = bub(y, "joining the list", True)
    return a

def t04():
    """Story poll. Pick the next lid."""
    a = Ad("T04", (24, 24, 28)); d = a.d
    def lidcrop(n):
        im = photo(n); return im.crop((int(im.width * .25), 0, int(im.width * .75), int(im.height * .42)))
    l = blur(cover(lidcrop("copy-of-badge-snapback"), 452, 520, 0.5, 0.5), 16); r = blur(cover(lidcrop("usa-yak-trucker-hat"), 452, 520, 0.5, 0.5), 16)
    for img, x in ((l, 64), (r, 564)):
        m = Image.new("L", img.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, 451, 519), 26, fill=255); a.im.paste(img, (x, 300), m)
    a.text((W / 2, 140), "PICK THE NEXT LID.", F("anton", 104), WHITE, anchor="ma")
    x0, y0, x1, y1 = 170, 870, 910, 1100
    d.rounded_rectangle((x0, y0, x1, y1), 28, fill=WHITE)
    a.text((W / 2, y0 + 26), "Which one ships in 2027?", sf("Semibold", 42), INK, anchor="ma")
    d.rounded_rectangle((x0 + 30, y0 + 104, W / 2 - 10, y1 - 26), 18, fill=(240, 240, 242)); d.rounded_rectangle((W / 2 + 10, y0 + 104, x1 - 30, y1 - 26), 18, fill=(240, 240, 242))
    a.text(((x0 + 30 + W / 2 - 10) / 2, y0 + 150), "LEFT", sf("Bold", 40), (60, 110, 220), anchor="mm"); a.text(((W / 2 + 10 + x1 - 30) / 2, y0 + 150), "RIGHT", sf("Bold", 40), (230, 70, 110), anchor="mm")
    a.text((W / 2, 1150), "The list votes. Join it for the first look Jan 5.", F("barlow-sb", 34), (220, 220, 225), anchor="ma")
    return a

def t05():
    """Locker stall tape: 2027 LIDS, LIST ONLY."""
    plate, mask = scene("360_locker", zoom=1.0, fx=0.5, fy=0.5)
    a = Ad("T05"); a.im.paste(ImageEnhance.Brightness(plate).enhance(0.9))
    f = F("marker", 50); y = 160
    for txt, ink in (("2027 LIDS", (20, 20, 24)), ("LIST ONLY", (160, 20, 30)), ("FIRST LOOK JAN 5", (20, 20, 24))):
        w = int(ImageDraw.Draw(Image.new("L", (1, 1))).textlength(txt, font=f)) + 70
        s = tape_strip(w, 96, random.choice([-2, 1, 2]), text=txt, f=f, ink=ink); a.paste(s, (1000 - s.width, y)); y += 112
    gradient(a.im, 1040, H, color=(10, 8, 6), a0=0, a1=220)
    a.text((64, 1110), "JOIN THE HERD LIST.", F("barlow", 64), WHITE)
    a.text((64, 1185 - 6), "New lids before the stores get them.", F("barlow-sb", 30), (235, 220, 200))
    a.grain(6); return a

XMAS = [x01, x02, x03, x04, x05, x06, x07, x08, x09, x10]; TEASE = [t01, t02, t03, t04, t05]
LANE = {**{k: "AI scene" for k in ("X01", "X02", "X03", "X04", "T05")}, **{k: "Personality" for k in ("X05", "X06", "X07", "T03", "T04")}, **{k: "Clean deal" for k in ("X08", "X09", "X10", "T01", "T02")}}
if __name__ == "__main__":
    want = [w.upper() for w in sys.argv[1:]]
    for fns, out in ((XMAS, OX), (TEASE, OT)):
        for fn in fns:
            if want and fn.__name__.upper() not in want: continue
            try: a = fn(); a.save(out); print("ok", a.id)
            except Exception as e: print("FAIL", fn.__name__, repr(e))
