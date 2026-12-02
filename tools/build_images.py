#!/usr/bin/env python3
"""Build web images from the raw DXN banners in assets/raw/.

The raw 1200x625 banners carry marketing text (some of it health claims) in a
blue panel on the left half. We keep only the right half (the product photo),
so no claim text ends up on the page.

Usage:  python3 tools/build_images.py   (run from the repo root)
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "assets" / "raw"
OUT = ROOT / "assets" / "img"
OUT.mkdir(parents=True, exist_ok=True)

# output name -> raw file. Crop box = right half (x 600..1200).
CROPS = {
    "lingzhi-black-coffee": "FBS_029.jpg",
    "lingzhi-coffee-3in1": "FBS_030.jpg",
    "cordyceps-coffee": "FBS_028.jpg",
    "reishi-hero": "FBS_000.jpg",
}
BOX = (600, 0, 1200, 625)


def build_crops():
    for name, raw in CROPS.items():
        src = RAW / raw
        if not src.exists():
            print(f"skip {name}: {src.name} missing")
            continue
        im = Image.open(src).convert("RGB").crop(BOX)
        im.save(OUT / f"{name}.webp", "WEBP", quality=78, method=6)
        print(f"{name}.webp  {(OUT / f'{name}.webp').stat().st_size // 1024} KB")


def font(paths, size):
    for p in paths:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def build_og():
    """1200x630 Open Graph image: headline left, reishi photo right."""
    W, H = 1200, 630
    cream, espresso, rust = (245, 238, 227), (43, 29, 20), (164, 70, 31)
    og = Image.new("RGB", (W, H), cream)
    hero = RAW / CROPS["reishi-hero"]
    if hero.exists():
        photo = Image.open(hero).convert("RGB").crop(BOX).resize((540, 630))
        og.paste(photo, (W - 540, 0))
    d = ImageDraw.Draw(og)
    serif = ["/System/Library/Fonts/Supplemental/Georgia Bold.ttf",
             "/Library/Fonts/Georgia Bold.ttf"]
    sans = ["/System/Library/Fonts/Supplemental/Arial.ttf",
            "/System/Library/Fonts/Helvetica.ttc"]
    f_big, f_small = font(serif, 52), font(sans, 26)
    d.text((64, 70), "INDEPENDENT DXN MEMBER · GREECE", font=f_small, fill=rust)
    y = 140
    for line in ["Reishi coffee &", "Lion's Mane drinks,", "at member price"]:
        d.text((64, y), line, font=f_big, fill=espresso)
        y += 70
    d.text((64, y + 40), "Leave your details and I'll help you join.",
           font=f_small, fill=espresso)
    og.save(ROOT / "assets" / "og-image.jpg", "JPEG", quality=85,
            optimize=True, progressive=True)
    print("og-image.jpg written")


if __name__ == "__main__":
    build_crops()
    build_og()
