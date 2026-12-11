#!/usr/bin/env python3
"""Build the translated pages (el/, de/, es/, ...) from the English pages.

The English pages are the only ones you edit by hand:
- index.html           -> el/index.html, de/index.html, ...   texts in tools/i18n/<lang>.json
- coffee/index.html    -> el/coffee/index.html, ...            texts in tools/i18n/coffee/<lang>.json
  (only for the languages that have a coffee/<lang>.json; the parts it shares with the home page,
  such as the form and the footer, use the home page's translations)

Each <lang>.json holds the same keys as en.json next to it, translated. Run from the repo root:

    python3 tools/build_i18n.py            # every language
    python3 tools/build_i18n.py el de      # only these

If you change English text in an English page, change it in en.json too and in every
language file, otherwise the script stops and names the missing piece.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
I18N = ROOT / 'tools' / 'i18n'
BASE = 'https://reishiclub.eu/'
LANGS = ['el', 'de', 'es', 'it', 'pl', 'hu', 'ro', 'cs']


def build(lang, src, en, page='', extra=None):
    data = json.loads((I18N / f'{lang}.json').read_text(encoding='utf-8'))
    tr, meta = data['html'], data['meta']
    missing = [k for k in en if k not in tr]
    if missing:
        sys.exit(f'{lang}.json is missing: {", ".join(missing)}')
    if extra is not None:
        # A page in a subfolder: home-page pieces that it contains, plus its own pieces.
        en, tr = shared(en, tr, src)
        own_en, own_tr = extra
        missing = [k for k in own_en if k not in own_tr]
        if missing:
            sys.exit(f'{page}{lang}.json is missing: {", ".join(missing)}')
        en.update(own_en)
        tr.update({k: own_tr[k] for k in own_en})

    out = src
    # Two passes through placeholders, so a translation is never translated again.
    for i, k in enumerate(sorted(en, key=lambda k: -len(en[k]))):
        out = out.replace(en[k], f'\x00{i}\x00')
    for i, k in enumerate(sorted(en, key=lambda k: -len(en[k]))):
        out = out.replace(f'\x00{i}\x00', tr[k])

    url = f'{BASE}{lang}/{page}'
    out = out.replace('<html lang="en" data-country="">',
                      f'<html lang="{lang}" data-country="{meta["country"]}">')
    out = out.replace(f'<link rel="canonical" href="{BASE}{page}">', f'<link rel="canonical" href="{url}">')
    out = out.replace(f'<meta property="og:url" content="{BASE}{page}">', f'<meta property="og:url" content="{url}">')
    out = out.replace('<meta property="og:locale" content="en_GB">',
                      f'<meta property="og:locale" content="{meta["locale"]}">')
    out = out.replace('<span data-lang-current>EN</span>', f'<span data-lang-current>{lang.upper()}</span>')
    out = out.replace(' aria-current="page">English', '>English')
    out = out.replace(f'hreflang="{lang}" lang="{lang}">', f'hreflang="{lang}" lang="{lang}" aria-current="page">')

    # Relative links and files move one folder up.
    out = re.sub(r'\b(href|src|poster)="(?!https?:|#|/|mailto:|data:)([^"]*)"',
                 lambda m: f'{m.group(1)}="../{m.group(2) if m.group(2) != "./" else ""}"', out)

    js = json.dumps(data['js'], ensure_ascii=False)
    out, n = re.subn(r'(  <script src="(?:\.\./)+js/main\.js[^"]*" defer></script>)',
                     lambda m: f'  <script>window.I18N = {js};</script>\n{m.group(1)}', out)
    if n != 1:
        sys.exit(f'{lang}: could not find the main.js script tag')

    leftovers = [k for k in en if len(en[k]) > 25 and en[k] in out and tr[k] != en[k]]
    if leftovers:
        sys.exit(f'{lang}: English text left in the page: {leftovers}')
    (ROOT / lang / page).mkdir(parents=True, exist_ok=True)
    (ROOT / lang / page / 'index.html').write_text(out, encoding='utf-8')
    print(f'{lang}/{page}index.html')


def shared(en, tr, src):
    """The home-page pieces that a subfolder page also contains (form, footer, ...),
    with their links to files in the root moved one folder up."""
    fix = lambda v: v.replace('href="privacy.html"', 'href="../privacy.html"')
    keys = [k for k in en if fix(en[k]) in src]
    return {k: fix(en[k]) for k in keys}, {k: fix(tr[k]) for k in keys}


def main():
    src = (ROOT / 'index.html').read_text(encoding='utf-8')
    en = json.loads((I18N / 'en.json').read_text(encoding='utf-8'))['html']
    absent = [k for k, v in en.items() if v not in src]
    if absent:
        sys.exit(f'en.json pieces not found in index.html: {", ".join(absent)}')
    langs = sys.argv[1:] or LANGS
    for lang in langs:
        build(lang, src, en)

    # Pages in subfolders, built for the languages that have their texts.
    for page in ['coffee/']:
        folder = I18N / page
        psrc = (ROOT / page / 'index.html').read_text(encoding='utf-8')
        own_en = json.loads((folder / 'en.json').read_text(encoding='utf-8'))['html']
        absent = [k for k, v in own_en.items() if v not in psrc]
        if absent:
            sys.exit(f'{page}en.json pieces not found in {page}index.html: {", ".join(absent)}')
        for lang in langs:
            f = folder / f'{lang}.json'
            if f.exists():
                own_tr = json.loads(f.read_text(encoding='utf-8'))['html']
                build(lang, psrc, en, page, (own_en, own_tr))


if __name__ == '__main__':
    main()
