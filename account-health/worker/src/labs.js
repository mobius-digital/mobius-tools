/* Labs per person (Back office step 6, 2026-12-10).
   Unfinished screens ship behind a lab: a menu line carries { lab: '<id>' } and shows only to the owner and to the
   people picked for that lab. One settings row, key 'labs' = { "<lab id>": ["email", ...] }.
   The owner sees every lab; a client never does (client menus are allowlisted separately in v6). */

const KEY = 'labs';
const LAB_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const cleanLab = v => { const s = String(v || '').trim().toLowerCase(); return LAB_RE.test(s) ? s : null; };
export const cleanEmails = list => [...new Set((Array.isArray(list) ? list : String(list || '').split(/[\s,;]+/))
  .map(e => String(e || '').trim().toLowerCase()).filter(e => EMAIL_RE.test(e)))].slice(0, 50);

export async function readLabs(env) {
  const row = await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(KEY).first().catch(() => null);
  let v = {}; try { v = JSON.parse(row?.value || '{}'); } catch { v = {}; }
  const out = {};
  for (const [k, list] of Object.entries(v && typeof v === 'object' ? v : {})) {
    const id = cleanLab(k); if (id) out[id] = cleanEmails(list);
  }
  return out;
}

/** The lab ids one person is in. */
export async function labsFor(env, email) {
  const e = String(email || '').trim().toLowerCase();
  if (!e) return [];
  const all = await readLabs(env);
  return Object.keys(all).filter(k => all[k].includes(e)).sort();
}

/** Set who is in one lab. An empty list keeps the lab with nobody in it; remove: true forgets it. */
export async function saveLab(env, { lab, emails, remove } = {}) {
  const id = cleanLab(lab);
  if (!id) return { error: 'A lab name is letters, numbers and dashes.' };
  const all = await readLabs(env);
  if (remove) delete all[id]; else all[id] = cleanEmails(emails);
  await env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2`)
    .bind(KEY, JSON.stringify(all)).run();
  return { ok: true, labs: all };
}
