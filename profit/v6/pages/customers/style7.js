/* Customers pages on v7 (value7.js, overlap7.js): the few page-level layout rules the kit does not carry. The page
   grid is 12 columns and cards span by what their data holds (DESIGN.md 5i). Tokens from v7-system.css only. */
import { addStyles } from '../../kit.js';
import { h } from '../../kit/v7-dom.js';

const CSS = `
.l7.cu7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.cu7-ask { margin: 0 12px 4px; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; }
.cu7-ask b { font-size: 16px; font-weight: 600; color: var(--ink); }
.cu7-ask span { font-size: 15px; color: var(--ink-2); }
.cu7-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--gap); align-items: start; min-width: 0; }
.cu7-grid > * { min-width: 0; }
.cu7-w12 { grid-column: span 12; } .cu7-w7 { grid-column: span 7; } .cu7-w5 { grid-column: span 5; } .cu7-w6 { grid-column: span 6; }
.cu7-grid.stretch { align-items: stretch; }
.cu7-venn { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 32px; align-items: center; }
@media (max-width: 1000px) { .cu7-venn { grid-template-columns: minmax(0, 1fr); gap: 20px; } }
.cu7-tiles { display: grid; grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr)); gap: 12px; }
.cu7-say { margin: 0 0 16px; max-width: 64ch; font-size: 15px; line-height: 1.5; color: var(--ink-2); }
.cu7-cohk { margin: 0 0 4px; text-align: right; font-size: 12px; font-weight: 600; color: var(--muted); }
.cu7-note { margin: 12px 0 0; max-width: 72ch; font-size: 12px; line-height: 1.5; color: var(--muted); }
/* worth vs cost: the answer figure and its two parts beside the chart */
.cu7-worth, .cu7-ctl, .cu7-pick, .cu7-ideas, .cu7-acts { padding-left: 12px; padding-right: 12px; }
.cu7-worth { display: grid; grid-template-columns: minmax(220px, 4fr) minmax(0, 8fr); gap: 24px; align-items: start; }
.cu7-fig { display: flex; flex-direction: column; gap: 10px; }
.cu7-fig .cu7-big { font-size: clamp(52px, 3.2vw + 18px, 68px); font-weight: 800; letter-spacing: -.045em; line-height: .95; color: var(--ember); }
.cu7-fig { align-self: center; }
.cu7-fig .l7-state { align-self: flex-start; white-space: normal; }
.cu7-parts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 6px; }
.cu7-parts > div { display: flex; flex-direction: column; gap: 2px; }
.cu7-parts span { font-size: 12px; color: var(--muted); }
.cu7-parts b { font-family: var(--display); font-size: 22px; font-weight: 750; letter-spacing: -.02em; color: var(--ink); font-variant-numeric: tabular-nums; }
/* the one hero card: the answer gets a warm wash from the figure's corner and sits a plane higher than its neighbours */
.cu7-hero { isolation: isolate; overflow: hidden; box-shadow: var(--sh-card), 0 30px 70px -34px color-mix(in oklab, var(--ember) 45%, transparent); }
.cu7-hero::before { content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none; border-radius: inherit;
  background: radial-gradient(70% 90% at 0% 100%, color-mix(in oklab, var(--ember) 16%, transparent), transparent 70%), radial-gradient(40% 60% at 12% 60%, color-mix(in oklab, var(--ember) 9%, transparent), transparent 75%); }
.cu7-hero .cu7-note { margin-top: 10px; }
/* cohort grid: every month column the same width, so the triangle reads as a grid */
.cu7 .l7-coh { table-layout: fixed; }
.cu7 .l7-coh thead th:first-child { width: 128px; } .cu7 .l7-coh thead th:nth-child(2) { width: 96px; }
@media (max-width: 767px) { .cu7 .l7-coh { width: max(100%, 760px); } }
/* Chart / Table switch: a 44px hit area on touch, the 28px pill stays */
@media (pointer: coarse), (max-width: 767px) { .cu7 .l7-view-sw button { position: relative; } .cu7 .l7-view-sw button::after { content: ''; position: absolute; inset: -8px -2px; } }
/* the controls row above a chart: a switch and chips, wrapping */
.cu7-ctl { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: 0 0 12px; }
.cu7-ctl .cu7-lbl { font-size: 12px; color: var(--muted); }
.cu7-note.cu7-axis { text-align: center; margin: 4px auto 0; max-width: none; }
.cu7-pick { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: 0 0 14px; }
.cu7-pick { align-items: flex-end; }
.cu7-field { display: flex; flex-direction: column; gap: 6px; }
.cu7-pick label { font-size: 12px; font-weight: 600; color: var(--muted); }
/* what to offer next */
.cu7-ideas { list-style: none; margin: 0; padding: 0 12px; display: grid; gap: 10px; }
.cu7-ideas { gap: 0; }
.cu7-ideas li { padding: 12px 0; border-top: 1px solid var(--line); }
.cu7-ideas li:first-child { border-top: 0; padding-top: 4px; }
.cu7-ideas b { display: block; font-size: 14px; font-weight: 600; line-height: 1.4; color: var(--ink); }
.cu7-ideas small { display: block; margin-top: 4px; font-size: 12.5px; line-height: 1.45; color: var(--ink-2); }
.cu7-ideas em { display: inline-block; margin-bottom: 4px; font-style: normal; font-size: 11.5px; font-weight: 600; letter-spacing: .02em; color: var(--muted); }
.cu7-acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
/* how this is counted: a fold, not a card */
.cu7-fold { font-size: 13px; color: var(--ink-2); padding: 4px 24px; }
.cu7-fold summary { cursor: pointer; min-height: 48px; display: flex; align-items: center; gap: 10px; font-weight: 600; color: var(--ink); list-style: none; }
.cu7-fold summary::-webkit-details-marker { display: none; }
.cu7-fold summary::before { content: ''; width: 7px; height: 7px; border-right: 2px solid var(--muted); border-bottom: 2px solid var(--muted); transform: rotate(-45deg); transition: transform .18s cubic-bezier(.23,1,.32,1); }
.cu7-fold[open] summary::before { transform: rotate(45deg); }
.cu7-fold ul { padding-bottom: 12px; }
.cu7-fold summary:focus-visible { outline: 2px solid var(--ember, #F26411); outline-offset: 2px; border-radius: 6px; }
.cu7-fold ul { margin: 0 0 8px; padding-left: 18px; display: grid; gap: 6px; max-width: 80ch; line-height: 1.5; }
/* overlap: the channel chips in a path */
.cu7-chain { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; }
.cu7-chain i { font-style: normal; color: var(--muted); }
.cu7 .l7-th { white-space: nowrap; }
/* path names are the answer: let them wrap, never cut */
.cu7 .l7-rank-l b { white-space: normal; overflow: visible; text-overflow: clip; }
.cu7 .l7-tile .l7-lbl > span:first-child { white-space: normal; overflow: visible; text-overflow: clip; }
/* each channel on its own: three numbers stay on one line when the table stacks (the kit's stacked row holds two) */
@container (max-width: 600px) { .cu7-chan .l7-tbl tr { grid-template-columns: minmax(0, 1fr) repeat(3, auto); } }
@media (max-width: 767px) { .cu7-chan .l7-tbl tr { grid-template-columns: minmax(0, 1fr) repeat(3, auto); } }
@media (max-width: 1000px) {
  .cu7-grid > [class*='cu7-w'] { grid-column: span 12; }
  .cu7-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cu7-worth { grid-template-columns: minmax(0, 1fr); gap: 16px; }
}
@media (max-width: 767px) {
  .cu7-tiles { gap: 8px; }
  .cu7-tiles > :last-child:nth-child(odd) { grid-column: 1 / -1; }
  .cu7-ask { margin: 0 4px 4px; }
  .cu7-fig .cu7-big { font-size: 36px; }
  .cu7-fold { margin: 4px 4px 0; }
}
`;
export const addCu7Css = () => addStyles('customers-pages-v7', CSS);

/** The page's one question and this tab's part of it (DESIGN.md 5i: every page names its question). */
const PART = {
  value: 'Do new customers pay back what it costs to win them, and when do they buy again?',
  overlap: 'Which ad channels share the same buyers, and how much do they double count?',
};
export const cuAsk = tab => h('div', { class: 'cu7-ask' }, h('b', null, PART[tab] || ''));
