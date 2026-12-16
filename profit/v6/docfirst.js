/* A link to a document opens the document first (Cole, 2026-12-16: "it took a really long time to load").
   index.html runs this before app.js. When the address is Reports > Documents with ?doc=, the page is read and drawn
   right away: it has its own public link, so it does not wait for the sign in check, the brands, the settings or the
   menu. Nobody signed in = nothing here, the sign in page comes first. Every other address: nothing happens. */
import { LS, SAMPLE, token, preview, previewEnded } from './config.js';
import { setUser, settingNow } from './data.js';
import { docOfHash, openFirst } from './kit/docview.js';

if (docOfHash(location.hash) && (SAMPLE || (!previewEnded() && token()))) {
  let email = ''; try { email = localStorage.getItem(LS.email) || ''; } catch {}
  if (!SAMPLE) setUser((preview() || {}).email || email || 't:' + token().slice(-16));
  /* the menu's width as this person left it (shell.js railOpenFrom), so nothing moves when it arrives */
  let saved = null; try { saved = settingNow('rail', null); } catch {}
  openFirst({ rail: saved === 'open' || saved === 'icons' ? saved : innerWidth >= 1100 ? 'open' : 'icons' });
}
