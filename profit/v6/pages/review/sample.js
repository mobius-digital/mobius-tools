/* The review link's sample world (review.html?sample=1): a Northlake Golf card with two AI pictures waiting, one
   approved, and four ads for the client's OK, two of them carousels or videos. No network: the pictures are drawn
   here as small SVG blocks, and sampleWrite answers the three review writes by changing this in-memory card, so the
   page reads back what was pressed the way the worker would. Nothing here is real. */

const art = (label, bg, ink = '#FFFFFF') => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000"><rect width="800" height="1000" fill="${bg}"/>` +
  `<circle cx="600" cy="220" r="150" fill="${ink}" opacity=".12"/><rect x="80" y="640" width="440" height="36" rx="18" fill="${ink}" opacity=".35"/>` +
  `<text x="80" y="590" font-family="Helvetica, Arial, sans-serif" font-size="68" font-weight="700" fill="${ink}">${label}</text></svg>`);

const file = (id, ad, version, label, bg, at, extra = {}) => {
  const src = art(label, bg);
  return { id, kind: 'version', ad, version, name: label + '.png', mime: 'image/png', by: 'Avery', created_at: at, url: src, thumb: src, view: src, download: src, video: false, plays: true, ...extra };
};

export const SAMPLE_TOKEN = 'sample';

export function sampleDoc() {
  const files = [
    file('f_212_1_v1', '212-1', 1, 'Gift guide v1', '#9A5B2E', '2026-12-10 15:02:00'),
    file('f_212_1_v2', '212-1', 2, 'Gift guide v2', '#B8642A', '2026-12-12 09:40:00'),
    file('f_212_2_v1', '212-2', 1, 'Putter for him', '#28513F', '2026-12-12 09:41:00'),
    file('f_212_3_c1', '212-3', 1, 'Card 1 of 3', '#2E4A7A', '2026-12-12 09:42:00'),
    file('f_212_3_c2', '212-3', 1, 'Card 2 of 3', '#38598F', '2026-12-12 09:42:10'),
    file('f_212_3_c3', '212-3', 1, 'Card 3 of 3', '#4268A4', '2026-12-12 09:42:20'),
    file('f_212_4_v1', '212-4', 1, 'Order by Dec 17', '#5B3A6E', '2026-12-12 09:43:00'),
  ];
  const pic = (id, scene, status, extra = {}) => {
    const src = art(scene, extra.bg || '#6E5A44');
    return { id, scene, product: 'Carry bag', status, label: '', note: extra.note || '', decided_by: extra.by || null, decided_at: extra.at || null, sent_at: '2026-12-12 10:00:00',
      file: { id: 'pf_' + id, name: scene + '.png', mime: 'image/png', url: src, thumb: src, view: src, download: src, by: 'Avery', at: '2026-12-12 10:00:00' }, file4k: null };
  };
  return {
    card: { id: 'card_sample_212', act_id: 'brand_northlake_golf', brand: 'Northlake Golf', num: '212', title: 'Holiday gift guide', board: 'review',
      owner: 'Team', due: '2026-12-15', launch_on: '2026-12-18', needs_client: 'ad', client_sent_at: '2026-12-12 10:00:00', client_due: '2026-12-15' },
    brief: { v: 1, format: 'Static', sizes: ['4:5'], blank: false,
      html: '<h2>The test</h2><p><strong>Angle:</strong> The gift he would never buy himself</p><p><strong>Offer:</strong> Order by Dec 17 for Christmas</p>' +
        '<h2>Copy</h2><p><strong>Headline:</strong> The gift he keeps</p><ul><li>One clean product shot</li><li>The order by date on the picture</li></ul>' +
        '<p><span data-ph>Write the landing page here</span></p><p><br></p><p>Inspo: <a href="https://example.com/inspo">example.com/inspo</a></p>' },
    files,
    comments: [
      { id: 'c1', who: 'Avery', role: 'team', body: 'Second pass: warmer light, the bag is bigger.', kind: 'comment', file_id: 'f_212_1_v2', shape: null, at: null, fixed: false, created_at: '2026-12-12 09:45:00', parent_id: null },
      { id: 'c2', who: 'Team', role: 'team', body: 'Avery uploaded 4 ads.', kind: 'system', file_id: null, shape: null, at: null, fixed: false, created_at: '2026-12-12 09:43:30', parent_id: null },
    ],
    ads: [
      { ad: '212-1', file_id: 'f_212_1_v2', version: 2, versions: 2, status: 'review', by: null, at: null, open: 1, notes: 1, created_at: '2026-12-10 15:02:00' },
      { ad: '212-2', file_id: 'f_212_2_v1', version: 1, versions: 1, status: 'approved', by: 'Jordan', at: '2026-12-12 11:20:00', open: 0, notes: 0, created_at: '2026-12-12 09:41:00' },
      { ad: '212-3', file_id: 'f_212_3_c1', version: 1, versions: 1, status: 'review', by: null, at: null, open: 0, notes: 0, carousel: true,
        cards: [{ k: 1, file_id: 'f_212_3_c1' }, { k: 2, file_id: 'f_212_3_c2' }, { k: 3, file_id: 'f_212_3_c3' }], created_at: '2026-12-12 09:42:00' },
      { ad: '212-4', file_id: 'f_212_4_v1', version: 1, versions: 1, status: 'changes', by: 'Jordan', at: '2026-12-12 11:22:00', open: 0, notes: 0, created_at: '2026-12-12 09:43:00' },
    ],
    pics: [
      pic('p1', 'On the cart', 'client', { bg: '#55704A' }),
      pic('p2', 'Under the tree', 'client', { bg: '#7A3B32' }),
      pic('p3', 'Flat lay', 'approved', { bg: '#8A7350', by: 'Jordan', at: '2026-12-12 11:00:00' }),
    ],
  };
}

const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

/** The writer for sample mode (write.js setWriter): changes `doc` the way the worker would and answers like it. */
export function sampleWrite(doc) {
  return async (name, body) => {
    await new Promise(r => setTimeout(r, 250));
    if (name === 'review.decide') {
      const a = doc.ads.find(x => x.file_id === body.file_id || (x.cards || []).some(c => c.file_id === body.file_id));
      if (!a) throw Object.assign(new Error('That ad is not on this card.'), { status: 404 });
      if (body.reset) Object.assign(a, { status: 'review', by: null, at: null });
      else Object.assign(a, { status: body.ok ? 'approved' : 'changes', by: body.name, at: now() });
      if (!body.ok && !body.reset && body.body) doc.comments.push({ id: 'c' + (doc.comments.length + 1), who: body.name, role: 'client', body: body.body, kind: 'comment', file_id: body.file_id, shape: null, at: null, fixed: false, created_at: now(), parent_id: null });
      return { ok: true, ads: doc.ads, all_approved: doc.ads.every(x => x.status === 'approved') };
    }
    if (name === 'review.pic') {
      const p = doc.pics.find(x => x.id === body.pic_id);
      if (!p) throw Object.assign(new Error('That picture is not on this card.'), { status: 404 });
      Object.assign(p, { status: body.verdict === 'approve' ? 'approved' : body.verdict, note: body.note || '', decided_by: body.name, decided_at: now() });
      return { ok: true };
    }
    if (name === 'review.note') {
      const c = { id: 'c' + (doc.comments.length + 1), who: body.name, role: 'client', mine: true, body: body.body, kind: 'comment', file_id: body.file_id, shape: body.shape || null, at: body.at == null ? null : body.at,
        fixed: false, created_at: now(), parent_id: body.parent_id || null };
      doc.comments.push(c);
      const a = doc.ads.find(x => x.file_id === body.file_id);
      if (a) a.notes = (a.notes || 0) + 1;
      return { ok: true, ...c };
    }
    return { ok: true, sample: true };
  };
}
