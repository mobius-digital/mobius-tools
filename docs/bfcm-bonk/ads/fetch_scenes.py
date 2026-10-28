"""Downloads finished Studio scenes for the AI ads: scenes/<id>.png (square with the 3D headline) and
scenes/<id>-ext.png (4:5 extend). Results come from the page queue (window.__R) merged into scenes/results.json
as {id: {s: scene_ad_id, f: final_ad_id, e: true}}. Run: python fetch_scenes.py [results.json]"""
import json, os, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
BASE = 'https://mobius-profit.mobius-digital.workers.dev/api/studio/img/'
RES = os.path.join(HERE, 'scenes', 'results.json')
res = json.load(open(RES)) if os.path.exists(RES) else {}
if len(sys.argv) > 1:
    new = json.load(open(sys.argv[1]))
    res.update({k: v for k, v in new.items() if v.get('f')})
    json.dump(res, open(RES, 'w'), indent=1)
got = []
for id, r in res.items():
    if not r.get('f') or not r.get('e'): continue
    sq, ext = os.path.join(HERE, 'scenes', id + '.png'), os.path.join(HERE, 'scenes', id + '-ext.png')
    if os.path.exists(sq) and os.path.exists(ext): continue
    for path, kind in ((sq, 'full'), (ext, 'ext')):
        with urllib.request.urlopen(urllib.request.Request(BASE + r['f'] + '/' + kind, headers={'User-Agent': 'Mozilla/5.0'})) as u: open(path, 'wb').write(u.read())
    got.append(id)
print('fetched', got)
