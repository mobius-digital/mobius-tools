/* The metric catalog: what each number is called, how it is drawn and what it means.
   better: 'up' (a rise is good), 'down' (a fall is good) or null (neither: spend). who: 'all' | 'team'.
   metrics.js reads label, format and definition from here; kit/metric.js reads it for the hover definition. */

const D = (key, label, format, better, definition, formula, who = 'all') => ({ key, label, format, better, definition, formula, who });

export const CATALOG = Object.fromEntries([
  D('store_sales', 'Store sales', 'money', 'up', 'Revenue after discounts and returns, shipping in, tax out.', 'Sales minus tax, every Shopify channel'),
  D('orders', 'Orders', 'count', 'up', 'Paying orders. Test, cancelled and $0 orders are left out.', 'Count of paid orders'),
  D('new_customers', 'New customers', 'count', 'up', 'Orders from a first time buyer.', 'Count of first orders'),
  D('aov', 'AOV', 'money_precise', 'up', 'Average order value.', 'Store sales / Orders'),
  D('ad_spend', 'Ad spend', 'money', null, 'Spend on every connected ad platform, read from each platform, plus extra ad costs.', 'Meta + Google + TikTok + other ad spend + extra ad costs'),
  D('meta_spend', 'Meta spend', 'money', null, 'Spend as Meta reports it.', 'Meta spend'),
  D('google_spend', 'Google spend', 'money', null, 'Spend as Google Ads reports it.', 'Google spend'),
  D('tiktok_spend', 'TikTok spend', 'money', null, 'Spend as TikTok reports it.', 'TikTok spend'),
  D('store_mer', 'Store MER', 'ratio', 'up', 'Store sales for each dollar of ad spend.', 'Store sales / Ad spend'),
  D('new_customer_mer', 'New customer MER', 'ratio', 'up', 'First order sales for each dollar of ad spend. Email first orders included.', 'New customer sales / Ad spend'),
  D('cac', 'CAC', 'money_precise', 'down', 'Ad spend for each new customer.', 'Ad spend / New customers'),
  D('meta_sales', 'Meta credited sales', 'money', 'up', 'Sales credited to Meta by the attribution model in use.', 'Credited revenue', 'team'),
  D('google_sales', 'Google credited sales', 'money', 'up', 'Sales credited to Google by the attribution model in use.', 'Credited revenue', 'team'),
  D('meta_roas', 'Meta ROAS', 'ratio', 'up', 'Credited sales for each dollar of Meta spend.', 'Meta credited sales / Meta spend'),
  D('google_roas', 'Google ROAS', 'ratio', 'up', 'Credited sales for each dollar of Google spend.', 'Google credited sales / Google spend'),
  D('meta_cpa', 'Meta CPA', 'money_precise', 'down', 'Meta spend for each credited purchase.', 'Meta spend / Credited purchases'),
  D('google_cpa', 'Google CPA', 'money_precise', 'down', 'Google spend for each credited purchase.', 'Google spend / Credited purchases'),
].map(d => [d.key, d]));

/** The catalog key for a platform metric: keyFor('roas', 'meta') is 'meta_roas'. */
export const keyFor = (kind, platform) => (kind === 'spend' ? platform + '_spend' : kind === 'credited' ? platform + '_sales' : platform + '_' + kind);
