/* Creator report: layout only. Buttons, cards, tiles, chips and states are v7 parts; colors are the kit's tokens. */
import { addStyles } from '../../kit.js';

const CSS = `
.cd7{padding-bottom:40px}
.cd7-flow{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:var(--gap)}
.cd7-flow a{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;border:1px solid var(--line,rgba(127,127,127,.3));color:inherit;text-decoration:none;font-size:13px}
.cd7-flow a[aria-current="page"]{background:var(--ink);color:var(--paper,#fff);border-color:var(--ink)}
.cd7-hero{margin:0 0 var(--gap);font-size:var(--t4,24px);line-height:1.25;font-weight:600}
.cd7-tally{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin-bottom:var(--gap)}
.cd7-brands{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,520px),1fr));gap:var(--gap)}
.cd7-sec{padding:0 16px 14px}
.cd7-sec+.cd7-sec{border-top:1px solid var(--line,rgba(127,127,127,.2));padding-top:12px}
.cd7-sec h3{margin:0 0 8px;font-size:13px;text-transform:uppercase;letter-spacing:.04em;opacity:.75}
.cd7-q{margin:0 0 12px}
.cd7-q p{margin:2px 0 6px}
.cd7-sec textarea{width:100%;min-height:58px;box-sizing:border-box;font:inherit;font-size:14px;padding:8px;border-radius:8px;border:1px solid var(--line,rgba(127,127,127,.35));background:transparent;color:inherit;resize:vertical}
.cd7-meta{font-size:12px;opacity:.7}
.cd7-p{margin:0 0 12px}
.cd7-p .cd7-who{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px}
.cd7-race{list-style:none;margin:0 0 8px;padding:0}
.cd7-race li{padding:2px 0}
.cd7-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px}
.cd7-done{opacity:.55}
.cd7-needs{margin:0;padding-left:18px}
.cd7-needs li{margin:4px 0}
.cd7-lucky{grid-column:1/-1}
.cd7-tabs{display:flex;gap:6px;overflow-x:auto;padding:6px 6px 10px;margin:0 -6px var(--gap);scrollbar-width:none}
.cd7-tabs::-webkit-scrollbar{display:none}
.cd7-tab{flex:none;display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--line,rgba(127,127,127,.3));background:transparent;color:inherit;font:inherit;font-size:14px;cursor:pointer}
.cd7-tab[aria-selected="true"]{color:var(--on-ember);background:linear-gradient(180deg,var(--ember-hi),var(--ember) 60%,var(--ember-lo));border-color:transparent;box-shadow:0 2px 10px color-mix(in srgb,var(--ember) 35%,transparent)}
.cd7-tab:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
.cd7-n{min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:var(--surface,rgba(127,127,127,.15));color:var(--ink);font-size:12px;display:inline-grid;place-items:center}
.cd7-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.cd7-only{flex:none;font-size:11px;letter-spacing:.04em;text-transform:uppercase;padding:3px 8px;border-radius:999px;border:1px dashed var(--line,rgba(127,127,127,.45));opacity:.75}
.cd7-brand{display:flex;flex-direction:column;gap:var(--gap)}
.cd7-brand>.cd7-sec{background:var(--surface,transparent);border:1px solid var(--line,rgba(127,127,127,.2));border-radius:14px;padding:14px 16px}
.cd7-brand>.cd7-sec+.cd7-sec{border-top:1px solid var(--line,rgba(127,127,127,.2));padding-top:14px}
.cd7-chip{display:inline-block;font-size:11px;font-weight:600;padding:2px 7px;border-radius:6px;vertical-align:1px}
.cd7-discord{background:color-mix(in srgb,#5865F2 18%,transparent);color:color-mix(in srgb,#5865F2 70%,var(--ink))}
.cd7-trybe{background:color-mix(in srgb,var(--ember) 16%,transparent);color:color-mix(in srgb,var(--ember) 70%,var(--ink))}
.cd7-locus{display:inline-flex;align-items:center;font-size:12px;font-weight:600;color:color-mix(in srgb,var(--ember) 75%,var(--ink));margin-left:6px}
.cd7-warn{margin:4px 0 0;font-size:12px;color:var(--bad)}
.cd7-lbl{display:flex;align-items:center;font-size:12px;opacity:.85;margin:8px 0 4px}
.cd7-vids{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,420px),1fr));gap:12px}
.cd7-vid{display:grid;grid-template-columns:132px minmax(0,1fr);gap:12px;align-items:start}
.cd7-play{position:relative;aspect-ratio:9/16;border-radius:10px;overflow:hidden;background:#111}
.cd7-play img,.cd7-play video{width:100%;height:100%;object-fit:cover;display:block}
.cd7-noimg{width:100%;height:100%;display:grid;place-items:end center;padding-bottom:12px;box-sizing:border-box;color:#aaa;font-size:12px}
.cd7-pbtn{position:absolute;inset:0;margin:auto;width:48px;height:48px;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;font-size:18px;cursor:pointer}
.cd7-play.is-load .cd7-pbtn{opacity:.4}
.cd7-line{margin:6px 0;font-size:14px;line-height:1.4;opacity:.9}
.cd7-why{margin:4px 0}
.cd7-why summary{cursor:pointer;list-style:none}
.cd7-why summary::-webkit-details-marker{display:none}
.cd7-why p{margin:4px 0 0;font-size:13px}
.cd7-more{position:relative}
.cd7-more summary{list-style:none;cursor:pointer;height:36px;padding:0 10px;display:grid;place-items:center;border-radius:8px;opacity:.7}
.cd7-more summary::-webkit-details-marker{display:none}
.cd7-menu{position:absolute;right:0;bottom:calc(100% + 4px);z-index:5;padding:6px;border-radius:10px;background:var(--paper,#fff);border:1px solid var(--line,rgba(127,127,127,.3));box-shadow:0 8px 24px rgba(0,0,0,.18);white-space:nowrap}
.cd7-menu .l7-btn.no{color:var(--bad);border-color:color-mix(in srgb,var(--bad) 45%,transparent)}
.cd7-goal{margin-bottom:10px}
.cd7-bar{height:8px;border-radius:99px;background:var(--line,rgba(127,127,127,.2));overflow:hidden;margin:8px 0}
.cd7-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--ember-hi),var(--ember))}
.cd7-num{width:90px;height:36px;box-sizing:border-box;padding:0 10px;border-radius:8px;border:1px solid var(--line,rgba(127,127,127,.35));background:transparent;color:inherit;font:inherit}
.cd7-segs{display:inline-flex;gap:0;border:1px solid var(--line,rgba(127,127,127,.35));border-radius:10px;overflow:hidden;margin-bottom:8px;flex-wrap:wrap}
.cd7-seg{border:0;background:transparent;color:inherit;font:inherit;font-size:14px;padding:8px 14px;cursor:pointer}
.cd7-seg[aria-checked="true"]{background:var(--ink);color:var(--paper,#fff)}
.cd7-post{padding:10px 0}
.cd7-post+.cd7-post{border-top:1px solid var(--line,rgba(127,127,127,.2))}
@media (max-width:640px){.cd7-vid{grid-template-columns:96px minmax(0,1fr)}.cd7-head{flex-direction:column}}
@media (max-width:640px){.cd7-hero{font-size:20px}}
`;
export const css = () => addStyles('creatorday', CSS);
