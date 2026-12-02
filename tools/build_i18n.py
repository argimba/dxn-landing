#!/usr/bin/env python3
"""Build the translated landing pages (el/, de/, es/, ...) from index.html.

index.html (English) is the only page you edit by hand. Each tools/i18n/<lang>.json
holds the same keys as tools/i18n/en.json, translated. Run from the repo root:

    python3 tools/build_i18n.py

If you change English text in index.html, change it in en.json too and in every
language file, otherwise the script stops and names the missing piece.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
I18N = ROOT / 'tools' / 'i18n'
BASE = 'https://argimba.github.io/dxn-landing/'
LANGS = ['el', 'de', 'es', 'it', 'pl', 'hu', 'ro', 'cs']


def build(lang, src, en):
    data = json.loads((I18N / f'{lang}.json').read_text(encoding='utf-8'))
    tr, meta = data['html'], data['meta']
    missing = [k for k in en if k not in tr]
    if missing:
        sys.exit(f'{lang}.json is missing: {", ".join(missing)}')

    out = src
    # Two passes through placeholders, so a translation is never translated again.
    for i, k in enumerate(sorted(en, key=lambda k: -len(en[k]))):
        out = out.replace(en[k], f'\x00{i}\x00')
    for i, k in enumerate(sorted(en, key=lambda k: -len(en[k]))):
        out = out.replace(f'\x00{i}\x00', tr[k])

    url = f'{BASE}{lang}/'
    out = out.replace('<html lang="en" data-country="">',
                      f'<html lang="{lang}" data-country="{meta["country"]}">')
    out = out.replace(f'<link rel="canonical" href="{BASE}">', f'<link rel="canonical" href="{url}">')
    out = out.replace(f'<meta property="og:url" content="{BASE}">', f'<meta property="og:url" content="{url}">')
    out = out.replace('<meta property="og:locale" content="en_GB">',
                      f'<meta property="og:locale" content="{meta["locale"]}">')
    out = out.replace('<span data-lang-current>EN</span>', f'<span data-lang-current>{lang.upper()}</span>')
    out = out.replace(' aria-current="page">English', '>English')
    out = out.replace(f'hreflang="{lang}" lang="{lang}">', f'hreflang="{lang}" lang="{lang}" aria-current="page">')

    # Relative links and files move one folder up.
    out = re.sub(r'\b(href|src|poster)="(?!https?:|#|/|mailto:|data:)([^"]*)"',
                 lambda m: f'{m.group(1)}="../{m.group(2) if m.group(2) != "./" else ""}"', out)

    js = json.dumps(data['js'], ensure_ascii=False)
    out, n = re.subn(r'(  <script src="\.\./js/main\.js[^"]*" defer></script>)',
                     lambda m: f'  <script>window.I18N = {js};</script>\n{m.group(1)}', out)
    if n != 1:
        sys.exit(f'{lang}: could not find the main.js script tag')

    leftovers = [k for k in en if len(en[k]) > 25 and en[k] in out and tr[k] != en[k]]
    if leftovers:
        sys.exit(f'{lang}: English text left in the page: {leftovers}')
    (ROOT / lang).mkdir(exist_ok=True)
    (ROOT / lang / 'index.html').write_text(out, encoding='utf-8')
    print(f'{lang}/index.html')


def main():
    src = (ROOT / 'index.html').read_text(encoding='utf-8')
    en = json.loads((I18N / 'en.json').read_text(encoding='utf-8'))['html']
    absent = [k for k, v in en.items() if v not in src]
    if absent:
        sys.exit(f'en.json pieces not found in index.html: {", ".join(absent)}')
    for lang in sys.argv[1:] or LANGS:
        build(lang, src, en)


if __name__ == '__main__':
    main()
