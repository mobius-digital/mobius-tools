"""Ice & Gold Gifting: the 7 Code ads (g-08..g-14) from plan.py. Full price, so the reason is the person, the
box and the date. Claims checked on the site 2026-10-18: gift wrap is a real product (Gift Wrapping, $19.99, no
name field, final sale) so no ad says "free wrap" or "with a name"; "Order by Dec 18" is the plan's working cutoff
(Fela to confirm). g-13 uses a verified homepage review (Kelly Starling, compass pendant) because the 6mm chain has
no reviews on the site. render.ps1 -> out/g-XX.png. Words inside y 135..1215.
"""
from bf_build import page, ios, status, A, rung

ADS = {}
CUT = 'Order by Dec 18'

# ---------- g-08 Order-by calendar ----------
DAYS = [''] * 1 + [str(d) for d in range(1, 32)]  # Dec 1 2026 is a Tuesday -> one blank (Mon first)
cell = lambda d: (f'<div style="height:92px;display:flex;align-items:center;justify-content:center;font-size:34px;position:relative;color:{"#B9AE9C" if d and int(d) > 18 else "#1C1712"}">'
                  + (f'<span style="position:absolute;inset:6px;border:5px solid #C8962E;border-radius:50%;transform:rotate(-6deg)"></span><b style="color:#8C5E12">{d}</b>' if d == '18' else d) + '</div>')
ADS['g-08'] = dict(bg='#F6F0E6', body=
    f'<img src="{A}lhs-0.jpg" style="position:absolute;right:-60px;top:-40px;width:520px;transform:rotate(8deg);mix-blend-mode:multiply;opacity:.92">'
    '<div style="position:absolute;left:80px;right:80px;top:150px">'
    '<div class="bf gold" style="font-size:40px">Christmas gifts</div>'
    '<div class="serif" style="font-size:112px;font-weight:600;line-height:.95;margin-top:6px">Order by<br><span class="gold">Dec 18.</span></div>'
    '<div style="font-size:32px;color:#4A3F33;margin-top:22px;max-width:620px;line-height:1.3">Under the tree by Christmas. After the 18th it is a gift card.</div></div>'
    '<div style="position:absolute;left:80px;right:80px;top:600px;background:#FFFDF9;border:2px solid #E4DCD0;padding:30px 36px 20px;box-shadow:0 24px 50px rgba(40,25,5,.12)">'
    '<div style="display:flex;justify-content:space-between;align-items:baseline"><span class="serif" style="font-size:52px;font-weight:600">December</span><span style="font-family:\'IBM Plex Mono\',monospace;font-size:22px;color:#8A7A66">2026</span></div>'
    '<div style="display:grid;grid-template-columns:repeat(7,1fr);margin-top:14px;font-size:22px;letter-spacing:2px;color:#8A7A66;font-weight:700;text-align:center">' + ''.join(f'<div>{d}</div>' for d in ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']) + '</div>'
    '<div style="display:grid;grid-template-columns:repeat(7,1fr);border-top:2px solid #E4DCD0;margin-top:8px">' + ''.join(cell(d) for d in DAYS[:28]) + '</div></div>'
    '<div class="tag">Gift wrap at checkout · iceandgold.com</div>')

# ---------- g-09 Gift guide under $100 ----------
G9 = [('thn-2.jpg', 'Twisted Herringbone Necklace', '$69'), ('gle-0.jpg', 'Gold Link Earrings', '$79'), ('pvl-1.webp', 'Pave Letter Pendant', '$79'), ('ltr-0.jpg', 'Letter Pendant, Cuban chain', '$89')]
ADS['g-09'] = dict(bg='#F6F0E6', body=
    '<div style="position:absolute;left:80px;right:80px;top:150px">'
    '<div class="bf gold" style="font-size:40px">Gift guide</div>'
    '<div class="serif" style="font-size:118px;font-weight:600;line-height:.95;margin-top:6px">Gifts under <span class="gold">$100.</span></div>'
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:26px;margin-top:40px">'
    + ''.join(f'<div style="background:#FFFDF9;border:2px solid #E4DCD0"><div style="height:300px;overflow:hidden"><img src="{A}{im}" style="width:100%;height:100%;object-fit:cover"></div>'
              f'<div style="padding:16px 20px;display:flex;justify-content:space-between;align-items:baseline;gap:10px"><span style="font-size:26px;font-weight:600;line-height:1.15">{nm}</span><span class="serif" style="font-size:44px;font-weight:700;color:#8C5E12;flex:none">{pr}</span></div></div>' for im, nm, pr in G9)
    + '</div></div><div class="tag">18K gold over stainless steel · order by Dec 18</div>')

# ---------- g-10 Gift guide by person ----------
G10 = [('Mom', 'wds-4.jpg', 'Water Drop Set', '$129'), ('Sis', 'gle-0.jpg', 'Gold Link Earrings', '$79'), ('Him', 'c6-0.jpg', '6mm Gold Cuban', '$89'), ('You', 'spi-0.jpg', 'Spiral Set', '$149')]
ADS['g-10'] = dict(bg='#0A0806', cls='dark', body=
    '<div style="position:absolute;left:80px;right:80px;top:150px">'
    '<div class="bf" style="font-size:40px;color:#C9B48A">Christmas, sorted</div>'
    '<div class="serif foil" style="font-size:108px;font-weight:700;line-height:.95;margin-top:6px">One order.<br>Everyone covered.</div>'
    '<div style="margin-top:36px;border-top:2px solid #3a2d14">'
    + ''.join(f'<div style="display:flex;align-items:center;gap:26px;padding:16px 0;border-bottom:2px solid #3a2d14"><div style="width:120px;font-family:\'Caveat\',cursive;font-size:52px;color:#F0D080;font-weight:700">{tag}</div>'
              f'<div style="width:120px;height:120px;border-radius:14px;overflow:hidden;flex:none"><img src="{A}{im}" style="width:100%;height:100%;object-fit:cover"></div>'
              f'<div style="flex:1;font-size:32px;color:#fff;font-weight:500">{nm}</div><div class="serif" style="font-size:48px;font-weight:700;color:#F0D080">{pr}</div></div>' for tag, im, nm, pr in G10)
    + '</div><div style="display:flex;justify-content:space-between;padding-top:18px;font-size:30px;color:#C9B48A"><span>Four gifts, one box each</span><span class="serif" style="font-size:40px;color:#fff;font-weight:700">$446</span></div></div>'
    '<div class="tag">Gift wrap at checkout · order by Dec 18</div>')

# ---------- g-11 Gift wrap product page (iOS Safari, full bleed) ----------
ADS['g-11'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="height:110px;display:flex;align-items:center;justify-content:center;border-bottom:2px solid #eee;font-size:34px;letter-spacing:8px;font-weight:700">ICE &amp; GOLD<span style="position:absolute;right:60px;font-size:30px;letter-spacing:0;font-weight:500">Bag (2)</span></div>'
    f'<div style="position:absolute;top:262px;left:0;right:0;height:560px;background:#F3F1EC;overflow:hidden"><img src="{A}wrap-0.png" style="width:100%;height:100%;object-fit:cover"></div>'
    '<div style="position:absolute;top:850px;left:60px;right:60px">'
    '<div style="display:flex;justify-content:space-between;align-items:baseline"><div style="font-size:44px;font-weight:700">Gift Wrapping</div><div style="font-size:40px;font-weight:600">$19.99</div></div>'
    '<div style="font-size:30px;color:#555;margin-top:10px;line-height:1.35">Boxed, ribboned, tagged. Arrives ready to hand over.</div>'
    '<div style="margin-top:30px;background:#111;color:#fff;border-radius:14px;text-align:center;padding:30px;font-size:36px;font-weight:700">Add to bag</div>'
    '<div style="margin-top:22px;font-size:26px;color:#777;text-align:center">Order by Dec 18 for Christmas</div></div>'
    '<div class="bf" style="position:absolute;top:290px;left:60px;background:#0A0806;color:#F0D080;font-size:28px;padding:14px 24px;letter-spacing:4px">No wrapping needed</div>'))

# ---------- g-12 iMessage hint ----------
ADS['g-12'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="height:300px;background:#F7F7F7;border-bottom:2px solid #DDD">'
    '<div class="blue" style="position:absolute;left:40px;top:30px;font-size:52px">‹ <span style="font-size:34px;vertical-align:middle;background:#0A84FF;color:#fff;border-radius:30px;padding:4px 18px">1</span></div>'
    '<div style="position:absolute;right:60px;top:40px;font-size:48px" class="blue">▭</div>'
    '<div style="position:absolute;left:50%;top:26px;transform:translateX(-50%);text-align:center"><div style="width:150px;height:150px;border-radius:50%;background:linear-gradient(#9C9CA3,#6E6E73);margin:0 auto;display:flex;align-items:center;justify-content:center;color:#fff;font-size:60px;font-weight:600">D</div><div style="font-size:30px;margin-top:10px">Daniel ❤️ <span style="color:#999">›</span></div></div></div>'
    '<div style="position:absolute;top:420px;left:44px;right:44px;display:flex;flex-direction:column"><div class="time">Thu, Dec 10 at 9:14 PM</div>'
    '<div class="msg me">this is the hint 😌</div>'
    f'<div style="width:70%;margin-top:14px;margin-left:auto;border-radius:36px;overflow:hidden;background:#F2F2F7;border:2px solid #E5E5EA"><img src="{A}lhs-0.jpg" style="display:block;width:100%;height:360px;object-fit:cover">'
    '<div style="padding:18px 26px"><div style="font-size:32px;font-weight:600;line-height:1.2">Lariat Heart Set · $169</div><div style="font-size:26px;color:#8e8e93;margin-top:4px">iceandgold.com</div></div></div>'
    '<div class="msg me">order by dec 18 btw</div>'
    '<div class="msg them">noted 😅</div>'
    '<div style="text-align:right;color:#8e8e8e;font-size:26px;margin-top:6px;padding-right:10px">Read 9:16 PM</div></div>'))

# ---------- g-13 Review card (verified homepage review) ----------
ADS['g-13'] = dict(bg='#0A0806', cls='dark', body=
    f'<img src="{A}cmp-2.jpg" style="position:absolute;top:0;left:0;width:1080px;height:760px;object-fit:cover;object-position:50% 40%">'
    '<div class="bf" style="position:absolute;top:150px;left:80px;background:#F0D080;color:#0A0806;font-size:30px;padding:16px 26px">The gift that gets a text back</div>'
    '<div style="position:absolute;top:560px;left:80px;right:80px;background:#fff;border-radius:30px;padding:46px 50px;box-shadow:0 30px 70px rgba(0,0,0,.4);color:#1C1712">'
    '<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-size:36px;letter-spacing:6px;color:#D69A2D">★★★★★</div><div style="font-size:22px;color:#1A7F4B;font-weight:600;border:2px solid #1A7F4B;border-radius:999px;padding:6px 16px">Verified buyer</div></div>'
    '<div class="serif" style="font-size:50px;line-height:1.1;margin-top:22px;font-style:italic">"Feels really high quality and I love all the little details. So unique and feels very meaningful to me at this time in my life. And the packaging is so chic!"</div>'
    '<div style="font-size:26px;color:#6B6158;margin-top:18px">Kelly S. · Compass Pendant with Chain, $89</div>'
    '<div style="margin-top:30px;border-top:2px solid #E4DCD0;padding-top:26px;display:flex;justify-content:space-between;align-items:center"><div style="font-size:32px;font-weight:800">Order by Dec 18 for Christmas</div><div style="font-size:26px;color:#8C5E12;font-weight:700">gift wrap at checkout</div></div></div>')

# ---------- g-14 Order tracking (iOS Safari, full bleed) ----------
STEPS = [('Ordered', 'Sat, Dec 12', True), ('Shipped from Atlanta', 'Sun, Dec 13', True), ('Out for delivery', 'Tue, Dec 16', True), ('Delivered', 'Tue, Dec 16 · 2:41 PM', True)]
ADS['g-14'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="height:110px;display:flex;align-items:center;justify-content:center;border-bottom:2px solid #eee;font-size:34px;letter-spacing:8px;font-weight:700">ICE &amp; GOLD</div>'
    '<div style="position:absolute;top:262px;left:0;right:0;height:380px;background:#E8ECE6;overflow:hidden">'
    '<div style="position:absolute;inset:0;background-image:linear-gradient(#fff 3px,transparent 3px),linear-gradient(90deg,#fff 3px,transparent 3px);background-size:140px 140px;opacity:.9"></div>'
    '<div style="position:absolute;left:-40px;top:140px;width:1200px;height:34px;background:#F6E7B8;transform:rotate(-9deg)"></div><div style="position:absolute;left:300px;top:-60px;width:28px;height:600px;background:#fff;transform:rotate(14deg)"></div>'
    '<div style="position:absolute;left:512px;top:150px;width:56px;height:56px;border-radius:50% 50% 50% 0;background:#1A7F4B;transform:rotate(-45deg);box-shadow:0 10px 24px rgba(0,0,0,.25)"></div>'
    '<div style="position:absolute;left:440px;top:230px;background:#fff;border-radius:12px;padding:8px 16px;font-size:24px;font-weight:600;box-shadow:0 6px 18px rgba(0,0,0,.15)">Delivered</div></div>'
    '<div style="position:absolute;top:670px;left:60px;right:60px">'
    '<div style="font-size:50px;font-weight:800;line-height:1.1">Delivered. <span style="color:#1A7F4B">Dec 16.</span></div>'
    '<div style="font-size:28px;color:#777;margin-top:8px">Order #41872 · Lariat Heart Set · gift wrapped</div>'
    '<div style="margin-top:28px;border-top:2px solid #eee">'
    + ''.join(f'<div style="display:flex;align-items:center;gap:22px;padding:16px 0;border-bottom:2px solid #eee"><div style="width:30px;height:30px;border-radius:50%;background:#1A7F4B;color:#fff;font-size:20px;text-align:center;line-height:30px">✓</div><div style="flex:1;font-size:30px;font-weight:600">{s}</div><div style="font-size:26px;color:#777">{d}</div></div>' for s, d, _ in STEPS)
    + '</div></div>'
    '<div class="bf" style="position:absolute;top:290px;left:60px;background:#0A0806;color:#F0D080;font-size:28px;padding:14px 24px;letter-spacing:4px">Order by Dec 18 · under the tree Dec 24</div>'))


def main():
    for name, a in ADS.items():
        page(name, a['body'], bg=a.get('bg', '#F6F0E6'), cls=a.get('cls', ''))
    print('wrote', sorted(ADS))


if __name__ == '__main__':
    main()
