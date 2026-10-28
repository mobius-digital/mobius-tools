"""Review page (any phase: python page_phase.py bf|cm|...) for Cole: the finished ads (embedded as JPEG), each labelled with its category, format and
persona, plus the lines still to make. Run: python page_bf.py -> out/review_bf.html
"""
import os, io, base64, html, sys
from PIL import Image
from plan import PHASES, PERSONAS

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
CAT = {'T': 'Takomo', 'P': 'Personality', 'C': 'Code'}
KEY = sys.argv[1] if len(sys.argv) > 1 else 'bf'
PHASE = next(p for p in PHASES if p['key'] == KEY)
STUDIO = {'bf': 'Saved in Studio as "Black Friday A" (8) and "Black Friday B" (4), exact words and looks already filled in.', 'cm': 'Saved in Studio as "Cyber Monday" (2), exact words and looks filled in; makes once the image model has credits.', 'vday': 'v-03 (the pair set) waits on Fela naming it.', 'gc': 'Saved in Studio as "Gift cards" (2), exact words and looks filled in; makes once the image model has credits AND gift cards exist on the site.', 'gifting': 'g-01, g-02 and g-03 (the her, him and pair sets) wait on Fela naming the three sets.'}

CSS = """
/* Layout: a grid of 4:5 cards, three across, each card = image + a one-line label; waiting lines as a quiet list below. */
:root{--bg:#F7F3EC;--paper:#FFFDF9;--ink:#1E1915;--muted:#6B6158;--line:#E4DCD0;--gold:#A8731C;--t:#2E4A3F;--p:#7A3E5A;--c:#1F3A5F;--t-bg:#DFEAE4;--p-bg:#F0DFE7;--c-bg:#DCE6F2;
--display:'Cormorant Garamond',Georgia,serif;--body:'Source Sans 3','Segoe UI',Arial,sans-serif;--mono:'IBM Plex Mono',Consolas,monospace}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#17140F;--paper:#1F1B15;--ink:#F1EBE1;--muted:#A69C8E;--line:#363026;--gold:#D9A64A;--t:#A9D3C1;--p:#E2B2C9;--c:#A9C4E6;--t-bg:#20302A;--p-bg:#33222B;--c-bg:#1F2A38;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#17140F;--paper:#1F1B15;--ink:#F1EBE1;--muted:#A69C8E;--line:#363026;--gold:#D9A64A;--t:#A9D3C1;--p:#E2B2C9;--c:#A9C4E6;--t-bg:#20302A;--p-bg:#33222B;--c-bg:#1F2A38;color-scheme:dark}
body{background:var(--bg);color:var(--ink);font-family:var(--body);font-size:16px;line-height:1.5;margin:0;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));padding-block:32px 80px}
main{max-width:1180px;margin:0 auto}
h1,h2{font-family:var(--display);font-weight:600;line-height:1.1;text-wrap:balance;margin:0}
h1{font-size:44px}h2{font-size:30px;margin-top:48px}
.eyebrow{font-family:var(--mono);font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--gold)}
.lead{font-size:18px;color:var(--muted);margin-top:10px;max-width:70ch}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:22px;margin-top:22px}
.card{background:var(--paper);border:1px solid var(--line);min-width:0}
.card img{display:block;width:100%;aspect-ratio:4/5;max-width:100%;object-fit:cover}
.lab{padding:10px 12px;font-size:14px;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center}
.lab b{font-family:var(--mono);font-size:12px;color:var(--muted)}
.chip{font-family:var(--mono);font-size:11px;letter-spacing:.06em;padding:2px 8px;border-radius:3px}
.T{background:var(--t-bg);color:var(--t)}.P{background:var(--p-bg);color:var(--p)}.C{background:var(--c-bg);color:var(--c)}
.wait{display:grid;grid-template-columns:72px 1fr;gap:6px 16px;padding:12px 0;border-bottom:1px solid var(--line)}
.wait .id{font-family:var(--mono);font-size:12px;color:var(--muted)}
.wait .h{font-family:var(--display);font-size:21px;font-weight:600}
.wait .n{font-size:13px;color:var(--muted)}
.note{background:var(--paper);border-left:3px solid var(--gold);padding:12px 16px;margin-top:18px;font-size:15px;max-width:80ch}
@media (max-width:520px){h1{font-size:34px}.wait{grid-template-columns:1fr}}
"""


def jpeg_uri(path, w=720, q=82):
    im = Image.open(path).convert('RGB'); im.thumbnail((w, w * 2))
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=q, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()


def main():
    lines = {l[0]: l for l in PHASE['lines']}
    made = [lid for lid in lines if os.path.exists(os.path.join(OUT, lid + '.png'))]
    waiting = [lid for lid in lines if lid not in made]
    o = [f'<title>Ice & Gold {PHASE["name"]} ads</title><meta name="claude:viewport-fit-sides" content="cover">'
         '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Source+Sans+3:wght@400;600&family=IBM+Plex+Mono:wght@400;500&display=swap">'
         f'<style>{CSS}</style><main>']
    o.append(f'<div class="eyebrow">Ice &amp; Gold · {html.escape(PHASE["name"])} · {html.escape(PHASE["runs"])}</div><h1>{html.escape(PHASE["name"])} ads for review</h1>')
    o.append(f'<p class="lead">{len(made)} of {PHASE['target']} made. Spend $100 save $25, $200 save $60 + free studs, $300 save $100 + free studs. Code ads are built in code on real site photos; Takomo and Personality stills are made in ChatGPT from the real product photos, checked piece by piece against them, with every word added in code.</p>')
    o.append('<div class="grid">')
    for lid in made:
        _, cat, fmt, who, head, sub, note = lines[lid]
        o.append(f'<div class="card"><img src="{jpeg_uri(os.path.join(OUT, lid + ".png"))}" alt="{html.escape(fmt)}"><div class="lab"><b>{lid}</b><span class="chip {cat}">{CAT[cat]}</span><span>{html.escape(fmt)}</span><span style="color:var(--muted)">for {html.escape(PERSONAS[who][0].split(",")[0])}</span></div></div>')
    o.append('</div>')
    if KEY == 'vday': o.append('<div class="note"><b>A proposal for Fela.</b> Full price, runs Jan 14 to Feb 7. "Order by Feb 9" is my working cutoff (Valentine&#39;s is Sun Feb 14). Each ad uses a different format from the gifting batch so they never look alike: his phone in dark mode, a shipping label, a quote poster.</div>')
    if KEY == 'gc': o.append('<div class="note"><b>Drafts, not for launch yet.</b> iceandgold.com sells no gift card today (no product, no search hit, checked Oct 18). These run only after Fela switches Shopify gift cards on. The amounts ($100, $150, $250) are my assumption; $50 was dropped because it buys nothing on the site. The card artwork is drawn, since the store has none.</div>')
    if KEY == 'gifting': o.append('<div class="note">Checked on the site: gift wrap is a real product (Gift Wrapping, $19.99) with no name field, so no ad says "free wrap" or "with a name". "Order by Dec 18" is the working cutoff for Fela to confirm. The review card uses a verified homepage review (the 6mm chain has no reviews on the site).</div>')
    if KEY == 'bf': o.append('<div class="note"><b>bf-04</b> shows placeholder DM words. It needs a real DM from Fela\'s inbox before it runs; the 11.4x result came from a real one.</div>')
    o.append(f'<h2>Still to make ({len(waiting)})</h2><p class="lead">{STUDIO.get(KEY, "")}</p>')
    for lid in waiting:
        _, cat, fmt, who, head, sub, note = lines[lid]
        o.append(f'<div class="wait"><div class="id">{lid}</div><div><span class="chip {cat}">{CAT[cat]}</span> <span style="font-size:13px;color:var(--muted)">{html.escape(fmt)}</span><div class="h">{head}</div><div class="n">{html.escape(sub)}</div></div></div>')
    o.append('</main>')
    path = os.path.join(OUT, f'review_{KEY}.html')
    io.open(path, 'w', encoding='utf-8').write('\n'.join(o))
    print('wrote', path, os.path.getsize(path) // 1024, 'KB', 'made', len(made), 'waiting', len(waiting))


if __name__ == '__main__':
    main()
