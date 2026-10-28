"""Ice & Gold Gift cards: the 3 Code ads (gc-01..gc-03) from plan.py. Runs Dec 19 to 24, after the ship cutoff.
DRAFTS: on 2026-10-18 iceandgold.com sells no gift card (no product, no search hit), so these wait on Fela switching
Shopify gift cards on (tracker need i1). Amounts $100 / $150 / $250 are the assumed denominations; $50 was dropped
because it buys nothing on the site. render.ps1 -> out/gc-XX.png. Words inside y 135..1215.
"""
from bf_build import page, ios, A

ADS = {}


def card(amount, width=620, tilt=0):
    """The gift card itself: black, gold wordmark, amount. Drawn, since the store has no gift card artwork yet."""
    h = int(width * 0.63)
    return (f'<div style="width:{width}px;height:{h}px;border-radius:{int(width*.05)}px;background:linear-gradient(135deg,#1a1510,#050403 60%,#16110a);'
            f'box-shadow:0 30px 60px rgba(0,0,0,.35),inset 0 0 0 2px rgba(240,208,128,.35);position:relative;overflow:hidden;transform:rotate({tilt}deg)">'
            f'<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 80% 0%,rgba(240,208,128,.18),transparent 55%)"></div>'
            f'<div class="serif foil" style="position:absolute;left:{int(width*.08)}px;top:{int(h*.12)}px;font-size:{int(width*.085)}px;font-weight:700;letter-spacing:{int(width*.012)}px">ICE &amp; GOLD</div>'
            f'<div style="position:absolute;left:{int(width*.08)}px;bottom:{int(h*.12)}px;color:#C9B48A;font-size:{int(width*.036)}px;letter-spacing:{int(width*.008)}px;font-weight:700;font-family:Inter,sans-serif">GIFT CARD</div>'
            f'<div class="serif foil" style="position:absolute;right:{int(width*.08)}px;bottom:{int(h*.07)}px;font-size:{int(width*.16)}px;font-weight:700;line-height:1">${amount}</div></div>')


# ---------- gc-01 iMessage, Christmas Eve ----------
ADS['gc-01'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="height:300px;background:#F7F7F7;border-bottom:2px solid #DDD">'
    '<div class="blue" style="position:absolute;left:40px;top:30px;font-size:52px">‹ <span style="font-size:34px;vertical-align:middle;background:#0A84FF;color:#fff;border-radius:30px;padding:4px 18px">2</span></div>'
    '<div style="position:absolute;right:60px;top:40px;font-size:48px" class="blue">▭</div>'
    '<div style="position:absolute;left:50%;top:26px;transform:translateX(-50%);text-align:center"><div style="width:150px;height:150px;border-radius:50%;background:linear-gradient(#9C9CA3,#6E6E73);margin:0 auto;display:flex;align-items:center;justify-content:center;color:#fff;font-size:60px;font-weight:600">B</div><div style="font-size:30px;margin-top:10px">Bri <span style="color:#999">›</span></div></div></div>'
    '<div style="position:absolute;top:400px;left:44px;right:44px;display:flex;flex-direction:column"><div class="time">Thu, Dec 24 at 9:40 PM</div>'
    '<div style="width:62%;margin-top:10px;margin-left:auto;border-radius:36px;overflow:hidden;background:#F2F2F7;border:2px solid #E5E5EA">'
    '<div style="background:#E9E4DA;padding:20px 0;display:flex;justify-content:center">' + card(100, 400, -3) + '</div>'
    '<div style="padding:18px 26px"><div style="font-size:32px;font-weight:600;line-height:1.2">Ice &amp; Gold gift card · $100</div><div style="font-size:26px;color:#8e8e93;margin-top:4px">iceandgold.com</div></div></div>'
    '<div class="msg me">Merry Christmas. Pick your gold ❤️</div>'
        '<div class="msg me">came by email in 2 minutes 😅</div>'
    '</div>'))

# ---------- gc-02 Gmail, the gift card email ----------
ADS['gc-02'] = dict(bg='#fff', body=ios(
    '<div class="nav" style="font-family:Roboto,Arial;padding:20px 50px 0">'
    '<div style="display:flex;justify-content:space-between;color:#444;font-size:44px"><span>←</span><span>⬇ &nbsp; 🗑 &nbsp; ✉ &nbsp; ⋮</span></div>'
    '<div style="font-size:50px;font-weight:500;margin:26px 0 22px;line-height:1.2">You&#39;ve received an Ice &amp; Gold gift card <span style="font-size:36px;color:#5f6368">☆</span></div>'
    '<div style="display:flex;gap:22px;align-items:center"><div style="width:86px;height:86px;border-radius:50%;background:#0A0806;color:#F0D080;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:700">I&amp;G</div><div style="flex:1"><div style="font-size:34px;font-weight:500">Ice &amp; Gold <span style="color:#5f6368;font-weight:400;font-size:28px">Dec 24, 8:12 PM</span></div><div style="font-size:28px;color:#5f6368">to me ⌄</div></div><span style="font-size:40px;color:#5f6368">↩ &nbsp; ⋮</span></div>'
    '<div style="margin-top:30px;font-size:36px;line-height:1.45;color:#202124">Dee sent you a $100 gift card.</div>'
    '<div style="margin-top:20px;border-left:6px solid #C8962E;padding:6px 0 6px 26px;font-size:40px;line-height:1.35;color:#202124;font-style:italic">"Get the chain you keep looking at. Merry Christmas."</div>'
    '<div style="margin-top:30px;display:flex;justify-content:center">' + card(100, 600, 0) + '</div>'
    '<div style="margin:30px auto 0;width:560px;background:#111;color:#fff;border-radius:14px;text-align:center;padding:28px;font-size:34px;font-weight:700">Shop with your card</div></div>'))

# ---------- gc-03 What each amount buys ----------
RUNGS = [(100, 'gle-0.jpg', 'Gold Link Earrings', '$79'), (150, 'wds-4.jpg', 'Water Drop Set', '$129'), (250, 'gls-1.jpg', 'Gold Link Set', '$249')]
ADS['gc-03'] = dict(bg='#0A0806', cls='dark', body=
    '<div style="position:absolute;left:80px;right:80px;top:150px">'
    '<div class="bf" style="font-size:40px;color:#C9B48A">Missed the cutoff?</div>'
    '<div class="serif foil" style="font-size:118px;font-weight:700;line-height:.95;margin-top:6px">Let her pick.</div>'
    '<div style="font-size:32px;color:#fff;margin-top:16px">An Ice &amp; Gold gift card. It lands in her email in minutes.</div>'
    '<div style="margin-top:40px;border-top:2px solid #3a2d14">'
    + ''.join(f'<div style="display:flex;align-items:center;gap:30px;padding:22px 0;border-bottom:2px solid #3a2d14">'
              f'<div class="serif foil" style="width:220px;font-size:96px;font-weight:700;line-height:1">${amt}</div>'
              f'<div style="width:150px;height:150px;border-radius:16px;overflow:hidden;flex:none"><img src="{A}{im}" style="width:100%;height:100%;object-fit:cover"></div>'
              f'<div style="flex:1"><div style="font-size:24px;letter-spacing:3px;text-transform:uppercase;color:#C9B48A;font-weight:700">covers the</div><div style="font-size:36px;color:#fff;font-weight:600;line-height:1.15">{nm}</div><div style="font-size:28px;color:#C9B48A">{pr}</div></div></div>' for amt, im, nm, pr in RUNGS)
    + '</div></div><div class="tag">Dec 19 to 24 · iceandgold.com</div>')


def main():
    for name, a in ADS.items():
        page(name, a['body'], bg=a.get('bg', '#F6F0E6'), cls=a.get('cls', ''))
    print('wrote', sorted(ADS))


if __name__ == '__main__':
    main()
