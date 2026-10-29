"""Builds the one review page for Cole: every Ice & Gold season ad by phase in date order, tap once = YES,
twice = KILL, third clears; taps saved in the artifact db (collection calls, doc id = ad id).
python review_page.py <out.html>
"""
import os, io, base64, json, sys, glob, re
from PIL import Image
from plan import PHASES

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out')
CAT = {'T': 'Takomo', 'P': 'Personality', 'C': 'Code'}


def thumb(path):
    im = Image.open(path).convert('RGB'); im.thumbnail((240, 300))
    b = io.BytesIO(); im.save(b, 'JPEG', quality=62, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()


def lines(key):
    ph = next(p for p in PHASES if p['key'] == key)
    return {l[0]: l for l in ph['lines']}


NEW = {f'eb-{i}' for i in range(25, 29)}
CHANGED = {f'eb-{i:02d}' for i in range(1, 25)}
def ad(lid, path, cat, fmt):
    return {'id': lid, 'n': lid + ' · ' + CAT.get(cat, cat) + ' · ' + fmt, 'img': thumb(path), 'new': lid in NEW, 'chg': lid in CHANGED}


# Early Bird: the nine Studio ads + the six built in code
EB_NAMES = {1: 'Gold Link Set', 2: 'Lariat Heart Set', 3: 'Spiral Set', 4: 'Water Drop Set', 5: 'Two gifts', 6: 'Gold Link Earrings', 7: 'Zaylee review', 8: "Men's 12mm set", 9: 'Christmas list'}
eb = [ad(f'eb-{i:02d}', os.path.join(OUT, f'eb-{i:02d}.png'), 'T', EB_NAMES[i]) for i in range(1, 10)]
eb += [ad(k, os.path.join(OUT, k + '.png'), l[1], l[2]) for k, l in lines('eb').items()]

# Black Friday: the approved card set
bf = []
for f in sorted(glob.glob(os.path.join(OUT, 'card', '*.png')), key=lambda f: int(re.search(r'\((?:bf)-(\d+)\)', f).group(1))):
    lid = re.search(r'\((bf-\d+)\)', f).group(1); l = lines('bf')[lid]
    bf.append(ad(lid, f, l[1], l[2]))


def built(key):
    return [ad(k, os.path.join(OUT, k + '.png'), l[1], l[2]) for k, l in lines(key).items() if os.path.exists(os.path.join(OUT, k + '.png'))]


PH = [
    ('eb', 'Early Black Friday (Early Bird)', 'Mon Nov 2 to Wed Nov 25', 'Free 6mm studs ($39) on any order over $125', 'ok',
     'Loads for Mon Nov 2. All 24 re-dressed today: the nine Studio ads lost the shared black pill and each got its own EARLY BLACK FRIDAY lettering and deal line; the 15 code ads now say EARLY BLACK FRIDAY big. Four typography ads added (NEW): the lettering is the idea. 28 total for 3.5 weeks. Nothing cut here.', eb),
    ('bf', 'Black Friday weekend', 'Thu Nov 26 password page, Fri Nov 27 to Mon Nov 30', 'Spend $100 save $25, $200 save $60 + free studs, $300 save $100 + free studs', 'ok',
     'You approved all 25 on Oct 19. Untouched. bf-04 still carries placeholder DM words until Fela sends a real one.', bf),
    ('cm', 'Cyber Monday last call', 'Mon Nov 30', 'Same tiers, ends 11:59 PM', 'ok',
     'Checked at full size, nothing changed, nothing killed.', built('cm')),
    ('gifting', 'Gifting', 'Fri Dec 4 to Fri Dec 18', 'Full price, order by Dec 18, gift wrap $19.99 at checkout', 'ok',
     '15 left of 20. Cut today: g-11 gift wrap page (an ad for a $19.99 add-on, no gold) and g-14 tracking screen (a map pin, no product). g-01 to g-03 wait on Fela naming the her, him and pair sets.', built('gifting')),
    ('gc', 'Gift cards', 'Sat Dec 19 to Thu Dec 24', 'Gift card by email in minutes', 'ok',
     'Drafts. The site sells no gift card yet, Fela has to switch it on. Amounts $100, $150, $250 are my guess.', built('gc')),
    ('vday', "Valentine's", 'Thu Jan 14 to Sun Feb 7', 'Full price, order by Feb 9 (proposal to Fela)', 'ok',
     '7 left of 10. Cut today: v-06 shipping label (the product is a sliver) and v-07 quote poster (no product, no offer). v-03 waits on the pair set.', built('vday')),
]
data = [dict(key=k, title=t, when=w, offer=o, st=s, note=n, ads=a) for k, t, w, o, s, n, a in PH]
for p in data: print(p['title'], len(p['ads']), file=sys.stderr)

page = r'''<title>Ice & Gold Season Ads</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Source+Sans+3:wght@400;600;700&display=swap">
<style>
/* Layout: one column, phases stacked in date order, a sticky "what's next" strip, 4:5 thumbnails in a tight grid. */
:root{--bg:#F6F2EB;--fg:#1C1712;--mute:#6B6158;--line:#DED6C8;--card:#FFFDF9;--gold:#8C5E12;--ok:#1F7A4D;--kill:#8A1C16;--you:#A33B2F;--chip:#EDE7DC;
--display:'Cormorant Garamond',Georgia,serif;--body:'Source Sans 3','Segoe UI',Roboto,sans-serif}
@media(prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#15120E;--fg:#F1EBE1;--mute:#A69C8E;--line:#352E24;--card:#1F1A14;--gold:#D9A64A;--ok:#4FB37E;--kill:#D0574B;--you:#D0574B;--chip:#2A241C;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#15120E;--fg:#F1EBE1;--mute:#A69C8E;--line:#352E24;--card:#1F1A14;--gold:#D9A64A;--ok:#4FB37E;--kill:#D0574B;--you:#D0574B;--chip:#2A241C;color-scheme:dark}
body{background:var(--bg);color:var(--fg);font:16px/1.45 var(--body);padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));padding-block:18px 70px}
body::before{content:"";position:fixed;inset:0 0 auto;height:env(safe-area-inset-top,0px);z-index:10;background:var(--bg)}
main{max-width:1100px;margin:0 auto}
.eyebrow{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--gold);font-weight:700}
h1{font-family:var(--display);font-size:40px;line-height:1;margin:4px 0 6px;text-wrap:balance}
.sub{color:var(--mute);margin:0 0 14px;max-width:70ch}
.next{position:sticky;top:env(safe-area-inset-top,0px);z-index:5;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 14px;margin:0 0 18px;font-size:15px}
.next b{color:var(--you)}
.next .done{color:var(--ok);font-weight:700}
.phase{border-top:1px solid var(--line);padding:16px 0 8px;scroll-margin-top:90px}
.ph{display:flex;gap:8px 12px;align-items:baseline;flex-wrap:wrap}
.ph h2{font-family:var(--display);font-size:30px;line-height:1;margin:0}
.when{color:var(--mute);font-size:14px}
.offer{font-size:15px;font-weight:600;margin:6px 0 2px}
.pill{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:2px 8px;border-radius:999px;color:#fff}
.pill.ok{background:var(--ok)}.pill.you{background:var(--you)}
.note{color:var(--mute);font-size:14px;margin:2px 0 10px;max-width:80ch}
.acts{display:flex;gap:6px;margin:0 0 10px;flex-wrap:wrap}
.acts button{font:inherit;font-size:13px;padding:6px 10px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--fg);cursor:pointer}
.acts button:focus-visible{outline:2px solid var(--gold)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:7px}
.ad{position:relative;background:var(--card);border:2px solid var(--line);border-radius:6px;overflow:hidden;cursor:pointer;user-select:none;-webkit-user-select:none;min-width:0}
.ad img{display:block;width:100%;max-width:100%;aspect-ratio:4/5;object-fit:cover;background:var(--chip)}
.ad p{margin:0;padding:3px 6px;font-size:10px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad.yes{border-color:var(--ok)}.ad.kill{border-color:var(--kill)}.ad.kill img{opacity:.35}
.ad .tag{position:absolute;top:6px;left:6px;font-size:10px;font-weight:700;letter-spacing:.05em;padding:2px 6px;border-radius:4px;color:#fff;display:none}
.ad.yes .tag{display:block;background:var(--ok)}.ad.kill .tag{display:block;background:var(--kill)}
.ad.yes .tag::after{content:"YES"}.ad.kill .tag::after{content:"KILL"}
.ad .nw{position:absolute;top:6px;right:6px;font-size:10px;font-weight:700;letter-spacing:.05em;padding:2px 6px;border-radius:4px;color:#1C1712;background:#F0D080}
.ad .nw.chg{background:#C9D8F0}
.ad.big{position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.92);border:0;border-radius:0;display:flex;align-items:center;justify-content:center}
.ad.big img{width:auto;max-width:96vw;max-height:84vh;aspect-ratio:auto;object-fit:contain;opacity:1}
.ad.big p{position:absolute;bottom:max(14px,env(safe-area-inset-bottom,0px));left:0;right:0;text-align:center;color:#fff;font-size:14px;white-space:normal}
.save{position:fixed;bottom:max(12px,env(safe-area-inset-bottom,0px));right:max(16px,env(safe-area-inset-right,0px));background:var(--fg);color:var(--bg);padding:8px 12px;border-radius:999px;font-size:13px;display:none;z-index:9}
@media(prefers-reduced-motion:no-preference){.ad{transition:border-color .15s}}
</style>
<main>
<div class="eyebrow">Ice &amp; Gold · BFCM 2026</div>
<h1>Ice &amp; Gold Season Ads</h1>
<p class="sub">Every phase approved by Cole on Oct 29 (BF on Oct 19). Gold NEW = built Oct 28, blue CHANGED = re-dressed Oct 28. Fela's open items (set names g-01 to g-03 and v-03, gift cards on site, real DM for bf-04) stay open. Tap an ad once = YES. Tap again = KILL. A third tap clears it. Hold to see it big. Your taps save on their own and I read them back. Early Bird first: it loads for Mon Nov 2.</p>
<div class="next" id="next"></div>
<div id="phases"></div>
</main>
<div class="save" id="save">Saved</div>
<script>
const DATA = __DATA__;
const calls = {}; let db = null;
function pending(p){ return p.ads.filter(a => !calls[a.id]).length; }
function renderNext(){
  const el = document.getElementById('next');
  const parts = DATA.map(p => ({p, n: pending(p)})).filter(x => x.n > 0);
  if (!parts.length) { el.innerHTML = '<span class="done">Every ad has your call. I take it from here.</span>'; return; }
  el.innerHTML = "<b>What's next:</b> " + parts.map(x => '<a href="#' + x.p.key + '" style="color:inherit">' + x.p.title + '</a> (' + x.n + ' untapped)').join(' · ');
}
function build(){
  const host = document.getElementById('phases');
  DATA.forEach(p => {
    const d = document.createElement('section'); d.className = 'phase'; d.id = p.key;
    d.innerHTML = '<div class="ph"><h2>' + p.title + '</h2><span class="when">' + p.when + '</span><span class="pill ' + p.st + '">' + (p.st === 'ok' ? 'approved' : 'your yes') + '</span></div>'
      + '<p class="offer">' + p.offer + '</p><p class="note">' + p.ads.length + ' ads. ' + p.note + '</p>'
      + '<div class="acts"><button data-all="yes">Yes to all ' + p.ads.length + '</button><button data-all="clear">Clear my taps</button></div><div class="grid"></div>';
    const g = d.querySelector('.grid');
    p.ads.forEach(a => { const el = document.createElement('div'); el.className = 'ad'; el.dataset.id = a.id; el.setAttribute('role','button'); el.tabIndex = 0; el.innerHTML = '<span class="tag"></span>' + (a.new ? '<span class="nw">NEW</span>' : a.chg ? '<span class="nw chg">CHANGED</span>' : '') + '<img loading="lazy" src="' + a.img + '" alt="' + a.n + '"><p>' + a.n + '</p>'; g.appendChild(el); });
    d.querySelector('[data-all="yes"]').onclick = () => p.ads.forEach(a => setCall(a.id, 'yes'));
    d.querySelector('[data-all="clear"]').onclick = () => p.ads.forEach(a => setCall(a.id, null));
    host.appendChild(d);
  });
}
function paint(id){ const el = document.querySelector('.ad[data-id="' + id + '"]'); if (!el) return; el.classList.toggle('yes', calls[id] === 'yes'); el.classList.toggle('kill', calls[id] === 'kill'); }
let saveT;
async function setCall(id, v){
  if (v) calls[id] = v; else delete calls[id];
  paint(id); renderNext();
  if (!db) return;
  try {
    if (v) await db.doc('calls/' + id).set({d: v, at: new Date().toISOString()}); else await db.doc('calls/' + id).delete();
    const s = document.getElementById('save'); s.style.display = 'block'; clearTimeout(saveT); saveT = setTimeout(() => s.style.display = 'none', 900);
  } catch(e) {}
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
document.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const ad = e.target.closest && e.target.closest('.ad'); if (!ad) return; e.preventDefault(); ad.click(); });
build(); renderNext();
(async () => {
  db = await claude.use('db'); if (!db) return;
  db.collection('calls').onSnapshot(snap => { snap.docChanges().forEach(c => { if (c.type === 'removed') delete calls[c.doc.id]; else calls[c.doc.id] = c.doc.data().d; paint(c.doc.id); }); renderNext(); }, () => {});
})();
</script>
'''
page = page.replace('__DATA__', json.dumps(data, separators=(',', ':')))
dst = sys.argv[1]
open(dst, 'w', encoding='utf-8').write(page)
print('wrote', dst, 'ads', sum(len(p['ads']) for p in data), 'MB', round(os.path.getsize(dst) / 1e6, 2))
