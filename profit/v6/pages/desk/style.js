/* Agency > Desk styles. Its own look on purpose (Cole 2026-12-10: the agency's real colors): Mobius navy #0C161D and
   Mobius blue #62BDEA from mobius.css, the mark's own gradient on the top edge, and the second company's row in its
   website foil (lucky.css --lg-foil-text / --lg-foil). Always dark, whatever the app theme: it is a screen on a stand.
   Green, amber and red only for goal state. Full screen (html[data-desk="full"]) hides the app's rail, top bar and tab bar. */
import { addStyles } from '../../kit.js';

const CSS = `
.dk{--bg:#0C161D;--card:#122029;--card2:#0f1b22;--line:#1D2C38;--ink:#EAF2F7;--dim:#8195A2;--blue:#62BDEA;--blue-ink:#14608C;
  --good:#5FD292;--warn:#EBBF63;--bad:#F09182;--quiet:#4a5d6a;
  --foil-text:linear-gradient(178deg,#C29A2B 0%,#EDD27C 46%,#EDD27C 56%,#C29A2B 100%);--foil:linear-gradient(96deg,#C29A2B 0%,#EDD27C 50%,#C29A2B 100%);
  position:relative;isolation:isolate;background:var(--bg);color:var(--ink);border-radius:22px;padding:0 14px 14px;overflow:hidden;
  font:15px/1.45 'Instrument Sans',var(--sans,system-ui),sans-serif;font-variant-numeric:tabular-nums;min-height:calc(100dvh - 140px)}
.dk *{box-sizing:border-box;min-width:0}
.dk button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;text-align:left;padding:0}
.dk :is(button,a,[tabindex]):focus-visible{outline:2px solid var(--blue);outline-offset:2px;border-radius:8px}
.dk::before{content:"";position:absolute;inset:0 0 auto 0;height:3px;background:linear-gradient(90deg,#c6e2d5,#72c0e4 50%,#bec5b9);z-index:1}
.dk::after{content:"";position:absolute;inset:-40% -10% auto -10%;height:70%;z-index:-1;pointer-events:none;
  background:radial-gradient(40% 60% at 8% 30%,rgba(98,189,234,.20),transparent 70%),radial-gradient(30% 50% at 70% 0%,rgba(114,192,228,.10),transparent 70%)}

.dk-top{display:flex;align-items:center;gap:16px;padding:14px 6px 12px;flex-wrap:wrap}
.dk-logo{display:flex;align-items:center;gap:10px;font-weight:700;font-size:21px;letter-spacing:-.01em}
.dk-logo svg{width:36px;height:auto;display:block}
.dk-when{color:var(--dim);font-size:15px}
.dk-when b{color:var(--ink);font-weight:600}
.dk-tools{margin-left:auto;display:flex;gap:8px;align-items:center}
.dk-pill{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid var(--line);background:rgba(255,255,255,.03);color:var(--dim);font-size:13px;white-space:nowrap}
.dk-pill:hover{color:var(--ink);border-color:#2b4152}
.dk-pill.on{background:var(--blue);border-color:var(--blue);color:#08131A;font-weight:600}

.dk-grid{display:grid;grid-template-columns:minmax(0,1.32fr) minmax(0,1fr);gap:12px;align-items:start}
.dk-col{display:grid;gap:12px;align-content:start}
.dk-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:12px;align-items:start}
.dk-card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px 12px 10px}
.dk-card h2{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin:0 4px 6px;font-size:13px;font-weight:600;color:var(--dim);letter-spacing:.01em}
.dk-card h2 b{color:var(--ink);font-weight:600}
.dk-tap{display:block;width:100%;border-radius:10px;transition:background .15s}
.dk-tap:hover{background:rgba(98,189,234,.07)}
.dk-tap:active{background:rgba(98,189,234,.12)}
.g{color:var(--good)}.w{color:var(--warn)}.b{color:var(--bad)}.q{color:var(--dim)}

/* clients */
.dk-ch,.dk-cr{display:grid;grid-template-columns:minmax(0,128px) 64px 48px minmax(0,1fr) 62px;gap:10px;align-items:center}
.dk-ch{font-size:11px;color:var(--dim);padding:0 6px 6px;border-bottom:1px solid var(--line);text-transform:uppercase;letter-spacing:.05em}
.dk-ch span:nth-child(2),.dk-ch span:nth-child(3),.dk-ch span:nth-child(5){text-align:right}
.dk-cr{padding:7px 6px;border-bottom:1px solid var(--line);position:relative}
.dk-cr:last-child{border-bottom:0}
.dk-nm{font-weight:600;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dk-nm small{display:block;font-weight:400;font-size:12px;color:var(--dim)}
.dk-cr.lucky::before{content:"";position:absolute;left:-6px;top:8px;bottom:8px;width:3px;border-radius:2px;background:var(--foil)}
.dk-cr.lucky .dk-nm span{background:var(--foil-text);-webkit-background-clip:text;background-clip:text;color:transparent}
.dk-mer{font-size:24px;font-weight:700;text-align:right;letter-spacing:-.02em;line-height:1}
.dk-wk,.dk-sp{font-size:13px;text-align:right;color:var(--dim)}
.dk-bars{position:relative;height:34px;display:flex;align-items:flex-end;gap:3px}
.dk-bars i{flex:1;border-radius:2px 2px 0 0;min-height:3px;opacity:.9}
.dk-bars .gl{position:absolute;left:0;right:0;border-top:1px dashed rgba(234,242,247,.4);height:0}
.dk-bars .none{position:absolute;inset:auto 0 0 0;font-size:12px;color:var(--dim);font-style:normal}

/* money */
.dk-money{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.dk-m{background:var(--card2);border-radius:10px;padding:8px 10px}
.dk-m span{display:block;font-size:12px;color:var(--dim)}
.dk-m b{font-size:21px;font-weight:700;letter-spacing:-.01em;transition:filter .2s}
.dk-money.hide .dk-m b{filter:blur(9px)}

/* flags */
.dk-fl{display:grid;grid-template-columns:10px minmax(0,1fr);gap:10px;padding:7px 6px;border-bottom:1px solid var(--line);font-size:14px;line-height:1.3}
.dk-fl:last-child{border-bottom:0}
.dk-fl>i{width:10px;height:10px;border-radius:50%;margin-top:4px}
.dk-fl b{font-weight:600}
.dk-fl small{display:block;color:var(--dim);font-size:12px;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dk-fl.done{opacity:.5}
.dk-tag{display:inline-block;font-size:10.5px;font-weight:700;padding:0 6px;border-radius:4px;margin-left:6px;vertical-align:1px;letter-spacing:.02em}
.dk-tag.mo{background:rgba(98,189,234,.15);color:var(--blue)}
.dk-tag.lu{background:rgba(237,210,124,.14);color:#EDD27C}

/* day */
.dk-ev{display:grid;grid-template-columns:50px minmax(0,1fr);gap:8px;font-size:13.5px;padding:4px 6px;color:var(--dim);border-radius:8px;align-items:baseline}
.dk-ev b{color:var(--ink);font-weight:500;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dk-ev b::before{content:"";display:inline-block;width:7px;height:7px;border-radius:2px;margin-right:6px;vertical-align:1px;background:var(--quiet)}
.dk-ev.calls b::before{background:var(--blue)}.dk-ev.mobius b::before{background:#2f6f8f}.dk-ev.lucky b::before{background:var(--foil)}
.dk-ev.free{opacity:.7}.dk-ev.free b{font-weight:400}
.dk-ev.task b{padding-left:12px;font-size:13px}
.dk-ev.past{opacity:.38}
.dk-ev.now{background:rgba(98,189,234,.13)}.dk-ev.now b{color:var(--blue);font-weight:700}
.dk-ev.next span{color:var(--ink)}
.dk-allday{font-size:12px;color:var(--dim);margin:0 6px 4px}

/* team + systems */
.dk-pp{display:grid;grid-template-columns:minmax(0,1fr) 64px;gap:2px 10px;align-items:center;padding:5px 6px}
.dk-pp .nm{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dk-pp .nm small{font-weight:400;color:var(--dim);font-size:12px;margin-left:6px}
.dk-pp em{font-style:normal;text-align:right;font-size:12px;color:var(--dim);white-space:nowrap}
.dk-track{grid-column:1/-1;height:7px;border-radius:4px;background:#1d2c38;overflow:hidden;display:flex}
.dk-track i{height:100%}
.dk-key{display:flex;gap:10px;font-size:11px;color:var(--dim);margin:4px 6px 0}
.dk-key i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:4px}
.dk-sys{display:grid;gap:0}
.dk-sy{display:flex;gap:7px;align-items:center;font-size:13px;padding:3px 6px;white-space:nowrap}
.dk-sy small{margin-left:auto;color:var(--dim);font-size:12px;overflow:hidden;text-overflow:ellipsis}
.dk-sy i{width:9px;height:9px;border-radius:50%;flex:none}
.dk-foot{margin:10px 6px 0;font-size:12px;color:var(--dim)}

/* sheets opened from the desk */
.dk-sh .dk-kv{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 14px}
.dk-sh .dk-kv div{background:var(--l7-well,rgba(127,127,127,.08));border-radius:10px;padding:8px 10px}
.dk-sh .dk-kv span{display:block;font-size:12px;opacity:.7}
.dk-sh .dk-kv b{font-size:18px}
.dk-sh table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;margin:0 0 14px;font-size:14px}
.dk-sh th,.dk-sh td{padding:6px 4px;text-align:right;border-bottom:1px solid rgba(127,127,127,.2)}
.dk-sh th:first-child,.dk-sh td:first-child{text-align:left}
.dk-sh ul{margin:0 0 14px;padding-left:18px}
.dk-sh li{margin:4px 0}
.dk-sh .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
.dk-sh p{margin:0 0 10px}

@media (max-width:1000px){.dk-grid{grid-template-columns:minmax(0,1fr)}}
@media (max-width:640px){.dk-two{grid-template-columns:minmax(0,1fr)}.dk-ch,.dk-cr{grid-template-columns:minmax(0,1fr) 56px 0 minmax(0,90px) 52px}.dk-ch span:nth-child(3),.dk-wk{display:none}.dk{padding:0 8px 10px}}
@media (prefers-reduced-motion:reduce){.dk-tap,.dk-m b{transition:none}}

html[data-desk="full"] .rail,html[data-desk="full"] .top,html[data-desk="full"] .tabbar,html[data-desk="full"] .phead,html[data-desk="full"] .v7-attr-slot,html[data-desk="full"] .viewing{display:none!important}
html[data-desk="full"],html[data-desk="full"] body{background:#0C161D}
html[data-desk="full"] .shell{display:block!important}
html[data-desk="full"] .main,html[data-desk="full"] .page,html[data-desk="full"] .pbody{display:block!important;width:auto!important}
html[data-desk="full"] .page,html[data-desk="full"] .pbody,html[data-desk="full"] .main{padding:0!important;margin:0!important;max-width:none!important}
html[data-desk="full"] .dk{border-radius:0;min-height:100dvh;padding:env(safe-area-inset-top) max(14px,env(safe-area-inset-right)) 14px max(14px,env(safe-area-inset-left))}
`;

export const css = () => {
  addStyles('desk', CSS);
  if (!document.getElementById('desk-font')) {
    const l = document.createElement('link');
    l.id = 'desk-font'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&display=swap';
    document.head.append(l);
  }
};
