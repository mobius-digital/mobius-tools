"""Ice & Gold Cyber Monday last call: the 3 Code ads (cm-01..cm-03) from plan.py. Same rules as bf_build.py
(full-bleed iOS, deal readable in one second, words inside y 135..1215). render.ps1 -> out/cm-XX.png.
"""
from bf_build import page, ios, status, line, A, thread

ADS = {}

from bf_build import rung
ADS['cm-00'] = dict(bg='#0A0806', cls='dark', body=
    '<div style="position:absolute;left:80px;right:80px;top:140px">'
    '<div class="bf" style="font-size:44px;color:#fff">Cyber Monday</div>'
    '<div class="serif foil" style="font-size:130px;font-weight:700;line-height:.9;margin-top:10px">Last day.<br>Up to $100 off.</div>'
    '<div style="margin-top:40px">' + rung(100, 25, False) + rung(200, 60, True) + rung(300, 100, True) + '</div>'
    '<div style="border-top:2px solid #3a2d14;padding-top:22px;font-size:28px;color:#C9B48A;font-weight:600">Ends 11:59 PM Monday Nov 30 · dollars off at checkout, no code · iceandgold.com</div></div>')

NOTIF = lambda when, big, text: (
    '<div style="background:rgba(255,255,255,.84);backdrop-filter:blur(30px);border-radius:46px;padding:28px 36px;color:#000;font-family:Inter,sans-serif;margin-top:22px">'
    '<div style="display:flex;align-items:center;gap:22px"><div style="width:84px;height:84px;border-radius:20px;background:#0A0806;color:#F0D080;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:30px;flex:none">I&amp;G</div>'
    f'<div style="flex:1"><div style="display:flex;justify-content:space-between"><span style="font-size:34px;font-weight:700">Ice &amp; Gold</span><span style="font-size:28px;color:#555">{when}</span></div>'
    + (f'<div style="font-size:42px;font-weight:800;line-height:1.1;margin-top:4px">{big}</div>' if big else '')
    + f'<div style="font-size:33px;line-height:1.25;margin-top:4px">{text}</div></div></div></div>')

# ---------- cm-01 Lock screen countdown ----------
ADS['cm-01'] = dict(bg='#000', cls='dark', body=
    f'<img src="{A}gle-1.jpg" style="position:absolute;inset:0;width:1080px;height:1350px;object-fit:cover;object-position:35% 30%">'
    '<div style="position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.4),rgba(0,0,0,.1) 40%,rgba(0,0,0,.5))"></div>'
    + status(True) +
    '<div style="position:absolute;top:170px;left:0;right:0;text-align:center;color:#fff;font-family:Inter,-apple-system,sans-serif">'
    '<div style="font-size:36px;font-weight:600">Monday, November 30</div>'
    '<div style="font-size:228px;font-weight:700;line-height:1;margin-top:6px;letter-spacing:-6px">11:58</div></div>'
    '<div style="position:absolute;top:540px;left:44px;right:44px">'
    + NOTIF('now', 'Ends tonight.', 'Up to $100 off + free studs until 11:59 PM. Gold Link Set $249, today $189.')
    + NOTIF('2h ago', '', 'Cyber Monday: spend $100 save $25 · $200 save $60 + studs · $300 save $100 + studs. No code.')
    + '</div>'
    '<div style="position:absolute;bottom:60px;left:0;right:0;text-align:center;color:#fff;font-size:30px;font-weight:600;opacity:.85">iceandgold.com</div>'
    '<div style="position:absolute;bottom:22px;left:50%;transform:translateX(-50%);width:380px;height:12px;border-radius:6px;background:#fff;opacity:.9"></div>')

# ---------- cm-02 iMessage ----------
ADS['cm-02'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="height:300px;background:#F7F7F7;border-bottom:2px solid #DDD">'
    '<div class="blue" style="position:absolute;left:40px;top:30px;font-size:52px">‹ <span style="font-size:34px;vertical-align:middle;background:#0A84FF;color:#fff;border-radius:30px;padding:4px 18px">3</span></div>'
    '<div style="position:absolute;right:60px;top:40px;font-size:48px" class="blue">▭</div>'
    '<div style="position:absolute;left:50%;top:26px;transform:translateX(-50%);text-align:center"><div style="width:150px;height:150px;border-radius:50%;background:linear-gradient(#9C9CA3,#6E6E73);margin:0 auto;display:flex;align-items:center;justify-content:center;color:#fff;font-size:60px;font-weight:600">M</div><div style="font-size:30px;margin-top:10px">Mom <span style="color:#999">›</span></div></div></div>'
    + thread('<div class="time">Mon, Nov 30 at 7:48 PM</div>'
    '<div class="msg them">Did you order yet? Ends tonight</div>'
    '<div class="msg me">Doing it now. Not missing the studs</div>'
    '<div style="width:19%;margin-top:14px;margin-left:auto;border-radius:26px;overflow:hidden;flex:none"><img src="out/cm-00.png" style="display:block;width:100%"></div>'
    '<div class="msg me">In the cart. 11:59 and it&#39;s gone</div>')))

# ---------- cm-03 Last receipt ----------
RECEIPT_CLIP = 'clip-path:polygon(0 0,100% 0,100% 98%,96% 100%,92% 98%,88% 100%,84% 98%,80% 100%,76% 98%,72% 100%,68% 98%,64% 100%,60% 98%,56% 100%,52% 98%,48% 100%,44% 98%,40% 100%,36% 98%,32% 100%,28% 98%,24% 100%,20% 98%,16% 100%,12% 98%,8% 100%,4% 98%,0 100%)'
ADS['cm-03'] = dict(bg='#D9D2C7', body=
    '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 30% 20%,#F2EEE8,#CFC6B8 70%)"></div>'
    f'<img src="{A}lhs-1.jpg" style="position:absolute;right:-80px;top:60px;width:560px;transform:rotate(12deg);mix-blend-mode:multiply;opacity:.9">'
    f'<div style="position:absolute;left:120px;top:140px;width:620px;background:#FBFAF6;padding:50px 46px 60px;font-family:\'IBM Plex Mono\',monospace;font-size:26px;line-height:1.7;box-shadow:0 30px 60px rgba(0,0,0,.28);{RECEIPT_CLIP}">'
    '<div style="text-align:center;font-weight:600;font-size:30px;letter-spacing:4px">ICE &amp; GOLD</div><div style="text-align:center;color:#666;font-size:21px">Atlanta, GA · iceandgold.com<br>Mon Nov 30 2026 · 21:40</div>'
    '<div style="text-align:center;font-weight:700;font-size:52px;letter-spacing:4px;margin:22px 0 0;line-height:1.1">CYBER<br>MONDAY</div>'
    '<div style="border-top:2px dashed #999;margin:22px 0"></div>'
    + line('Lariat Heart Set', '$169.00') + line('Gold Link Earrings', '$79.00') + line('Cyber Monday $200+', '-$60.00') + line('FREE STUDS', '$0.00') + line('Shipping', '$0.00')
    + '<div style="border-top:2px dashed #999;margin:22px 0"></div>' + line('TOTAL', '$188.00', True)
    + '<div style="font-size:44px;font-weight:700;text-align:center;margin:14px 0 4px">YOU SAVED $60</div>'
    + '<div style="border-top:2px dashed #999;margin:22px 0"></div><div style="text-align:center;font-size:21px;color:#666">18K gold over stainless steel<br>1-year warranty · 14-day returns<br>ENDS 11:59 PM TONIGHT</div>'
    '<div style="margin:22px auto 0;width:300px;height:56px;background:repeating-linear-gradient(90deg,#111 0 3px,transparent 3px 6px,#111 6px 8px,transparent 8px 13px)"></div></div>'
    '<div style="position:absolute;left:150px;top:930px;transform:rotate(-12deg);border:10px solid #B3261E;color:#B3261E;font-family:Inter,sans-serif;font-weight:900;font-size:96px;letter-spacing:8px;padding:10px 40px;border-radius:14px;opacity:.85;mix-blend-mode:multiply">LAST DAY</div>')


def main():
    for name, a in ADS.items():
        page(name, a['body'], bg=a.get('bg', '#F6F0E6'), cls=a.get('cls', ''))
    print('wrote', sorted(ADS))


if __name__ == '__main__':
    main()
