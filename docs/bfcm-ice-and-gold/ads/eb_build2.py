"""Ice & Gold Early Black Friday, the last 6 (eb-10..eb-15) from plan.py, built once the 6mm studs had real photos
(assets/bf/stud-*). Offer first on every ad (FREE studs over $125), each ad its own offer treatment, no shared bar,
real Shopify pixels only (no AI). Lines eb-13/14/15 were planned as AI scenes; built as Code/Takomo on real photos
instead so the batch is review-ready today. render.ps1 -> out/eb-XX.png. Words inside y 135..1215.
"""
from bf_build import page, ios, A, row

ADS = {}
WHEN = 'Nov 2 to 25'
MONO = "'IBM Plex Mono',monospace"

# ---------- eb-10 Shopify cart: the studs as a $0.00 line ----------
ADS['eb-10'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="height:110px;display:flex;align-items:center;justify-content:center;border-bottom:2px solid #eee;font-size:34px;letter-spacing:8px;font-weight:700">ICE &amp; GOLD<span style="position:absolute;right:60px;font-size:32px;letter-spacing:0;font-weight:500">Cart (2)</span></div>'
    '<div style="position:absolute;top:262px;left:0;right:0;background:#0A0806;color:#F0D080;text-align:center;padding:22px;font-size:32px;font-weight:800;letter-spacing:4px;text-transform:uppercase">Early Black Friday · free studs added</div>'
    '<div style="position:absolute;top:350px;left:60px;right:60px">'
    + row('spi-0.jpg', 'Spiral Set', '$149.00', 'Necklace + earrings') + row('stud-1.jpg', '6mm Gold Studs', '<span style="color:#1A7F4B">$0.00</span>', 'Free on orders over $125')
    + '<div style="font-size:34px;margin-top:14px"><div style="display:flex;justify-content:space-between;padding:8px 0;color:#555"><span>Subtotal</span><span>$149.00</span></div>'
    '<div style="display:flex;justify-content:space-between;padding:8px 0;color:#1A7F4B;font-weight:700"><span>Early Black Friday gift</span><span>Free studs</span></div>'
    '<div style="display:flex;justify-content:space-between;padding:8px 0;color:#555"><span>Shipping</span><span>Free</span></div>'
    '<div style="display:flex;justify-content:space-between;padding:18px 0 0;border-top:3px solid #111;font-size:48px;font-weight:800;margin-top:8px"><span>Total</span><span>$149.00</span></div></div>'
    '<div style="margin:26px 0 0;background:#111;color:#fff;border-radius:14px;text-align:center;padding:30px;font-size:38px;font-weight:700">Check out</div>'
    f'<div style="margin-top:22px;font-size:26px;color:#777;text-align:center">Free 6mm studs on any order over $125 · {WHEN}</div></div>'))

# ---------- eb-11 The studs, huge, with a round sticker ----------
ADS['eb-11'] = dict(bg='#F6F0E6', body=
    f'<img src="{A}stud-1.jpg" style="position:absolute;left:0;top:270px;width:1080px;height:1080px;object-fit:cover">'
    '<div style="position:absolute;left:0;right:0;top:270px;height:140px;background:linear-gradient(#F6F0E6,rgba(246,240,230,0))"></div>'
    '<div style="position:absolute;left:80px;right:80px;top:140px">'
    '<div class="serif" style="font-size:118px;font-weight:600;line-height:.95">The studs are <span class="gold">the gift to you.</span></div>'
    f'<div style="font-size:34px;color:#4A3F33;margin-top:22px;font-weight:600">6mm gold studs, free on any order over $125.</div></div>'
    '<div style="position:absolute;right:70px;top:720px;width:300px;height:300px;border-radius:50%;background:#0A0806;color:#F0D080;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;transform:rotate(-8deg);font-family:Inter,sans-serif;box-shadow:0 20px 40px rgba(0,0,0,.3)">'
    '<div style="font-size:24px;font-weight:800;letter-spacing:2px;text-transform:uppercase;line-height:1.1">Early Black<br>Friday</div><div class="serif" style="font-size:88px;font-weight:700;line-height:1;margin-top:4px">FREE</div><div style="font-size:24px;font-weight:700;margin-top:6px">over $125</div></div>'
    f'<div style="position:absolute;left:80px;bottom:150px;font-family:{MONO};font-size:22px;letter-spacing:3px;text-transform:uppercase;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.6)">{WHEN} · 18K gold over stainless steel · iceandgold.com</div>')

# ---------- eb-12 Pair still: the set and the studs, two real photos, one frame ----------
def panel(img, pos, label, price, color):
    return (f'<div style="flex:1;position:relative;overflow:hidden;background:#fff"><img src="{A}{img}" style="width:100%;height:100%;object-fit:cover;object-position:{pos}">'
            f'<div style="position:absolute;left:30px;bottom:26px;font-family:{MONO};font-size:22px;letter-spacing:2px;text-transform:uppercase;color:#4A3F33">{label}</div>'
            f'<div class="serif" style="position:absolute;right:30px;bottom:18px;font-size:60px;font-weight:700;color:{color}">{price}</div></div>')
ADS['eb-12'] = dict(bg='#F6F0E6', body=
    '<div style="position:absolute;left:80px;right:80px;top:140px">'
    '<div class="bf gold" style="font-size:40px;margin-bottom:8px">Early Black Friday</div><div class="serif" style="font-size:96px;font-weight:600;line-height:.95">Buy the set.<br><span class="gold">Keep the studs.</span></div>'
    f'<div style="font-size:32px;color:#4A3F33;margin-top:18px;font-weight:600">Lariat Heart Set $169. The 6mm studs come free on any order over $125. {WHEN}.</div></div>'
    '<div style="position:absolute;left:80px;right:80px;top:520px;height:620px;display:flex;gap:4px;border:2px solid #E4DCD0;background:#E4DCD0">'
    + panel('lhs-0.jpg', '50% 50%', 'Lariat Heart Set', '$169', '#1C1712') + panel('stud-1.jpg', '50% 55%', '6mm Gold Studs', 'free', '#1A7F4B')
    + '</div><div class="tag" style="bottom:150px">Early Black Friday · free studs over $125 · iceandgold.com</div>')

# ---------- eb-13 Gmail order confirmation: the studs are in the order ----------
def item(img, nm, sub, pr, green=False):
    return (f'<div style="display:flex;gap:22px;align-items:center;padding:18px 0;border-bottom:2px solid #eee"><div style="width:110px;height:110px;border-radius:10px;overflow:hidden;background:#f4f1ec;flex:none"><img src="{A}{img}" style="width:100%;height:100%;object-fit:cover"></div>'
            f'<div style="flex:1"><div style="font-size:32px;font-weight:500">{nm}</div><div style="font-size:26px;color:#5f6368">{sub}</div></div><div style="font-size:32px;font-weight:500;color:{"#1A7F4B" if green else "#202124"}">{pr}</div></div>')
ADS['eb-13'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="font-family:Roboto,Arial;padding:20px 50px 0">'
    '<div style="display:flex;justify-content:space-between;color:#444;font-size:44px"><span>←</span><span>⬇ &nbsp; 🗑 &nbsp; ✉ &nbsp; ⋮</span></div>'
    '<div style="font-size:50px;font-weight:500;margin:36px 0 24px;line-height:1.2">Early Black Friday order confirmed. Your free studs are in it. <span style="font-size:36px;color:#5f6368">☆</span></div>'
    '<div style="display:flex;gap:22px;align-items:center"><div style="width:86px;height:86px;border-radius:50%;background:#8C5E12;color:#fff;display:flex;align-items:center;justify-content:center;font-size:40px;font-weight:500">I</div><div style="flex:1"><div style="font-size:34px;font-weight:500">Ice &amp; Gold <span style="color:#5f6368;font-weight:400;font-size:28px">Sun, Nov 8, 1:14 PM</span></div><div style="font-size:28px;color:#5f6368">to me ⌄</div></div><span style="font-size:40px;color:#5f6368">↩ &nbsp; ⋮</span></div>'
    '<div style="font-size:34px;line-height:1.5;margin-top:36px;color:#202124">Hi Lola, thank you for your order. Because it is over $125, a pair of 6mm gold studs is in the box on us. Early Black Friday runs Nov 2 to 25.</div>'
    '<div style="margin-top:30px">' + item('wds-4.jpg', 'Water Drop Set', 'Necklace + earrings', '$129.00') + item('stud-1.jpg', '6mm Gold Studs', 'Early Black Friday gift, orders over $125', '$0.00', True)
    + '<div style="display:flex;justify-content:space-between;padding:22px 0 0;font-size:40px;font-weight:700"><span>Total</span><span>$129.00</span></div></div>'
    '<div style="margin-top:34px;display:inline-block;background:#1a73e8;color:#fff;border-radius:999px;padding:20px 40px;font-size:30px;font-weight:500">View your order</div></div>'))

# ---------- eb-14 Three pairs on black: two real pairs plus the free studs ----------
STACK = [('gle-0.jpg', 'Gold Link Earrings', '$79'), ('mml-3.png', 'Mixed Metal Link Earrings', '$79'), ('stud-3.jpg', '6mm Gold Studs', 'free')]
ADS['eb-14'] = dict(bg='#0A0806', cls='dark', body=
    '<div style="position:absolute;left:80px;right:80px;top:140px">'
    '<div class="bf" style="font-size:44px;color:#F0D080">Early Black Friday</div><div style="font-size:28px;color:#C9B48A;font-weight:700;letter-spacing:4px;text-transform:uppercase;margin-top:4px">free studs over $125</div>'
    '<div class="serif foil" style="font-size:124px;font-weight:700;line-height:.92;margin-top:8px">Three pairs.<br>$158.</div>'
    '<div style="margin-top:36px;border-top:2px solid #3a2d14">'
    + ''.join(f'<div style="display:flex;align-items:center;gap:28px;padding:18px 0;border-bottom:2px solid #3a2d14"><div style="width:170px;height:170px;border-radius:16px;overflow:hidden;flex:none"><img src="{A}{im}" style="width:100%;height:100%;object-fit:cover"></div>'
              f'<div style="flex:1;font-size:36px;color:#fff;font-weight:500">{nm}</div><div class="serif" style="font-size:64px;font-weight:700;color:{"#7ED39A" if pr == "free" else "#F0D080"}">{pr}</div></div>' for im, nm, pr in STACK)
    + '</div><div style="padding-top:20px;font-size:28px;color:#C9B48A">The earrings you never take off, plus a pair you do not have to.</div></div>'
    f'<div class="tag">{WHEN} · iceandgold.com</div>')

# ---------- eb-15 Caption on the real studs photo ----------
def hl(t, fs):
    return f'<span style="background:#000;color:#fff;padding:6px 16px;line-height:1.55;box-decoration-break:clone;-webkit-box-decoration-break:clone;font-size:{fs}px;font-weight:800">{t}</span>'
ADS['eb-15'] = dict(bg='#000', cls='dark', body=
    f'<img src="{A}stud-2.jpg" style="position:absolute;inset:0;width:1080px;height:1350px;object-fit:cover;object-position:50% 40%">'
    f'<div style="position:absolute;left:70px;right:70px;top:170px;font-family:Inter,sans-serif;text-align:center">{hl("EARLY BLACK FRIDAY", 44)}<br><br>{hl("a free pair of studs showed up with my order", 54)}</div>'
    f'<div style="position:absolute;left:90px;right:90px;top:1010px;font-family:Inter,sans-serif;text-align:center">{hl("Ice &amp; Gold · 6mm gold studs free on any order over $125", 30)}<br><br>{hl(WHEN + " · iceandgold.com", 26)}</div>')


def main():
    for name, a in ADS.items():
        page(name, a['body'], bg=a.get('bg', '#F6F0E6'), cls=a.get('cls', ''))
    print('wrote', sorted(ADS))


if __name__ == '__main__':
    main()
