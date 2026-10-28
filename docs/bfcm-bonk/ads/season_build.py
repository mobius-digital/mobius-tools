"""Builds every ad in season.py as HTML (season/<id>.html); render_season.ps1 turns them into out/<phase>/<id>.png.
AI ads: scenes/<id>.png (square, Studio make-exact + change) and scenes/<id>-ext.png (1024x1280 extend) must exist
(fetch_scenes.py downloads them from the queue results). The REAL hat cut-out is pinned in code with a contact
shadow; the offer is set in code so prices are exact. Code ads: native formats on real photos, no image model.
Run: python season_build.py [ids...]"""
import os, sys, json
from season import ADS, BY_ID, PHASES

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'season'); os.makedirs(OUT, exist_ok=True)
K = 1080 / 1024; Y0 = 135
LIME = '#c8f031'

FONTS = "@import url('https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;500;600;700;800;900&display=swap');"
BASE = FONTS + """
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1350px;overflow:hidden;background:#000}
body{font-family:Inter,Arial,sans-serif;color:#111;position:relative}
.ext{position:absolute;left:0;top:0;width:1080px;height:1350px}
.scene{position:absolute;left:0;top:135px;width:1080px;height:1080px;-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 30px,#000 1050px,transparent 1080px)}
.shadow{position:absolute;border-radius:50%;filter:blur(20px)}
.hat{position:absolute;object-fit:contain;object-position:50% 100%}
.ant{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase}
/* offer pieces: an eyebrow naming the phase, then the offer as ONE line */
.pc{position:absolute;text-align:center;white-space:nowrap}
.pc .eb{font-family:Anton,Impact,sans-serif;font-weight:400;letter-spacing:3px;text-transform:uppercase;line-height:1;margin-bottom:6px}
.pc .of{font-family:Anton,Impact,sans-serif;line-height:1.05;text-transform:uppercase;letter-spacing:.5px}
.pc .of s{opacity:.55;font-size:.62em;margin-left:.25em;text-decoration-thickness:3px}
.tag{padding:24px 30px 20px;background:#fff;color:var(--ink,#111);border-radius:14px;box-shadow:0 14px 30px rgba(0,0,0,.45);transform:rotate(6deg)}
.tag:before{content:'';position:absolute;left:50%;top:-14px;width:22px;height:22px;margin-left:-11px;border-radius:50%;background:#111;box-shadow:inset 0 0 0 5px #fff}
.tag .eb{color:var(--ink,#111)}
.string{position:absolute;width:3px;background:rgba(255,255,255,.85);transform-origin:top left}
.stamp{padding:12px 26px 14px;border:7px solid var(--stampc,#111);color:var(--stampc,#111);border-radius:14px;transform:rotate(-6deg);background:var(--stampbg,rgba(255,255,255,.08));backdrop-filter:blur(3px)}
.sticker{padding:16px 34px 18px;border-radius:22px;background:var(--acc,#111);color:var(--accfg,#fff);transform:rotate(-4deg);box-shadow:0 14px 34px rgba(0,0,0,.4)}
.sticker .eb{opacity:.9}
.line{position:absolute;left:70px;right:70px;top:1118px;display:flex;align-items:center;gap:22px;color:#fff;font-weight:800;font-size:34px;letter-spacing:.2px;text-shadow:0 2px 12px rgba(0,0,0,.6)}
.line .pill{flex:none;background:var(--acc,#111);color:var(--accfg,#fff);font-family:Anton,Impact,sans-serif;font-weight:400;font-size:38px;letter-spacing:1px;padding:10px 18px;border-radius:999px;text-transform:uppercase;text-shadow:none}
.line s{opacity:.6;margin-left:10px}
.phase{position:absolute;left:70px;top:1000px;font-family:Anton,Impact,sans-serif;font-weight:400;font-size:46px;letter-spacing:3px;color:#fff;text-transform:uppercase;text-shadow:0 2px 10px rgba(0,0,0,.7)}
.ladder{position:absolute;left:70px;right:70px;top:1035px;display:flex;gap:14px}
.ladder div{flex:1;background:rgba(0,0,0,.72);border:1.5px solid rgba(255,255,255,.35);border-radius:16px;padding:16px 14px 14px;color:#fff;text-align:center;backdrop-filter:blur(6px)}
.ladder b{display:block;font-family:Anton,Impact,sans-serif;font-weight:400;font-size:34px;line-height:1;color:var(--acclt,#c8f031);text-transform:uppercase}
.ladder i{display:block;font-style:normal;font-size:23px;font-weight:700;line-height:1.15;margin-top:8px}
.ladder small{display:block;font-size:18px;font-weight:600;opacity:.8;margin-top:6px}
.mini{position:absolute;object-fit:contain;object-position:50% 100%;filter:drop-shadow(0 10px 14px rgba(0,0,0,.5))}
"""

CODE = FONTS + """
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1350px;overflow:hidden}
body{font-family:Inter,-apple-system,'Segoe UI',Arial,sans-serif;color:#111;background:var(--bg,#fff);position:relative}
.ant{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;line-height:1.02}
.safe{position:absolute;left:0;top:135px;width:1080px;height:1080px}
.logo{position:absolute;height:50px}
h1.ant{font-size:96px;letter-spacing:.5px}
.phone{position:absolute;left:150px;top:150px;width:780px;height:1050px;background:#fff;border-radius:54px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.35);border:12px solid #111}
.status{height:62px;display:flex;align-items:center;justify-content:space-between;padding:0 34px;font-size:24px;font-weight:700}
.imsg{position:absolute;inset:0;background:#fff;display:flex;flex-direction:column}
.imsg .top{height:150px;border-bottom:1px solid #e3e3e3;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:12px;font-size:22px;font-weight:600;background:#f7f7f7}
.imsg .av{width:72px;height:72px;border-radius:50%;background:#8e8e93;color:#fff;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:700;margin-bottom:8px}
.imsg .flow{flex:1;padding:26px 24px;display:flex;flex-direction:column;gap:12px}
.b{max-width:76%;padding:16px 22px;border-radius:30px;font-size:30px;line-height:1.25;font-weight:500}
.b.me{align-self:flex-end;background:#1f8cff;color:#fff;border-bottom-right-radius:8px}
.b.them{align-self:flex-start;background:#e9e9eb;color:#111;border-bottom-left-radius:8px}
.b.img{padding:0;overflow:hidden;background:#eee}
.b.img img{display:block;width:420px}
.stampm{align-self:center;font-size:20px;color:#8e8e93;font-weight:600}
.delivered{align-self:flex-end;font-size:19px;color:#8e8e93;margin-top:-6px;margin-right:8px;font-weight:600}
.kb{height:100px;background:#d1d4da}
.cart{position:absolute;inset:0;background:#fff;display:flex;flex-direction:column}
.cart .url{height:120px;background:#f2f2f6;display:flex;align-items:flex-end;justify-content:center;padding-bottom:16px}
.cart .url span{background:#fff;border-radius:16px;padding:12px 40px;font-size:26px;font-weight:600;color:#333;min-width:460px;text-align:center}
.cart h2{font-size:40px;font-weight:800;padding:34px 36px 8px}
.row{display:flex;align-items:center;gap:22px;padding:18px 36px;border-top:1px solid #eee}
.row img{width:120px;height:120px;object-fit:cover;border-radius:12px;background:#f6f6f6}
.row .n{flex:1}
.row .n b{display:block;font-size:28px;font-weight:700}
.row .n span{display:block;font-size:22px;color:#777;margin-top:4px}
.row .p{text-align:right;font-size:28px;font-weight:800}
.row .p s{display:block;font-size:22px;color:#999;font-weight:600}
.row .p em{font-style:normal;color:#0a7d2c}
.tot{padding:22px 36px;border-top:2px solid #111;display:flex;justify-content:space-between;font-size:32px;font-weight:800}
.ship{margin:0 36px;padding:16px 20px;background:#e7f7ec;color:#0a7d2c;border-radius:12px;font-size:24px;font-weight:700}
.chk{margin:22px 36px 0;background:#111;color:#fff;text-align:center;font-size:30px;font-weight:800;padding:26px;border-radius:14px;letter-spacing:.5px}
.flip{position:absolute;left:0;right:0;text-align:center}
.flip .lbl{font-size:30px;font-weight:800;letter-spacing:6px;color:#aaa;text-transform:uppercase;margin-bottom:18px}
.flaps{display:inline-flex;gap:12px}
.flap{width:140px;height:210px;border-radius:14px;background:linear-gradient(#2a2a2a 0,#2a2a2a 49%,#111 50%,#1a1a1a 100%);color:#fff;font-family:Anton,Impact,sans-serif;font-size:170px;line-height:210px;position:relative;box-shadow:0 10px 30px rgba(0,0,0,.6)}
.flap:after{content:'';position:absolute;left:0;right:0;top:50%;height:4px;background:#000}
.flap.dim{color:#666}
.flap.dot{width:60px;font-size:120px}
.flaps.long .flap{width:112px;font-size:120px}
.flap.lime{color:#fff}
.q{font-size:54px;font-weight:800;line-height:1.18;letter-spacing:-.5px;text-align:center}
.stars{font-size:44px;letter-spacing:8px;color:#111;text-align:center}
.who{font-size:26px;font-weight:600;color:#666;text-align:center;margin-top:16px}
.stampw{position:absolute;padding:14px 26px;border:7px solid #111;color:#111;border-radius:14px;text-align:center;transform:rotate(-8deg);background:#fff}
.stampw .big{font-family:Anton,Impact,sans-serif;font-size:60px;line-height:1}
.stampw .was{font-size:22px;font-weight:800;margin-top:4px;text-transform:uppercase}
.tiers{position:absolute;left:60px;right:60px;top:470px;display:flex;gap:20px}
.tiers>div{flex:1;background:#f4f4f4;border-radius:24px;padding:26px 16px 24px;text-align:center;min-height:560px;display:flex;flex-direction:column;align-items:center}
.tiers .n{font-family:Anton,Impact,sans-serif;font-size:110px;line-height:1}
.tiers .h{font-size:24px;font-weight:800;text-transform:uppercase;letter-spacing:2px;color:#666;margin-top:4px}
.tiers .pic{height:250px;display:flex;align-items:flex-end;justify-content:center;gap:8px;margin:18px 0 12px}
.tiers .pic img{max-height:240px;max-width:150px;object-fit:contain}
.tiers .g{font-size:26px;font-weight:800;line-height:1.15}
.tiers .g em{display:inline-block;font-style:normal;background:#111;color:#fff;padding:4px 12px;border-radius:8px;margin-bottom:8px;font-family:Anton,Impact,sans-serif;font-weight:400;font-size:30px;letter-spacing:1px}
.tiers .vault{width:150px;height:150px;border:5px solid #111;border-radius:16px;display:flex;align-items:center;justify-content:center;font-family:Anton,Impact,sans-serif;font-size:40px;letter-spacing:2px;background:#111;color:#fff}
.mail{position:absolute;left:70px;top:300px;width:940px;background:#fff;border-radius:22px;box-shadow:0 30px 80px rgba(0,0,0,.3);overflow:hidden}
.mail .hd{padding:30px 40px 20px;border-bottom:1px solid #eee}
.mail .sub{font-size:40px;font-weight:800;line-height:1.15}
.mail .fr{display:flex;align-items:center;gap:18px;margin-top:22px;font-size:24px;color:#444}
.mail .fr .av{width:64px;height:64px;border-radius:50%;background:#111;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:26px}
.mail .fr b{color:#111;font-size:26px}
.mail .bd{padding:30px 40px 40px;font-size:33px;line-height:1.4;color:#222}
.mail .bd img{display:block;width:100%;max-height:330px;object-fit:contain;background:#f6f6f6;border-radius:14px;margin-top:6px}
.mail .bd p{margin-bottom:22px}
.rc{position:absolute;left:110px;top:330px;width:860px;background:#fff;border-radius:6px;padding:40px 46px;box-shadow:0 30px 70px rgba(0,0,0,.35);font-family:'Courier New',monospace}
.rc h3{text-align:center;font-size:34px;letter-spacing:4px;margin-bottom:6px}
.rc .c{text-align:center;font-size:22px;color:#555;margin-bottom:24px}
.rc .r{display:flex;justify-content:space-between;font-size:34px;padding:16px 0;border-bottom:2px dashed #ccc}
.rc .r.free b{color:#0a7d2c}
.rc .r.tot{font-weight:800;font-size:38px;border-bottom:0;padding-top:22px}
.notes{position:absolute;inset:0;background:#fff;display:flex;flex-direction:column}
.notes .bar{height:150px;background:#f7f7f7;border-bottom:1px solid #e3e3e3;display:flex;align-items:flex-end;justify-content:space-between;padding:0 30px 16px;color:#e8a21b;font-size:26px;font-weight:600}
.notes .body{padding:30px 36px;font-family:Inter,-apple-system,sans-serif}
.notes .date{font-size:20px;color:#8e8e93;text-align:center;margin-bottom:16px}
.notes h2{font-size:48px;font-weight:800;margin-bottom:22px}
.notes li{list-style:none;font-size:34px;line-height:1.7;display:flex;align-items:center;gap:16px}
.notes li i{width:36px;height:36px;border:2.5px solid #999;border-radius:50%;flex:none;display:inline-flex;align-items:center;justify-content:center;font-style:normal;font-size:22px}
.notes li.done i{background:#e8a21b;border-color:#e8a21b;color:#fff}
.notes .sum{margin-top:26px;font-size:34px;font-weight:800;background:#fff7d6;padding:14px 18px;border-radius:10px;display:inline-block}
.gs{position:absolute;inset:0;background:#fff;display:flex;flex-direction:column}
.gs .q{height:150px;display:flex;align-items:flex-end;padding:0 26px 18px;text-align:left}
.gs .q span{flex:1;background:#f1f3f4;border-radius:999px;padding:16px 28px;font-size:28px;font-weight:500;color:#202124}
.gs .res{padding:26px 30px}
.gs .site{display:flex;align-items:center;gap:14px;font-size:22px;color:#202124}
.gs .site i{width:40px;height:40px;border-radius:50%;background:#111;color:#fff;display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:900;font-size:18px}
.gs .site small{display:block;color:#5f6368;font-size:18px}
.gs h3{color:#1a0dab;font-size:32px;font-weight:500;margin:14px 0 8px;line-height:1.25}
.gs p{font-size:24px;color:#4d5156;line-height:1.4}
.gs .links{margin-top:20px;display:grid;grid-template-columns:1fr 1fr;gap:14px 30px}
.gs .links b{color:#1a0dab;font-size:24px;font-weight:500;display:block}
.gs .links span{font-size:20px;color:#4d5156}
.lock{position:absolute;inset:0;background:linear-gradient(180deg,#0b1a2b,#061018);color:#fff;display:flex;flex-direction:column;align-items:center}
.lock .time{font-size:150px;font-weight:300;margin-top:110px;letter-spacing:-4px;line-height:1}
.lock .date{font-size:28px;font-weight:500;margin-top:6px;opacity:.9}
.lock .n{margin-top:70px;width:680px;background:rgba(255,255,255,.18);backdrop-filter:blur(20px);border-radius:28px;padding:22px 26px;display:flex;gap:20px;align-items:flex-start}
.lock .n .ic{width:76px;height:76px;border-radius:18px;background:#111;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:28px;flex:none}
.lock .n b{display:block;font-size:26px}
.lock .n span{display:block;font-size:26px;line-height:1.3;margin-top:4px}
.lock .n small{position:absolute;right:30px;top:24px;font-size:20px;opacity:.7}
.three{position:absolute;left:0;right:0;display:flex;justify-content:center;gap:10px}
.three figure{width:340px;text-align:center}
.three img{width:320px;object-fit:contain}
.three figcaption{font-size:28px;font-weight:800;letter-spacing:2px;text-transform:uppercase;margin-top:-10px}
.ladder25{position:absolute;left:70px;right:70px;top:520px;display:flex;flex-direction:column;gap:18px}
.ladder25 div{display:flex;align-items:center;gap:30px;background:#f4f4f4;border-radius:22px;padding:18px 30px}
.ladder25 img{width:150px;height:150px;object-fit:contain}
.ladder25 b{flex:1;font-size:36px;font-weight:800}
.ladder25 s{font-size:30px;color:#999;font-weight:600;margin-right:20px}
.ladder25 em{font-style:normal;font-family:Anton,Impact,sans-serif;font-size:58px;background:#111;color:#fff;padding:0 16px;border-radius:10px}
"""


def write(name, css, body, bg=''):
    html = f'<!doctype html><html><head><meta charset="utf-8"><title>{name}</title><style>{css}</style></head><body style="{bg}">{body}</body></html>'
    with open(os.path.join(OUT, name + '.html'), 'w', encoding='utf-8') as f:
        f.write(html)


def scene_palette(path):
    """The badge colours come from the ad's own scene: the strongest colour in the headline area (top 45%) is the
    accent; scenes with no real colour (chrome, sand, white studio) get Bonk black or white by brightness."""
    import numpy as np, cv2, colorsys
    im = cv2.imread(path); im = cv2.resize(im, (128, 128), interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(float); top = hsv[:58]
    h, sat, v = top[..., 0] / 179.0, top[..., 1] / 255.0, top[..., 2] / 255.0
    m = (sat > 0.42) & (v > 0.38)
    bright = hsv[..., 2].mean() / 255.0 > 0.55
    if m.sum() > 180:
        hist, edges = np.histogram(h[m], bins=24, range=(0, 1), weights=sat[m] * v[m])
        b = int(hist.argmax()); lo, hi = edges[b], edges[b + 1]
        sel = m & (h >= lo) & (h < hi)
        hue = float(np.median(h[sel])); s_ = float(np.median(sat[sel])); v_ = float(np.median(v[sel]))
        def hexof(hh, ss, vv): return '#%02x%02x%02x' % tuple(int(round(c * 255)) for c in colorsys.hsv_to_rgb(hh, ss, vv))
        acc = hexof(hue, min(1, max(s_, 0.7)), max(v_, 0.82))
        lum = 0.2126 * colorsys.hsv_to_rgb(hue, min(1, max(s_, 0.7)), max(v_, 0.82))[0] + 0.7152 * colorsys.hsv_to_rgb(hue, min(1, max(s_, 0.7)), max(v_, 0.82))[1] + 0.0722 * colorsys.hsv_to_rgb(hue, min(1, max(s_, 0.7)), max(v_, 0.82))[2]
        accfg = '#111' if lum > 0.52 else '#fff'
        ink = hexof(hue, min(1, max(s_, 0.75)), 0.42)
        stampc = hexof(hue, min(1, max(s_, 0.8)), 0.55 if bright else 0.95)
        acclt = hexof(hue, min(1, max(s_, 0.6)), 0.95)
        return dict(acc=acc, accfg=accfg, ink=ink, stampc=stampc, acclt=acclt, stampbg='rgba(255,255,255,.9)' if bright else 'rgba(10,10,10,.72)')
    if bright:
        return dict(acc='#111', accfg='#fff', ink='#111', stampc='#111', acclt='#fff', stampbg='rgba(255,255,255,.9)')
    return dict(acc='#fff', accfg='#111', ink='#111', stampc='#fff', acclt='#fff', stampbg='rgba(10,10,10,.72)')


PHASE_LABEL = {'ebf': 'Early Black Friday', 'bf': 'Black Friday', 'cm': 'Cyber Monday'}


def phase_label(a):
    """The phase name for the eyebrow, unless the headline already says it."""
    lab = PHASE_LABEL.get(a['phase'], '')
    head = ' '.join(a.get('head') or []).upper()
    if not lab or 'BLACK FRIDAY' in head or 'CYBER MONDAY' in head:
        return ''
    return lab


def one_line(big, small):
    big = big.strip(); small = (small or '').strip()
    if small.lower().startswith('was '):
        return f'{big}<s>{small[4:]}</s>', len(big) + len(small) - 4
    txt = f'{big} {small}'.strip()
    return txt, len(txt)


def piece(style, big, small, eyebrow, left, top, extra=''):
    txt, n = one_line(big, small)
    fs = 88 if n <= 9 else 74 if n <= 13 else 62 if n <= 18 else 52 if n <= 24 else 44
    w = n * fs * 0.44 + 70 + (60 if style != 'stamp' else 0)
    efs = max(40, int(fs * 0.62))
    w = max(w, len(eyebrow) * efs * 0.5 + 70)
    left = max(60, min(left, 1020 - w))
    eb = f'<div class="eb" style="font-size:{efs}px">{eyebrow}</div>' if eyebrow else ''
    return f'<div class="pc {style}" style="left:{left:.0f}px;top:{top:.0f}px;{extra}">{eb}<div class="of" style="font-size:{fs}px">{txt}</div></div>', left, w


def cut(n): return f'../assets/cut/{n}.png'
def flat(n): return f'../assets/flat/{n}.jpg'


# ---------------- AI composites ----------------
def ai_page(a):
    id = a['id']
    if not os.path.exists(os.path.join(HERE, 'scenes', f'{id}-ext.png')):
        return False
    x, y, w, h = a['box']
    L, T, W, H = x * K, y * K + Y0, w * K, h * K
    items = list(a['hats']) + ([a['extra']] if a.get('extra') else [])
    n = len(items); gap = 10
    cw = (W - gap * (n - 1)) / n
    g = 1.10 if n == 1 else 1.0
    parts = [f'<img class="ext" src="../scenes/{id}-ext.png"><img class="scene" src="../scenes/{id}.png">']
    for i, it in enumerate(items):
        l = L + i * (cw + gap); t = T; cwi = cw; chi = H
        if n == 1:
            l, t, cwi, chi = L - W * (g - 1) / 2, T - H * (g - 1), W * g, H * g
        parts.append(f'<div class="shadow" style="left:{l + cwi * .1:.0f}px;top:{t + chi - 36:.0f}px;width:{cwi * .8:.0f}px;height:66px;background:rgba(0,0,0,.6)"></div>')
        parts.append(f'<img class="hat" src="{cut(it)}" style="left:{l:.0f}px;top:{t:.0f}px;width:{cwi:.0f}px;height:{chi:.0f}px">')
    for i, it in enumerate(a.get('extra2') or []):
        parts.append(f'<img class="mini" src="{cut(it)}" style="left:{820 - i * 190:.0f}px;top:860px;width:180px;height:220px">')
    style, big, small = a['offer']
    eb = phase_label(a)
    hx, hy = L + W, T  # hat box top-right
    if style in ('tag', 'stamp', 'sticker'):
        # below the hat, on the floor, so the badge never covers the hat or its logo
        top = min(T + H + 22, 1120)
        _, _, pw = piece(style, big, small, eb, 0, 0)
        left = 80 if a.get('extra2') else 540 - pw / 2
        html, pl, pw = piece(style, big, small, eb, left, top)
        parts.append(html)
    elif style == 'line':
        lab = eb or (small if small and not small.lower().startswith('was ') else '')
        txt = big + (f'<s>{small[4:]}</s>' if small.lower().startswith('was ') else '')
        pill = f'<span class="pill">{lab}</span>' if lab else ''
        parts.append(f'<div class="line">{pill}<span>{txt}</span></div>')
    elif style == 'ladder':
        if eb: parts.append(f'<div class="phase" style="top:962px">{eb}</div>')
        parts.append('<div class="ladder"><div><b>1 hat</b><i>Free tee pack or divot tool</i><small>BONK picks</small></div>'
                     '<div><b>2 hats</b><i>Free magnetic towel</i><small>&nbsp;</small></div>'
                     '<div><b>3 hats</b><i>Free BONK Vault</i><small>750, while they last</small></div></div>')
    elif eb:
        parts.append(f'<div class="phase" style="top:1120px">{eb}</div>')
    pal = a.get('pal') or scene_palette(os.path.join(HERE, 'scenes', f'{id}.png'))
    css = BASE + ':root{' + ';'.join(f'--{k}:{v}' for k, v in pal.items()) + '}'
    write(id, css, ''.join(parts))
    return True


# ---------------- code formats ----------------
def phone(inner, dark=False):
    return f'<div class="phone" style="{"background:#000" if dark else ""}">{inner}</div>'


def status(dark=False):
    c = 'color:#fff' if dark else ''
    return f'<div class="status" style="{c}"><span>9:41</span><span>&#9679;&#9679;&#9679; &#8203;</span></div>'


def imsg(name, initial, bubbles, bg='#111', title=''):
    flow = ''.join(
        f'<div class="b img"><img src="{b[1]}"></div>' if b[0] == 'img' else
        f'<div class="stampm">{b[1]}</div>' if b[0] == 'time' else
        f'<div class="b {b[0]}">{b[1]}</div>' for b in bubbles) + '<div class="delivered">Delivered</div>'
    inner = f'<div class="imsg">{status()}<div class="top"><div class="av">{initial}</div>{name}</div><div class="flow">{flow}</div><div class="kb"></div></div>'
    head = f'<h1 class="ant" style="position:absolute;left:0;right:0;top:150px;text-align:center;color:#fff;font-size:70px">{title}</h1>' if title else ''
    return head + phone(inner), f'--bg:{bg}'


def cart(rows, subtotal, ship, title='Your cart'):
    r = ''.join(f'<div class="row"><img src="{img}"><div class="n"><b>{n}</b><span>{sub}</span></div><div class="p">{("<s>" + was + "</s>") if was else ""}{price}</div></div>' for img, n, sub, price, was in rows)
    inner = f'<div class="cart">{status()}<div class="url"><span>bonkgolf.com</span></div><h2>{title}</h2>{r}<div class="tot"><span>Subtotal</span><span>{subtotal}</span></div><div class="ship">{ship}</div><div class="chk">Check out</div></div>'
    return phone(inner), '--bg:#1b1b1b'


def flipboard(top_lbl, top, bot_lbl, bot, hat, big, lime=True):
    def flaps(s, dim):
        return f'<div class="flaps {"long" if len(s) > 5 else ""}">' + ''.join(f'<div class="flap {"dot" if ch in ".:" else ""} {"dim" if dim else ("lime" if lime else "")}">{ch}</div>' for ch in s) + '</div>'
    body = (f'<div class="flip" style="top:175px"><div class="lbl">{top_lbl}</div>{flaps(top, True)}</div>'
            f'<div class="flip" style="top:450px"><div class="lbl">{bot_lbl}</div>{flaps(bot, False)}</div>'
            f'<img src="{cut(hat)}" style="position:absolute;left:190px;top:720px;width:700px;height:470px;object-fit:contain;object-position:50% 100%;filter:drop-shadow(0 30px 40px rgba(0,0,0,.7))">'
            f'<div class="ant" style="position:absolute;left:0;right:0;top:1150px;text-align:center;color:#fff;font-size:44px;letter-spacing:2px">{big}</div>')
    return body, '--bg:#0a0a0a'


def review(a):
    stamp = a.get('stamp')
    st = piece('stamp', stamp[0], stamp[1], PHASE_LABEL.get(a['phase'], '') if 'BLACK FRIDAY' not in stamp[0] else '', 600, 560, '--stampc:#111;--stampbg:#fff')[0] if stamp else ''
    body = (f'<img class="logo" src="../assets/logo.png" style="left:50%;transform:translateX(-50%);top:160px">'
            f'<div style="position:absolute;left:90px;right:90px;top:250px"><div class="stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div><div class="q" style="margin-top:20px">"{a["quote"]}"</div><div class="who">{a["who"]}</div></div>'
            '<div class="shadow" style="left:260px;top:1120px;width:560px;height:60px;background:rgba(0,0,0,.28)"></div>'
            f'<img src="{cut(a["hat"])}" style="position:absolute;left:140px;top:600px;width:800px;height:560px;object-fit:contain;object-position:50% 100%">' + st)
    return body, '--bg:#fff'


def tiers():
    body = ('<h1 class="ant" style="position:absolute;left:60px;right:60px;top:170px;text-align:center;font-size:86px">The more hats,<br>the bigger the gift.</h1>'
            '<div class="tiers">'
            f'<div><div class="n">1</div><div class="h">hat</div><div class="pic"><img src="{cut("bonk-performance-tees-4")}"><img src="{cut("hole-out-divot-tool-0")}"></div><div class="g"><em>FREE</em><br>Premium tee pack or divot tool<br><span style="font-weight:600;color:#666;font-size:22px">BONK picks</span></div></div>'
            f'<div><div class="n">2</div><div class="h">hats</div><div class="pic"><img src="{cut("bonk-magnetic-golf-towel-0")}"></div><div class="g"><em>FREE</em><br>Magnetic towel</div></div>'
            '<div><div class="n">3</div><div class="h">hats</div><div class="pic"><div class="vault">VAULT</div></div><div class="g"><em>FREE</em><br>The BONK Vault<br><span style="font-weight:600;color:#666;font-size:22px">750, while they last</span></div></div>'
            '</div><div style="position:absolute;left:0;right:0;top:1090px;text-align:center;font-size:28px;font-weight:700;color:#444">Black Friday. One gift per order, the biggest one you earn. Hats $34.95.</div>')
    return body, '--bg:#fff'


def gmail(subject, frm, to, paras, bg='#0a0a0a', img=''):
    pic = f'<img src="{img}">' if img else ''
    body = (f'<div class="mail"><div class="hd"><div class="sub">{subject}</div><div class="fr"><div class="av">B</div><div><b>{frm}</b><br>to {to}</div></div></div><div class="bd">' + ''.join(f'<p>{p}</p>' for p in paras) + pic + '</div></div>')
    return body, f'--bg:{bg}'


def receipt(rows, total, title='ORDER SUMMARY', sub='bonkgolf.com'):
    r = ''.join(f'<div class="r {"free" if p == "FREE" else ""}"><span>{n}</span><b>{p}</b></div>' for n, p in rows)
    body = f'<div class="rc"><h3>{title}</h3><div class="c">{sub}</div>{r}<div class="r tot"><span>Total</span><b>{total}</b></div></div>'
    return body, '--bg:#111'


def notes(title, items, summary, date='Today'):
    li = ''.join(f'<li class="{"done" if d else ""}"><i>{"&#10003;" if d else ""}</i>{t}</li>' for t, d in items)
    inner = f'<div class="notes">{status()}<div class="bar"><span>&lt; Notes</span><span>Done</span></div><div class="body"><div class="date">{date}</div><h2>{title}</h2><ul>{li}</ul><div class="sum">{summary}</div></div></div>'
    return phone(inner), '--bg:#1b1b1b'


def search():
    inner = ('<div class="gs">' + status() + '<div class="q"><span>bonk golf black friday</span></div><div class="res"><div class="site"><i>B</i><div>BONK Golf<small>bonkgolf.com</small></div></div>'
             '<h3>Black Friday: Buy hats, get rewarded | BONK Golf</h3><p>Hats $34.95. Buy 1 hat, get a free bonus gift (premium tee pack or divot tool, BONK picks). Buy 2, get a free magnetic towel. Buy 3, get the BONK Vault, while they last. One gift per order.</p>'
             '<div class="links"><div><b>Snapbacks</b><span>Marker in the bill, tees in the side</span></div><div><b>Youth</b><span>Same hat, smaller</span></div><div><b>Southpaw</b><span>Built for lefties</span></div><div><b>Bundles</b><span>The whole setup</span></div></div></div></div>')
    return phone(inner), '--bg:#202124'


def lock(lines):
    inner = ('<div class="lock"><div class="time">11:58</div><div class="date">Monday, November 30</div>'
             f'<div class="n" style="position:relative"><div class="ic">B</div><div><b>BONK Golf</b><span>{lines}</span></div><small>now</small></div></div>')
    return phone(inner, True), '--bg:#000'

EXTRA_CSS = """
.shadow{position:absolute;border-radius:50%;filter:blur(20px)}
.hero h1{position:absolute;left:50px;right:50px;top:150px;text-align:center;font-family:Anton,Impact,sans-serif;font-weight:400;color:#fff;font-size:150px;line-height:.95;letter-spacing:1px}
.hero .of{position:absolute;left:0;right:0;top:1150px;text-align:center}
.hero .of span{display:inline-block;background:#fff;color:#111;font-family:Anton,Impact,sans-serif;font-size:56px;padding:12px 34px;border-radius:14px;letter-spacing:1px}
.hero .of s{opacity:.5;font-size:.6em;margin-left:.3em}
.math h1{position:absolute;left:60px;right:60px;top:150px;text-align:center;font-family:Anton,Impact,sans-serif;font-weight:400;font-size:96px;line-height:1}
.math .rows{position:absolute;left:60px;right:60px;top:330px;display:flex;flex-direction:column;gap:22px}
.math .r{display:flex;align-items:center;gap:24px;background:#f3f3f1;border-radius:24px;padding:20px 26px}
.math .pics{width:300px;height:170px;display:flex;align-items:flex-end;justify-content:center;gap:4px;flex:none}
.math .pics img{max-height:165px;max-width:96px;min-width:0;object-fit:contain}
.math .pics .v{flex:none;width:92px;height:92px;border-radius:14px;background:#111;color:#fff;font-family:Anton,Impact,sans-serif;font-size:30px;display:flex;align-items:center;justify-content:center;letter-spacing:1px}
.math .t{flex:1}
.math .t{min-width:0}
.math .t b{display:block;font-size:32px;font-weight:900;line-height:1.1}
.math .t span{display:block;font-size:26px;font-weight:600;color:#555;margin-top:6px}
.math .t span s{color:#999}
.math .pct{flex:none;font-family:Anton,Impact,sans-serif;font-size:62px;background:#111;color:#fff;border-radius:16px;padding:6px 18px;line-height:1.1;text-align:center}
.math .pct small{display:block;font-family:Inter,Arial,sans-serif;font-weight:800;font-size:16px;letter-spacing:2px}
.math .ft{position:absolute;left:0;right:0;top:1140px;text-align:center;font-size:26px;font-weight:700;color:#444}
"""


def hero(a):
    h = '<br>'.join(a['head'])
    body = (f'<div class="hero"><h1>{h}</h1>'
            '<div class="shadow" style="left:250px;top:1050px;width:580px;height:70px;background:rgba(0,0,0,.8)"></div>'
            f'<img src="{cut(a["hat"])}" style="position:absolute;left:150px;top:520px;width:780px;height:560px;object-fit:contain;object-position:50% 100%">'
            f'<div class="of"><span>{a["sub"]}<s>$42.95</s></span></div></div>')
    return body, '--bg:#0b0b0b'


def math():
    rows = [
        ([cut('smoke-show-0'), cut('hole-out-divot-tool-0')], '', '1 hat + free divot tool', 'Worth <s>$62.90</s>, you pay $34.95', '44%', 'off'),
        ([cut('twilight-1'), cut('viper-0'), cut('bonk-magnetic-golf-towel-0')], '', '2 hats + free towel', 'Worth <s>$115.85</s>, you pay $69.90', '40%', 'off'),
        ([cut('pin-raider-0'), cut('dunes-day-0')], '<div class="v">VAULT</div>', '3 hats + free BONK Vault', '$24 off the hats, shipping free', '$24', 'off + vault'),
    ]
    r = ''.join(f'<div class="r"><div class="pics">' + ''.join(f'<img src="{p}">' for p in pics) + v + f'</div><div class="t"><b>{t}</b><span>{sub}</span></div><div class="pct">{pct}<small>{lab}</small></div></div>'
                for pics, v, t, sub, pct, lab in rows)
    body = (f'<div class="math"><h1>THE BLACK FRIDAY MATH</h1><div class="rows">{r}</div>'
            '<div class="ft">Hats $34.95. One gift per order, the biggest one you earn.<br>BONK picks the 1-hat gift: a divot tool or a tee pack.</div></div>')
    return body, '--bg:#fff'


def lockx(a):
    inner = (f'<div class="lock"><div class="time">{a["time"]}</div><div class="date">{a["date"]}</div>'
             f'<div class="n" style="position:relative"><div class="ic">B</div><div><b>BONK Golf</b><span>{a["lines"]}</span></div><small>now</small></div></div>')
    return phone(inner, True), '--bg:#000'


def code_page(a):
    f = a['fmt']; id = a['id']
    if f == 'cart':
        body, bg = cart([(flat('smoke-show-0'), 'Smoke Show', 'Snapback, one size', '$34.95', '$42.95'), (flat('twilight-0'), 'Twilight', 'Snapback, one size', '$34.95', '$42.95'), (flat('bonk-magnetic-golf-towel-1'), 'BONK Magnetic Golf Towel', 'Pink', '$22.46', '$29.95')], '$92.36', 'Free shipping on this order (over $80)')
    elif f == 'cart2':
        body, bg = cart([(flat('viper-0'), 'Viper', 'Snapback, one size', '$34.95', ''), (flat('pin-raider-0'), 'Pin Raider', 'Snapback, one size', '$34.95', ''), (flat('bonk-magnetic-golf-towel-1'), 'BONK Magnetic Golf Towel', 'Black Friday gift, added', '<em>FREE</em>', '$29.95')], '$69.90', 'Black Friday: 2 hats = free magnetic towel. 1 more hat = the BONK Vault.')
    elif f == 'imsg':
        body, bg = imsg('Mike', 'M', [('time', 'Today 7:42 AM'), ('them', 'bonk dropped their hats to $34.95'), ('me', 'for the weekend?'), ('them', 'all of november'), ('img', flat('smoke-show-0')), ('me', 'ok ordering two')])
    elif f == 'imsg2':
        body, bg = imsg('Dad', 'D', [('time', 'Friday 6:10 AM'), ('them', 'which gift do i get with 2 hats'), ('me', 'the towel. 3 gets you the vault'), ('them', 'what about 1'), ('me', 'a tee pack or divot tool, they pick'), ('them', 'getting 3')])
    elif f == 'imsg3':
        body, bg = imsg('Mike', 'M', [('time', 'Monday 9:12 PM'), ('me', 'bonk gifts end tonight'), ('them', 'the $34.95 hats too?'), ('me', 'yep. midnight'), ('them', 'ok ok ordering')])
    elif f == 'imsg4':
        body, bg = imsg('Mom', 'M', [('time', 'Sunday 4:05 PM'), ('them', 'what does your dad want for christmas'), ('me', 'a bonk hat'), ('them', 'a what'), ('me', 'golf hat. the ball marker sticks to the bill'), ('img', flat('smoke-show-0')), ('them', 'done')])
    elif f == 'imsg5':
        body, bg = imsg('Chris', 'C', [('time', 'Dec 24, 11:02 PM'), ('me', 'forgot your gift'), ('them', 'lol'), ('me', 'check your email'), ('them', 'a BONK gift card. you remembered at 11pm'), ('me', 'still counts')])
    elif f == 'imsg6':
        body, bg = imsg('Mike', 'M', [('time', 'Dec 27, 10:31 AM'), ('them', 'got cash for christmas'), ('me', 'bonk hat'), ('them', 'already ordered it'), ('img', flat('viper-0'))])
    elif f == 'flip':
        body, bg = flipboard('Was', '42.95', 'Now', '34.95', 'smoke-show-0', 'Every hat. All November.')
    elif f == 'flip2':
        body, bg = flipboard('Ends', '23:59', 'Tonight', 'LAST DAY', 'viper-0', 'Free gifts and $34.95 hats end tonight')
    elif f == 'ladder25':
        body = ('<h1 class="ant" style="position:absolute;left:60px;right:60px;top:180px;text-align:center;font-size:90px">Accessories<br>25% off. All November.</h1>'
                f'<div class="ladder25"><div><img src="{cut("bonk-magnetic-golf-towel-0")}"><b>Magnetic towel</b><s>$29.95</s><em>$22.46</em></div>'
                f'<div><img src="{cut("hole-out-divot-tool-0")}"><b>Divot tool</b><s>$19.95</s><em>$14.96</em></div>'
                f'<div><img src="{cut("bonk-performance-tees-4")}"><b>Premium tees</b><s>$12.95</s><em>$9.71</em></div></div>'
                '<div style="position:absolute;left:0;right:0;top:1120px;text-align:center;font-size:30px;font-weight:700;color:#444">Hats $34.95. Free shipping over $80.</div>'); bg = '--bg:#fff'
    elif f == 'review':
        body, bg = review(a)
    elif f == 'tiers':
        body, bg = tiers()
    elif f == 'gmail':
        body, bg = gmail('Who approved 750 free Vaults??', 'BONK Golf', 'the team', ['Three hats on Black Friday and the customer gets a BONK Vault. Free.', 'There are 750 of them. Once they are gone, that tier is closed.', 'Two hats gets the towel. One hat gets a tee pack or divot tool. Nobody leaves empty handed.', 'Hats stay $34.95.'])
    elif f == 'receipt':
        body, bg = receipt([('Smoke Show Snapback', '$34.95'), ('Viper Snapback', '$34.95'), ('Twilight Snapback', '$34.95'), ('BONK Vault', 'FREE'), ('Shipping', 'FREE')], '$104.85', 'BLACK FRIDAY', 'bonkgolf.com, 3 hats')
    elif f == 'notes':
        body, bg = notes('Black Friday', [('Dad: Smoke Show', True), ('Bro: Viper', True), ('Me: Twilight', True), ('Towel for the bag', False)], '3 hats = free Vault + free shipping')
    elif f == 'notes2':
        body, bg = notes('Christmas list', [('Dad: BONK hat (the grey one)', True), ('Brother: BONK hat (black)', True), ('Him: BONK hat, the pink donut one', True), ('Mom: ???', False)], 'One order. Done.')
    elif f == 'search':
        body, bg = search()
    elif f == 'order':
        body, bg = gmail('Order #18422 confirmed', 'BONK Golf', 'you', ['Thanks for your order. Here is what is on the way:', 'Smoke Show Snapback  $34.95<br>Viper Snapback  $34.95<br>Dunes Day Snapback  $34.95<br><b>BONK Vault  $0.00</b> (Black Friday, 3 hats)<br>Shipping  $0.00', '<b>Total $104.85</b>'], img=flat('smoke-show-golf-gift-set-2'))
    elif f == 'lock':
        body, bg = lock('Cyber Monday: last day for the free gifts and the $34.95 hats. Ends midnight.')
    elif f == 'shipped':
        body, bg = gmail('Shipped. Arrives Tuesday, Dec 22', 'BONK Golf', 'you', ['Your order is on the way and lands before Christmas.', 'Smoke Show Snapback<br>Youth Smoke Show Snapback', 'Track it any time from the link below.'], '#0b2a1a', img=flat('youth-smoke-show-0'))
    elif f == 'gcmail':
        body, bg = gmail('You have received a BONK Golf gift card', 'BONK Golf', 'you', ['Someone who knows you well sent you a gift card.', '<b>$50.00</b> to spend at bonkgolf.com. Any hat, any marker, whenever you like.', '"Pick the one you actually want. Merry Christmas."'], '#1a0f2b', img=flat('viper-0'))
    elif f == 'top3':
        body = ('<h1 class="ant" style="position:absolute;left:60px;right:60px;top:200px;text-align:center;font-size:96px">Three for<br>the new year.</h1>'
                f'<div class="three" style="top:560px"><figure><img src="{cut("smoke-show-0")}"><figcaption>Smoke Show</figcaption></figure><figure><img src="{cut("viper-0")}"><figcaption>Viper</figcaption></figure><figure><img src="{cut("dunes-day-0")}"><figcaption>Dunes Day</figcaption></figure></div>'
                '<div style="position:absolute;left:0;right:0;top:1080px;text-align:center;font-size:30px;font-weight:700;color:#444">Marker in the bill. Tees in the side.</div>'); bg = '--bg:#fff'
    elif f == 'ends':
        body = (f'<img src="{cut(a["hat"])}" style="position:absolute;left:140px;top:420px;width:800px;height:560px;object-fit:contain;object-position:50% 100%;filter:drop-shadow(0 30px 50px rgba(0,0,0,.8))">'
                f'<h1 class="ant" style="position:absolute;left:0;right:0;top:170px;text-align:center;color:#fff;font-size:120px">{a["when"]}</h1>'
                '<div class="ladder" style="top:1000px"><div><b>1 hat</b><i>Free tee pack or divot tool</i><small>BONK picks</small></div><div><b>2 hats</b><i>Free magnetic towel</i><small>&nbsp;</small></div><div><b>3 hats</b><i>Free BONK Vault</i><small>750, while they last</small></div></div>'); bg = '--bg:#0a0a0a'
    elif f == 'imsgx':
        body, bg = imsg(a['name'], a['initial'], [(k, flat(v)) if k == 'img' else (k, v) for k, v in a['msgs']])
    elif f == 'flipx':
        body, bg = flipboard(*a['flip'])
    elif f == 'notesx':
        body, bg = notes(a['title'], a['items'], a['summary'], a['date'])
    elif f == 'gmailx':
        body, bg = gmail(a['subject'], 'BONK Golf', 'you', a['paras'], img=flat(a['img']) if a.get('img') else '')
    elif f == 'lockx':
        body, bg = lockx(a)
    elif f == 'hero':
        body, bg = hero(a)
    elif f == 'receiptx':
        body, bg = receipt(a['rows'], a['total'], a['title'], a['sub'])
    elif f == 'cartx':
        body, bg = cart([(flat(i), n, sub, p, w) for i, n, sub, p, w in a['rows']], a['subtotal'], a['ship'], a['title'])
    elif f == 'math':
        body, bg = math()
    else:
        return False
    write(id, CODE + '/*' + BASE.split('/* offer pieces')[1] + EXTRA_CSS, body, bg)
    return True


def copy_json():
    by = {}
    for a in ADS:
        if a.get('cut'): continue
        h, p, d = a['copy']
        by.setdefault(a['phase'], {})[a['id']] = {'headline': h, 'primary': p, 'description': d, 'kind': a['kind'], **({'flag': a['flag']} if a.get('flag') else {})}
    for ph, d in by.items():
        os.makedirs(os.path.join(HERE, 'out', ph), exist_ok=True)
        json.dump(d, open(os.path.join(HERE, 'out', ph, 'copy.json'), 'w'), indent=1)


if __name__ == '__main__':
    ids = sys.argv[1:] or [a['id'] for a in ADS if not a.get('cut')]
    made, skipped = [], []
    for id in ids:
        a = BY_ID[id]
        ok = ai_page(a) if a['kind'] == 'ai' else code_page(a)
        (made if ok else skipped).append(id)
    copy_json()
    print('made', len(made), 'skipped (no scene yet)', skipped)
