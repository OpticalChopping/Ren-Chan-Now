#!/usr/bin/env python3
"""Build UI cards + manifest and run all demo asset generators."""
from __future__ import annotations

import json
from pathlib import Path

import gen_audio
import gen_backgrounds
import gen_sprites

ROOT = Path(__file__).resolve().parent.parent
DEMO = ROOT / "public" / "demo"
SRC = ROOT / "src"


def make_ui_cards() -> None:
    try:
        from PIL import Image, ImageDraw, ImageFont, ImageFilter
    except Exception as exc:  # pragma: no cover
        print("Pillow not available, skipping UI cards:", exc)
        return

    fonts = {
        "serif": r"C:\Windows\Fonts\NotoSerifSC-VF.ttf",
        "sans": r"C:\Windows\Fonts\NotoSansSC-VF.ttf",
        "sansb": r"C:\Windows\Fonts\msyhbd.ttc",
        "sansl": r"C:\Windows\Fonts\msyh.ttc",
    }

    def font(key: str, size: int):
        try:
            return ImageFont.truetype(fonts[key], size)
        except Exception:
            return ImageFont.truetype(fonts["sansl"], size)

    (DEMO / "ui").mkdir(parents=True, exist_ok=True)

    # --- chapter card ---
    W, H = 1120, 420
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((36, 44, W - 36, H - 36), radius=26, fill=(2, 5, 14, 160))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    img.alpha_composite(shadow)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 24, W - 28, H - 44), radius=24, fill=(11, 16, 34, 232), outline=(214, 175, 113, 210), width=2)
    d.rounded_rectangle((42, 38, W - 42, H - 58), radius=18, outline=(214, 175, 113, 70), width=1)
    d.rectangle((86, 98, 92, H - 118), fill=(214, 175, 113, 220))
    d.rectangle((86, 98, 92, 176), fill=(126, 207, 255, 255))
    f_small = font("sansb", 28)
    f_title = font("serif", 106)
    f_sub = font("sansl", 22)
    f_en = font("sansl", 19)
    d.text((130, 88), "第 一 幕", font=f_small, fill=(222, 188, 132, 255))
    d.text((124, 138), "黄昏的序章", font=f_title, fill=(248, 237, 218, 255))
    d.line((130, 300, 920, 300), fill=(214, 175, 113, 80), width=1)
    d.text((130, 316), "AFTER SCHOOL  ·  17:42", font=f_en, fill=(162, 176, 210, 255))
    d.text((760, 314), "序 / 章", font=f_sub, fill=(162, 176, 210, 210))
    for cx, cy, s, col in [(990, 96, 12, (214, 175, 113, 255)), (1016, 122, 6, (126, 207, 255, 220))]:
        d.polygon([(cx, cy - s), (cx + s, cy), (cx, cy + s), (cx - s, cy)], fill=col)
    img.save(DEMO / "ui" / "chapter_card.png")

    # --- location tag ---
    W, H = 620, 148
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((14, 14, W - 14, H - 14), radius=60, fill=(8, 16, 30, 210), outline=(120, 200, 240, 150), width=2)
    f1 = font("serif", 44)
    f2 = font("sansl", 21)
    d.ellipse((48, 42, 102, 96), fill=(232, 214, 170, 255))
    d.ellipse((62, 34, 110, 86), fill=(8, 16, 30, 255))
    d.text((126, 36), "天台 · 夜风", font=f1, fill=(238, 246, 255, 255))
    d.text((130, 96), "ROOFTOP  /  23:47", font=f2, fill=(148, 196, 228, 255))
    d.line((480, 46, 480, 102), fill=(120, 200, 240, 80), width=1)
    d.polygon([(536, 54), (554, 74), (536, 94), (518, 74)], outline=(126, 207, 255, 220), width=2)
    d.text((528, 65), "N", font=font("sansb", 16), fill=(180, 230, 255, 255))
    img.save(DEMO / "ui" / "location_tag.png")

    # --- rain location tag ---
    W, H = 650, 148
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((14, 14, W - 14, H - 14), radius=60, fill=(7, 19, 28, 218), outline=(255, 116, 164, 160), width=2)
    d.ellipse((48, 42, 102, 96), fill=(120, 224, 240, 255))
    d.ellipse((62, 34, 110, 86), fill=(7, 19, 28, 255))
    d.text((126, 36), "旧校舍 · 雨夜", font=f1, fill=(240, 248, 255, 255))
    d.text((130, 96), "OLD SCHOOL  /  22:10", font=f2, fill=(146, 212, 224, 255))
    d.line((516, 46, 516, 102), fill=(255, 116, 164, 90), width=1)
    for i in range(3):
        d.line((548 + i * 14, 50, 540 + i * 14, 94), fill=(140, 232, 246, 210), width=3)
    img.save(DEMO / "ui" / "rain_location_tag.png")

    # --- ending card ---
    W, H = 1120, 420
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((36, 44, W - 36, H - 36), radius=26, fill=(20, 8, 24, 150))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    img.alpha_composite(shadow)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 24, W - 28, H - 44), radius=24, fill=(24, 17, 36, 226), outline=(246, 198, 148, 220), width=2)
    d.rounded_rectangle((42, 38, W - 42, H - 58), radius=18, outline=(246, 198, 148, 75), width=1)
    d.rectangle((86, 98, 92, H - 118), fill=(246, 198, 148, 220))
    d.rectangle((86, 98, 92, 176), fill=(255, 151, 171, 255))
    d.text((130, 88), "终 章", font=f_small, fill=(246, 198, 148, 255))
    d.text((124, 138), "晨光未央", font=f_title, fill=(255, 243, 226, 255))
    d.line((130, 300, 920, 300), fill=(246, 198, 148, 85), width=1)
    d.text((130, 316), "MORNING LIGHT  ·  NEW DAY", font=f_en, fill=(206, 188, 202, 255))
    d.text((760, 314), "终 / 章", font=f_sub, fill=(206, 188, 202, 215))
    for cx, cy, s, col in [(990, 96, 12, (246, 198, 148, 255)), (1016, 122, 6, (255, 151, 171, 230))]:
        d.polygon([(cx, cy - s), (cx + s, cy), (cx, cy + s), (cx - s, cy)], fill=col)
    img.save(DEMO / "ui" / "ending_card.png")


def build_assets() -> list[dict]:
    assets = []
    now = 1734300000000
    durs = gen_audio.OUT

    def add(id_, name, kind, rel, mime, desc, tags, width=None, height=None, duration=None):
        p = DEMO / rel
        item = dict(
            id=id_, name=name, kind=kind, fileName=rel, mime=mime,
            url=f"demo/{rel}",
            size=p.stat().st_size if p.exists() else 0, tags=tags, description=desc,
            source="demo", createdAt=now,
        )
        if width is not None:
            item["width"] = width
        if height is not None:
            item["height"] = height
        if duration is not None:
            item["duration"] = duration
        assets.append(item)

    add("bg-classroom", "黄昏教室", "background", "bg/classroom_sunset.svg", "image/svg+xml",
        "放学后的教室，夕阳穿过窗框与课桌。", ["教室", "黄昏", "序章"], 1920, 1080)
    add("bg-rooftop", "天台夜色", "background", "bg/rooftop_night.svg", "image/svg+xml",
        "月夜下的学校天台，远处是城市灯火。", ["天台", "夜", "月"], 1920, 1080)
    add("bg-rain", "雨夜长街", "background", "bg/rain_street.svg", "image/svg+xml",
        "霓虹倒映的雨巷，适合悬疑或情绪转折。", ["街道", "雨", "夜"], 1920, 1080)
    add("bg-morning", "晨光校门", "background", "bg/morning_gate.svg", "image/svg+xml",
        "盛开着花树的校门，适合尾声与真结局。", ["校门", "清晨", "尾声"], 1920, 1080)

    for cid, cname, exprs in [
        ("shizuku", "雫", [("normal", "平静"), ("smile", "微笑"), ("sad", "低落")]),
        ("akari", "明里", [("normal", "平静"), ("smile", "微笑"), ("surprised", "惊讶")]),
    ]:
        for expr, label in exprs:
            rel = f"sprites/{cid}_{expr}.svg"
            add(
                f"sprite-{cid}-{expr}", f"{cname} · {label}", "sprite", rel, "image/svg+xml",
                f"{cname}的表情立绘（{label}），透明背景。", ["立绘", cname, label], 800, 1200,
            )

    add("ui-chapter-card", "章节卡 · 黄昏的序章", "ui", "ui/chapter_card.png", "image/png",
        "可叠加在舞台上的章节标题卡，PNG 透明背景。", ["UI", "章节", "标题"], 1120, 420)
    add("ui-location-tag", "地点标签 · 天台夜风", "ui", "ui/location_tag.png", "image/png",
        "胶囊形地点/时间标签，可用于任何夜戏。", ["UI", "地点", "标签"], 620, 148)
    add("ui-rain-tag", "地点标签 · 旧校舍雨夜", "ui", "ui/rain_location_tag.png", "image/png",
        "雨夜场景专用地点标签。", ["UI", "地点", "雨夜"], 650, 148)
    add("ui-ending-card", "章节卡 · 终章晨光未央", "ui", "ui/ending_card.png", "image/png",
        "尾声章节标题卡，PNG 透明背景。", ["UI", "章节", "终章"], 1120, 420)

    add("bgm-after-school", "放学后", "bgm", "bgm/after_school.wav", "audio/wav",
        "温柔怀旧的钢琴琶音循环，适合日常与序章。", ["BGM", "钢琴", "日常", "怀旧"], duration=durs.get("bgm/after_school.wav"))
    add("bgm-night-rain", "夜雨", "bgm", "bgm/night_rain.wav", "audio/wav",
        "雨声与氛围合成器，适合夜晚、独白与情绪戏。", ["BGM", "雨", "氛围", "夜"], duration=durs.get("bgm/night_rain.wav"))
    add("sfx-chime", "风铃提示", "sfx", "sfx/chime.wav", "audio/wav",
        "明亮的四音风铃，适合选项出现或灵感提示。", ["SFX", "风铃", "提示"], duration=durs.get("sfx/chime.wav"))
    add("sfx-thunder", "远雷", "sfx", "sfx/thunder.wav", "audio/wav",
        "低沉滚雷，适合作为雨夜场景的瞬态音效。", ["SFX", "雷", "氛围"], duration=durs.get("sfx/thunder.wav"))
    add("sfx-heartbeat", "心跳", "sfx", "sfx/heartbeat.wav", "audio/wav",
        "两拍心跳，适合告白或紧张瞬间。", ["SFX", "心跳", "紧张"], duration=durs.get("sfx/heartbeat.wav"))
    add("sfx-whoosh", "转场风切", "sfx", "sfx/whoosh.wav", "audio/wav",
        "快速掠过声，配合闪白或场面切换。", ["SFX", "转场"], duration=durs.get("sfx/whoosh.wav"))
    return assets


def main() -> None:
    gen_backgrounds.main()
    gen_sprites.main()
    make_ui_cards()
    gen_audio.main()
    assets = build_assets()
    SRC.mkdir(exist_ok=True)
    lines = [
        "/* AUTO-GENERATED by scripts/gen_demo_assets.py — 演示素材清单 */",
        "import type { Asset } from './types';",
        "",
        "export const DEMO_ASSETS: Asset[] = " + json.dumps(assets, ensure_ascii=False, indent=2) + ";",
        "",
    ]
    (SRC / "seedAssets.generated.ts").write_text("\n".join(lines), encoding="utf-8")
    (DEMO / "manifest.json").write_text(
        json.dumps({"assets": assets, "durations": gen_audio.OUT}, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print("Generated demo assets:", len(assets))
    for a in assets:
        print(f"  {a['kind']:10s} {a['fileName']:34s} {a.get('width') or ''}x{a.get('height') or ''} {a.get('duration') or ''} ({a['size']} B)")


if __name__ == "__main__":
    main()
