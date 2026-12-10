/* Email / SMS > Themes: the offer and the angle of each send, worked out from its own words. Pure, no imports, no AI.
   tests/email-themes.mjs holds a case for every rule, so a change to a rule shows up there.

   What is read, in this order: Klaviyo's campaign tags (when the read carries them), the subject, the preview text and
   the campaign's name. The first rule that matches wins, so a send has one offer and one angle.
   When the words name no offer and the calendar has a sale or drop running on the send day, the calendar's offer is
   read with the same rules (said as "from the calendar"). Nothing matched = Not labeled, never a guess. */

/** The offers, most specific first: a free gift beats a percent off in the same subject. */
export const OFFERS = [
  { id: 'gift', label: 'Free gift', rx: /\b(free gift|gift with (purchase|every|any|your)|gwp|bonus gift|free [a-z]+( [a-z]+)? with (every|any|your|each|purchase)|on the house)\b/i },
  { id: 'bogo', label: 'Buy one get one', rx: /\b(bogo|b1g1|b2g1|buy (one|1|two|2)( [a-z]+)?,? get (one|1|two|2|a)|second [a-z]+ (half off|free|50% off)|(2|two) for (1|one))\b/i },
  { id: 'bundle', label: 'Bundle', rx: /\b(bundles?|bundled|value pack|combo|gift sets?|set of (two|three|four|\d)|\d+ for \$\d+)\b/i },
  { id: 'pct', label: '% off', rx: /(\b\d{1,2}\s?% off|\b\d{1,2}\s?% (sitewide|everything|storewide)|\bpercent off|\bhalf off)/i },
  { id: 'usd', label: '$ off', rx: /(\$\d+(\.\d\d)? off|\bsave \$\d+|\$\d+ (back|credit))/i },
  { id: 'ship', label: 'Free shipping', rx: /\bfree (shipping|ship|delivery)\b/i },
  { id: 'early', label: 'Early access', rx: /\b(early access|vip access|first access|first dibs|before (anyone|everyone)|members? first|insiders? first)\b/i },
];
/** The angles: what the send is about. A deadline is said first, then the season, then what it shows. */
export const ANGLES = [
  { id: 'last', label: 'Last chance', rx: /\b(ends (tonight|today|sunday|monday|midnight|soon|at midnight)|last (chance|call|day|hours?)|final (hours?|day|call)|ending soon|hours? left|almost over|closing (tonight|soon))\b/i },
  { id: 'time', label: 'Limited time', rx: /\b(this weekend( only)?|this week only|weekend only|through (sunday|monday|the weekend)|while (they|supplies) last|today only|(two|three|\d) days only|limited time)\b/i },
  { id: 'holiday', label: 'Holiday', rx: /\b(holidays?|christmas|xmas|gift guide|gifts? for|stocking|hanukkah|new year|black friday|cyber (monday|week)|bfcm|thanksgiving|father'?s day|mother'?s day|valentine'?s?|halloween|labor day|memorial day|gift (box|sets?|ideas)|gift sale|ship by|arrive by)\b/i },
  { id: 'restock', label: 'Back in stock', rx: /\b(back in stock|restock(ed)?|(is|are) back|back again|in stock again)\b/i },
  { id: 'launch', label: 'Launch', rx: /\b(new|just (dropped|landed|launched)|launch(es|ed|ing)?|introducing|meet the|now available|first look|drops? (today|tomorrow|friday)|coming soon|sneak peek)\b/i },
  { id: 'proof', label: 'Social proof', rx: /\b(reviews?|rated|customers (say|love|pick|buy)|best ?sellers?|most popular|fan favorites?|loved by|\d[\d,]* (golfers|customers|people)|votes? (are )?in)\b/i },
  { id: 'teach', label: 'Education', rx: /\b(how (to|we|it)|guides?|tips?|why (we|our|you)|what is|learn|explained|the math|faq|without the (waist )?size|cut to fit|behind the)\b/i },
  { id: 'product', label: 'Product highlight', rx: /\b(spotlight|featuring|collection|colors?|colorways?|finishes|shop the|one for the|meet)\b/i },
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
