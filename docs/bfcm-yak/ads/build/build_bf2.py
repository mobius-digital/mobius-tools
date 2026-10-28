"""Black Friday v2 (Nov 27 to 30): The Pair any 2 hoodies or joggers $129, The Hat Trick any 3 $179,
Locker Room Clean-Out up to 80% off outlet. Lanes: AI scene 7 / Personality 7 / Clean deal 6.
Run: python -I build_bf2.py [ID ...] -> ../out/black-friday/<ID>.png"""
import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yak2 import *
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
random.seed(11)
OUT = os.path.join(ROOT, "ads", "out", "black-friday")
BF = "BLACK FRIDAY"
DATES = "Nov 27 to 30"
CLEAN = [("Outlet hoodies", "$14", "$70", "yak-head-hoodie"), ("Fleece joggers", "$10", "$50", "grey-performance-fleece-jogg_0"),
         ("Legacy snapbacks", "$6", "$30", "canada-yak-trucker-hat"), ("Legacy tees", "$5", "$22", "neutral-zone-tee"), ("Swim trunks", "$20", "$50", "playmaker-swim-trunk_0")]

def bigbf(size=200, fill=WHITE):
    return solid_text(BF, F("anton", size), fill)

def product(name):
    try: return cut(name)
    except FileNotFoundError: return Image.open(os.path.join(PHOTOS, [f for f in os.listdir(PHOTOS) if f.startswith(name)][0])).convert("RGBA")

# ================================================================ AI SCENE LANE
def b01():
    """Arena lobby, Saturday 7am. Two kids, two hoodies, one checkout."""
    plate, mask = scene("36_lobby", zoom=1.3, fx=0.3, fy=0.12)
    a = Ad("B01"); a.im.paste(plate)
    gradient(a.im, 0, 520, color=(20, 12, 8), a0=180, a1=0)
    t = bigbf(150, (255, 236, 205)); behind(a, t, (54, 110), plate, mask)
    gradient(a.im, 940, H, color=(14, 10, 8), a0=0, a1=235)
    a.text((64, 975), "ONE FOR EACH KID.", F("anton", 60), (255, 205, 120))
    a.text((64, 1040), "ANY 2 HOODIES $129.", F("barlow", 104), WHITE)
    a.text((64, 1150), "Youth and adult mix. " + DATES + ".", F("barlow-sb", 32), (230, 210, 185))
    a.grain(5); return a

def b02():
    """Tournament hotel hallway. The Pair: one for you, one for them."""
    plate, mask = scene("366_hotel", zoom=1.0, fx=0.5, fy=0.4)
    a = Ad("B02"); a.im.paste(plate)
    gradient(a.im, 0, 560, color=(20, 12, 6), a0=200, a1=0)
    t = solid_text("THE PAIR.", F("anton", 230), (255, 238, 210)); behind(a, t, (40, 150), plate, mask)
    gradient(a.im, 860, H, color=(14, 10, 6), a0=0, a1=240)
    a.text((64, 910), BF, F("anton", 110), (255, 214, 150))
    a.text((64, 1045), "ANY 2 HOODIES OR JOGGERS $129", F("barlow", 70), WHITE)
    a.text((64, 1135), "Tournament weekend, sorted. " + DATES + ".", F("barlow-sb", 32), (230, 210, 180))
    a.grain(5); return a

def b03():
    """Main Street, Black Friday night. BLACK FRIDAY set behind him like a shop sign."""
    plate, mask = scene("9_street", zoom=0.8)
    a = Ad("B03"); a.im.paste(plate)
    gradient(a.im, 0, 560, color=(6, 10, 22), a0=170, a1=0)
    l1 = solid_text("BLACK", F("anton", 230), (255, 225, 170)); l2 = solid_text("FRIDAY", F("anton", 230), (255, 225, 170))
    for L, y in ((l1, 90), (l2, 300)):
        g = L.filter(ImageFilter.GaussianBlur(22)); a.paste(g, ((W - L.width) // 2, y))
        behind(a, L, ((W - L.width) // 2, y), plate, mask)
    gradient(a.im, 1000, H, color=(6, 8, 16), a0=0, a1=235)
    a.text((64, 1060), "2 FOR $129. 3 FOR $179.", F("barlow", 96), WHITE)
    a.text((64, 1160), "Any hoodies or joggers, youth or adult. " + DATES + ".", F("barlow-sb", 30), (210, 210, 225))
    a.grain(5); return a

def b04():
    """Frozen lake, pond tournament. HAT TRICK: any 3."""
    plate, mask = scene("372_lake", zoom=1.0, fx=0.5, fy=0.4)
    a = Ad("B04"); a.im.paste(plate)
    t = solid_text("HAT", F("anton", 330), (22, 40, 70)); behind(a, t, (40, 110), plate, mask)
    t2 = solid_text("TRICK.", F("anton", 330), (22, 40, 70)); behind(a, t2, (40, 400), plate, mask)
    gradient(a.im, 840, H, color=(14, 20, 32), a0=0, a1=235)
    a.text((64, 900), BF, F("anton", 110), WHITE)
    a.text((64, 1040), "ANY 3 FOR $179.", F("barlow", 100), (200, 220, 245))
    a.text((64, 1150), "Hoodies or joggers, mix colors and sizes. " + DATES + ".", F("barlow-sb", 30), (210, 220, 235))
    a.grain(4); return a

def b05():
    """Garage at 5am, bags in the van. Tournament weekend: 3 for $179."""
    plate, mask = scene("21_garage", zoom=1.32, fx=0.75, fy=0.12)
    a = Ad("B05"); a.im.paste(plate)
    gradient(a.im, 0, 520, color=(10, 12, 20), a0=190, a1=0)
    a.text((64, 140), "5:12 AM. SATURDAY.", F("mono1", 30), (200, 214, 235))
    t = solid_text("BLACK FRIDAY", F("anton", 150), (255, 240, 220)); behind(a, t, (54, 180), plate, mask)
    gradient(a.im, 990, H, color=(8, 10, 16), a0=0, a1=235)
    a.text((64, 1050), "ANY 3 FOR $179.", F("barlow", 104), WHITE)
    a.text((64, 1160), "Both kids and whoever drives. " + DATES + ".", F("barlow-sb", 32), (210, 215, 230))
    a.grain(5); return a

def b06():
    """Outdoor rink, snowstorm, hood up. Frost BLACK FRIDAY."""
    plate, mask = scene("144_snow", zoom=0.8)
    a = Ad("B06"); a.im.paste(plate)
    l1 = frost_text("BLACK", F("anton", 210)); l2 = frost_text("FRIDAY", F("anton", 210))
    behind(a, l1, ((W - l1.width) // 2, 60), plate, mask, feather=2); behind(a, l2, ((W - l2.width) // 2, 255), plate, mask, feather=2)
    gradient(a.im, 1000, H, color=(4, 8, 16), a0=0, a1=240)
    a.text((W / 2, 1060), "2 FOR $129. 3 FOR $179.", F("barlow", 92), WHITE, anchor="ma")
    a.text((W / 2, 1165), "Any hoodies or joggers. " + DATES + ".", F("barlow-sb", 32), (190, 210, 235), anchor="ma")
    a.grain(5); return a

def b07():
    """Sticker version: the Early Black Friday pond ad, re-lettered with a Black Friday stamp."""
    plate, mask = scene("176_pond", zoom=1.0, fx=0.5, fy=0.4)
    a = Ad("B07"); a.im.paste(plate)
    big = solid_text("POND", F("anton", 470), (255, 238, 205)); a.paste(big.filter(ImageFilter.GaussianBlur(26)), (30, 70))
    behind(a, big, (30, 70), plate, mask)
    st = Image.new("RGBA", (440, 440), (0, 0, 0, 0)); sd = ImageDraw.Draw(st)
    sd.ellipse((0, 0, 439, 439), fill=(24, 22, 20, 255)); sd.ellipse((14, 14, 425, 425), outline=(255, 205, 120, 255), width=4)
    sd.text((220, 120), "BLACK FRIDAY", font=F("anton", 52), fill=(255, 205, 120), anchor="mm")
    sd.text((220, 210), "2 FOR $129", font=F("anton", 82), fill=WHITE, anchor="mm")
    sd.text((220, 300), "3 FOR $179", font=F("anton", 82), fill=WHITE, anchor="mm")
    st = rotate(st, 9); a.paste(st, (600, 620)); a.boxes.append(("sticker", (620, 640, 1010, 1060)))
    gradient(a.im, 1080, H, color=(20, 14, 10), a0=0, a1=220)
    a.text((64, 1150), "Pond's open. Any hoodies or joggers, " + DATES + ".", F("barlow-sb", 32), (240, 220, 190))
    a.grain(5); return a

# ================================================================ PERSONALITY LANE
def b08():
    """Penalty box clock. Two minutes for paying full price."""
    a = Ad("B08", (12, 13, 16)); d = a.d
    d.rounded_rectangle((70, 140, W - 70, 760), 26, fill=(26, 28, 34), outline=(70, 74, 84), width=6)
    a.paste(led_text("PENALTY", F("anton", 80), color=(255, 215, 90), dot=4, pitch=5), (110, 170))
    clk = led_text("2:00", F("anton", 400), color=(255, 60, 40), dot=9, pitch=11); a.paste(clk, ((W - clk.width) // 2, 270))
    a.text((W / 2, 820), "TWO MINUTES FOR", F("anton", 92), WHITE, anchor="ma")
    a.text((W / 2, 925), "PAYING FULL PRICE.", F("anton", 92), (255, 90, 70), anchor="ma")
    a.text((W / 2, 1070), BF + ": ANY 2 FOR $129. ANY 3 FOR $179.", F("barlow", 50), WHITE, anchor="ma")
    a.text((W / 2, 1140), "Hoodies or joggers, youth or adult. " + DATES + ".", F("barlow-sb", 30), (170, 175, 185), anchor="ma")
    return a

def b09():
    """TV broadcast score bug over the rink. THE HERD 3, FULL PRICE 0. Hat trick."""
    plate, mask = scene("136_rink", zoom=1.06, fx=0.62, fy=0.35)
    a = Ad("B09"); a.im.paste(plate); d = a.d
    gradient(a.im, 860, H, color=(6, 8, 12), a0=0, a1=200)
    x0, y0 = 64, 980
    d.rectangle((x0, y0, x0 + 952, y0 + 74), fill=(16, 18, 24)); d.rectangle((x0, y0 + 74, x0 + 952, y0 + 220), fill=(240, 240, 240))
    a.text((x0 + 24, y0 + 37), BF + "  |  3RD PERIOD  |  0:00", F("bahn", 34), WHITE, anchor="lm")
    d.rectangle((x0, y0 + 74, x0 + 16, y0 + 147), fill=MAROON); d.rectangle((x0, y0 + 147, x0 + 16, y0 + 220), fill=(120, 120, 120))
    a.text((x0 + 40, y0 + 110), "THE HERD", F("anton", 52), INK, anchor="lm"); a.text((x0 + 900, y0 + 110), "3", F("anton", 60), INK, anchor="rm")
    a.text((x0 + 40, y0 + 184), "FULL PRICE", F("anton", 52), (120, 120, 120), anchor="lm"); a.text((x0 + 900, y0 + 184), "0", F("anton", 60), (120, 120, 120), anchor="rm")
    flag = Image.new("RGBA", (560, 120), YRED + (255,)); fd = ImageDraw.Draw(flag)
    fd.text((280, 60), "HAT TRICK: ANY 3 $179", font=F("anton", 64), fill=WHITE, anchor="mm")
    a.paste(flag, (x0, y0 - 140)); a.boxes.append(("flag", (x0, y0 - 140, x0 + 560, y0 - 20)))
    gradient(a.im, 0, 420, color=(6, 8, 12), a0=170, a1=0)
    a.text((64, 130), BF, F("anton", 110), WHITE)
    a.text((64, 260), "ANY 2 FOR $129", F("anton", 64), (255, 205, 80))
    a.grain(4); return a

def b10():
    """Shopify cart. Three hoodies, $237, Hat Trick applied, $179."""
    a = Ad("B10", (255, 255, 255)); d = a.d
    a.text((64, 128), BF, F("anton", 84), YRED); a.text((64, 228), "Your cart  /  3 items", sf("Semibold", 30), (100, 100, 105))
    d.line((64, 270, W - 64, 270), fill=(230, 230, 232), width=2)
    items = [("pm_Playmaker_Hoodie_Red", "Playmaker Hoodie", "Red / M", "$79.00"), ("pm_Playmaker_Hoodie_GlacierBlue", "Youth Playmaker Hoodie", "Glacier Blue / YL", "$79.00"), ("ba_Breakaway_Hoodie_Sand", "Breakaway Hoodie", "Sand / L", "$79.00")]
    y = 290
    for ph, name, var, price in items:
        d.rounded_rectangle((64, y, 244, y + 170), 16, fill=(244, 244, 246))
        th = trim(cut(ph)); th = fit_h(th, 160)
        if th.width > 170: th = th.resize((170, int(th.height * 170 / th.width)))
        a.paste(th, (154 - th.width // 2, y + 170 - th.height))
        a.text((280, y + 30), name, sf("Semibold", 36), INK); a.text((280, y + 82), var, sf("Regular", 30), (130, 130, 135))
        a.text((W - 64, y + 30), price, sf("Semibold", 36), INK, anchor="ra"); y += 196
    d.line((64, y + 10, W - 64, y + 10), fill=(230, 230, 232), width=2); y += 40
    a.text((64, y), "Subtotal", sf("Regular", 34), (90, 90, 95)); a.text((W - 64, y), "$237.00", sf("Regular", 34), (90, 90, 95), anchor="ra"); y += 54
    a.text((64, y), "Hat Trick (any 3)", sf("Semibold", 34), (30, 140, 70)); a.text((W - 64, y), "-$58.00", sf("Semibold", 34), (30, 140, 70), anchor="ra"); y += 66
    a.text((64, y), "Total", sf("Bold", 48), INK); a.text((W - 64, y), "$179.00", sf("Bold", 48), INK, anchor="ra"); y += 80
    d.rounded_rectangle((64, y, W - 64, y + 90), 50, fill=INK); a.text((W / 2, y + 45), "Check out", sf("Semibold", 38), WHITE, anchor="mm")
    a.text((W / 2, y + 105), BF + " pricing, " + DATES, sf("Regular", 28), (130, 130, 135), anchor="ma")
    return a

def b11():
    """The kid texts mom. The navy AND the red."""
    a = Ad("B11", (255, 255, 255)); d = a.d
    d.ellipse((W / 2 - 40, 140, W / 2 + 40, 220), fill=(120, 160, 220)); a.text((W / 2, 180), "J", sf("Semibold", 40), WHITE, anchor="mm")
    a.text((W / 2, 232), "Jack", sf("Regular", 26), (130, 130, 135), anchor="ma")
    def bub(y, s, me):
        f = sf("Regular", 38); lines = a.wrap(s, f, 640); h = len(lines) * 48 + 30
        w_ = max(d.textlength(l, font=f) for l in lines) + 50; x0 = W - 64 - w_ if me else 64
        d.rounded_rectangle((x0, y, x0 + w_, y + h), 30, fill=(0, 122, 255) if me else (233, 233, 235)); yy = y + 15
        for l in lines: a.text((x0 + 25, yy), l, f, WHITE if me else INK); yy += 48
        return y + h + 16
    y = bub(290, "can i get the navy one AND the red one", False)
    pic = cover(photo("36_"), 520, 380, 0.5, 0.0); mm = Image.new("L", pic.size, 0); ImageDraw.Draw(mm).rounded_rectangle((0, 0, 519, 379), 26, fill=255)
    a.im.paste(pic, (64, y), mm); y += 396
    y = bub(y, "it's black friday. 2 for $129. so yes", True)
    y = bub(y, "ur the best", False)
    y = bub(y, "pick a jogger too and it's 3 for $179", True)
    y = bub(y, "UR THE BEST", False)
    return a

def b12():
    """Coach's whiteboard: Locker Room Clean-Out."""
    a = Ad("B12", (48, 52, 58)); d = a.d
    d.rounded_rectangle((44, 120, W - 44, 1230), 14, fill=(244, 245, 243), outline=(150, 154, 160), width=10)
    a.text((W / 2, 150), "LOCKER ROOM CLEAN-OUT", F("marker", 66), (20, 30, 120), anchor="ma")
    a.text((W / 2, 245), "up to 80% off. when it's gone it's gone.", F("marker", 40), (200, 30, 40), anchor="ma")
    y = 340
    for name, now, was, ph in CLEAN:
        a.text((110, y), name, F("marker", 50), (20, 20, 24))
        bb = a.text((690, y + 6), was, F("marker", 40), (120, 120, 120)); d.line((bb[0] - 4, (bb[1] + bb[3]) / 2, bb[2] + 4, (bb[1] + bb[3]) / 2), fill=(200, 30, 40), width=5)
        a.text((960, y - 4), now, F("marker", 62), (200, 30, 40), anchor="ra"); y += 120
    d.line((100, y + 10, W - 100, y + 10), fill=(20, 30, 120), width=4)
    a.text((W / 2, y + 40), BF + " weekend, " + DATES, F("marker", 44), (20, 30, 120), anchor="ma")
    a.text((W / 2, y + 120), "(beanies not included. nice try.)", F("caveat", 46, 700), (60, 60, 60), anchor="ma")
    return a

def b13():
    """Gmail. The owner finds out about the bundle price."""
    a = Ad("B13", (255, 255, 255)); d = a.d
    a.text((64, 128), BF, F("anton", 84), YRED)
    a.text((64, 228), "Who approved 2 hoodies for $129??", sf("Semibold", 40), INK)
    d.ellipse((64, 300, 140, 376), fill=(200, 16, 46)); a.text((102, 338), "R", sf("Semibold", 40), WHITE, anchor="mm")
    a.text((164, 300), "Rob", sf("Semibold", 34), INK); a.text((256, 306), "<rob@yaksports.com>", sf("Regular", 26), (130, 130, 135))
    a.text((164, 345), "to team", sf("Regular", 26), (130, 130, 135)); a.text((W - 64, 306), "Nov 26", sf("Regular", 26), (130, 130, 135), anchor="ra")
    body = ["Team,", "", "Just saw the Black Friday page. Any 2 hoodies or joggers for $129. Any 3 for $179. Youth and adult mixed.",
            "", "That's three hoodies for less than three tanks of gas.", "", "Whoever did this: it's live Friday at midnight. Leave it.", "", "Rob"]
    y = 420
    for line in body:
        if not line: y += 18; continue
        y = a.para((64, y), line, sf("Regular", 42), W - 128, INK, lh=1.35)
    d.rounded_rectangle((64, 1090, W - 64, 1200), 18, fill=(245, 245, 247), outline=(225, 225, 228), width=2)
    a.text((96, 1145), "Reply", sf("Regular", 32), (110, 110, 115), anchor="lm"); a.text((W - 96, 1145), BF + "  " + DATES, sf("Semibold", 28), (200, 16, 46), anchor="rm")
    return a

def b14():
    """Garage-sale stickers on plywood: the outlet pieces, real prices."""
    a = Ad("B14", (226, 204, 168))
    n = Image.effect_noise((W, H), 30).convert("L").point(lambda v: 232 + v // 12)
    a.im = ImageChops.multiply(a.im, Image.merge("RGB", (n, n, n)))
    a.text((W / 2, 140), "LOCKER ROOM CLEAN-OUT", F("anton", 88), (30, 22, 14), anchor="ma")
    a.text((W / 2, 245), "UP TO 80% OFF. " + BF + " WEEKEND.", F("barlow", 46), (30, 22, 14), anchor="ma")
    spots = [(250, 520, 330), (790, 520, 330), (250, 900, 300), (560, 880, 240), (840, 900, 300)]
    colors = [(255, 90, 60), (255, 210, 40), (90, 200, 120), (80, 160, 255), (255, 120, 200)]
    for (name, now, was, ph), (x, y, h), col in zip(CLEAN, spots, colors):
        it = trim(product(ph)); it = fit_h(it, h)
        if it.width > 300: it = it.resize((300, int(it.height * 300 / it.width)))
        sh, dx, dy = shadow_of(it, blur=14, alpha=120, dx=8, dy=12); a.paste(sh, (x - it.width // 2 + dx, y - it.height // 2 + dy)); a.paste(it, (x - it.width // 2, y - it.height // 2))
        dot = Image.new("RGBA", (150, 150), (0, 0, 0, 0)); dd = ImageDraw.Draw(dot); dd.ellipse((0, 0, 149, 149), fill=col + (255,))
        dd.text((75, 75), now, font=F("marker", 54), fill=(20, 20, 20), anchor="mm"); dot = rotate(dot, random.randint(-15, 15))
        a.paste(dot, (x + it.width // 2 - 90, y - it.height // 2 - 40))
    a.text((W / 2, 1150), "Outlet only. When it's gone it's gone.", F("marker", 44), (30, 22, 14), anchor="ma")
    return a

# ================================================================ CLEAN DEAL LANE
def b15():
    """Primo-clean. BLACK FRIDAY over two hoodies."""
    a = Ad("B15", (20, 20, 22))
    a.text((64, 130), "BLACK", F("anton", 250), WHITE); a.text((64, 370), "FRIDAY", F("anton", 250), WHITE)
    h1 = cut("pm_Playmaker_Hoodie_Red"); place(a, h1, 330, H, h=720, blur=40, alpha=150, feet=False)
    h2 = cut("pm_Playmaker_Hoodie_GlacierBlue"); place(a, h2, 780, H, h=720, blur=40, alpha=150, feet=False)
    a.text((W - 64, 160), "2 FOR $129", F("anton", 72), (255, 205, 80), anchor="ra"); a.text((W - 64, 245), "3 FOR $179", F("anton", 72), (255, 205, 80), anchor="ra")
    a.text((W - 64, 340), DATES.upper(), F("mono1", 24), (170, 170, 175), anchor="ra")
    return a

def b16():
    """Price ladder. 1, 2, 3."""
    a = Ad("B16", (242, 240, 235)); d = a.d
    a.text((64, 115), BF, F("anton", 100), YRED)
    rows = [("1 HOODIE", "$79", (120, 120, 120)), ("THE PAIR  /  2", "$129", INK), ("HAT TRICK  /  3", "$179", YRED)]
    y = 252
    for label, price, col in rows:
        d.line((64, y, W - 64, y), fill=(200, 196, 188), width=3)
        a.text((64, y + 40), label, F("barlow", 64), col); a.text((W - 64, y + 10), price, F("anton", 150), col, anchor="ra"); y += 230
    d.line((64, y, W - 64, y), fill=(200, 196, 188), width=3)
    for i, ph in enumerate(["pm_Playmaker_Hoodie_RoyalBlue", "pm_Playmaker_Hoodie_Red", "ba_Breakaway_Hoodie_Sand"]):
        place(a, cut(ph), 220 + i * 320, H, h=320, blur=30, alpha=90, feet=False)
    a.text((W - 64, y + 30), "Hoodies or joggers. Mix any. " + DATES + ".", F("barlow-sb", 28), (90, 90, 90), anchor="ra")
    return a

def b17():
    """Hoodie + jogger, the full fit. One line of math."""
    a = Ad("B17", (230, 226, 218))
    d = a.d
    for (ph, y, h, fy) in (("ba_Breakaway_Hoodie_Sand", 150, 520, 0.0), ("breakaway-jogger_3", 700, 520, 0.0)):
        d.rounded_rectangle((640, y, 1016, y + h), 18, fill=(246, 244, 240))
        it = trim(cut(ph)); it = fit_h(it, h - 30)
        if it.width > 350: it = it.resize((350, int(it.height * 350 / it.width)))
        a.paste(it, (828 - it.width // 2, y + h - it.height))
    a.text((828, 1240), "BREAKAWAY", F("mono1", 22), (110, 110, 110), anchor="ma")
    a.text((64, 125), "BLACK", F("anton", 110), YRED); a.text((64, 245), "FRIDAY", F("anton", 110), YRED)
    a.text((64, 390), "HOODIE", F("anton", 120), INK); a.text((64, 520), "+ JOGGER", F("anton", 120), INK)
    a.text((64, 670), "$129.", F("anton", 200), YRED)
    a.text((64, 910), "Breakaway hoodie $79", F("barlow-sb", 34), (80, 80, 80)); a.text((64, 956), "Breakaway jogger $99", F("barlow-sb", 34), (80, 80, 80))
    bb = a.text((64, 1010), "$178", F("barlow", 50), (120, 120, 120)); a.d.line((bb[0] - 4, (bb[1] + bb[3]) / 2, bb[2] + 4, (bb[1] + bb[3]) / 2), fill=YRED, width=5)
    a.text((64, 1150), "The Pair, " + DATES + ".", F("barlow-sb", 30), (80, 80, 80))
    return a

def b18():
    """Clean-out, clean. Five pieces on white, real prices."""
    a = Ad("B18", (250, 250, 248)); d = a.d
    a.text((64, 130), "BLACK FRIDAY", F("anton", 120), INK); a.text((64, 255), "CLEAN-OUT.", F("anton", 120), YRED)
    a.text((W - 64, 150), "UP TO", F("barlow", 40), INK, anchor="ra"); a.text((W - 64, 190), "80% OFF", F("anton", 90), INK, anchor="ra")
    cells = [(64, 430), (382, 430), (700, 430), (223, 820), (541, 820)]
    for (name, now, was, ph), (x, y) in zip(CLEAN, cells):
        d.rounded_rectangle((x, y, x + 300, y + 300), 14, fill=(238, 238, 236))
        it = trim(product(ph)); it = fit_h(it, 250)
        if it.width > 260: it = it.resize((260, int(it.height * 260 / it.width)))
        a.paste(it, (x + 150 - it.width // 2, y + 280 - it.height))
        a.text((x, y + 316), name, F("barlow-sb", 28), (90, 90, 90))
        bb = a.text((x + 300, y + 312), now, F("anton", 40), YRED, anchor="ra")
        wb = a.text((bb[0] - 14, y + 318), was, F("barlow-sb", 26), (150, 150, 150), anchor="ra"); d.line((wb[0], (wb[1] + wb[3]) / 2, wb[2], (wb[1] + wb[3]) / 2), fill=(150, 150, 150), width=2)

    return a

def b19():
    """The rack, three circled. Pick any 3."""
    a = Ad("B19"); a.im.paste(cover(photo("18_"), W, H, 0.5, 0.5))
    a.im = ImageEnhance.Brightness(a.im).enhance(0.8)
    gradient(a.im, 0, 480, color=(8, 8, 10), a0=210, a1=0)
    a.text((64, 125), BF, F("anton", 110), (255, 205, 80))
    a.text((64, 255), "PICK ANY 3.", F("anton", 150), WHITE); a.text((64, 420), "$179.", F("anton", 150), (255, 205, 80))
    d = a.d
    for cx, cy in ((300, 860), (560, 900), (820, 860)):
        for k in range(7): d.ellipse((cx - 120 + k, cy - 150 + k, cx + 120 - k, cy + 150 - k), outline=(255, 205, 80))
    gradient(a.im, 1100, H, color=(8, 8, 10), a0=0, a1=220)
    a.text((64, 1160), "13 colors, youth and adult. " + DATES + ".", F("barlow-sb", 32), WHITE)
    return a

def b20():
    """Last call. Ends Monday night."""
    a = Ad("B20", YRED)
    n = Image.effect_noise((W, H), 30).convert("L").point(lambda v: 232 + v // 12); a.im = ImageChops.multiply(a.im, Image.merge("RGB", (n, n, n)))
    a.text((W / 2, 140), BF + " ENDS", F("anton", 110), WHITE, anchor="ma")
    a.text((W / 2, 280), "MONDAY.", F("anton", 250), WHITE, anchor="ma")
    a.text((W / 2, 640), "MIDNIGHT, NOV 30", F("mono1", 40), (255, 220, 200), anchor="ma")
    a.d.line((200, 740, W - 200, 740), fill=(255, 220, 200), width=3)
    a.text((W / 2, 790), "2 FOR $129. 3 FOR $179.", F("anton", 100), WHITE, anchor="ma")
    a.text((W / 2, 930), "Free shipping on everything Monday.", F("barlow", 50), WHITE, anchor="ma")
    a.text((W / 2, 1150), "Any hoodies or joggers, youth or adult.", F("barlow-sb", 32), (255, 220, 200), anchor="ma")
    return a

ALL = [b01, b02, b03, b04, b05, b06, b07, b08, b09, b10, b11, b12, b13, b14, b15, b16, b17, b18, b19, b20]
LANE = {**{"B%02d" % i: "AI scene" for i in range(1, 8)}, **{"B%02d" % i: "Personality" for i in range(8, 15)}, **{"B%02d" % i: "Clean deal" for i in range(15, 21)}}
if __name__ == "__main__":
    want = [w.upper() for w in sys.argv[1:]]
    for fn in ALL:
        if want and fn.__name__.upper() not in want: continue
        try: a = fn(); a.save(OUT); print("ok", a.id)
        except Exception as e: print("FAIL", fn.__name__, repr(e))
