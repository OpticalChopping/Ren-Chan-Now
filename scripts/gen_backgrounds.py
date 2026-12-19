#!/usr/bin/env python3
"""Procedurally draw the StageLab demo backgrounds (original SVG artwork)."""
from __future__ import annotations

import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEMO = ROOT / "public" / "demo"


def write(rel: str, text: str) -> None:
    p = DEMO / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, encoding="utf-8")


def stars(seed: int, n: int, x0: int, y0: int, x1: int, y1: int) -> str:
    rnd = random.Random(seed)
    out = []
    for _ in range(n):
        x = rnd.uniform(x0, x1)
        y = rnd.uniform(y0, y1)
        r = rnd.choice([0.8, 1, 1.2, 1.6, 2.2, 2.8])
        o = rnd.uniform(0.25, 0.95)
        color = rnd.choice(["#ffffff", "#dfe9ff", "#fff2d0", "#bfe6ff"])
        if r > 2.2:
            out.append(
                f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r * 4:.1f}" fill="{color}" opacity="{o * 0.12:.2f}"/>'
            )
        out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{color}" opacity="{o:.2f}"/>')
    return "".join(out)


def classroom_sunset() -> str:
    desks = []
    for i, (x, y, w, h) in enumerate(
        [
            (40, 920, 360, 54),
            (420, 885, 370, 52),
            (820, 918, 380, 54),
            (1240, 880, 370, 52),
            (1630, 930, 330, 58),
        ]
    ):
        desks.append(
            f'<g opacity="0.97">'
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="#1b142e"/>'
            f'<rect x="{x}" y="{y}" width="{w}" height="9" rx="4.5" fill="#ffb078" opacity="0.55"/>'
            f'<rect x="{x + 30}" y="{y + h}" width="26" height="{1080 - y - h}" fill="#120c21"/>'
            f'<rect x="{x + w - 56}" y="{y + h}" width="26" height="{1080 - y - h}" fill="#120c21"/>'
            f'<rect x="{x + 90}" y="{y + 138}" width="180" height="24" rx="12" fill="#0f0a1c" opacity="0.9"/>'
            f'<rect x="{x + 60}" y="{y + h + 18}" width="20" height="78" rx="8" fill="#241a3c"/>'
            f'<rect x="{x + w - 84}" y="{y + h + 18}" width="20" height="78" rx="8" fill="#241a3c"/>'
            f"</g>"
        )
    dust = "".join(
        f'<circle cx="{dx}" cy="{dy}" r="{dr}" fill="#ffe4b0" opacity="{do:.2f}"/>'
        for dx, dy, dr, do in [
            (360, 420, 4, 0.5), (520, 500, 3, 0.4), (610, 380, 2.4, 0.45), (720, 560, 5, 0.28),
            (840, 460, 3, 0.4), (430, 640, 3, 0.32), (540, 700, 2, 0.4), (670, 670, 4, 0.25),
            (900, 650, 2.4, 0.35), (300, 580, 2.2, 0.36), (760, 330, 2.2, 0.36), (1020, 420, 3.2, 0.3),
        ]
    )
    skyline = "".join(
        f'<rect x="{x}" y="{y}" width="{w}" height="{790 - y}" fill="#2a1938" opacity="{o}"/>'
        for x, y, w, o in [
            (110, 610, 80, 0.75), (190, 660, 62, 0.65), (260, 590, 90, 0.8), (355, 640, 50, 0.65),
            (410, 560, 106, 0.82), (520, 630, 68, 0.6), (600, 600, 88, 0.75), (690, 665, 62, 0.6),
            (760, 575, 110, 0.8), (880, 630, 70, 0.7), (960, 600, 120, 0.78), (1090, 660, 80, 0.6),
        ]
    )
    lights = "".join(
        f'<circle cx="{x}" cy="{y}" r="3" fill="#ffdca0" opacity="{o}"/>'
        for x, y, o in [
            (150, 650, 0.8), (205, 700, 0.6), (290, 630, 0.9), (320, 660, 0.6), (440, 610, 0.8),
            (470, 650, 0.6), (500, 690, 0.5), (640, 640, 0.7), (790, 620, 0.85), (830, 660, 0.55),
            (930, 660, 0.7), (1010, 640, 0.8), (1050, 690, 0.55),
        ]
    )
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0.15" y2="1">
    <stop offset="0" stop-color="#17122f"/><stop offset="0.3" stop-color="#4b2864"/>
    <stop offset="0.56" stop-color="#b54a68"/><stop offset="0.78" stop-color="#ff9366"/>
    <stop offset="1" stop-color="#ffd39b"/>
  </linearGradient>
  <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#211735"/><stop offset="1" stop-color="#3a2143"/></linearGradient>
  <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2139"/><stop offset="0.5" stop-color="#26182b"/><stop offset="1" stop-color="#130d20"/></linearGradient>
  <linearGradient id="curtain" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4b213e"/><stop offset="0.6" stop-color="#9a4058"/><stop offset="1" stop-color="#e27a67"/></linearGradient>
  <linearGradient id="board" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#193228"/><stop offset="1" stop-color="#0e2019"/></linearGradient>
  <radialGradient id="sunGlow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffe4ac" stop-opacity="0.95"/><stop offset="0.25" stop-color="#ffb87d" stop-opacity="0.55"/><stop offset="0.65" stop-color="#ff7f72" stop-opacity="0.18"/><stop offset="1" stop-color="#ff7f72" stop-opacity="0"/></radialGradient>
  <linearGradient id="ray" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#ffd9a1" stop-opacity="0.4"/><stop offset="1" stop-color="#ffb478" stop-opacity="0"/></linearGradient>
  <radialGradient id="vig" cx="0.5" cy="0.48" r="0.75"><stop offset="0.55" stop-color="#08040f" stop-opacity="0"/><stop offset="1" stop-color="#08040f" stop-opacity="0.72"/></radialGradient>
  <linearGradient id="floorGlow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb478" stop-opacity="0.38"/><stop offset="1" stop-color="#ffb478" stop-opacity="0"/></linearGradient>
</defs>
<rect width="1920" height="1080" fill="url(#wall)"/>
<rect x="0" y="0" width="1920" height="120" fill="#160f28"/>
<rect y="820" width="1920" height="260" fill="url(#floor)"/>
<rect x="0" y="815" width="1920" height="12" fill="#0e0919"/>
<rect x="88" y="96" width="1110" height="668" rx="6" fill="#120b22"/>
<rect x="104" y="112" width="1078" height="634" fill="url(#sky)"/>
<circle cx="940" cy="590" r="360" fill="url(#sunGlow)"/>
<circle cx="940" cy="592" r="82" fill="#ffdca0"/>
<circle cx="940" cy="592" r="64" fill="#fff0c8" opacity="0.55"/>
<g opacity="0.5">
  <ellipse cx="340" cy="310" rx="190" ry="26" fill="#712e6a"/><ellipse cx="430" cy="296" rx="130" ry="22" fill="#8d3a70"/>
  <ellipse cx="650" cy="390" rx="230" ry="24" fill="#b4496d"/><ellipse cx="760" cy="378" rx="120" ry="18" fill="#d05c6e"/>
  <ellipse cx="1030" cy="465" rx="150" ry="18" fill="#e8796d"/><ellipse cx="210" cy="500" rx="170" ry="20" fill="#a33f68" opacity="0.6"/>
</g>
{skyline}
{lights}
<g fill="#150d27">
  <rect x="96" y="104" width="20" height="648"/><rect x="452" y="104" width="16" height="648"/>
  <rect x="820" y="104" width="16" height="648"/><rect x="1170" y="104" width="20" height="648"/>
  <rect x="96" y="104" width="1094" height="18"/><rect x="96" y="408" width="1094" height="14"/><rect x="96" y="736" width="1094" height="22"/>
</g>
<g fill="#ffbd86" opacity="0.35">
  <rect x="96" y="122" width="1094" height="4"/><rect x="452" y="122" width="16" height="610"/><rect x="820" y="122" width="16" height="610"/>
</g>
<polygon points="452,422 820,422 1330,1080 520,1080" fill="url(#ray)" opacity="0.6"/>
<polygon points="110,422 452,422 640,1080 80,1080" fill="url(#ray)" opacity="0.36"/>
<polygon points="836,422 1170,422 1900,980 1330,1080" fill="url(#ray)" opacity="0.26"/>
<ellipse cx="820" cy="880" rx="650" ry="160" fill="url(#floorGlow)" opacity="0.7"/>
<path d="M60 62 C150 80 192 130 180 250 C168 380 150 500 92 760 L36 760 Z" fill="url(#curtain)" opacity="0.92"/>
<path d="M122 80 C170 220 130 470 86 700" stroke="#ffb286" stroke-width="5" fill="none" opacity="0.35"/>
<path d="M180 62 C246 100 252 200 236 340 C222 470 240 600 214 760 L170 760 C196 560 180 340 186 190 Z" fill="url(#curtain)" opacity="0.6"/>
<path d="M1178 62 C1272 86 1318 188 1298 330 C1282 450 1286 600 1230 760 L1182 760 Z" fill="url(#curtain)" opacity="0.86"/>
<path d="M1244 92 C1288 270 1262 520 1212 720" stroke="#ffb286" stroke-width="5" fill="none" opacity="0.32"/>
<rect x="1288" y="168" width="560" height="438" rx="12" fill="#5f4232"/>
<rect x="1300" y="180" width="536" height="414" rx="6" fill="url(#board)"/>
<rect x="1300" y="180" width="536" height="6" fill="#fff" opacity="0.06"/>
<g stroke="#f2ead2" stroke-linecap="round" fill="none" opacity="0.48">
  <path d="M1350 260 C1410 222 1500 240 1516 286 C1460 318 1378 310 1350 260 Z" stroke-width="4"/>
  <path d="M1368 425 L1470 425" stroke-width="4"/><path d="M1368 462 L1560 462" stroke-width="4"/><path d="M1368 500 L1502 500" stroke-width="4"/>
  <path d="M1604 292 C1640 250 1708 250 1744 292" stroke-width="5"/><path d="M1622 334 C1654 364 1700 364 1726 334" stroke-width="5"/>
  <circle cx="1674" cy="380" r="4" fill="#f2ead2"/>
  <path d="M1608 500 C1640 476 1692 482 1710 514 C1740 528 1756 552 1770 566" stroke-width="4"/>
  <path d="M1636 548 C1658 528 1688 530 1702 550" stroke-width="4"/>
</g>
<g fill="#e6dcc3" opacity="0.5">
  <rect x="1430" y="602" width="76" height="8" rx="4"/><rect x="1522" y="602" width="46" height="8" rx="4" fill="#ffd7ad"/><rect x="1364" y="602" width="40" height="8" rx="4"/>
</g>
<rect x="1288" y="600" width="560" height="18" rx="4" fill="#70503b"/>
<circle cx="1712" cy="102" r="42" fill="#160f28" stroke="#d6a874" stroke-width="3" opacity="0.85"/>
<circle cx="1712" cy="102" r="34" fill="#f0dfbe" opacity="0.9"/>
<path d="M1712 102 L1712 78 M1712 102 L1732 110" stroke="#3b2a22" stroke-width="4" stroke-linecap="round"/>
<circle cx="1712" cy="102" r="4" fill="#3b2a22"/>
{''.join(desks)}
<rect x="0" y="0" width="1920" height="70" fill="#0c0817" opacity="0.8"/>
{dust}
<rect width="1920" height="1080" fill="url(#vig)"/>
</svg>"""


def rooftop_night() -> str:
    rnd = random.Random(11)
    city_layers = []
    x = -20
    while x < 1940:
        w = rnd.randint(36, 90)
        h = rnd.randint(70, 230)
        y = 800 - h
        c = rnd.choice(["#1a2150", "#151b42", "#20265a", "#11173a"])
        city_layers.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h + 30}" fill="{c}"/>')
        for _ in range(int(w * h / 1200)):
            wx = x + rnd.randint(6, max(7, w - 10))
            wy = y + rnd.randint(10, max(12, h - 8))
            wc = rnd.choice(["#ffd58a", "#ffe9b8", "#8fd8ff", "#ffb78a"])
            city_layers.append(
                f'<rect x="{wx}" y="{wy}" width="4" height="6" fill="{wc}" opacity="{rnd.uniform(0.3, 0.9):.2f}"/>'
            )
        x += w + rnd.randint(4, 22)
    near = []
    for bx, bw, bh in [(80, 170, 360), (300, 120, 250), (1200, 150, 300), (1430, 200, 390), (1700, 160, 280), (900, 100, 220)]:
        by = 820 - bh
        near.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="{bh + 60}" fill="#0d1330"/>')
        near.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="5" fill="#6c7dca" opacity="0.25"/>')
        for row in range(int(bh / 34)):
            for col in range(int(bw / 28)):
                if rnd.random() < 0.28:
                    near.append(
                        f'<rect x="{bx + 12 + col * 28}" y="{by + 18 + row * 34}" width="10" height="14" '
                        f'fill="{rnd.choice(["#ffd58a", "#8fd8ff", "#ffb78a"])}" opacity="{rnd.uniform(0.35, 0.85):.2f}"/>'
                    )
    fence = []
    for i in range(-30, 34):
        xx = 960 + i * 64
        fence.append(f'<line x1="{xx}" y1="470" x2="{xx + 450}" y2="835" stroke="#a9b8e8" stroke-width="1.6" opacity="0.20"/>')
        fence.append(f'<line x1="{xx + 450}" y1="470" x2="{xx}" y2="835" stroke="#a9b8e8" stroke-width="1.6" opacity="0.20"/>')
    for px in [40, 280, 520, 760, 1000, 1240, 1480, 1720, 1900]:
        fence.append(f'<rect x="{px}" y="458" width="9" height="386" fill="#0b1027"/>')
        fence.append(f'<rect x="{px}" y="458" width="3" height="386" fill="#8395d8" opacity="0.35"/>')
    fence.append('<rect x="0" y="456" width="1920" height="9" fill="#0b1027"/>')
    fence.append('<rect x="0" y="456" width="1920" height="3" fill="#9db0ef" opacity="0.35"/>')
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050819"/><stop offset="0.35" stop-color="#0c1437"/><stop offset="0.66" stop-color="#1c2258"/><stop offset="0.86" stop-color="#34306f"/><stop offset="1" stop-color="#5d3c78"/></linearGradient>
  <radialGradient id="moonGlow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff6d8" stop-opacity="0.75"/><stop offset="0.22" stop-color="#c9d6ff" stop-opacity="0.32"/><stop offset="0.6" stop-color="#7f95ff" stop-opacity="0.1"/><stop offset="1" stop-color="#7f95ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="moon" cx="0.38" cy="0.34" r="0.72"><stop offset="0" stop-color="#fffdf1"/><stop offset="0.66" stop-color="#f1ead2"/><stop offset="1" stop-color="#c9c4b7"/></radialGradient>
  <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1d3c"/><stop offset="0.5" stop-color="#101328"/><stop offset="1" stop-color="#060811"/></linearGradient>
  <linearGradient id="cityHaze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4d3d85" stop-opacity="0"/><stop offset="0.85" stop-color="#b16a99" stop-opacity="0.35"/><stop offset="1" stop-color="#ffb07c" stop-opacity="0.18"/></linearGradient>
  <radialGradient id="vig" cx="0.5" cy="0.48" r="0.75"><stop offset="0.55" stop-color="#02030a" stop-opacity="0"/><stop offset="1" stop-color="#02030a" stop-opacity="0.78"/></radialGradient>
  <linearGradient id="puddle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffecc0" stop-opacity="0.45"/><stop offset="1" stop-color="#9ab6ff" stop-opacity="0.02"/></linearGradient>
  <linearGradient id="stair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1024"/><stop offset="1" stop-color="#060814"/></linearGradient>
</defs>
<rect width="1920" height="1080" fill="url(#sky)"/>
{stars(4, 230, 0, 0, 1920, 620)}
<circle cx="1430" cy="226" r="290" fill="url(#moonGlow)"/>
<circle cx="1430" cy="226" r="94" fill="url(#moon)"/>
<g fill="#b7b1a4" opacity="0.35"><ellipse cx="1400" cy="200" rx="22" ry="16"/><ellipse cx="1462" cy="246" rx="16" ry="12"/><ellipse cx="1418" cy="270" rx="12" ry="8"/><ellipse cx="1470" cy="180" rx="9" ry="7"/></g>
<g fill="#dfe7ff" opacity="0.07"><ellipse cx="520" cy="286" rx="340" ry="26"/><ellipse cx="900" cy="378" rx="280" ry="18"/><ellipse cx="1700" cy="430" rx="300" ry="22"/><ellipse cx="220" cy="470" rx="240" ry="16"/></g>
<rect x="0" y="520" width="1920" height="320" fill="url(#cityHaze)"/>
{''.join(city_layers)}
{''.join(near)}
<rect x="0" y="800" width="1920" height="30" fill="#0a0e23"/>
<circle cx="760" cy="688" r="110" fill="#ffb07c" opacity="0.1"/>
<circle cx="1110" cy="736" r="90" fill="#ff8d6b" opacity="0.08"/>
<rect x="0" y="826" width="1920" height="254" fill="url(#floor)"/>
<g stroke="#7e8bc8" opacity="0.12"><path d="M0 892 H1920 M0 990 H1920 M300 826 L-80 1080 M760 826 L620 1080 M1160 826 L1780 1080 M1600 826 L2060 1080"/></g>
<ellipse cx="1424" cy="952" rx="190" ry="36" fill="url(#puddle)" opacity="0.75"/>
<ellipse cx="410" cy="1004" rx="140" ry="22" fill="url(#puddle)" opacity="0.35"/>
<g>{''.join(fence)}</g>
<rect x="0" y="560" width="156" height="520" fill="url(#stair)"/>
<rect x="0" y="560" width="156" height="8" fill="#7c8bc6" opacity="0.28"/>
<rect x="44" y="640" width="76" height="190" rx="4" fill="#0a0d1c" stroke="#39436e" stroke-width="3"/>
<rect x="58" y="654" width="48" height="58" rx="3" fill="#ffcf8e" opacity="0.5"/>
<circle cx="104" cy="742" r="4" fill="#ffd79e"/>
<rect x="30" y="588" width="20" height="8" rx="4" fill="#ff645c"/>
<circle cx="40" cy="592" r="22" fill="#ff645c" opacity="0.15"/>
<g fill="#0a0e20">
  <rect x="1680" y="560" width="188" height="160" rx="14"/><polygon points="1672,560 1774,500 1876,560"/>
  <rect x="1702" y="720" width="16" height="110"/><rect x="1830" y="720" width="16" height="110"/>
  <path d="M1718 735 L1830 790 M1830 735 L1718 790" stroke="#0a0e20" stroke-width="10"/>
</g>
<g stroke="#8a97d8" opacity="0.2"><path d="M1700 580 H1848 M1700 606 H1848 M1700 632 H1848 M1700 658 H1848"/></g>
<g stroke="#aab8f0" opacity="0.4" stroke-width="3"><path d="M1774 500 L1672 560 M1774 500 L1876 560"/></g>
<g stroke="#0a0e20" stroke-width="7" stroke-linecap="round"><path d="M1150 820 V380 M1118 430 H1182 M1128 470 H1172"/></g>
<circle cx="1150" cy="374" r="8" fill="#ff5e6e"/>
<circle cx="1150" cy="374" r="26" fill="#ff5e6e" opacity="0.15"/>
<g stroke="#080b18" stroke-width="12" stroke-linecap="round"><path d="M0 820 H1920"/></g>
<rect width="1920" height="1080" fill="url(#vig)"/>
</svg>"""


def rain_street() -> str:
    rnd = random.Random(23)
    drops = []
    for _ in range(180):
        x1 = rnd.uniform(-100, 2020)
        y1 = rnd.uniform(-140, 1060)
        drops.append(
            f'<line x1="{x1:.0f}" y1="{y1:.0f}" x2="{x1 - 26:.0f}" y2="{y1 + 110:.0f}" '
            f'stroke="#bfe9ff" stroke-width="{rnd.choice([1, 1, 1.4, 2])}" opacity="{rnd.uniform(0.08, 0.28):.2f}"/>'
        )
    rain = "".join(drops)

    def facade(side: int) -> str:
        out = []
        if side == 0:
            out.append('<polygon points="0,0 560,0 750,640 750,820 340,1080 0,1080" fill="#0b1a27"/>')
            out.append('<polygon points="0,0 560,0 750,640 750,820 340,1080 0,1080" fill="url(#leftShade)"/>')
            for row in range(4):
                for col in range(4):
                    x0 = 46 + col * 118 + row * 18
                    y0 = 128 + row * 156 + col * 52
                    w = 76 - row * 9
                    h = 92 - row * 12
                    lit = (row + col) % 4 == 1
                    fill = "#ffd188" if lit else "#132a37"
                    op = 0.62 if lit else 0.85
                    out.append(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="3" fill="{fill}" opacity="{op}"/>')
                    out.append(f'<rect x="{x0 + w / 2 - 2}" y="{y0}" width="4" height="{h}" fill="#08141e"/>')
                    out.append(f'<rect x="{x0}" y="{y0 + h / 2 - 2}" width="{w}" height="4" fill="#08141e"/>')
            out.append('<rect x="566" y="246" width="124" height="330" rx="14" fill="#17111c" stroke="#ff5b9a" stroke-width="5"/>')
            out.append('<rect x="580" y="260" width="96" height="302" rx="8" fill="#ff4d8d" opacity="0.14"/>')
            for i in range(4):
                out.append(f'<rect x="606" y="{290 + i * 62}" width="44" height="34" rx="8" fill="#ff6aa2" opacity="0.92"/>')
                out.append(f'<rect x="616" y="{299 + i * 62}" width="24" height="16" rx="5" fill="#ffe1ed" opacity="0.85"/>')
            out.append('<rect x="560" y="238" width="136" height="346" rx="18" fill="none" stroke="#ff85b3" stroke-width="2" opacity="0.5"/>')
            out.append('<ellipse cx="628" cy="410" rx="170" ry="230" fill="#ff4d8d" opacity="0.1"/>')
        else:
            out.append('<polygon points="1920,0 1360,0 1170,640 1170,820 1580,1080 1920,1080" fill="#0b1a27"/>')
            out.append('<polygon points="1920,0 1360,0 1170,640 1170,820 1580,1080 1920,1080" fill="url(#rightShade)"/>')
            for row in range(4):
                for col in range(4):
                    x0 = 1874 - col * 118 - row * 18
                    y0 = 128 + row * 156 + col * 52
                    w = 76 - row * 9
                    h = 92 - row * 12
                    lit = (row + col) % 5 == 2
                    fill = "#9ce6ff" if lit else "#132a37"
                    op = 0.5 if lit else 0.85
                    out.append(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="3" fill="{fill}" opacity="{op}"/>')
                    out.append(f'<rect x="{x0 + w / 2 - 2}" y="{y0}" width="4" height="{h}" fill="#08141e"/>')
                    out.append(f'<rect x="{x0}" y="{y0 + h / 2 - 2}" width="{w}" height="4" fill="#08141e"/>')
            out.append('<rect x="1236" y="206" width="116" height="252" rx="12" fill="#0f2128" stroke="#56e1ff" stroke-width="5"/>')
            out.append('<rect x="1250" y="220" width="88" height="224" rx="7" fill="#3fd9ff" opacity="0.13"/>')
            for i in range(3):
                out.append(f'<rect x="1270" y="{252 + i * 60}" width="48" height="36" rx="8" fill="#63e7ff" opacity="0.88"/>')
                out.append(f'<rect x="1280" y="{262 + i * 60}" width="28" height="16" rx="5" fill="#e8fbff" opacity="0.85"/>')
            out.append('<ellipse cx="1294" cy="332" rx="170" ry="220" fill="#3fd9ff" opacity="0.09"/>')
            out.append('<rect x="1216" y="0" width="44" height="306" rx="8" fill="#ffae52" opacity="0.85"/>')
            out.append('<rect x="1226" y="22" width="24" height="250" rx="6" fill="#ffe0a8" opacity="0.8"/>')
            out.append('<ellipse cx="1238" cy="150" rx="120" ry="210" fill="#ffae52" opacity="0.1"/>')
        return "".join(out)

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06101b"/><stop offset="0.55" stop-color="#0d2632"/><stop offset="0.78" stop-color="#17424a"/><stop offset="1" stop-color="#0b2029"/></linearGradient>
  <linearGradient id="street" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12333d"/><stop offset="0.45" stop-color="#0a1c26"/><stop offset="1" stop-color="#050d14"/></linearGradient>
  <linearGradient id="leftShade" x1="0" y1="0" x2="1" y2="0.3"><stop offset="0" stop-color="#03080f"/><stop offset="1" stop-color="#0e2530"/></linearGradient>
  <linearGradient id="rightShade" x1="1" y1="0" x2="0" y2="0.3"><stop offset="0" stop-color="#03080f"/><stop offset="1" stop-color="#0e2530"/></linearGradient>
  <radialGradient id="fog" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#69d7d0" stop-opacity="0.26"/><stop offset="1" stop-color="#69d7d0" stop-opacity="0"/></radialGradient>
  <radialGradient id="vig" cx="0.5" cy="0.48" r="0.72"><stop offset="0.5" stop-color="#01050a" stop-opacity="0"/><stop offset="1" stop-color="#01050a" stop-opacity="0.8"/></radialGradient>
  <linearGradient id="lampGlow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9a0" stop-opacity="0.55"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></linearGradient>
  <linearGradient id="reflectPink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5b9a" stop-opacity="0.5"/><stop offset="1" stop-color="#ff5b9a" stop-opacity="0"/></linearGradient>
  <linearGradient id="reflectCyan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#56e1ff" stop-opacity="0.45"/><stop offset="1" stop-color="#56e1ff" stop-opacity="0"/></linearGradient>
</defs>
<rect width="1920" height="1080" fill="url(#bg)"/>
<ellipse cx="960" cy="640" rx="560" ry="240" fill="url(#fog)"/>
<rect x="880" y="520" width="160" height="330" fill="#4fb3b6" opacity="0.11"/>
<ellipse cx="960" cy="800" rx="250" ry="90" fill="#72d2c9" opacity="0.10"/>
<polygon points="0,760 760,760 960,800 1160,760 1920,760 1920,1080 0,1080" fill="url(#street)"/>
{facade(0)}
{facade(1)}
<g fill="#08151f" opacity="0.95"><rect x="812" y="470" width="120" height="330"/><rect x="970" y="520" width="88" height="280"/><rect x="1080" y="500" width="100" height="300"/><polygon points="812,470 872,432 932,470"/></g>
<g fill="#ffd38f" opacity="0.55"><rect x="840" y="520" width="8" height="12"/><rect x="870" y="520" width="8" height="12"/><rect x="840" y="560" width="8" height="12"/><rect x="900" y="560" width="8" height="12"/><rect x="992" y="560" width="8" height="12"/><rect x="1022" y="600" width="8" height="12"/></g>
<polygon points="960,810 1120,1080 760,1080" fill="#1e4853" opacity="0.55"/>
<polygon points="960,820 1000,1080 880,1080" fill="url(#reflectCyan)" opacity="0.6"/>
<polygon points="700,830 560,1080 820,1080" fill="url(#reflectPink)" opacity="0.5"/>
<polygon points="1280,830 1440,1080 1120,1080" fill="url(#reflectCyan)" opacity="0.42"/>
<g stroke="#8be1e0" opacity="0.2"><path d="M0 880 H1920 M0 980 H1920"/></g>
<g fill="#a7f3ee" opacity="0.2"><ellipse cx="420" cy="910" rx="130" ry="10"/><ellipse cx="1420" cy="950" rx="150" ry="12"/><ellipse cx="880" cy="1010" rx="190" ry="14"/><ellipse cx="1660" cy="1020" rx="120" ry="10"/></g>
<g>
  <rect x="1510" y="260" width="12" height="680" fill="#071018"/>
  <path d="M1516 264 C1540 218 1610 214 1650 246" stroke="#071018" stroke-width="12" fill="none" stroke-linecap="round"/>
  <rect x="1628" y="238" width="56" height="20" rx="9" fill="#ffe0a6"/>
  <ellipse cx="1656" cy="258" rx="70" ry="240" fill="url(#lampGlow)" opacity="0.55"/>
  <ellipse cx="1656" cy="430" rx="150" ry="170" fill="#ffcf8e" opacity="0.1"/>
  <rect x="300" y="330" width="10" height="570" fill="#071018"/>
  <path d="M305 334 C285 294 235 288 204 314" stroke="#071018" stroke-width="10" fill="none" stroke-linecap="round"/>
  <rect x="176" y="306" width="48" height="18" rx="8" fill="#ffe0a6"/>
  <ellipse cx="200" cy="324" rx="56" ry="190" fill="url(#lampGlow)" opacity="0.42"/>
</g>
<g stroke="#050c12" stroke-width="3" fill="none" opacity="0.8"><path d="M0 170 C420 260 760 270 1240 190 C1540 140 1760 150 1920 190"/><path d="M0 240 C360 330 820 330 1260 250"/></g>
{rain}
<rect width="1920" height="1080" fill="url(#vig)"/>
</svg>"""


def morning_gate() -> str:
    rnd = random.Random(31)
    blossoms = []
    for _ in range(130):
        x = rnd.uniform(0, 1920)
        y = rnd.uniform(0, 430)
        if x < 520 or x > 1400:
            blossoms.append(
                f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{rnd.uniform(6, 20):.0f}" fill="{rnd.choice(["#ffc7d8", "#ffdbe6", "#f6a6c1", "#fff1f5"])}" opacity="{rnd.uniform(0.45, 0.9):.2f}"/>'
            )
    petals = "".join(
        f'<ellipse cx="{px:.0f}" cy="{py:.0f}" rx="{rx:.0f}" ry="{ry:.0f}" fill="#ffd7e2" opacity="{o:.2f}" transform="rotate({rot:.0f} {px:.0f} {py:.0f})"/>'
        for px, py, rx, ry, o, rot in [
            (rnd.uniform(0, 1920), rnd.uniform(120, 980), rnd.uniform(4, 8), rnd.uniform(2, 4), rnd.uniform(0.3, 0.75), rnd.uniform(-40, 40))
            for _ in range(42)
        ]
    )
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5c5a96"/><stop offset="0.4" stop-color="#c67f9f"/><stop offset="0.68" stop-color="#f7b38f"/><stop offset="0.88" stop-color="#ffe0ac"/><stop offset="1" stop-color="#fff2d2"/></linearGradient>
  <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff7dc" stop-opacity="1"/><stop offset="0.2" stop-color="#ffe3a3" stop-opacity="0.8"/><stop offset="0.55" stop-color="#ffb27e" stop-opacity="0.25"/><stop offset="1" stop-color="#ffb27e" stop-opacity="0"/></radialGradient>
  <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6e7684"/><stop offset="0.5" stop-color="#9d8f98"/><stop offset="1" stop-color="#4e5364"/></linearGradient>
  <linearGradient id="path" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4d8b6"/><stop offset="1" stop-color="#b8a0a4"/></linearGradient>
  <linearGradient id="bldg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7e6e8c"/><stop offset="1" stop-color="#4b4868"/></linearGradient>
  <radialGradient id="vig" cx="0.5" cy="0.46" r="0.75"><stop offset="0.55" stop-color="#1a1030" stop-opacity="0"/><stop offset="1" stop-color="#1a1030" stop-opacity="0.55"/></radialGradient>
</defs>
<rect width="1920" height="1080" fill="url(#sky)"/>
<circle cx="960" cy="760" r="420" fill="url(#sun)"/>
<circle cx="960" cy="760" r="74" fill="#fff4d5" opacity="0.95"/>
<g fill="#fff" opacity="0.28"><ellipse cx="380" cy="300" rx="300" ry="28"/><ellipse cx="620" cy="350" rx="190" ry="20"/><ellipse cx="1420" cy="270" rx="260" ry="24"/><ellipse cx="1180" cy="390" rx="170" ry="18"/></g>
<g fill="#8c7898" opacity="0.45"><rect x="620" y="600" width="52" height="200"/><rect x="690" y="560" width="66" height="240"/><rect x="780" y="610" width="44" height="190"/><rect x="840" y="580" width="70" height="220"/><rect x="1040" y="560" width="72" height="240"/><rect x="1130" y="610" width="50" height="190"/><rect x="1200" y="585" width="70" height="215"/></g>
<g>
  <rect x="530" y="400" width="860" height="370" fill="url(#bldg)"/>
  <polygon points="500,400 960,320 1420,400" fill="#5a547c"/>
  <rect x="860" y="548" width="200" height="240" fill="#343452"/>
  <polygon points="840,560 960,470 1080,560" fill="#46446a"/>
  <g fill="#ffd695" opacity="0.75"><rect x="596" y="456" width="70" height="56" rx="3"/><rect x="700" y="456" width="70" height="56" rx="3"/><rect x="804" y="456" width="70" height="56" rx="3"/><rect x="1146" y="456" width="70" height="56" rx="3"/><rect x="1250" y="456" width="70" height="56" rx="3"/><rect x="596" y="556" width="70" height="56" rx="3"/><rect x="700" y="556" width="70" height="56" rx="3"/><rect x="1146" y="556" width="70" height="56" rx="3"/><rect x="1250" y="556" width="70" height="56" rx="3"/></g>
  <g fill="#3d3c5c"><rect x="631" y="456" width="5" height="56"/><rect x="735" y="456" width="5" height="56"/><rect x="839" y="456" width="5" height="56"/><rect x="1181" y="456" width="5" height="56"/><rect x="1285" y="456" width="5" height="56"/><rect x="631" y="556" width="5" height="56"/><rect x="735" y="556" width="5" height="56"/><rect x="1181" y="556" width="5" height="56"/><rect x="1285" y="556" width="5" height="56"/></g>
  <circle cx="960" cy="382" r="34" fill="#f4e6cc" stroke="#6a5b77" stroke-width="5"/>
  <path d="M960 382 V360 M960 382 L976 390" stroke="#55465f" stroke-width="4" stroke-linecap="round"/>
</g>
<rect x="0" y="770" width="1920" height="310" fill="url(#ground)"/>
<polygon points="960,770 1140,1080 780,1080" fill="url(#path)" opacity="0.88"/>
<g stroke="#7c7386" opacity="0.35"><path d="M0 850 H1920 M0 940 H1920 M0 1040 H1920"/></g>
<g>
  <rect x="600" y="500" width="70" height="500" fill="#6f6680"/><rect x="586" y="480" width="98" height="36" rx="5" fill="#8b8199"/>
  <rect x="1250" y="500" width="70" height="500" fill="#6f6680"/><rect x="1236" y="480" width="98" height="36" rx="5" fill="#8b8199"/>
  <rect x="588" y="610" width="94" height="70" rx="4" fill="#d7c7bd" opacity="0.85"/><rect x="1238" y="610" width="94" height="70" rx="4" fill="#d7c7bd" opacity="0.85"/>
  <g stroke="#4d465d" stroke-width="4" opacity="0.5"><path d="M604 628 H666 M604 646 H666 M604 664 H656 M1254 628 H1316 M1254 646 H1316 M1254 664 H1306"/></g>
</g>
<g>
  <path d="M160 820 C190 660 150 500 110 330 M110 330 C40 250 24 160 44 70 M110 330 C190 230 290 200 360 120 M110 330 C240 330 340 380 450 350" stroke="#3c3047" stroke-width="34" fill="none" stroke-linecap="round"/>
  <path d="M1740 820 C1700 620 1750 460 1800 320 M1800 320 C1880 240 1900 140 1880 60 M1800 320 C1710 240 1620 200 1540 150 M1800 320 C1660 340 1560 400 1470 380" stroke="#3c3047" stroke-width="34" fill="none" stroke-linecap="round"/>
</g>
{''.join(blossoms)}
{petals}
<rect width="1920" height="1080" fill="url(#vig)"/>
</svg>"""


def main() -> None:
    write("bg/classroom_sunset.svg", classroom_sunset())
    write("bg/rooftop_night.svg", rooftop_night())
    write("bg/rain_street.svg", rain_street())
    write("bg/morning_gate.svg", morning_gate())
    print("backgrounds done")


if __name__ == "__main__":
    main()
