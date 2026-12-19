# =============================================================================
# Ren'Py StageLab · 自动生成文件：stage_ui.rpy（功能与 UI 按钮）
# 工程：雨停之后 / A LETTER AFTER THE RAIN
# 注释规范：[Ren'Py原生功能 | 语句类型] 作用说明
# 示例：show expression "123.jpg" as img_123   # [Ren'Py原生功能 | show] 123.jpg 将显示在图层上层
# 由「界面」页与功能库生成：成就浏览库 screen、成就数据 / 辅助函数，以及每个舞台的 UI 按钮 screen（screens 层）。
# =============================================================================

# [Ren'Py原生功能 | 功能「成就浏览库」· 成就浏览库：数据 / 解锁状态 / 进度函数 + screen stagelab_feature_feature_achievements]
# 解锁状态读取 Ren'Py 内置 achievement.has(...)（本地 persistent + 已启用的 Steam 后端）；满足条件的成就会由下方注册的自动检查回调 grant + sync。
# 留空条件视为始终解锁；条件无法求值时保持未解锁。数据里的 steam 字段用于对照 Steamworks API 名称。
# 按钮通过 Show("stagelab_feature_feature_achievements") 打开；关闭按钮调用 Hide("stagelab_feature_feature_achievements")。
init python:
    stagelab_feature_feature_achievements_data = [
        {"id": "ach-first-step", "steam": "ACH_FIRST_STEP", "title": "初次见面", "description": "在《雨停之后》的世界里迈出第一步。", "hint": "已达成：开始游戏即可解锁。", "condition": "", "rare": False, "icon": ""},
        {"id": "ach-after-rain", "steam": "ACH_AFTER_RAIN", "title": "雨停之后", "description": "完成明里线或雫线，迎来雨停后的清晨。", "hint": "提示：在序章选择任意一条路线并到达尾声。", "condition": "route_akari or route_shizuku", "rare": False, "icon": ""},
        {"id": "ach-rooftop-wind", "steam": "ACH_ROOFTOP_WIND", "title": "天台的风", "description": "和明里一起上了天台。", "hint": "提示：在序章选择「和明里一起上天台」。", "condition": "route_akari", "rare": False, "icon": ""},
        {"id": "ach-old-school", "steam": "ACH_OLD_SCHOOL", "title": "旧校舍的等待", "description": "在雨夜的旧校舍找到了雫。", "hint": "提示：在序章选择「去旧校舍找雫」。", "condition": "route_shizuku", "rare": False, "icon": ""},
        {"id": "ach-remembered-rain", "steam": "ACH_REMEMBERED_RAIN", "title": "没有忘记的雨", "description": "在屋檐下牵住了她的手。", "hint": "提示：在雨夜舞台提升好感后选择「牵住她的手」。", "condition": "remembered_rain", "rare": True, "icon": ""},
    ]

    def stagelab_feature_feature_achievements_rows():
        rows = []
        for item in stagelab_feature_feature_achievements_data:
            row = dict(item)
            try:
                unlocked = bool(achievement.has(item["id"]))
            except Exception:
                unlocked = False
            row["unlocked"] = unlocked
            rows.append(row)
        return rows

    def stagelab_feature_feature_achievements_progress():
        rows = stagelab_feature_feature_achievements_rows()
        unlocked_count = sum(1 for row in rows if row["unlocked"])
        return "已解锁 %d / %d" % (unlocked_count, len(rows))

# [Ren'Py原生功能 | screen stagelab_feature_feature_achievements · 成就浏览库（modal，zorder 200）；数据来自 stagelab_feature_feature_achievements_data]
screen stagelab_feature_feature_achievements():
    modal True
    zorder 200
    add Solid("#000000b4")
    frame:
        xalign 0.5
        yalign 0.5
        xysize (1180, 720)
        background Solid("#101522f2")
        padding (36, 28)
        vbox:
            spacing 14
            text "成就浏览库" size 36 color "#ffd6a3"
            text stagelab_feature_feature_achievements_progress() size 19 color "#a8b6d0"
            viewport:
                xysize (1108, 480)
                scrollbars "vertical"
                mousewheel True
                draggable True
                vbox:
                    spacing 10
                    for ach in stagelab_feature_feature_achievements_rows():
                        frame:
                            xfill True
                            background Solid("#1b2436")
                            padding (16, 12)
                            hbox:
                                spacing 14
                                if ach["icon"]:
                                    add (ach["icon"]) xysize (56, 56)
                                else:
                                    text ("★" if ach["unlocked"] else "☆") size 26 color ("#ffd27d" if ach["unlocked"] else "#5e6a82")
                                vbox:
                                    spacing 4
                                    xsize 980
                                    text (ach["title"] + ("  ·  稀有" if ach["rare"] else "")) size 22 color ("#fff1dc" if ach["unlocked"] else "#c8d2e4")
                                    text (ach["description"]) size 16 color "#93a1bb"
                                    text ("已解锁" if ach["unlocked"] else ach["hint"]) size 14 color ("#8fe3b8" if ach["unlocked"] else "#7d8aa3")
            textbutton "关闭" action Hide("stagelab_feature_feature_achievements") xalign 1.0 text_size 22 text_color "#ffd6a3"

# [Ren'Py原生功能 | Steam / 本地成就注册与自动解锁 · 成就解锁条件在每次 interaction 开始时求值，首次满足时调用 achievement.grant + achievement.sync]
# 内部 id 作为本地成就名；Steamworks 的 API 名称通过 achievement.register(..., steam=...) 映射。
# 留空条件视为始终解锁；条件无法求值时保持未解锁。Steam 未启用时仍写入本地 persistent，并可在安装 Steam Support 后自动同步。
# 名称 / 描述 / 图标 / 稀有度仍需在 Steamworks 后台维护；StageLab 不调用 Steamworks 管理 API。
init python:
    stagelab_achievement_entries = [
        {"id": "ach-first-step", "steam": "ACH_FIRST_STEP", "condition": "", "rare": False, "icon": ""},
        {"id": "ach-after-rain", "steam": "ACH_AFTER_RAIN", "condition": "route_akari or route_shizuku", "rare": False, "icon": ""},
        {"id": "ach-rooftop-wind", "steam": "ACH_ROOFTOP_WIND", "condition": "route_akari", "rare": False, "icon": ""},
        {"id": "ach-old-school", "steam": "ACH_OLD_SCHOOL", "condition": "route_shizuku", "rare": False, "icon": ""},
        {"id": "ach-remembered-rain", "steam": "ACH_REMEMBERED_RAIN", "condition": "remembered_rain", "rare": True, "icon": ""},
    ]

    def stagelab_achievements_check():
        changed = False
        for _ach in stagelab_achievement_entries:
            _condition = _ach.get("condition", "")
            try:
                if _condition.strip() and not bool(eval(_condition)):
                    continue
            except Exception:
                continue
            if achievement.has(_ach["id"]):
                continue
            achievement.grant(_ach["id"])
            changed = True
        if changed:
            achievement.sync()

    for _ach in stagelab_achievement_entries:
        achievement.register(_ach["id"], steam=_ach["steam"])
    config.start_interact_callbacks.append(stagelab_achievements_check)

# [Ren'Py原生功能 | 舞台 UI 按钮 screens · 使用 screens 层（zorder 150），按钮动作由功能决定；script.rpy 在每个舞台开头 hide / show]
# script.rpy 会在每个舞台开头 hide 所有 stagelab_ui_* screen，再 show 当前舞台的 screen；因此按钮只属于所在舞台。
# [Ren'Py原生功能 | screen stagelab_ui_stage_classroom_dusk · 舞台「序章 · 黄昏教室」的 UI 按钮（1 个）]
screen stagelab_ui_stage_classroom_dusk():
    zorder 150
    # [Ren'Py原生功能 | UI 按钮「成就浏览」· 功能：成就浏览库 · 设计位置 (1613, 108) · 320×80]
    button:
        xpos 1612.8
        ypos 108
        xanchor 0.5
        yanchor 0.5
        xysize (320, 80)
        background Frame("ui/generated/stagelab_button_uibtn_achievements_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_uibtn_achievements_hover.svg", 18, 18)
        padding (0, 0)
        action Show("stagelab_feature_feature_achievements")
        text "成就浏览":
            xalign 0.5
            yalign 0.5
            size 26
            color "#f7f1e6"
            bold True
