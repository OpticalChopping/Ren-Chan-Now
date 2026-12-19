#!/usr/bin/env python3
"""Procedurally draw the StageLab demo character sprites (original SVG artwork)."""
from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEMO = ROOT / "public" / "demo"


def write(rel: str, text: str) -> None:
    p = DEMO / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, encoding="utf-8")


def char_svg(character: str, expression: str) -> str:
    if character == "shizuku":
        H = dict(
            hair_hi="#3b4f88", hair_mid="#1f2c56", hair_lo="#0e1532", hair_shine="#9bd7ff",
            iris_hi="#8fd9ff", iris_mid="#3f86c9", iris_lo="#152f68", eye_shadow="#325e9e",
            skin="#ffe8dc", skin_shadow="#f0c4b9", outfit="sailor", accent="#6fc3ff", accent_dark="#2c5c96",
            ribbon="#f26f8c", ribbon_dark="#c13f63", long_hair=True,
        )
    else:
        H = dict(
            hair_hi="#965f46", hair_mid="#6e4233", hair_lo="#3a211d", hair_shine="#ffcfa8",
            iris_hi="#ffd7a1", iris_mid="#ef8b52", iris_lo="#8e3e2a", eye_shadow="#b85f39",
            skin="#ffe9dd", skin_shadow="#f2c6b8", outfit="cardigan", accent="#f3d7b6", accent_dark="#d3ab82",
            ribbon="#e9555a", ribbon_dark="#b5333e", long_hair=False,
        )

    if expression == "smile":
        mouth = '<path d="M 368 492 Q 400 530 432 492 Q 400 508 368 492 Z" fill="#b64c58"/><path d="M 380 510 Q 400 522 420 510 Q 400 518 380 510 Z" fill="#f48b8e" opacity="0.8"/>'
        brow_l = '<path d="M 300 336 Q 330 318 372 330" stroke="#3a2a38" stroke-width="6" fill="none" stroke-linecap="round"/>'
        brow_r = '<path d="M 500 336 Q 470 318 428 330" stroke="#3a2a38" stroke-width="6" fill="none" stroke-linecap="round"/>'
        blush_op = 0.5
        eye_open = 1.0
    elif expression == "sad":
        mouth = '<path d="M 374 512 Q 400 492 426 512" stroke="#a84855" stroke-width="6" fill="none" stroke-linecap="round"/>'
        brow_l = '<path d="M 296 336 Q 330 338 370 316" stroke="#3a2a38" stroke-width="6" fill="none" stroke-linecap="round"/>'
        brow_r = '<path d="M 504 336 Q 470 338 430 316" stroke="#3a2a38" stroke-width="6" fill="none" stroke-linecap="round"/>'
        blush_op = 0.22
        eye_open = 0.86
    elif expression == "surprised":
        mouth = '<ellipse cx="400" cy="504" rx="15" ry="20" fill="#9d3f4c"/><ellipse cx="400" cy="511" rx="9" ry="10" fill="#e8757d"/>'
        brow_l = '<path d="M 292 320 Q 330 294 374 310" stroke="#3a2a38" stroke-width="7" fill="none" stroke-linecap="round"/>'
        brow_r = '<path d="M 508 320 Q 470 294 426 310" stroke="#3a2a38" stroke-width="7" fill="none" stroke-linecap="round"/>'
        blush_op = 0.34
        eye_open = 1.12
    else:
        mouth = '<path d="M 376 500 Q 400 514 424 500" stroke="#a84855" stroke-width="6" fill="none" stroke-linecap="round"/>'
        brow_l = '<path d="M 298 330 Q 332 318 372 328" stroke="#3a2a38" stroke-width="6" fill="none" stroke-linecap="round"/>'
        brow_r = '<path d="M 502 330 Q 468 318 428 328" stroke="#3a2a38" stroke-width="6" fill="none" stroke-linecap="round"/>'
        blush_op = 0.32
        eye_open = 1.0

    eye_ry = 30 * eye_open
    iris_r = 25 if expression != "surprised" else 21
    tear = (
        '<path d="M 300 430 C 296 460 300 486 310 506 C 302 478 304 452 312 436 Z" fill="#b9e7ff" opacity="0.9"/>'
        if expression == "sad"
        else ""
    )

    if H["long_hair"]:
        hair_back = f"""
  <path d="M 400 112 C 252 104 172 214 182 380 C 188 512 152 730 120 1010 C 180 1040 252 1022 286 984 C 272 870 292 720 304 600 C 280 740 288 850 268 946 C 320 950 352 900 362 840 L 430 840 C 448 900 486 946 536 946 C 516 850 522 740 500 606 C 512 736 532 882 520 990 C 558 1030 634 1040 690 1010 C 650 730 616 512 620 380 C 630 214 548 104 400 112 Z" fill="url(#hairBack)"/>
  <path d="M 220 420 C 196 600 186 760 168 930 M 588 420 C 610 600 624 760 642 930" stroke="{H['hair_shine']}" stroke-width="10" fill="none" opacity="0.16" stroke-linecap="round"/>
  <path d="M 250 420 C 232 560 222 680 214 800 M 552 420 C 570 560 582 680 590 800" stroke="{H['hair_lo']}" stroke-width="20" fill="none" opacity="0.5" stroke-linecap="round"/>
"""
    else:
        hair_back = f"""
  <path d="M 400 112 C 256 104 180 208 190 364 C 194 460 208 540 250 620 C 262 660 292 700 330 724 C 354 690 370 660 380 630 L 426 630 C 438 664 458 694 482 720 C 522 690 548 648 560 600 C 592 520 606 440 610 364 C 620 208 544 104 400 112 Z" fill="url(#hairBack)"/>
  <path d="M 250 520 C 240 580 244 630 264 678 M 550 520 C 562 580 560 628 544 670" stroke="{H['hair_shine']}" stroke-width="10" fill="none" opacity="0.18" stroke-linecap="round"/>
  <path d="M 210 420 C 202 500 214 570 240 626 M 594 420 C 604 500 592 570 568 626" stroke="{H['hair_lo']}" stroke-width="24" fill="none" opacity="0.4" stroke-linecap="round"/>
"""

    if H["outfit"] == "sailor":
        body = f"""
  <path d="M 352 590 C 322 612 290 636 246 652 C 160 690 92 760 72 880 C 58 968 40 1084 30 1200 L 770 1200 C 760 1084 742 968 728 880 C 708 760 640 690 554 652 C 510 636 478 612 448 590 Z" fill="#f5f3f7"/>
  <path d="M 246 652 C 160 690 92 760 72 880 C 58 968 40 1084 30 1200 L 142 1200 C 156 980 188 800 280 690 Z" fill="#c9d6ee" opacity="0.55"/>
  <path d="M 554 652 C 640 690 708 760 728 880 C 742 968 760 1084 770 1200 L 658 1200 C 644 980 612 800 520 690 Z" fill="#b6c7e6" opacity="0.55"/>
  <path d="M 300 658 L 400 800 L 500 658 L 548 704 L 470 1200 L 330 1200 L 252 704 Z" fill="#1e315c"/>
  <path d="M 300 658 L 400 800 L 500 658 L 462 640 L 400 722 L 338 640 Z" fill="#f7f8fc"/>
  <path d="M 300 658 L 252 704 L 330 1200 L 354 1200 L 304 760 L 342 648 Z" fill="#3c5b92" opacity="0.85"/>
  <path d="M 500 658 L 548 704 L 470 1200 L 446 1200 L 496 760 L 458 648 Z" fill="#3c5b92" opacity="0.85"/>
  <path d="M 400 800 C 376 800 340 790 322 760 C 318 788 332 818 360 832 C 344 848 330 868 326 892 C 356 890 384 872 400 846 C 416 872 444 890 474 892 C 470 868 456 848 440 832 C 468 818 482 788 478 760 C 460 790 424 800 400 800 Z" fill="{H['ribbon']}"/>
  <path d="M 400 800 C 388 816 380 834 376 856 M 400 800 C 412 816 420 834 424 856" stroke="{H['ribbon_dark']}" stroke-width="5" fill="none" stroke-linecap="round"/>
  <circle cx="400" cy="800" r="18" fill="{H['ribbon_dark']}"/>
  <path d="M 250 760 C 232 840 226 920 226 1010 M 550 760 C 568 840 574 920 574 1010" stroke="#b8c6df" stroke-width="5" fill="none" opacity="0.8"/>
  <path d="M 180 840 C 160 910 156 980 160 1040 M 620 840 C 640 910 644 980 640 1040" stroke="#a9bcdc" stroke-width="5" fill="none" opacity="0.55"/>
"""
    else:
        body = f"""
  <path d="M 352 590 C 322 612 290 636 246 652 C 160 690 92 760 72 880 C 58 968 40 1084 30 1200 L 770 1200 C 760 1084 742 968 728 880 C 708 760 640 690 554 652 C 510 636 478 612 448 590 Z" fill="{H['accent']}"/>
  <path d="M 330 624 L 400 742 L 470 624 L 520 656 L 492 1200 L 308 1200 L 280 656 Z" fill="#fbf7f2"/>
  <path d="M 300 640 L 400 770 L 500 640 L 554 672 L 530 1200 L 470 1200 L 490 700 L 400 820 L 310 700 L 330 1200 L 270 1200 L 246 672 Z" fill="{H['accent_dark']}" opacity="0.85"/>
  <path d="M 300 640 L 400 770 L 500 640 L 462 620 L 400 704 L 338 620 Z" fill="#fffdf9"/>
  <path d="M 354 606 L 400 690 L 446 606 L 422 604 L 400 642 L 378 604 Z" fill="{H['ribbon']}"/>
  <path d="M 400 690 C 378 690 352 680 338 656 C 334 684 350 712 374 722 C 356 736 342 756 336 780 C 366 778 390 760 400 736 C 410 760 434 778 464 780 C 458 756 444 736 426 722 C 450 712 466 684 462 656 C 448 680 422 690 400 690 Z" fill="{H['ribbon']}"/>
  <circle cx="400" cy="704" r="14" fill="{H['ribbon_dark']}"/>
  <path d="M 246 700 C 236 820 240 960 250 1080 M 554 700 C 564 820 560 960 550 1080" stroke="#b88f67" stroke-width="6" fill="none" opacity="0.55"/>
  <g fill="#b48a63" opacity="0.75"><circle cx="392" cy="900" r="7"/><circle cx="392" cy="968" r="7"/><circle cx="392" cy="1036" r="7"/></g>
  <path d="M 208 820 C 196 900 194 990 200 1070 M 592 820 C 604 900 606 990 600 1070" stroke="#c69a6d" stroke-width="6" fill="none" opacity="0.5"/>
"""

    face = f"""
  <ellipse cx="264" cy="384" rx="26" ry="40" fill="{H['skin']}"/>
  <ellipse cx="536" cy="384" rx="26" ry="40" fill="{H['skin']}"/>
  <path d="M 400 150 C 296 150 258 244 258 348 C 258 446 314 542 400 572 C 486 542 542 446 542 348 C 542 244 504 150 400 150 Z" fill="url(#skin)"/>
  <path d="M 258 348 C 258 446 314 542 400 572 C 430 562 454 544 472 522 C 418 546 344 520 314 456 C 296 418 292 382 292 348 Z" fill="{H['skin_shadow']}" opacity="0.45"/>
  <path d="M 352 522 L 350 630 C 366 660 434 660 450 630 L 448 522 Z" fill="{H['skin']}"/>
  <path d="M 352 540 C 374 588 434 588 452 546 L 450 630 C 430 650 370 650 350 630 Z" fill="{H['skin_shadow']}" opacity="0.6"/>
  <ellipse cx="304" cy="472" rx="42" ry="18" fill="#ff8f9f" opacity="{blush_op}"/>
  <ellipse cx="496" cy="472" rx="42" ry="18" fill="#ff8f9f" opacity="{blush_op}"/>
  <g stroke="#ff8f9f" stroke-width="4" opacity="{blush_op * 0.75:.2f}" stroke-linecap="round">
    <path d="M 288 470 L 300 464 M 302 474 L 314 468 M 316 478 L 328 472"/>
    <path d="M 496 470 L 508 464 M 510 474 L 522 468 M 524 478 L 536 472"/>
  </g>
  {brow_l}
  {brow_r}
  <g>
    <path d="M 298 396 Q 338 356 380 392 Q 342 438 298 396 Z" fill="#fffdfb"/>
    <path d="M 420 392 Q 462 356 502 396 Q 458 438 420 392 Z" fill="#fffdfb"/>
    <ellipse cx="340" cy="398" rx="{iris_r}" ry="{eye_ry:.1f}" fill="url(#iris)"/>
    <ellipse cx="460" cy="398" rx="{iris_r}" ry="{eye_ry:.1f}" fill="url(#iris)"/>
    <ellipse cx="340" cy="400" rx="11" ry="{14 * eye_open:.1f}" fill="#131a2e"/>
    <ellipse cx="460" cy="400" rx="11" ry="{14 * eye_open:.1f}" fill="#131a2e"/>
    <circle cx="330" cy="386" r="8" fill="#ffffff" opacity="0.95"/>
    <circle cx="450" cy="386" r="8" fill="#ffffff" opacity="0.95"/>
    <circle cx="350" cy="410" r="4" fill="#ffffff" opacity="0.7"/>
    <circle cx="470" cy="410" r="4" fill="#ffffff" opacity="0.7"/>
    <path d="M 296 394 Q 336 352 382 388" stroke="#2b2030" stroke-width="9" fill="none" stroke-linecap="round"/>
    <path d="M 418 388 Q 464 352 504 394" stroke="#2b2030" stroke-width="9" fill="none" stroke-linecap="round"/>
    <path d="M 300 384 Q 288 378 282 366 M 500 384 Q 512 378 518 366" stroke="#2b2030" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M 304 418 Q 340 440 376 414" stroke="#c5a4a6" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"/>
    <path d="M 424 414 Q 460 440 496 418" stroke="#c5a4a6" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"/>
    {tear}
  </g>
  <path d="M 400 452 Q 408 462 398 468" stroke="{H['skin_shadow']}" stroke-width="4" fill="none" stroke-linecap="round"/>
  {mouth}
"""

    if H["long_hair"]:
        bangs = f"""
  <path d="M 400 108 C 282 108 214 196 220 344 C 232 304 258 280 286 266 C 300 302 306 326 310 350 C 320 306 336 274 356 254 C 378 292 392 322 402 354 C 422 310 448 278 476 258 C 496 288 514 318 520 356 C 532 320 548 292 570 274 C 600 304 614 334 614 372 C 636 250 576 108 400 108 Z" fill="url(#hairFront)"/>
  <path d="M 296 250 C 276 320 274 400 284 480 C 268 560 258 640 258 720 C 248 640 240 560 242 480 C 238 380 250 300 276 246 Z" fill="{H['hair_mid']}"/>
  <path d="M 506 250 C 528 320 534 400 524 480 C 538 560 548 640 550 720 C 558 640 564 560 560 480 C 562 380 548 300 522 246 Z" fill="{H['hair_mid']}"/>
  <path d="M 246 350 C 238 470 236 600 226 720 M 554 350 C 562 470 564 600 574 720" stroke="{H['hair_shine']}" stroke-width="7" fill="none" opacity="0.28" stroke-linecap="round"/>
  <path d="M 286 264 C 300 260 318 260 332 268 M 386 250 C 402 250 420 254 434 262 M 472 258 C 490 256 506 262 520 274" stroke="{H['hair_shine']}" stroke-width="7" fill="none" opacity="0.36" stroke-linecap="round"/>
  <path d="M 330 174 C 380 148 452 150 500 184" stroke="{H['hair_shine']}" stroke-width="12" fill="none" opacity="0.32" stroke-linecap="round"/>
  <g transform="translate(522 252) rotate(12)">
    <path d="M 0 -34 L 9 -10 L 34 -9 L 14 7 L 21 32 L 0 17 L -21 32 L -14 7 L -34 -9 L -9 -10 Z" fill="{H['hair_shine']}" stroke="#f2f8ff" stroke-width="3"/>
    <circle cx="0" cy="0" r="6" fill="#ffffff" opacity="0.9"/>
  </g>
"""
    else:
        bangs = f"""
  <path d="M 400 108 C 286 108 216 194 220 336 C 234 300 256 276 284 262 C 302 300 314 330 322 354 C 330 310 344 276 362 256 C 384 296 400 328 412 360 C 430 316 454 282 480 260 C 498 290 514 320 520 356 C 536 320 556 296 578 278 C 604 310 616 342 618 380 C 640 252 578 108 400 108 Z" fill="url(#hairFront)"/>
  <path d="M 292 252 C 268 318 264 404 282 476 C 264 522 254 574 256 628 C 240 570 232 512 240 456 C 236 366 250 296 274 244 Z" fill="{H['hair_mid']}"/>
  <path d="M 510 252 C 534 318 540 400 522 474 C 540 520 550 570 550 622 C 564 564 572 508 564 454 C 566 366 550 296 526 244 Z" fill="{H['hair_mid']}"/>
  <path d="M 404 114 C 390 64 430 40 468 58 C 436 64 426 88 438 118 Z" fill="{H['hair_hi']}"/>
  <path d="M 286 262 C 300 258 318 258 332 266 M 388 248 C 404 248 422 252 436 260 M 478 258 C 494 256 510 262 524 274" stroke="{H['hair_shine']}" stroke-width="7" fill="none" opacity="0.4" stroke-linecap="round"/>
  <path d="M 326 170 C 380 144 452 146 502 180" stroke="{H['hair_shine']}" stroke-width="12" fill="none" opacity="0.36" stroke-linecap="round"/>
  <g transform="translate(296 248) rotate(-16)">
    <rect x="0" y="0" width="64" height="16" rx="8" fill="{H['ribbon']}"/>
    <rect x="12" y="22" width="64" height="16" rx="8" fill="#ffd27a"/>
    <rect x="14" y="3" width="18" height="10" rx="5" fill="#ffffff" opacity="0.45"/>
  </g>
"""

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1200" viewBox="0 0 800 1200">
<defs>
  <linearGradient id="skin" x1="0" y1="0" x2="0.2" y2="1"><stop offset="0" stop-color="#fff2e9"/><stop offset="0.65" stop-color="{H['skin']}"/><stop offset="1" stop-color="{H['skin_shadow']}"/></linearGradient>
  <linearGradient id="hairBack" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="{H['hair_hi']}"/><stop offset="0.4" stop-color="{H['hair_mid']}"/><stop offset="1" stop-color="{H['hair_lo']}"/></linearGradient>
  <linearGradient id="hairFront" x1="0.2" y1="0" x2="0.7" y2="1"><stop offset="0" stop-color="{H['hair_hi']}"/><stop offset="0.45" stop-color="{H['hair_mid']}"/><stop offset="1" stop-color="{H['hair_lo']}"/></linearGradient>
  <linearGradient id="iris" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{H['eye_shadow']}"/><stop offset="0.45" stop-color="{H['iris_mid']}"/><stop offset="1" stop-color="{H['iris_hi']}"/></linearGradient>
</defs>
{hair_back}
{body}
{face}
{bangs}
</svg>"""


def main() -> None:
    for cid, exprs in [
        ("shizuku", ["normal", "smile", "sad"]),
        ("akari", ["normal", "smile", "surprised"]),
    ]:
        for expr in exprs:
            write(f"sprites/{cid}_{expr}.svg", char_svg(cid, expr))
    print("sprites done")


if __name__ == "__main__":
    main()
