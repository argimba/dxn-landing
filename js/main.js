/* ------------------------------------------------------------------
   SETTINGS
   Paste the URL of your Google Apps Script web app here
   (it ends in /exec). See apps-script/README for the steps.
------------------------------------------------------------------- */
const FORM_ENDPOINT = '';

(function () {
  'use strict';

  /* ---------- Company video: play only while visible ---------- */
  const video = document.getElementById('company-video');
  const toggle = document.querySelector('.company__toggle');
  if (video) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let userPaused = reduceMotion;

    const setLabel = () => {
      const playing = !video.paused;
      toggle.textContent = playing ? 'Pause' : 'Play';
      toggle.setAttribute('aria-pressed', String(!playing));
    };
    video.addEventListener('play', setLabel);
    video.addEventListener('pause', setLabel);
    toggle.hidden = false;
    setLabel();

    toggle.addEventListener('click', () => {
      if (video.paused) { userPaused = false; video.play().catch(() => {}); }
      else { userPaused = true; video.pause(); }
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting && !userPaused) video.play().catch(() => {});
          else if (!e.isIntersecting) video.pause();
        });
      }, { threshold: 0.35 }).observe(video);
    }
  }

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

    setError(F.name, name.length < 2 ? 'Please enter your full name.' : '');
    if (name.length < 2) firstBad = firstBad || F.name;

    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    setError(F.email, emailOk ? '' : 'Please enter a valid email address.');
    if (!emailOk) firstBad = firstBad || F.email;

    setError(F.consent, F.consent.checked ? '' : 'Please tick the box so I can contact you.');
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
      show('The form is not connected yet. Please try again later.', 'error');
      return;
    }

    const data = new URLSearchParams(new FormData(form));
    data.set('elapsed', String(Date.now() - startedAt));
    data.set('page', location.href.split('?')[0]);

    button.disabled = true;
    button.textContent = 'Sending…';

    try {
      // Simple form POST: no CORS preflight, which Apps Script cannot answer.
      const res = await fetch(FORM_ENDPOINT, { method: 'POST', body: data });
      let ok = res.ok;
      try { const json = await res.json(); ok = json.ok !== false; } catch (_) { /* opaque body */ }
      if (!ok) throw new Error('rejected');

      form.classList.add('is-sent');
      show(F.topic.value === 'privacy'
        ? 'Thank you. I received your request and will reply by email.'
        : 'Thank you! I received your details and will email you personally soon.', 'ok');
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      show('Sorry, something went wrong. Please check your connection and try again.', 'error');
      button.disabled = false;
      button.textContent = 'Send my details';
    }
  });
})();
