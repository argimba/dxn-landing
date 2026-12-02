#!/usr/bin/env python3
"""Build the web images from raw files in assets/raw/ (not committed).

- reishi-hero.webp: right half of DXN banner FBS_000 (the left half carries
  marketing text, so it is cropped away).
- product images: transparent packshots from the member's DXN shop
  (assets/raw/shop/<code>.png), trimmed and squared.
- og-image.jpg: 1200x630 Open Graph image in the shop's colours.

Usage:  python3 tools/build_images.py   (run from the repo root)
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "assets" / "raw"
OUT = ROOT / "assets" / "img"
OUT.mkdir(parents=True, exist_ok=True)

HERO_RAW, HERO_BOX = RAW / "FBS_000.jpg", (600, 0, 1200, 625)

PACKSHOTS = {
    "FB122": "lingzhi-black-coffee",
    "FB141": "lingzhi-coffee-3in1",
    "FB215": "lions-mane-coffee",
    "FB129": "cordyceps-coffee",
    "SC084": "kallow-micellar-water",
    "SC085": "kallow-face-mask",
    "SC093": "kallow-body-lotion",
    "SC113": "kallow-pink-glow-mist",
    "HF001": "reishi-gano-rg",
    "HF003": "ganocelium-gl",
    "HF031": "spirulina-tablets",
    "FB007": "morinzhi",
}

NAVY, PRIMARY, SURFACE, RING = (10, 35, 66), (0, 112, 144), (243, 247, 249), (220, 235, 243)


def build_hero():
    if HERO_RAW.exists():
        Image.open(HERO_RAW).convert("RGB").crop(HERO_BOX).save(
            OUT / "reishi-hero.webp", "WEBP", quality=78, method=6)


def build_packshots():
    for code, name in PACKSHOTS.items():
        src = RAW / "shop" / f"{code}.png"
        if not src.exists():
            print(f"skip {name}: {src.name} missing")
            continue
        im = Image.open(src).convert("RGBA")
        im = im.crop(im.getbbox())
        side = max(im.size)
        sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
        sq.resize((440, 440), Image.LANCZOS).save(OUT / f"{name}.webp", "WEBP", quality=82, method=6)


def font(paths, size):
    for p in paths:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def build_og():
    W, H = 1200, 630
    og = Image.new("RGB", (W, H), SURFACE)
    d = ImageDraw.Draw(og)
    if HERO_RAW.exists():
        photo = Image.open(HERO_RAW).convert("RGB").crop(HERO_BOX).resize((440, 440))
        cx, cy, r = 925, 315, 220
        d.ellipse((cx - r - 26, cy - r - 26, cx + r + 26, cy + r + 26), fill=RING)
        d.ellipse((cx - r - 10, cy - r - 10, cx + r + 10, cy + r + 10), fill=(255, 255, 255))
        mask = Image.new("L", (440, 440), 0)
        ImageDraw.Draw(mask).ellipse((0, 0, 439, 439), fill=255)
        og.paste(photo, (cx - r, cy - r), mask)
    bold = ["/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/Library/Fonts/Arial Bold.ttf"]
    reg = ["/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/Helvetica.ttc"]
    f_big, f_small, f_tag = font(bold, 54), font(reg, 26), font(bold, 22)
    d.text((64, 86), "INDEPENDENT DXN MEMBER · GREECE", font=f_tag, fill=PRIMARY)
    y = 140
    for line in ["Reishi coffee &", "Lion's Mane drinks,", "at member price"]:
        d.text((64, y), line, font=f_big, fill=NAVY)
        y += 68
    d.text((64, y + 30), "Coffee and Kallow skincare. Join online", font=f_small, fill=NAVY)
    d.text((64, y + 66), "or ask me first.", font=f_small, fill=NAVY)
    og.save(ROOT / "assets" / "og-image.jpg", "JPEG", quality=85, optimize=True, progressive=True)


if __name__ == "__main__":
    build_hero()
    build_packshots()
    build_og()
    print("done")
