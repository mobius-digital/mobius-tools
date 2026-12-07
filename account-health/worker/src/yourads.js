/* Your ads page (2026-12-07): the client downloads OUR original file, not Meta's copy.
 *
 * Fela (Ice & Gold) asked for the ad creatives to post on organic social. The page used to hand out Meta's
 * re-encoded copy (a 720p MP4 of ~300KB, or the 600px WebP cover for a picture). The originals already sit on the
 * Production cards in R2 (p_work_file), uploaded by the team or pulled from Frame. This file ties each Meta ad to
 * the card file it came from, strictest proof first, and gives up (Meta's copy stays) rather than guess:
 *   1. launch      p_launch.ad_id -> work_file (the ad was launched from that file through Locus)
 *   2. launchName  the same ad name launched from a file through Locus (a duplicate or a "- Copy" of it)
 *   3. label       "14-22 ..." -> card 14, the file labelled 14-22 (the version current when the ad started)
 *   4. code        "437 A-g2 ..." -> card 437, the file named a-g2-*.mp4
 * A card without per-ad labels (Frame pulls named "52---BF-(static-brief)5.png") is NOT matched by position:
 * the 5th file is not reliably ad 52-5, and a wrong file is worse than Meta's copy.
 */

const norm = s => String(s || '').toLowerCase().replace(/\s*-\s*copy(\s*\d+)?\s*$/i, '').replace(/\s*-\s*copy(\s*\d+)?(?=\s*\|)/gi, '').replace(/\s+/g, ' ').trim();
const LABEL = /^\s*(?:[a-z]{2,4}[_ ])?#?(\d{1,4})-(\d{1,3})(?![\d])/i;
const CODE = /^\s*(\d{1,4})\s+([a-z])-([a-z])(\d{1,2})(?![\d])/i;
const kindOf = mime => /^video\//i.test(mime || '') ? 'video' : /^image\//i.test(mime || '') ? 'image' : null;

/** Pure: ads [{id, name, from}], launches [{ad_id, ad_name, work_file}], files [{id, num, ad, version, name, mime, size, created_at}]
 *  -> Map ad id -> { file, how }. Exported for the test. */
export function matchOriginals(ads, launches, files) {
  const byId = new Map(files.filter(f => kindOf(f.mime)).map(f => [f.id, f]));
  const launchById = new Map(), launchByName = new Map();
  for (const l of launches) {
    if (!l.work_file || !byId.has(l.work_file)) continue;
    if (l.ad_id && !launchById.has(String(l.ad_id))) launchById.set(String(l.ad_id), l.work_file);
    const n = norm(l.ad_name);
    if (n && !launchByName.has(n)) launchByName.set(n, l.work_file);
  }
  const byLabel = new Map(), byCard = new Map();
  for (const f of byId.values()) {
    const lab = String(f.ad || '').trim().toLowerCase();
    if (lab) { if (!byLabel.has(lab)) byLabel.set(lab, []); byLabel.get(lab).push(f); }
    const num = String(f.num || '');
    if (num) { if (!byCard.has(num)) byCard.set(num, []); byCard.get(num).push(f); }
  }
  /* the version the ad ran: the newest one uploaded by the day after the ad first spent, else the oldest there is */
  const pick = (list, from) => {
    const s = [...list].sort((a, b) => (b.version || 0) - (a.version || 0) || String(b.created_at).localeCompare(String(a.created_at)));
    const cut = from ? String(from).slice(0, 10) + 'T23:59:59' : null;
    const by = cut ? s.find(f => String(f.created_at || '').replace(' ', 'T') <= nextDay(cut)) : s[0];
    return by || s[s.length - 1];
  };
  const stems = [...byId.values()].map(f => ({ f, stem: stemOf(f.name) }));
  const out = new Map();
  for (const a0 of ads) {
    /* a leading launch date ("12/6 437 A-v5 ...") is not part of the ad's code */
    const a = { ...a0, name: String(a0.name || '').replace(/^\s*\d{1,2}\/\d{1,2}\s+/, '') };
    const id = String(a.id);
    let fid = launchById.get(id), how = 'launch';
    if (!fid) { fid = launchByName.get(norm(a.name)); how = 'launchName'; }
    if (!fid) {
      const m = LABEL.exec(a.name || '');
      if (m) {
        const list = (byLabel.get(`${+m[1]}-${+m[2]}`) || []).filter(f => String(f.num) === String(+m[1]));
        if (list.length) { fid = pick(list, a.from).id; how = 'label'; }
      }
    }
    if (!fid) {
      const m = CODE.exec(a.name || '');
      if (m) {
        const slug = `${m[2]}-${m[3]}${m[4]}`.toLowerCase();
        const list = (byCard.get(String(+m[1])) || []).filter(f => { const n = String(f.name || '').toLowerCase(); return n.startsWith(slug + '-') || n.startsWith(slug + '.') || n.startsWith(slug + ' ') || n.startsWith(slug + '_'); });
        if (list.length) { fid = pick(list, a.from).id; how = 'code'; }
      }
    }
    if (!fid) {
      const f = byToken(a.name, stems, a.from, pick);
      if (f) { fid = f.id; how = 'token'; }
    }
    if (fid && byId.has(fid)) out.set(id, { file: byId.get(fid), how });
  }
  return out;
}

/* 5. token: a code in the ad's name ("LG-BF19-THREE-B | Still", "CW | H02", "453 | R2-02", "g-04 | Still") found as a
   whole token in file names (LG-BF19-THREE-B-feed.jpg, CW-H02.jpg, Dartee-Holiday-R2-02.jpg, "14-8 Letter (g-04).png").
   Only when every file it names sits on ONE card (or on the card the name starts with), so a code reused across
   cards (LZ07 on 444 and 450) is left to Meta's copy. A feed or 4:5 file beats a story or 9:16 one of the same ad. */
const stemOf = n => '-' + String(n || '').toLowerCase().replace(/\.[a-z0-9]{2,4}$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') + '-';
const codeish = t => t.length >= 3 && t.length <= 40 && /[a-z]/.test(t) && /\d/.test(t);
function tokensOf(name) {
  const segs = String(name || '').split('|').map(s => s.trim()).filter(Boolean);
  const out = new Set();
  const add = t => { t = t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); if (codeish(t)) out.add(t); };
  for (const s of segs) { if (!/\s/.test(s)) add(s); else add(s.split(/\s+/)[0]); }
  if (segs.length > 1 && !/\s/.test(segs[0]) && !/\s/.test(segs[1])) add(`${segs[0]}-${segs[1]}`);
  return [...out].sort((x, y) => y.length - x.length);
}
function byToken(name, stems, from, pick) {
  const card = /^\s*(\d{3,4})\b/.exec(name || '')?.[1];
  for (const t of tokensOf(name)) {
    const needle = `-${t}-`;
    let hits = stems.filter(s => s.stem.includes(needle));
    if (card) { const own = hits.filter(s => String(s.f.num) === card); if (own.length) hits = own; }
    if (!hits.length) continue;
    if (new Set(hits.map(s => String(s.f.num))).size > 1) continue;
    const groups = new Set(hits.map(s => s.f.ad || s.stem.replace(/-(feed|story|4x5|9x16|1x1|4k|v\d+)(?=-)/g, '')));
    if (groups.size > 1) continue;
    const feed = hits.filter(s => !/-(story|9x16)-/.test(s.stem));
    return pick((feed.length ? feed : hits).map(s => s.f), from);
  }
  return null;
}
function nextDay(isoCut) {
  const d = new Date(isoCut.slice(0, 10) + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10) + 'T23:59:59';
}

/** The brand's launches and card files, then the match. One read of each table per page load. */
export async function originalsFor(env, actId, ads) {
  if (!ads.length) return new Map();
  const [L, F] = await Promise.all([
    env.DB.prepare(`SELECT ad_id, ad_name, work_file FROM p_launch WHERE act = ?1 AND work_file IS NOT NULL`).bind(actId).all().catch(() => ({ results: [] })),
    env.DB.prepare(`SELECT f.id, b.num, f.ad, f.version, f.name, f.mime, f.size, f.created_at FROM p_work_file f JOIN p_br_batch b ON b.id = f.batch_id
        WHERE f.act_id = ?1 AND f.kind = 'version' AND f.deleted_at IS NULL`).bind(actId).all().catch(() => ({ results: [] })),
  ]);
  return matchOriginals(ads, L.results || [], F.results || []);
}

/** The list the page reads: one row per creative (ads that share an original file show once, the newest),
 *  with `orig` when we have our file. */
export function withOriginals(ads, matches) {
  const seen = new Map(), out = [];
  for (const a of ads) {
    const m = matches.get(String(a.id));
    if (m) {
      const prev = seen.get(m.file.id);
      if (prev) { prev.live = prev.live || a.live; if (a.to > prev.to) prev.to = a.to; if (a.from < prev.from) prev.from = a.from; continue; }
      const row = { ...a, orig: { f: m.file.id, kind: kindOf(m.file.mime), size: m.file.size || null, name: m.file.name || null } };
      if (!row.type) row.type = row.orig.kind;
      seen.set(m.file.id, row); out.push(row);
    } else out.push(a);
  }
  return out;
}
