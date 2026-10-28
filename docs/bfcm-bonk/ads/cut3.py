"""Real cut-outs from bonkgolf.com product photos with rembg (u2net, alpha matting). No AI pixels are made:
the model only decides which of the photo's own pixels stay. Writes assets/cut/<handle>-<i>.png (RGBA, cropped).
Run: python cut3.py handle[:i] ..."""
import json, os, sys, io, urllib.request
import numpy as np
from PIL import Image
from rembg import remove, new_session

HERE = os.path.dirname(os.path.abspath(__file__))
DST = os.path.join(HERE, 'assets', 'cut'); os.makedirs(DST, exist_ok=True)
CAT = json.load(open(os.path.join(os.environ['SCRATCH'], 'dl', 'products.json')))['products']
SESSION = new_session('isnet-general-use')


def fetch(url):
    req = urllib.request.Request(url + ('&' if '?' in url else '?') + 'width=1600', headers={'User-Agent': 'Mozilla/5.0'})
    return Image.open(io.BytesIO(urllib.request.urlopen(req).read())).convert('RGB')


def crop_alpha(im, pad=6):
    a = np.array(im)[..., 3]
    ys, xs = np.where(a > 10)
    return im.crop((max(0, xs.min() - pad), max(0, ys.min() - pad), xs.max() + pad, ys.max() + pad))


def main(keys):
    for k in keys:
        handle, _, i = k.partition(':'); i = int(i or 0)
        p = next(p for p in CAT if p['handle'] == handle)
        im = fetch(p['images'][i]['src'])
        out = remove(im, session=SESSION, alpha_matting=True, alpha_matting_foreground_threshold=240,
                     alpha_matting_background_threshold=10, alpha_matting_erode_size=10, post_process_mask=True)
        out = crop_alpha(out)
        name = f'{handle}-{i}.png'
        out.save(os.path.join(DST, name)); print(name, out.size, flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])
