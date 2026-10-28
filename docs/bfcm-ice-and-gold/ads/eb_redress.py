"""Re-dress the nine approved Studio Early Bird ads (eb-01..09): the old shared black pill + cream split is covered and
each ad gets its own EARLY BLACK FRIDAY lettering and offer treatment. Scene pixels untouched. Originals in out/orig/.
Renders out/eb-0N.png over the original PNG as a full-bleed background. Words inside y 135..1215."""
from bf_build import page
ADS = {}
BG = '#F6F0E6'
def base(n, cover):  # cover = list of (top, height) cream blocks hiding the old words
    return (f'<img src="out/orig/eb-{n}.png" style="position:absolute;inset:0;width:1080px;height:1350px">'
            + ''.join(f'<div style="position:absolute;left:0;right:0;top:{t}px;height:{h}px;background:{BG}"></div>' for t, h in cover))
EBF = lambda c='#1C1712', fs=30: f'<div class="bf" style="font-size:{fs}px;color:{c}">Early Black Friday</div>'

# eb-01 Gold Link Set: deal as the headline, dates as a stamp
ADS['eb-01'] = base('01', [(860, 490)]) + '<div style="position:absolute;left:80px;right:80px;top:890px">' + EBF('#8C5E12', 34) + \
    '<div class="serif" style="font-size:96px;font-weight:600;line-height:.95;margin-top:10px">Free studs<br>with <span class="gold">this set.</span></div>' \
    '<div style="font-size:30px;color:#4A3F33;margin-top:18px;font-weight:600">The Gold Link Set, $249. Any order over $125 ships with free 6mm gold studs. Nov 2 to 25.</div></div>'

# eb-02 Lariat Heart: lettering at the top, price + deal line replaces the pill
ADS['eb-02'] = base('02', [(135, 380), (1040, 180)]) + '<div style="position:absolute;left:80px;right:80px;top:150px;text-align:center">' + EBF('#8C5E12', 34) + \
    '<div class="serif" style="font-size:104px;font-weight:600;line-height:.95;margin-top:10px">Buy her the heart.<br><span class="gold">Keep the studs.</span></div></div>' \
    '<div style="position:absolute;left:80px;right:80px;top:1060px;text-align:center"><div style="font-size:34px;font-weight:700">Lariat Heart Set, $169</div>' \
    '<div style="font-size:30px;color:#4A3F33;margin-top:8px;font-weight:600">Free 6mm gold studs on any order over $125 · Nov 2 to 25</div></div>'

# eb-03 Spiral set: ticket-style band
ADS['eb-03'] = base('03', [(860, 490)]) + '<div style="position:absolute;left:80px;right:80px;top:890px">' + \
    '<div style="display:flex;align-items:stretch;border:3px solid #1C1712"><div style="background:#1C1712;color:#F0D080;padding:26px 30px;display:flex;align-items:center" class="bf"><span style="font-size:30px;line-height:1.1">Early<br>Black<br>Friday</span></div>' \
    '<div style="flex:1;padding:22px 30px"><div class="serif" style="font-size:72px;font-weight:600;line-height:1">Free studs over $125.</div><div style="font-size:28px;color:#4A3F33;margin-top:8px;font-weight:600">Spiral Earring and Necklace Set, $149. So the studs are free. Nov 2 to 25.</div></div></div></div>'

# eb-04 Water Drop: big price math
ADS['eb-04'] = base('04', [(860, 490)]) + '<div style="position:absolute;left:80px;right:80px;top:886px">' + EBF('#8C5E12', 34) + \
    '<div style="display:flex;align-items:baseline;gap:26px;margin-top:6px"><span class="serif" style="font-size:150px;font-weight:700;line-height:1">$129</span><span class="serif" style="font-size:64px;font-weight:600;color:#1A7F4B">+ free studs</span></div>' \
    '<div style="font-size:30px;color:#4A3F33;font-weight:600;margin-top:6px">The Water Drop Set. Over $125, so the 6mm gold studs ride free. Nov 2 to 25.</div></div>'

# eb-05 Two gifts: lettering top, pill replaced by a receipt-style line
ADS['eb-05'] = base('05', [(135, 365), (1050, 170)]) + '<div style="position:absolute;left:80px;right:80px;top:150px;text-align:center">' + EBF('#8C5E12', 34) + \
    '<div class="serif" style="font-size:100px;font-weight:600;line-height:.95;margin-top:10px">Two gifts bought.<br><span class="gold">One pair free.</span></div></div>' \
    '<div style="position:absolute;left:80px;right:80px;top:1066px;text-align:center;font-family:\'IBM Plex Mono\',monospace;font-size:34px;letter-spacing:1px;color:#1C1712;font-weight:600"><div>$79 + $89 = $168 &nbsp;·&nbsp; 6mm gold studs <b style="color:#1A7F4B">$0</b></div><div style="color:#4A3F33;margin-top:10px">any order over $125 · Nov 2 to 25</div></div>'

# eb-06 Studs macro: bold poster block
ADS['eb-06'] = base('06', [(780, 570)]) + '<div style="position:absolute;left:0;right:0;top:780px;bottom:0;background:#0A0806"></div>' \
    '<div style="position:absolute;left:80px;right:80px;top:830px">' + EBF('#C9B48A', 34) + \
    '<div class="serif foil" style="font-size:132px;font-weight:700;line-height:.92;margin-top:10px">These are<br>free.</div>' \
    '<div style="font-size:30px;color:#fff;font-weight:600;margin-top:22px">6mm gold studs, usually $39. Free on any order over $125, Nov 2 to 25. 18K gold over stainless steel, never green.</div></div>'

# eb-07 review: keep the quote, add the deal as a highlighter line
ADS['eb-07'] = base('07', [(860, 490)]) + '<div style="position:absolute;left:80px;right:80px;top:884px">' \
    '<div style="font-size:30px;color:#C8962E;letter-spacing:4px">★★★★★</div>' \
    '<div class="serif" style="font-size:52px;font-weight:600;font-style:italic;line-height:1.1;margin-top:6px">"The packaging was as impressive as the necklace itself."</div>' \
    '<div style="font-size:26px;color:#4A3F33;margin-top:8px">Zaylee, Ice &amp; Gold customer</div>' \
    '<div style="margin-top:22px;display:inline-block;background:#1C1712;color:#F0D080;padding:14px 26px" class="bf"><span style="font-size:28px">Early Black Friday · free studs over $125 · Nov 2 to 25</span></div></div>'

# eb-08 Cuban: his chain, her studs
ADS['eb-08'] = base('08', [(860, 490)]) + '<div style="position:absolute;left:80px;right:80px;top:890px">' + EBF('#8C5E12', 34) + \
    '<div class="serif" style="font-size:96px;font-weight:600;line-height:.95;margin-top:10px">His chain.<br><span class="gold">Your free studs.</span></div>' \
    '<div style="font-size:30px;color:#4A3F33;margin-top:18px;font-weight:600">12mm Diamond Clasp Cuban Set, $249. Over $125, so the 6mm gold studs are free. Nov 2 to 25.</div></div>'

# eb-09 Notes list: lettering under the note
ADS['eb-09'] = base('09', [(1104, 246)]) + '<div style="position:absolute;left:80px;right:80px;top:1110px;text-align:center">' + EBF('#8C5E12', 30) + \
    '<div class="serif" style="font-size:66px;font-weight:600;line-height:1;margin-top:6px">Free studs on any order over $125.</div><div style="font-size:26px;color:#4A3F33;margin-top:8px;font-weight:600">Nov 2 to 25 · iceandgold.com</div></div>'

for n, body in ADS.items():
    page(n + 'r', body, bg=BG)
print('wrote', sorted(ADS))
