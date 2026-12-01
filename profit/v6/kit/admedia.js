/* Ad media that plays (Cole 11-30: "video ads do not play"). ONE part for every place an ad shows its picture:
   the ad card (Reports Best ads, the design sheet), the ad sheet, Home's Top ads, table thumbs and the Ads page
   panel. A video plays where it sits, the way the current app does it; a still image keeps what it did before.

     mediaBox(ad, size)   the card's picture: the thumbnail is the poster, a video gets the play mark, a click plays
                          it in place (an inline <video controls playsinline>), the X puts the picture back
     playAd(ad)           the same player over the page (rows too small to play in: Home, tables, small cards)
     videoSources(ad, io) the order a video's file is tried in (pure, for tests):
                            1. ad.videoUrl, when the ad already carries one (the design sheet)
                            2. GET /api/ad-video?ad=<id> on account-health: its `src` (Meta's signed mp4)
                            3. GET /api/ad-original?ad=<id>: the full size still, said as such
                          When none answers (or the file will not play), the box says "Video could not load".
   Reads go through data.js (GET only). Nothing here writes. */

import { h, ic, swap } from '../kit.js';
import { lightbox } from './overlay.js';
import { adVideo, adOriginal } from '../data.js';

export const isVideo = ad => !!ad && ad.mediaType === 'video';
const FORMAT = { video: 'Video', image: 'Image', carousel: 'Carousel' };
const IO = { adVideo, adOriginal };

/** The sources for one video ad, in order: [{ kind: 'video'|'still', from, get: async () => url|null }]. */
export function videoSources(ad, io = IO) {
  const out = [];
  if (!ad) return out;
  if (ad.videoUrl) out.push({ kind: 'video', from: 'ad', get: async () => ad.videoUrl });
  if (ad.id) {
    out.push({ kind: 'video', from: 'ad-video', get: async () => { const r = await io.adVideo(ad.id); return (typeof r === 'string' ? r : r && r.src) || null; } });
    out.push({ kind: 'still', from: 'ad-original', get: async () => (await io.adOriginal(ad.id)) || null });
  }
  return out;
}

/** The first source from `start` that gives a url: { kind, from, url, index } or { kind: 'none' }. A source that
    throws or answers empty is skipped. */
export async function resolveMedia(ad, { io = IO, start = 0 } = {}) {
  const list = videoSources(ad, io);
  for (let i = start; i < list.length; i++) {
    let url = null;
    try { url = await list[i].get(); } catch { url = null; }
    if (url) return { kind: list[i].kind, from: list[i].from, url, index: i };
  }
  return { kind: 'none' };
}

/* never two players at once */
let stopCurrent = null;
const stopOthers = stop => { if (stopCurrent && stopCurrent !== stop) stopCurrent(true); stopCurrent = stop; };
/** stopAdMedia(): stop whatever video is playing and put its picture back (the router calls it on a page change). */
export const stopAdMedia = () => { if (stopCurrent) stopCurrent(true); };
function hush(v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch {} }

/** videoPlayer(ad, { io, onClose }): the playing frame. Starts loading at once; falls through the sources when a
    file will not play; ends on "Video could not load", never a broken frame. */
export function videoPlayer(ad, { io = IO, onClose } = {}) {
  const frame = h('div', { class: 'ad-frame', role: 'group', 'aria-label': 'Video: ' + (ad.name || 'ad') });
  const stage = h('div', { class: 'ad-fst' });
  frame.append(stage);
  if (onClose) {
    const x = h('button', { type: 'button', class: 'ad-close', 'aria-label': 'Stop the video' }, ic('close'));
    x.addEventListener('click', e => { e.stopPropagation(); stop(); onClose(); });
    frame.append(x);
  }
  /* clicks and keys inside the player stay in the player (the card behind opens the ad sheet). Escape stops an
     inline video; over the page the lightbox's own Escape closes it. */
  frame.addEventListener('click', e => e.stopPropagation());
  frame.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (onClose) { e.stopPropagation(); stop(); onClose(); } return; }
    e.stopPropagation();
  });
  let video = null, alive = true;
  /* byOther: another video started or the page changed: the picture goes back, focus stays where it is */
  function stop(byOther) {
    if (!alive) return;
    alive = false; if (video) hush(video); if (stopCurrent === stop) stopCurrent = null;
    if (byOther && onClose) onClose(true);
  }
  frame._stop = stop;
  stopOthers(stop);
  const failed = () => swap(stage, h('div', { class: 'ad-fmsg', role: 'status' }, ic('video'), h('span', null, 'Video could not load')));
  async function from(start) {
    swap(stage, ad.thumb ? adImg(ad.thumb, { class: 'ad-fposter', loading: 'eager' }, null) : null, h('span', { class: 'ad-fload', role: 'status' }, 'Loading video'));
    const r = await resolveMedia(ad, { io, start });
    if (!alive) return;
    /* the card was redrawn away while the file was read: never play sound from a box nobody sees */
    if (frame.isConnected === false) { stop(); return; }
    if (r.kind === 'video') {
      video = h('video', { src: r.url, poster: ad.thumb || null, controls: true, playsinline: true, autoplay: true, preload: 'metadata', 'aria-label': ad.name || 'Video ad' });
      video.playsInline = true;
      /* an expired or unplayable file: the next source, never a broken frame */
      video.addEventListener('error', () => {
        if (!alive) return;
        if (frame.isConnected === false) { stop(); return; }
        hush(video); video = null; from(r.index + 1);
      }, { once: true });
      swap(stage, video);
      /* the read broke the click's gesture chain, so ask to play; the controls take over if the browser says no */
      try { const p = video.play(); if (p && p.catch) p.catch(() => {}); } catch {}
      return;
    }
    if (r.kind === 'still') {
      const img = h('img', { class: 'ad-fstill', src: r.url, alt: 'Still from ' + (ad.name || 'the ad') });
      img.addEventListener('error', () => { if (alive) failed(); }, { once: true });
      swap(stage, img, h('span', { class: 'ad-fnote' }, 'Video could not load. This is the still.'));
      return;
    }
    failed();
  }
  from(0);
  return frame;
}

/** playAd(ad): the player over the page (Esc or X closes; closing stops the file). */
export function playAd(ad, { io = IO } = {}) {
  const node = videoPlayer(ad, { io });
  const box = lightbox([{ node, name: ad.name }], { onClose: () => node._stop && node._stop() });
  return box;
}

/** adImg(src, attrs, fallback): every ad picture in the app. A picture that does not load (an expired link, a
    removed creative) is swapped for fallback() (default: the plain image box), never left as a broken image.
    attrs go on the <img> (alt, class, width, height, loading). Returns the fallback when there is no src. */
export const phBox = (kind = 'image') => h('span', { class: 'ph', 'aria-hidden': 'true' }, ic(kind));
export function adImg(src, attrs = {}, fallback = () => phBox()) {
  if (!src) return fallback ? fallback() : null;
  const img = h('img', { alt: '', loading: 'lazy', ...attrs, src });
  img.addEventListener('error', () => { const f = fallback ? fallback() : null; const p = img.parentNode; if (f) img.replaceWith(f); else img.remove(); if (p && p.classList) p.classList.add('img-failed'); }, { once: true });
  return img;
}

/** mediaBox(ad, size, { onImage, io }): the card's picture. size 'sm' plays over the page, 'md' and 'lg' in place.
    Returns the box with .play() (what Enter and Space on the card call). onImage: what a click on a still does. */
export function mediaBox(ad, size = 'md', { onImage, io = IO } = {}) {
  const vid = isVideo(ad);
  const ph = () => h('span', { class: 'ph' }, ic(vid ? 'video' : ad.mediaType === 'carousel' ? 'carousel' : 'image'), size !== 'sm' && h('span', null, 'No preview'));
  const img = adImg(ad.thumb, { width: size === 'sm' ? 48 : 320, height: size === 'sm' ? 60 : 400 }, ph);
  const btn = h('button', { type: 'button', class: 'ad-thb', 'aria-label': (vid ? 'Play ' : 'View ') + (ad.name || 'the ad') }, img,
    size !== 'sm' && ad.mediaType && h('span', { class: 'ad-fmt' }, FORMAT[ad.mediaType] || ad.mediaType),
    vid && h('span', { class: 'ad-play', 'aria-hidden': 'true' }, ic('play')));
  const box = h('div', { class: 'ad-th' + (vid ? ' vid' : '') }, btn);
  const inline = vid && size !== 'sm';
  const play = () => {
    if (!vid) return onImage && onImage(ad);
    if (!inline) return playAd(ad, { io });
    if (box.classList.contains('playing')) return;
    box.classList.add('playing');
    const frame = videoPlayer(ad, { io, onClose: byOther => { box.classList.remove('playing'); swap(box, btn); if (!byOther) try { btn.focus({ preventScroll: true }); } catch {} } });
    swap(box, frame);
    const v = frame.querySelector && frame.querySelector('.ad-close');
    if (v && v.focus) try { v.focus({ preventScroll: true }); } catch {}
  };
  btn.addEventListener('click', e => { e.stopPropagation(); play(); });
  box.play = play;
  return box;
}

/** playThumb(ad, child, cls): a small picture (Home's Top ads, a table row). A video becomes a button with the play
    mark that plays over the page; anything else stays the plain picture it was. */
export function playThumb(ad, child, cls) {
  if (!isVideo(ad)) return h('span', { class: cls }, child);
  const b = h('button', { type: 'button', class: cls + ' ad-pth', 'aria-label': 'Play ' + (ad.name || 'the video') }, child, h('span', { class: 'ad-play sm', 'aria-hidden': 'true' }, ic('play')));
  b.addEventListener('click', e => { e.stopPropagation(); playAd(ad); });
  return b;
}
