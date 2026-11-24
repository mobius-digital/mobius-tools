import {DiscountClass, ProductDiscountSelectionStrategy} from '../generated/api';

/**
 * Lucky Golf club ladder: $50 off 2 clubs, $100 off 3 or more.
 *
 * One function backs every phase of BFCM 2026. Each phase is its own discount
 * in Shopify admin that points at this function:
 *   - LUCKYMAIL (code, Oct 31 to Nov 30): direct mail early access
 *   - list early access code (Nov 24 to 25)
 *   - automatic "Black Friday" discount for everyone (Nov 26 to Nov 30)
 * Dates, code and title live on the discount; the ladder lives in its
 * metafield $app.function-configuration so it can change without a deploy.
 *
 * Clubs = products tagged "club" (Carver 02, Eclipse Blade/Mallet, Stryker).
 * Products tagged "bf-gift" (towel, divot tool) go to $0 when the cart holds
 * giftMinClubs clubs; a gift line never counts toward a tier.
 */

const DEFAULT_CONFIG = {
  tiers: [
    {minClubs: 2, amountOff: 50},
    {minClubs: 3, amountOff: 100},
  ],
  freeGifts: true,
  // LUCKYMAIL keeps 1 (gift with any club); list, BF and CM discounts set 2 (Cole 2026-10-26: stock is 600/400, no reorder)
  giftMinClubs: 1,
};

/**
 * @typedef {import("../generated/api").CartInput} RunInput
 * @typedef {import("../generated/api").CartLinesDiscountsGenerateRunResult} CartLinesDiscountsGenerateRunResult
 */

/**
 * Nov 22 2026 (VIP early access, Tue Nov 24 only). Optional config keys:
 *   requireAttribute: "lg_vip"  -> only carts whose cart attribute lg_vip = "1"
 *                                  (set by the password page on /pages/black-friday)
 *   priceTo: [{product, titleHas?, to}] -> those club lines drop to the BF price
 *                                  (putters/Stryker $169, black Carver $99) before
 *                                  the store-wide price change on Wednesday
 *   bogo: true      -> polos + hats: buy one, get one free (cheapest free)
 *   gearPercent: 25 -> accessories percent off
 *   ladder: false   -> skip the club ladder
 *   vipFirstDay: true -> before Wed Nov 25 12:00am shop time the discount needs lg_vip
 *                    (requireAttribute) and gives bogo + gearPercent; from then on it is
 *                    the plain ladder for everyone (BOGO + 25% are native discounts) and
 *                    priceTo stays on as a safety net (no-op once prices are changed).
 * Without these keys the function behaves exactly as before.
 *
 * @param {RunInput} input
 * @returns {CartLinesDiscountsGenerateRunResult}
 */
export function cartLinesDiscountsGenerateRun(input) {
  if (!input.discount.discountClasses.includes(DiscountClass.Product)) {
    return {operations: []};
  }

  const config = {...DEFAULT_CONFIG, ...(input.discount.metafield?.jsonValue ?? {})};
  if (config.vipFirstDay) {
    if (input.shop?.localTime?.vipOver) {
      config.requireAttribute = null;
      config.bogo = false;
      config.gearPercent = 0;
    } else {
      config.requireAttribute = config.requireAttribute || 'lg_vip';
    }
  }

  if (config.requireAttribute && input.cart.vip?.value !== '1') {
    return {operations: []};
  }

  const clubLines = [];
  const giftLines = [];
  const coverLines = [];
  let putters = 0;
  const bogoUnits = [];
  const gearLines = [];
  let clubs = 0;
  for (const line of input.cart.lines) {
    if (line.merchandise.__typename !== 'ProductVariant') continue;
    const {isClub, isGift, isBogo, isGear, isPutter} = line.merchandise.product;
    if (isPutter && line.gift?.value !== 'cover') putters += line.quantity;
    if (line.gift?.value === 'cover') {
      // Nov 24: the theme's auto-added putter cover; free here so it stays free whatever deal is on the putter.
      coverLines.push(line);
      continue;
    }
    if (isClub) {
      clubLines.push(line);
      clubs += line.quantity;
    } else if (isGift) {
      giftLines.push(line);
    } else if (config.bogo && isBogo) {
      const unit = Number(line.cost.amountPerQuantity.amount);
      for (let i = 0; i < line.quantity; i++) bogoUnits.push({id: line.id, unit});
    } else if (config.gearPercent && isGear) {
      gearLines.push(line);
    }
  }

  const candidates = [];
  const priceTo = Array.isArray(config.priceTo) ? config.priceTo : [];
  const tier = config.ladder === false
    ? null
    : [...config.tiers].sort((a, b) => b.minClubs - a.minClubs).find((t) => clubs >= t.minClubs);
  const tierMsg = tier ? `$${tier.amountOff} off ${tier.minClubs}${tier.minClubs >= 3 ? '+' : ''} clubs` : '';
  const r2 = (n) => Math.round(n * 100) / 100;

  if (clubLines.length && priceTo.length) {
    // Per line: drop to the BF price, then share the ladder amount pro rata on what is left.
    const rows = clubLines.map((line) => {
      const v = line.merchandise;
      const unit = Number(line.cost.amountPerQuantity.amount);
      const rule = priceTo.find((r) => r.product === v.product.id &&
        (!r.titleHas || (v.title || '').toLowerCase().includes(String(r.titleHas).toLowerCase())));
      const drop = rule ? Math.max(0, unit - Number(rule.to)) * line.quantity : 0;
      return {line, drop, left: unit * line.quantity - drop};
    });
    const pool = rows.reduce((a, r) => a + r.left, 0);
    let ladderLeft = tier ? Math.min(tier.amountOff, pool) : 0;
    rows.forEach((r, i) => {
      let share = 0;
      if (ladderLeft > 0 && pool > 0) {
        share = i === rows.length - 1 ? ladderLeft : Math.min(ladderLeft, r2(tier.amountOff * r.left / pool));
        share = Math.min(share, r.left);
        ladderLeft = r2(ladderLeft - share);
      }
      const amount = r2(r.drop + share);
      if (amount > 0) {
        candidates.push({
          message: share > 0 ? tierMsg : 'Black Friday price',
          targets: [{cartLine: {id: r.line.id}}],
          value: {fixedAmount: {amount, appliesToEachItem: false}},
        });
      }
    });
  } else if (tier && clubLines.length) {
    candidates.push({
      message: tierMsg,
      targets: clubLines.map((line) => ({cartLine: {id: line.id}})),
      value: {fixedAmount: {amount: tier.amountOff, appliesToEachItem: false}},
    });
  }

  if (config.freeGifts && giftLines.length && clubs > 0 && clubs >= config.giftMinClubs) {
    candidates.push({
      message: 'Free with your club',
      targets: giftLines.map((line) => ({cartLine: {id: line.id}})),
      value: {percentage: {value: 100}},
    });
  }

  if (putters > 0 && coverLines.length) {
    let left = putters;
    for (const line of coverLines) {
      const q = Math.min(line.quantity, left);
      if (q <= 0) break;
      left -= q;
      candidates.push({
        message: 'Free head cover with every putter',
        targets: [{cartLine: {id: line.id, quantity: q}}],
        value: {percentage: {value: 100}},
      });
    }
  }

  if (bogoUnits.length >= 2) {
    // Buy one, get one free: half the units free, cheapest first.
    bogoUnits.sort((a, b) => a.unit - b.unit);
    const free = {};
    for (let i = 0; i < Math.floor(bogoUnits.length / 2); i++) {
      free[bogoUnits[i].id] = (free[bogoUnits[i].id] || 0) + 1;
    }
    for (const id of Object.keys(free)) {
      candidates.push({
        message: 'Buy one, get one free',
        targets: [{cartLine: {id, quantity: free[id]}}],
        value: {percentage: {value: 100}},
      });
    }
  }

  if (gearLines.length) {
    candidates.push({
      message: `${config.gearPercent}% off accessories`,
      targets: gearLines.map((line) => ({cartLine: {id: line.id}})),
      value: {percentage: {value: Number(config.gearPercent)}},
    });
  }

  if (!candidates.length) return {operations: []};

  return {
    operations: [
      {
        productDiscountsAdd: {
          candidates,
          selectionStrategy: ProductDiscountSelectionStrategy.All,
        },
      },
    ],
  };
}
