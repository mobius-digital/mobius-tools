"""Yak Sports Christmas 10 + 2027 tease 5, plus two Early Bird re-renders (C1, D2) so only two
Early Bird ads share the offer band. Run: python -I build_xmas_tease.py [phase|fn ...] -> ../out/<phase>/<ID>.png"""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import yakads as Y
from yakads import *
from PIL import Image, ImageDraw, ImageFilter

YAK = r"C:\Users\wetzl\Mobius Digital\Yak Sports\BFCM Creative"
Y.PH = os.path.join(YAK, "01 Early Bird", "photos")
Y.SHARED = os.path.join(YAK, "_photos")
OUTROOT = os.path.join(HERE, "..", "out")
USED = set()
_photo = Y.photo
def photo(name):
    USED.add(name); return _photo(name)

def blur(img, r=28):
    return img.filter(ImageFilter.GaussianBlur(r))

def tag(a, xy, lines, rot=-8, w=400, h=300):
    t = Image.new("RGBA", (w, h), (0, 0, 0, 0)); td = ImageDraw.Draw(t)
    td.polygon([(60, 0), (w, 0), (w, h), (60, h), (0, h // 2)], fill=(201, 162, 122))
    td.ellipse((30, h // 2 - 15, 60, h // 2 + 15), fill=(150, 120, 90))
    y = 26
    for s, sz in lines:
        td.text((90, y), s, font=font("hand", sz), fill=(40, 30, 20)); y += sz + 14
    t = t.rotate(rot, expand=True, resample=Image.BICUBIC)
    a.im.paste(t, xy, t); a.boxes.append(("tag", (xy[0] + 30, xy[1], xy[0] + t.width - 10, xy[1] + t.height - 20)))

def bubbles(a, y, msgs):
    for s, me in msgs:
        f = font("ui", 36); lines = a.wrap(s, f, 620); h = len(lines) * 46 + 28
        w_ = max(a.d.textlength(l, font=f) for l in lines) + 48
        x0 = W - 64 - w_ if me else 64
        a.d.rounded_rectangle((x0, y, x0 + w_, y + h), 30, fill=(0, 122, 255) if me else (233, 233, 235))
        yy = y + 14
        for l in lines:
            a.text((x0 + 24, yy), l, f, WHITE if me else INK); yy += 46
        y += h + 16
    return y

# ------------------------------------------------------------------ Christmas (Dec 7 to 16)
def x01():
    a = Ad("X01"); a.im.paste(cover(photo("176_"), W, H, 0.9, 0.1))
    gradient(a.im, 0, 400, a0=170, a1=0)
    a.text((64, 150), "Under the tree", font("bahn", 92), WHITE)
    a.text((64, 242), "by Christmas.", font("bahn", 92), WHITE)
    tag(a, (560, 700), [("Order by", 50), ("Dec 17", 70), ("and it's there.", 36)], w=380, h=280)
    gradient(a.im, 1040, H, a1=200)
    a.text((64, 1150), "Playmaker or Breakaway hoodie, $79. Standard shipping.", font("bahn-semi", 34), WHITE)
    return a

def x02():
    a = Ad("X02", (226, 228, 232)); a.im.paste(cover(photo("372_"), W, H, 0.5, 0.1))
    lab = Image.new("RGBA", (640, 560), (0, 0, 0, 0)); d = ImageDraw.Draw(lab)
    d.rectangle((0, 0, 639, 559), fill=WHITE, outline=INK, width=6); d.rectangle((0, 0, 639, 90), fill=INK)
    d.text((24, 22), "PRIORITY  |  SHIP BY DEC 17", font=font("bahn", 40), fill=WHITE)
    m = font("mono", 30); mb = font("mono-b", 34)
    d.text((24, 120), "FROM:  YAK SPORTS, MINNESOTA", font=m, fill=INK)
    d.text((24, 170), "TO:    THE KID WHO LIVES", font=m, fill=INK)
    d.text((24, 210), "       AT THE RINK", font=m, fill=INK)
    d.text((24, 280), "CONTENTS:", font=m, fill=INK)
    d.text((24, 320), "1x PLAYMAKER HOODIE  $79", font=mb, fill=INK)
    d.text((24, 362), "1x BREAKAWAY JOGGER  $99", font=mb, fill=INK)
    for i in range(0, 600, 7):
        d.rectangle((24 + i, 430, 24 + i + (3 if i % 3 else 1), 520), fill=INK)
    lab = lab.rotate(-4, expand=True, resample=Image.BICUBIC)
    a.im.paste(lab, (330, 560), lab)
    a.boxes.append(("label", (360, 560, 1000, 1170)))
    a.d.rounded_rectangle((64, 150, 1016, 290), 20, fill=INK)
    a.text((W / 2, 220), "Order by Dec 17. Under the tree Dec 25.", font("bahn", 48), WHITE, anchor="mm")
    return a

def x03():
    a = Ad("X03", (240, 236, 228))
    a.text((64, 140), "THE YAK GIFT GUIDE", font("bahn", 84))
    a.text((64, 232), "Order by Dec 17 and it's under the tree.", font("bahn-semi", 36), (90, 90, 90))
    tiles = [("For the player", "Playmaker hoodie, $79", "pm_Playmaker_Hoodie_RoyalBlue", 0.0),
             ("For the rink dad", "Breakaway hoodie, $79", "ba_Breakaway_Hoodie_Sand", 0.0),
             ("For the kid", "Youth Playmaker, $79", "222_", 0.15),
             ("For the beer leaguer", "Breakaway jogger, $99", "breakaway-jogger_3", 0.3)]
    for i, (who, what, ph, fy) in enumerate(tiles):
        x, y = 64 + (i % 2) * 486, 310 + (i // 2) * 440
        paste_round(a.im, cover(photo(ph), 466, 320, 0.5, fy), (x, y), 22)
        a.text((x, y + 334), who, font("bahn", 40))
        a.text((x, y + 378), what, font("bahn-semi", 30), (90, 90, 90))
    return a

def x04():
    a = Ad("X04"); a.im.paste(cover(photo("24_"), W, H, 0.5, 0.0))
    gradient(a.im, 820, H, a1=235)
    a.text((64, 905), "One order.", font("bahn", 104), WHITE)
    a.text((64, 1005), "Everyone's covered.", font("bahn", 104), WHITE)
    a.text((64, 1130), "Hoodies $79, youth and adult. Order by Dec 17 for Christmas.", font("bahn-semi", 36), WHITE)
    return a

def x05():
    a = Ad("X05"); a.im.paste(cover(photo("222_"), W, H, 0.5, 0.15))
    a.text((64, 150), "Still time.", font("bahn", 120))
    a.text((64, 270), "Barely.", font("bahn", 120))
    st = Image.new("RGBA", (420, 420), (0, 0, 0, 0)); sd = ImageDraw.Draw(st)
    sd.ellipse((0, 0, 419, 419), fill=RED)
    sd.text((210, 130), "ORDER BY", font=font("bahn", 48), fill=WHITE, anchor="mm")
    sd.text((210, 215), "DEC 17", font=font("bahn", 104), fill=WHITE, anchor="mm")
    sd.text((210, 300), "for Christmas", font=font("bahn-semi", 38), fill=WHITE, anchor="mm")
    st = st.rotate(10, expand=True, resample=Image.BICUBIC)
    a.im.paste(st, (580, 740), st); a.boxes.append(("sticker", (600, 760, 1000, 1160)))
    return a

def x06():
    a = Ad("X06", (255, 255, 255))
    a.text((64, 150), "Your Yak order is on its way", font("ui-b", 50))
    a.d.ellipse((64, 250, 134, 320), fill=(200, 16, 46))
    a.text((99, 285), "Y", font("ui-b", 40), WHITE, anchor="mm")
    a.text((154, 252), "Yak Sports", font("ui-sb", 36)); a.text((360, 258), "orders@yaksports.com", font("ui", 28), (120, 120, 120))
    a.text((154, 296), "to me", font("ui", 28), (120, 120, 120)); a.text((1016, 258), "Dec 12", font("ui", 28), (120, 120, 120), anchor="ra")
    a.d.line((64, 350, 1016, 350), fill=(230, 230, 230), width=2)
    a.text((64, 390), "Hi Kristen,", font("ui", 36))
    y = a.para((64, 450), "Jack's hoodie shipped today. Standard shipping, so it lands well before the 25th. Hide it somewhere good.", font("ui", 36), 900, lh=1.3)
    paste_round(a.im, cover(photo("36_"), 300, 300, 0.5, 0.0), (64, y + 30), 18)
    a.text((400, y + 50), "Youth Playmaker Hoodie", font("ui-sb", 34)); a.text((400, y + 98), "Navy, YL", font("ui", 30), (120, 120, 120))
    a.text((400, y + 150), "$79.00", font("ui-sb", 34)); a.text((400, y + 200), "Arrives Dec 16 to 18", font("ui", 30), (30, 120, 60))
    a.d.rounded_rectangle((64, 1080, 1016, 1190), 16, fill=INK)
    a.text((W / 2, 1135), "Order by Dec 17 to get yours before Christmas", font("ui-sb", 36), WHITE, anchor="mm")
    return a

def x07():
    a = Ad("X07", (255, 255, 255))
    a.d.ellipse((W / 2 - 40, 140, W / 2 + 40, 220), fill=(150, 150, 160)); a.text((W / 2, 180), "M", font("ui-b", 40), WHITE, anchor="mm")
    a.text((W / 2, 232), "Mom", font("ui", 26), (120, 120, 120), anchor="ma")
    y = bubbles(a, 300, [("what does Jack want for christmas", True), ("the yak hoodie. navy. youth L", False)])
    paste_round(a.im, cover(photo("36_"), 520, 400, 0.35, 0.0), (64, y), 24); y += 416
    y = bubbles(a, y, [("ordered. says order by dec 17 and it ships standard", True), ("you're a hero", False)])
    a.pill((W / 2, 1150), "Order by Dec 17 for Christmas", font("ui-sb", 34), WHITE, INK, anchor="c")
    return a

def x08():
    a = Ad("X08"); a.im.paste(cover(photo("251_"), W, H, 0.5, 0.1))
    gradient(a.im, 0, 420, a0=180, a1=0)
    a.text((64, 150), "The bag he'll carry", font("bahn", 92), WHITE)
    a.text((64, 242), "all season.", font("bahn", 92), WHITE)
    gradient(a.im, 950, H, a1=220)
    a.text((64, 1060), "The YAKSAK. His number goes on the patch.", font("bahn-semi", 40), WHITE)
    a.text((64, 1120), "Order by Dec 17 for Christmas.", font("bahn-semi", 40), GOLD)
    return a

def x09():
    a = Ad("X09", (20, 20, 22)); a.im.paste(cover(photo("131_"), W, H, 0.5, 0.5))
    gradient(a.im, 0, 560, a0=210, a1=0)
    a.text((64, 150), "Pick a color.", font("bahn", 110), WHITE)
    a.text((64, 260), "We'll do the rest", font("bahn", 110), WHITE)
    a.text((64, 370), "by Dec 17.", font("bahn", 110), GOLD)
    a.pill((64, 1100), "13 Playmaker colors, $79. Order by Dec 17 for Christmas.", font("bahn-semi", 34), INK, WHITE)
    return a

def x10():
    a = Ad("X10")
    a.d.rectangle((0, 0, W, 560), fill=RED)
    a.text((W / 2, 150), "LAST DAY TO ORDER", font("bahn", 96), WHITE, anchor="ma")
    a.text((W / 2, 250), "FOR CHRISTMAS", font("bahn", 96), WHITE, anchor="ma")
    a.text((W / 2, 370), "DEC 17", font("bahn", 150), WHITE, anchor="ma")
    a.im.paste(cover(photo("360_"), W, H - 560, 0.5, 0.05), (0, 560))
    a.pill((W / 2, 1120), "Hoodies $79, joggers $99, youth and adult", font("bahn-semi", 36), WHITE, INK, anchor="c")
    return a

# ------------------------------------------------------------------ 2027 tease (Dec 29 to Jan 5)
def t01():
    a = Ad("T01", (24, 24, 28))
    a.im.paste(blur(cover(photo("pond-hockey-snapback"), W, H, 0.5, 0.5), 34))
    gradient(a.im, 0, H, a0=120, a1=120)
    a.text((W / 2, 150), "2027", font("bahn", 260), WHITE, anchor="ma")
    a.text((W / 2, 460), "See the new lids", font("bahn", 92), WHITE, anchor="ma")
    a.text((W / 2, 552), "before the stores do.", font("bahn", 92), WHITE, anchor="ma")
    a.pill((W / 2, 1060), "Join the list. First look Jan 5.", font("bahn", 48), INK, GOLD, anchor="c")
    return a

def t02():
    a = Ad("T02", (20, 20, 22)); a.im.paste(cover(photo("93_"), W, H, 0.5, 0.5))
    gradient(a.im, 0, H, a0=140, a1=200)
    a.text((64, 150), "THE HERD", font("bahn", 170), WHITE)
    a.text((64, 320), "GETS IT", font("bahn", 170), WHITE)
    a.text((64, 490), "FIRST.", font("bahn", 170), GOLD)
    a.text((64, 1040), "New lids for 2027. The list sees them Jan 5.", font("bahn-semi", 40), WHITE)
    a.text((64, 1100), "Everyone else waits for the stores.", font("bahn-semi", 40), WHITE)
    return a

def t03():
    a = Ad("T03", (255, 255, 255))
    a.d.ellipse((W / 2 - 40, 140, W / 2 + 40, 220), fill=(200, 16, 46)); a.text((W / 2, 180), "R", font("ui-b", 40), WHITE, anchor="mm")
    a.text((W / 2, 232), "Rob (Yak)", font("ui", 26), (120, 120, 120), anchor="ma")
    y = bubbles(a, 300, [("2027 samples just landed", False)])
    pic = blur(cover(photo("dink-town-lid"), 520, 400, 0.5, 0.3), 22)
    paste_round(a.im, pic, (64, y), 24); y += 416
    y = bubbles(a, y, [("can I see", True), ("list gets them Jan 5. stores get them in spring", False), ("ok joining the list", True)])
    a.pill((W / 2, 1150), "Join the list for the first look", font("ui-sb", 34), WHITE, INK, anchor="c")
    return a

def t04():
    a = Ad("T04", (24, 24, 28))
    l = blur(cover(photo("copy-of-badge-snapback"), 452, 500, 0.5, 0.2), 20)
    r = blur(cover(photo("canada-yak-trucker-hat"), 452, 500, 0.5, 0.5), 20)
    paste_round(a.im, l, (64, 300), 26); paste_round(a.im, r, (564, 300), 26)
    a.pill((290, 330), "A", font("bahn", 60), INK, WHITE, anchor="c"); a.pill((790, 330), "B", font("bahn", 60), INK, WHITE, anchor="c")
    a.text((W / 2, 150), "Pick the next lid.", font("bahn", 104), WHITE, anchor="ma")
    x0, y0, x1, y1 = 190, 860, 890, 1080
    a.d.rounded_rectangle((x0, y0, x1, y1), 28, fill=WHITE)
    a.text((W / 2, y0 + 24), "Which one ships in 2027?", font("ui-b", 42), anchor="ma")
    a.d.rounded_rectangle((x0 + 30, y0 + 100, W / 2 - 10, y1 - 26), 18, fill=(240, 240, 242))
    a.d.rounded_rectangle((W / 2 + 10, y0 + 100, x1 - 30, y1 - 26), 18, fill=(240, 240, 242))
    a.text(((x0 + 30 + W / 2 - 10) / 2, y0 + 147), "A", font("ui-b", 40), (60, 110, 220), anchor="mm")
    a.text(((W / 2 + 10 + x1 - 30) / 2, y0 + 147), "B", font("ui-b", 40), (230, 70, 110), anchor="mm")
    a.text((W / 2, 1130), "The list votes. Join it for the first look.", font("bahn-semi", 38), WHITE, anchor="ma")
    return a

def t05():
    a = Ad("T05", (24, 24, 28))
    a.im.paste(blur(cover(photo("usa-yak-trucker-hat"), W, H, 0.5, 0.5), 30))
    gradient(a.im, 0, H, a0=150, a1=150)
    a.text((W / 2, 150), "Thousands of these", font("bahn", 96), WHITE, anchor="ma")
    a.text((W / 2, 246), "are headed to stores", font("bahn", 96), WHITE, anchor="ma")
    a.text((W / 2, 342), "this spring.", font("bahn", 96), WHITE, anchor="ma")
    a.text((W / 2, 1000), "The list sees them Jan 5.", font("bahn", 72), GOLD, anchor="ma")
    a.pill((W / 2, 1110), "Join the list", font("bahn", 44), INK, WHITE, anchor="c")
    return a

# ------------------------------------------------------------------ Early Bird re-renders (drop the band)
def eb_c1():
    a = Ad("EB-C1"); a.im.paste(cover(photo("238_"), W, H, 0.5, 0.15))
    a.text((64, 150), "Done before", font("bahn", 86)); a.text((64, 236), "the turkey.", font("bahn", 86))
    a.d.line(((520, 740), (600, 800)), fill=(120, 20, 30), width=5)
    tag(a, (580, 700), [("To: Jake", 52), ("From: Mom", 52), ("P.S. there's a", 36), ("beanie too", 36)], w=380, h=300)
    gradient(a.im, 980, H, a1=210)
    a.text((64, 1070), "Any hoodie $79 + free Player Beanie.", font("bahn", 50), WHITE)
    a.text((64, 1130), "Ends Nov 25.", font("bahn", 50), GOLD)
    return a

def eb_d2():
    a = Ad("EB-D2", (200, 204, 210)); a.im.paste(cover(photo("225_"), W, H, 0.5, 0.0))
    gradient(a.im, 0, 420, a0=150, a1=0)
    a.text((70, 150), "Your phone gets", font("bahn", 92), WHITE); a.text((70, 245), "its own pocket.", font("bahn", 92), WHITE)
    lab = font("bahn", 40)
    b = a.pill((600, 420), "Hidden zip pocket", lab, INK, WHITE, r=14); arrow(a.d, (b[0] + 20, b[3]), (450, 500), INK, 6)
    b = a.pill((560, 900), "Stretch, tapered fit", lab, INK, WHITE, r=14); arrow(a.d, (b[0] + 40, b[1]), (500, 760), INK, 6)
    a.pill((90, 1060), "$79 + free Player Beanie till Nov 25", lab, INK, GOLD, r=14)
    return a

PHASES = {"christmas": [x01, x02, x03, x04, x05, x06, x07, x08, x09, x10],
          "tease-2027": [t01, t02, t03, t04, t05],
          "early-bird": [eb_c1, eb_d2]}
want = sys.argv[1:]
for ph, fns in PHASES.items():
    for fn in fns:
        if want and fn.__name__ not in want and ph not in want:
            continue
        a = fn(); a.save(os.path.join(OUTROOT, ph)); print("ok", ph, a.id)
json.dump(sorted(USED), open(os.path.join(HERE, "_used_photos.json"), "w"), indent=1)
