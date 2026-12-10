"""ebf-07: the AI scene cut the top of the flag. Put back the flag top from the same ad's own extended scene
(scenes/ebf-07-ext.png, same AI scene family), scaled to the scene's flag, as a canvas overlay. Writes
ADS/scenes_fix/ebf-07-flagtop.png (1080x1350 RGBA)."""
import os, numpy as np, cv2
from PIL import Image
ADS = r"C:/Users/wetzl/OneDrive/Apps/Desktop/Mobius Digital/Mobius Digital Tools/.claude/worktrees/bonk-bfcm-ads-76369a/docs/bfcm-bonk/ads/"
os.makedirs(ADS + 'scenes_fix', exist_ok=True)
sc = np.array(Image.open(ADS + 'scenes/ebf-07.png').convert('RGB')).astype(np.float32)
ex = np.array(Image.open(ADS + 'scenes/ebf-07-ext.png').convert('RGB')).astype(np.float32)
K = 1080 / 1024; Y0 = 135
S = 1.10; PX_S, PX_E, ROW0 = 921.5, 911.0, 318.0
BLEND = 22.0    # scene rows over which the graft hands over to the real scene flag
TOP = 40.0      # scene rows drawn at full strength (under the 30px top fade of the scene layer)
W, H = 1080, 1350
out = np.zeros((H, W, 4), np.float32)
cy, cx = np.mgrid[60:200, 930:1030].astype(np.float32)
sx, sy = cx / K, (cy - Y0) / K
exx, eyy = PX_E + (sx - PX_S) / S, ROW0 + sy / S
g = cv2.remap(ex, exx, eyy, cv2.INTER_CUBIC)
s = cv2.remap(sc, sx, np.clip(sy, 0, 1023), cv2.INTER_CUBIC)
wg = np.clip(1 - sy / BLEND, 0, 1)                      # 1 above the scene top, 0 below BLEND
rgb = g * wg[..., None] + s * (1 - wg[..., None])
# flag/pole mask: differs from the sky of its own row (sky sampled right of the flag)
def skyrow(img, rows, x0, x1): return np.median(img[np.clip(rows, 0, img.shape[0] - 1).astype(int), x0:x1], axis=1)
sky_g = np.stack([skyrow(ex, eyy[:, 0], 960, 1000)] * cx.shape[1], 1)
sky_s = np.stack([skyrow(sc, np.clip(sy[:, 0], 0, 1023), 965, 1010)] * cx.shape[1], 1)
dg = np.abs(g - sky_g).max(2); ds = np.abs(s - sky_s).max(2)
d = dg * wg + ds * (1 - wg)
m = (d > 28).astype(np.float32)
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
n, lbl, st, _ = cv2.connectedComponentsWithStats((m > 0).astype(np.uint8))
keep = np.zeros_like(m)
for i in range(1, n):
    if st[i, 4] > 40 and st[i, 0] + st[i, 2] > 30: keep[lbl == i] = 1
m = cv2.GaussianBlur(cv2.dilate(keep, np.ones((3, 3), np.uint8)), (0, 0), 0.8)
m *= np.clip((TOP - sy) / 6, 0, 1)                      # fade out once the scene layer is solid again
m[sy > TOP] = 0
# only the flag column: nothing left of the scene flag's left edge minus margin (keeps the R. lettering untouched)
m[cx < (900 * K - 2)] = 0
out[60:200, 930:1030, :3] = rgb; out[60:200, 930:1030, 3] = m * 255
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA').save(ADS + 'scenes_fix/ebf-07-flagtop.png')
print('ok')
