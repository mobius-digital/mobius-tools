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
 * @param {RunInput} input
 * @returns {CartLinesDiscountsGenerateRunResult}
 */
export function cartLinesDiscountsGenerateRun(input) {
  if (!input.discount.discountClasses.includes(DiscountClass.Product)) {
    return {operations: []};
  }

  const config = {...DEFAULT_CONFIG, ...(input.discount.metafield?.jsonValue ?? {})};

  const clubLines = [];
  const giftLines = [];
  let clubs = 0;
  for (const line of input.cart.lines) {
    if (line.merchandise.__typename !== 'ProductVariant') continue;
    const {isClub, isGift} = line.merchandise.product;
    if (isClub) {
      clubLines.push(line);
      clubs += line.quantity;
    } else if (isGift) {
      giftLines.push(line);
    }
  }
  if (clubs === 0) return {operations: []};

  const candidates = [];

  const tier = [...config.tiers]
    .sort((a, b) => b.minClubs - a.minClubs)
    .find((t) => clubs >= t.minClubs);
  if (tier) {
    candidates.push({
      message: `$${tier.amountOff} off ${tier.minClubs}${tier.minClubs >= 3 ? '+' : ''} clubs`,
      targets: clubLines.map((line) => ({cartLine: {id: line.id}})),
      value: {fixedAmount: {amount: tier.amountOff, appliesToEachItem: false}},
    });
  }

  if (config.freeGifts && giftLines.length && clubs >= config.giftMinClubs) {
    candidates.push({
      message: 'Free with your club',
      targets: giftLines.map((line) => ({cartLine: {id: line.id}})),
      value: {percentage: {value: 100}},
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
