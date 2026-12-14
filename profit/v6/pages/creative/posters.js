/* Video posters in the new look (2026-12-13, same rule as the current app's prodsheet.js): a review grid shows a
   video as its poster frame and loads the video only when it is opened, so every video needs a poster. A Worker
   cannot read video, so the browser makes the frame and sends it (prod.poster, team only).
     posterFor(src)            a JPEG Blob of a frame about 600 wide (src = a File / Blob, or a URL that allows
                               cross-origin reads, which the signed /api/production/f/ links do); null when it cannot.
     posterAfterUpload(file, answer, send)
                               after a version upload: the poster from the file just sent, for the stored file id.
     fillPosters(files, send)  a card the team opened: posters for its videos that have none yet (12 at a time, each
                               file tried once per page). Best effort everywhere: a failure leaves the play tile. */

const TRIED = new Set();
const isVideo = f => !!(f && (f.video || /^video\//.test(String(f.mime || f.type || ''))));

export function posterFor(src, at = 0.5) {
  if (typeof document === 'undefined' || !src) return Promise.resolve(null);
  return new Promise(res => {
    const v = document.createElement('video'), own = typeof src !== 'string', url = own ? URL.createObjectURL(src) : src;
    let done = false;
    const end = b => {
      if (done) return; done = true; clearTimeout(t);
      v.removeAttribute('src'); v.load();
      if (own) URL.revokeObjectURL(url);
      res(b);
    };
    const t = setTimeout(() => end(null), 20000);
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    if (!own) v.crossOrigin = 'anonymous';
    v.onloadedmetadata = () => { v.currentTime = Math.min(at, Math.max(0, (v.duration || 1) - 0.1)); };
    v.onseeked = () => {
      try {
        const w = Math.min(600, v.videoWidth || 600), h = Math.round(w * (v.videoHeight || 1) / (v.videoWidth || 1));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(v, 0, 0, w, h);
        c.toBlob(b => end(b && b.size ? b : null), 'image/jpeg', 0.82);
      } catch { end(null); }
    };
    v.onerror = () => end(null);
    v.src = url;
  });
}

async function post(send, fid, blob) {
  if (!blob || !fid) return false;
  try { await send('prod.poster', { file: blob, query: { file: fid } }); return true; } catch { return false; }
}

export async function posterAfterUpload(file, answer, send) {
  const f = answer && answer.file;
  if (!f || !f.id || !isVideo(f) || f.thumb) return false;
  TRIED.add(f.id);
  return post(send, f.id, await posterFor(file).catch(() => null));
}

export async function fillPosters(files, send) {
  let n = 0;
  const need = (files || []).filter(f => f && f.id && f.kind === 'version' && isVideo(f) && !f.thumb && f.url && !TRIED.has(f.id)).slice(0, 12);
  for (const f of need) {
    TRIED.add(f.id);
    if (await post(send, f.id, await posterFor(f.url).catch(() => null))) n++;
  }
  return n;
}

/** Tests: forget which files were tried. */
export function resetPosters() { TRIED.clear(); }
