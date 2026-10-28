"""Ice & Gold Early Black Friday, nine more (eb-16..eb-24) built 2026-10-28 after Cole's audit ask: a 3.5-week phase needs
more than 15 looks. All code on real Shopify photos, offer first, each its own format, none repeating eb-01..15.
render_some.py eb-16 ... -> out/eb-XX.png. Words inside y 135..1215.
"""
from bf_build import page, ios, status, A, line, thread, bub

ADS = {}
WHEN = 'Nov 2 to 25'
MONO = "'IBM Plex Mono',monospace"

# ---------- eb-16 Google search ----------
ADS['eb-16'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="font-family:Roboto,Arial">'
    '<div style="margin:30px 50px 0;height:120px;border-radius:60px;background:#F1F3F4;display:flex;align-items:center;padding:0 40px;font-size:40px;color:#202124"><span style="font-weight:700;font-size:44px;margin-right:26px;color:#4285F4">G</span><span style="flex:1">ice and gold free studs</span><span style="color:#4285F4;font-size:40px">✕</span></div>'
    '<div style="display:flex;gap:40px;margin:30px 60px 0;font-size:30px;color:#5f6368;border-bottom:2px solid #eee;padding-bottom:16px"><span style="color:#1a73e8;border-bottom:4px solid #1a73e8;padding-bottom:12px">All</span><span>Images</span><span>Shopping</span><span>Videos</span><span>News</span></div>'
    '<div style="margin:36px 60px 0">'
    '<div style="display:flex;align-items:center;gap:18px"><div style="width:56px;height:56px;border-radius:50%;background:#C9B48A;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:28px">IG</div><div><div style="font-size:30px;color:#202124">Ice &amp; Gold</div><div style="font-size:25px;color:#5f6368">iceandgold.com › early-bird</div></div></div>'
    '<div style="font-size:46px;color:#1a0dab;margin-top:20px;line-height:1.2">Early Black Friday: free 6mm gold studs on any order over $125 | Ice &amp; Gold</div>'
    '<div style="font-size:31px;color:#4d5156;margin-top:14px;line-height:1.45"><b>Nov 2 to 25.</b> Add anything over $125 and a pair of 6mm gold studs ships in the box, no code. 18K gold over stainless steel, 1-year warranty, free US shipping.</div>'
    f'<div style="margin-top:30px;display:flex;gap:16px"><div style="width:160px;height:160px;border-radius:16px;overflow:hidden"><img src="{A}stud-1.jpg" style="width:100%;height:100%;object-fit:cover"></div><div style="width:160px;height:160px;border-radius:16px;overflow:hidden"><img src="{A}gls-1.jpg" style="width:100%;height:100%;object-fit:cover"></div><div style="width:160px;height:160px;border-radius:16px;overflow:hidden"><img src="{A}wds-4.jpg" style="width:100%;height:100%;object-fit:cover"></div></div>'
    '<div style="margin-top:50px;font-size:36px;color:#202124;font-weight:500">People also ask</div>'
    + ''.join(f'<div style="border-top:2px solid #eee;padding:24px 0;font-size:32px;color:#202124;display:flex;justify-content:space-between"><span>{q}</span><span style="color:#5f6368">⌄</span></div>' for q in ['Do the free studs turn your ears green?', 'Is there a code?'])
    + '<div style="background:#f8f9fa;border-radius:16px;padding:24px 30px;font-size:30px;color:#4d5156;line-height:1.45"><b style="color:#202124">No.</b> Same 18K gold over stainless steel. No code either: the studs are added at checkout.</div>'
    '</div></div>'))

# ---------- eb-17 iMessage, the sisters ----------
ADS['eb-17'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="height:300px;background:#F7F7F7;border-bottom:2px solid #DDD">'
    '<div class="blue" style="position:absolute;left:40px;top:30px;font-size:52px">‹ <span style="font-size:34px;vertical-align:middle;background:#0A84FF;color:#fff;border-radius:30px;padding:4px 18px">7</span></div>'
    '<div style="position:absolute;right:60px;top:40px;font-size:48px" class="blue">▭</div>'
    '<div style="position:absolute;left:50%;top:26px;transform:translateX(-50%);text-align:center"><div style="width:150px;height:150px;border-radius:50%;background:linear-gradient(#9C9CA3,#6E6E73);margin:0 auto;display:flex;align-items:center;justify-content:center;color:#fff;font-size:60px;font-weight:600">S</div><div style="font-size:30px;margin-top:10px">Sisters <span style="color:#999">›</span></div></div></div>'
    + thread('<div class="msg them" style="max-width:92%">EARLY BLACK FRIDAY at Ice &amp; Gold: free studs over $125 till the 25th</div>'
    + '<div style="width:11%;margin-top:14px;border-radius:20px;overflow:hidden;flex:none"><img src="out/eb-11.png" style="display:block;width:100%"></div>'
    + bub('the 6mm ones?? I wear those every day', True)
    + bub('ok ordering tonight', True), top=480)))

# ---------- eb-18 Receipt ----------
RECEIPT_CLIP = 'clip-path:polygon(0 0,100% 0,100% 98%,96% 100%,92% 98%,88% 100%,84% 98%,80% 100%,76% 98%,72% 100%,68% 98%,64% 100%,60% 98%,56% 100%,52% 98%,48% 100%,44% 98%,40% 100%,36% 98%,32% 100%,28% 98%,24% 100%,20% 98%,16% 100%,12% 98%,8% 100%,4% 98%,0 100%)'
ADS['eb-18'] = dict(bg='#D9D2C7', body=
    '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 30% 20%,#F2EEE8,#CFC6B8 70%)"></div>'
    f'<img src="{A}stud-0.png" style="position:absolute;right:-120px;top:40px;width:620px;transform:rotate(10deg);mix-blend-mode:multiply;opacity:.92">'
    f'<div style="position:absolute;left:120px;top:140px;width:620px;background:#FBFAF6;padding:50px 46px 60px;font-family:{MONO};font-size:26px;line-height:1.7;box-shadow:0 30px 60px rgba(0,0,0,.28);{RECEIPT_CLIP}">'
    '<div style="text-align:center;font-weight:600;font-size:30px;letter-spacing:4px">ICE &amp; GOLD</div><div style="text-align:center;color:#666;font-size:21px">Atlanta, GA · iceandgold.com<br>Sat Nov 7 2026 · 10:18</div>'
    '<div style="text-align:center;font-weight:700;font-size:46px;letter-spacing:4px;margin:22px 0 0;line-height:1.05">EARLY<br>BLACK<br>FRIDAY</div>'
    '<div style="border-top:2px dashed #999;margin:22px 0"></div>'
    + line('Water Drop Set', '$129.00') + line('&nbsp;&nbsp;necklace, earrings', '') + line('6MM GOLD STUDS', '$0.00') + line('&nbsp;&nbsp;free over $125', '') + line('Shipping', '$0.00')
    + '<div style="border-top:2px dashed #999;margin:22px 0"></div>' + line('TOTAL', '$129.00', True)
    + '<div style="font-size:40px;font-weight:700;text-align:center;margin:14px 0 4px">STUDS: FREE</div>'
    + '<div style="border-top:2px dashed #999;margin:22px 0"></div><div style="text-align:center;font-size:21px;color:#666">18K gold over stainless steel<br>1-year warranty · 14-day returns<br>NOV 2 TO 25</div>'
    '<div style="margin:22px auto 0;width:300px;height:56px;background:repeating-linear-gradient(90deg,#111 0 3px,transparent 3px 6px,#111 6px 8px,transparent 8px 13px)"></div></div>')

# ---------- eb-19 Any other day vs Early Black Friday ----------
ROWS = [('Gold Link Set', 'gls-1.jpg', '$249', '$249 + studs'), ('Lariat Heart Set', 'lhs-0.jpg', '$169', '$169 + studs'), ('Water Drop Set', 'wds-4.jpg', '$129', '$129 + studs'), ('6mm Gold Studs', 'stud-1.jpg', '$39', 'free')]
ADS['eb-19'] = dict(bg='#F6F0E6', body=
    '<div style="position:absolute;left:80px;right:80px;top:140px">'
    '<div class="bf gold" style="font-size:48px">Early Black Friday</div><div style="font-size:28px;color:#8A7A66;font-weight:700;letter-spacing:4px;text-transform:uppercase;margin-top:4px">Nov 2 to 25</div>'
    '<div class="serif" style="font-size:92px;font-weight:600;line-height:.95;margin-top:6px">Any other day<br>vs <span class="gold">this month.</span></div>'
    '<div style="display:grid;grid-template-columns:1fr 170px 270px;gap:0 20px;margin-top:40px;font-size:24px;letter-spacing:3px;text-transform:uppercase;color:#8A7A66;font-weight:700;padding-bottom:12px;border-bottom:3px solid #1C1712"><span></span><span style="text-align:right">Any day</span><span style="text-align:right;color:#8C5E12">Nov 2 to 25</span></div>'
    + ''.join(f'<div style="display:grid;grid-template-columns:1fr 170px 270px;gap:0 20px;align-items:center;padding:18px 0;border-bottom:2px solid #D9CDB8">'
              f'<div style="display:flex;align-items:center;gap:20px"><div style="width:100px;height:100px;border-radius:14px;overflow:hidden;flex:none"><img src="{A}{img}" style="width:100%;height:100%;object-fit:cover"></div><span style="font-size:32px;font-weight:600">{n}</span></div>'
              f'<div style="text-align:right;font-size:38px;color:#8A7A66;{"text-decoration:line-through" if b == "free" else ""}">{a}</div>'
              f'<div class="serif" style="text-align:right;font-size:{"52" if b == "free" else "40"}px;font-weight:700;color:{"#1A7F4B" if b == "free" else "#8C5E12"}">{b}</div></div>' for n, img, a, b in ROWS)
    + '<div style="margin-top:28px;font-size:28px;color:#4A3F33;font-weight:600">Any order over $125 gets the 6mm studs free. No code, added at checkout.</div></div>'
    '<div class="tag">iceandgold.com</div>')

# ---------- eb-20 Real woman + callouts (the 3.2x shape) ----------
def call(top, left, text, right=False):
    return (f'<div style="position:absolute;top:{top}px;{"right" if right else "left"}:{left}px;display:flex;align-items:center;gap:0;{"flex-direction:row-reverse" if right else ""}">'
            f'<div style="width:16px;height:16px;border-radius:50%;background:#fff;border:3px solid #D69A2D"></div><div style="width:60px;height:2px;background:#fff"></div>'
            f'<div style="background:rgba(255,255,255,.95);color:#1C1712;font-size:27px;font-weight:700;padding:14px 22px;border-radius:999px;white-space:nowrap">{text}</div></div>')
ADS['eb-20'] = dict(bg='#000', cls='dark', body=
    f'<img src="{A}gle-3.jpg" style="position:absolute;inset:0;width:1080px;height:1350px;object-fit:cover;object-position:60% 20%">'
    '<div style="position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.55),transparent 30%,transparent 50%,rgba(0,0,0,.8) 80%)"></div>'
    '<div style="position:absolute;top:150px;left:80px;right:80px;color:#fff"><div class="bf" style="font-size:52px;color:#F0D080">Early Black Friday</div><div class="serif" style="font-size:72px;font-weight:600;line-height:1;margin-top:4px">The earrings<br>people ask about</div></div>'
    + call(560, 80, 'Gold Link Earrings, $79') + call(700, 80, 'Won\'t turn your ears green') + call(840, 80, '18K gold over stainless steel')
    + '<div style="position:absolute;left:80px;right:80px;bottom:250px"><div class="serif" style="font-size:92px;font-weight:700;line-height:1;color:#F0D080">+ free studs</div><div style="color:#fff;font-size:30px;font-weight:600;margin-top:6px">Any order over $125, Nov 2 to 25. Add a second pair and the 6mm studs come free.</div></div>')

# ---------- eb-21 Spec sheet, the studs ----------
pin = lambda text, pos: f'<div style="position:absolute;{pos};background:#1C1712;color:#F6F0E6;font-size:24px;font-weight:700;padding:10px 18px;border-radius:999px;font-family:Inter,sans-serif;white-space:nowrap">{text}</div>'
ADS['eb-21'] = dict(bg='#F6F0E6', body=
    f'<img src="{A}stud-0.png" style="position:absolute;left:140px;top:380px;width:800px;mix-blend-mode:multiply">'
    '<div style="position:absolute;left:80px;right:80px;top:140px;text-align:center">'
    '<div class="bf gold" style="font-size:44px">Early Black Friday</div>'
    '<div class="serif" style="font-size:96px;font-weight:600;line-height:.95;margin-top:6px">6mm Gold Studs. <span class="gold">$0.</span></div>'
    '<div style="font-size:30px;color:#4A3F33;margin-top:16px;font-weight:600">Free on any order over $125. Nov 2 to 25.</div></div>'
    + pin('6mm round stone, four prongs', 'left:80px;top:560px') + pin('18K gold over stainless steel', 'right:80px;top:700px') + pin('Push back, sits flat', 'left:80px;top:860px') + pin('Usually $39', 'right:80px;top:1000px')
    + f'<div style="position:absolute;left:80px;right:80px;bottom:150px;text-align:center;font-family:{MONO};font-size:22px;letter-spacing:3px;text-transform:uppercase;color:#4A3F33">Added at checkout · no code · iceandgold.com</div>')

# ---------- eb-22 Lock screen notification ----------
NOTIF = lambda when, big, text: (
    '<div style="background:rgba(255,255,255,.84);backdrop-filter:blur(30px);border-radius:46px;padding:28px 36px;color:#000;font-family:Inter,sans-serif;margin-top:22px">'
    '<div style="display:flex;align-items:center;gap:22px"><div style="width:84px;height:84px;border-radius:20px;background:#0A0806;color:#F0D080;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:30px;flex:none">I&amp;G</div>'
    f'<div style="flex:1"><div style="display:flex;justify-content:space-between"><span style="font-size:34px;font-weight:700">Ice &amp; Gold</span><span style="font-size:28px;color:#555">{when}</span></div>'
    + (f'<div style="font-size:42px;font-weight:800;line-height:1.1;margin-top:4px">{big}</div>' if big else '')
    + f'<div style="font-size:33px;line-height:1.25;margin-top:4px">{text}</div></div></div></div>')
ADS['eb-22'] = dict(bg='#000', cls='dark', body=
    f'<img src="{A}wds-3.jpg" style="position:absolute;inset:0;width:1080px;height:1350px;object-fit:cover;object-position:60% 20%">'
    '<div style="position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.4),rgba(0,0,0,.1) 40%,rgba(0,0,0,.5))"></div>'
    + status(True) +
    '<div style="position:absolute;top:170px;left:0;right:0;text-align:center;color:#fff;font-family:Inter,-apple-system,sans-serif">'
    '<div style="font-size:36px;font-weight:600">Monday, November 2</div>'
    '<div style="font-size:228px;font-weight:700;line-height:1;margin-top:6px;letter-spacing:-6px">9:41</div></div>'
    '<div style="position:absolute;top:540px;left:44px;right:44px">'
    + NOTIF('now', 'Your free studs are waiting.', 'Early Black Friday is on: 6mm gold studs free on any order over $125, until Nov 25.')
    + NOTIF('1h ago', '', 'The Water Drop Set is back in stock. $129, which means the studs come free.')
    + '</div>'
    '<div style="position:absolute;bottom:60px;left:0;right:0;text-align:center;color:#fff;font-size:30px;font-weight:600;opacity:.85">iceandgold.com</div>'
    '<div style="position:absolute;bottom:22px;left:50%;transform:translateX(-50%);width:380px;height:12px;border-radius:6px;background:#fff;opacity:.9"></div>')

# ---------- eb-23 Proof poster on the annotated ear photo ----------
ADS['eb-23'] = dict(bg='#F6F0E6', body=
    f'<img src="{A}mml-2.png" style="position:absolute;left:0;top:0;width:1080px;height:1080px;object-fit:cover;object-position:50% 40%">'
    '<div style="position:absolute;left:0;right:0;top:900px;bottom:0;background:linear-gradient(rgba(246,240,230,0),#F6F0E6 25%)"></div>'
    '<div class="bf" style="position:absolute;top:150px;left:80px;background:#0A0806;color:#F0D080;font-size:38px;padding:18px 28px;line-height:1.15">Early Black Friday<br><span style="font-size:26px;letter-spacing:4px">free studs over $125</span></div>'
    '<div style="position:absolute;left:80px;right:80px;top:960px">'
    '<div class="serif" style="font-size:78px;font-weight:600;line-height:.95">Won\'t turn your <span class="gold">ears green.</span></div>'
    '<div style="font-size:30px;color:#4A3F33;margin-top:16px;font-weight:600;line-height:1.3">Mixed Metal Link Earrings, $79. 18K gold over stainless steel, hypoallergenic. Add anything else and the 6mm studs come free. Nov 2 to 25.</div></div>')

# ---------- eb-24 Instagram DM ----------
ADS['eb-24'] = dict(bg='#000', cls='dark', body=ios(
    '<div class="nav" style="height:150px;display:flex;align-items:center;padding:0 50px;gap:28px;border-bottom:1px solid #262626"><span style="font-size:52px">‹</span>'
    f'<div style="width:96px;height:96px;border-radius:50%;overflow:hidden"><img src="{A}wds-6.jpg" style="width:100%;height:100%;object-fit:cover"></div>'
    '<div style="flex:1"><div style="font-size:36px;font-weight:600">Tola</div><div style="font-size:26px;color:#8e8e8e">Active now</div></div><span style="font-size:40px;color:#fff">☏ &nbsp; ▭</span></div>'
    '<div style="position:absolute;top:310px;left:40px;right:40px;display:flex;flex-direction:column">'
    '<div class="msg them" style="background:#262626;color:#fff;max-width:88%">EARLY BLACK FRIDAY at Ice &amp; Gold. Order $125+ and the 6mm studs are free until Nov 25 🖤</div>'
    f'<div style="width:62%;border-radius:36px;overflow:hidden;border:1px solid #333"><img src="{A}stud-2.jpg" style="display:block;width:100%;height:330px;object-fit:cover;object-position:50% 40%"></div>'
    '<div class="msg them" style="background:#262626;color:#fff">wait where are the studs from? 😍</div>'
    '<div class="msg me" style="background:#3797F0">Ice &amp; Gold. They came free with my order, anything over $125 until the 25th. iceandgold.com</div>'
    '<div style="text-align:right;color:#8e8e8e;font-size:26px;margin-top:10px;padding-right:10px">Seen</div></div>'
    '', dark=True))


def main():
    for name, a in ADS.items():
        page(name, a['body'], bg=a.get('bg', '#F6F0E6'), cls=a.get('cls', ''))
    print('wrote', sorted(ADS))


if __name__ == '__main__':
    main()
