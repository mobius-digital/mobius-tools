/* DISCORD FOR THE CREATOR PROGRAM (2026-11-05, Trybe Scale).
 *
 * Each brand's creators talk in a Discord server; Trybe is only where they upload, get samples and get paid.
 * Locus holds ONE bot token for the agency (p_br_doc act 'agency', key 'discord') and each brand's server id
 * (p_br_doc key 'discord' on the brand). With those, Locus can build a server from the template below, post in it,
 * read it and move a creator to VIP. The token never leaves this file: only "has a token" and the bot's name do.
 *
 * The look (2026-11-05, Cole: "we don't want it to just say Locus across everything"): each brand sets a mascot
 * (name + picture), a brand emoji, a color and a server picture. Build applies them: server icon, the bot's name
 * (and picture, where Discord allows it) in that server, role colors, emoji channel names, and every post goes out
 * through a channel webhook as the mascot, in a card with the brand color. Changing the look reposts the first posts.
 *
 * Routes (staff only, mounted by amb.js under /api/amb/discord):
 *   GET  /api/amb/discord?act=            what is connected: bot, server, channels, invite, look
 *   PUT  /api/amb/discord/token {token}   store the agency bot token (checked with one real call)
 *   PUT  /api/amb/discord/server {act, guild_id}   which server is this brand's (the bot must be in it)
 *   POST /api/amb/discord/create {act, name?}      the bot makes the server; answer has an invite for the owner
 *   PUT  /api/amb/discord/owner {act, user_id | like_act}   hand a bot-made server to a person in it
 *   POST /api/amb/discord/quiet {act}              only @mentions notify (build does this too)
 *   PUT  /api/amb/discord/look {act, mascot, avatar, emoji, color, icon}   save the look and apply it
 *   POST /api/amb/discord/build {act, core, vip, levels?, affiliate_link?}   make the roles, channels and first posts; safe to run twice
 *        levels: true turns on posting levels (Party Patch, 2026-12-08): #get-set-up, #community-boost, #level-ups, #chat,
 *        #call-replays and the New / Active / Featured roles. account-health trybe.js (dclevels.js) moves people.
 *   GET  /api/amb/discord/messages?act=&channel=questions&limit=50   recent messages, oldest first
 *   POST /api/amb/discord/post {act, channel, text, pin, ping}       post as the mascot (ping = @everyone, announcements + this-week only)
 *   POST /api/amb/discord/delete {act, channel, id}                  delete a mascot post
 *   POST /api/amb/discord/vip {act, user_id, on}                     give or take the VIP role
 * No em dashes in anything this posts. */
const API = 'https://discord.com/api/v10';
const safeJson = (s, fb) => { try { return s ? JSON.parse(s) : fb; } catch { return fb; } };
const noDash = s => String(s || '').replace(/\s*[—–]\s*/g, ', ');
const VIEW = 1024n, SEND = 2048n, CONNECT = 1048576n;
const HEX = /^#[0-9a-f]{6}$/i;
const QUIET = 1;   // Discord default_message_notifications: 1 = only @mentions
const PING_CHANNELS = ['announcements', 'this-week'];   // the only channels a post may @everyone in
const VIP_GOLD = 0xF1C40F;

async function doc(env, act) {
  const r = await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'discord'`).bind(act).first().catch(() => null);
  return safeJson(r?.data_json, null);
}
async function putDoc(env, act, data) {
  await env.DB.prepare(`INSERT INTO p_br_doc (act_id, line_id, key, data_json, status, source, updated_at) VALUES (?1, '', 'discord', ?2, 'approved', 'staff', datetime('now'))
    ON CONFLICT(act_id, line_id, key) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`).bind(act, JSON.stringify(data)).run();
}
async function dc(token, method, path, body, auth = true) {
  for (let i = 0; i < 4; i++) {
    const headers = { 'Content-Type': 'application/json', 'User-Agent': 'LocusCreators (https://mobiuslocus.com, 1)' };
    if (auth) headers.Authorization = `Bot ${token}`;
    const r = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 429) { const j = await r.json().catch(() => ({})); await new Promise(z => setTimeout(z, Math.min(5000, Math.ceil((j.retry_after || 1) * 1000)))); continue; }
    if (r.status === 204) return null;
    const j = await r.json().catch(() => null);
    if (!r.ok) {
      if (r.status === 401) throw new Error('Discord did not accept the bot token.');
      if (r.status === 403) throw new Error('The bot is not allowed to do that. Invite it to the server with the Administrator permission.');
      if (r.status === 404) throw new Error('Discord could not find that. Is the bot in this server?');
      throw new Error(`Discord answered ${r.status}${j && j.message ? `: ${j.message}` : ''}`);
    }
    return j;
  }
  throw new Error('Discord asked us to slow down. Try again in a minute.');
}
/* A picture link as a data URI, for the server icon and the bot's picture in a server. */
async function dataUri(url) {
  const r = await fetch(url, { headers: { Accept: 'image/png,image/jpeg,image/gif;q=0.9,*/*;q=0.1', 'User-Agent': 'Mozilla/5.0 LocusCreators' } });
  if (!r.ok) throw new Error(`Could not open the picture (${r.status}).`);
  const type = (r.headers.get('content-type') || 'image/png').split(';')[0];
  if (!/^image\/(png|jpeg|gif|webp)$/.test(type)) throw new Error('That link is not a picture.');
  const buf = new Uint8Array(await r.arrayBuffer());
  if (buf.length > 8e6) throw new Error('That picture is too big.');
  let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return `data:${type};base64,${btoa(s)}`;
}

/* The template. `ro` = only the team posts; `vip` = hidden from everyone but VIP and the team. `e` = the channel's
   emoji, the same in every brand so creators learn one layout; the brand's own emoji marks the categories. */
const CATS = ['START HERE', 'FILM', 'WINS', 'VIP', 'CALL'];
const CHANNELS = [
  { cat: 'START HERE', name: 'welcome', e: '👋', ro: true, topic: 'How this works. Read this first.' },
  { cat: 'START HERE', name: 'rules', e: '📌', ro: true, topic: 'What gets a video approved.' },
  { cat: 'START HERE', name: 'announcements', e: '📣', ro: true, topic: 'News from the team.' },
  { cat: 'FILM', name: 'this-week', e: '🎬', ro: true, topic: 'The videos to film this week. New every Monday.' },
  { cat: 'FILM', name: 'questions', e: '💬', topic: 'Ask anything. We answer within a day.' },
  { cat: 'FILM', name: 'feedback-before-upload', e: '🎯', topic: 'Post a video here and get notes before you upload it.' },
  { cat: 'WINS', name: 'winners', e: '🏆', ro: true, topic: 'The creator videos that sold.' },
  { cat: 'VIP', name: 'vip', e: '💎', vip: true, topic: 'For creators whose videos made sales.' },
  { cat: 'VIP', name: 'vip-briefs', e: '🔒', vip: true, ro: true, topic: 'Next week, early.' },
  { cat: 'CALL', name: 'Monday Call', e: '🎙️', voice: true },
];
/* Posting levels (Cole's plan "Party Patch Creators: The Plan", 2026-12-01; Michael yes 12-01; build yes 12-08): one
   server for Trybe creators and GoAffPro affiliates, levels by posting. These channels join the template on a server
   with `levels` on; nothing changes on the other brands. */
const LEVEL_CATS = ['HANG OUT'];
const LEVEL_CHANNELS = [
  { cat: 'START HERE', name: 'get-set-up', e: '✅', ro: true, topic: 'Connect Trybe and your affiliate link, and how levels work.' },
  { cat: 'WINS', name: 'community-boost', e: '🚀', topic: 'Drop the link to your live post. Everyone likes and comments on it. Each one counts toward your level.' },
  { cat: 'WINS', name: 'level-ups', e: '⬆️', ro: true, topic: 'Patch posts here when someone reaches Active or Featured.' },
  { cat: 'HANG OUT', name: 'chat', e: '🎉', topic: 'Talk with other creators.' },
  { cat: 'CALL', name: 'call-replays', e: '📼', ro: true, topic: 'The recap for anyone who missed the Monday call.' },
];
const catsFor = d => d && d.levels ? [...CATS.slice(0, 3), ...LEVEL_CATS, ...CATS.slice(3)] : CATS;
const channelsFor = d => d && d.levels ? [...CHANNELS, ...LEVEL_CHANNELS] : CHANNELS;
const LEVEL_COLORS = { New: 0x95A5A6, Active: 0x2ECC71, Featured: 0xE91E63 };
const styled = c => c.voice ? `${c.e} ${c.name}` : `${c.e}・${c.name}`;
const catName = (look, cat) => look.emoji ? `${look.emoji} ${cat}` : cat;

export function firstPosts(b) {
  const ch = n => (b.ch && b.ch[n] ? `<#${b.ch[n]}>` : `#${n}`);
  const skip = (b.skip || []).slice(0, 4).map(x => `Do not: ${String(x).replace(/\.$/, '')}.`);
  const rules = [...skip, 'Do not say a price, a sale or a code.','No music playing and no other brand logos in the shot.', '30 to 45 seconds, filmed upright on a phone.', 'One video per idea. Write the idea name in the notes when you upload.'];
  const me = b.mascot && b.mascot !== b.name ? `I'm ${b.mascot}. I post the videos to film every Monday. The team answers your questions.\n\n` : '';
  if (b.levels) return { ...levelPosts(b, ch, me), rules: { title: 'The rules', text: `A video that breaks one cannot run as an ad.\n\n${rules.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nThe full list, with examples: ${b.hub}#start\n\n**In this server:** be kind, no selling to each other, and ask before you share someone else's video.` },
    'this-week': { title: "This week's videos are up", text: `${b.hub}\n\nFive videos to film. Each one has an example to watch, the first line to say and the shots to get.\n\nFilm the ones you like best, post them with your link, and upload the same videos to Trybe. A new set goes up here every Monday.` } };
  return {
    welcome: { title: `Welcome to ${b.name} Creators`, text: `${me}This Discord is where we talk. TRYBE is only where you upload your videos and get paid.\n\n**How it works**\n1. Open the creator hub: ${b.hub}\n2. Pick one of this week's videos and film it on your phone.\n3. Upload it on TRYBE.\n4. We run the good ones as ads.${b.core ? ` You earn ${b.core}.` : ' You earn on every sale.'}\n\n**Where things are**\n${ch('rules')} what gets a video approved\n${ch('this-week')} the videos to film, new every Monday\n${ch('questions')} anything you are unsure about\n${ch('feedback-before-upload')} post a video and get notes first\n${ch('winners')} the creator videos that sold\n\n**The Monday call**\nMondays on Google Meet, link posted in ${ch('announcements')}.\n\n**Moving up**\nWhen your videos make sales you get invited to VIP.${b.vip ? ` VIP earns ${b.vip}.` : ' VIP earns more.'}` },
    rules: { title: 'The rules', text: `A video that breaks one cannot run as an ad.\n\n${rules.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nThe full list, with examples: ${b.hub}#start\n\n**In this server:** be kind, no selling to each other, and ask before you share someone else's video.` },
    'this-week': { title: "This week's videos are up", text: `${b.hub}\n\nFive videos to film. Each one has an example to watch, the first line to say and the shots to get.\n\nFilm the ones you like best. A new set goes up here every Monday. The call is Mondays on Google Meet, link posted in ${ch('announcements')}.` },
    vip: { title: 'Welcome to VIP', text: `You are here because your videos made sales. That is the only way in.\n\n1. ${b.vip ? `You now earn ${b.vip}.` : 'You now earn more on every sale.'}\n2. You see next week's videos here first.\n3. When a video of yours wins, we ask you first for the next version.\n\nKeep VIP private. Other creators earn their way in the same way you did.` },
  };
}

/* The first posts on a levels server: one kind of creator, film once and get paid twice, levels by posting. No prices,
   no sales counts, no dollar figures. */
function levelPosts(b, ch, me) {
  const aff = b.affiliate_link ? `Sign up at ${b.affiliate_link} to get your own link.` : 'Ask in ' + ch('questions') + ' and we will send you the sign-up.';
  return {
    welcome: { title: `Welcome to ${b.name} Creators`, text: `${me}One place for every ${b.name} creator. Film once, get paid twice: post your video with your own link, then upload the same video to Trybe so it can run as an ad.\n\n**Start here**\n${ch('get-set-up')} 3 quick steps and how levels work\n${ch('this-week')} the videos to film, new every Monday\n${ch('feedback-before-upload')} post a draft and get notes within a day\n${ch('community-boost')} drop your live post, everyone boosts it\n${ch('questions')} anything you are unsure about\n\n**The Monday call**\nEvery Monday, the time is posted in ${ch('announcements')}. Missed it? The recap goes in ${ch('call-replays')}.` },
    'get-set-up': { title: 'Get set up in 3 steps', text: `1. **Your link.** ${aff} Post your videos on TikTok or Instagram with it and you earn on every sale from your link.\n2. **Trybe.** Join the ${b.name} program on Trybe and get your sample. Upload your videos there too: the ones we approve run as ${b.name} ads, and you earn on those sales as well.\n3. **Film once, get paid twice.** One video, posted with your link and uploaded to Trybe.\n\n**Levels** (based on posting, not sales)\n🌱 **New**: you're in and your sample is on the way. You get your link, this week's ideas and the Monday call.\n🔥 **Active**: 3 videos in 30 days. Free sample restocks and a repost on our page.\n⭐ **Featured**: 3 of your Trybe videos live as ads. Featured prizes and a shout-out by name.\n\nPost 3 videos every 30 days to keep your level. Drop below and you slide back one level, and you can climb right back. ${b.mascot || 'The bot'} moves you on its own and posts it in ${ch('level-ups')}.\n\n**Make your posts count:** drop the link to every live post in ${ch('community-boost')}. Trybe uploads count on their own.` },
    'community-boost': { title: 'Boost each other', text: `Drop the link to your live post here, one post per message.\n\nThen like and comment on the posts above yours. Early likes and comments push a post further, so everyone here wins.\n\nEvery link you drop counts toward your level.` },
    'level-ups': { title: 'Level ups', text: `${b.mascot || 'The bot'} posts here when someone reaches 🔥 Active (3 videos in 30 days) or ⭐ Featured (3 videos live as ads). How it works: ${ch('get-set-up')}.` },
  };
}

/* The brand's look, with the hub's color and logo as the fallbacks. */
function lookOf(d, b) {
  const l = d.look || {};
  const color = HEX.test(l.color || '') ? l.color : (HEX.test(b?.accent || '') ? b.accent : '#5865F2');
  return { mascot: l.mascot || b?.display_name || 'Creators', avatar: l.avatar || l.icon || b?.logo_url || '', emoji: l.emoji || '', color, icon: l.icon || b?.logo_url || '' };
}
const POSTS_V = 3;   // 3 (Cole 11-05): plain messages, not boxed embeds   // bump when the first-post wording changes, so every server gets the new text
const sigOf = (look, core, vip, lv) => JSON.stringify([POSTS_V, look.mascot, look.avatar, look.emoji, look.color, core || '', vip || '', ...(lv ? [lv] : [])]);

/* Discord drops a "<bot> pinned a message" line in the channel every time we pin. Creators do not need them: delete them
   (Cole 11-05: "Dart pinned a message, back to back"). Message type 6 = CHANNEL_PINNED_MESSAGE. */
async function dropPinNotices(token, chanId) {
  const rows = await dc(token, 'GET', `/channels/${chanId}/messages?limit=100`).catch(() => []);
  let n = 0;
  for (const m of rows || []) if (m.type === 6) { await dc(token, 'DELETE', `/channels/${chanId}/messages/${m.id}`).catch(() => {}); n++; }
  return n;
}
async function tidy(token, d) {
  let n = 0;
  for (const id of Object.values(d.channels || {})) n += await dropPinNotices(token, id);
  return n;
}
/* A post as the mascot reads like a person's message: bold first line, plain text, links without preview cards. */
const asText = p => ({ content: noDash(`**${p.title}**

${p.text}`).replace(/(^|\s)(https:\/\/\S+)/g, '$1<$2>').slice(0, 1990) });

/* Post as the mascot through the channel's webhook (made once, kept in the brand's doc). */
async function hookPost(token, d, key, chanId, look, msg) {
  d.hooks = d.hooks || {};
  let h = d.hooks[key];
  if (!h) { const w = await dc(token, 'POST', `/channels/${chanId}/webhooks`, { name: look.mascot.slice(0, 80) }); h = d.hooks[key] = { id: w.id, token: w.token }; }
  const body = { username: look.mascot.slice(0, 80), allowed_mentions: { parse: [] }, ...msg };
  if (/^https:\/\//.test(look.avatar)) body.avatar_url = look.avatar;
  try { return await dc(token, 'POST', `/webhooks/${h.id}/${h.token}?wait=true`, body, false); }
  catch (e) {
    if (!/could not find/i.test(e.message)) throw e;
    delete d.hooks[key];   // someone deleted the webhook in Discord: make a new one
    const w = await dc(token, 'POST', `/channels/${chanId}/webhooks`, { name: look.mascot.slice(0, 80) }); d.hooks[key] = { id: w.id, token: w.token };
    return dc(token, 'POST', `/webhooks/${w.id}/${w.token}?wait=true`, body, false);
  }
}

async function build(env, token, act, d, brand, opt) {
  const g = d.guild_id;
  const look = lookOf(d, brand.row);
  const colorInt = parseInt(look.color.slice(1), 16);
  const notes = [];
  /* Quiet by default (Cole 2026-11-13): members get a notification only when someone tags them, not for every post. */
  if (d.notify_set !== QUIET) {
    try { await dc(token, 'PATCH', `/guilds/${g}`, { default_message_notifications: QUIET }); d.notify_set = QUIET; }
    catch (e) { notes.push(`Notifications: ${e.message}`); }
  }
  /* Server picture and the bot's name (and picture) in this server. */
  if (look.icon && d.icon_set !== look.icon) {
    try { await dc(token, 'PATCH', `/guilds/${g}`, { icon: await dataUri(look.icon) }); d.icon_set = look.icon; }
    catch (e) { notes.push(`Server picture: ${e.message}`); }
  }
  if (d.nick_set !== look.mascot || d.avatar_set !== look.avatar) {
    let av = null; try { if (look.avatar) av = await dataUri(look.avatar); } catch (e) { notes.push(`Mascot picture: ${e.message}`); }
    try { await dc(token, 'PATCH', `/guilds/${g}/members/@me`, av ? { nick: look.mascot.slice(0, 32), avatar: av } : { nick: look.mascot.slice(0, 32) }); d.avatar_set = look.avatar; }
    catch { await dc(token, 'PATCH', `/guilds/${g}/members/@me`, { nick: look.mascot.slice(0, 32) }).catch(e => notes.push(`Bot name: ${e.message}`)); }
    d.nick_set = look.mascot;
  }
  /* Roles in the brand color (VIP stays gold everywhere). */
  const roles = await dc(token, 'GET', `/guilds/${g}/roles`);
  const role = async (name, color, mentionable = true) => {
    const r = roles.find(x => x.name === name) || await dc(token, 'POST', `/guilds/${g}/roles`, { name, mentionable, hoist: true, color });
    if (r.color !== color) await dc(token, 'PATCH', `/guilds/${g}/roles/${r.id}`, { color }).catch(() => {});
    return r.id;
  };
  const team = await role('Team', colorInt), vip = await role('VIP', VIP_GOLD);
  const lv = d.levels ? { new: await role('New', LEVEL_COLORS.New, false), active: await role('Active', LEVEL_COLORS.Active, false), featured: await role('Featured', LEVEL_COLORS.Featured, false) } : null;
  /* Categories and channels: found by the id we kept, else by name; renamed to the brand's style. */
  const have = await dc(token, 'GET', `/guilds/${g}/channels`);
  const byId = id => have.find(c => c.id === id);
  const byName = (names, type) => have.find(c => c.type === type && names.some(n => c.name.toLowerCase() === n.toLowerCase()));
  /* Once per server: Discord's starter channels ("general" and the "General" voice room, with their two sections)
     go, so creators land on welcome. Only on the first styled build, so a channel the team adds later stays. */
  if (!d.cleaned) {
    const starter = have.filter(c => (c.type === 0 && c.name === 'general') || (c.type === 2 && c.name === 'General'));
    for (const c of starter) await dc(token, 'DELETE', `/channels/${c.id}`).catch(() => {});
    for (const c of have.filter(c => c.type === 4 && ['Text Channels', 'Voice Channels'].includes(c.name))) {
      if (!have.some(x => x.parent_id === c.id && !starter.includes(x))) await dc(token, 'DELETE', `/channels/${c.id}`).catch(() => {});
    }
    d.cleaned = true;
  }
  const cats = { ...(d.cats || {}) }, chans = { ...(d.channels || {}) }, made = [];
  for (const cat of catsFor(d)) {
    const want = catName(look, cat);
    let c = byId(cats[cat]) || byName([cat, want], 4);
    if (!c) c = await dc(token, 'POST', `/guilds/${g}/channels`, { name: want, type: 4 });
    else if (c.name !== want) await dc(token, 'PATCH', `/channels/${c.id}`, { name: want }).catch(e => notes.push(`${cat}: ${e.message}`));
    cats[cat] = c.id;
  }
  for (const c of channelsFor(d)) {
    const type = c.voice ? 2 : 0, want = styled(c);
    const ow = [];
    if (c.vip) ow.push({ id: g, type: 0, deny: String(VIEW) }, { id: vip, type: 0, allow: String(VIEW | (c.ro ? 0n : SEND)), deny: c.ro ? String(SEND) : '0' }, { id: team, type: 0, allow: String(VIEW | SEND) });
    else if (c.ro) ow.push({ id: g, type: 0, deny: String(SEND) }, { id: team, type: 0, allow: String(SEND) });
    else if (c.voice) ow.push({ id: g, type: 0, allow: String(VIEW | CONNECT) });
    let ch = byId(chans[c.name]) || byName([c.name, want], type);
    if (!ch) { ch = await dc(token, 'POST', `/guilds/${g}/channels`, { name: want, type, parent_id: cats[c.cat], topic: c.topic, permission_overwrites: ow }); made.push(c.name); }
    else if (ch.name !== want) await dc(token, 'PATCH', `/channels/${ch.id}`, { name: want }).catch(e => notes.push(`${c.name}: ${e.message}`));
    chans[c.name] = ch.id;
  }
  /* First posts, as the mascot. A new look or new pay words reposts them. */
  const core = opt.core || d.core || '', vipPay = opt.vip || d.vip || '';
  const sig = sigOf(look, core, vipPay, d.levels ? `levels:${d.affiliate_link || ''}` : '');
  const posts = firstPosts({ name: brand.name, hub: brand.hub, skip: brand.skip, core, vip: vipPay, mascot: look.mascot, ch: chans, levels: !!d.levels, affiliate_link: d.affiliate_link || '' });
  const posted = { ...(d.posted || {}) };
  for (const [name, p] of Object.entries(posts)) {
    const old = posted[name];
    if (old && typeof old === 'object' && old.sig === sig) continue;
    const oldId = typeof old === 'string' ? old : old?.id;
    if (oldId) await dc(token, 'DELETE', `/channels/${chans[name]}/messages/${oldId}`).catch(() => {});
    const m = await hookPost(token, d, name, chans[name], look, asText(p));
    if (name !== 'this-week' && name !== 'community-boost') await dc(token, 'PUT', `/channels/${chans[name]}/pins/${m.id}`).catch(() => {});
    posted[name] = { id: m.id, sig };
  }
  await tidy(token, { channels: chans });
  let invite = d.invite;
  if (!invite) { const iv = await dc(token, 'POST', `/channels/${chans.welcome}/invites`, { max_age: 0, max_uses: 0, unique: false }); invite = `https://discord.gg/${iv.code}`; }
  const out = { ...d, channels: chans, cats, roles: { team, vip, ...(lv || {}) }, posted, invite, core, vip: vipPay, built_at: new Date().toISOString() };
  await putDoc(env, act, out);
  /* The hub shows the Locus JOIN link on Start here (2026-11-06): creators sign in with Discord and are matched to
     the Trybe roster, so the open discord.gg invite is no longer shown anywhere. */
  const row = await env.DB.prepare(`SELECT week_json, slug FROM p_amb_brand WHERE act_id = ?1`).bind(act).first().catch(() => null);
  const join = row && row.slug ? `https://mobius-account-health.mobius-digital.workers.dev/join/${row.slug}` : invite;
  if (row) { const w = safeJson(row.week_json, {}) || {}; if (w.discord !== join) { w.discord = join; await env.DB.prepare(`UPDATE p_amb_brand SET week_json = ?2, updated_at = datetime('now') WHERE act_id = ?1`).bind(act, JSON.stringify(w)).run(); } }
  return { made, out, notes };
}

const pub = (d, tok, me, b) => ({ has_token: !!tok, bot: me || null, guild_id: d?.guild_id || null, guild_name: d?.guild_name || null, built_at: d?.built_at || null, invite: d?.invite || null,
  channels: Object.keys(d?.channels || {}), core: d?.core || '', vip: d?.vip || '', look: { ...(d?.look || {}), ...lookOf(d || {}, b), saved: d?.look || {} } });

export async function handleDiscord(request, env, url, path, body, json, mustAccount, isClient) {
  if (isClient) return json({ error: 'That part is the Mobius team\'s.' }, 403);
  const method = request.method;
  const agency = await doc(env, 'agency');
  const token = agency?.token || '';
  try {
    if (path === '/api/amb/discord/token' && method === 'PUT') {
      const t = String(body.token || '').replace(/\s+/g, '');
      if (!t) { await env.DB.prepare(`DELETE FROM p_br_doc WHERE act_id = 'agency' AND line_id = '' AND key = 'discord'`).run(); return json({ ok: true, has_token: false }); }
      const me = await dc(t, 'GET', '/users/@me');
      const guilds = await dc(t, 'GET', '/users/@me/guilds').catch(() => []);
      await putDoc(env, 'agency', { token: t, bot: me.username, bot_id: me.id, verified_at: new Date().toISOString() });
      return json({ ok: true, has_token: true, bot: me.username, invite_bot: `https://discord.com/oauth2/authorize?client_id=${me.id}&scope=bot&permissions=8`, servers: (guilds || []).map(x => ({ id: x.id, name: x.name })) });
    }
    const act = url.searchParams.get('act') || body.act;
    if (path === '/api/amb/discord' && method === 'GET' && (!act || act === 'all')) {
      const guilds = token ? await dc(token, 'GET', '/users/@me/guilds').catch(() => []) : [];
      return json({ has_token: !!token, bot: agency?.bot || null, invite_bot: agency?.bot_id ? `https://discord.com/oauth2/authorize?client_id=${agency.bot_id}&scope=bot&permissions=8` : null, servers: (guilds || []).map(x => ({ id: x.id, name: x.name })) });
    }
    const acct = await mustAccount(env, act);
    const d = (await doc(env, acct.act_id)) || {};
    const b = await env.DB.prepare(`SELECT slug, display_name, accent, logo_url, checklist_json FROM p_amb_brand WHERE act_id = ?1`).bind(acct.act_id).first().catch(() => null);
    if (path === '/api/amb/discord' && method === 'GET') return json(pub(d, token, agency?.bot, b));
    if (!token) return json({ error: 'Add the Discord bot token first.' }, 400);
    /* Make the brand's server from Locus (2026-11-13): the bot creates "<Brand> Creators" and owns it until
       PUT /api/amb/discord/owner hands it to a person who has joined (the invite in the answer). Then build. */
    if (path === '/api/amb/discord/create' && method === 'POST') {
      if (d.guild_id) return json({ error: 'This brand already has a server.' }, 400);
      const name = noDash(body.name || `${(b && b.display_name) || acct.name} Creators`).slice(0, 100);
      const g = await dc(token, 'POST', '/guilds', { name, default_message_notifications: QUIET });
      const chans = await dc(token, 'GET', `/guilds/${g.id}/channels`);
      const text = (chans || []).find(c => c.type === 0);
      const iv = text ? await dc(token, 'POST', `/channels/${text.id}/invites`, { max_age: 86400, max_uses: 5, unique: true }) : null;
      const next = { guild_id: g.id, guild_name: g.name, core: d.core || '', vip: d.vip || '', look: d.look, notify_set: QUIET };
      await putDoc(env, acct.act_id, next);
      return json({ ok: true, guild_id: g.id, owner_invite: iv ? `https://discord.gg/${iv.code}` : null, ...pub(next, token, agency?.bot, b) });
    }
    /* Hand a bot-made server to a person (they must be in it). user_id omitted = the owner of another brand's server. */
    if (path === '/api/amb/discord/owner' && method === 'PUT') {
      if (!d.guild_id) return json({ error: 'Pick this brand\'s Discord server first.' }, 400);
      let uid = String(body.user_id || '').trim();
      if (!uid && body.like_act) { const o = await doc(env, String(body.like_act)); if (o && o.guild_id) uid = (await dc(token, 'GET', `/guilds/${o.guild_id}`)).owner_id; }
      if (!/^\d{15,22}$/.test(uid)) return json({ error: 'Give user_id, or like_act for a brand whose owner should own this one too.' }, 400);
      await dc(token, 'GET', `/guilds/${d.guild_id}/members/${uid}`);   // 404 when they have not joined yet
      const g = await dc(token, 'PATCH', `/guilds/${d.guild_id}`, { owner_id: uid });
      return json({ ok: true, owner_id: g.owner_id });
    }
    /* Only @mentions notify, for a server built before that was part of build. */
    if (path === '/api/amb/discord/quiet' && method === 'POST') {
      if (!d.guild_id) return json({ error: 'Pick this brand\'s Discord server first.' }, 400);
      const g = await dc(token, 'PATCH', `/guilds/${d.guild_id}`, { default_message_notifications: QUIET });
      d.notify_set = QUIET; await putDoc(env, acct.act_id, d);
      return json({ ok: true, default_message_notifications: g.default_message_notifications });
    }
    if (path === '/api/amb/discord/server' && method === 'PUT') {
      const gid = String(body.guild_id || '').trim();
      if (!/^\d{15,22}$/.test(gid)) return json({ error: 'A server id is a long number. In Discord: right-click the server, Copy Server ID.' }, 400);
      const g = await dc(token, 'GET', `/guilds/${gid}`);
      const next = d.guild_id === gid ? { ...d, guild_name: g.name } : { guild_id: gid, guild_name: g.name, core: d.core || '', vip: d.vip || '', look: d.look };
      await putDoc(env, acct.act_id, next);
      return json({ ok: true, ...pub(next, token, agency?.bot, b) });
    }
    const brandOf = () => ({ row: b, name: b.display_name || acct.name, hub: `https://mobiuslocus.com/angles/${b.slug}/`, skip: safeJson(b.checklist_json, {})?.skip || [] });
    if (path === '/api/amb/discord/look' && method === 'PUT') {
      const s = (k, n) => noDash(body[k]).trim().slice(0, n);
      const look = { mascot: s('mascot', 32), avatar: s('avatar', 500), emoji: s('emoji', 16), color: s('color', 7), icon: s('icon', 500) };
      if (look.color && !HEX.test(look.color)) return json({ error: 'Color must be a hex value like #0F7F73.' }, 400);
      for (const k of ['avatar', 'icon']) if (look[k] && !/^https:\/\/\S+$/i.test(look[k])) return json({ error: 'Picture links must start with https://' }, 400);
      if (/discord|clyde/i.test(look.mascot)) return json({ error: 'Discord does not allow "discord" in the mascot name.' }, 400);
      d.look = look;
      if (!d.guild_id || !b) { await putDoc(env, acct.act_id, d); return json({ ok: true, ...pub(d, token, agency?.bot, b) }); }
      const r = await build(env, token, acct.act_id, d, brandOf(), {});
      return json({ ok: true, notes: r.notes, ...pub(r.out, token, agency?.bot, b) });
    }
    if (!d.guild_id) return json({ error: 'Pick this brand\'s Discord server first.' }, 400);
    if (path === '/api/amb/discord/build' && method === 'POST') {
      if (!b) return json({ error: 'Set up this brand\'s creator hub first.' }, 400);
      /* levels / affiliate_link (2026-12-08): set when given, kept when left out. */
      if (typeof body.levels === 'boolean') d.levels = body.levels;
      if (typeof body.affiliate_link === 'string') {
        const l = body.affiliate_link.trim();
        if (l && !/^https:\/\/\S+$/i.test(l)) return json({ error: 'The affiliate link must start with https://' }, 400);
        d.affiliate_link = l;
      }
      const r = await build(env, token, acct.act_id, d, brandOf(), { core: noDash(body.core).slice(0, 120), vip: noDash(body.vip).slice(0, 160) });
      return json({ ok: true, made: r.made, notes: r.notes, ...pub(r.out, token, agency?.bot, b) });
    }
    const chan = name => (d.channels || {})[String(name || '').replace(/^#/, '')];
    if (path === '/api/amb/discord/messages' && method === 'GET') {
      const id = chan(url.searchParams.get('channel') || 'questions');
      if (!id) return json({ error: 'No such channel. Build the server first.' }, 404);
      const lim = Math.min(Math.max(parseInt(url.searchParams.get('limit'), 10) || 50, 1), 100);
      const rows = await dc(token, 'GET', `/channels/${id}/messages?limit=${lim}`);
      return json({ channel: url.searchParams.get('channel') || 'questions', messages: (rows || []).reverse().map(m => ({ id: m.id, at: m.timestamp, user_id: m.author?.id, who: m.author?.global_name || m.author?.username, bot: !!(m.author?.bot || m.webhook_id), text: m.content || (m.embeds || []).map(e => [e.title, e.description].filter(Boolean).join('\n')).join('\n'), files: (m.attachments || []).length })) });
    }
    if (path === '/api/amb/discord/post' && method === 'POST') {
      const key = String(body.channel || '').replace(/^#/, '');
      const id = chan(key);
      const text = noDash(body.text).trim().slice(0, 1990);
      if (!id || !text) return json({ error: 'Give a channel and the text.' }, 400);
      /* @everyone (2026-11-16, Cole: the call post must notify people). The servers are "only @mentions", so a post
         pings only when it mentions everyone. Allowed in the channels that carry things to act on; every other channel
         stays quiet. Without `ping` nothing is ever mentioned. */
      if (body.ping && !PING_CHANNELS.includes(key)) return json({ error: `@everyone is only for #${PING_CHANNELS.join(', #')}.` }, 400);
      const msg = body.ping
        ? { content: /@everyone/.test(text) ? text : `@everyone ${text}`, flags: 4, allowed_mentions: { parse: ['everyone'] } }
        : { content: text, flags: 4 };
      const m = await hookPost(token, d, key, id, lookOf(d, b), msg);
      await putDoc(env, acct.act_id, d);   // keeps a webhook made just now
      if (body.pin) { await dc(token, 'PUT', `/channels/${id}/pins/${m.id}`).catch(() => {}); await dropPinNotices(token, id); }
      return json({ ok: true, id: m.id });
    }
    /* Edit a message the mascot posted (2026-11-13, Cole: take the sales counts out of the winners posts). Only
       messages made by this channel's webhook can be edited. */
    if (path === '/api/amb/discord/edit' && method === 'POST') {
      const key = String(body.channel || '').replace(/^#/, '');
      const h = (d.hooks || {})[key], mid = String(body.id || '');
      const text = noDash(body.text).trim().slice(0, 1990);
      if (!chan(key) || !h || !/^\d{15,22}$/.test(mid) || !text) return json({ error: 'Give the channel, the message id and the new text.' }, 400);
      await dc(token, 'PATCH', `/webhooks/${h.id}/${h.token}/messages/${mid}`, { content: text, allowed_mentions: { parse: [] } }, false);
      return json({ ok: true, id: mid });
    }
    /* Delete a message the mascot posted (2026-11-16: replace a silent post with one that pings). */
    if (path === '/api/amb/discord/delete' && method === 'POST') {
      const key = String(body.channel || '').replace(/^#/, '');
      const h = (d.hooks || {})[key], mid = String(body.id || '');
      if (!chan(key) || !h || !/^\d{15,22}$/.test(mid)) return json({ error: 'Give the channel and the message id.' }, 400);
      await dc(token, 'DELETE', `/webhooks/${h.id}/${h.token}/messages/${mid}`, null, false);
      return json({ ok: true, id: mid });
    }
    /* Clear the "pinned a message" lines from every channel of this brand's server. */
    if (path === '/api/amb/discord/tidy' && method === 'POST') return json({ ok: true, removed: await tidy(token, d) });
    /* Revoke every open invite (2026-11-06): creators join through the Locus join link only. */
    if (path === '/api/amb/discord/revoke-invites' && method === 'POST') {
      const list = await dc(token, 'GET', `/guilds/${d.guild_id}/invites`).catch(() => []);
      let n = 0;
      for (const iv of Array.isArray(list) ? list : []) { await dc(token, 'DELETE', `/invites/${iv.code}`).catch(() => null); n++; }
      return json({ ok: true, revoked: n });
    }
    /* The recap for Ads > Trybe > Discord (2026-11-05): members, activity per channel in the last 7 days, and creator
       messages nobody on the team has answered yet (no later message from the owner, the bot, the mascot or a Team id). */
    if (path === '/api/amb/discord/recap' && method === 'GET') {
      const g = await dc(token, 'GET', `/guilds/${d.guild_id}?with_counts=true`);
      const team = new Set([g.owner_id, ...(d.team_ids || [])].filter(Boolean));
      const since = Date.now() - 7 * 864e5;
      const chans = [], waiting = [];
      for (const name of ['questions', 'feedback-before-upload', 'vip']) {
        const id = (d.channels || {})[name]; if (!id) continue;
        const rows = ((await dc(token, 'GET', `/channels/${id}/messages?limit=50`).catch(() => [])) || []).reverse();
        const staff = m => m.webhook_id || m.author?.bot || team.has(m.author?.id);
        let lastStaff = -1; rows.forEach((m, i) => { if (staff(m)) lastStaff = i; });
        const recent = rows.filter(m => Date.parse(m.timestamp) >= since && !staff(m));
        chans.push({ name, creator_messages_7d: recent.length, last_at: rows.length ? rows[rows.length - 1].timestamp : null });
        rows.forEach((m, i) => { if (!staff(m) && i > lastStaff) waiting.push({ channel: name, who: m.author?.global_name || m.author?.username || 'Creator', text: String(m.content || '').slice(0, 300), files: (m.attachments || []).length, at: m.timestamp, link: `https://discord.com/channels/${d.guild_id}/${id}/${m.id}` }); });
      }
      const now = new Date(), next = dow => { const t = new Date(now); t.setUTCDate(t.getUTCDate() + ((dow - t.getUTCDay() + 7) % 7 || 7)); return t.toISOString().slice(0, 10); };
      return json({ guild_name: g.name, members: Math.max(0, (+g.approximate_member_count || 0) - 2), online: +g.approximate_presence_count || 0, invite: d.invite || null, look: lookOf(d, b),
        channels: chans, waiting: waiting.sort((x, y) => String(x.at).localeCompare(String(y.at))), next_posts: { monday: next(1), friday: next(5) }, built_at: d.built_at || null });
    }
    if (path === '/api/amb/discord/vip' && method === 'POST') {
      const uid = String(body.user_id || '');
      if (!/^\d{15,22}$/.test(uid) || !d.roles?.vip) return json({ error: 'Give the member\'s user id, and build the server first.' }, 400);
      await dc(token, body.on === false ? 'DELETE' : 'PUT', `/guilds/${d.guild_id}/members/${uid}/roles/${d.roles.vip}`);
      return json({ ok: true, vip: body.on !== false });
    }
    return json({ error: 'not found' }, 404);
  } catch (e) { return json({ error: e.message }, e.status || 400); }
}
