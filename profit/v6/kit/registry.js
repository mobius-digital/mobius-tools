/* Which charts a live page may draw (section rule 7). The 86 chart decisions, one row each: its id, area, the new
   title (null when cut), the old title, the verdict and where its data stands:
     live          real data now: draw it
     needs_source  sample or unwired data: hidden on live pages until wired
     no_source     no source planned: hidden
   A cut chart is never drawn on a live page. Sample data never appears on a live page outside ?sample=1 (dev mode)
   and the owner-only #/gallery and #/design. Page agents ask before drawing:
     chartById(id)                    -> the row or null
     chartStatus(id)                  -> 'live' | 'needs_source' | 'no_source' | 'cut' | 'unknown'
     sampleAllowed({ route, sample }) -> true in sample mode and on #/gallery and #/design
     showChart(id, { route, sample, data }) -> draw it? data 'sample' marks a chart built from sample numbers
     gateChart(id, build, opts)       -> build() when shown, else null (nothing is drawn, no placeholder)
     HIDDEN_CHARTS                    -> the ids a live page never draws
   An id a page uses that is not in the list ('unknown') draws, so a new real chart is not lost; add it here. */

import { isSample } from '../data.js';

export const CHART_REGISTRY = Object.freeze([
  { id: "home-store-sales", area: "Home", title: "Store sales", was: "Store sales by hour (hero)", verdict: "change", source: "live" },
  { id: "home-summary", area: "Home", title: "Summary", was: "Tiles", verdict: "change", source: "live" },
  { id: "home-tiles-on-one-day", area: "Home", title: null, was: "Tiles on one day", verdict: "cut", source: "live" },
  { id: "home-store-mer-against-goal", area: "Home", title: null, was: "Store MER against goal", verdict: "cut", source: "live" },
  { id: "home-ad-spend", area: "Home", title: "Ad spend", was: "Ad spend by source", verdict: "change", source: "live" },
  { id: "home-sales-by-channel", area: "Home", title: "Sales by channel", was: "Sources that add up", verdict: "change", source: "live" },
  { id: "home-month-pace", area: "Home", title: "Month pace", was: "Month pace", verdict: "keep", source: "live" },
  { id: "home-store-sales-by-day", area: "Home", title: null, was: "Store sales by day", verdict: "cut", source: "live" },
  { id: "home-store-sales-by-week", area: "Home", title: null, was: "Store sales by week", verdict: "cut", source: "live" },
  { id: "home-store-mer", area: "Home", title: "Store MER", was: "Store MER by week", verdict: "change", source: "live" },
  { id: "home-changes", area: "Home", title: "Changes", was: "Changes", verdict: "change", source: "live" },
  { id: "home-coming-up", area: "Home", title: "Coming up", was: "Coming up", verdict: "keep", source: "live" },
  { id: "sale-day-today-by-hour", area: "Sale day", title: "Today by hour", was: "The sale day by hour", verdict: "change", source: "live" },
  { id: "sale-day-all-brands", area: "Sale day", title: "All brands", was: "By hour, every brand", verdict: "change", source: "live" },
  { id: "reports-store-sales", area: "Reports", title: "Store sales", was: "Store sales, this week and last", verdict: "change", source: "live" },
  { id: "reports-day-by-day", area: "Reports", title: "Day by day", was: "Day by day with MER", verdict: "change", source: "live" },
  { id: "reports-sales-by-channel", area: "Reports", title: "Sales by channel", was: "By platform", verdict: "change", source: "live" },
  { id: "reports-month-pace", area: "Reports", title: "Month pace", was: "Month pace", verdict: "change", source: "live" },
  { id: "light-and-dark-store-sales", area: "Light and dark", title: "Store sales", was: "Store sales by hour (theme check)", verdict: "change", source: "live" },
  { id: "light-and-dark-campaigns", area: "Light and dark", title: "Campaigns", was: "Campaigns", verdict: "keep", source: "live" },
  { id: "ads-meta", area: "Ads", title: "Meta", was: "Meta headline numbers", verdict: "change", source: "live" },
  { id: "ads-spend-and-sales-by-day", area: "Ads", title: "Spend and sales by day", was: "Spend and credited sales by day", verdict: "change", source: "live" },
  { id: "ads-campaigns", area: "Ads", title: "Campaigns", was: "Campaigns", verdict: "keep", source: "live" },
  { id: "ads-meta-vs-pixel", area: "Ads", title: "Meta vs pixel", was: "Truth check", verdict: "change", source: "live" },
  { id: "ads-budget-pace", area: "Ads", title: "Budget pace", was: "Budget pace", verdict: "change", source: "needs_source" },
  { id: "ads-google-by-campaign-type", area: "Ads", title: "Google by campaign type", was: "Google by type", verdict: "change", source: "live" },
  { id: "ads-search-term-spend", area: "Ads", title: "Search term spend", was: "Search terms spend", verdict: "change", source: "live" },
  { id: "ads-tiktok", area: "Ads", title: "TikTok", was: "TikTok against goal", verdict: "change", source: "live" },
  { id: "ads-amazon-ledger", area: "Ads", title: null, was: "Amazon ledger", verdict: "cut", source: "no_source" },
  { id: "ad-detail-ad-timeline", area: "Ad detail", title: "Ad timeline", was: "The ad's life", verdict: "change", source: "live" },
  { id: "ad-detail-sales-by-attribution-model", area: "Ad detail", title: "Sales by attribution model", was: "Sales by attribution window", verdict: "change", source: "live" },
  { id: "ad-detail-share-of-ad-set-spend", area: "Ad detail", title: "Share of ad set spend", was: "Its ad set", verdict: "change", source: "live" },
  { id: "ad-detail-video-retention", area: "Ad detail", title: "Video retention", was: "Video retention", verdict: "keep", source: "live" },
  { id: "ad-detail-spend-by-placement", area: "Ad detail", title: "Spend by placement", was: "Spend by placement", verdict: "change", source: "live" },
  { id: "ad-detail-first-click-last-click-and-meta", area: "Ad detail", title: null, was: "First click, last click and Meta", verdict: "cut", source: "live" },
  { id: "creative-what-works-top-ads-by-spend", area: "Creative > What works", title: "Top ads by spend", was: "The ad wall", verdict: "change", source: "live" },
  { id: "creative-what-works-ad-funnel-by-ad", area: "Creative > What works", title: "Ad funnel by ad", was: "Hook, hold, click, buy", verdict: "change", source: "live" },
  { id: "creative-what-works-new-ads-launched-by-week", area: "Creative > What works", title: "New ads launched by week", was: "New ads and launch pace", verdict: "change", source: "needs_source" },
  { id: "ad-detail-ctr-and-frequency-by-day", area: "Ad detail", title: "CTR and frequency by day", was: "Fatigue", verdict: "change", source: "live" },
  { id: "creative-what-works-cpa-before-and-after-changes", area: "Creative > What works", title: "CPA before and after changes", was: "Before and after a change", verdict: "change", source: "live" },
  { id: "creative-creators-creators", area: "Creative > Creators", title: "Creators", was: "Creator ladder", verdict: "change", source: "live" },
  { id: "store-sales-store-sales-and-store-mer", area: "Store > Sales", title: "Store sales and Store MER", was: "Sales, spend and MER by day", verdict: "change", source: "live" },
  { id: "store-sales-sales-breakdown", area: "Store > Sales", title: "Sales breakdown", was: "Money walk", verdict: "change", source: "live" },
  { id: "store-sales-new-and-returning", area: "Store > Sales", title: null, was: "New and returning", verdict: "cut", source: "live" },
  { id: "store-website-conversion-funnel", area: "Store > Website", title: "Conversion funnel", was: "Website funnel", verdict: "change", source: "live" },
  { id: "store-products-first-orders-by-product", area: "Store > Products", title: null, was: "First orders by product", verdict: "cut", source: "live" },
  { id: "store-sales-orders-by-day-and-hour", area: "Store > Sales", title: "Orders by day and hour", was: "When people buy", verdict: "change", source: "needs_source" },
  { id: "store-sales-order-value-distribution", area: "Store > Sales", title: "Order value distribution", was: "Order value", verdict: "change", source: "needs_source" },
  { id: "store-email-and-sms-email-and-sms-share-of-sales", area: "Store > Email and SMS", title: "Email and SMS share of sales", was: "Email share of store sales", verdict: "change", source: "live" },
  { id: "store-email-and-sms-email-and-sms-sales-by-day", area: "Store > Email and SMS", title: "Email and SMS sales by day", was: "Email sales by day", verdict: "change", source: "needs_source" },
  { id: "store-email-and-sms-list-growth", area: "Store > Email and SMS", title: "List growth", was: "List growth", verdict: "change", source: "needs_source" },
  { id: "store-products-restocks", area: "Store > Products", title: null, was: "Restocks", verdict: "cut", source: "needs_source" },
  { id: "store-website-website-steps-sessions-as-100", area: "Store > Website", title: null, was: "Website steps, sessions as 100", verdict: "cut", source: "live" },
  { id: "store-website-conversion-last-week-to-this-week", area: "Store > Website", title: null, was: "Conversion, last week to this week", verdict: "cut", source: "live" },
  { id: "store-website-what-the-pixel-saw", area: "Store > Website", title: null, was: "What the pixel saw", verdict: "cut", source: "live" },
  { id: "customers-value-customer-ltv", area: "Customers > Value", title: "Customer LTV", was: "Spent per customer", verdict: "change", source: "live" },
  { id: "customers-value-repeat-rate-by-cohort", area: "Customers > Value", title: "Repeat rate by cohort", was: "Cohort retention", verdict: "change", source: "live" },
  { id: "customers-value-cost-per-new-customer-vs-90-day-ltv", area: "Customers > Value", title: "Cost per new customer vs 90-day LTV", was: "Cost to worth by month 3", verdict: "change", source: "live" },
  { id: "customers-value-first-product", area: "Customers > Value", title: "First product", was: "First products and what came next", verdict: "change", source: "live" },
  { id: "customers-value-first-and-repeat-orders-by-channel", area: "Customers > Value", title: "First and repeat orders by channel", was: "First order source vs repeat order source", verdict: "change", source: "needs_source" },
  { id: "customers-value-giveaway-payback", area: "Customers > Value", title: null, was: "Giveaway payback", verdict: "cut", source: "no_source" },
  { id: "customers-repeat-new-vs-returning-customers", area: "Customers > Repeat", title: "New vs returning customers", was: "Returning in this range", verdict: "change", source: "live" },
  { id: "customers-repeat-repeat-rate-by-days-since-first-order", area: "Customers > Repeat", title: "Repeat rate by days since first order", was: "Came back by day", verdict: "change", source: "live" },
  { id: "customers-repeat-days-to-second-order", area: "Customers > Repeat", title: "Days to second order", was: "Days to the next order", verdict: "change", source: "live" },
  { id: "customers-repeat-came-back-within-90-days-by-first-order-month", area: "Customers > Repeat", title: null, was: "Came back within 90 days, by first order month", verdict: "cut", source: "live" },
  { id: "customers-repeat-first-vs-repeat-order-value", area: "Customers > Repeat", title: "First vs repeat order value", was: "Second order value", verdict: "change", source: "needs_source" },
  { id: "customers-repeat-second-orders-by-week", area: "Customers > Repeat", title: null, was: "Second orders by week", verdict: "cut", source: "needs_source" },
  { id: "customers-repeat-buy-next", area: "Customers > Repeat", title: null, was: "Buy next", verdict: "cut", source: "live" },
  { id: "customers-channel-overlap-double-counted-orders", area: "Customers > Channel overlap", title: "Double counted orders", was: "The real count", verdict: "change", source: "live" },
  { id: "customers-channel-overlap-channel-overlap", area: "Customers > Channel overlap", title: "Channel overlap", was: "Solo and shared, per channel", verdict: "change", source: "live" },
  { id: "customers-channel-overlap-first-click-vs-last-click-by-channel", area: "Customers > Channel overlap", title: "First click vs last click by channel", was: "Who opens and who closes", verdict: "change", source: "needs_source" },
  { id: "customers-channel-overlap-channel-pairs", area: "Customers > Channel overlap", title: null, was: "Channel pairs", verdict: "cut", source: "live" },
  { id: "customers-channel-overlap-top-customer-paths", area: "Customers > Channel overlap", title: "Top customer paths", was: "Most common paths", verdict: "change", source: "live" },
  { id: "plan-store-sales-vs-plan", area: "Plan", title: "Store sales vs plan", was: "Running sales against the plan", verdict: "change", source: "live" },
  { id: "plan-store-sales", area: "Plan", title: "Store sales", was: "The month on a calendar", verdict: "change", source: "live" },
  { id: "plan-profit-breakdown", area: "Plan", title: "Profit breakdown", was: "Where each dollar of sales went", verdict: "change", source: "live" },
  { id: "plan-profit-after-ads-by-day", area: "Plan", title: "Profit after ads by day", was: "Does each day cover its ads?", verdict: "change", source: "live" },
  { id: "plan-budget-pace", area: "Plan", title: "Budget pace", was: "Budget split", verdict: "change", source: "needs_source" },
  { id: "plan-profit-by-day-under-the-spend-steps", area: "Plan", title: null, was: "Profit by day under the spend steps", verdict: "cut", source: "live" },
  { id: "plan-first-order-profit", area: "Plan", title: "First order profit", was: "One first order, dollar by dollar", verdict: "change", source: "live" },
  { id: "agency-all-brands", area: "Agency", title: "All brands", was: "All brands now", verdict: "change", source: "live" },
  { id: "agency-sales-by-hour", area: "Agency", title: "Sales by hour", was: "By hour, every brand", verdict: "change", source: "live" },
  { id: "agency-profit-after-ads-by-brand", area: "Agency", title: "Profit after ads by brand", was: "Profit by brand", verdict: "change", source: "live" },
  { id: "agency-margin-by-client", area: "Agency", title: "Margin by client", was: "Margin per client", verdict: "change", source: "live" },
  { id: "agency-ai-spend-by-client", area: "Agency", title: "AI spend by client", was: "AI cost by client", verdict: "change", source: "live" },
  { id: "agency-open-tasks-by-person", area: "Agency", title: "Open tasks by person", was: "Team load", verdict: "change", source: "live" },].map(Object.freeze));

const BY_ID = new Map(CHART_REGISTRY.map(r => [r.id, r]));
export const chartById = id => BY_ID.get(id) || null;
export function chartStatus(id) {
  const r = chartById(id);
  if (!r) return 'unknown';
  return r.verdict === 'cut' ? 'cut' : r.source;
}
export const HIDDEN_CHARTS = Object.freeze(CHART_REGISTRY.filter(r => r.verdict === 'cut' || r.source !== 'live').map(r => r.id));
const OWNER_ROUTES = /^#\/(gallery|design)(\/|\?|$)/;
const hashNow = () => (typeof location !== 'undefined' ? String(location.hash || '') : '');
/** Sample numbers may show: sample mode (?sample=1, a dev mode) or the owner-only #/gallery and #/design. */
export function sampleAllowed({ route, sample } = {}) {
  const r = route != null ? route : hashNow();
  const s = sample != null ? sample : isSample();
  return !!s || OWNER_ROUTES.test(r);
}
/** Draw this chart? On a live page only 'live' (or unknown) charts built on real data. */
export function showChart(id, { route, sample, data } = {}) {
  if (sampleAllowed({ route, sample })) return true;
  if (data === 'sample') return false;
  const st = chartStatus(id);
  return st === 'live' || st === 'unknown';
}
/** gateChart('store-sales-order-value-distribution', () => histogram(...)) -> the node, or null on a live page. */
export function gateChart(id, build, opts = {}) {
  return showChart(id, opts) ? build() : null;
}
