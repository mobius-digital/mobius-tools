"""Contact sheet per phase: python sheet.py eb|bf|cm|gifting|gc|vday [...] -> ads/_sheet_<phase>.jpg
Reads out/<id>.png for every line in plan.py (bf reads out/card/ when present, the approved set). Label = id · cat · format."""
import os, sys, glob
from PIL import Image, ImageDraw, ImageFont
from plan import PHASES
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out')
CAT = {'T': 'Takomo', 'P': 'Personality', 'C': 'Code'}
try: F = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 30); FB = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 30)
except Exception: F = FB = ImageFont.load_default()

def files_for(key):
    ph = next(p for p in PHASES if p['key'] == key); rows = []
    if key == 'eb':
        for i in range(1, 10):
            p = os.path.join(OUT, f'eb-{i:02d}.png'); rows.append((f'eb-{i:02d}', 'T', 'Studio, approved', p if os.path.exists(p) else None))
    for l in ph['lines']:
        lid, cat, fmt = l[0], l[1], l[2]; path = None
        if key == 'bf':
            m = glob.glob(os.path.join(OUT, 'card', f'*({lid}).png')); path = m[0] if m else None
        if not path:
            p = os.path.join(OUT, lid + '.png'); path = p if os.path.exists(p) else None
        rows.append((lid, cat, fmt, path))
    return ph, rows

def sheet(key, cols=5, tw=432):
    ph, rows = files_for(key); th = int(tw * 1.25); lab = 44
    made = [r for r in rows if r[3]]; n = len(made); tgt = ph['target'] + (9 if key == 'eb' else 0); r_n = (n + cols - 1) // cols
    W = cols * tw + (cols + 1) * 16; H = 90 + r_n * (th + lab + 16) + 16
    im = Image.new('RGB', (W, H), '#F4F0E8'); d = ImageDraw.Draw(im)
    d.text((16, 18), f"Ice & Gold · {ph['name']} · {n} of {tgt} built · {ph['runs']}", fill='#1C1712', font=FB)
    waiting = [r[0] for r in rows if not r[3]]
    if waiting: d.text((16, 54), 'not built: ' + ', '.join(waiting), fill='#8C2F2F', font=F)
    for i, (lid, cat, fmt, path) in enumerate(made):
        x = 16 + (i % cols) * (tw + 16); y = 90 + (i // cols) * (th + lab + 16)
        a = Image.open(path).convert('RGB').resize((tw, th), Image.LANCZOS); im.paste(a, (x, y))
        d.rectangle([x, y, x + tw - 1, y + th - 1], outline='#C8BFB0')
        d.text((x, y + th + 6), f'{lid} · {CAT[cat]} · {fmt}'[:34], fill='#1C1712', font=F)
    out = os.path.join(HERE, f'_sheet_{key}.jpg'); im.save(out, quality=88); print('wrote', out, im.size, 'built', n, 'waiting', waiting)

if __name__ == '__main__':
    for k in (sys.argv[1:] or [p['key'] for p in PHASES]): sheet(k)
