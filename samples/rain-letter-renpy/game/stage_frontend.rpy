# =============================================================================
# Ren'Py StageLab · 自动生成文件：stage_frontend.rpy（开场 · 菜单 · 多套 UI）
# 工程：雨停之后 / A LETTER AFTER THE RAIN
# 注释规范：[Ren'Py原生功能 | 语句类型] 作用说明
# 示例：show expression "123.jpg" as img_123   # [Ren'Py原生功能 | show] 123.jpg 将显示在图层上层
# 开场 Logo 使用 label splashscreen；四类菜单各自生成 screen，main_menu 覆盖开始菜单；UI 套件按 condition（工程变量表达式）依次选择，默认套件兜底。
# =============================================================================

# [Ren'Py原生功能 | 开场工作室 Logo · 生成 screen 与 label splashscreen（Ren'Py 会在进入主菜单前自动调用 splashscreen）]
# 注意：如果目标工程已经定义 label splashscreen，请先删除或改名旧的 splashscreen，避免同名 label 冲突。
# [Ren'Py原生功能 | screen stagelab_splash_logo_1 · 开场 Logo「StageLab 示例开场」；展示 2.4s，可跳过：是]
screen stagelab_splash_logo_1():
    add Solid("#0b0a10")
    text "StageLab" xalign 0.5 yalign 0.72 size 56 color "#f5efe2" bold True
    text "PRESENTS" xalign 0.5 yalign 0.81 size 22 color "#f5efe2"
    text "点击继续" xalign 0.5 yalign 0.93 size 18 color "#ffffff99"

# [Ren'Py原生功能 | label splashscreen · 依次播放 1 个开场 Logo；全部结束后返回 Ren'Py 主菜单流程（main_menu）]
label splashscreen:
    # [Ren'Py原生功能 | 第 1 / 1 个 Logo（StageLab 示例开场）；可点击跳过，2.4 秒后自动继续]
    show screen stagelab_splash_logo_1 with Dissolve(0.5)
    $ renpy.pause(2.4)
    hide screen stagelab_splash_logo_1 with Dissolve(0.5)

    return

# [Ren'Py原生功能 | 菜单界面 · 每个 UI 套件各有 4 个 screen；由同名入口 screen 按 condition 依次选择（默认套件兜底）]
# 入口：main_menu 覆盖 Ren'Py 开始菜单；stagelab_menu_settings / ingame / pause 通过 Show("...") 打开。
# 浮层菜单为 modal True（进行中 / 暂停 zorder 220，设置 zorder 230）；close_menu 为 Hide("入口 screen")；从进行中 / 暂停菜单打开设置会先隐藏当前菜单。
# [Ren'Py原生功能 | screen stagelab_menu_main_default · 套件「默认 UI」· main 菜单（4 个按钮）]
screen stagelab_menu_main_default():
    add Solid("#101522")
    add "bg/classroom_sunset.svg" xalign 0.5 yalign 0.5
    add Solid("#00000061")
    text "雨停之后" xpos 960 ypos 280.8 xanchor 0.5 yanchor 0.5 size 68 color "#fff6e9" bold True
    text "A LETTER AFTER THE RAIN" xpos 960 ypos 378 xanchor 0.5 yanchor 0.5 size 22 color "#e0b98a"
    # [Ren'Py原生功能 | 菜单按钮「开始游戏」· main · 动作：start · 位置 (960, 605) · 420×88]
    button:
        xpos 960
        ypos 604.8
        xanchor 0.5
        yanchor 0.5
        xysize (420, 88)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_14c7b0c8_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_14c7b0c8_hover.svg", 18, 18)
        padding (0, 0)
        action Start()
        text "开始游戏":
            xalign 0.5
            yalign 0.5
            size 28
            color "#f7f1e6"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「读取存档」· main · 动作：load · 位置 (960, 724) · 420×74]
    button:
        xpos 960
        ypos 723.6
        xanchor 0.5
        yanchor 0.5
        xysize (420, 74)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_7b26db85_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_7b26db85_hover.svg", 18, 18)
        padding (0, 0)
        action ShowMenu("load")
        text "读取存档":
            xalign 0.5
            yalign 0.5
            size 28
            color "#f7f1e6"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「设置」· main · 动作：open_settings · 位置 (960, 832) · 420×74]
    button:
        xpos 960
        ypos 831.6
        xanchor 0.5
        yanchor 0.5
        xysize (420, 74)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_b5c8e7b3_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_b5c8e7b3_hover.svg", 18, 18)
        padding (0, 0)
        action Show("stagelab_menu_settings")
        text "设置":
            xalign 0.5
            yalign 0.5
            size 28
            color "#f7f1e6"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「退出游戏」· main · 动作：quit · 位置 (960, 940) · 420×74]
    button:
        xpos 960
        ypos 939.6
        xanchor 0.5
        yanchor 0.5
        xysize (420, 74)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_c9970f1e_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_c9970f1e_hover.svg", 18, 18)
        padding (0, 0)
        action Quit(confirm=True)
        text "退出游戏":
            xalign 0.5
            yalign 0.5
            size 28
            color "#f7f1e6"
            bold True

# [Ren'Py原生功能 | screen stagelab_menu_settings_default · 套件「默认 UI」· settings 菜单（8 个按钮）]
screen stagelab_menu_settings_default():
    add Solid("#101522")
    add "bg/classroom_sunset.svg" xalign 0.5 yalign 0.5
    add Solid("#00000073")
    text "设置" xpos 960 ypos 129.6 xanchor 0.5 yanchor 0.5 size 48 color "#fff6e9" bold True
    text "SETTINGS" xpos 960 ypos 216 xanchor 0.5 yanchor 0.5 size 18 color "#e0b98a"
    # [Ren'Py原生功能 | 菜单按钮「窗口模式」· settings · 动作：pref_display_window · 位置 (595, 367) · 420×68]
    button:
        xpos 595.2
        ypos 367.2
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_37d394cd_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_37d394cd_hover.svg", 18, 18)
        padding (0, 0)
        action Preference("display", "window")
        text "窗口模式":
            xalign 0.5
            yalign 0.5
            size 26
            color "#eafff9"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「全屏模式」· settings · 动作：pref_display_fullscreen · 位置 (1325, 367) · 420×68]
    button:
        xpos 1324.8
        ypos 367.2
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_3c96f3af_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_3c96f3af_hover.svg", 18, 18)
        padding (0, 0)
        action Preference("display", "fullscreen")
        text "全屏模式":
            xalign 0.5
            yalign 0.5
            size 26
            color "#eafff9"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「跳过：仅已读」· settings · 动作：pref_skip_seen · 位置 (595, 497) · 420×68]
    button:
        xpos 595.2
        ypos 496.8
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_89fab904_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_89fab904_hover.svg", 18, 18)
        padding (0, 0)
        action Preference("skip", "seen")
        text "跳过：仅已读":
            xalign 0.5
            yalign 0.5
            size 26
            color "#eafff9"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「跳过：全部」· settings · 动作：pref_skip_all · 位置 (1325, 497) · 420×68]
    button:
        xpos 1324.8
        ypos 496.8
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_64dd472c_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_64dd472c_hover.svg", 18, 18)
        padding (0, 0)
        action Preference("skip", "all")
        text "跳过：全部":
            xalign 0.5
            yalign 0.5
            size 26
            color "#eafff9"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「转场：开启」· settings · 动作：pref_transitions_all · 位置 (595, 626) · 420×68]
    button:
        xpos 595.2
        ypos 626.4
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_e8392f40_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_e8392f40_hover.svg", 18, 18)
        padding (0, 0)
        action Preference("transitions", "all")
        text "转场：开启":
            xalign 0.5
            yalign 0.5
            size 26
            color "#eafff9"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「转场：关闭」· settings · 动作：pref_transitions_none · 位置 (1325, 626) · 420×68]
    button:
        xpos 1324.8
        ypos 626.4
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_62a1d888_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_62a1d888_hover.svg", 18, 18)
        padding (0, 0)
        action Preference("transitions", "none")
        text "转场：关闭":
            xalign 0.5
            yalign 0.5
            size 26
            color "#eafff9"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「更多设置（原生）」· settings · 动作：preferences · 位置 (595, 756) · 420×68]
    button:
        xpos 595.2
        ypos 756
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_76788049_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_76788049_hover.svg", 18, 18)
        padding (0, 0)
        action [Hide("stagelab_menu_settings"), ShowMenu("preferences")]
        text "更多设置（原生）":
            xalign 0.5
            yalign 0.5
            size 26
            color "#eafff9"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「返回」· settings · 动作：close_menu · 位置 (960, 929) · 420×72]
    button:
        xpos 960
        ypos 928.8
        xanchor 0.5
        yanchor 0.5
        xysize (420, 72)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_96b49af6_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_96b49af6_hover.svg", 18, 18)
        padding (0, 0)
        action Hide("stagelab_menu_settings")
        text "返回":
            xalign 0.5
            yalign 0.5
            size 26
            color "#eafff9"
            bold True

# [Ren'Py原生功能 | screen stagelab_menu_ingame_default · 套件「默认 UI」· ingame 菜单（6 个按钮）]
screen stagelab_menu_ingame_default():
    add Solid("#101522")
    add "bg/classroom_sunset.svg" xalign 0.5 yalign 0.5
    add Solid("#00000061")
    text "游戏菜单" xpos 960 ypos 140.4 xanchor 0.5 yanchor 0.5 size 46 color "#fff6e9" bold True
    text "IN-GAME MENU" xpos 960 ypos 226.8 xanchor 0.5 yanchor 0.5 size 18 color "#e0b98a"
    # [Ren'Py原生功能 | 菜单按钮「继续游戏」· ingame · 动作：close_menu · 位置 (960, 378) · 420×68]
    button:
        xpos 960
        ypos 378
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_316f2a58_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_316f2a58_hover.svg", 18, 18)
        padding (0, 0)
        action Hide("stagelab_menu_ingame")
        text "继续游戏":
            xalign 0.5
            yalign 0.5
            size 24
            color "#f4f7fb"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「保存进度」· ingame · 动作：save · 位置 (960, 486) · 420×68]
    button:
        xpos 960
        ypos 486
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_6b6f6c58_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_6b6f6c58_hover.svg", 18, 18)
        padding (0, 0)
        action [Hide("stagelab_menu_ingame"), ShowMenu("save")]
        text "保存进度":
            xalign 0.5
            yalign 0.5
            size 24
            color "#f4f7fb"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「读取进度」· ingame · 动作：load · 位置 (960, 594) · 420×68]
    button:
        xpos 960
        ypos 594
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_0c1411c7_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_0c1411c7_hover.svg", 18, 18)
        padding (0, 0)
        action [Hide("stagelab_menu_ingame"), ShowMenu("load")]
        text "读取进度":
            xalign 0.5
            yalign 0.5
            size 24
            color "#f4f7fb"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「设置」· ingame · 动作：open_settings · 位置 (960, 702) · 420×68]
    button:
        xpos 960
        ypos 702
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_a3c70f1c_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_a3c70f1c_hover.svg", 18, 18)
        padding (0, 0)
        action [Hide("stagelab_menu_ingame"), Show("stagelab_menu_settings")]
        text "设置":
            xalign 0.5
            yalign 0.5
            size 24
            color "#f4f7fb"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「返回开始菜单」· ingame · 动作：main_menu · 位置 (960, 810) · 420×68]
    button:
        xpos 960
        ypos 810
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_1b9ad06a_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_1b9ad06a_hover.svg", 18, 18)
        padding (0, 0)
        action [Hide("stagelab_menu_ingame"), MainMenu(confirm=True)]
        text "返回开始菜单":
            xalign 0.5
            yalign 0.5
            size 24
            color "#f4f7fb"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「退出游戏」· ingame · 动作：quit · 位置 (960, 918) · 420×68]
    button:
        xpos 960
        ypos 918
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_2626813a_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_2626813a_hover.svg", 18, 18)
        padding (0, 0)
        action [Hide("stagelab_menu_ingame"), Quit(confirm=True)]
        text "退出游戏":
            xalign 0.5
            yalign 0.5
            size 24
            color "#f4f7fb"
            bold True

# [Ren'Py原生功能 | screen stagelab_menu_pause_default · 套件「默认 UI」· pause 菜单（6 个按钮）]
screen stagelab_menu_pause_default():
    add Solid("#101522")
    add "bg/classroom_sunset.svg" xalign 0.5 yalign 0.5
    add Solid("#00000099")
    text "暂停" xpos 960 ypos 183.6 xanchor 0.5 yanchor 0.5 size 56 color "#fff6e9" bold True
    text "PAUSED" xpos 960 ypos 280.8 xanchor 0.5 yanchor 0.5 size 20 color "#e0b98a"
    # [Ren'Py原生功能 | 菜单按钮「继续游戏」· pause · 动作：close_menu · 位置 (960, 410) · 420×68]
    button:
        xpos 960
        ypos 410.4
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_fec7be99_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_fec7be99_hover.svg", 18, 18)
        padding (0, 0)
        action Hide("stagelab_menu_pause")
        text "继续游戏":
            xalign 0.5
            yalign 0.5
            size 24
            color "#fff0f0"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「保存进度」· pause · 动作：save · 位置 (960, 518) · 420×68]
    button:
        xpos 960
        ypos 518.4
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_c69264d0_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_c69264d0_hover.svg", 18, 18)
        padding (0, 0)
        action [Hide("stagelab_menu_pause"), ShowMenu("save")]
        text "保存进度":
            xalign 0.5
            yalign 0.5
            size 24
            color "#fff0f0"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「读取进度」· pause · 动作：load · 位置 (960, 626) · 420×68]
    button:
        xpos 960
        ypos 626.4
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_b5b8c462_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_b5b8c462_hover.svg", 18, 18)
        padding (0, 0)
        action [Hide("stagelab_menu_pause"), ShowMenu("load")]
        text "读取进度":
            xalign 0.5
            yalign 0.5
            size 24
            color "#fff0f0"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「设置」· pause · 动作：open_settings · 位置 (960, 734) · 420×68]
    button:
        xpos 960
        ypos 734.4
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_d429a99a_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_d429a99a_hover.svg", 18, 18)
        padding (0, 0)
        action [Hide("stagelab_menu_pause"), Show("stagelab_menu_settings")]
        text "设置":
            xalign 0.5
            yalign 0.5
            size 24
            color "#fff0f0"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「返回开始菜单」· pause · 动作：main_menu · 位置 (960, 842) · 420×68]
    button:
        xpos 960
        ypos 842.4
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_d4f14785_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_d4f14785_hover.svg", 18, 18)
        padding (0, 0)
        action [Hide("stagelab_menu_pause"), MainMenu(confirm=True)]
        text "返回开始菜单":
            xalign 0.5
            yalign 0.5
            size 24
            color "#fff0f0"
            bold True
    # [Ren'Py原生功能 | 菜单按钮「退出游戏」· pause · 动作：quit · 位置 (960, 950) · 420×68]
    button:
        xpos 960
        ypos 950.4
        xanchor 0.5
        yanchor 0.5
        xysize (420, 68)
        background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_5a645846_idle.svg", 18, 18)
        hover_background Frame("ui/generated/stagelab_button_mibtn_mxsvme7a_5a645846_hover.svg", 18, 18)
        padding (0, 0)
        action [Hide("stagelab_menu_pause"), Quit(confirm=True)]
        text "退出游戏":
            xalign 0.5
            yalign 0.5
            size 24
            color "#fff0f0"
            bold True

# [Ren'Py原生功能 | screen main_menu · main 菜单入口；按 UI 套件 condition 依次选择（默认套件「默认 UI」兜底）]
screen main_menu():
    tag menu
    use stagelab_menu_main_default

# [Ren'Py原生功能 | screen stagelab_menu_settings · settings 菜单入口；按 UI 套件 condition 依次选择（默认套件「默认 UI」兜底）]
screen stagelab_menu_settings():
    modal True
    zorder 230
    key "game_menu" action Hide("stagelab_menu_settings")
    use stagelab_menu_settings_default

# [Ren'Py原生功能 | screen stagelab_menu_ingame · ingame 菜单入口；按 UI 套件 condition 依次选择（默认套件「默认 UI」兜底）]
screen stagelab_menu_ingame():
    modal True
    zorder 220
    key "game_menu" action Hide("stagelab_menu_ingame")
    use stagelab_menu_ingame_default

# [Ren'Py原生功能 | screen stagelab_menu_pause · pause 菜单入口；按 UI 套件 condition 依次选择（默认套件「默认 UI」兜底）]
screen stagelab_menu_pause():
    modal True
    zorder 220
    key "game_menu" action Hide("stagelab_menu_pause")
    use stagelab_menu_pause_default

