"""Finish a ChatGPT scene into a 1080x1350 Ice & Gold ad: crop the scene to 4:5, then lay the words on in HTML
(headline, line under it, offer bar) so every word is exact and inside the 1:1 centre (y 135..1215).
Scenes saved from ChatGPT land in assets/gpt/<id>.png. Words come from studio_*.py specs (same lines Studio would use).
python gpt_finish.py bf-13 [bf-14 ...]  -> writes <id>.html, then render.ps1 -> out/<id>.png
"""
import os, sys, json
from PIL import Image
from bf_build import page

HERE = os.path.dirname(os.path.abspath(__file__))
GPT = os.path.join(HERE, 'assets', 'gpt')

# id -> dict(head, sub, offer, place ('top'|'bottom'), tone ('dark'|'light'))
WORDS = {}


def load_words():
    import studio_bf
    for lines in (studio_bf.A_LINES, studio_bf.B_LINES):
        for lid, _, a in lines:
            WORDS[lid] = dict(head=a['headline'], sub=a['subline'], offer=' · '.join(a['callouts'][:1]) if a['callouts'] and a['note'] != 'Takomo spec sheet' else '', callouts=a['callouts'] if a['note'] == 'Takomo spec sheet' else [])
    WORDS.update(json.load(open(os.path.join(HERE, 'gpt_words.json'), encoding='utf-8')) if os.path.exists(os.path.join(HERE, 'gpt_words.json')) else {})


BAR = 'Black Friday · Nov 27 to 30 · Spend $100 save $25 · $200 save $60 + free studs · $300 save $100 + free studs'


def crop45(lid):
    src = next(os.path.join(GPT, f) for f in os.listdir(GPT) if f.startswith(lid + '.'))
    im = Image.open(src).convert('RGB')
    w, h = im.size
    tw, th = (w, int(w * 1.25)) if h >= w * 1.25 else (int(h * .8), h)
    y = max(0, (h - th) // 2)
    x = (w - tw) // 2
    im.crop((x, y, x + tw, y + th)).resize((1080, 1350), Image.LANCZOS).save(os.path.join(GPT, lid + '-45.jpg'), quality=94)
    return f'assets/gpt/{lid}-45.jpg'


def build(lid, place='top', tone='dark', bar=BAR, align='left', head_px=92, box=(80, 80), style='classic'):
    w = WORDS[lid]
    bg = crop45(lid)
    if style != 'classic':
        return build_style(lid, w, bg, style, bar)
    ink, sub_ink, shade = ('#fff', '#E9DCC4', 'rgba(0,0,0,.78)') if tone == 'dark' else ('#1C1712', '#4A3F33', 'rgba(246,240,230,.85)')
    grad = f'linear-gradient(180deg,{shade},{shade} 18%,transparent 44%)' if place == 'top' else f'linear-gradient(0deg,{shade},transparent 40%)'
    pos = 'top:150px' if place == 'top' else 'bottom:250px'
    if bar == 'none':
        bar = ''
    body = (f'<img src="{bg}" style="position:absolute;inset:0;width:1080px;height:1350px;object-fit:cover">'
            f'<div style="position:absolute;inset:0;background:{grad}"></div>'
            + (f'<div style="position:absolute;left:{box[0]}px;right:{box[1]}px;{pos};color:{ink};text-align:{align}">'
            f'<div class="bf" style="font-size:34px;color:{"#F0D080" if tone == "dark" else "#7A4E0E"};text-shadow:{"0 2px 12px rgba(0,0,0,.5)" if tone == "dark" else "none"}">{w.get("eyebrow", "Black Friday")}</div>'
            f'<div class="serif" style="font-size:{head_px}px;font-weight:600;line-height:.98;margin-top:6px;text-shadow:0 2px 24px rgba(0,0,0,.35)">{w["head"]}</div>'
            f'<div style="font-size:34px;font-weight:600;margin-top:16px;color:{sub_ink};line-height:1.3">{w["sub"]}</div></div>' if w['head'] else '')
            + ''.join(f'<div style="position:absolute;{c[1]};background:rgba(255,255,255,.94);color:#1C1712;font-size:24px;font-weight:700;padding:10px 18px;border-radius:999px;font-family:Inter,sans-serif">{c[0]}</div>' for c in w.get('pins', []))
            + w.get('extra', '')
            + (f'<div style="position:absolute;left:0;right:0;top:1120px;background:rgba(10,8,6,.88);color:#F0D080;text-align:center;padding:22px 40px;font-size:24px;font-weight:800;letter-spacing:2px;text-transform:uppercase;font-family:Inter,sans-serif">{bar}</div>' if bar else ''))
    page(lid, body, bg='#000', cls='dark' if tone == 'dark' else '')


def build_style(lid, w, bg, style, bar):
    """Other type treatments so a batch never repeats one box: poster (huge condensed caps at the foot),
    caption (TikTok-style words on black highlight), sticker (rotated price sticker + raw headline), note (thin serif, centred, no bar)."""
    img = f'<img src="{bg}" style="position:absolute;inset:0;width:1080px;height:1350px;object-fit:cover">'
    eb = w.get('eyebrow', 'Black Friday')
    if style == 'poster':
        body = (img + '<div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(0,0,0,.85),rgba(0,0,0,.25) 45%,transparent 60%)"></div>'
                f'<div style="position:absolute;left:70px;right:70px;bottom:150px;color:#fff;font-family:Inter,sans-serif">'
                f'<div style="font-size:26px;font-weight:800;letter-spacing:8px;text-transform:uppercase;color:#F0D080">{eb}</div>'
                f'<div style="font-size:104px;font-weight:900;line-height:.92;text-transform:uppercase;letter-spacing:-2px;margin-top:10px">{w["head"]}</div>'
                f'<div style="font-size:30px;font-weight:600;margin-top:18px;color:#eee">{w["sub"]}</div>'
                f'<div style="margin-top:20px;font-size:22px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:#F0D080">{bar}</div></div>')
    elif style == 'caption':
        hl = lambda t, fs: f'<span style="background:#000;color:#fff;padding:6px 16px;line-height:1.55;box-decoration-break:clone;-webkit-box-decoration-break:clone;font-size:{fs}px;font-weight:800">{t}</span>'
        body = (img + f'<div style="position:absolute;left:70px;right:70px;top:170px;font-family:Inter,sans-serif;text-align:center">{hl(w["head"], 58)}</div>'
                f'<div style="position:absolute;left:90px;right:90px;top:1000px;font-family:Inter,sans-serif;text-align:center">{hl(w["sub"], 32)}<br><br>{hl(bar, 26)}</div>')
    elif style == 'sticker':
        body = (img + '<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.6),transparent 32%)"></div>'
                f'<div class="serif" style="position:absolute;left:80px;right:300px;top:150px;color:#fff;font-size:88px;font-weight:600;line-height:.98;text-shadow:0 2px 24px rgba(0,0,0,.4)">{w["head"]}</div>'
                f'<div style="position:absolute;right:70px;top:170px;width:230px;height:230px;border-radius:50%;background:#F0D080;color:#1C1712;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;transform:rotate(10deg);font-family:Inter,sans-serif;box-shadow:0 14px 30px rgba(0,0,0,.35)">'
                f'<div style="font-size:18px;font-weight:800;letter-spacing:3px;text-transform:uppercase">{eb}</div><div style="font-size:26px;font-weight:900;line-height:1.1;margin-top:6px;padding:0 18px">{w.get("sticker", w["sub"])}</div></div>'
                f'<div style="position:absolute;left:80px;right:80px;top:1080px;color:#fff;font-family:Inter,sans-serif;font-size:28px;font-weight:700;text-shadow:0 2px 12px rgba(0,0,0,.7)">{bar}</div>')
    else:  # note
        body = (img + '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 22%,rgba(0,0,0,.55),transparent 55%)"></div>'
                f'<div style="position:absolute;left:120px;right:120px;top:160px;text-align:center;color:#fff">'
                f'<div style="font-family:IBM Plex Mono,monospace;font-size:22px;letter-spacing:6px;text-transform:uppercase;color:#F0D080">{eb}</div>'
                f'<div class="serif" style="font-size:84px;font-weight:600;font-style:italic;line-height:1;margin-top:14px">{w["head"]}</div>'
                f'<div style="width:80px;height:2px;background:#F0D080;margin:24px auto"></div>'
                f'<div style="font-family:Inter,sans-serif;font-size:28px;font-weight:500;color:#eee">{w["sub"]}</div></div>'
                f'<div style="position:absolute;left:0;right:0;top:1130px;padding:20px 40px;background:rgba(10,8,6,.85);text-align:center;font-family:IBM Plex Mono,monospace;font-size:22px;font-weight:600;letter-spacing:2px;color:#F0D080">{bar}</div>')
    page(lid, body, bg='#000', cls='dark')


if __name__ == '__main__':
    load_words()
    for lid in sys.argv[1:]:
        build(lid, **WORDS[lid].get('opts', {}))
        print('built', lid)
