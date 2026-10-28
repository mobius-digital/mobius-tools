"""Renders plan.py as the review page for Cole (one HTML file, published as an artifact).
Run: python page_plan.py  -> out/plan.html
"""
import os, html
from plan import PHASES, PERSONAS, totals

HERE = os.path.dirname(os.path.abspath(__file__))
CAT = {'T': ('Takomo', 'Clean, premium, technical'), 'P': ('Personality', 'The product dropped into a world'), 'C': ('Code', 'Deal ads, native screens, receipts, real pixels')}

CSS = """
/* Layout: one column, 760px measure; phases as sections with a line table each. Ivory paper, ink, one gold. */
:root{--bg:#F7F3EC;--paper:#FFFDF9;--ink:#1E1915;--muted:#6B6158;--line:#E4DCD0;--gold:#A8731C;--gold-soft:#F1E4C8;
--t:#2E4A3F;--p:#7A3E5A;--c:#1F3A5F;--t-bg:#DFEAE4;--p-bg:#F0DFE7;--c-bg:#DCE6F2;
--display:'Cormorant Garamond',Georgia,serif;--body:'Source Sans 3','Segoe UI',Arial,sans-serif;--mono:'IBM Plex Mono',Consolas,monospace}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#17140F;--paper:#1F1B15;--ink:#F1EBE1;--muted:#A69C8E;--line:#363026;--gold:#D9A64A;--gold-soft:#3A2E16;
--t:#A9D3C1;--p:#E2B2C9;--c:#A9C4E6;--t-bg:#20302A;--p-bg:#33222B;--c-bg:#1F2A38;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#17140F;--paper:#1F1B15;--ink:#F1EBE1;--muted:#A69C8E;--line:#363026;--gold:#D9A64A;--gold-soft:#3A2E16;
--t:#A9D3C1;--p:#E2B2C9;--c:#A9C4E6;--t-bg:#20302A;--p-bg:#33222B;--c-bg:#1F2A38;color-scheme:dark}
body{background:var(--bg);color:var(--ink);font-family:var(--body);font-size:16px;line-height:1.5;margin:0;
padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));padding-block:32px 80px}
main{max-width:860px;margin:0 auto}
h1,h2,h3{font-family:var(--display);font-weight:600;line-height:1.1;text-wrap:balance;margin:0}
h1{font-size:44px}h2{font-size:32px;margin-top:56px}h3{font-size:22px}
.eyebrow{font-family:var(--mono);font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--gold)}
p{max-width:68ch}
.lead{font-size:18px;color:var(--muted);margin-top:10px}
.rules{background:var(--gold-soft);border-left:3px solid var(--gold);padding:14px 18px;margin:24px 0;font-size:15px}
.rules b{color:var(--ink)}
table{border-collapse:collapse;width:100%;font-size:15px}
th{font-family:var(--mono);font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);text-align:left;padding:8px 10px;border-bottom:1px solid var(--line)}
td{padding:10px;border-bottom:1px solid var(--line);vertical-align:top}
.num{font-variant-numeric:tabular-nums;text-align:right;font-family:var(--mono);font-size:14px}
.wrap{overflow-x:auto}
.chip{display:inline-block;font-family:var(--mono);font-size:11px;letter-spacing:.06em;padding:2px 8px;border-radius:3px;white-space:nowrap}
.T{background:var(--t-bg);color:var(--t)}.P{background:var(--p-bg);color:var(--p)}.C{background:var(--c-bg);color:var(--c)}
.cast{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px;margin-top:18px}
.who{background:var(--paper);border:1px solid var(--line);padding:14px 16px;font-size:14px;min-width:0}
.who b{font-family:var(--display);font-size:19px;display:block;margin-bottom:4px}
.who span{color:var(--muted)}
.phase{margin-top:48px;padding-top:24px;border-top:2px solid var(--gold)}
.meta{display:flex;flex-wrap:wrap;gap:8px 22px;font-size:14px;color:var(--muted);margin:8px 0 14px}
.meta b{color:var(--ink);font-weight:600}
.read{max-width:72ch;margin:0 0 18px}
.ad{display:grid;grid-template-columns:72px 1fr;gap:6px 16px;padding:14px 0;border-bottom:1px solid var(--line)}
.ad .id{font-family:var(--mono);font-size:12px;color:var(--muted);padding-top:3px}
.ad .head{font-family:var(--display);font-size:22px;font-weight:600;line-height:1.15}
.ad .sub{font-size:15px;margin-top:2px}
.ad .note{font-size:13px;color:var(--muted);margin-top:4px;max-width:80ch}
.ad .tags{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:4px;font-size:13px;color:var(--muted)}
.split{display:flex;gap:10px;flex-wrap:wrap;margin:6px 0 0}
.split div{flex:1;min-width:120px;text-align:center;padding:10px 8px}
.split .n{font-family:var(--display);font-size:30px;font-weight:600;display:block}
.split small{font-family:var(--mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase}
@media (max-width:520px){h1{font-size:34px}.ad{grid-template-columns:1fr}}
"""


def esc(s):
    return html.escape(s, quote=False)


def page():
    tot = totals()
    T = sum(v[0] for v in tot.values()); P = sum(v[1] for v in tot.values()); C = sum(v[2] for v in tot.values())
    o = [f'<title>Ice & Gold BFCM ad plan</title><meta name="claude:viewport-fit-sides" content="cover">'
         '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Source+Sans+3:wght@400;600&family=IBM+Plex+Mono:wght@400;500&display=swap">'
         f'<style>{CSS}</style><main>']
    o.append('<div class="eyebrow">Ice &amp; Gold · Black Friday 2026 · for Cole, Oct 18</div><h1>The ad plan, every line, before anything is built</h1>')
    o.append(f'<p class="lead">{T + P + C} statics still to make across six phases (9 Early Bird ads are already approved). Each line below is one ad: who it is for, the format, the exact words. Black Friday 25 builds first.</p>')
    o.append('<div class="rules"><b>Rules on every ad.</b> 18K gold over stainless steel, never plated. Dollars off, never percent. "Free gift" only for the standing $250 gift. No owambe, no founder framing, no competitor names. 4:5 with every word inside the 1:1 centre. Each concept gets its own format so no two ads read as one. Prices checked on the site Oct 18.</div>')

    # summary table
    o.append('<h2>Six phases, the split per phase</h2><p class="lead">Takomo = clean and premium (Studio AI stills with the product check). Personality = the product in a world (Studio AI, scene first). Code = deal ads, native screens, receipts and charts built in HTML on real Shopify photos, $0.</p>')
    o.append('<div class="wrap"><table><tr><th>Phase</th><th>Runs</th><th>Done by</th><th class="num">Ads</th><th class="num">Takomo</th><th class="num">Personality</th><th class="num">Code</th></tr>')
    for p in PHASES:
        t, pp, c, n = tot[p['key']]
        o.append(f'<tr><td><b>{esc(p["name"])}</b></td><td>{esc(p["runs"])}</td><td>{esc(p["done"])}</td><td class="num">{n}</td><td class="num">{t}</td><td class="num">{pp}</td><td class="num">{c}</td></tr>')
    o.append(f'<tr><td><b>Total</b></td><td></td><td></td><td class="num">{T+P+C}</td><td class="num">{T}</td><td class="num">{P}</td><td class="num">{C}</td></tr></table></div>')
    o.append('<p class="read" style="margin-top:14px">Why Code is heaviest on Black Friday: the account\'s money came from offer statics (summer sale 6.5x, catalog 3.75x) and the best static it ever ran was a real DM screenshot (11.4x). Designed AI templates lost (0.07x). Takomo keeps the premium set stills Fela approved for Early Bird; Personality stays the smallest lane until it proves itself.</p>')

    # cast
    o.append('<h2>Who the ads talk to</h2><p class="lead">From the Locus Brand research (12 personas, the men\'s and gifting lines added Oct 10). Women 45+ are 57% of spend and 65+ convert best; nearly 60% of orders are repeat.</p><div class="cast">')
    for k, (name, desc) in PERSONAS.items():
        o.append(f'<div class="who"><b>{esc(name)}</b><span>{esc(desc)}</span></div>')
    o.append('</div>')

    # phases
    for p in PHASES:
        t, pp, c, n = tot[p['key']]
        o.append(f'<section class="phase"><div class="eyebrow">{esc(p["key"]).upper()}</div><h2 style="margin-top:4px">{esc(p["name"])}</h2>')
        o.append(f'<div class="meta"><span>Runs <b>{esc(p["runs"])}</b></span><span>Done by <b>{esc(p["done"])}</b></span><span>Ads <b>{n}</b></span></div>')
        o.append(f'<div class="split"><div class="T"><span class="n">{t}</span><small>Takomo</small></div><div class="P"><span class="n">{pp}</span><small>Personality</small></div><div class="C"><span class="n">{c}</span><small>Code</small></div></div>')
        o.append(f'<p class="read" style="margin-top:18px">{esc(p["read"])}</p>')
        o.append('<div class="meta">Talking to: ' + ' · '.join(f'<b>{esc(PERSONAS[k][0].split(",")[0])}</b>' for k in p['personas']) + '</div>')
        for (lid, cat, fmt, who, head, sub, note) in p['lines']:
            o.append(f'<div class="ad"><div class="id">{esc(lid)}</div><div>'
                     f'<div class="tags"><span class="chip {cat}">{CAT[cat][0]}</span><span>{esc(fmt)}</span><span>· for {esc(PERSONAS[who][0].split(",")[0])}</span></div>'
                     f'<div class="head">{head}</div><div class="sub">{esc(sub)}</div><div class="note">{esc(note)}</div></div></div>')
        o.append('</section>')

    o.append('<h2>Where it stands (Oct 18)</h2><p class="read">Black Friday: 13 Code ads built on real site photos, on Production card #12 and in Frame (Ice &amp; Gold &gt; Ad Concepts &gt; 12). Review page: <a href="https://claude.ai/artifact/7D7YAxwHN92UeB2yJ3TNNK">Black Friday ads for review</a>. The 12 Takomo and Personality lines are saved in Studio as Black Friday A (8) and B (4), words and looks filled in, waiting on OpenAI credits.</p>')
    o.append('<h2>What I need from you</h2><p class="read">1. Approve or change the split and the words per phase. 2. A real DM from Fela\'s inbox for bf-04 (the 11.4x format only works with a real one). 3. Still open on the tracker (need i1): the studs listing date, the three gift sets, whether the $19.99 gift wrap goes free in December with a name box, gift cards on in Shopify.</p>')
    o.append('</main>')
    return '\n'.join(o)


if __name__ == '__main__':
    os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
    path = os.path.join(HERE, 'out', 'plan.html')
    open(path, 'w', encoding='utf-8').write(page())
    print('wrote', path, os.path.getsize(path), 'bytes')
