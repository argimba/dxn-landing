/* ------------------------------------------------------------------
   SETTINGS
   The form is received by server/contact.php on the Pointer hosting
   (served over HTTPS at ipv4.reishiclub.eu).
------------------------------------------------------------------- */
const FORM_ENDPOINT = 'https://ipv4.reishiclub.eu/contact.php';

// Registration links: DXN eWorld for every country, with your sponsor code
// and the page opened in the visitor's language.
const SPONSOR_CODE = '828474608';
const EWORLD_REGISTER = 'https://eworld.dxn2u.com/auth/register/distributor/';
// Country -> eWorld language code
const COUNTRY_LANG = { CY: 'el', GR: 'el', DE: 'de', ES: 'es-ES', IT: 'it', PL: 'pl', HU: 'hu', RO: 'ro', CZ: 'cs' };
const EWORLD_LANGS = ['en', 'el', 'de', 'es-ES', 'it', 'pl', 'hu', 'ro', 'cs', 'sk', 'bg', 'fr', 'nl', 'pt', 'tr', 'ar'];

// Meta Pixel for the Facebook ads. Paste the Pixel ID from Meta Events Manager
// (Data sources > your pixel > Settings), e.g. '123456789012345'.
// Empty = no pixel and no cookie banner. The pixel loads only after the visitor clicks Accept.
const META_PIXEL_ID = '';

// Interface texts. The translated pages (el/, de/, ...) set window.I18N before this file.
const T = Object.assign({
  regHint: "Opens DXN eWorld, DXN's official registration site, in your language. If the sponsor code is empty, enter mine: {code}.",
  pause: 'Pause',
  play: 'Play',
  soundOn: 'Sound on',
  soundOff: 'Sound off',
  errName: 'Please enter your full name.',
  errEmail: 'Please enter a valid email address.',
  errConsent: 'Please tick the box so I can contact you.',
  notConnected: 'The form is not connected yet. Please try again later.',
  sending: 'Sending…',
  send: 'Send my details',
  okPrivacy: 'Thank you. I received your request and will reply by email.',
  ok: 'Thank you! I received your details and will email you personally soon.',
  fail: 'Sorry, something went wrong. Please check your connection and try again.'
}, window.I18N || {});

(function () {
  'use strict';

  /* ---------- Language menu: close on outside click or Escape ---------- */
  const langs = document.querySelector('.langs');
  if (langs) {
    document.addEventListener('click', (e) => { if (!langs.contains(e.target)) langs.open = false; });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && langs.open) { langs.open = false; langs.querySelector('summary').focus(); }
    });
    // Switching language keeps the chosen country: a visitor in Germany who switches
    // from /de/ to Greek still gets Germany preselected, not Cyprus.
    langs.querySelectorAll('.langs__menu a').forEach((a) => {
      a.addEventListener('click', () => {
        const sel = document.getElementById('reg-country');
        const c = sel && sel.value && sel.value !== 'OTHER' ? sel.value : '';
        const url = new URL(a.getAttribute('href'), location.href);
        if (c) url.searchParams.set('c', c); else url.searchParams.delete('c');
        a.href = url.pathname + url.search;
      });
    });
  }

  /* ---------- Meta Pixel, only after consent ---------- */
  const CONSENT_KEY = 'rc-consent-v1';
  const readConsent = () => { try { return localStorage.getItem(CONSENT_KEY); } catch (_) { return null; } };
  const saveConsent = (v) => { try { localStorage.setItem(CONSENT_KEY, v); } catch (_) { /* private mode */ } };
  let pixelOn = false;

  // Sends an event to Meta, only if the visitor accepted.
  const track = (event, params, custom) => {
    if (!pixelOn || !window.fbq) return;
    window.fbq(custom ? 'trackCustom' : 'track', event, params || {});
  };

  const loadPixel = () => {
    if (pixelOn || !/^\d{10,20}$/.test(META_PIXEL_ID)) return;
    pixelOn = true;
    /* Meta's standard base code */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', META_PIXEL_ID);
    window.fbq('track', 'PageView');
  };

  const consentBox = document.getElementById('cookie-consent');
  if (META_PIXEL_ID && consentBox) {
    const footerLink = document.querySelector('.footer__cookies');
    const showBox = () => { consentBox.hidden = false; };
    consentBox.querySelectorAll('[data-consent]').forEach((b) => {
      b.addEventListener('click', () => {
        const v = b.dataset.consent;
        const was = readConsent();
        saveConsent(v);
        consentBox.hidden = true;
        if (v === 'yes') loadPixel();
        // Withdrawing consent: reload so the pixel already in the page is gone.
        else if (was === 'yes' && pixelOn) location.reload();
      });
    });
    if (footerLink) {
      footerLink.hidden = false;
      footerLink.querySelector('[data-consent-open]').addEventListener('click', showBox);
    }
    const c = readConsent();
    if (c === 'yes') loadPixel();
    else if (c !== 'no') showBox();
  }

  // Clicks on the "Reishi Club on Facebook" buttons
  document.querySelectorAll('.fb__actions a').forEach((a) => {
    a.addEventListener('click', () => track('FacebookPageClick', { button: a.classList.contains('btn--fb-follow') ? 'follow' : 'visit' }, true));
  });

  /* ---------- Register online: right link and language per country ---------- */
  const regSelect = document.getElementById('reg-country');
  const regGo = document.getElementById('reg-go');
  const regHint = document.getElementById('reg-hint');
  if (regSelect && regGo) {
    const browserLangs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'])
      .map((l) => String(l));

    // Visitor's browser language -> eWorld language (fallback English)
    const browserEworldLang = () => {
      for (const l of browserLangs) {
        const base = l.split('-')[0].toLowerCase();
        if (base === 'es') return 'es-ES';
        if (EWORLD_LANGS.includes(base)) return base;
      }
      return 'en';
    };

    // Preselect the country from the browser language (el-CY -> Cyprus, de -> Germany, ...)
    const guessCountry = () => {
      for (const l of browserLangs) {
        const [lang, region] = l.toLowerCase().split('-');
        if (lang === 'el') return region === 'cy' ? 'CY' : 'GR';
        const map = { de: 'DE', es: 'ES', it: 'IT', pl: 'PL', hu: 'HU', ro: 'RO', cs: 'CZ' };
        if (map[lang]) return map[lang];
      }
      return '';
    };

    // Translated pages open eWorld in their own language; the English page uses the country's language.
    const pageLang = document.documentElement.lang;
    const pageEworldLang = pageLang === 'es' ? 'es-ES' : (pageLang !== 'en' && EWORLD_LANGS.includes(pageLang) ? pageLang : '');
    const linkFor = (c) => {
      const lang = pageEworldLang || COUNTRY_LANG[c] || browserEworldLang();
      return `${EWORLD_REGISTER}?ref=${SPONSOR_CODE}&lang=${encodeURIComponent(lang)}`;
    };

    const update = () => {
      const c = regSelect.value;
      regGo.href = linkFor(c);
      regHint.textContent = T.regHint.replace('{code}', SPONSOR_CODE);
    };

    // Translated pages (pl/, de/, ...) are for one country: preselect it. The English page guesses from the browser.
    // An ad link can choose the country: /el/?c=DE opens the Greek page with Germany selected.
    const askedCountry = (new URLSearchParams(location.search).get('c') || '').toUpperCase();
    const hasOption = (c) => c && [...regSelect.options].some((o) => o.value === c);
    if (!regSelect.value) {
      regSelect.value = hasOption(askedCountry) ? askedCountry : (document.documentElement.dataset.country || guessCountry());
    }
    regSelect.addEventListener('change', update);
    // Click on "Register on DXN" (the sign-up itself happens on DXN's site, which the pixel can't see)
    regGo.addEventListener('click', () => track('RegisterClick', { country: regSelect.value || 'none', lang: document.documentElement.lang }, true));
    document.getElementById('register-form').addEventListener('submit', (e) => e.preventDefault());
    update();
  }

  /* ---------- Videos (hero + company): muted, play only while visible ---------- */
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('video.js-autovideo').forEach((video) => {
    const toggle = video.parentElement.querySelector('.video-toggle');
    let userPaused = reduceMotion;

    const setLabel = () => {
      const playing = !video.paused;
      toggle.textContent = playing ? T.pause : T.play;
      toggle.setAttribute('aria-pressed', String(!playing));
    };
    if (toggle) {
      video.addEventListener('play', setLabel);
      video.addEventListener('pause', setLabel);
      toggle.hidden = false;
      setLabel();
      toggle.addEventListener('click', () => {
        if (video.paused) { userPaused = false; video.play().catch(() => {}); }
        else { userPaused = true; video.pause(); }
      });
    }

    const sound = video.parentElement.querySelector('.video-sound');
    if (sound) {
      sound.hidden = false;
      sound.addEventListener('click', () => {
        video.muted = !video.muted;
        sound.textContent = video.muted ? T.soundOn : T.soundOff;
        sound.setAttribute('aria-pressed', String(!video.muted));
        if (!video.muted) {
          userPaused = false;
          if (video.paused) video.currentTime = 0;
          video.play().catch(() => {});
        }
      });
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting && !userPaused) video.play().catch(() => {});
          else if (!e.isIntersecting) video.pause();
        });
      }, { threshold: 0.35 }).observe(video);
    } else if (!userPaused) {
      video.play().catch(() => {});
    }
  });

  /* ---------- Lead form ---------- */
  const form = document.getElementById('lead-form');
  if (!form) return;

  const status = form.querySelector('.form__status');
  const button = form.querySelector('button[type="submit"]');
  const F = form.elements;
  const startedAt = Date.now();

  // privacy.html links here with ?topic=privacy
  const topic = new URLSearchParams(location.search).get('topic');
  if (topic && F.topic.querySelector(`option[value="${CSS.escape(topic)}"]`)) {
    F.topic.value = topic;
  }

  const setError = (field, msg) => {
    const el = form.querySelector(`#${field.id}-error`);
    if (el) el.textContent = msg || '';
    field.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) field.setAttribute('aria-describedby', `${field.id}-error`);
  };

  const validate = () => {
    let firstBad = null;
    const name = F.name.value.trim();
    const email = F.email.value.trim();

    setError(F.name, name.length < 2 ? T.errName : '');
    if (name.length < 2) firstBad = firstBad || F.name;

    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    setError(F.email, emailOk ? '' : T.errEmail);
    if (!emailOk) firstBad = firstBad || F.email;

    setError(F.consent, F.consent.checked ? '' : T.errConsent);
    if (!F.consent.checked) firstBad = firstBad || F.consent;

    return firstBad;
  };

  ['name', 'email'].forEach((n) =>
    F[n].addEventListener('blur', () => { if (F[n].value) validate(); }));
  F.consent.addEventListener('change', () => setError(F.consent, ''));

  const show = (msg, kind) => {
    status.textContent = msg;
    status.className = 'form__status' + (kind ? ` is-${kind}` : '');
  };

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    show('');
    const bad = validate();
    if (bad) { bad.focus(); return; }

    if (!FORM_ENDPOINT) {
      show(T.notConnected, 'error');
      return;
    }

    const data = new URLSearchParams(new FormData(form));
    data.set('elapsed', String(Date.now() - startedAt));
    data.set('page', location.href.split('?')[0]);

    button.disabled = true;
    button.textContent = T.sending;

    try {
      // Simple form POST (no CORS preflight); contact.php answers with CORS headers.
      const res = await fetch(FORM_ENDPOINT, { method: 'POST', body: data });
      let ok = res.ok;
      try { const json = await res.json(); ok = json.ok !== false; } catch (_) { /* opaque body */ }
      if (!ok) throw new Error('rejected');

      form.classList.add('is-sent');
      // A new contact from the form (privacy requests are not leads). No name or email is sent to Meta.
      if (F.topic.value !== 'privacy') track('Lead', { content_name: F.topic.value || 'contact', lang: document.documentElement.lang });
      show(F.topic.value === 'privacy'
        ? T.okPrivacy
        : T.ok, 'ok');
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      show(T.fail, 'error');
      button.disabled = false;
      button.textContent = T.send;
    }
  });
})();
