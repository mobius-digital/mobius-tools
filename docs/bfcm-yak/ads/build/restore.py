"""Put real product pixels back on an AI render: align the original photo to the render (SIFT + homography),
then paste the original subject (rembg mask) over it, graded to the render's light, with a feathered edge.
python -I restore.py <render.png> <photo prefix> <out.png>"""
import os, sys
import cv2, numpy as np
from PIL import Image, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")

def restore(render_path, photo_prefix, out_path, keep="garment", feather=9, grade=0.85):
    ph = [f for f in os.listdir(os.path.join(ROOT, "photos")) if f.startswith(photo_prefix)][0]
    src = Image.open(os.path.join(ROOT, "photos", ph)).convert("RGB")
    cutn = photo_prefix.rstrip("_")
    mask = Image.open(os.path.join(ROOT, "cutouts", cutn + ".png")).split()[3]
    src = src.resize(mask.size, Image.LANCZOS)
    dst = Image.open(render_path).convert("RGB")
    a = cv2.cvtColor(np.array(src), cv2.COLOR_RGB2GRAY); b = cv2.cvtColor(np.array(dst), cv2.COLOR_RGB2GRAY)
    sift = cv2.SIFT_create(6000)
    m = np.array(mask); ka, da = sift.detectAndCompute(a, (m > 128).astype(np.uint8) * 255); kb, db = sift.detectAndCompute(b, None)
    matches = cv2.BFMatcher().knnMatch(da, db, k=2)
    good = [x for x, y in matches if x.distance < 0.72 * y.distance]
    if len(good) < 25: raise RuntimeError("too few matches: %d" % len(good))
    pa = np.float32([ka[g.queryIdx].pt for g in good]); pb = np.float32([kb[g.trainIdx].pt for g in good])
    Hm, inl = cv2.estimateAffinePartial2D(pa, pb, method=cv2.RANSAC, ransacReprojThreshold=4.0)
    n_in = int(inl.sum()) if inl is not None else 0
    warped = cv2.warpAffine(np.array(src), Hm, (dst.width, dst.height), flags=cv2.INTER_LANCZOS4)
    wmask = cv2.warpAffine(m, Hm, (dst.width, dst.height), flags=cv2.INTER_LINEAR)
    # keep the real pixels only inside the person, feathered and pulled in from the edge so AI edge light survives
    k = np.ones((feather, feather), np.uint8); wmask = cv2.erode(wmask, k)
    wmask = cv2.GaussianBlur(wmask, (feather * 2 + 1, feather * 2 + 1), 0)
    # grade the real pixels toward the render's light: match mean/std per channel inside the mask
    sel = wmask > 200; wa = warped.astype(np.float32); da_ = np.array(dst).astype(np.float32)
    for c in range(3):
        ms, ss = wa[..., c][sel].mean(), wa[..., c][sel].std() + 1e-3
        md, sd = da_[..., c][sel].mean(), da_[..., c][sel].std() + 1e-3
        adj = (wa[..., c] - ms) * (1 + (sd / ss - 1) * grade) + ms + (md - ms) * grade
        wa[..., c] = adj
    wa = np.clip(wa, 0, 255)
    alpha = (wmask.astype(np.float32) / 255.0)[..., None]
    out = wa * alpha + da_ * (1 - alpha)
    Image.fromarray(out.astype(np.uint8)).save(out_path)
    full = cv2.warpAffine(m, Hm, (dst.width, dst.height), flags=cv2.INTER_LINEAR)
    Image.fromarray(full).save(out_path.replace(".png", "_mask.png"))
    return len(good), n_in

if __name__ == "__main__":
    print(restore(sys.argv[1], sys.argv[2], sys.argv[3]))
