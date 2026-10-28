"""Early Black Friday personality typography ads (eb-25..28), 2026-10-28, Cole's bar: the lettering is the idea,
EARLY BLACK FRIDAY huge, the deal readable in one second. Real studs photo only (assets/bf/stud-0.png / stud-3.jpg).
python eb_type.py && python render_some.py eb-25 eb-26 eb-27 eb-28. Words inside y 135..1215."""
from bf_build import page, A
ADS = {}
WHEN = 'Nov 2 to 25'
STUD = f'<img src="{A}stud-0.png" style="position:absolute;{{pos}};width:{{w}}px;mix-blend-mode:multiply">'

# eb-25 FREE. huge foil on black, the studs in the corner
ADS['eb-25'] = dict(bg='#0A0806', cls='dark', body=
    '<div style="position:absolute;left:80px;right:80px;top:150px">'
    '<div class="bf" style="font-size:50px;color:#fff;line-height:1.1">Early Black Friday</div>'
    '<div class="serif foil" style="font-size:400px;font-weight:700;line-height:.82;margin:30px 0 0 -10px;letter-spacing:-10px">FREE</div>'
    '<div class="serif" style="font-size:150px;font-weight:600;line-height:.9;color:#F6F0E6;margin-top:10px">studs.</div>'
    '<div style="font-size:34px;color:#C9B48A;font-weight:600;margin-top:40px;line-height:1.35;max-width:560px">6mm gold studs, usually $39. Free on any order over $125, ' + WHEN + '. No code.</div></div>'
    f'<div style="position:absolute;right:60px;bottom:140px;width:330px;height:330px;border-radius:50%;background:#F6F0E6;overflow:hidden"><img src="{A}stud-3.jpg" style="width:100%;height:100%;object-fit:cover;object-position:50% 45%"></div>')

# eb-26 EARLY BLACK FRIDAY stacked, cream, each word a different weight of gold
ADS['eb-26'] = dict(bg='#F6F0E6', body=
    '<div style="position:absolute;left:60px;right:60px;top:135px;line-height:.86" class="serif">'
    '<div style="font-size:300px;font-weight:700;letter-spacing:-6px;color:#1C1712">EARLY</div>'
    '<div style="font-size:300px;font-weight:700;letter-spacing:-6px;color:#8C5E12">BLACK</div>'
    '<div style="font-size:262px;font-weight:700;letter-spacing:-6px;color:#1C1712">FRIDAY</div></div>'
    '<div style="position:absolute;left:60px;right:60px;top:930px;border-top:4px solid #1C1712;padding-top:26px;display:flex;justify-content:space-between;align-items:flex-start">'
    '<div><div style="font-size:30px;font-weight:800;letter-spacing:5px;text-transform:uppercase;color:#8C5E12">Starts Mon Nov 2</div>'
    '<div class="serif" style="font-size:72px;font-weight:600;line-height:1;margin-top:10px">Free studs on any<br>order over $125.</div>'
    '<div style="font-size:28px;color:#4A3F33;font-weight:600;margin-top:14px">Until Nov 25 · iceandgold.com</div></div>'
    '</div>' + STUD.format(pos='right:50px;top:940px', w=320))

# eb-27 $39 struck, $0 huge, on black
ADS['eb-27'] = dict(bg='#0A0806', cls='dark', body=
    '<div style="position:absolute;left:80px;right:80px;top:150px">'
    '<div class="bf" style="font-size:50px;color:#fff">Early Black Friday</div>'
    '<div style="font-size:34px;color:#C9B48A;font-weight:600;margin-top:14px;letter-spacing:3px;text-transform:uppercase">The 6mm gold studs</div>'
    '<div style="display:flex;align-items:baseline;gap:40px;margin-top:40px"><span class="serif" style="font-size:140px;font-weight:600;color:#6B5A3E;text-decoration:line-through;text-decoration-thickness:10px">$39</span>'
    '<span class="serif foil" style="font-size:480px;font-weight:700;line-height:.8;letter-spacing:-16px">$0</span></div>'
    '<div class="serif" style="font-size:84px;font-weight:600;color:#F6F0E6;line-height:1;margin-top:40px">with any order over $125.</div>'
    '<div style="font-size:32px;color:#C9B48A;font-weight:600;margin-top:26px">' + WHEN + ' · added at checkout, no code · iceandgold.com</div></div>'
    f'<div style="position:absolute;right:80px;top:150px;width:260px;height:260px;border-radius:50%;background:#F6F0E6;overflow:hidden"><img src="{A}stud-3.jpg" style="width:100%;height:100%;object-fit:cover;object-position:50% 45%"></div>')

# eb-28 marquee texture of FREE STUDS with a black deal block in the middle
rowtxt = ' FREE STUDS ·' * 6
ADS['eb-28'] = dict(bg='#F6F0E6', body=
    '<div style="position:absolute;inset:0;overflow:hidden;opacity:.95">'
    + ''.join(f'<div class="serif" style="white-space:nowrap;font-size:136px;font-weight:700;line-height:1;color:transparent;-webkit-text-stroke:2px #8C5E12;margin-left:{-80 - (i % 3) * 300}px">{rowtxt}</div>' for i in range(10))
    + '</div>'
    '<div style="position:absolute;left:90px;right:90px;top:360px;background:#0A0806;padding:60px 60px 64px;text-align:center;box-shadow:0 40px 80px rgba(0,0,0,.35)">'
    '<div class="bf" style="font-size:44px;color:#fff;line-height:1.1">Early<br>Black Friday</div>'
    '<div class="serif foil" style="font-size:132px;font-weight:700;line-height:.9;margin-top:22px">Free studs<br>over $125.</div>'
    '<div style="font-size:30px;color:#C9B48A;font-weight:600;margin-top:28px">' + WHEN + ' · iceandgold.com</div></div>')

for n, a in ADS.items():
    page(n, a['body'], bg=a.get('bg', '#F6F0E6'), cls=a.get('cls', ''))
print('wrote', sorted(ADS))
