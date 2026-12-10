"""Rebuild selected season ads into ADS/season_fix/<id>.html with the Floyd fixes (originals untouched)."""
import os, sys
ADS = r"C:/Users/wetzl/OneDrive/Apps/Desktop/Mobius Digital/Mobius Digital Tools/.claude/worktrees/bonk-bfcm-ads-76369a/docs/bfcm-bonk/ads"
sys.path.insert(0, ADS); os.chdir(ADS)
import season_build as sb
from season import BY_ID
sb.OUT = os.path.join(ADS, 'season_fix'); os.makedirs(sb.OUT, exist_ok=True)
FIX = os.path.join(ADS, 'assets', 'cut_fix')
def cut(n):
    return f'../assets/cut_fix/{n}.png' if os.path.exists(os.path.join(FIX, n + '.png')) else f'../assets/cut/{n}.png'
sb.cut = cut
SWAP = {'ebf-36': {'hats': ['viper-1']}}   # viper-0 photo has empty tee slots; viper-1 is the same hat with tees in

def post(id):
    p = os.path.join(sb.OUT, id + '.html'); h = open(p, encoding='utf-8').read()
    if id == 'ebf-07':   # full flag: flag-top overlay right above the scene layer
        tag = '<img class="scene" src="../scenes/ebf-07.png">'
        assert tag in h
        h = h.replace(tag, tag + '<img src="../scenes_fix/ebf-07-flagtop.png" style="position:absolute;left:0;top:0;width:1080px;height:1350px">')
    if id == 'ebf-13':   # line under the hat moved down, clear of the bill
        old = 'position:absolute;left:0;right:0;top:1150px;text-align:center;color:#fff;font-size:44px'
        assert old in h
        h = h.replace(old, old.replace('top:1150px', 'top:1232px'))
    open(p, 'w', encoding='utf-8').write(h)

if __name__ == '__main__':
    for id in sys.argv[1:]:
        a = dict(BY_ID[id]); a.update(SWAP.get(id, {}))
        ok = sb.ai_page(a) if a['kind'] == 'ai' else sb.code_page(a)
        post(id); print(id, ok)
