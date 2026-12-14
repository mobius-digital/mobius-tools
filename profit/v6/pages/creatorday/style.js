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
.cd7-vids{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.cd7-race{list-style:none;margin:0 0 8px;padding:0}
.cd7-race li{padding:2px 0}
.cd7-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px}
.cd7-done{opacity:.55}
.cd7-needs{margin:0;padding-left:18px}
.cd7-needs li{margin:4px 0}
.cd7-lucky{grid-column:1/-1}
@media (max-width:640px){.cd7-hero{font-size:20px}.cd7-vids{grid-template-columns:1fr 1fr}}
`;
export const css = () => addStyles('creatorday', CSS);
