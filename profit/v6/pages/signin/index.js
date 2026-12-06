/* The sign in page (a port of v5 pages/_signin.js, cut to the MVP). One column:
     Google's own button (popup), the main way in and the only one for the team;
     "Email me a sign in link" for invited clients, then a "Check your inbox" state with Resend;
     an invite (?invite=<token>): "<Name>, make your login", the brands, Google, "Email me a code" and a 6 digit field,
     or "Email me a sign-in link" to the invite's own address (the invite email names that button).
   Every request is a named write in model.js (write.js). After a sign in the same address reloads (app.js onDone).
   Sample mode sends nothing and does not load Google's script. app.js draws this outside the shell and the router. */

import { h, swap, svgNode, field, button, addStyles } from '../../kit.js';
import { mark, brandMark } from '../../icons.js';
import { APP_NAME, APP_WORD, ORG_NAME, ORG_SHORT, GOOGLE_CLIENT_ID, GOOGLE_SCRIPT, SIGNIN_LINK_MIN } from '../../config.js';
import { googleSignIn, emailLink, sendCode, verifyCode, LEDE } from './model.js';
import { isV7 } from '../../look.js';

const CSS = `
.si{min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px 16px;box-sizing:border-box;
  background:radial-gradient(70% 60% at 50% 0%,var(--glow-a,rgba(255,138,31,.12)),transparent 70%)}
.si-card{width:100%;max-width:420px;min-width:0;padding:32px;border-radius:var(--r-card);background:var(--surface);box-sizing:border-box;box-shadow:var(--sh-2);overflow-wrap:anywhere}
.si-logo{display:inline-flex;align-items:center;gap:var(--sp-2);color:var(--ink);text-decoration:none;margin-bottom:var(--sp-6)}
.si-logo b{font:600 20px/1 var(--display,var(--sans))}
.si h1{margin:0 0 var(--sp-2);font:600 var(--fs-24)/var(--lh-32) var(--display,var(--sans));color:var(--ink)}
.si .lede{margin:0 0 var(--sp-6);font-size:var(--fs-14);line-height:var(--lh-20);color:var(--muted)}
.si .lede b{color:var(--ink);font-weight:600}
.si-stack{display:grid;gap:var(--sp-3)}
.si-stack .field{max-width:none}
.si-stack .btn{width:100%;height:44px}
.si-gslot{display:none;justify-content:center;align-items:center;min-height:44px}
.si-or{display:flex;align-items:center;gap:var(--sp-3);margin:var(--sp-2) 0;font-size:var(--fs-12);color:var(--faint)}
.si-or::before,.si-or::after{content:'';flex:1;height:1px;background:var(--line)}
.si-note{margin:0;font-size:var(--fs-13);line-height:var(--lh-20);color:var(--muted)}
.si-line{min-height:20px;margin:var(--sp-3) 0 0;font-size:var(--fs-13);line-height:var(--lh-20);color:var(--muted)}
.si-line.good{color:var(--good)}
.si-line.bad{color:var(--bad);font-weight:600}
.si-msg{margin:0 0 var(--sp-4);padding:var(--sp-2) var(--sp-3);border-radius:var(--r-chip);background:var(--warn-bg);color:var(--ink);font-size:var(--fs-13);line-height:var(--lh-20)}
.si-inbox{display:grid;gap:var(--sp-3);padding:var(--sp-4);border-radius:var(--r-chip);background:var(--surface-2)}
.si-inbox h2{margin:0;font-size:var(--fs-16);line-height:var(--lh-24);color:var(--ink)}
.si-code{height:52px;text-align:center;font:600 24px/1 var(--sans);letter-spacing:.4em;font-variant-numeric:tabular-nums}
.si-foot{display:flex;justify-content:space-between;gap:var(--sp-3);margin-top:var(--sp-6);font-size:var(--fs-12);color:var(--faint)}
.si-foot a{color:var(--muted)}
@media (max-width:480px){.si-card{padding:24px 20px}}
`;

/* Google's script, once. Rejects when it cannot load. */
let gsi = null;

/** WRITES-26: the words after auth.code. A second ask inside a minute sends nothing ({ wait: true }): say so. */
export function codeWords(r, email) {
  const to = (r && r.to) || email || 'your email';
  if (r && r.sample) return NOT_SENT + ' Type any 6 digits.';
  if (r && r.wait) return `We sent a code to ${to} less than a minute ago. Use that one, or ask again in a minute.`;
  return `We sent a 6 digit code to ${to}. It works for 10 minutes. Check spam if it is not there in a minute.`;
}

function loadGoogle() {
  const ready = () => !!(window.google && window.google.accounts && window.google.accounts.id);
  if (ready()) return Promise.resolve();
  if (!gsi) {
    gsi = new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = GOOGLE_SCRIPT; el.async = true;
      el.onload = () => (ready() ? resolve() : reject(new Error('blocked')));
      el.onerror = () => reject(new Error('blocked'));
      setTimeout(() => reject(new Error('slow')), 8000);
      document.head.append(el);
    });
    gsi.catch(() => { gsi = null; });
  }
  return gsi;
}

/** The new look on the sign in page: the person's pick (look.js), or the first paint's (index.html reads the saved copy;
    the sign in page draws before app.js applies the look, so the copy is all a signed out browser has). */
export function signinV7() {
  try { return isV7() || (typeof document !== 'undefined' && document.documentElement.dataset.look === 'v7'); } catch { return false; }
}

const firstName = n => String(n || '').trim().split(/\s+/)[0];
const NOT_SENT = 'Sample mode. Nothing was sent.';

export default {
  title: 'Sign in',
  /* ctx: { message, sample, invite, onDone }. onDone runs once the session is stored (app.js reloads the address). */
  render(el, ctx = {}) {
    /* the new look: its styles and glow panel (signin7.js), then the same page; the old look if that file cannot load */
    if (signinV7()) return import('./signin7.js').then(V => draw(el, ctx, V), () => draw(el, ctx, null));
    return draw(el, ctx, null);
  },
};

/* V: the new look's module (signin7.js), or null for the old look. Every flow and write is the same in both. */
function draw(el, ctx = {}, V = null) {
  addStyles('lx6-signin', CSS);
  if (V) { addStyles('lx6-signin7', V.CSS); try { document.documentElement.dataset.look = 'v7'; } catch {} }
  const sample = !!ctx.sample;
  const inv = ctx.invite && ctx.invite.ok ? ctx.invite : null;
  const done = () => (ctx.onDone ? ctx.onDone() : location.reload());

  /* one line under the buttons: what is happening, and what went wrong (the server's own words) */
  const line = h('p', { class: 'si-line', role: 'status', 'aria-live': 'polite' });
  function say(text, tone) {
    line.textContent = text || '';
    line.className = 'si-line' + (tone ? ' ' + tone : '');
    line.setAttribute('role', tone === 'bad' ? 'alert' : 'status');
  }

  let busy = false;
  const busyParts = [];
  function working(on) {
    busy = on;
    busyParts.forEach(n => { if (n.tagName === 'INPUT') n.disabled = on; else if (on) n.setAttribute('aria-disabled', 'true'); else n.removeAttribute('aria-disabled'); });
    gSlot.style.pointerEvents = on ? 'none' : '';
    gSlot.style.opacity = on ? '.55' : '';
  }
  const track = n => { busyParts.push(n); return n; };

  /* ---------- Google ---------- */
  let gState = sample ? 'sample' : 'loading';
  const gBtn = track(button('Continue with Google', { kind: 'primary', onClick: () => googleClick() }));
  gBtn.prepend(svgNode(brandMark('google', 18)));
  const gSlot = h('div', { class: 'si-gslot' });
  async function googleAnswer(resp) {
    if (busy) return;
    if (!resp || !resp.credential) return say('Google did not finish. Try again.', 'bad');
    working(true); say('Signing you in.');
    try { await googleSignIn(resp.credential, inv ? inv.token : ''); done(); }
    catch (e) {
      const who = /^(\S+@\S+) has no /.exec((e && e.message) || '');
      say(who ? `${who[1]} is not invited to ${APP_NAME}. Use your invite link, sign in with the invited email, or ask ${ORG_SHORT} to invite this one.` : e.message, 'bad');
      working(false);
    }
  }
  function drawGoogle() {
    if (!gSlot.isConnected) return;
    const w = Math.max(200, Math.min(400, Math.round(gSlot.parentNode.offsetWidth) || 356));
    try {
      window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: googleAnswer, ux_mode: 'popup', context: 'signin' });
      window.google.accounts.id.renderButton(gSlot, { type: 'standard', theme: 'filled_black', size: 'large', shape: V ? V.GOOGLE_SHAPE : 'rectangular', text: 'continue_with', logo_alignment: 'center', width: w });
    } catch { gState = 'failed'; return; }
    if (!gSlot.firstChild) { gState = 'failed'; return; }
    gSlot.style.display = 'flex';
    gBtn.style.display = 'none';
    gState = 'ready';
  }
  function startGoogle() {
    gState = 'loading';
    loadGoogle().then(drawGoogle).catch(() => { gState = 'failed'; });
  }
  /* our own button is on screen only while Google's is not */
  function googleClick() {
    if (busy) return;
    if (sample) return say(NOT_SENT + ' Google signs you in on the real page.', 'good');
    if (gState === 'failed') { say('Google\'s button did not load. Try again.', 'bad'); startGoogle(); return; }
    say('Google is still loading. Try again in a moment.');
  }

  /* ---------- the emailed link (no invite) ---------- */
  const email = inv ? null : field({ label: 'Email', type: 'email', name: 'email', placeholder: 'you@example.com', autocomplete: 'email', inputmode: 'email',
    hint: 'For invited clients. No password: we email you a sign in link.' });
  const emailInput = email ? track(email.querySelector('input')) : null;
  const linkBtn = inv ? null : track(button('Email me a sign-in link', { kind: 'secondary', type: 'submit', iconRight: 'arrow' }));
  let sentAt = 0;
  const linkPart = h('div', { class: 'si-stack' }, email, linkBtn);
  async function sendLink() {
    if (busy) return;
    const to = emailInput.value.trim();
    working(true); say('Sending your link.');
    try {
      const r = await emailLink({ email: to });
      sentAt = Date.now();
      say(r.sample ? NOT_SENT : '', 'good');
      inbox(r.to || to);
    } catch (e) { say(e.message, 'bad'); if (/Type your email/.test(e.message)) emailInput.focus(); }
    working(false);
  }
  function inbox(to) {
    const resend = button('Resend', { kind: 'secondary', onClick: () => {
      if (Date.now() - sentAt < 60e3) return say('Wait a minute before asking for a new link.', 'bad');
      sendLink();
    } });
    const other = button('Use another email', { kind: 'ghost', onClick: () => { swap(linkPart, email, linkBtn); say(''); emailInput.focus(); } });
    swap(linkPart, h('div', { class: 'si-inbox', role: 'status' },
      h('h2', null, 'Check your inbox'),
      h('p', { class: 'si-note' }, `If ${to} has a ${APP_NAME} login, a sign in link is on its way. Open it on this device within ${SIGNIN_LINK_MIN} minutes. Check spam if it is not there in a minute.`),
      resend, other));
  }

  /* ---------- the invite's 6 digit code ---------- */
  let codeInput = null;
  const codeBtn = inv ? track(button('Email me a code', { kind: 'secondary', type: 'submit', iconRight: 'arrow' })) : null;
  const codePart = inv ? h('div', { class: 'si-stack' }, codeBtn) : null;
  async function askCode() {
    if (busy) return;
    if (!codeInput) {
      const f = field({ label: 'Your 6 digit code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 6, pattern: '[0-9]*', name: 'code' });
      codeInput = track(f.querySelector('input'));
      codeInput.classList.add('si-code');
      codeInput.addEventListener('input', () => { codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 6); if (codeInput.value.length === 6) check(); });
      const again = button('Send a new code', { kind: 'ghost', onClick: () => {
        if (Date.now() - sentAt < 60e3) return say('Wait a minute before asking for a new code.', 'bad');
        askCode();
      } });
      swap(codePart, f, track(button('Sign in', { kind: 'primary', type: 'submit' })), again);
    }
    working(true); say('Sending your code.');
    try {
      const r = await sendCode(inv.token);
      sentAt = Date.now();
      say(codeWords(r, inv.email), 'good');
    } catch (e) { say(e.message, 'bad'); }
    working(false);
    codeInput.focus();
  }
  async function check() {
    if (busy) return;
    working(true); say('Checking your code.');
    try {
      const r = await verifyCode(inv.token, codeInput.value);
      if (r.sample) { say(NOT_SENT, 'good'); working(false); return; }
      done();
    } catch (e) { say(e.message, 'bad'); working(false); codeInput.value = ''; codeInput.focus(); }
  }

  /* ---------- the invite's emailed link (the invite email tells people to press this) ---------- */
  const inviteLinkBtn = inv ? track(button('Email me a sign-in link', { kind: 'ghost', onClick: () => inviteLink() })) : null;
  async function inviteLink() {
    if (busy) return;
    if (Date.now() - linkAt < 60e3) return say('Wait a minute before asking for a new link.', 'bad');
    working(true); say('Sending your link.');
    try {
      const r = await emailLink({ invite: inv.token });
      linkAt = Date.now();
      say(r.sample ? NOT_SENT : `We sent a sign in link to ${r.to || inv.email || 'your email'}. Open it on this device within ${SIGNIN_LINK_MIN} minutes. Check spam if it is not there in a minute.`, 'good');
    } catch (e) { say(e.message, 'bad'); }
    working(false);
  }
  let linkAt = 0;

  /* ---------- the page ---------- */
  const or = () => h('div', { class: 'si-or' }, 'or');
  const form = h('form', { novalidate: true, 'aria-label': 'Sign in' },
    h('h1', null, inv ? (inv.name ? firstName(inv.name) + ', make your login' : 'Make your login') : 'Sign in to ' + APP_NAME),
    h('p', { class: 'lede' + (V && !inv ? ' plain' : '') }, inv
      ? ['for ' + APP_NAME + ' at ', h('b', null, (inv.brands || []).join(', ') || 'your brand'), '. Use Google, or we email you a 6 digit code or a sign in link. No password.']
      : LEDE),
    ctx.message ? h('p', { class: 'si-msg', role: 'alert' }, ctx.message) : null,
    h('div', { class: 'si-stack' }, gBtn, gSlot, inv ? null : h('p', { class: 'si-note' }, `The ${ORG_SHORT} team signs in with Google.`)),
    or(),
    inv ? codePart : linkPart,
    inv ? h('div', { class: 'si-stack', style: { marginTop: 'var(--sp-2)' } }, inviteLinkBtn) : null,
    line);
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!inv) return sendLink();
    if (!codeInput) return askCode();
    if (codeInput.value.length === 6) check(); else say('Type the 6 digit code from the email.', 'bad');
  });

  const card = h('div', { class: 'si-card' },
    h('a', { class: 'si-logo', href: './' + (sample ? '?sample=1' : ''), 'aria-label': APP_NAME }, svgNode(mark(30)), h('b', null, APP_WORD)),
    form,
    h('div', { class: 'si-foot' }, h('span', null, 'by ' + ORG_NAME), h('a', { href: '../../privacy/' }, 'Privacy')));
  swap(el, V
    ? h('main', { class: 'si si7 l7' }, V.side(), h('div', { class: 'si7-pane' }, card, V.under()))
    : h('main', { class: 'si' }, card));

  if (!sample) startGoogle();
}
