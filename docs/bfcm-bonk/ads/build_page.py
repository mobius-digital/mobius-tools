"""Builds the Bonk Season Ads review page (one artifact). Same tap mechanic as the all-brands season page:
tap = YES, tap again = KILL, third tap clears; hold to see it big; every tap saved to the artifact db
(collection `calls`, doc id = ad id, {d, at}). Run: python build_page.py <out.html>"""
import os, io, base64, sys, json, glob
from PIL import Image
from season import PHASES, A

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
FOLDER = {'gift': 'gift'}
ORDER = ['ebf', 'bf', 'cm', 'gift', 'gc', 'rb']
DEADLINE = {'ebf': 'Needs your yes by Sat Oct 31 (loads Sun night, live Mon Nov 2)', 'bf': 'Needs your yes by Fri Nov 13',
            'cm': 'Needs your yes by Fri Nov 13', 'gift': 'Needs your yes by Fri Nov 27', 'gc': 'Needs your yes by Thu Dec 10',
            'rb': 'Needs your yes by Tue Dec 15'}


def thumb(path):
    im = Image.open(path).convert('RGB'); im.thumbnail((240, 300))
    b = io.BytesIO(); im.save(b, 'JPEG', quality=62, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()


data = []
for ph in ORDER:
    title, when, offer = PHASES[ph]
    folder = os.path.join(OUT, FOLDER.get(ph, ph))
    copy = json.load(open(os.path.join(folder, 'copy.json'), encoding='utf-8')) if os.path.exists(os.path.join(folder, 'copy.json')) else {}
    ads = []
    for a in A:
        if a['phase'] != ph or a.get('cut'): continue
        f = os.path.join(folder, a['id'] + '.png')
        if not os.path.exists(f): continue
        c = copy.get(a['id'], {})
        ads.append({'id': a['id'], 'n': a['id'] + (' (' + a['kind'] + ')' if a['kind'] == 'code' else ''), 'img': thumb(f),
                    'h': c.get('headline', ''), 'p': c.get('primary', ''), 'flag': a.get('flag', ''), 'new': a.get('new') == 'r3', 'chg': a['kind'] == 'ai' and a.get('new') != 'r3' and a.get('offer', ('none',))[0] != 'none'})
    planned = sum(1 for a in A if a['phase'] == ph and not a.get('cut'))
    ncut = sum(1 for a in A if a['phase'] == ph and a.get('cut'))
    data.append({'phase': ph, 'title': title, 'when': when, 'offer': offer, 'deadline': DEADLINE[ph], 'ads': ads, 'planned': planned, 'cut': ncut})
    print(ph, len(ads), 'of', planned, file=sys.stderr)

page = r'''<title>Bonk Season Ads</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* layout: one column, phases in date order, a tight 4:5 grid; Bonk's own palette: hat black, smoke grey, drip green accent */
:root{--bg:#f3f2ee;--fg:#141516;--mute:#646870;--line:#d9d7d0;--card:#fff;--ok:#1f7a4d;--kill:#8a1c16;--you:#b3261e;--chip:#e7e5df;--acc:#2a8a3a}
@media(prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#121315;--fg:#ecebe6;--mute:#9a9ea7;--line:#2b2e33;--card:#1a1c20;--chip:#24272c;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#121315;--fg:#ecebe6;--mute:#9a9ea7;--line:#2b2e33;--card:#1a1c20;--chip:#24272c;color-scheme:dark}
body{background:var(--bg);color:var(--fg);font:15px/1.45 -apple-system,"Segoe UI",Roboto,sans-serif;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));padding-block:18px 70px}
h1{font-size:26px;margin:0 0 4px;text-wrap:balance}.sub{color:var(--mute);margin:0 0 14px;max-width:70ch}
.next{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:0 0 16px}
.next h2{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);margin:0 0 6px}
.next ol{margin:0;padding-left:20px}.next li{margin:3px 0}
.tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px;position:sticky;top:env(safe-area-inset-top,0px);background:var(--bg);padding:8px 0;z-index:5}
.tabs button{font:inherit;font-size:14px;padding:6px 12px;border:1px solid var(--line);border-radius:999px;background:var(--card);color:var(--fg);cursor:pointer}
.tabs button.on{background:var(--fg);color:var(--bg);border-color:var(--fg)}.tabs button small{opacity:.7;margin-left:4px}
.phase{border-top:1px solid var(--line);padding:14px 0 6px}
.ph{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.ph h3{font-size:18px;margin:0;text-wrap:balance}.when{color:var(--mute);font-size:13px}
.pill{font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;padding:2px 8px;border-radius:999px;color:#fff;background:var(--you)}
.offer{margin:4px 0 2px;max-width:80ch}.note{color:var(--mute);font-size:13px;margin:2px 0 8px;max-width:80ch}
.acts{display:flex;gap:6px;margin:0 0 10px;flex-wrap:wrap}
.acts button{font:inherit;font-size:13px;padding:5px 10px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--fg);cursor:pointer}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:7px}
.ad{position:relative;background:var(--card);border:2px solid var(--line);border-radius:6px;overflow:hidden;cursor:pointer;user-select:none;-webkit-user-select:none}
.ad img{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;background:var(--chip)}
.ad p{margin:0;padding:3px 6px;font-size:10px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad.yes{border-color:var(--ok)}.ad.kill{border-color:var(--kill)}.ad.kill img{opacity:.35}
.ad .tag{position:absolute;top:6px;left:6px;font-size:10px;font-weight:700;letter-spacing:.05em;padding:2px 6px;border-radius:4px;color:#fff;display:none}
.ad.yes .tag{display:block;background:var(--ok)}.ad.kill .tag{display:block;background:var(--kill)}
.ad.yes .tag::after{content:"YES"}.ad.kill .tag::after{content:"KILL"}
.ad .fl{position:absolute;top:6px;right:6px;width:10px;height:10px;border-radius:50%;background:var(--you);display:none}.ad[data-flag] .fl{display:block}
.ad.big{position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.93);border:0;border-radius:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:10px}
.ad.big img{width:auto;max-width:96vw;max-height:72vh;aspect-ratio:auto;object-fit:contain;opacity:1}
.ad.big p{white-space:normal;color:#fff;font-size:14px;text-align:center;max-width:60ch}
.ad .nw{position:absolute;bottom:22px;right:6px;font-size:10px;font-weight:800;letter-spacing:.06em;padding:2px 6px;border-radius:4px;background:var(--fg);color:var(--bg)}
.ad .nw.ch{background:var(--mute)}
.ad.big .fl,.ad.big .nw{display:none}.ad.big .copy{display:block}.copy{display:none;color:#ddd;font-size:13px;max-width:60ch;text-align:center}
.save{position:fixed;bottom:max(12px,env(safe-area-inset-bottom,0px));right:max(16px,env(safe-area-inset-right,0px));background:var(--fg);color:var(--bg);padding:8px 12px;border-radius:999px;font-size:13px;display:none;z-index:9}
</style>
<h1>Bonk Season Ads</h1>
<p class="sub">Tap an ad once = YES. Tap again = KILL. Tap a third time clears it. Hold to see it big with its copy. Taps save on their own and I read them back. Every hat is the real product photo, cut out and placed on the scene. A red dot means the ad carries something Floyd still has to confirm. Round 3: every badge names the phase big and every headline is the deal. NEW marks the 12 personality ads (the lettering is the idea). CHANGED marks scene ads whose badge was rebuilt. 28 weak ads were cut (kept on disk, reasons in the folder).</p>
<div class="next"><h2>What's next</h2><ol id="next"></ol></div>
<div class="tabs" id="tabs"></div>
<div id="phases"></div>
<div class="save" id="save">Saved</div>
<script>
const DATA = __DATA__;
const calls = {}; let db = null;
function pending(p){ return p.ads.filter(a => !calls[a.id]).length; }
function renderNext(){
  const ol = document.getElementById('next'); ol.innerHTML = '';
  DATA.forEach(p => { const n = pending(p); if (!n) return; const li = document.createElement('li'); li.innerHTML = '<strong>' + p.title.split(':')[0] + '</strong> (' + n + ' to call): ' + p.deadline; ol.appendChild(li); });
  if (!ol.children.length) ol.innerHTML = '<li>Nothing waiting on you. Early Black Friday loads Sun night Nov 1 and the rest on their dates.</li>';
  DATA.forEach(p => { const el = document.querySelector('#tabs button[data-p="' + p.phase + '"] small'); if (el) el.textContent = pending(p) || '✓'; });
}
function build(){
  const tabs = document.getElementById('tabs'), host = document.getElementById('phases');
  DATA.forEach(p => {
    const bt = document.createElement('button'); bt.dataset.p = p.phase; bt.innerHTML = p.title.split(':')[0] + ' <small></small>'; bt.onclick = () => go(p.phase); tabs.appendChild(bt);
    const d = document.createElement('div'); d.className = 'phase'; d.id = 'p-' + p.phase;
    d.innerHTML = '<div class="ph"><h3>' + p.title + '</h3><span class="when">' + p.when + '</span><span class="pill">your yes</span></div><p class="offer">' + p.offer + '</p><p class="note">' + p.ads.length + (p.ads.length < p.planned ? ' of ' + p.planned + ' planned' : '') + ' ads' + (p.ads.some(a=>a.new) ? ', ' + p.ads.filter(a=>a.new).length + ' new' : '') + (p.cut ? ', ' + p.cut + ' cut' : '') + '. ' + p.deadline + '.</p>'
      + '<div class="acts"><button data-all="yes">Yes to all ' + p.ads.length + '</button><button data-all="clear">Clear my taps</button></div><div class="grid"></div>';
    const g = d.querySelector('.grid');
    p.ads.forEach(a => { const el = document.createElement('div'); el.className = 'ad'; el.dataset.id = a.id; if (a.flag) el.dataset.flag = a.flag; el.innerHTML = '<span class="tag"></span><span class="fl"></span>' + (a.new ? '<span class="nw">NEW</span>' : a.chg ? '<span class="nw ch">CHANGED</span>' : '') + '<img loading="lazy" src="' + a.img + '" alt=""><p>' + a.n + '</p><span class="copy"></span>'; el.querySelector('.copy').textContent = (a.h ? a.h + ' / ' : '') + a.p + (a.flag ? ' [' + a.flag + ']' : ''); g.appendChild(el); });
    d.querySelector('[data-all="yes"]').onclick = () => p.ads.forEach(a => setCall(a.id, 'yes'));
    d.querySelector('[data-all="clear"]').onclick = () => p.ads.forEach(a => setCall(a.id, null));
    host.appendChild(d);
  });
}
function go(k){ const el = document.getElementById('p-' + k); if (el) el.scrollIntoView({behavior:'smooth', block:'start'}); document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.p === k)); }
function paint(id){ const el = document.querySelector('.ad[data-id="' + id + '"]'); if (!el) return; el.classList.toggle('yes', calls[id] === 'yes'); el.classList.toggle('kill', calls[id] === 'kill'); }
let saveT;
async function setCall(id, v){
  if (v) calls[id] = v; else delete calls[id];
  paint(id); renderNext();
  if (!db) return;
  try { if (v) await db.doc('calls/' + id).set({d: v, at: new Date().toISOString()}); else await db.doc('calls/' + id).delete(); const s = document.getElementById('save'); s.style.display = 'block'; clearTimeout(saveT); saveT = setTimeout(() => s.style.display = 'none', 900); } catch(e) {}
}
let holdT, held = false;
document.addEventListener('pointerdown', e => { const ad = e.target.closest('.ad'); if (!ad || ad.classList.contains('big')) return; held = false; holdT = setTimeout(() => { held = true; ad.classList.add('big'); }, 380); });
document.addEventListener('pointerup', () => clearTimeout(holdT));
document.addEventListener('pointercancel', () => clearTimeout(holdT));
document.addEventListener('click', e => {
  const ad = e.target.closest('.ad'); if (!ad) return;
  if (ad.classList.contains('big')) { ad.classList.remove('big'); return; }
  if (held) { held = false; return; }
  const id = ad.dataset.id, cur = calls[id];
  setCall(id, cur == null ? 'yes' : cur === 'yes' ? 'kill' : null);
});
build(); renderNext();
try { const h = location.hash.slice(1); if (h && document.getElementById('p-' + h)) go(h); } catch(e) {}
(async () => {
  db = await claude.use('db'); if (!db) return;
  db.collection('calls').onSnapshot(snap => { snap.docChanges().forEach(c => { if (c.type === 'removed') delete calls[c.doc.id]; else calls[c.doc.id] = c.doc.data().d; paint(c.doc.id); }); renderNext(); }, () => {});
})();
</script>
'''
page = page.replace('__DATA__', json.dumps(data, separators=(',', ':')))
dst = sys.argv[1]
open(dst, 'w', encoding='utf-8').write(page)
print('wrote', dst, 'ads', sum(len(p['ads']) for p in data), 'MB', round(os.path.getsize(dst) / 1e6, 1))
