<?php
/**
 * Reishi Club – contact form receiver (runs on the Pointer free hosting, not on GitHub Pages).
 *
 * Upload this file and config.php (made from config.example.php) to the hosting's web folder.
 * The page (js/main.js, FORM_ENDPOINT) posts the form here and expects JSON: {"ok": true}.
 * Each valid entry is appended to a CSV file outside the web folder and emailed to you.
 */

declare(strict_types=1);

$config = require __DIR__ . '/config.php';

const MIN_FILL_MS = 3000;          // faster than this = bot
const RATE_LIMIT_SECONDS = 120;    // one message per email address per 2 minutes
const CONSENT_VERSION = 'v1 (2026-12)';
const TOPICS = ['membership' => 'New member enquiry', 'question' => 'New question', 'privacy' => 'PRIVACY / DATA REQUEST'];

// The page lives on another host (GitHub Pages), so the browser needs CORS headers to read the reply.
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $config['allowed_origins'], true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function reply(array $data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data);
    exit;
}

function clean(?string $value, int $max): string
{
    $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', (string) $value) ?? '';
    return mb_substr(trim($value), 0, $max);
}

// Stop "=HYPERLINK(...)" style formula injection when the CSV is opened in a spreadsheet.
function csv_safe(string $value): string
{
    return preg_match('/^[=+\-@\t\r]/', $value) ? "'" . $value : $value;
}

function esc(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    reply(['ok' => true]);
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    reply(['ok' => true, 'info' => 'Form endpoint is running.']);
}

$p = $_POST;

// Honeypot / speed trap: pretend success, store nothing.
if (trim((string) ($p['website'] ?? '')) !== '' || (int) ($p['elapsed'] ?? 0) < MIN_FILL_MS) {
    reply(['ok' => true]);
}

$name = clean($p['name'] ?? '', 100);
$email = mb_strtolower(clean($p['email'] ?? '', 150));
$country = clean($p['country'] ?? '', 60);
$message = clean($p['message'] ?? '', 2000);
// WhatsApp number (optional): keep it only if it looks like a phone number.
$phone = clean($p['phone'] ?? '', 25);
if ($phone !== '' && (!preg_match('/^\+?[0-9][0-9 ().\-]{5,23}$/', $phone) || strlen(preg_replace('/\D/', '', $phone)) < 7)) {
    $phone = '';
}
$page = clean($p['page'] ?? '', 200);
$topic = array_key_exists($p['topic'] ?? '', TOPICS) ? $p['topic'] : 'membership';

if (mb_strlen($name) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL) || ($p['consent'] ?? '') !== 'yes') {
    reply(['ok' => false, 'error' => 'invalid'], 400);
}

$dataDir = $config['data_dir'];
if (!is_dir($dataDir) && !mkdir($dataDir, 0700, true)) {
    reply(['ok' => false, 'error' => 'server'], 500);
}

// Rate limit: one message per email address per RATE_LIMIT_SECONDS.
$stamp = $dataDir . '/rate-' . hash('sha256', $email);
if (is_file($stamp) && time() - filemtime($stamp) < RATE_LIMIT_SECONDS) {
    reply(['ok' => true]);
}
touch($stamp);

// Keep every entry in a CSV outside the web folder, so nothing is lost if an email bounces.
$csv = $dataDir . '/leads.csv';
$isNew = !is_file($csv);
$fh = fopen($csv, 'ab');
if ($fh === false) {
    reply(['ok' => false, 'error' => 'server'], 500);
}
flock($fh, LOCK_EX);
if ($isNew) {
    fputcsv($fh, ['Received', 'Topic', 'Name', 'Email', 'Country', 'Message', 'Consent', 'Consent text version', 'Page', 'WhatsApp']);
}
// WhatsApp is the last column, so rows saved before it was added keep their columns.
fputcsv($fh, array_map('csv_safe', [date('c'), $topic, $name, $email, $country, $message, 'yes', CONSENT_VERSION, $page, $phone]));
flock($fh, LOCK_UN);
fclose($fh);

// Email notification. Reply-To is the visitor, so "Reply" answers them directly.
$label = TOPICS[$topic];
$subject = $label . ': ' . $name . ($country !== '' ? ' (' . $country . ')' : '');
$row = static fn(string $k, string $v): string =>
    '<tr><td style="color:#666;vertical-align:top">' . $k . '</td><td>' . nl2br(esc($v !== '' ? $v : '–')) . '</td></tr>';
$html = '<p><b>' . esc($label) . '</b> from reishiclub.eu.</p>'
    . '<table cellpadding="6" style="border-collapse:collapse;font-family:sans-serif">'
    . $row('Name', $name) . $row('Email', $email) . $row('WhatsApp', $phone) . $row('Country', $country) . $row('Message', $message)
    . '</table>'
    . ($phone !== '' ? '<p><a href="https://wa.me/' . preg_replace('/\D/', '', $phone) . '">Open a WhatsApp chat with ' . esc($name) . '</a></p>' : '')
    . '<p style="color:#666">Hit Reply to answer them directly.</p>';

$headers = implode("\r\n", [
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    'From: Reishi Club <' . $config['mail_from'] . '>',
    'Reply-To: ' . $email,
]);
$sent = mail($config['mail_to'], '=?UTF-8?B?' . base64_encode($subject) . '?=', $html, $headers, '-f' . $config['mail_from']);

// The entry is already saved in the CSV, so tell the visitor it worked even if the mail server hiccups.
if (!$sent) {
    error_log('Reishi Club form: mail() failed for an entry saved in leads.csv');
}
reply(['ok' => true]);
