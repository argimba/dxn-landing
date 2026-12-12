#!/usr/bin/env python3
"""Build the translated pages (el/, de/, es/, ...) from the English pages.

The English pages are the only ones you edit by hand:
- index.html           the home page        -> el/index.html, de/index.html, ...
                       its own texts in tools/i18n/home/<lang>.json
- products/index.html  the product catalog  -> el/products/index.html, ...
                       texts in tools/i18n/<lang>.json

tools/i18n/<lang>.json also holds what both pages share (form, registration box, footer,
interface texts for main.js, country and locale): the home page uses those translations too.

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


SHOP_EN = 'https://wellness.dxnshop.gr/dxnshop/webphp/en/'
SHOP_LANGS = set()  # every page opens the English e-shop, as asked


def in_folder(v, page):
    """A piece's links to files in the root, as written in a page inside a folder."""
    return v.replace('href="privacy.html"', 'href="../privacy.html"') if page else v


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def pieces(page, src, lang):
    """English -> translated pieces for one page."""
    common_en = load(I18N / 'en.json')['html']
    common_tr = load(I18N / f'{lang}.json')['html']
    if page == 'products/':
        en, tr = common_en, common_tr
    else:
        # Home page: its own texts, plus the shared pieces it contains.
        own_en = load(I18N / 'home' / 'en.json')['html']
        own_tr = load(I18N / 'home' / f'{lang}.json')['html']
        missing = [k for k in own_en if k not in own_tr]
        if missing:
            sys.exit(f'home/{lang}.json is missing: {", ".join(missing)}')
        keep = [k for k in common_en if in_folder(common_en[k], page) in src and k not in own_en]
        en = {**{k: common_en[k] for k in keep}, **own_en}
        tr = {**{k: common_tr.get(k) for k in keep}, **{k: own_tr[k] for k in own_en}}
    missing = [k for k in en if tr.get(k) is None]
    if missing:
        sys.exit(f'{lang}.json is missing: {", ".join(missing)}')
    return ({k: in_folder(v, page) for k, v in en.items()},
            {k: in_folder(v, page) for k, v in tr.items()})


def build(lang, page, src):
    data = load(I18N / f'{lang}.json')
    meta = data['meta']
    en, tr = pieces(page, src, lang)

    out = src
    # Two passes through placeholders, so a translation is never translated again.
    order = sorted(en, key=lambda k: -len(en[k]))
    for i, k in enumerate(order):
        out = out.replace(en[k], f'\x00{i}\x00')
    for i, k in enumerate(order):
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

    # Relative links and files move one folder down (el/...), so they gain '../'.
    # Except the home page's links to its own catalog: el/index.html -> el/products/.
    out = re.sub(r'\b(href|src|poster)="(?!https?:|#|/|mailto:|data:)([^"]*)"',
                 lambda m: m.group(0) if not page and m.group(2).startswith('products/')
                 else f'{m.group(1)}="../{m.group(2) if m.group(2) != "./" else ""}"', out)
    # The DXN e-shop is in English and Greek. Languages listed in SHOP_LANGS open their own version.
    if lang in SHOP_LANGS:
        out = out.replace(SHOP_EN, SHOP_EN.replace('/en/', f'/{lang}/'))

    js = json.dumps(data['js'], ensure_ascii=False)
    out, n = re.subn(r'(  <script src="(?:\.\./)+js/main\.js[^"]*" defer></script>)',
                     lambda m: f'  <script>window.I18N = {js};</script>\n{m.group(1)}', out)
    if n != 1:
        sys.exit(f'{lang}/{page}: could not find the main.js script tag')

    leftovers = [k for k in en if len(en[k]) > 25 and en[k] in out and tr[k] != en[k]]
    if leftovers:
        sys.exit(f'{lang}/{page}: English text left in the page: {leftovers}')
    (ROOT / lang / page).mkdir(parents=True, exist_ok=True)
    (ROOT / lang / page / 'index.html').write_text(out, encoding='utf-8')
    print(f'{lang}/{page}index.html')


def main():
    langs = sys.argv[1:] or LANGS
    for page, own in [('', I18N / 'home' / 'en.json'), ('products/', I18N / 'en.json')]:
        src = (ROOT / page / 'index.html').read_text(encoding='utf-8')
        en = load(own)['html']
        absent = [k for k, v in en.items() if in_folder(v, page) not in src]
        if absent:
            sys.exit(f'{own.relative_to(I18N)} pieces not found in {page}index.html: {", ".join(absent)}')
        for lang in langs:
            build(lang, page, src)


if __name__ == '__main__':
    main()
