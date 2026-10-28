"""Ice & Gold Valentine's: the 3 Code ads (v-05..v-07) from plan.py. Runs Jan 14 to Feb 7, full price.
PROPOSAL for Fela: "Order by Feb 9" is the working cutoff (Valentine's 2027 is Sun Feb 14). No "free wrap" or names
(the gift wrap product is $19.99 with no name field). Formats chosen to look nothing like the gifting ads:
dark-mode text on HIS phone (not her light-mode hint), a shipping label (not a calendar), a burgundy quote poster
(not the photo + white review card). render.ps1 -> out/v-XX.png. Words inside y 135..1215.
"""
from bf_build import page, ios, A

ADS = {}
CUT = 'Order by Feb 9'

# ---------- v-05 iMessage on his phone, dark mode ----------
ADS['v-05'] = dict(bg='#000', cls='dark', body=ios(
    '<div class="nav" style="height:300px;background:#1C1C1E;border-bottom:2px solid #2C2C2E">'
    '<div class="blue" style="position:absolute;left:40px;top:30px;font-size:52px">‹ <span style="font-size:34px;vertical-align:middle;background:#0A84FF;color:#fff;border-radius:30px;padding:4px 18px">4</span></div>'
    '<div style="position:absolute;right:60px;top:40px;font-size:48px" class="blue">▭</div>'
    '<div style="position:absolute;left:50%;top:26px;transform:translateX(-50%);text-align:center"><div style="width:150px;height:150px;border-radius:50%;background:linear-gradient(#B05A6E,#7A3046);margin:0 auto;display:flex;align-items:center;justify-content:center;color:#fff;font-size:60px;font-weight:600">T</div><div style="font-size:30px;margin-top:10px;color:#fff">Tasha 💕 <span style="color:#8e8e93">›</span></div></div></div>'
    '<div style="position:absolute;top:430px;left:44px;right:44px;display:flex;flex-direction:column"><div class="time">Sat, Jan 30 at 10:02 PM</div>'
    f'<div style="width:60%;margin-top:8px;border-radius:36px;overflow:hidden;background:#2C2C2E"><img src="{A}ihn-1.jpg" style="display:block;width:100%;height:250px;object-fit:cover;object-position:50% 45%">'
    '<div style="padding:18px 26px"><div style="font-size:32px;font-weight:600;line-height:1.2;color:#fff">I Heart You Tennis Necklace · $99</div><div style="font-size:26px;color:#8e8e93;margin-top:4px">iceandgold.com</div></div></div>'
    '<div class="msg" style="background:#3A3A3C;color:#fff;border-bottom-left-radius:14px">just leaving this here 😌</div>'
    '<div class="msg" style="background:#3A3A3C;color:#fff;border-bottom-left-radius:14px">order by feb 9. no pressure</div>'
    '<div class="msg me">say less</div></div>', dark=True))

# ---------- v-06 Shipping label: order by Feb 9 ----------
BAR = 'repeating-linear-gradient(90deg,#111 0 4px,transparent 4px 7px,#111 7px 9px,transparent 9px 15px,#111 15px 21px,transparent 21px 24px)'
ADS['v-06'] = dict(bg='#F3ECE2', body=
    f'<img src="{A}mhn-3.jpg" style="position:absolute;right:0;top:0;width:560px;height:1350px;object-fit:cover;object-position:50% 50%">'
    '<div style="position:absolute;right:0;top:0;width:560px;height:1350px;background:linear-gradient(90deg,#F3ECE2,rgba(243,236,226,0) 30%)"></div>'
    '<div style="position:absolute;left:80px;top:150px;width:560px">'
    '<div class="bf" style="font-size:38px;color:#7A1F35">Valentine&#39;s</div>'
    '<div class="serif" style="font-size:118px;font-weight:600;line-height:.95;margin-top:6px">Order by<br><span style="color:#7A1F35">Feb 9.</span></div>'
    '<div style="font-size:32px;color:#4A3F33;margin-top:20px;line-height:1.3">Gold Mini Heart Necklace, $59. Here before the 14th. Gift wrap at checkout.</div></div>'
    '<div style="position:absolute;left:90px;top:610px;width:560px;background:#fff;padding:26px 30px;font-family:Inter,sans-serif;color:#111;box-shadow:0 26px 50px rgba(40,25,5,.22);transform:rotate(-3deg);border:3px solid #111">'
    '<div style="display:flex;justify-content:space-between;border-bottom:4px solid #111;padding-bottom:14px"><div style="font-size:22px;line-height:1.35"><b>FROM</b><br>ICE &amp; GOLD<br>ATLANTA, GA</div><div style="font-size:64px;font-weight:900;line-height:1">P</div></div>'
    '<div style="padding:16px 0;border-bottom:4px solid #111;font-size:26px;line-height:1.4"><b style="font-size:20px">SHIP TO</b><br>TASHA W.<br>HOUSTON, TX</div>'
    '<div style="padding:16px 0;border-bottom:4px solid #111"><div style="font-size:20px;font-weight:700">DELIVER BY</div><div style="font-size:64px;font-weight:900;line-height:1;margin-top:4px">FRI FEB 12</div></div>'
    f'<div style="height:70px;margin-top:14px;background:{BAR}"></div>'
    '<div style="font-size:20px;margin-top:10px;font-family:\'IBM Plex Mono\',monospace">CONTENTS: GOLD MINI HEART NECKLACE · GIFT WRAPPED</div></div>'
    )

# ---------- v-07 Verified review as a burgundy quote poster ----------
ADS['v-07'] = dict(bg='#4A0F1E', cls='dark', body=
    '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 30% 20%,#6B1A2E,#3A0A16 75%)"></div>'
    '<div style="position:absolute;left:90px;right:90px;top:160px;color:#F6E7D8">'
    '<div style="font-size:38px;letter-spacing:8px;color:#F0D080">★★★★★</div>'
    '<div class="serif" style="font-size:150px;line-height:.6;color:#F0D080;margin-top:30px">&ldquo;</div>'
    '<div class="serif" style="font-size:84px;font-weight:600;line-height:1.02;margin-top:-10px">So unique and feels very meaningful to me at this time in my life.</div>'
    '<div style="display:flex;align-items:center;gap:26px;margin-top:46px">'
    f'<div style="width:150px;height:150px;border-radius:50%;overflow:hidden;border:4px solid #F0D080;flex:none"><img src="{A}cmp-0.webp" style="width:100%;height:100%;object-fit:cover"></div>'
    '<div><div style="font-size:30px;font-weight:700">Kelly S., verified buyer</div><div style="font-size:28px;color:#E9C9B0;margin-top:4px">Compass Pendant with Chain, $89</div></div></div>'
    '<div style="margin-top:50px;border-top:2px solid rgba(240,208,128,.4);padding-top:26px;font-size:32px;line-height:1.35">For the one starting a new chapter. Valentine&#39;s, order by Feb 9.</div></div>')


def main():
    for name, a in ADS.items():
        page(name, a['body'], bg=a.get('bg', '#F6F0E6'), cls=a.get('cls', ''))
    print('wrote', sorted(ADS))


if __name__ == '__main__':
    main()
