/* The alert metric list (moved here from alerts.js on 2026-12-10, unchanged). alerts.js re-exports it; usualrange.js
 * (the automations' "a number fell below its usual range") reads it from here. A leaf module: it imports nothing.
 * lower: true = a cost, better low. finished: true = a finished day only (Triple Whale credits land overnight). */
export const METRICS = {
  revenue: { label: 'revenue', kind: 'sum', fmt: 'money' },
  orders: { label: 'orders', kind: 'sum', fmt: 'count' },
  new_customers: { label: 'new customers', kind: 'sum', fmt: 'count' },
  spend: { label: 'ad spend', kind: 'sum', fmt: 'money' },
  mer: { label: 'MER', kind: 'ratio', fmt: 'x' },
  cpa: { label: 'CPA', kind: 'ratio', fmt: 'money', lower: true },
  roas: { label: 'Meta ROAS (Triple Whale)', kind: 'ratio', fmt: 'x', finished: true },
  meta_cpm: { label: 'Meta CPM', kind: 'ratio', fmt: 'money', lower: true },
  /* 2026-10-09, the War Room thresholds. */
  aov: { label: 'AOV', kind: 'ratio', fmt: 'money' },
  meta_spend: { label: 'Meta spend', kind: 'sum', fmt: 'money' },
  stock_cover: { label: 'stock cover (days) on the best sellers', kind: 'stock', fmt: 'days', fixedOnly: true },
};
