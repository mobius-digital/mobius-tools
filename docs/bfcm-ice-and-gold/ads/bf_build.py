"""Ice & Gold Black Friday: the 13 Code ads (bf-01..bf-12 + bf-15) from plan.py, built in HTML on real Shopify photos.
v2 (Cole, Oct 18): BLACK FRIDAY and the deal readable in one second on every ad; foil only on black and never pale;
solid deep gold on cream; native ads are full-bleed real iOS screenshots (Dynamic Island, status icons, real app chrome),
never a drawn phone frame; bolder hooks. 1080x1350, words inside y 135..1215. render.ps1 -> out/bf-XX.png.
Tiers: $100 save $25 / $200 save $60 + free studs / $300 save $100 + free studs. Nov 27 to 30.
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
A = 'assets/bf/'

CSS = """
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600&family=Inter:wght@400;500;600;700;800;900&family=Roboto:wght@400;500;700&family=Caveat:wght@500;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1350px;overflow:hidden}
body{background:var(--bg,#F6F0E6);font-family:Inter,Arial,sans-serif;color:#1C1712;position:relative;-webkit-font-smoothing:antialiased}
.serif{font-family:'Cormorant Garamond',Georgia,serif}
.foil{background:linear-gradient(100deg,#7A4E0E 0%,#C8962E 30%,#F0D080 50%,#C8962E 70%,#7A4E0E 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.gold{color:#8C5E12}
.bf{font-weight:900;letter-spacing:6px;text-transform:uppercase}
.tag{position:absolute;left:0;right:0;bottom:118px;text-align:center;font-size:24px;font-weight:700;letter-spacing:4px;text-transform:uppercase;color:#4A3F33}
.dark .tag{color:#E9C46A}
/* iOS, full bleed. 393pt -> 1080px = 2.75x. */
.ios{position:absolute;inset:0;background:#fff;font-family:Inter,-apple-system,'SF Pro Text','Segoe UI',Arial,sans-serif;letter-spacing:-.3px}
.ios.dark{background:#000;color:#fff}
.sb{position:absolute;top:0;left:0;right:0;height:150px;display:flex;align-items:center;justify-content:space-between;padding:26px 72px 0 86px;font-size:46px;font-weight:600}
.sb svg{height:34px;display:block}
.sb .r{display:flex;align-items:center;gap:18px}
.di{position:absolute;top:30px;left:50%;transform:translateX(-50%);width:345px;height:100px;background:#000;border-radius:60px}
.nav{position:absolute;top:150px;left:0;right:0}
.blue{color:#0A84FF}
.msg{max-width:76%;padding:24px 36px;border-radius:52px;font-size:46px;line-height:1.25;margin-top:16px;overflow:hidden}
.me{margin-left:auto;background:#0B93F6;color:#fff;border-bottom-right-radius:14px}
.them{background:#E9E9EB;color:#000;border-bottom-left-radius:14px}
.thr>*{flex:none}
.time{text-align:center;color:#8A8A8E;font-size:32px;font-weight:600;margin:14px 0 6px}
"""


def page(name, body, bg='#F6F0E6', cls=''):
    html = f"""<!doctype html><html><head><meta charset="utf-8"><title>{name}</title><style>{CSS}</style></head>
<body class="{cls}" style="--bg:{bg}">{body}</body></html>"""
    open(os.path.join(HERE, name + '.html'), 'w', encoding='utf-8').write(html)


# ---------- iOS chrome ----------
def status(dark=False):
    c = '#fff' if dark else '#000'
    return (f'<div class="sb" style="color:{c}"><span>9:41</span><div class="r">'
            f'<svg viewBox="0 0 20 12"><rect x="0" y="8" width="3.5" height="4" rx="1" fill="{c}"/><rect x="5.5" y="5.5" width="3.5" height="6.5" rx="1" fill="{c}"/><rect x="11" y="3" width="3.5" height="9" rx="1" fill="{c}"/><rect x="16.5" y="0" width="3.5" height="12" rx="1" fill="{c}"/></svg>'
            f'<svg viewBox="0 0 18 13"><path d="M9 11.2a1.5 1.5 0 1 1 0 .1zM4.7 8.3a6.1 6.1 0 0 1 8.6 0l-1.3 1.3a4.3 4.3 0 0 0-6 0zM1.6 5.2a10.5 10.5 0 0 1 14.8 0l-1.3 1.3a8.6 8.6 0 0 0-12.2 0z" fill="{c}"/></svg>'
            f'<svg viewBox="0 0 30 14"><rect x="0.5" y="0.5" width="25" height="13" rx="4" fill="none" stroke="{c}" stroke-opacity=".4"/><rect x="2.5" y="2.5" width="21" height="9" rx="2.5" fill="{c}"/><path d="M27.5 4.5v5a2.5 2.5 0 0 0 0-5z" fill="{c}" fill-opacity=".5"/></svg>'
            f'</div></div><div class="di"></div>')


def ios(inner, dark=False):
    return f'<div class="ios {"dark" if dark else ""}">{status(dark)}{inner}</div>'


ADS = {}

# ---------- bf-01 The ladder ----------
rung = lambda spend, save, studs: (f'<div style="display:flex;align-items:center;gap:30px;border-top:2px solid #3a2d14;padding:26px 0">'
    f'<div style="font-size:30px;letter-spacing:5px;text-transform:uppercase;color:#C9B48A;font-weight:700;width:200px">Spend<br><span style="font-size:60px;color:#fff;letter-spacing:0">${spend}</span></div>'
    f'<div style="flex:1"><div class="serif foil" style="font-size:118px;font-weight:700;line-height:.9">save ${save}</div>'
    + (f'<div style="font-size:34px;color:#fff;font-weight:700;margin-top:6px">+ FREE STUDS</div>' if studs else '') + '</div></div>')
ADS['bf-01'] = dict(bg='#0A0806', cls='dark', body=
    '<div style="position:absolute;left:80px;right:80px;top:140px">'
    '<div class="bf" style="font-size:54px;color:#fff">Black Friday</div>'
    '<div class="serif foil" style="font-size:150px;font-weight:700;line-height:.95;margin:6px 0 30px">Up to<br>$100 off.</div>'
    + rung(100, 25, False) + rung(200, 60, True) + rung(300, 100, True) +
    '<div style="border-top:2px solid #3a2d14;padding-top:22px;font-size:28px;color:#C9B48A;font-weight:600">Nov 27 to 30 · dollars off at checkout, no code · iceandgold.com</div></div>')

# ---------- bf-02 Shopify cart (iOS Safari, full bleed) ----------
row = lambda img, name, price, sub='': (f'<div style="display:flex;gap:28px;align-items:center;padding:20px 0;border-bottom:2px solid #eee">'
    f'<div style="width:150px;height:150px;border-radius:10px;overflow:hidden;background:#f4f1ec;flex:none"><img src="{A}{img}" style="width:100%;height:100%;object-fit:cover"></div>'
    f'<div style="flex:1"><div style="font-size:38px;font-weight:600">{name}</div><div style="font-size:30px;color:#777;margin-top:4px">{sub or "Qty 1"}</div></div>'
    f'<div style="font-size:38px;font-weight:600">{price}</div></div>')
ADS['bf-02'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="height:110px;display:flex;align-items:center;justify-content:center;border-bottom:2px solid #eee;font-size:34px;letter-spacing:8px;font-weight:700">ICE &amp; GOLD<span style="position:absolute;right:60px;font-size:32px;letter-spacing:0;font-weight:500">Cart (2)</span></div>'
    '<div style="position:absolute;top:262px;left:0;right:0;background:#0A0806;color:#F0D080;text-align:center;padding:22px;font-size:32px;font-weight:800;letter-spacing:4px;text-transform:uppercase">Black Friday · $100 off applied</div>'
    '<div style="position:absolute;top:350px;left:60px;right:60px">'
    + row('gls-1.jpg', 'Gold Link Set', '$249.00') + row('gle-0.jpg', 'Gold Link Earrings', '$79.00') + row('stud-3.jpg', 'Free studs', '<span style="color:#1A7F4B">$0.00</span>', 'Black Friday gift')
    + '<div style="font-size:34px;margin-top:14px"><div style="display:flex;justify-content:space-between;padding:8px 0;color:#555"><span>Subtotal</span><span>$328.00</span></div>'
    '<div style="display:flex;justify-content:space-between;padding:8px 0;color:#1A7F4B;font-weight:700"><span>Black Friday, spend $300</span><span>-$100.00</span></div>'
    '<div style="display:flex;justify-content:space-between;padding:8px 0;color:#555"><span>Shipping</span><span>Free</span></div>'
    '<div style="display:flex;justify-content:space-between;padding:18px 0 0;border-top:3px solid #111;font-size:48px;font-weight:800;margin-top:8px"><span>Total</span><span>$228.00</span></div></div>'
    '<div style="margin:26px 0 0;background:#111;color:#fff;border-radius:14px;text-align:center;padding:30px;font-size:38px;font-weight:700">Check out</div></div>'))

# ---------- bf-03 iMessage group (full bleed) ----------
def bub(text, me=False):
    return f'<div class="msg {"me" if me else "them"}">{text}</div>'
def composer(dark=False):
    bg, line, pill, ph = ('#000', '#2C2C2E', '#3A3A3C', '#8E8E93') if dark else ('#fff', '#E5E5EA', '#D1D1D6', '#B0B0B5')
    return (f'<div style="position:absolute;left:0;right:0;bottom:0;height:200px;background:{bg};border-top:1px solid {line}">'
            f'<div style="position:absolute;left:40px;top:28px;width:86px;height:86px;border-radius:50%;background:{"#2C2C2E" if dark else "#E9E9EB"};color:#8E8E93;font-size:58px;text-align:center;line-height:82px">+</div>'
            f'<div style="position:absolute;left:150px;right:40px;top:28px;height:86px;border:3px solid {pill};border-radius:43px;color:{ph};font-size:38px;line-height:80px;padding-left:32px">iMessage</div>'
            f'<div style="position:absolute;left:50%;bottom:22px;transform:translateX(-50%);width:380px;height:12px;border-radius:6px;background:{"#fff" if dark else "#000"}"></div></div>')


def thread(inner, top=420):
    """Messages anchored to the bottom like the real app: the newest sits just above the reply bar (y 1130)."""
    return (f'<div style="position:absolute;top:{top}px;left:44px;right:44px;bottom:220px;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden" class="thr">'
            + inner + '</div>' + composer())


ADS['bf-03'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="height:300px;background:#F7F7F7;border-bottom:2px solid #DDD">'
    '<div class="blue" style="position:absolute;left:40px;top:30px;font-size:52px">‹ <span style="font-size:34px;vertical-align:middle;background:#0A84FF;color:#fff;border-radius:30px;padding:4px 18px">12</span></div>'
    '<div style="position:absolute;right:60px;top:40px;font-size:48px" class="blue">▭</div>'
    '<div style="position:absolute;left:50%;top:26px;transform:translateX(-50%);text-align:center"><div style="width:150px;height:150px;border-radius:50%;background:linear-gradient(#9C9CA3,#6E6E73);margin:0 auto;display:flex;align-items:center;justify-content:center;color:#fff;font-size:60px;font-weight:600">S</div><div style="font-size:30px;margin-top:10px">Sisters <span style="color:#999">›</span></div></div></div>'
    + thread('<div class="time">Fri, Nov 27 at 8:12 AM</div>'
    + bub('BLACK FRIDAY at Ice &amp; Gold 😭 $100 off at $300 + free studs')
    + '<div style="width:19%;margin-top:14px;border-radius:26px;overflow:hidden;flex:none"><img src="out/bf-01.png" style="display:block;width:100%"></div>'
    + bub('wait the studs are free too??', True)
    + bub('yep, at $200 and up')
    )))

# ---------- bf-04 IG DM (full bleed, dark) ----------
ADS['bf-04'] = dict(bg='#000', cls='dark', body=ios(
    '<div class="nav" style="height:150px;display:flex;align-items:center;padding:0 50px;gap:28px;border-bottom:1px solid #262626"><span style="font-size:52px">‹</span>'
    f'<div style="width:96px;height:96px;border-radius:50%;overflow:hidden"><img src="{A}gle-3.jpg" style="width:100%;height:100%;object-fit:cover"></div>'
    '<div style="flex:1"><div style="font-size:36px;font-weight:600">Keisha</div><div style="font-size:26px;color:#8e8e8e">Active now</div></div><span style="font-size:40px;color:#fff">☏ &nbsp; ▭</span></div>'
    '<div style="position:absolute;top:330px;left:40px;right:40px;display:flex;flex-direction:column">'
    f'<div style="width:62%;border-radius:36px;overflow:hidden;border:1px solid #333"><img src="{A}gls-0.png" style="display:block;width:100%;height:430px;object-fit:cover;object-position:50% 30%"></div>'
    '<div class="msg them" style="background:#262626;color:#fff">where did you get your set from?? 😍</div>'
    '<div class="msg me" style="background:#3797F0">Ice &amp; Gold! It\'s their Black Friday. $60 off the set and they throw in free studs 🙌</div>'
    '<div class="msg me" style="background:#3797F0">iceandgold.com, ends Monday</div>'
    '<div style="text-align:right;color:#8e8e8e;font-size:26px;margin-top:10px;padding-right:10px">Seen</div></div>'
    '', dark=True))

# ---------- bf-05 Notes (full bleed) ----------
NOTE_ROWS = [('Ice &amp; Gold BLACK FRIDAY: $100 off at $300 + free studs', False, True), ('Mom: Water Drop Set $129', True, False), ('Sis: Gold Link Earrings $79', True, False), ('Me: Lariat Heart Set $169', True, False), ('$377, minus $100 = $277', False, True), ('free studs are mine 🖤', True, False), ('ends Monday!!', False, False)]
ADS['bf-05'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="height:120px;display:flex;align-items:center;justify-content:space-between;padding:0 50px;color:#E3A500;font-size:44px"><span>‹ Notes</span><span style="font-size:40px">⇧ &nbsp; ⋯</span></div>'
    '<div style="position:absolute;top:300px;left:60px;right:60px">'
    '<div style="font-size:72px;font-weight:800;letter-spacing:-1px">Black Friday list</div><div style="font-size:32px;color:#8A8A8E;margin:10px 0 36px">November 27, 2026 at 7:52 AM</div>'
    + ''.join(f'<div style="display:flex;gap:26px;align-items:flex-start;font-size:48px;line-height:1.3;margin:0 0 26px;{"font-weight:700" if b else ""}">'
              + (f'<span style="flex:none;width:52px;height:52px;border-radius:50%;background:#E3A500;margin-top:8px;color:#fff;font-size:34px;text-align:center;line-height:52px">✓</span>' if c else '<span style="flex:none;width:52px;height:52px;border-radius:50%;border:3px solid #C7C7CC;margin-top:8px"></span>')
              + f'<span>{t}</span></div>' for t, c, b in NOTE_ROWS) + '</div>'))

# ---------- bf-06 Receipt ----------
line = lambda l, r, b=False: f'<div style="display:flex;justify-content:space-between;{"font-weight:600" if b else ""}"><span>{l}</span><span>{r}</span></div>'
ADS['bf-06'] = dict(bg='#D9D2C7', body=
    '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 30% 20%,#F2EEE8,#CFC6B8 70%)"></div>'
    f'<img src="{A}gls-1.jpg" style="position:absolute;right:-80px;top:60px;width:560px;transform:rotate(12deg);mix-blend-mode:multiply;opacity:.9">'
    '<div style="position:absolute;left:120px;top:140px;width:620px;background:#FBFAF6;padding:50px 46px 60px;font-family:\'IBM Plex Mono\',monospace;font-size:26px;line-height:1.7;box-shadow:0 30px 60px rgba(0,0,0,.28);clip-path:polygon(0 0,100% 0,100% 98%,96% 100%,92% 98%,88% 100%,84% 98%,80% 100%,76% 98%,72% 100%,68% 98%,64% 100%,60% 98%,56% 100%,52% 98%,48% 100%,44% 98%,40% 100%,36% 98%,32% 100%,28% 98%,24% 100%,20% 98%,16% 100%,12% 98%,8% 100%,4% 98%,0 100%)">'
    '<div style="text-align:center;font-weight:600;font-size:30px;letter-spacing:4px">ICE &amp; GOLD</div><div style="text-align:center;color:#666;font-size:21px">Atlanta, GA · iceandgold.com<br>Fri Nov 27 2026 · 09:12</div>'
    '<div style="text-align:center;font-weight:700;font-size:52px;letter-spacing:4px;margin:22px 0 0;line-height:1.1">BLACK<br>FRIDAY</div>'
    '<div style="border-top:2px dashed #999;margin:22px 0"></div>'
    + line('Gold Link Set', '$249.00') + line('&nbsp;&nbsp;necklace, bracelet, earrings', '') + line('Black Friday $200+', '-$60.00') + line('FREE STUDS', '$0.00') + line('Shipping', '$0.00')
    + '<div style="border-top:2px dashed #999;margin:22px 0"></div>' + line('TOTAL', '$189.00', True)
    + '<div style="font-size:44px;font-weight:700;text-align:center;margin:14px 0 4px">YOU SAVED $60</div>'
    + '<div style="border-top:2px dashed #999;margin:22px 0"></div><div style="text-align:center;font-size:21px;color:#666">18K gold over stainless steel<br>1-year warranty · 14-day returns<br>NOV 27 TO 30 ONLY</div>'
    '<div style="margin:22px auto 0;width:300px;height:56px;background:repeating-linear-gradient(90deg,#111 0 3px,transparent 3px 6px,#111 6px 8px,transparent 8px 13px)"></div></div>')

# ---------- bf-07 Google (iOS, full bleed) ----------
ADS['bf-07'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="font-family:Roboto,Arial">'
    '<div style="margin:30px 50px 0;height:120px;border-radius:60px;background:#F1F3F4;display:flex;align-items:center;padding:0 40px;font-size:40px;color:#202124"><span style="font-weight:700;font-size:44px;margin-right:26px;color:#4285F4">G</span><span style="flex:1">ice and gold black friday</span><span style="color:#4285F4;font-size:40px">✕</span></div>'
    '<div style="display:flex;gap:40px;margin:30px 60px 0;font-size:30px;color:#5f6368;border-bottom:2px solid #eee;padding-bottom:16px"><span style="color:#1a73e8;border-bottom:4px solid #1a73e8;padding-bottom:12px">All</span><span>Images</span><span>Shopping</span><span>Videos</span><span>News</span></div>'
    '<div style="margin:36px 60px 0">'
    '<div style="display:flex;align-items:center;gap:18px"><div style="width:56px;height:56px;border-radius:50%;background:#C9B48A;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:28px">IG</div><div><div style="font-size:30px;color:#202124">Ice &amp; Gold</div><div style="font-size:25px;color:#5f6368">iceandgold.com › black-friday</div></div></div>'
    '<div style="font-size:46px;color:#1a0dab;margin-top:20px;line-height:1.2">BLACK FRIDAY: up to $100 off + free studs | Ice &amp; Gold</div>'
    '<div style="font-size:31px;color:#4d5156;margin-top:14px;line-height:1.45"><b>Nov 27 to 30.</b> Spend $100 save $25. Spend $200 save $60 + free studs. Spend $300 save $100 + free studs. No code, it comes off at checkout. 18K gold over stainless steel, 1-year warranty, free US shipping.</div>'
    '<div style="margin-top:50px;font-size:36px;color:#202124;font-weight:500">People also ask</div>'
    + ''.join(f'<div style="border-top:2px solid #eee;padding:24px 0;font-size:32px;color:#202124;display:flex;justify-content:space-between"><span>{q}</span><span style="color:#5f6368">⌄</span></div>' for q in ['Does Ice &amp; Gold turn your skin green?', 'Is it real gold?'])
    + '<div style="background:#f8f9fa;border-radius:16px;padding:24px 30px;font-size:30px;color:#4d5156;line-height:1.45"><b style="color:#202124">No.</b> Stainless steel never turns green; the 18K gold is bonded over it, not painted on. Shower, gym and the school run are fine.</div>'
    '</div></div>'))

# ---------- bf-08 Comparison chart ----------
ROWS8 = [('Gold Link Set', 'gls-1.jpg', '$249', '$189'), ('Two sets', 'spi-4.jpg', '$278', '$218'), ('Three gifts', 'lhs-0.jpg', '$377', '$277'), ('A pair of studs', '', '$39', 'free')]
ADS['bf-08'] = dict(bg='#F6F0E6', body=
    '<div style="position:absolute;left:80px;right:80px;top:140px">'
    '<div class="bf gold" style="font-size:44px">Black Friday</div>'
    '<div class="serif" style="font-size:92px;font-weight:600;line-height:.95;margin-top:6px">Any other day<br>vs <span class="gold">this weekend.</span></div>'
    '<div style="display:grid;grid-template-columns:1fr 210px 230px;gap:0 20px;margin-top:40px;font-size:24px;letter-spacing:3px;text-transform:uppercase;color:#8A7A66;font-weight:700;padding-bottom:12px;border-bottom:3px solid #1C1712"><span></span><span style="text-align:right">Any day</span><span style="text-align:right;color:#8C5E12">Fri to Mon</span></div>'
    + ''.join(f'<div style="display:grid;grid-template-columns:1fr 210px 230px;gap:0 20px;align-items:center;padding:18px 0;border-bottom:2px solid #D9CDB8">'
              f'<div style="display:flex;align-items:center;gap:20px"><div style="width:100px;height:100px;border-radius:14px;overflow:hidden;flex:none;background:#EADFCB;display:flex;align-items:center;justify-content:center;font-size:44px;color:#8C5E12">{("<img src=" + chr(34) + A + img + chr(34) + " style=" + chr(34) + "width:100%;height:100%;object-fit:cover" + chr(34) + ">") if img else "✦"}</div><span style="font-size:34px;font-weight:600">{n}</span></div>'
              f'<div style="text-align:right;font-size:40px;color:#8A7A66;text-decoration:line-through">{a}</div>'
              f'<div class="serif" style="text-align:right;font-size:{"52" if b!="free" else "48"}px;font-weight:700;color:{"#1A7F4B" if b=="free" else "#8C5E12"}">{b}</div></div>' for n, img, a, b in ROWS8)
    + '<div style="margin-top:28px;font-size:28px;color:#4A3F33;font-weight:600">Spend $100 save $25 · $200 save $60 + free studs · $300 save $100 + free studs</div></div>'
    '<div class="tag">Nov 27 to 30 · iceandgold.com</div>')

# ---------- bf-09 Gmail (iOS Gmail app, full bleed) ----------
ADS['bf-09'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="font-family:Roboto,Arial;padding:20px 50px 0">'
    '<div style="display:flex;justify-content:space-between;color:#444;font-size:44px"><span>←</span><span>⬇ &nbsp; 🗑 &nbsp; ✉ &nbsp; ⋮</span></div>'
    '<div style="font-size:52px;font-weight:500;margin:40px 0 28px;line-height:1.2">BLACK FRIDAY IS LIVE: our biggest offer ever <span style="font-size:36px;color:#5f6368">☆</span></div>'
    '<div style="display:flex;gap:22px;align-items:center"><div style="width:86px;height:86px;border-radius:50%;background:#8C5E12;color:#fff;display:flex;align-items:center;justify-content:center;font-size:40px;font-weight:500">I</div><div style="flex:1"><div style="font-size:34px;font-weight:500">Ice &amp; Gold team <span style="color:#5f6368;font-weight:400;font-size:28px">7:02 AM</span></div><div style="font-size:28px;color:#5f6368">to everyone ⌄</div></div><span style="font-size:40px;color:#5f6368">↩ &nbsp; ⋮</span></div>'
    '<div style="font-size:36px;line-height:1.5;margin-top:40px;color:#202124">Hi all,<br><br>It\'s on. Until Monday night:<br><br>'
    '<b>Spend $100, save $25</b><br><b>Spend $200, save $60 + free studs</b><br><b>Spend $300, save $100 + free studs</b><br><br>'
    'No code, it comes off at checkout. We have never done $100 off before and we are not doing it again this year, so please do not let anyone you know miss it.<br><br>Ice &amp; Gold</div></div>'))

# ---------- bf-10 Review card ----------
ADS['bf-10'] = dict(bg='#F6F0E6', body=
    f'<img src="{A}lhs-2.jpg" style="position:absolute;top:0;left:0;width:1080px;height:760px;object-fit:cover">'
    '<div class="bf" style="position:absolute;top:150px;left:80px;background:#0A0806;color:#F0D080;font-size:30px;padding:16px 26px">Black Friday · up to $100 off</div>'
    '<div style="position:absolute;top:600px;left:80px;right:80px;background:#fff;border-radius:30px;padding:46px 50px;box-shadow:0 30px 70px rgba(40,25,5,.22)">'
    '<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-size:36px;letter-spacing:6px;color:#D69A2D">★★★★★</div><div style="font-size:22px;color:#1A7F4B;font-weight:600;border:2px solid #1A7F4B;border-radius:999px;padding:6px 16px">Verified buyer</div></div>'
    '<div class="serif" style="font-size:56px;line-height:1.1;margin-top:22px;font-style:italic">"The packaging was as impressive as the necklace itself."</div>'
    '<div style="font-size:26px;color:#6B6158;margin-top:18px">Zaylee · Lariat Heart Set, $169</div>'
    '<div style="margin-top:30px;border-top:2px solid #E4DCD0;padding-top:26px;display:flex;justify-content:space-between;align-items:center"><div style="font-size:34px;font-weight:800">This weekend: $60 off at $200</div><div style="font-size:26px;color:#1A7F4B;font-weight:700">+ free studs</div></div></div>'
    '<div class="tag">Nov 27 to 30 · iceandgold.com</div>')

# ---------- bf-11 Pick your rung ----------
COLS = [('$104', 'Spend $100', 'save $25', [('wds-4.jpg', 'Water Drop Set $129')]),
        ('$188', 'Spend $200', 'save $60 + studs', [('lhs-0.jpg', 'Lariat Heart Set $169'), ('gle-0.jpg', 'Gold Link Earrings $79')]),
        ('$277', 'Spend $300', 'save $100 + studs', [('wds-4.jpg', 'Water Drop Set $129'), ('gle-0.jpg', 'Gold Link Earrings $79'), ('lhs-0.jpg', 'Lariat Heart Set $169')])]
ADS['bf-11'] = dict(bg='#0A0806', cls='dark', body=
    '<div style="position:absolute;left:60px;right:60px;top:140px"><div class="bf" style="font-size:44px;color:#fff">Black Friday</div><div class="serif" style="font-size:82px;color:#fff;font-weight:600;line-height:1;margin-top:4px">Which one are you?</div>'
    '<div style="display:flex;gap:22px;margin-top:26px;align-items:flex-start">'
    + ''.join(f'<div style="flex:1;background:#17120C;border:2px solid #4a3a1a;border-radius:24px;padding:22px 20px;min-height:0">'
              f'<div style="font-size:22px;letter-spacing:3px;text-transform:uppercase;color:#C9B48A;font-weight:700">{s}</div><div style="font-size:28px;color:#fff;font-weight:700;margin-top:4px">{sv}</div>'
              + ''.join(f'<div style="margin-top:20px"><div style="height:120px;border-radius:14px;overflow:hidden"><img src="{A}{im}" style="width:100%;height:100%;object-fit:cover"></div><div style="font-size:21px;color:#ddd;margin-top:8px">{nm}</div></div>' for im, nm in items)
              + f'<div class="serif foil" style="font-size:84px;font-weight:700;margin-top:18px;line-height:1">{p}</div><div style="font-size:21px;color:#C9B48A;font-weight:600">you pay</div></div>' for p, s, sv, items in COLS)
    + '</div></div><div class="tag">Nov 27 to 30 · iceandgold.com</div>')

# ---------- bf-12 Value stack ----------
STACK = [('gls-1.jpg', 'Gold Link necklace', ''), ('gls-1.jpg', 'Gold Link bracelet', ''), ('gle-0.jpg', 'Gold Link earrings', 'set $249'), ('thn-2.jpg', 'Twisted Herringbone necklace', '$69'), ('', 'A pair of studs', 'free')]
ADS['bf-12'] = dict(bg='#F6F0E6', body=
    '<div style="position:absolute;left:80px;right:80px;top:140px">'
    '<div class="bf gold" style="font-size:44px">Black Friday · spend $300</div>'
    '<div class="serif" style="font-size:100px;font-weight:600;line-height:.95;margin-top:6px">Five pieces. <span class="gold">$218.</span></div>'
    '<div style="margin-top:30px;border-top:3px solid #1C1712">'
    + ''.join(f'<div style="display:flex;align-items:center;gap:22px;padding:12px 0;border-bottom:2px solid #D9CDB8"><div style="width:80px;height:80px;border-radius:12px;overflow:hidden;background:#EADFCB;flex:none;display:flex;align-items:center;justify-content:center;font-size:36px;color:#8C5E12">{("<img src=" + chr(34) + A + im + chr(34) + " style=" + chr(34) + "width:100%;height:100%;object-fit:cover" + chr(34) + ">") if im else "✦"}</div><div style="flex:1;font-size:32px;font-weight:500">{nm}</div><div class="serif" style="font-size:36px;font-weight:700;color:{"#1A7F4B" if pr=="free" else "#1C1712"}">{pr}</div></div>' for im, nm, pr in STACK)
    + '</div><div style="display:flex;justify-content:space-between;padding:16px 0 4px;font-size:32px;color:#6B6158"><span>Full price</span><span style="text-decoration:line-through">$318</span></div>'
    '<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:32px;color:#1A7F4B;font-weight:700"><span>Black Friday, spend $300</span><span>-$100</span></div>'
    '<div style="display:flex;justify-content:space-between;align-items:baseline;padding:16px 0 0;border-top:3px solid #1C1712;margin-top:12px" class="serif"><span style="font-size:42px">You pay</span><span style="font-size:72px;font-weight:700;color:#8C5E12">$218</span></div></div>'
    '<div style="position:absolute;right:80px;top:200px;font-size:22px;letter-spacing:4px;text-transform:uppercase;color:#8A7A66;font-weight:700;text-align:right">Nov 27 to 30</div>')

# ---------- bf-15 Real woman + 3 callouts ----------
call = lambda top, left, text, right=False: (f'<div style="position:absolute;top:{top}px;{"right" if right else "left"}:{left}px;display:flex;align-items:center;gap:0;{"flex-direction:row-reverse" if right else ""}">'
    f'<div style="width:16px;height:16px;border-radius:50%;background:#fff;border:3px solid #D69A2D"></div><div style="width:60px;height:2px;background:#fff"></div>'
    f'<div style="background:rgba(255,255,255,.95);color:#1C1712;font-size:27px;font-weight:700;padding:14px 22px;border-radius:999px;white-space:nowrap">{text}</div></div>')
ADS['bf-15'] = dict(bg='#000', cls='dark', body=
    f'<img src="{A}gls-0.png" style="position:absolute;inset:0;width:1080px;height:1350px;object-fit:cover;object-position:50% 30%">'
    '<div style="position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.55),transparent 30%,transparent 50%,rgba(0,0,0,.8) 80%)"></div>'
    '<div style="position:absolute;top:150px;left:80px;right:80px;color:#fff"><div class="bf" style="font-size:48px;color:#F0D080">Black Friday</div><div class="serif" style="font-size:72px;font-weight:600;line-height:1;margin-top:4px">The set that<br>gets asked about</div></div>'
    + call(560, 560, 'Won\'t turn skin green', True) + call(700, 80, 'Still gold after a year') + call(840, 460, 'Necklace, bracelet, earrings', True)
    + '<div style="position:absolute;left:80px;right:80px;bottom:250px"><div style="color:#C9B48A;font-size:26px;letter-spacing:4px;text-transform:uppercase;font-weight:700">Gold Link Set · <s>$249</s></div><div class="serif" style="font-size:96px;font-weight:700;line-height:1;color:#F0D080">$189 + free studs</div><div style="color:#fff;font-size:30px;font-weight:600;margin-top:6px">Spend $200, save $60. Nov 27 to 30.</div></div>')


def main():
    for name, a in ADS.items():
        page(name, a['body'], bg=a.get('bg', '#F6F0E6'), cls=a.get('cls', ''))
    print('wrote', len(ADS), sorted(ADS))


if __name__ == '__main__':
    main()
