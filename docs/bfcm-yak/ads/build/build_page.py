"""Builds the Yak Season Ads review page (one HTML, 240px JPEG thumbs, taps saved to the artifact db)."""
import os, io, base64, json, sys, glob
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "out")

def thumb(path):
    im = Image.open(path).convert("RGB"); im.thumbnail((240, 300))
    b = io.BytesIO(); im.save(b, "JPEG", quality=62, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()

PHASES = [
 ("eb", "early-bird", "Early Black Friday", "Thu Nov 5 to Wed Nov 25", "Any hoodie $79 + a free $30 Player Beanie",
  "22 ads (was 15): 11 new, 10 changed, 4 cut. Split: 6 AI scenes, 10 personality (knit, ice, jersey twill, hockey tape, scoreboard, game sheet, order email, lock screen), 6 clean deal. EARLY BLACK FRIDAY is now big on every ad. Cut: E03 tape too small, E09 deal buried in chat, E10 joke beat the offer, E14 spec chart. Loads Wed Nov 4 night. Needs your yes by Tue Nov 3."),
 ("bf", "black-friday", "Black Friday", "Fri Nov 27 to Mon Nov 30", "Any 2 hoodies or joggers $129, any 3 $179, clean-out up to 80% off outlet",
  "22 ads (was 20): 4 new, 9 changed, 2 cut. Split: 6 AI scenes, 10 personality ($129 in hockey tape and in real Playmaker fleece, BLACK FRIDAY carved in ice, receipt), 6 clean deal. Cut: B07 repeated the pond ad, B11 deal buried in chat. Needs your yes by Fri Nov 13."),
 ("xmas", "christmas", "Order by Christmas", "Mon Dec 7 to Wed Dec 16", "Full price, order by Dec 17 for standard shipping",
  "9 ads (was 10): 1 cut (X06, cutoff buried in a chat). Split: 4 AI scenes, 2 personality (kid's list, gift tag), 3 clean deal. Needs your yes by Fri Nov 27."),
 ("tease", "tease-2027", "2027 lids tease", "Tue Dec 29 to Tue Jan 5", "No sale. Join the list for the first look Jan 5",
  "Split: 1 AI scene, 2 personality, 2 clean. Current lids are blurred until Rob sends the 2027 samples. Needs a signup form from J.C. Your yes by Dec 15."),
]
data = []
for key, folder, title, when, offer, note in PHASES:
    copy = json.load(open(os.path.join(OUT, folder, "copy.json"), encoding="utf-8"))
    fs = sorted(glob.glob(os.path.join(OUT, folder, "*.png")))
    ads = [{"id": "yak-%s-%s" % (key, os.path.splitext(os.path.basename(f))[0].replace("-", "")),
            "n": os.path.splitext(os.path.basename(f))[0], "img": thumb(f),
            "h": copy[os.path.splitext(os.path.basename(f))[0]]["headline"],
            "l": copy[os.path.splitext(os.path.basename(f))[0]]["lane"],
            "s": copy[os.path.splitext(os.path.basename(f))[0]].get("status", ""),
            "f": copy[os.path.splitext(os.path.basename(f))[0]]["format"]} for f in fs]
    data.append({"phase": key, "title": title, "when": when, "offer": offer, "note": note, "ads": ads})
    print(title, len(ads), file=sys.stderr)

page = r'''<title>Yak Season Ads</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* layout: one column of phases in date order, a sticky phase strip, tappable 4:5 tiles */
:root{--bg:#eef0f3;--fg:#15171b;--mute:#61666f;--line:#d6d9df;--card:#fff;--ok:#1d7a49;--kill:#b3261e;--yak:#c8102e;--gold:#ffc72c;--chip:#e2e5ea;
 --disp:"Barlow Condensed","Arial Narrow",sans-serif;--body:-apple-system,"Segoe UI",Roboto,sans-serif}
@media(prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#101215;--fg:#eceef1;--mute:#9aa0aa;--line:#2a2e35;--card:#1a1d22;--chip:#262a31;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#101215;--fg:#eceef1;--mute:#9aa0aa;--line:#2a2e35;--card:#1a1d22;--chip:#262a31;color-scheme:dark}
body{background:var(--bg);color:var(--fg);font:15px/1.45 var(--body);padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));padding-block:18px 70px;max-width:1180px;margin:0 auto}
h1{font-family:var(--disp);font-size:40px;font-weight:700;letter-spacing:.01em;margin:0 0 2px;text-wrap:balance}
.sub{color:var(--mute);margin:0 0 14px;max-width:70ch}
.next{background:var(--card);border-left:5px solid var(--yak);border-radius:8px;padding:12px 14px;margin:0 0 16px}
.next h2{font-family:var(--disp);font-size:14px;letter-spacing:.08em;text-transform:uppercase;color:var(--mute);margin:0 0 6px}
.next p{margin:0}
.tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 16px;position:sticky;top:env(safe-area-inset-top,0px);background:var(--bg);padding:8px 0;z-index:5}
.tabs a{font:inherit;font-size:14px;padding:6px 12px;border:1px solid var(--line);border-radius:999px;background:var(--card);color:var(--fg);text-decoration:none}
.tabs a small{opacity:.7;margin-left:4px}
.phase{border-top:1px solid var(--line);padding:16px 0 8px;scroll-margin-top:60px}
.ph{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
.ph h3{font-family:var(--disp);font-size:28px;font-weight:700;margin:0}
.when{font-family:var(--disp);font-size:18px;color:var(--mute)}
.offer{font-weight:600;margin:2px 0 0}
.note{color:var(--mute);font-size:13px;margin:2px 0 10px;max-width:80ch}
.acts{display:flex;gap:6px;margin:0 0 10px;flex-wrap:wrap}
.acts button{font:inherit;font-size:13px;padding:5px 10px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--fg);cursor:pointer}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(124px,1fr));gap:8px}
.ad{position:relative;background:var(--card);border:3px solid var(--line);border-radius:8px;overflow:hidden;cursor:pointer;user-select:none;-webkit-user-select:none}
.ad img{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;background:var(--chip);max-width:100%}
.ad p{margin:0;padding:4px 6px;font-size:10px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad p b{color:var(--fg);font-weight:600}
.ad.yes{border-color:var(--ok)}.ad.kill{border-color:var(--kill)}.ad.kill img{opacity:.35}
.ad .tag{position:absolute;top:6px;left:6px;font-size:10px;font-weight:700;letter-spacing:.05em;padding:2px 6px;border-radius:4px;color:#fff;display:none}
.ad.yes .tag{display:block;background:var(--ok)}.ad.kill .tag{display:block;background:var(--kill)}
.ad.yes .tag::after{content:"YES"}.ad.kill .tag::after{content:"KILL"}
.ad .lane{position:absolute;top:6px;right:6px;font-size:9px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;padding:2px 5px;border-radius:4px;background:rgba(0,0,0,.6);color:#fff}
.ad.big .lane{display:none}
.ad .st{position:absolute;bottom:28px;left:6px;font-size:10px;font-weight:800;letter-spacing:.05em;padding:2px 6px;border-radius:4px;color:#111}
.ad .st.new{background:#ffc72c}.ad .st.changed{background:#9fd3ff}
.ad.big .st{display:none}
.ad.big{position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.92);border:0;border-radius:0;display:flex;align-items:center;justify-content:center}
.ad.big img{width:auto;max-width:96vw;max-height:84vh;aspect-ratio:auto;object-fit:contain;opacity:1}
.ad.big p{position:absolute;bottom:max(14px,env(safe-area-inset-bottom,0px));left:0;right:0;text-align:center;color:#fff;font-size:14px;white-space:normal}
.ad.big p b{color:#fff}
.save{position:fixed;bottom:max(12px,env(safe-area-inset-bottom,0px));right:max(16px,env(safe-area-inset-right,0px));background:var(--fg);color:var(--bg);padding:8px 12px;border-radius:999px;font-size:13px;display:none;z-index:9}
.ad:focus-visible{outline:3px solid var(--gold);outline-offset:2px}
@media(prefers-reduced-motion:no-preference){.ad{transition:border-color .15s}}
</style>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&display=swap">
<h1>Yak Season Ads</h1>
<p class="sub">Tap once = YES (green). Tap again = KILL (red). Third tap clears it. Hold to see it big. Your taps save on their own and I read them back. Round 3 (Oct 29 re-audit): yellow NEW and blue CHANGED tags mark what moved since round 2; cut ads are listed in each phase note. The phase is now said big on every ad and each headline is the deal. AI scenes keep the real hoodie, face and logo pixels and only the world around them is AI; personality ads put the idea in the lettering (tape, scoreboards, game sheets, texts); clean deal ads say the offer in one line. Offer as Rob locked it on Oct 23.</p>
<div class="next"><h2>What's next</h2><p id="next"></p></div>
<div class="tabs" id="tabs"></div>
<div id="phases"></div>
<div class="save" id="save">Saved</div>
<script>
const DATA = __DATA__;
const calls = {}; let db = null;
function pending(p){ return p.ads.filter(a => !calls[a.id]).length; }
function renderNext(){
  const parts = DATA.map(p => ({p, n: pending(p)})).filter(x => x.n > 0);
  document.getElementById('next').textContent = parts.length
    ? 'Early Black Friday first: tap it by Tue Nov 3 so it loads Wed night for Thu Nov 5. Still waiting on you: ' + parts.map(x => x.p.title + ' (' + x.n + ')').join(', ') + '.'
    : 'Every ad has a call. I load the YES ads and schedule them.';
  DATA.forEach(p => { const el = document.querySelector('#tabs a[data-p="' + p.phase + '"] small'); if (el) el.textContent = pending(p) || '✓'; });
}
function build(){
  const tabs = document.getElementById('tabs'), host = document.getElementById('phases');
  DATA.forEach(p => {
    const t = document.createElement('a'); t.href = '#' + p.phase; t.dataset.p = p.phase; t.innerHTML = p.title + ' <small></small>'; tabs.appendChild(t);
    const d = document.createElement('div'); d.className = 'phase'; d.id = p.phase;
    d.innerHTML = '<div class="ph"><h3>' + p.title + '</h3><span class="when">' + p.when + '</span></div><p class="offer">' + p.offer + '</p><p class="note">' + p.ads.length + ' ads. ' + p.note + '</p>'
      + '<div class="acts"><button data-all="yes">Yes to all ' + p.ads.length + '</button><button data-all="clear">Clear my taps</button></div><div class="grid"></div>';
    const g = d.querySelector('.grid');
    p.ads.forEach(a => { const el = document.createElement('div'); el.className = 'ad'; el.tabIndex = 0; el.dataset.id = a.id; el.innerHTML = '<span class="tag"></span><span class="lane">' + a.l + '</span>' + (a.s ? '<span class="st ' + a.s + '">' + a.s.toUpperCase() + '</span>' : '') + '<img loading="lazy" src="' + a.img + '" alt=""><p><b>' + a.n + '</b> ' + a.h + '</p>'; g.appendChild(el); });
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
