/* AI pictures (2026-12-10, Cole's AI scene SOP; plan page https://claude.ai/artifact/RdF4mizzjUTbw8cCWMMXsr).
   Two pieces of the same path, both inside what the app already has:
     aiSection(...)    the card's "AI pictures" part, right under the brief. No start button: on a card with no AI
                       pictures it asks "Where does the picture come from?" (Real photo / AI scene). AI scene opens the
                       list of scenes. Each scene walks Making -> Our check -> Ready to send -> With client ->
                       Approved -> 4K done (or Fix / Shoot it). The designer drops files on a scene; we tick the
                       product's fingerprint beside the picture; "Send to client" puts them on the card's review link.
     approvedBody(...) Brand > Files > Approved: every approved picture, both files, search, Make an ad.
   Reads  GET /api/production/pics?id=   GET /api/production/pics/library?act=&q=
   Writes (write.js) prod.picsave prod.picfile prod.piccheck prod.picstatus prod.picdelete prod.picsend
          prod.fingerprint prod.picad, and prod.upload with kind=ai (never a version of an ad, never moves the card). */

import { h, ic, button, toast, statusDot, confirm } from '../../kit.js';
import { read, isSample } from '../../data.js';
import { relativeTime } from '../../fmt.js';
import { send, why } from './reads.js';

export const PIC_LABEL = { making: 'Making', check: 'Our check', ready: 'Ready to send', client: 'With client', approved: 'Approved', fix: 'Fix asked', shoot: 'Shoot it', final: '4K done' };
export const PIC_TONE = { making: 'quiet', check: 'info', ready: 'info', client: 'warn', approved: 'good', fix: 'bad', shoot: 'bad', final: 'good' };
const PATH = ['making', 'check', 'client', 'approved', 'final'];
const enc = encodeURIComponent;
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

export async function picsFor(id) {
  if (isSample()) return { pics: [], fingerprints: [], count: { n: 0, ok: 0, final: 0 } };
  return read('/api/production/pics?id=' + enc(id), { worker: 'ah', fresh: true, maxAge: 0 });
}
export async function libraryFor(act, q = '') {
  if (isSample()) return { pics: [] };
  return read('/api/production/pics/library?act=' + enc(act) + (q ? '&q=' + enc(q) : ''), { worker: 'ah', fresh: true, maxAge: 0 });
}
const uploadAi = (id, file) => send('prod.upload', { file, query: { id, kind: 'ai', name: (file && file.name) || 'picture.png', ad: '', log: '' } });

/** Badge words for the board: "AI 3 of 5 approved". */
export const aiBadge = ai => (ai && ai.n ? 'AI ' + ai.ok + ' of ' + ai.n + ' approved' : '');

/** The card's AI pictures part. Built once per open card (the panel re-appends the same element on each repaint). */
export function aiSection({ id, act, canWrite = false, onChange } = {}) {
  const sec = h('section', { class: 'b7p-sec ai7', 'aria-label': 'AI pictures' });
  const st = { d: null, err: null, pick: null, want: false, ticks: {}, note: '', sent: null, busy: false, newScene: '', newProduct: '', fpText: null };
  const pics = () => (st.d && st.d.pics) || [];
  const fpOf = p => ((st.d && st.d.fingerprints) || []).find(f => f.product === (p && p.product)) || null;

  async function load() {
    try { st.d = await picsFor(id); st.err = null; } catch (e) { st.err = why(e); }
    paint();
  }
  async function run(name, body, ok) {
    if (st.busy) return null;
    st.busy = true; paint();
    try {
      const r = await send(name, body);
      st.busy = false;
      await load();
      if (onChange) { try { await onChange(); } catch {} }
      if (ok) toast(typeof ok === 'function' ? ok(r) : ok, { tone: 'good' });
      return r;
    } catch (e) { st.busy = false; paint(); toast(why(e), { tone: 'bad' }); return null; }
  }
  async function putFile(p, size, file) {
    if (!file) return;
    if (!/^image\//.test(file.type || '')) { toast('AI pictures are images.', { tone: 'bad' }); return; }
    st.busy = true; paint();
    try {
      const up = await uploadAi(id, file);
      st.busy = false;
      await run('prod.picfile', { pic_id: p.id, file_id: up.file.id, size }, size === '4k' ? '4K file is up. Check it against the real product.' : '2K picture is up. It waits on our check.');
    } catch (e) { st.busy = false; paint(); toast(why(e), { tone: 'bad' }); }
  }
  const fileBtn = (label, onFile, kind = 'primary') => {
    const input = h('input', { type: 'file', accept: 'image/*', class: 'b7p-file-in', 'aria-label': label });
    input.addEventListener('change', () => { const f = (input.files || [])[0]; if (f) onFile(f); });
    return h('label', { class: 'btn ' + (kind === 'primary' ? 'primary' : 'secondary') + ' sm ai7-up' }, input, ic('arrow-up'), h('span', null, label));
  };

  function paint() {
    const list = pics();
    const n = list.length, ok = list.filter(p => p.status === 'approved' || p.status === 'final').length;
    const head = h('h3', null, 'AI pictures', n ? h('span', { class: 'n' }, ok + ' of ' + n + ' approved') : null);
    if (st.err) { sec.replaceChildren(head, h('p', { class: 'b7p-quiet' }, 'Could not read the AI pictures: ' + st.err)); return; }
    if (!st.d) { sec.replaceChildren(head, h('p', { class: 'b7p-quiet' }, 'Reading...')); return; }
    if (!n && !canWrite) { sec.replaceChildren(); sec.hidden = true; return; }
    sec.hidden = false;
    /* no pictures yet: the brief's question, no start button */
    if (!n && !st.want) {
      const seg = h('div', { class: 'ai7-seg', role: 'group', 'aria-label': 'Where does the picture come from?' },
        h('button', { type: 'button', 'aria-pressed': 'true' }, 'Real photo'),
        h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { st.want = true; paint(); } }, 'AI scene'));
      sec.replaceChildren(h('div', { class: 'ai7-ask' }, h('span', { class: 'k' }, 'Where does the picture come from?'), seg));
      return;
    }
    const strip = h('div', { class: 'ai7-path', 'aria-hidden': 'true' }, ...PATH.map((s, i) => [i ? h('span', { class: 'ar' }, '→') : null, statusDot(PIC_TONE[s], PIC_LABEL[s])]).flat());
    const tiles = h('div', { class: 'ai7-grid', role: 'list' }, ...list.map(p => {
      const f = p.file4k || p.file;
      const b = h('button', { type: 'button', class: 'ai7-tile' + (st.pick === p.id ? ' on' : ''), role: 'listitem', 'aria-pressed': String(st.pick === p.id), 'aria-label': p.scene + ', ' + (PIC_LABEL[p.status] || p.status) },
        f ? h('img', { src: f.thumb || f.url, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : h('span', { class: 'ai7-empty' }, ic('image'), h('span', null, 'No picture yet')),
        h('span', { class: 'cap' }, h('b', null, p.scene), statusDot(PIC_TONE[p.status], PIC_LABEL[p.status] || p.status)));
      b.addEventListener('click', () => { st.pick = st.pick === p.id ? null : p.id; st.ticks = {}; st.note = ''; st.fpText = null; paint(); });
      return b;
    }));
    const kids = [head, strip, tiles];
    if (canWrite) kids.push(addRow());
    const cur = list.find(p => p.id === st.pick);
    if (cur) kids.push(detail(cur));
    const ready = list.filter(p => p.status === 'ready').length;
    if (canWrite && ready) kids.push(h('div', { class: 'ai7-send' }, h('span', null, plural(ready, 'picture') + ' passed our check.'),
      button('Send ' + ready + ' to the client', { kind: 'primary', size: 'sm', icon: 'send', onClick: async () => { const r = await run('prod.picsend', { id }, r2 => 'Sent ' + plural(r2.sent, 'picture') + '. Paste the message in Slack.'); if (r) { st.sent = r; paint(); } } })));
    if (st.sent) kids.push(sentBox());
    sec.replaceChildren(...kids);
  }

  function addRow() {
    const fps = (st.d && st.d.fingerprints) || [];
    const scene = h('input', { class: 'ai7-in', placeholder: 'New scene, like: Trunk at the course', value: st.newScene, 'aria-label': 'New scene', maxlength: '120' });
    scene.addEventListener('input', () => { st.newScene = scene.value; });
    const prod = h('input', { class: 'ai7-in sm', placeholder: 'Product', value: st.newProduct, list: 'ai7-prods-' + id, 'aria-label': 'Product', maxlength: '120' });
    prod.addEventListener('input', () => { st.newProduct = prod.value; });
    const dl = h('datalist', { id: 'ai7-prods-' + id }, ...fps.map(f => h('option', { value: f.product })));
    const add = async () => {
      if (!st.newScene.trim()) { scene.focus(); return; }
      const r = await run('prod.picsave', { id, pic: { scene: st.newScene.trim(), product: st.newProduct.trim() } }, 'Scene added.');
      if (r) { st.newScene = ''; st.pick = r.id; paint(); }
    };
    scene.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    return h('div', { class: 'ai7-add' }, scene, prod, dl, button('Add scene', { size: 'sm', icon: 'plus', onClick: add }));
  }

  function sentBox() {
    const s = st.sent;
    const copy = button('Copy the message', { size: 'sm', icon: 'copy', onClick: async () => { try { await navigator.clipboard.writeText(s.slack); toast('Copied. Paste it in the client\'s Slack.', { tone: 'good' }); } catch { toast('Copy did not work. Select the text and copy it.'); } } });
    return h('div', { class: 'ai7-sent' }, h('div', { class: 'k' }, 'Message for the client'), h('p', null, s.slack), h('div', { class: 'row' }, copy, h('a', { class: 'btn ghost sm', href: s.url, target: '_blank', rel: 'noopener' }, 'Open their link')));
  }

  /* one picture, what to do next on it */
  function detail(p) {
    const box = h('div', { class: 'ai7-detail' });
    const fp = fpOf(p);
    const points = fp ? fp.points : [];
    const who = (p.decided_by ? ' by ' + p.decided_by : '') + (p.decided_at ? ', ' + relativeTime(p.decided_at) : '');
    const title = h('div', { class: 'row' }, h('b', null, p.scene), statusDot(PIC_TONE[p.status], PIC_LABEL[p.status] || p.status), p.product ? h('span', { class: 'b7p-quiet' }, p.product) : null);
    box.append(title);
    if (p.note && ['making', 'fix', 'shoot', 'approved'].includes(p.status)) box.append(h('p', { class: 'ai7-note' }, (p.status === 'fix' ? 'Client: ' : '') + p.note));
    const big = (f, cap) => f ? h('figure', null, h('a', { href: f.view || f.url, target: '_blank', rel: 'noopener' }, h('img', { src: f.view || f.url, alt: cap, referrerpolicy: 'no-referrer' })), h('figcaption', null, cap)) : null;
    const ticks = () => h('div', { class: 'ai7-ticks', role: 'group', 'aria-label': 'Fingerprint' }, ...points.map(pt => {
      const c = h('input', { type: 'checkbox', checked: st.ticks[pt] ? '' : null });
      c.addEventListener('change', () => { st.ticks[pt] = c.checked; paint(); });
      return h('label', null, c, h('span', null, pt));
    }));
    const allTicked = () => points.every(pt => st.ticks[pt]);
    const noteIn = () => { const t = h('textarea', { class: 'ps-ta', rows: '2', placeholder: 'What is wrong (sent back with it)', 'aria-label': 'What is wrong' }); t.value = st.note; t.addEventListener('input', () => { st.note = t.value; }); return t; };

    if (canWrite && (p.status === 'making' || p.status === 'fix' || p.status === 'shoot')) {
      if (p.status === 'shoot') box.append(h('p', { class: 'b7p-quiet' }, 'The client wants a real photo' + who + '. It goes on the photo shoot list. Or make it again with AI:'));
      box.append(h('div', { class: 'row' }, fileBtn(p.file ? 'Upload a new 2K picture' : 'Upload the 2K picture', f => putFile(p, '2k', f))));
      if (p.file) box.append(h('div', { class: 'ai7-side' }, big(p.file, 'Last 2K')));
    }
    if (p.status === 'check') {
      box.append(h('div', { class: 'ai7-side' }, big(p.file, '2K picture'), h('div', { class: 'ai7-fp' },
        h('div', { class: 'k' }, fp ? 'Tick each point you can see is right' : 'No fingerprint for this product yet'),
        fp ? ticks() : null, fpEditor(p))));
      if (canWrite) box.append(h('div', { class: 'row ai7-acts' }, noteIn(),
        button('Remake', { size: 'sm', onClick: () => { if (!st.note.trim()) { toast('Say what is wrong first.'); return; } run('prod.piccheck', { pic_id: p.id, pass: false, note: st.note.trim() }, 'Sent back to making.'); } }),
        button('Pass', { kind: 'primary', size: 'sm', icon: 'check', disabled: !!(points.length && !allTicked()), onClick: () => run('prod.piccheck', { pic_id: p.id, pass: true, checks: points.filter(x => st.ticks[x]) }, 'Passed. Ready to send to the client.') })));
    }
    if (p.status === 'ready' || p.status === 'client') {
      box.append(h('div', { class: 'ai7-side' }, big(p.file, '2K picture')));
      box.append(h('p', { class: 'b7p-quiet' }, p.status === 'ready' ? 'Passed our check. Send it with the button below.' : 'On the client\'s link' + (p.sent_at ? ' since ' + relativeTime(p.sent_at) : '') + '. Their tap lands here.'));
    }
    if (p.status === 'approved') {
      box.append(h('p', { class: 'ai7-ok' }, 'Approved' + who + '.'));
      if (!p.file4k) {
        box.append(h('div', { class: 'ai7-side' }, big(p.file, '2K approved')));
        if (canWrite) box.append(h('div', { class: 'row' }, fileBtn('Upload the 4K file', f => putFile(p, '4k', f))));
      } else {
        box.append(h('div', { class: 'ai7-side three' }, big(p.file, '2K approved'), big(p.file4k, '4K final'), h('div', { class: 'ai7-fp' }, h('div', { class: 'k' }, 'Check the 4K against the real product again'), fp ? ticks() : null, fpEditor(p))));
        if (canWrite) box.append(h('div', { class: 'row ai7-acts' }, noteIn(),
          button('Redo the 4K', { size: 'sm', onClick: () => run('prod.piccheck', { pic_id: p.id, pass: false, note: st.note.trim() }, 'The 4K is off. Upscale again.') }),
          button('4K passes', { kind: 'primary', size: 'sm', icon: 'check', disabled: !!(points.length && !allTicked()), onClick: () => run('prod.piccheck', { pic_id: p.id, pass: true, checks: points.filter(x => st.ticks[x]) }, 'In the Approved library.') })));
      }
    }
    if (p.status === 'final') {
      box.append(h('p', { class: 'ai7-ok' }, 'Approved' + who + '. 4K checked. In Brand > Files > Approved.'));
      box.append(h('div', { class: 'ai7-side' }, big(p.file, '2K approved'), big(p.file4k, '4K final')));
      if (canWrite) box.append(h('div', { class: 'row' }, makeAdBtn(p)));
    }
    if (canWrite) box.append(h('div', { class: 'row ai7-foot' },
      p.status !== 'shoot' && p.status !== 'final' ? button('Mark "Shoot it"', { kind: 'ghost', size: 'sm', onClick: () => run('prod.picstatus', { pic_id: p.id, status: 'shoot' }, 'Marked: do it as a real photo.') }) : null,
      button('Remove', { kind: 'ghost', size: 'sm', onClick: async () => { if (await confirm({ title: 'Remove "' + p.scene + '"?', text: 'The scene and its files leave this card.', yes: 'Remove' })) { st.pick = null; run('prod.picdelete', { pic_id: p.id }, 'Removed.'); } } })));
    return box;
  }

  function fpEditor(p) {
    if (!canWrite) return null;
    if (!p.product) return h('p', { class: 'b7p-quiet' }, 'Name the product on this scene to use its fingerprint.');
    const fp = fpOf(p);
    if (st.fpText == null) return button(fp ? 'Edit the fingerprint' : 'Write the fingerprint', { kind: 'ghost', size: 'sm', icon: 'edit', onClick: () => { st.fpText = fp ? fp.text : ''; paint(); } });
    const t = h('textarea', { class: 'ps-ta', rows: '4', placeholder: 'One point per line: what AI must never change.\n8 tee slots in an oval\nBall marker in the logo' , 'aria-label': 'Fingerprint' });
    t.value = st.fpText; t.addEventListener('input', () => { st.fpText = t.value; });
    return h('div', null, t, h('div', { class: 'row' },
      button('Save', { kind: 'primary', size: 'sm', onClick: async () => { const r = await run('prod.fingerprint', { act, product: p.product, text: st.fpText }, 'Fingerprint saved. Studio uses it too.'); if (r) { st.fpText = null; paint(); } } }),
      button('Cancel', { kind: 'ghost', size: 'sm', onClick: () => { st.fpText = null; paint(); } })));
  }

  load();
  return { el: sec, reload: load };
}

/** "Make an ad": a new card with the picture as ad 1, opened in Production. */
export function makeAdBtn(p, { onMade } = {}) {
  const b = button('Make an ad', { kind: 'primary', size: 'sm', icon: 'plus', onClick: async () => {
    b.disabled = true;
    try {
      const r = await send('prod.picad', { pic_id: p.id });
      toast('Card ' + r.num + ' made with this picture.', { tone: 'good' });
      if (onMade) onMade(r); else location.href = '?open=production&card=' + enc(r.id);
    } catch (e) { toast(why(e), { tone: 'bad' }); b.disabled = false; }
  } });
  return b;
}

/** Brand > Files > Approved: the brand's approved pictures, newest first, with search. */
export function approvedBody({ act, canWrite = false } = {}) {
  const root = h('div', { class: 'ai7-lib' });
  const st = { q: '', d: null, err: null, t: 0 };
  const input = h('input', { class: 'ai7-in', type: 'search', placeholder: 'Search: vault, christmas, trunk', 'aria-label': 'Search approved pictures' });
  const n = h('p', { class: 'l7-lib-n', role: 'status' });
  const grid = h('div', { class: 'ai7-libgrid', role: 'list', 'aria-label': 'Approved pictures' });
  root.append(h('div', { class: 'l7-lib-tools' }, input, n), grid);
  const draw = () => {
    if (st.err) { grid.replaceChildren(h('p', { class: 'b7p-quiet' }, 'Could not read the approved pictures: ' + st.err)); n.textContent = ''; return; }
    if (!st.d) { grid.replaceChildren(h('p', { class: 'b7p-quiet' }, 'Reading...')); return; }
    const list = st.d.pics || [];
    n.textContent = plural(list.length, 'picture') + (st.q ? ' match' : ', newest first');
    if (!list.length) { grid.replaceChildren(h('p', { class: 'b7p-quiet' }, st.q ? 'Nothing matches. Try fewer words.' : 'No approved pictures yet. They land here when a client approves an AI picture on a card.')); return; }
    grid.replaceChildren(...list.map(p => {
      const f = p.file4k || p.file || {};
      const t = p.tags || {};
      const tags = [p.product, t.kind === 'real' ? 'Real photo' : 'AI scene', p.file4k ? '2K + 4K' : '2K only, 4K to do', p.decided_by ? p.decided_by + (p.decided_at ? ' ' + String(p.decided_at).slice(5, 10).replace('-', '/') : '') : null, t.season, t.angle, ...(t.words || [])].filter(Boolean);
      return h('article', { class: 'ai7-libtile', role: 'listitem' },
        h('a', { href: f.view || f.url || '#', target: '_blank', rel: 'noopener', 'aria-label': 'Open ' + p.scene + ' full size' }, h('img', { src: f.thumb || f.url || '', alt: p.scene, loading: 'lazy', referrerpolicy: 'no-referrer' })),
        h('div', { class: 'm' }, h('b', null, p.scene), h('div', { class: 'ai7-tags' }, ...tags.map(x => h('span', null, x))),
          h('div', { class: 'row' },
            p.card && p.card.id ? h('a', { class: 'b7p-quiet', href: '?open=production&card=' + enc(p.card.id) }, 'From #' + (p.card.num || '')) : null,
            p.file ? h('a', { class: 'b7p-quiet', href: p.file.download, title: 'The 2K the client approved' }, '2K') : null,
            p.file4k ? h('a', { class: 'b7p-quiet', href: p.file4k.download, title: 'The final 4K' }, '4K') : null)),
        canWrite ? makeAdBtn(p) : null);
    }));
  };
  const load = async () => { const my = ++st.t; try { const d = await libraryFor(act, st.q); if (my === st.t) { st.d = d; st.err = null; } } catch (e) { if (my === st.t) st.err = why(e); } if (my === st.t) draw(); };
  let timer = null;
  input.addEventListener('input', () => { st.q = input.value.trim(); clearTimeout(timer); timer = setTimeout(load, 250); });
  draw(); load();
  return root;
}

export const AIPICS_CSS = `
.ai7-ask { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 4px 0; }
.ai7-ask .k { font-size: 13px; color: var(--muted); font-weight: 600; }
.ai7-seg { display: inline-flex; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
.ai7-seg button { border: 0; background: transparent; padding: 7px 12px; font: 600 13px var(--sans, inherit); color: var(--muted); cursor: pointer; }
.ai7-seg button[aria-pressed="true"] { background: var(--ink, #1a1714); color: var(--surface, #fff); }
.ai7-seg button:hover { color: var(--ink); }
.ai7-path { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 0 0 12px; font-size: 12px; }
.ai7-path .ar { color: var(--muted); }
.ai7-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 10px; }
.ai7-tile { display: grid; gap: 6px; padding: 0; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: var(--surface); text-align: left; cursor: pointer; }
.ai7-tile.on { box-shadow: 0 0 0 2px var(--ember-500, #F26411); }
.ai7-tile img, .ai7-empty { display: block; width: 100%; aspect-ratio: 4 / 5; object-fit: cover; }
.ai7-empty { display: grid; place-content: center; justify-items: center; gap: 4px; color: var(--muted); font-size: 12px; background: color-mix(in oklab, var(--ink) 3%, var(--surface)); }
.ai7-tile .cap { display: grid; gap: 4px; padding: 0 8px 8px; font-size: 12.5px; }
.ai7-add { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
.ai7-in { flex: 1 1 200px; min-width: 0; font: inherit; font-size: 14px; padding: 7px 10px; border: 1px solid var(--line); border-radius: 9px; background: var(--surface); color: var(--ink); }
.ai7-in.sm { flex: 0 1 160px; }
.ai7-detail { margin-top: 14px; padding: 14px; border: 1px solid var(--line); border-radius: 14px; display: grid; gap: 12px; background: color-mix(in oklab, var(--ink) 2%, var(--surface)); }
.ai7-detail .row, .ai7-sent .row, .ai7-libtile .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.ai7-side { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; }
.ai7-side.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.ai7-side figure { margin: 0; }
.ai7-side img { display: block; width: 100%; border-radius: 10px; object-fit: contain; background: var(--surface); max-height: 360px; }
.ai7-side figcaption, .ai7-fp .k, .ai7-sent .k { font-size: 12px; color: var(--muted); font-weight: 600; margin-top: 4px; }
.ai7-ticks { display: grid; gap: 6px; margin: 8px 0; font-size: 13.5px; }
.ai7-ticks label { display: flex; gap: 8px; align-items: flex-start; cursor: pointer; }
.ai7-acts textarea { flex: 1 1 220px; }
.ai7-note { margin: 0; padding: 8px 10px; border-radius: 9px; background: color-mix(in oklab, var(--bad, #b3261e) 8%, var(--surface)); font-size: 13.5px; }
.ai7-ok { margin: 0; font-size: 13.5px; font-weight: 600; color: var(--good, #1e8a4c); }
.ai7-foot { justify-content: flex-end; }
.ai7-send { display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap; margin-top: 14px; padding: 12px 14px; border-radius: 12px; background: color-mix(in oklab, var(--ember-500, #F26411) 8%, var(--surface)); font-size: 13.5px; }
.ai7-sent { margin-top: 10px; padding: 12px 14px; border: 1px dashed var(--line); border-radius: 12px; display: grid; gap: 8px; }
.ai7-sent p { margin: 0; font-size: 13.5px; user-select: all; }
.ai7-up { position: relative; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
.ai7-up input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.ai7-libgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 14px; }
.ai7-libtile { border: 1px solid var(--line); border-radius: 14px; overflow: hidden; background: var(--surface); display: grid; align-content: start; }
.ai7-libtile img { display: block; width: 100%; aspect-ratio: 4 / 5; object-fit: cover; }
.ai7-libtile .m { padding: 10px; display: grid; gap: 8px; font-size: 13px; }
.ai7-libtile > .btn { margin: 0 10px 10px; }
.ai7-tags { display: flex; flex-wrap: wrap; gap: 4px; }
.ai7-tags span { font-size: 11.5px; padding: 2px 7px; border-radius: 6px; background: color-mix(in oklab, var(--ink) 5%, var(--surface)); color: var(--muted); }
.ai7-lib .l7-lib-tools { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin-bottom: 12px; }
@media (max-width: 640px) { .ai7-side, .ai7-side.three { grid-template-columns: minmax(0, 1fr); } }
`;
