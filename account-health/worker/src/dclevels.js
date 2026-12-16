/* POSTING LEVELS FOR A CREATOR DISCORD (Party Patch first).
 *
 * Cole's plan "Party Patch Creators: The Plan" (2026-12-01), agreed by Michael Bazley the same day; Cole said yes to
 * the automatic posts on 2026-12-08 ("Yes, build it"). Levels go off POSTING, not sales: getting creators from "got my
 * sample" to "posting every week" is the problem the plan fixes.
 *   New       joined, sample on the way
 *   Active    3 videos in the last 30 days (Trybe uploads + live posts dropped in #community-boost)
 *   Featured  Active, and 3 of their Trybe videos live as ads (runs on prizes for now, not an ad budget: Michael 12-01)
 * Up = straight to the level they reached. Down = one level at a time, at most once a week, so a slow week is not a fall.
 * Nudges by DM, once each: day 3 after joining with nothing posted, and day 14 (no free restock until they post).
 * The brand opts in with the discord doc's `levels` flag (profit discord.js builds the channels and roles for it).
 * Pure helpers here, so the rules can be tested; trybe.js does the reading and writing. No em dashes. */
export const LEVELS = ['new', 'active', 'featured'];
export const ACTIVE_POSTS = 3, FEATURED_LIVE = 3, WINDOW_DAYS = 30, DOWN_GAP_DAYS = 7, NUDGE_DAYS = 3, NUDGE2_DAYS = 14;
export const LEVEL_NAME = { new: 'New', active: 'Active', featured: 'Featured' };
export const BOOST_CHANNEL = 'community-boost', LEVELUP_CHANNEL = 'level-ups', SETUP_CHANNEL = 'get-set-up';

const dayOf = s => String(s || '').slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

/** The level someone has earned right now. */
export function levelFor({ posts30 = 0, live = 0 } = {}) {
  if (posts30 >= ACTIVE_POSTS && live >= FEATURED_LIVE) return 'featured';
  if (posts30 >= ACTIVE_POSTS) return 'active';
  return 'new';
}
/** Where they move today: up at once, down one step when the last change is a week old or more. */
export function nextLevel(cur, earned, lastChange, today) {
  const i = Math.max(0, LEVELS.indexOf(cur || 'new')), j = LEVELS.indexOf(earned);
  if (j > i) return earned;
  if (j < i && (!lastChange || daysBetween(dayOf(lastChange), today) >= DOWN_GAP_DAYS)) return LEVELS[i - 1];
  return LEVELS[i];
}
/** A live post in #community-boost: a person's message with a link in it. */
export const isBoostPost = m => !!m && !(m.author && m.author.bot) && !m.webhook_id && /https?:\/\/\S+/i.test(m.content || '');
/** Boost posts per Discord user id: the days they posted, newest first. */
export function boostDays(messages) {
  const out = new Map();
  for (const m of messages || []) {
    if (!isBoostPost(m)) continue;
    const id = m.author.id, list = out.get(id) || [];
    list.push(dayOf(m.timestamp)); out.set(id, list);
  }
  for (const l of out.values()) l.sort().reverse();
  return out;
}
/** One member's counts: posts in the window (Trybe uploads + boost posts), posts ever, last post day, live ads. */
export function memberCounts({ subDays = [], boost = [], live = 0 }, today) {
  const from = addDays(today, -WINDOW_DAYS);
  const all = [...subDays.map(dayOf), ...boost.map(dayOf)].filter(Boolean);
  return { posts30: all.filter(d => d >= from && d <= today).length, ever: all.length, last: all.sort().pop() || null, live };
}
/** Which nudge is due (DM): 'day3', 'day14' or null. Only for someone at New who has never posted. */
export function nudgeDue(m, counts, today) {
  if ((m.level || 'new') !== 'new' || counts.ever > 0 || !m.joined_at) return null;
  const age = daysBetween(dayOf(m.joined_at), today);
  if (age >= NUDGE2_DAYS && !m.nudged14_at) return 'day14';
  if (age >= NUDGE_DAYS && age < NUDGE2_DAYS && !m.nudged_at) return 'day3';
  return null;
}

/* The words. Brand name and channel links come in; no prices, no sales counts, no dollar figures. */
const link = (ch, k) => ch && ch[k] ? `<#${ch[k]}>` : `#${k}`;
export function levelUpText(level, tag, ch) {
  if (level === 'featured') return `⭐ ${tag} just made **Featured**: 3 of your videos are running as ads right now. You're in line for Featured prizes. Huge.`;
  return `🔥 ${tag} just hit **Active**: 3 videos in 30 days. Free sample restocks and a repost on our page are yours. Keep it going and you're on your way to Featured.`;
}
export function levelDownText(first, level, ch, from) {
  if (from === 'featured' && level === 'active') return `Hey ${first}, quick heads up: fewer than 3 of your Trybe videos are running as ads right now, so you're at **${LEVEL_NAME.active}** for now. Upload a few more to Trybe and you can be back to **${LEVEL_NAME.featured}** soon. Ideas for this week are in ${link(ch, 'this-week')}.`;
  return `Hey ${first}, quick heads up: you've posted fewer than 3 videos in the last 30 days, so you're back to **${LEVEL_NAME[level]}** for now. Post 3 in 30 days and you're right back up. Ideas for this week are in ${link(ch, 'this-week')}, and you can drop a draft in ${link(ch, 'feedback-before-upload')} for notes first.`;
}
export function nudgeText(kind, first, brand, ch) {
  if (kind === 'day14') return `Hey ${first}, it's been two weeks and we haven't seen your first ${brand} video yet. Free restocks start once you post, and you can start anytime. Pick one idea in ${link(ch, 'this-week')}, film it on your phone, post it with your link and upload the same video to Trybe. Stuck on something? Ask in ${link(ch, 'questions')}.`;
  return `Hey ${first}! Your ${brand} sample should be with you by now. Ready for your first video? Pick one idea in ${link(ch, 'this-week')}, film it on your phone, post it with your link, then upload the same video to Trybe. Want notes before you post? Drop it in ${link(ch, 'feedback-before-upload')} and we'll get back to you within a day.`;
}

/* CROSS PROMPTS (Cole 2026-12-16, "Yes, build it"): one server for Trybe creators and GoAffPro affiliates, so each side
 * gets ONE DM inviting them to the other program. A Trybe creator who is not a GoAffPro affiliate gets the affiliate
 * sign-up; an affiliate (joined with their GoAffPro email, source 'goaffpro') gets the Trybe program. Once per person,
 * CROSS_DAYS after they joined (after the day 3 nudge, so two DMs never land the same day), at most CROSS_CAP a day.
 * Off until the brand's discord doc has `cross: true` (Cole approves the words first) and the link for that side. */
export const CROSS_DAYS = 7, CROSS_CAP = 25;
const normName = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
/** Is this member a GoAffPro affiliate? By email when we have it, else the exact full name (two words or more). */
export function isAffiliate(m, affs) {
  if (!affs) return null;   // GoAffPro not read: unknown
  const e = String(m.email || '').toLowerCase();
  if (e && affs.emails.has(e)) return true;
  const n = normName(m.name);
  return n.split(' ').length >= 2 && affs.names.has(n);
}
/** Lookup sets from GoAffPro's affiliate list. */
export function affSets(list) {
  const emails = new Set(), names = new Set();
  for (const a of list || []) {
    if (a.email) emails.add(String(a.email).toLowerCase());
    const n = normName(a.name || [a.first_name, a.last_name].filter(Boolean).join(' '));
    if (n.split(' ').length >= 2) names.add(n);
  }
  return { emails, names };
}
/** Which cross prompt is due: 'affiliate' (a Trybe creator, invite to GoAffPro), 'trybe' (an affiliate, invite to
 *  Trybe) or null. links = { affiliate, trybe }; affs = affSets(...) or null when GoAffPro could not be read. */
export function crossDue(m, today, links, affs) {
  if (m.crossed_at || !m.joined_at) return null;
  const age = Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(String(m.joined_at).slice(0, 10) + 'T12:00:00Z')) / 864e5);
  if (age < CROSS_DAYS) return null;
  if (m.source === 'goaffpro' || /^gap_/.test(m.creator_id || '')) return links.trybe ? 'trybe' : null;
  if (!links.affiliate || isAffiliate(m, affs) !== false) return null;   // affiliate already, or we cannot tell
  return 'affiliate';
}
export function crossText(kind, first, brand, links, ch) {
  if (kind === 'trybe') return `Hey ${first}! Thanks for being a ${brand} affiliate. One more way to get paid for the same video: join the ${brand} program on Trybe. You get a free sample, and the videos we approve run as ${brand} ads, so you earn on those sales too. Post it with your link, upload the same video to Trybe, get paid twice. Join here: ${links.trybe}\nTrybe uploads also count toward your level. Questions? Ask in ${link(ch, 'questions')}.`;
  return `Hey ${first}! Quick one: ${brand} also has an affiliate program. You get your own link and earn on every sale from it, plus a discount code for you and your friends. Post the videos you make for Trybe with your link and you get paid twice for the same video. Sign up here: ${links.affiliate}\nAlready signed up? Ignore this one. Questions? Ask in ${link(ch, 'questions')}.`;
}
