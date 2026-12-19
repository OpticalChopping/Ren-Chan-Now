#!/usr/bin/env python3
"""Generate PWA icons for the 「墨稿」 StageLab Writer app.

Writes:
  public/writer/icon-192.png
  public/writer/icon-512.png
  public/writer/icon-maskable-512.png
  public/writer/apple-touch-icon.png

Requires Pillow (python -m pip install pillow). The design is generated from shapes + a
Chinese glyph rendered with a local Windows font; no third-party images are used.
"""
from __future__ import annotations

import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "writer"
OUT.mkdir(parents=True, exist_ok=True)

INK = (27, 25, 34, 255)
INK_2 = (45, 39, 54, 255)
PAPER = (247, 240, 227, 255)
PAPER_2 = (236, 225, 207, 255)
VERMILION = (198, 86, 52, 255)
GOLD = (203, 161, 108, 255)
MUTED = (125, 115, 103, 255)

FONT_CANDIDATES = [
    r"C:\Windows\Fonts\simsun.ttc",
    r"C:\Windows\Fonts\NotoSerifSC-VF.ttf",
    r"C:\Windows\Fonts\msyhbd.ttc",
    r"C:\Windows\Fonts\msyh.ttc",
    "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc",
    "/System/Library/Fonts/Songti.ttc",
]


def font(size: int, bold: bool = True) -> ImageFont.FreeTypeFont:
    candidates = FONT_CANDIDATES if not bold else [
        r"C:\Windows\Fonts\simsun.ttc",
        r"C:\Windows\Fonts\msyhbd.ttc",
        r"C:\Windows\Fonts\NotoSerifSC-VF.ttf",
        *FONT_CANDIDATES,
    ]
    for candidate in candidates:
        if os.path.exists(candidate):
            try:
                return ImageFont.truetype(candidate, size)
            except Exception:
                continue
    return ImageFont.load_default()


def draw_icon(size: int, maskable: bool = False) -> Image.Image:
    """Draw at 2x then downsample for crisp anti-aliased edges."""
    scale = 2
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = int(s * 0.21) if not maskable else 0
    if maskable:
        d.rectangle((0, 0, s, s), fill=INK)
        # Subtle warm corner glow made from nested ellipses.
        for i in range(18):
            alpha = int(3 + i * 0.9)
            rr = int(s * (0.58 - i * 0.027))
            d.ellipse((s * 0.78 - rr, s * 0.18 - rr, s * 0.78 + rr, s * 0.18 + rr), fill=(255, 164, 114, alpha))
    else:
        d.rounded_rectangle((0, 0, s - 1, s - 1), radius=r, fill=INK)
    # Border ring
    if not maskable:
        d.rounded_rectangle((0, 0, s - 1, s - 1), radius=r, outline=(70, 58, 70, 255), width=max(2, int(s * 0.008)))

    # Decorative ring / arc
    d.ellipse((s * -0.16, s * 0.48, s * 0.52, s * 1.1), fill=(38, 33, 48, 255))
    d.ellipse((s * 0.62, s * -0.12, s * 1.08, s * 0.34), fill=(50, 40, 53, 255))

    # Paper card (slightly rotated)
    content_scale = 0.78 if maskable else 0.9
    layer = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    # center content coordinates around s/2 with margins
    margin = (s * (1 - content_scale)) / 2
    paper_w = (s - margin * 2) * 0.72
    paper_h = (s - margin * 2) * 0.9
    px = (s - paper_w) / 2 - s * 0.015
    py = (s - paper_h) / 2
    # shadow
    shadow = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        (px + s * 0.025, py + s * 0.035, px + paper_w + s * 0.025, py + paper_h + s * 0.035),
        radius=s * 0.035,
        fill=(0, 0, 0, 110),
    )
    img.alpha_composite(shadow)
    ld.rounded_rectangle((px, py, px + paper_w, py + paper_h), radius=s * 0.035, fill=PAPER)
    # folded corner-ish accent
    ld.rounded_rectangle((px + s * 0.02, py + s * 0.02, px + paper_w - s * 0.02, py + paper_h - s * 0.02), radius=s * 0.025, outline=(222, 208, 187, 255), width=max(2, int(s * 0.008)))
    # text lines on paper
    line_x = px + paper_w * 0.17
    line_y = py + paper_h * 0.22
    widths = [0.64, 0.78, 0.56, 0.7, 0.4]
    for i, w in enumerate(widths):
        yy = line_y + i * paper_h * 0.115
        color = MUTED if i > 0 else (49, 41, 45, 255)
        ld.rounded_rectangle(
            (line_x, yy, line_x + paper_w * w * 0.74, yy + s * 0.018),
            radius=s * 0.012,
            fill=color,
        )
    # vermilion seal in the bottom-right of the paper
    seal_r = s * 0.105
    cx, cy = px + paper_w * 0.82, py + paper_h * 0.8
    ld.ellipse((cx - seal_r, cy - seal_r, cx + seal_r, cy + seal_r), fill=VERMILION)
    glyph = "稿"
    gf = font(int(seal_r * 1.28), bold=True)
    box = ld.textbbox((0, 0), glyph, font=gf)
    gw, gh = box[2] - box[0], box[3] - box[1]
    ld.text((cx - gw / 2 - box[0], cy - gh / 2 - box[1]), glyph, font=gf, fill=PAPER)
    # rotate paper layer slightly for an organic look
    rot = layer.rotate(-4.2, resample=Image.Resampling.BICUBIC, center=(cx, s * 0.5))
    img.alpha_composite(rot)
    # small gold dot accent (top-left)
    d = ImageDraw.Draw(img)
    d.ellipse((s * 0.16, s * 0.16, s * 0.16 + s * 0.035, s * 0.16 + s * 0.035), fill=GOLD)
    if not maskable:
        # Keep rounded corners transparent after composition
        mask = Image.new("L", (s, s), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, s - 1, s - 1), radius=r, fill=255)
        img.putalpha(Image.composite(img.getchannel("A"), Image.new("L", (s, s), 0), mask))
    return img.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    outputs = [
        ("icon-192.png", 192, False),
        ("icon-512.png", 512, False),
        ("icon-maskable-512.png", 512, True),
        ("apple-touch-icon.png", 180, False),
    ]
    for name, size, maskable in outputs:
        draw_icon(size, maskable=maskable).save(OUT / name, "PNG")
        print(f"wrote public/writer/{name} ({size}x{size})")


if __name__ == "__main__":
    main()
