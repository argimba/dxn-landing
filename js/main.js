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
// eWorld has one Spanish (es-ES), used for Latin America too.
const COUNTRY_LANG = {
  CY: 'el', GR: 'el', DE: 'de', ES: 'es-ES', IT: 'it', PL: 'pl', HU: 'hu', RO: 'ro', CZ: 'cs',
  MX: 'es-ES', CO: 'es-ES', EC: 'es-ES', PE: 'es-ES', BO: 'es-ES', NG: 'en'
};
// Countries outside the hero's EU list: for them the line "For friends in ..." names the visitor's country.
const NEW_MARKETS = ['MX', 'CO', 'EC', 'PE', 'BO', 'NG'];
const EWORLD_LANGS = ['en', 'el', 'de', 'es-ES', 'it', 'pl', 'hu', 'ro', 'cs', 'sk', 'bg', 'fr', 'nl', 'pt', 'tr', 'ar'];

// Meta Pixel (dataset) ID from Events Manager. Empty = no pixel and no cookie banner.
// The pixel only loads after the visitor taps "Accept" in the cookie banner (GDPR / ePrivacy).
const META_PIXEL_ID = '1517184013592242';
const CONSENT_KEY = 'rc-consent';
const CONSENT_DAYS = 180; // ask again after about 6 months

// Interface texts. The translated pages (el/, de/, ...) set window.I18N before this file.
const T = Object.assign({
  regHint: "Opens DXN eWorld, DXN's official registration site, in your language. If the sponsor code is empty, enter mine: {code}.",
  pause: 'Pause',
  play: 'Play',
  soundOn: 'Sound on',
  soundOff: 'Sound off',
  errName: 'Please enter your full name.',
  errEmail: 'Please enter a valid email address.',
  errPhone: 'Please enter the number with digits only, starting with your country code (for example +30).',
  errConsent: 'Please tick the box so I can contact you.',
  notConnected: 'The form is not connected yet. Please try again later.',
  sending: 'Sending…',
  send: 'Send my details',
  okPrivacy: 'Thank you. I received your request and will reply by email.',
  ok: 'Thank you! I received your details and will email you personally soon.',
  fail: 'Sorry, something went wrong. Please check your connection and try again.',
  cookieText: 'With your permission, this page uses the Meta Pixel (cookies from Facebook) to measure which ads bring visitors here. Without it, the page works just the same.',
  cookieAccept: 'Accept',
  cookieReject: 'Reject',
  cookieMore: 'Privacy policy',
  cookieSettings: 'Cookie settings'
}, window.I18N || {});

(function () {
  'use strict';

  /* ---------- Cookie consent + Meta Pixel ----------
     Nothing from Meta is loaded until the visitor taps "Accept".
     "Reject" is just as easy, and "Cookie settings" in the footer changes the choice. */
  const track = (event, params) => {
    if (window.fbq && getConsent() === 'granted') window.fbq('track', event, params || {});
  };
  function getConsent() {
    try {
      const c = JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null');
      if (c && (c.v === 'granted' || c.v === 'denied') && Date.now() - c.t < CONSENT_DAYS * 864e5) return c.v;
    } catch (_) { /* storage blocked or bad value */ }
    return '';
  }
  const setConsent = (v) => {
    try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ v, t: Date.now() })); } catch (_) { /* private mode */ }
  };

  const loadPixel = () => {
    if (window.fbq) { window.fbq('consent', 'grant'); return; }
    /* Meta's standard base code */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', META_PIXEL_ID);
    window.fbq('track', 'PageView');
  };

  const dropPixelCookies = () => {
    const host = location.hostname.replace(/^www\./, '');
    ['_fbp', '_fbc'].forEach((name) => {
      [host, '.' + host, ''].forEach((d) => {
        document.cookie = `${name}=; Max-Age=0; path=/` + (d ? `; domain=${d}` : '');
      });
    });
  };

  let banner = null;
  const showBanner = () => {
    const pad = () => { document.body.style.paddingBottom = banner.hidden ? '' : banner.offsetHeight + 'px'; };
    if (banner) { banner.hidden = false; pad(); banner.querySelector('button').focus(); return; }
    const privacyLink = document.querySelector('a[href$="privacy.html"]');
    const privacyHref = /privacy\.html$/.test(location.pathname) ? '#cookies'
      : (privacyLink ? privacyLink.getAttribute('href') + '#cookies' : '#');
    banner = document.createElement('div');
    banner.className = 'consent';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', T.cookieSettings);
    banner.innerHTML = `
      <div class="wrap consent__inner">
        <p class="consent__text"></p>
        <div class="consent__actions">
          <button type="button" class="btn btn--small consent__btn" data-consent="granted"></button>
          <button type="button" class="btn btn--small consent__btn" data-consent="denied"></button>
        </div>
      </div>`;
    const text = banner.querySelector('.consent__text');
    text.textContent = T.cookieText + ' ';
    const more = document.createElement('a');
    more.href = privacyHref;
    more.textContent = T.cookieMore;
    text.appendChild(more);
    banner.querySelector('[data-consent="granted"]').textContent = T.cookieAccept;
    banner.querySelector('[data-consent="denied"]').textContent = T.cookieReject;
    banner.addEventListener('click', (e) => {
      const b = e.target.closest('[data-consent]');
      if (!b) return;
      const v = b.dataset.consent;
      const before = getConsent();
      setConsent(v);
      banner.hidden = true;
      pad();
      if (v === 'granted') loadPixel();
      else if (before === 'granted') {
        if (window.fbq) window.fbq('consent', 'revoke');
        dropPixelCookies();
      }
    });
    document.body.appendChild(banner);
    pad();
  };

  if (META_PIXEL_ID) {
    const choice = getConsent();
    if (choice === 'granted') loadPixel();
    else if (!choice) showBanner();

    // "Cookie settings" next to the privacy link in the footer
    const footerPrivacy = document.querySelector('.footer a[href$="privacy.html"]');
    if (footerPrivacy) {
      const settings = document.createElement('button');
      settings.type = 'button';
      settings.className = 'linklike';
      settings.textContent = T.cookieSettings;
      settings.addEventListener('click', showBanner);
      footerPrivacy.after(document.createTextNode(' · '), settings);
    }

    // The privacy page has its own "Cookie settings" button
    document.querySelectorAll('[data-cookie-settings], [data-cookie-here]').forEach((el) => {
      el.hidden = false;
      if (el.matches('[data-cookie-settings]')) el.addEventListener('click', showBanner);
    });

    // Conversions: tap on "Register on DXN" = Lead
    const regBtn = document.getElementById('reg-go');
    if (regBtn) regBtn.addEventListener('click', () => {
      const sel = document.getElementById('reg-country');
      track('Lead', { content_name: 'DXN registration', country: sel ? sel.value : '' });
    });

    // Coffee page: each question button the visitor taps = custom event "CoffeeStep",
    // so Events Manager shows at which question visitors stop.
    document.querySelectorAll('[data-step]').forEach((a) => {
      a.addEventListener('click', () => {
        if (window.fbq && getConsent() === 'granted') {
          window.fbq('trackCustom', 'CoffeeStep', { step: a.dataset.step, lang: document.documentElement.lang });
        }
      });
    });
  }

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
        if ((lang === 'es' || lang === 'en') && region && NEW_MARKETS.includes(region.toUpperCase())) return region.toUpperCase();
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
      return `${EWORLD_REGISTER}?sponsor_code=${SPONSOR_CODE}&lang=${encodeURIComponent(lang)}`;
    };

    // Hero line "For friends in Cyprus, Germany, ..." lists the EU countries. A visitor from a newer
    // market (Peru, Nigeria, ...) sees their own country instead. Only English and Spanish have this
    // sentence (T.countryLine), because other languages inflect country names.
    const heroCountries = document.querySelector('.hero__countries');
    const heroCountriesDefault = heroCountries ? heroCountries.innerHTML : '';
    const countryLine = T.countryLine || (document.documentElement.lang === 'en' ? 'For friends in {country}.' : '');
    const updateHeroCountries = (c) => {
      if (!heroCountries || !countryLine) return;
      const opt = [...regSelect.options].find((o) => o.value === c);
      if (opt && NEW_MARKETS.includes(c)) heroCountries.textContent = countryLine.replace('{country}', opt.textContent);
      else heroCountries.innerHTML = heroCountriesDefault;
    };

    const update = () => {
      const c = regSelect.value;
      regGo.href = linkFor(c);
      regHint.textContent = T.regHint.replace('{code}', SPONSOR_CODE);
      updateHeroCountries(c);
    };

    // Translated pages (pl/, de/, ...) are for one country: preselect it. The English page guesses from the browser.
    // An ad link can choose the country: /el/?c=DE opens the Greek page with Germany selected.
    const askedCountry = (new URLSearchParams(location.search).get('c') || '').toUpperCase();
    const hasOption = (c) => c && [...regSelect.options].some((o) => o.value === c);
    if (!regSelect.value) {
      regSelect.value = hasOption(askedCountry) ? askedCountry : (document.documentElement.dataset.country || guessCountry());
    }
    regSelect.addEventListener('change', update);
    document.getElementById('register-form').addEventListener('submit', (e) => e.preventDefault());
    update();
  }

  /* ---------- YouTube videos: nothing loads from YouTube until the visitor taps one ----------
     Then the player comes from youtube-nocookie.com (YouTube's privacy-enhanced mode). */
  document.querySelectorAll('.yt__btn[data-yt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.yt;
      if (!/^[\w-]{11}$/.test(id)) return;
      const frame = document.createElement('iframe');
      frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
      frame.title = btn.getAttribute('aria-label') || 'YouTube video';
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.loading = 'lazy';
      btn.replaceWith(frame);
      frame.focus();
      track('ViewContent', { content_name: 'YouTube ' + id });
    });
  });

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

    // WhatsApp number: optional; if given, digits with an optional + and spaces, dashes or brackets.
    const phone = F.phone ? F.phone.value.trim() : '';
    const phoneOk = !phone || (/^\+?[0-9][0-9 ()\-.]{5,23}$/.test(phone) && phone.replace(/\D/g, '').length >= 7);
    if (F.phone) setError(F.phone, phoneOk ? '' : T.errPhone);
    if (!phoneOk) firstBad = firstBad || F.phone;

    setError(F.consent, F.consent.checked ? '' : T.errConsent);
    if (!F.consent.checked) firstBad = firstBad || F.consent;

    return firstBad;
  };

  ['name', 'email', 'phone'].filter((n) => F[n]).forEach((n) =>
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
      if (F.topic.value !== 'privacy') track('Contact', { content_name: 'Contact form' });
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
