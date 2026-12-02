/**
 * DXN landing page – form receiver.
 * Writes each submission to the "Leads" sheet and emails you.
 *
 * Create it from your Google Sheet: Extensions > Apps Script,
 * paste this file, then Deploy > New deployment > Web app
 * (Execute as: Me, Who has access: Anyone).
 */

// Where notifications go. Leave empty to use the Google account that owns the script.
const NOTIFY_EMAIL = '';
const SHEET_NAME = 'Leads';
const MIN_FILL_MS = 3000; // faster than this = bot

const HEADERS = ['Received', 'Topic', 'Name', 'Email', 'Country', 'Message', 'Consent', 'Consent text version', 'Page'];
const CONSENT_VERSION = 'v1 (2026-12)';

function doPost(e) {
  try {
    const p = (e && e.parameter) || {};

    // Honeypot / speed trap: pretend success, store nothing.
    if ((p.website || '').trim() !== '' || Number(p.elapsed || 0) < MIN_FILL_MS) {
      return json_({ ok: true });
    }

    const name = clean_(p.name, 100);
    const email = clean_(p.email, 150).toLowerCase();
    const country = clean_(p.country, 60);
    const message = clean_(p.message, 2000);
    const topic = ['membership', 'question', 'privacy'].indexOf(p.topic) >= 0 ? p.topic : 'membership';

    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || p.consent !== 'yes') {
      return json_({ ok: false, error: 'invalid' });
    }

    // Simple rate limit: one submission per email per 2 minutes.
    const cache = CacheService.getScriptCache();
    const key = 'sent_' + Utilities.base64EncodeWebSafe(email);
    if (cache.get(key)) return json_({ ok: true });
    cache.put(key, '1', 120);

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sheet = getSheet_();
      sheet.appendRow([
        new Date(), topic, safe_(name), safe_(email), safe_(country), safe_(message),
        'yes', CONSENT_VERSION, safe_(clean_(p.page, 200))
      ]);
    } finally {
      lock.releaseLock();
    }

    notify_({ topic: topic, name: name, email: email, country: country, message: message });
    return json_({ ok: true });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'server' });
  }
}

// Visiting the /exec URL in a browser shows this: handy to check the deployment.
function doGet() {
  return ContentService.createTextOutput('Form endpoint is running.');
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

function notify_(d) {
  const to = NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
  const labels = { membership: 'New member enquiry', question: 'New question', privacy: 'PRIVACY / DATA REQUEST' };
  const subject = labels[d.topic] + ': ' + d.name + (d.country ? ' (' + d.country + ')' : '');
  const html =
    '<p><b>' + esc_(labels[d.topic]) + '</b> from your DXN landing page.</p>' +
    '<table cellpadding="6" style="border-collapse:collapse;font-family:sans-serif">' +
    row_('Name', d.name) + row_('Email', d.email) + row_('Country', d.country || '–') +
    row_('Message', d.message || '–') + '</table>' +
    '<p style="color:#666">Just hit Reply to answer them directly. All entries are in your Google Sheet.</p>';
  MailApp.sendEmail({ to: to, replyTo: d.email, subject: subject, htmlBody: html, name: 'DXN landing page' });
}

function row_(k, v) {
  return '<tr><td style="color:#666;vertical-align:top">' + k + '</td><td>' +
    esc_(v).replace(/\n/g, '<br>') + '</td></tr>';
}
function clean_(v, max) { return String(v || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max); }
// Stop "=HYPERLINK(...)" style formula injection in the sheet.
function safe_(v) { return /^[=+\-@\t\r]/.test(v) ? "'" + v : v; }
function esc_(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Run this once from the editor (select testSetup, click Run) to grant permissions and test. */
function testSetup() {
  getSheet_();
  notify_({ topic: 'membership', name: 'Test Person', email: Session.getEffectiveUser().getEmail(), country: 'Cyprus', message: 'This is a test.' });
}
