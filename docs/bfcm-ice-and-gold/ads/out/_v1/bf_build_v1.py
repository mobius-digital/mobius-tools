"""Ice & Gold Black Friday: the 13 Code ads (bf-01..bf-12 + bf-15) from plan.py, built in HTML on real Shopify photos.
1080x1350, every word inside y 135..1215 (the 1:1 centre). Writes bf-XX.html next to this file; render.ps1 -> out/bf-XX.png.
Tiers: $100 save $25 / $200 save $60 + free studs / $300 save $100 + free studs. Nov 27 to 30.
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
A = 'assets/bf/'

CSS = """
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600&family=Inter:wght@400;500;600;700;800&family=Roboto:wght@400;500;700&family=Caveat:wght@500;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1350px;overflow:hidden}
body{background:var(--bg,#F6F0E6);font-family:Inter,Arial,sans-serif;color:#1C1712;position:relative}
.serif{font-family:'Cormorant Garamond',Georgia,serif}
.foil{background:linear-gradient(100deg,#8A5A12 0%,#E9C46A 28%,#FFF3C4 48%,#D9A64A 66%,#8A5A12 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.safe{position:absolute;left:0;right:0;top:135px;height:1080px}
.logo{position:absolute;height:44px}
.phone{position:absolute;left:150px;top:150px;width:780px;height:1050px;background:#000;border-radius:70px;padding:16px;box-shadow:0 40px 90px rgba(0,0,0,.35)}
.screen{width:100%;height:100%;border-radius:56px;overflow:hidden;background:#fff;position:relative;font-family:Inter,-apple-system,'Segoe UI',Arial,sans-serif}
.status{height:70px;display:flex;align-items:center;justify-content:space-between;padding:0 44px;font-weight:600;font-size:24px}
.notch{position:absolute;left:50%;top:14px;transform:translateX(-50%);width:200px;height:36px;background:#000;border-radius:20px}
.tag{position:absolute;left:0;right:0;bottom:120px;text-align:center;font-size:22px;font-weight:600;letter-spacing:4px;text-transform:uppercase;color:#4A3F33}
.dark .tag{color:#C9B48A}
"""

LOGO = f'<img class="logo" src="assets/logo.png">'


def page(name, body, bg='#F6F0E6', cls=''):
    html = f"""<!doctype html><html><head><meta charset="utf-8"><title>{name}</title><style>{CSS}</style></head>
<body class="{cls}" style="--bg:{bg}">{body}</body></html>"""
    open(os.path.join(HERE, name + '.html'), 'w', encoding='utf-8').write(html)


ADS = {}

# ---------- bf-01 The ladder (control) ----------
rung = lambda spend, save, extra: (f'<div style="display:flex;align-items:baseline;gap:30px;border-top:1px solid #4a3a1a;padding:34px 0">'
    f'<div class="serif foil" style="font-size:150px;font-weight:700;line-height:.9;min-width:330px">${spend}</div>'
    f'<div><div style="font-size:30px;letter-spacing:5px;text-transform:uppercase;color:#C9B48A;font-weight:600">spend</div>'
    f'<div class="serif" style="font-size:66px;color:#fff;line-height:1.05;margin-top:6px">save ${save}</div>'
    + (f'<div style="font-size:28px;color:#E9C46A;font-weight:600;margin-top:8px">+ free studs</div>' if extra else '<div style="font-size:28px;height:40px"></div>') + '</div></div>')
ADS['bf-01'] = dict(bg='#0E0B08', cls='dark', body=
    '<div style="position:absolute;left:90px;top:150px;right:90px">'
    '<div style="font-size:26px;letter-spacing:8px;text-transform:uppercase;color:#C9B48A;font-weight:600">Black Friday · Nov 27 to 30</div>'
    + rung(100, 25, False) + rung(200, 60, True) + rung(300, 100, True) +
    '<div style="border-top:1px solid #4a3a1a;padding-top:26px;font-size:27px;color:#C9B48A">Dollars off at checkout. No code. iceandgold.com</div></div>'
    '<img src="assets/logo.png" style="position:absolute;right:90px;bottom:130px;height:44px;filter:brightness(0) invert(1)">')

# ---------- shared phone bits ----------
def phone(inner, time='9:41'):
    return (f'<div class="phone"><div class="screen"><div class="notch"></div><div class="status"><span>{time}</span><span style="font-size:20px">●●● ◔ ▮</span></div>{inner}</div></div>')

row = lambda img, name, price, sub='': (f'<div style="display:flex;gap:22px;align-items:center;padding:22px 0;border-bottom:1px solid #eee">'
    f'<div style="width:120px;height:120px;border-radius:14px;overflow:hidden;background:#f4f1ec;flex:none"><img src="{A}{img}" style="width:100%;height:100%;object-fit:cover"></div>'
    f'<div style="flex:1"><div style="font-size:26px;font-weight:600">{name}</div><div style="font-size:20px;color:#777;margin-top:4px">{sub or "Qty 1"}</div></div>'
    f'<div style="font-size:26px;font-weight:600">{price}</div></div>')

# ---------- bf-02 Shopify cart ----------
ADS['bf-02'] = dict(bg='#EFE7DA', body=phone(
    '<div style="padding:20px 40px 0;font-family:Inter,Arial"><div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:34px;font-weight:700">Your cart</span><span style="font-size:24px;color:#777">2 items</span></div>'
    + row('gls-1.jpg', 'Gold Link Set', '$249.00') + row('gle-0.jpg', 'Gold Link Earrings', '$79.00')
    + '<div style="padding:26px 0 0;font-size:24px"><div style="display:flex;justify-content:space-between;padding:10px 0;color:#555"><span>Subtotal</span><span>$328.00</span></div>'
    '<div style="display:flex;justify-content:space-between;padding:10px 0;color:#1A7F4B;font-weight:600"><span>Black Friday · spend $300</span><span>-$100.00</span></div>'
    '<div style="display:flex;justify-content:space-between;padding:10px 0;color:#1A7F4B;font-weight:600"><span>Free studs (added)</span><span>$0.00</span></div>'
    '<div style="display:flex;justify-content:space-between;padding:10px 0;color:#555"><span>Shipping</span><span>Free</span></div>'
    '<div style="display:flex;justify-content:space-between;padding:22px 0 0;border-top:2px solid #111;font-size:32px;font-weight:700;margin-top:10px"><span>Total</span><span>$228.00</span></div></div>'
    '<div style="margin:36px 0 0;background:#111;color:#fff;border-radius:14px;text-align:center;padding:26px;font-size:28px;font-weight:600">Check out</div>'
    '<div style="text-align:center;color:#999;font-size:20px;margin-top:18px">You saved $100 and got the studs free</div></div>')
    + '<div class="tag">Black Friday · Nov 27 to 30 · iceandgold.com</div>')

# ---------- bf-03 iMessage group ----------
def bub(text, me=False, img=None):
    side = 'margin-left:auto;background:#1B8CFF;color:#fff' if me else 'background:#E9E9EB;color:#111'
    inner = f'<img src="{A}{img}" style="display:block;width:100%;border-radius:22px">' if img else text
    pad = 'padding:0' if img else 'padding:16px 24px'
    return f'<div style="max-width:78%;{side};{pad};border-radius:30px;font-size:27px;line-height:1.3;margin-top:14px;overflow:hidden">{inner}</div>'
ADS['bf-03'] = dict(bg='#F3EDE2', body=phone(
    '<div style="text-align:center;padding:4px 0 14px;border-bottom:1px solid #eee"><div style="width:70px;height:70px;border-radius:50%;background:#C9B48A;margin:0 auto 6px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:26px;color:#fff">S</div><div style="font-size:22px;font-weight:600">Sisters <span style="color:#999">›</span></div></div>'
    '<div style="padding:10px 30px;display:flex;flex-direction:column"><div style="text-align:center;color:#999;font-size:19px;margin:10px 0">Fri, Nov 27 · 8:12 AM</div>'
    + bub('Ice &amp; Gold is doing $100 off at $300 this weekend')
    + '<div style="width:40%;margin-top:14px;border-radius:26px;overflow:hidden;background:#E9E9EB;padding:10px"><img src="out/bf-01.png" style="display:block;width:100%;border-radius:18px"></div>'
    + bub('Wait the studs are free too??', True)
    + bub('At $200 and up. I\'m getting Mom\'s, Tola\'s and mine in one order')
    + bub('Send me the link', True)
    + bub('iceandgold.com. Ends Monday')
    + '</div>', '8:14')
    + '<div class="tag">Black Friday · up to $100 off + free studs</div>')

# ---------- bf-04 Real DM reply (placeholder words; needs Fela's real DM) ----------
ADS['bf-04'] = dict(bg='#000', cls='dark', body=
    f'<img src="{A}gls-3.png" style="position:absolute;inset:0;width:1080px;height:1350px;object-fit:cover;object-position:50% 20%">'
    '<div style="position:absolute;left:0;right:0;bottom:0;height:900px;background:linear-gradient(transparent,rgba(0,0,0,.85) 45%)"></div>'
    '<div style="position:absolute;left:110px;right:110px;bottom:260px;font-family:Inter,Arial">'
    '<div style="display:flex;gap:16px;align-items:flex-end"><div style="width:62px;height:62px;border-radius:50%;background:#C9B48A;flex:none"></div><div style="background:#262626;color:#fff;border-radius:34px;padding:22px 30px;font-size:31px;line-height:1.3;max-width:80%">where did you get your set from?? 😍</div></div>'
    '<div style="display:flex;justify-content:flex-end;margin-top:18px"><div style="background:#3797F0;color:#fff;border-radius:34px;padding:22px 30px;font-size:31px;line-height:1.3;max-width:84%">Ice &amp; Gold. It\'s $60 off this weekend and they throw in the studs 🙌</div></div>'
    '<div style="text-align:right;color:#aaa;font-size:20px;margin-top:10px">Seen</div></div>'
    '<div class="tag" style="color:#E9C46A">Gold Link Set · $249 · $189 this weekend</div>')

# ---------- bf-05 Notes ----------
NOTE_ROWS = [('Mom: Water Drop Set ($129)', True), ('Sis: Gold Link Earrings ($79)', True), ('Me: Lariat Heart Set ($169)', True), ('= $377', False), ('Black Friday: $100 off', False), ('Free studs (for me)', False), ('$277 for all three', False)]
ADS['bf-05'] = dict(bg='#EFE6D8', body=
    '<div style="position:absolute;top:160px;left:120px;right:120px;background:#fff;border-radius:40px;box-shadow:0 30px 80px rgba(60,40,10,.18);padding:50px 56px 44px;font-family:Inter,-apple-system,Arial">'
    '<div style="display:flex;justify-content:space-between;font-size:24px;color:#D69A2D;font-weight:600"><span>‹ Notes</span><span>Done</span></div>'
    '<div style="font-size:52px;font-weight:800;margin:20px 0 6px">Black Friday list</div><div style="font-size:21px;color:#999;margin-bottom:26px">November 27 at 7:52 AM</div>'
    + ''.join(f'<div style="display:flex;gap:20px;align-items:flex-start;font-size:35px;line-height:1.3;margin:0 0 20px;{"font-weight:700" if not c and t.startswith("$") else ""}">'
              + (f'<span style="flex:none;width:38px;height:38px;border-radius:50%;border:3px solid #D69A2D;background:#D69A2D;margin-top:6px;color:#fff;font-size:24px;text-align:center;line-height:32px">✓</span>' if c else '<span style="flex:none;width:38px"></span>')
              + f'<span>{t}</span></div>' for t, c in NOTE_ROWS) + '</div>'
    + '<div style="position:absolute;top:905px;left:120px;right:120px;display:flex;gap:22px">'
    + ''.join(f'<div style="flex:1;height:230px;border-radius:24px;overflow:hidden;background:#fff"><img src="{A}{f}" style="width:100%;height:100%;object-fit:cover"></div>' for f in ['wds-1.jpg', 'gle-1.jpg', 'lhs-0.jpg']) + '</div>'
    '<div class="tag" style="bottom:118px">Nov 27 to 30 · iceandgold.com</div>')

# ---------- bf-06 Receipt ----------
line = lambda l, r, b=False: f'<div style="display:flex;justify-content:space-between;{"font-weight:600" if b else ""}"><span>{l}</span><span>{r}</span></div>'
ADS['bf-06'] = dict(bg='#D9D2C7', body=
    '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 30% 20%,#F2EEE8,#CFC6B8 70%)"></div>'
    f'<img src="{A}gls-1.jpg" style="position:absolute;right:-60px;top:90px;width:520px;transform:rotate(12deg);mix-blend-mode:multiply;opacity:.9">'
    '<div style="position:absolute;left:150px;top:150px;width:560px;background:#FBFAF6;padding:50px 44px 60px;font-family:\'IBM Plex Mono\',monospace;font-size:24px;line-height:1.75;box-shadow:0 30px 60px rgba(0,0,0,.25);clip-path:polygon(0 0,100% 0,100% 98%,96% 100%,92% 98%,88% 100%,84% 98%,80% 100%,76% 98%,72% 100%,68% 98%,64% 100%,60% 98%,56% 100%,52% 98%,48% 100%,44% 98%,40% 100%,36% 98%,32% 100%,28% 98%,24% 100%,20% 98%,16% 100%,12% 98%,8% 100%,4% 98%,0 100%)">'
    '<div style="text-align:center;font-weight:600;font-size:30px;letter-spacing:4px">ICE &amp; GOLD</div><div style="text-align:center;color:#666;font-size:20px">Atlanta, GA · iceandgold.com<br>Fri Nov 27 2026 · 09:12</div>'
    '<div style="border-top:2px dashed #999;margin:26px 0"></div>'
    + line('Gold Link Set', '$249.00') + line('&nbsp;&nbsp;necklace, bracelet, earrings', '') + line('Black Friday $200+', '-$60.00') + line('Free studs', '$0.00') + line('Shipping', '$0.00')
    + '<div style="border-top:2px dashed #999;margin:26px 0"></div>' + line('TOTAL', '$189.00', True) + line('You saved', '$60.00')
    + '<div style="border-top:2px dashed #999;margin:26px 0"></div><div style="text-align:center;font-size:20px;color:#666">18K gold over stainless steel<br>1-year warranty · 14-day returns<br>THANK YOU</div>'
    '<div style="margin:26px auto 0;width:300px;height:60px;background:repeating-linear-gradient(90deg,#111 0 3px,transparent 3px 6px,#111 6px 8px,transparent 8px 13px)"></div></div>'
    '<div class="tag">Black Friday · Nov 27 to 30</div>')

# ---------- bf-07 Google search ----------
ADS['bf-07'] = dict(bg='#fff', body=
    '<div style="position:absolute;left:0;right:0;top:0;bottom:0;font-family:Roboto,Arial">'
    '<div style="position:absolute;left:120px;right:120px;top:175px;height:96px;border:1px solid #dfe1e5;border-radius:48px;box-shadow:0 2px 6px rgba(32,33,36,.2);display:flex;align-items:center;padding:0 36px;font-size:32px;color:#202124"><span style="flex:1">ice and gold black friday</span><span style="color:#4285F4;font-size:36px">🔍</span></div>'
    '<div style="position:absolute;left:120px;right:120px;top:320px;font-size:22px;color:#70757a">About 1,240 results (0.31 seconds)</div>'
    '<div style="position:absolute;left:120px;right:120px;top:380px">'
    '<div style="display:flex;align-items:center;gap:14px"><div style="width:40px;height:40px;border-radius:50%;background:#C9B48A"></div><div><div style="font-size:22px;color:#202124">Ice &amp; Gold</div><div style="font-size:19px;color:#70757a">https://iceandgold.com › black-friday</div></div></div>'
    '<div style="font-size:36px;color:#1a0dab;margin-top:14px;line-height:1.25">Black Friday: spend $300, save $100 + free studs | Ice &amp; Gold</div>'
    '<div style="font-size:24px;color:#4d5156;margin-top:10px;line-height:1.5"><b>Nov 27 to 30.</b> Spend $100 save $25. Spend $200 save $60 + free studs. Spend $300 save $100 + free studs. Dollars off at checkout, no code. 18K gold over stainless steel, 1-year warranty, free US shipping.</div>'
    '<div style="margin-top:40px;font-size:28px;color:#202124;font-weight:500">People also ask</div>'
    + ''.join(f'<div style="border-top:1px solid #dfe1e5;padding:22px 0;font-size:25px;color:#202124;display:flex;justify-content:space-between"><span>{q}</span><span style="color:#70757a">⌄</span></div>' for q in ['Does Ice &amp; Gold turn your skin green?', 'What is 18K gold over stainless steel?', 'Do the Black Friday tiers stack with Pick Any 4 for $150?'])
    + '<div style="background:#f8f9fa;border-radius:12px;padding:22px 26px;font-size:24px;color:#4d5156;line-height:1.5;margin-top:-6px"><b style="color:#202124">No.</b> Stainless steel never turns green; the 18K gold is bonded over it, not painted on. Shower, gym and the school run are fine. <span style="color:#1a0dab">iceandgold.com</span></div>'
    '</div></div>')

# ---------- bf-08 Comparison chart ----------
ROWS8 = [('Gold Link Set', 'gls-1.jpg', '$249', '$189'), ('Two sets (Spiral + Water Drop)', 'spi-4.jpg', '$278', '$218'), ('Three gifts (Mom, Sis, you)', 'lhs-0.jpg', '$377', '$277'), ('A pair of studs with it', '', 'sold separately', 'free at $200+')]
ADS['bf-08'] = dict(bg='#F6F0E6', body=
    '<div style="position:absolute;left:90px;right:90px;top:160px">'
    '<div class="serif" style="font-size:78px;font-weight:600;line-height:1">Any other day.<br><span class="foil">This weekend.</span></div>'
    '<div style="display:grid;grid-template-columns:1fr 200px 220px;gap:0 20px;margin-top:40px;font-size:24px;letter-spacing:3px;text-transform:uppercase;color:#8A7A66;font-weight:600;padding-bottom:12px;border-bottom:2px solid #1C1712"><span></span><span style="text-align:right">Any day</span><span style="text-align:right;color:#A8731C">Fri to Mon</span></div>'
    + ''.join(f'<div style="display:grid;grid-template-columns:1fr 200px 220px;gap:0 20px;align-items:center;padding:20px 0;border-bottom:1px solid #D9CDB8">'
              f'<div style="display:flex;align-items:center;gap:20px"><div style="width:96px;height:96px;border-radius:14px;overflow:hidden;flex:none;background:#EADFCB;display:flex;align-items:center;justify-content:center;font-size:40px;color:#A8731C">{("<img src=" + chr(34) + A + img + chr(34) + " style=" + chr(34) + "width:100%;height:100%;object-fit:cover" + chr(34) + ">") if img else "✦"}</div><span style="font-size:30px;font-weight:500">{n}</span></div>'
              f'<div style="text-align:right;font-size:{"24" if len(a)>6 else "36"}px;color:#8A7A66;text-decoration:{"line-through" if len(a)<=6 else "none"}">{a}</div>'
              f'<div class="serif" style="text-align:right;font-size:{"30" if len(b)>6 else "50"}px;font-weight:700;color:#A8731C">{b}</div></div>' for n, img, a, b in ROWS8)
    + '<div style="margin-top:30px;font-size:26px;color:#4A3F33">Spend $100 save $25 · $200 save $60 + studs · $300 save $100 + studs</div></div>'
    '<div class="tag">Black Friday · Nov 27 to 30 · iceandgold.com</div>')

# ---------- bf-09 Gmail ----------
ADS['bf-09'] = dict(bg='#E8E1D6', body=phone(
    '<div style="font-family:Roboto,Arial;padding:6px 34px 0">'
    '<div style="display:flex;justify-content:space-between;color:#444;font-size:30px"><span>←</span><span>🗑 &nbsp; ✉ &nbsp; ⋮</span></div>'
    '<div style="font-size:36px;font-weight:500;margin:28px 0 20px;line-height:1.2">Black Friday is live. Our biggest offer ever.</div>'
    '<div style="display:flex;gap:16px;align-items:center"><div style="width:62px;height:62px;border-radius:50%;background:#A8731C;color:#fff;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:500">I</div><div style="flex:1"><div style="font-size:24px;font-weight:500">Ice &amp; Gold team <span style="color:#777;font-weight:400">· 7:02 AM</span></div><div style="font-size:21px;color:#777">to everyone ⌄</div></div></div>'
    '<div style="font-size:25px;line-height:1.55;margin-top:30px;color:#222">Hi all,<br><br>It\'s on. From now until Monday night:<br><br>'
    '• Spend $100, save $25<br>• Spend $200, save $60 <b>+ free studs</b><br>• Spend $300, save $100 <b>+ free studs</b><br><br>'
    'No code, it comes off at checkout. We have never done $100 off before and we are not doing it again this year, so please do not let anyone you know miss it.<br><br>Orders ship from Atlanta Monday and Tuesday.<br><br>Thank you,<br>Ice &amp; Gold</div>'
    '<div style="display:flex;gap:14px;margin-top:34px"><div style="border:1px solid #ccc;border-radius:30px;padding:14px 30px;font-size:22px">↩ Reply</div><div style="border:1px solid #ccc;border-radius:30px;padding:14px 30px;font-size:22px">→ Forward</div></div></div>', '7:04')
    + '<div class="tag">Black Friday · Nov 27 to 30</div>')

# ---------- bf-10 Review card ----------
ADS['bf-10'] = dict(bg='#F6F0E6', body=
    f'<img src="{A}lhs-2.jpg" style="position:absolute;top:0;left:0;width:1080px;height:760px;object-fit:cover;object-position:50% 50%">'
    '<div style="position:absolute;top:620px;left:90px;right:90px;background:#fff;border-radius:30px;padding:46px 50px;box-shadow:0 30px 70px rgba(40,25,5,.22)">'
    '<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-size:34px;letter-spacing:6px;color:#D69A2D">★★★★★</div><div style="font-size:21px;color:#1A7F4B;font-weight:600;border:1px solid #1A7F4B;border-radius:999px;padding:6px 16px">Verified buyer</div></div>'
    '<div class="serif" style="font-size:54px;line-height:1.1;margin-top:22px;font-style:italic">"The packaging was as impressive as the necklace itself."</div>'
    '<div style="font-size:25px;color:#6B6158;margin-top:18px">Zaylee · Lariat Heart Set</div>'
    '<div style="margin-top:30px;border-top:1px solid #E4DCD0;padding-top:26px;display:flex;justify-content:space-between;align-items:center"><div style="font-size:27px;font-weight:600">Up to $100 off this weekend</div><div style="font-size:22px;color:#6B6158">+ free studs at $200</div></div></div>'
    '<div class="tag">Black Friday · Nov 27 to 30</div>')

# ---------- bf-11 Pick your rung ----------
COLS = [('$104', 'Spend $100', 'save $25', [('wds-4.jpg', 'Water Drop Set $129')]),
        ('$188', 'Spend $200', 'save $60 + studs', [('lhs-0.jpg', 'Lariat Heart Set $169'), ('gle-0.jpg', 'Gold Link Earrings $79')]),
        ('$277', 'Spend $300', 'save $100 + studs', [('wds-4.jpg', 'Water Drop Set $129'), ('gle-0.jpg', 'Gold Link Earrings $79'), ('lhs-0.jpg', 'Lariat Heart Set $169')])]
ADS['bf-11'] = dict(bg='#0E0B08', cls='dark', body=
    '<div style="position:absolute;left:70px;right:70px;top:160px"><div class="serif" style="font-size:84px;color:#fff;font-weight:600;line-height:1">Which one are you?</div>'
    '<div style="display:flex;gap:22px;margin-top:40px">'
    + ''.join(f'<div style="flex:1;background:#1A1510;border:1px solid #4a3a1a;border-radius:24px;padding:28px 24px;min-height:720px">'
              f'<div style="font-size:21px;letter-spacing:3px;text-transform:uppercase;color:#C9B48A;font-weight:600">{s}</div><div style="font-size:24px;color:#E9C46A;margin-top:4px">{sv}</div>'
              + ''.join(f'<div style="margin-top:22px"><div style="height:150px;border-radius:14px;overflow:hidden"><img src="{A}{im}" style="width:100%;height:100%;object-fit:cover"></div><div style="font-size:20px;color:#ddd;margin-top:8px">{nm}</div></div>' for im, nm in items)
              + f'<div class="serif foil" style="font-size:88px;font-weight:700;margin-top:26px;line-height:1">{p}</div><div style="font-size:19px;color:#C9B48A">you pay</div></div>' for p, s, sv, items in COLS)
    + '</div></div><div class="tag">Black Friday · Nov 27 to 30 · iceandgold.com</div>')

# ---------- bf-12 Value stack ----------
STACK = [('gls-1.jpg', 'Gold Link necklace', ''), ('gls-1.jpg', 'Gold Link bracelet', ''), ('gle-0.jpg', 'Gold Link earrings', 'set $249'), ('thn-2.jpg', 'Twisted Herringbone necklace', '$69'), ('', 'A pair of studs', 'free')]
ADS['bf-12'] = dict(bg='#F6F0E6', body=
    '<div style="position:absolute;left:90px;right:90px;top:160px">'
    '<div class="serif" style="font-size:96px;font-weight:600;line-height:.95">Five pieces.<br><span class="foil">$218.</span></div>'
    '<div style="margin-top:36px;border-top:2px solid #1C1712">'
    + ''.join(f'<div style="display:flex;align-items:center;gap:22px;padding:12px 0;border-bottom:1px solid #D9CDB8"><div style="width:80px;height:80px;border-radius:12px;overflow:hidden;background:#EADFCB;flex:none;display:flex;align-items:center;justify-content:center;font-size:40px">{"<img src=" + chr(34) + A + im + chr(34) + " style=" + chr(34) + "width:100%;height:100%;object-fit:cover" + chr(34) + ">" if im else "✦"}</div><div style="flex:1;font-size:31px">{nm}</div><div class="serif" style="font-size:34px;font-weight:600;color:{"#1A7F4B" if pr=="free" else "#1C1712"}">{pr}</div></div>' for im, nm, pr in STACK)
    + '</div><div style="display:flex;justify-content:space-between;padding:18px 0;font-size:30px;color:#6B6158"><span>Full price</span><span style="text-decoration:line-through">$318</span></div>'
    '<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:30px;color:#1A7F4B;font-weight:600"><span>Black Friday, spend $300</span><span>-$100</span></div>'
    '<div style="display:flex;justify-content:space-between;padding:18px 0 0;border-top:2px solid #1C1712;margin-top:14px" class="serif"><span style="font-size:40px">You pay</span><span style="font-size:60px;font-weight:700">$218</span></div></div>'
    '<div style="position:absolute;right:90px;top:200px;font-size:22px;letter-spacing:4px;text-transform:uppercase;color:#8A7A66;font-weight:600;text-align:right">Black Friday<br>Nov 27 to 30</div>')

# ---------- bf-15 Real woman + 3 callouts ----------
call = lambda top, left, text, right=False: (f'<div style="position:absolute;top:{top}px;{"right" if right else "left"}:{left}px;display:flex;align-items:center;gap:0;{"flex-direction:row-reverse" if right else ""}">'
    f'<div style="width:14px;height:14px;border-radius:50%;background:#fff;border:3px solid #D69A2D"></div><div style="width:60px;height:2px;background:#fff"></div>'
    f'<div style="background:rgba(255,255,255,.94);color:#1C1712;font-size:26px;font-weight:600;padding:14px 22px;border-radius:999px;white-space:nowrap">{text}</div></div>')
ADS['bf-15'] = dict(bg='#000', cls='dark', body=
    f'<img src="{A}gls-0.png" style="position:absolute;inset:0;width:1080px;height:1350px;object-fit:cover;object-position:50% 30%">'
    '<div style="position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.25),transparent 25%,transparent 60%,rgba(0,0,0,.7))"></div>'
    '<div class="serif" style="position:absolute;top:170px;left:80px;right:80px;color:#fff;font-size:70px;font-weight:600;line-height:1;text-shadow:0 4px 30px rgba(0,0,0,.5)">The set that<br>gets asked about</div>'
    + call(560, 560, 'Won\'t turn skin green', True) + call(700, 80, 'Still gold after a year') + call(840, 460, 'Necklace, bracelet, earrings', True)
    + '<div style="position:absolute;left:80px;right:80px;bottom:150px;display:flex;align-items:center;justify-content:space-between"><div><div style="color:#C9B48A;font-size:24px;letter-spacing:4px;text-transform:uppercase;font-weight:600">Gold Link Set · $249</div><div class="serif foil" style="font-size:86px;font-weight:700;line-height:1">$189 this weekend</div><div style="color:#fff;font-size:26px;margin-top:6px">+ free studs · Nov 27 to 30</div></div></div>')


def main():
    for name, a in ADS.items():
        page(name, a['body'], bg=a.get('bg', '#F6F0E6'), cls=a.get('cls', ''))
    print('wrote', len(ADS), sorted(ADS))


if __name__ == '__main__':
    main()
