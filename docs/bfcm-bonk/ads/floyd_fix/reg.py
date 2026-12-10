import numpy as np, cv2
from PIL import Image
ADS = r"C:/Users/wetzl/OneDrive/Apps/Desktop/Mobius Digital/Mobius Digital Tools/.claude/worktrees/bonk-bfcm-ads-76369a/docs/bfcm-bonk/ads/"
def load_cut(n): return np.array(Image.open(ADS+f'assets/cut/{n}.png').convert('RGBA'))
def load_src(n):
    import os
    for e in ('.jpg','.png'):
        p=ADS+'assets/'+n+e
        if os.path.exists(p): return cv2.cvtColor(np.array(Image.open(p).convert('RGB')),cv2.COLOR_RGB2BGR)
def register(cut, src):
    """affine M mapping cut px -> src px"""
    a=cut[...,3]; g1=cv2.cvtColor(np.ascontiguousarray(cut[...,:3][...,::-1]),cv2.COLOR_BGR2GRAY)
    g2=cv2.cvtColor(src,cv2.COLOR_BGR2GRAY)
    orb=cv2.ORB_create(5000)
    k1,d1=orb.detectAndCompute(g1,(a>200).astype(np.uint8)*255); k2,d2=orb.detectAndCompute(g2,None)
    bf=cv2.BFMatcher(cv2.NORM_HAMMING,crossCheck=True); m=sorted(bf.match(d1,d2),key=lambda x:x.distance)[:800]
    p1=np.float32([k1[x.queryIdx].pt for x in m]); p2=np.float32([k2[x.trainIdx].pt for x in m])
    M,inl=cv2.estimateAffinePartial2D(p1,p2,ransacReprojThreshold=2.0)
    return M, int(inl.sum())
