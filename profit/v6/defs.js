/* The metric catalog: what each number is called, how it is drawn and what it means.
   better: 'up' (a rise is good), 'down' (a fall is good) or null (neither: spend). who: 'all' | 'team'.
   metrics.js reads label, format and definition from here; kit/metric.js reads it for the hover definition. */

const D = (key, label, format, better, definition, formula, who = 'all') => ({ key, label, format, better, definition, formula, who });

export const CATALOG = Object.fromEntries([
  D('store_sales', 'Store sales', 'money', 'up', 'Revenue after discounts and returns, shipping in, tax out.', 'Sales minus tax, every Shopify channel'),
  D('orders', 'Orders', 'count', 'up', 'Paying orders. Test, cancelled and $0 orders are left out.', 'Count of paid orders'),
  D('new_customers', 'New customers', 'count', 'up', 'Orders from a first time buyer.', 'Count of first orders'),
  D('aov', 'AOV', 'money_precise', 'up', 'Average order value.', 'Store sales / Orders'),
  D('ad_spend', 'Ad spend', 'money', null, 'All connected ad platforms plus custom ad spend: each platform read from the platform, plus the ad costs the brand enters in its costs (marked as ad spend).', 'All connected ad platforms + custom ad spend'),
  D('meta_spend', 'Meta spend', 'money', null, 'Spend as Meta reports it.', 'Meta spend'),
  D('google_spend', 'Google spend', 'money', null, 'Spend as Google Ads reports it.', 'Google spend'),
  D('tiktok_spend', 'TikTok spend', 'money', null, 'Spend as TikTok reports it.', 'TikTok spend'),
  D('store_mer', 'Store MER', 'ratio', 'up', 'Store sales for each dollar of ad spend.', 'Store sales / Ad spend'),
  D('new_customer_mer', 'New customer MER', 'ratio', 'up', 'First order sales for each dollar of ad spend. Every first order counts, email and SMS included.', 'New customer sales / Ad spend'),
  D('cac', 'Cost per new customer', 'money_precise', 'down', 'Ad spend for each new customer.', 'Ad spend / New customers'),
  D('meta_sales', 'Meta sales', 'money', 'up', 'Sales credited to Meta by the attribution model in use.', 'Sales', 'team'),
  D('google_sales', 'Google sales', 'money', 'up', 'Sales credited to Google by the attribution model in use.', 'Sales', 'team'),
  D('meta_roas', 'Meta ROAS', 'ratio', 'up', 'Sales for each dollar of Meta spend.', 'Meta sales / Meta spend'),
  D('google_roas', 'Google ROAS', 'ratio', 'up', 'Sales for each dollar of Google spend.', 'Google sales / Google spend'),
  D('meta_cpa', 'Meta CPA', 'money_precise', 'down', 'Meta spend for each credited purchase.', 'Meta spend / Credited purchases'),
  D('google_cpa', 'Google CPA', 'money_precise', 'down', 'Google spend for each credited purchase.', 'Google spend / Credited purchases'),
].map(d => [d.key, d]));

/* The profit numbers (Plan > Profit and the v7 Home Net profit tile). They come from the store read with its costs
   (metrics.js profitStatementFrom, netProfitFrom), not from metric(), so they sit beside CATALOG and not in it: every
   list that walks CATALOG (the Data page, the metric sheet's picker) asks metric() for each key. defOf() reads both. */
export const PROFIT_CATALOG = Object.freeze(Object.fromEntries([
  D('net_profit', 'Net profit', 'money', 'up', 'What is left of store sales after product cost, delivery, handling, payment fees, ad spend and fixed costs.',
    'Store sales - Product cost - Delivery - Handling - Payment fees - Ad spend - Fixed costs'),
  D('profit_after_ads', 'Profit after ads', 'money', 'up', 'What is left of store sales after product cost, delivery, handling, payment fees and ad spend. Fixed costs are not taken off.',
    'Store sales - Product cost - Delivery - Handling - Payment fees - Ad spend'),
  /* POAS is a second line under Profit after ads, never its own tile; Fully loaded MER is read by the month only */
  D('poas', 'POAS', 'ratio', 'up', 'Gross profit for each dollar of ad spend. Above 1.00 the ads paid for themselves.', 'Gross profit / Ad spend'),
  D('fully_loaded_mer', 'Fully loaded MER', 'ratio', 'up', 'Store sales for each dollar of ad spend plus the other marketing costs (agency, creative, tools, creator retainers). Read by the month.', 'Store sales / (Ad spend + Marketing costs)'),
].map(d => [d.key, d])));
/** The definition for any key: the metric catalog first, then the profit numbers. */
export const defOf = key => CATALOG[key] || PROFIT_CATALOG[key] || null;

/** The catalog key for a platform metric: keyFor('roas', 'meta') is 'meta_roas'. */
export const keyFor = (kind, platform) => (kind === 'spend' ? platform + '_spend' : kind === 'credited' ? platform + '_sales' : platform + '_' + kind);

/* ---------- the title names (section rule 1) ----------
   One name per metric everywhere: card titles, tiles, columns, legends, panel heads. Titles are plain names, never
   questions. Subtitles give only dates, which items, sort and attribution model; the source goes in a chip.
   'Channel' is a marketing channel; Shopify's split is 'Sales channel'. Inside ad tables 'Spend' is fine as a
   column header. Store sales is the online store only (Shopify source_name 'web') once a read sends that split;
   until then the page keeps metrics.js scopeOf(m).label beside it (the one honest scope label). */
export const TITLES = Object.freeze({
  store_sales: 'Store sales',
  ad_spend: 'Ad spend',
  store_mer: 'Store MER',
  new_customer_mer: 'New customer MER',
  new_customers: 'New customers',
  cac: 'Cost per new customer',
  orders: 'Orders',                  // always a count
  sales: 'Sales',                    // always dollars
  roas: 'ROAS',
  cpa: 'CPA',                        // ad-attributed cost per order
  aov: 'AOV',
  ltv: 'LTV',
  repeat_rate: 'Repeat rate',
  profit_after_ads: 'Profit after ads',
  channel: 'Channel',
  sales_channel: 'Sales channel',
  spend: 'Spend',                    // ad table column header only
});
/** Old names and the rule 1 name that replaces each. */
export const RENAMED = Object.freeze({
  'Cost per order': 'CPA',
  'Cost per sale': 'CPA',
  'Cost per purchase': 'CPA',
  'Left after ads': 'Profit after ads',
  'Contribution after ads': 'Profit after ads',
  'CAC': 'Cost per new customer',
});
/** The one name for a key: title('cpa') 'CPA'. Unknown keys fall back to the catalog label, then the key. */
export const title = key => TITLES[key] || (CATALOG[key] && CATALOG[key].label) || String(key || '');
/** A text with every old name swapped for its rule 1 name: plainTitle('Cost per sale by day') 'CPA by day'.
    Whole words only, longest first. */
export function plainTitle(text) {
  let s = String(text == null ? '' : text);
  for (const old of Object.keys(RENAMED).sort((a, b) => b.length - a.length)) {
    s = s.replace(new RegExp('(^|[^A-Za-z])' + old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z])', 'g'), (m, pre) => pre + RENAMED[old]);
  }
  return s;
}
/** A platform metric's title: platformTitle('roas', 'Meta') 'Meta ROAS'. */
export const platformTitle = (kind, platformName) => `${platformName} ${title(kind)}`;
