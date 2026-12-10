/* The monthly deck as a PowerPoint file (.pptx), made in the browser with no library (Hiro game plan step 10).
   A .pptx is a zip of XML files; this writes the smallest set PowerPoint, Keynote and Google Slides open: one master,
   one blank layout, one theme, a notes master, then a slide and a notes page per slide (the speaker notes the team
   edits in the app). Entries are stored, not compressed, the same way Brand > Voice zips a skill (profit/brand.js
   zipBlob). Pure: pptxFiles(deck) and zipBytes(files) run in node (tests/deck.mjs); pptxBlob is the browser part.
     deck = { brand, title, sub, slides: [{ key, title, lines: [text | { label, value, note }], big, notes }] }
   The look: white slides, ink text, an ember orange bar and the brand name on every slide. */

import { APP_NAME } from '../../config.js';

export const EMBER = 'F26411';
const INK = '1A1D24', MUTED = '5B6270', W = 12192000, H = 6858000;
const enc = new TextEncoder();

/* text safe for XML: no control characters, the five escapes */
export const xml = s => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const rels = list => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"/>`).join('')}</Relationships>`;

/* ---------- shapes ---------- */
let SID = 2;
const run = (t, { sz = 1800, b = false, color = INK, face = '+mn-lt' } = {}) => `<a:r><a:rPr lang="en-US" sz="${sz}"${b ? ' b="1"' : ''} dirty="0"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="${face}"/></a:rPr><a:t>${xml(t)}</a:t></a:r>`;
const para = (runs, { space = 600 } = {}) => `<a:p><a:pPr><a:spcAft><a:spcPts val="${space}"/></a:spcAft></a:pPr>${runs || '<a:endParaRPr lang="en-US"/>'}</a:p>`;
function box(x, y, w, h, paras, { anchor = 't' } = {}) {
  const id = SID++;
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Text ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${anchor}"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paras}</p:txBody></p:sp>`;
}
function bar(x, y, w, h, color = EMBER) {
  const id = SID++;
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Bar ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>`;
}
const tree = shapes => `<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${shapes}</p:spTree></p:cSld>`;

/* one slide's XML: the title slide is the brand big on an ember band; the rest are a title, then lines */
export function slideXml(s, deck, i, n) {
  SID = 2;
  const M = 685800, foot = run(`${deck.brand}  ·  ${i + 1} of ${n}`, { sz: 1100, color: MUTED });
  let shapes;
  if (s.key === 'title') {
    shapes = bar(0, 0, W, H, EMBER)
      + box(M, 1600000, W - 2 * M, 1400000, para(run(deck.brand, { sz: 5400, b: true, color: 'FFFFFF', face: '+mj-lt' })), { anchor: 'b' })
      + box(M, 3150000, W - 2 * M, 1600000, para(run(s.title, { sz: 2800, color: 'FFFFFF' })) + (s.lines || []).map(l => para(run(lineText(l), { sz: 1600, color: 'FFF3EA' }), { space: 300 })).join(''));
  } else {
    const lines = (s.lines || []).slice(0, 8).map(l => (typeof l === 'string' ? para(run(l, { sz: 1800 })) : para(run(l.label + '   ', { sz: 1600, color: MUTED }) + run(l.value, { sz: 2200, b: true }) + (l.note ? run('   ' + l.note, { sz: 1400, color: MUTED }) : ''), { space: 900 }))).join('');
    shapes = bar(0, 0, W, 91440) + bar(M, 640000, 91440, 640000)
      + box(M + 228600, 600000, W - 2 * M, 720000, para(run(s.title, { sz: 3200, b: true, face: '+mj-lt' })), { anchor: 'ctr' })
      + box(M, 1650000, W - 2 * M, 4500000, lines || para(run('Nothing to show for this part.', { sz: 1800, color: MUTED })))
      + box(M, H - 520000, W - 2 * M, 300000, para(foot));
  }
  return `${HEAD}<p:sld ${NS}>${tree(shapes)}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
}
const lineText = l => (typeof l === 'string' ? l : [l.label, l.value, l.note].filter(Boolean).join(': '));

/* the speaker notes page: the slide picture placeholder and the notes text, one paragraph per line */
export function notesXml(text) {
  const ps = String(text || '').split(/\n+/).map(t => t.trim()).filter(Boolean).map(t => `<a:p><a:r><a:rPr lang="en-US" dirty="0"/><a:t>${xml(t)}</a:t></a:r></a:p>`).join('') || '<a:p><a:endParaRPr lang="en-US"/></a:p>';
  return `${HEAD}<p:notes ${NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>`
    + `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr><p:spPr/></p:sp>`
    + `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${ps}</p:txBody></p:sp>`
    + `</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`;
}

/* ---------- the fixed parts ---------- */
const THEME = name => `${HEAD}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${xml(name)}"><a:themeElements>`
  + `<a:clrScheme name="${xml(APP_NAME)}"><a:dk1><a:srgbClr val="${INK}"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="2B2F38"/></a:dk2><a:lt2><a:srgbClr val="F4F2EF"/></a:lt2>`
  + `<a:accent1><a:srgbClr val="${EMBER}"/></a:accent1><a:accent2><a:srgbClr val="FF8A3D"/></a:accent2><a:accent3><a:srgbClr val="E2540A"/></a:accent3><a:accent4><a:srgbClr val="2563EB"/></a:accent4><a:accent5><a:srgbClr val="0D9488"/></a:accent5><a:accent6><a:srgbClr val="64748B"/></a:accent6>`
  + `<a:hlink><a:srgbClr val="${EMBER}"/></a:hlink><a:folHlink><a:srgbClr val="E2540A"/></a:folHlink></a:clrScheme>`
  + `<a:fontScheme name="${xml(APP_NAME)}"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>`
  + `<a:fmtScheme name="${xml(APP_NAME)}"><a:fillStyleLst>${'<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3)}</a:fillStyleLst>`
  + `<a:lnStyleLst>${'<a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>'.repeat(3)}</a:lnStyleLst>`
  + `<a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst>`
  + `<a:bgFillStyleLst>${'<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
const EMPTY_TREE = '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>';
const CLRMAP = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
const MASTER = `${HEAD}<p:sldMaster ${NS}>${EMPTY_TREE.replace('<p:cSld>', '<p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>')}${CLRMAP}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`;
const LAYOUT = `${HEAD}<p:sldLayout ${NS} type="blank" preserve="1">${EMPTY_TREE.replace('<p:cSld>', '<p:cSld name="Blank">')}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
const NOTES_MASTER = `${HEAD}<p:notesMaster ${NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>`
  + `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg" idx="2"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="381000" y="685800"/><a:ext cx="6096000" cy="3429000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:sp>`
  + `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" sz="quarter" idx="3"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="685800" y="4343400"/><a:ext cx="5486400" cy="4114800"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`
  + `</p:spTree></p:cSld>${CLRMAP}</p:notesMaster>`;

/** Every file of the .pptx, in zip order: [{ path, text }]. */
export function pptxFiles(deck) {
  const slides = (deck.slides || []).filter(Boolean), n = slides.length;
  const files = [];
  const add = (path, text) => files.push({ path, text });
  const ov = (part, type) => `<Override PartName="/${part}" ContentType="application/vnd.openxmlformats-officedocument.${type}+xml"/>`;
  add('[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
    + ov('ppt/presentation.xml', 'presentationml.presentation.main') + ov('ppt/slideMasters/slideMaster1.xml', 'presentationml.slideMaster') + ov('ppt/slideLayouts/slideLayout1.xml', 'presentationml.slideLayout')
    + ov('ppt/notesMasters/notesMaster1.xml', 'presentationml.notesMaster') + ov('ppt/theme/theme1.xml', 'theme') + ov('ppt/theme/theme2.xml', 'theme')
    + slides.map((_, i) => ov(`ppt/slides/slide${i + 1}.xml`, 'presentationml.slide') + ov(`ppt/notesSlides/notesSlide${i + 1}.xml`, 'presentationml.notesSlide')).join('')
    + '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' + ov('docProps/app.xml', 'extended-properties') + '</Types>');
  add('_rels/.rels', rels([['rId1', 'officeDocument', 'ppt/presentation.xml'], ['rId2', 'extended-properties', 'docProps/app.xml']]).replace('</Relationships>', '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'));
  add('docProps/app.xml', `${HEAD}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>${xml(APP_NAME)}</Application><Slides>${n}</Slides><Notes>${n}</Notes></Properties>`);
  add('docProps/core.xml', `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(deck.brand + ', ' + deck.title)}</dc:title><dc:creator>${xml(APP_NAME)}</dc:creator></cp:coreProperties>`);
  add('ppt/presentation.xml', `${HEAD}<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:notesMasterIdLst><p:notesMasterId r:id="rId2"/></p:notesMasterIdLst>`
    + `<p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${10 + i}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${W}" cy="${H}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`);
  add('ppt/_rels/presentation.xml.rels', rels([['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'], ['rId2', 'notesMaster', 'notesMasters/notesMaster1.xml'], ['rId3', 'theme', 'theme/theme1.xml'], ...slides.map((_, i) => [`rId${10 + i}`, 'slide', `slides/slide${i + 1}.xml`])]));
  add('ppt/slideMasters/slideMaster1.xml', MASTER);
  add('ppt/slideMasters/_rels/slideMaster1.xml.rels', rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'theme', '../theme/theme1.xml']]));
  add('ppt/slideLayouts/slideLayout1.xml', LAYOUT);
  add('ppt/slideLayouts/_rels/slideLayout1.xml.rels', rels([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']]));
  add('ppt/notesMasters/notesMaster1.xml', NOTES_MASTER);
  add('ppt/notesMasters/_rels/notesMaster1.xml.rels', rels([['rId1', 'theme', '../theme/theme2.xml']]));
  add('ppt/theme/theme1.xml', THEME(APP_NAME));
  add('ppt/theme/theme2.xml', THEME(APP_NAME + ' notes'));
  slides.forEach((s, i) => {
    add(`ppt/slides/slide${i + 1}.xml`, slideXml(s, deck, i, n));
    add(`ppt/slides/_rels/slide${i + 1}.xml.rels`, rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'notesSlide', `../notesSlides/notesSlide${i + 1}.xml`]]));
    add(`ppt/notesSlides/notesSlide${i + 1}.xml`, notesXml(s.notes));
    add(`ppt/notesSlides/_rels/notesSlide${i + 1}.xml.rels`, rels([['rId1', 'notesMaster', '../notesMasters/notesMaster1.xml'], ['rId2', 'slide', `../slides/slide${i + 1}.xml`]]));
  });
  return files;
}

/* ---------- the zip (stored entries, UTF-8 names) ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export const crc32 = data => { let c = 0xFFFFFFFF; for (const x of data) c = CRC[(c ^ x) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
/** [{ path, text }] -> one zip as bytes. */
export function zipBytes(files) {
  const parts = [], dir = []; let off = 0;
  const put = (n, fields) => { const v = new DataView(new ArrayBuffer(n)); fields.forEach(([o, x, w]) => (w === 4 ? v.setUint32(o, x, true) : v.setUint16(o, x, true))); return new Uint8Array(v.buffer); };
  for (const f of files) {
    const name = enc.encode(f.path), data = enc.encode(f.text), c = crc32(data);
    /* DOS date 1980-01-01 (0x0021): no clock in the file */
    parts.push(put(30, [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, 0, 2], [12, 0x21, 2], [14, c, 4], [18, data.length, 4], [22, data.length, 4], [26, name.length, 2], [28, 0, 2]]), name, data);
    dir.push(put(46, [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, 0, 2], [14, 0x21, 2], [16, c, 4], [20, data.length, 4], [24, data.length, 4], [28, name.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, off, 4]]), name);
    off += 30 + name.length + data.length;
  }
  const size = dir.reduce((t, x) => t + x.length, 0);
  const end = put(22, [[0, 0x06054b50, 4], [8, files.length, 2], [10, files.length, 2], [12, size, 4], [16, off, 4]]);
  const all = [...parts, ...dir, end], out = new Uint8Array(all.reduce((t, x) => t + x.length, 0));
  let at = 0; for (const x of all) { out.set(x, at); at += x.length; }
  return out;
}
/** The browser part: the deck as a file to download. */
export const pptxBlob = deck => new Blob([zipBytes(pptxFiles(deck))], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
