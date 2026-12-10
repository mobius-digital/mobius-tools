/* Email / SMS > Themes: the offer and the angle of each send, worked out from its own words. Pure, no imports, no AI.
   tests/email-themes.mjs holds a case for every rule, so a change to a rule shows up there.

   What is read, in this order: Klaviyo's campaign tags (when the read carries them), the subject, the preview text and
   the campaign's name. The first rule that matches wins, so a send has one offer and one angle.
   When the words name no offer and the calendar has a sale or drop running on the send day, the calendar's offer is
   read with the same rules (said as "from the calendar"). Nothing matched = Not labeled, never a guess. */

/** The offers, most specific first: buy one get one beats a percent off in the same subject, and free shipping is tested
    before a free gift so "free shipping with every order" is shipping. */
export const OFFERS = [
  { id: 'bogo', label: 'Buy one get one', rx: /\b(bogo|b\dg\d|buy (one|1|two|2)( [a-z]+)?,? get (one|1|two|2|a)|second [a-z]+ (half off|free|50% off)|(2|two) for (1|one))\b/i },
  { id: 'ship', label: 'Free shipping', rx: /\b(free ((2|two|3|three|next)[- ]day |ground |standard |express |us )?(shipping|delivery)|free ship\b|ships? (for )?free)\b/i },
  /* "free X with every order" or "free X when you spend $75": a gift with purchase. Never "feel free to", free returns,
     free shipping or a free gift card. */
  { id: 'gift', label: 'Free gift', rx: /\b(free gift(?! cards?)|gift with (purchase|every|any|your)|gwp|bonus gift|free (?!(shipping|ship|returns?|delivery|to|gift cards?)\b)[a-z]+( [a-z]+)? (with (every|any|your|each|purchase|orders?)|when you (spend|buy|order)))\b/i },
  { id: 'bundle', label: 'Bundle', rx: /\b(bundles?|bundled|value pack|combo (pack|deal|set)s?|gift sets?|mystery box(es)?|set of (two|three|four|\d)|\d+ for \$\d+)\b/i },
  { id: 'pct', label: '% off', rx: /(\b\d{1,2}\s?%\s?off|\bsave (up to )?\d{1,2}\s?%|\b\d{1,2}\s?% (sitewide|everything|storewide)|\bpercent off|\bhalf off|\b1\/2 off)/i },
  { id: 'usd', label: '$ off', rx: /(\$\d+(\.\d\d)? off|\bsave \$\d+|\$\d+ (back|credit)|\b\d+ dollars off)/i },
  { id: 'early', label: 'Early access', rx: /\b(early ([a-z]+ ){0,2}access|vip access|first access|first dibs|before (anyone|everyone)|members? first|insiders? first)\b/i },
];
/** The angles: what the send is about. A deadline is said first, then the season, then what it shows. */
export const ANGLES = [
  { id: 'last', label: 'Last chance', rx: /\b(ends (tonight|today|sunday|monday|midnight|soon|at midnight)|last (chance|call|day|hours?)|final (hours?|day|call)|ending soon|hours? left|almost over|closing (tonight|soon))\b/i },
  { id: 'time', label: 'Limited time', rx: /\b(limited[- ]time|this weekend( only)?|this week only|weekend only|through (sunday|monday|the weekend)|while (they|supplies) last|today only|(two|three|\d+) (days|hours) only|sale ends|ends (on )?(\d{1,2}\/\d{1,2}|mon|tue|wed|thu|fri|sat|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|order by|only \d+ left|limited (stock|quantities|run))\b/i },
  { id: 'holiday', label: 'Holiday', rx: /\b(holidays?|christmas|xmas|gift guide|gifts? for|stocking|hanukkah|new year|black friday|cyber (monday|week)|bfcm|thanksgiving|father'?s day|mother'?s day|valentine'?s?|halloween|labor day|memorial day|gift (box|sets?|ideas)|gift sale|ship by|arrive by)\b/i },
  /* "is back" only at the end of a line or before ! . : so "Is back pain slowing your swing?" is not a restock */
  { id: 'restock', label: 'Back in stock', rx: /\b(back in stock|restock(ed|ing)?|(is|are) back(?=\s*([!.:]|$))|back again|in stock again)/i },
  { id: 'launch', label: 'Launch', rx: /\b(new:|new (arrivals?|drops?|releases?|colou?rs?|colorways?|collection|styles?|gray|grey|look|line|season)\b|just (dropped|landed|launched)|launch(es|ed|ing)?\b|introducing|meet the (new|[a-z]+ in)\b|now available|first look|drops? (today|tomorrow|friday)|coming soon|sneak peek)/i },
  { id: 'proof', label: 'Social proof', rx: /\b(reviews|5[- ]star|five[- ]star|customers (say|love|pick|buy)|best ?sellers?|most popular|fan favorites?|loved by|\d[\d,]* (golfers|customers|people)|votes? (are )?in)\b/i },
  { id: 'teach', label: 'Education', rx: /\b(how (to|we|it)|guides?|tips?|why (we|our|you)|what is|learn|explained|the math|faq|without the (waist )?size|cut to fit|behind the)\b/i },
  { id: 'product', label: 'Product highlight', rx: /\b(spotlight|featuring|collection|colors?|colorways?|finishes|shop the|one for the)\b/i },
];
export const NONE = { id: 'none', label: 'No offer' };
export const UNLABELED = { id: 'unlabeled', label: 'Not labeled' };

const first = (list, text) => { for (const x of list) if (x.rx.test(text)) return x; return null; };
/* a tag that says what it is ("Offer: BOGO", "BOGO") counts as words, read before the subject */
const tagText = tags => (Array.isArray(tags) ? tags.map(t => (t && typeof t === 'object' ? t.name || t.label || '' : String(t || ''))).filter(Boolean).join(' . ') : '');

/** The words a send is judged on: tags, subject, preview, name (an SMS has its text as the preview). */
export const wordsOf = r => [tagText(r && r.tags), r && r.subject, r && r.preview, r && r.name].filter(Boolean).join(' . ');

/** The offer in some words, or null. */
export const offerIn = text => first(OFFERS, String(text || ''));
/** The angle in some words, or null. */
export const angleIn = text => first(ANGLES, String(text || ''));

/** The calendar's sale or drop running on a day (YYYY-MM-DD), if any: { name, offer }. items: the calendar's lite read. */
export function calendarOn(day, items = []) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day || ''))) return null;
  for (const e of items || []) {
    if (!e || !e.start || !e.end || !(e.kind === 'sale' || e.kind === 'drop')) continue;
    if (day >= String(e.start).slice(0, 10) && day <= String(e.end).slice(0, 10)) return { name: String(e.name || '').trim(), offer: e.offer ? String(e.offer).trim() : null, kind: e.kind };
  }
  return null;
}

/** One send's labels. r: { subject, preview, name, tags, sent }; cal: the calendar's items.
    -> { offer: { id, label }, angle: { id, label }, offerFrom: 'words' | 'calendar' | null, sale: name | null } */
export function labelSend(r, cal = []) {
  const words = wordsOf(r);
  let offer = offerIn(words), offerFrom = offer ? 'words' : null;
  const on = calendarOn(r && r.sent, cal);
  if (!offer && on && on.offer) { const o = offerIn(on.offer); if (o) { offer = o; offerFrom = 'calendar'; } }
  const angle = angleIn(words);
  return { offer: offer ? { id: offer.id, label: offer.label } : NONE, angle: angle ? { id: angle.id, label: angle.label } : UNLABELED, offerFrom, sale: on ? on.name : null };
}
