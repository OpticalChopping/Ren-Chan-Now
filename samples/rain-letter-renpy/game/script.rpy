# =============================================================================
# Ren'Py StageLab · 自动生成文件：script.rpy（舞台主脚本）
# 工程：雨停之后 / A LETTER AFTER THE RAIN
# 注释规范：[Ren'Py原生功能 | 语句类型] 作用说明
# 示例：show expression "123.jpg" as img_123   # [Ren'Py原生功能 | show] 123.jpg 将显示在图层上层
# 时间轴按 start 升序线性化为 Ren'Py 语句。NVL 段落通过 NVL 角色与 nvl show/hide/clear 原生功能与 ADV 混排。
# =============================================================================

# [Ren'Py原生功能 | label start · 游戏入口，前往工程设定的起始舞台；若嵌入已有工程，请把 jump 合并到你的 start 中]
label start:
    jump stage_classroom_dusk  # [Ren'Py原生功能 | 起始舞台 → stage_classroom_dusk（序章 · 黄昏教室）]

# =============================================================================
# 舞台：序章 · 黄昏教室  ·  Ren'Py label: stage_classroom_dusk
# 说明：放学后的教室，章节卡、BGM、立绘与一段插入式 NVL 独白，最后进入路线选择。
# =============================================================================
label stage_classroom_dusk:
    # 起始舞台入口。
    # [Ren'Py原生功能 | Python 等价语句 · 清空自定义 ui 图层：舞台切换时移除上一舞台可能残留的 UI 叠加图]
    # 因为 scene 只清空 master 图层，所以 UI 图层用 renpy.scene("ui") 单独清理，避免地点标签 / 章节卡串场。
    $ renpy.scene("ui")  # [Ren'Py原生功能 | renpy.scene 的 Python 等价用法 · 清空 ui 图层]
    # [Ren'Py原生功能 | scene · 清空 master 图层并显示舞台主背景「黄昏教室」]
    # 关键词：scene expression ... as stage_bg —— 背景置于 master 图层最底层，之后的立绘以 show 叠加。
    scene expression "bg/classroom_sunset.svg" as stage_bg  # [Ren'Py原生功能 | scene 原生功能：bg/classroom_sunset.svg 作为舞台背景显示在 master 图层]
    with fade  # [Ren'Py原生功能 | 开场转场 fade]
    # [Ren'Py原生功能 | screens 层 UI 按钮 · 先隐藏所有 StageLab UI 按钮 screen，再显示当前舞台的按钮 screen（按钮只在所属舞台显示）]
    hide screen stagelab_ui_stage_classroom_dusk  # [Ren'Py原生功能 | 隐藏上一舞台可能显示的按钮 screen（未显示时为空操作）]
    show screen stagelab_ui_stage_classroom_dusk  # [Ren'Py原生功能 | 显示舞台「序章 · 黄昏教室」的 UI 按钮（screens 层 zorder 150，点击由绑定功能决定）]
    # [Ren'Py原生功能 | play · BGM / music 通道 · 「放学后」]
    # 备注：放学后的钢琴主题
    play music "bgm/after_school.wav" fadeout 1.5 fadein 1.2 loop volume 0.72  # [Ren'Py原生功能 | play 原生语句 · 切换 BGM，音量 72%]
    # [Ren'Py原生功能 | show · 显示/替换 UI 叠加图「章节卡 · 黄昏的序章」→ 自定义 ui 图层（位于 master 之上，scene 不会清空它）]
    # 关键词：show expression ... as ui_chapter_card onlayer ui zorder 75
    show expression "ui/chapter_card.png" as ui_chapter_card zorder 75 onlayer ui:
        # [Ren'Py原生功能 | ATL 入场动画：淡入，时长 1s，强度 0.3]
        xanchor 0.5
        yanchor 0.5
        xpos 0.5
        ypos 0.32
        zoom 0.8
        alpha 0
        easein 1 alpha 1
    # [Ren'Py原生功能 | 对白：旁白 · ADV 模式]
    narrator "放学后的教室，只剩下夕阳和没来得及收起的粉笔灰。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 旁白（narrator）]

    # [Ren'Py原生功能 | 对白：我 · ADV 模式]
    me "……又把钥匙忘在抽屉里了。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 我（me）]
    # [Ren'Py原生功能 | hide · 隐藏 tag=ui_chapter_card（ui 图层）]
    hide ui_chapter_card onlayer ui
    with dissolve  # [Ren'Py原生功能 | 转场 dissolve]
    # [Ren'Py原生功能 | show · 显示/替换 立绘「明里 · 微笑」→ master 图层（立绘层）]
    # 关键词：show expression ... as sprite_akari zorder 20
    show expression "sprites/akari_smile.svg" as sprite_akari zorder 20:
        # [Ren'Py原生功能 | ATL 入场动画：自左侧滑入，时长 0.7s，强度 0.12]
        xanchor 0.5
        yanchor 0.5
        xpos 0.57
        ypos 0.72
        zoom 0.86
        alpha 0
        easein 0.7 xpos 0.69 ypos 0.72 alpha 1
    # [Ren'Py原生功能 | 对白：明里 · ADV 模式]
    akari "呦，我就知道你还在这里。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 明里（akari）]

    # [Ren'Py原生功能 | 对白：我 · ADV 模式]
    me "明里？你不是已经回去了吗。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 我（me）]

    # [Ren'Py原生功能 | 对白：明里 · ADV 模式]
    akari "走到一半才想起，值日表还没擦呢。……对了，你听说了吗？旧校舍的屋顶，今晚会亮灯。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 明里（akari）]
    # [Ren'Py原生功能 | play · SFX / sound 通道 · 「心跳」]
    play sound "sfx/heartbeat.wav" volume 0.42  # [Ren'Py原生功能 | play 原生语句 · SFX，音量 42%]

    # [Ren'Py原生功能 | NVL 段落：旧校舍 · 雨还没停 · 行数 3 · 预计停留 8.2s]
    # 通过「NVL 角色 + nvl show/hide + nvl clear」将整页文本插入普通 ADV 流程，结束后恢复 ADV 对话框。
    # 备注：在普通 ADV 对话中插入的 NVL 段落；此处切换为 NVL 角色，结束后再回到 ADV。
    nvl show dissolve
    nvl clear
    # 复古 NVL（类似 90 年代 PC-98 / Windows 98 全屏文字页）由 NVL 角色和 nvl 界面共同实现；可在 gui.rpy 的 nvl 部分继续调整外观。
    narrator_nvl "夕阳沉下去以后，走廊尽头传来很轻的脚步声。"  # [Ren'Py原生功能 | say · NVL 行 · 会累积显示在同一页]
    shizuku_nvl "……原来还有人，和我一样没有离开。"  # [Ren'Py原生功能 | say · NVL 行 · 会累积显示在同一页]
    shizuku_nvl "如果现在开口，会不会把这场黄昏，吵醒呢。"  # [Ren'Py原生功能 | say · NVL 行 · 会累积显示在同一页]
    nvl clear
    nvl hide dissolve
    # [Ren'Py原生功能 | NVL 页结束：清空并隐藏 NVL 窗口，后续对白自动回到 ADV 对话框]

    # [Ren'Py原生功能 | 对白：明里 · ADV 模式]
    akari "喂——发什么呆呢？"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 明里（akari）]
    # [Ren'Py原生功能 | 变量操作 · courage（add 1）]
    $ courage += 1  # [Ren'Py原生功能 | 单行 Python：修改路线 / 好感度变量]
    # [Ren'Py原生功能 | play · SFX / sound 通道 · 「风铃提示」]
    play sound "sfx/chime.wav" volume 0.4  # [Ren'Py原生功能 | play 原生语句 · SFX，音量 40%]

    # [Ren'Py原生功能 | menu · 分支选择 · 选项 2 个]
    menu:
        "要怎么做？"  # [Ren'Py原生功能 | menu 提示语：作为 say 语句显示在选项上方]
        "和明里一起上天台":  # [Ren'Py原生功能 | 选项]
            $ affection_akari += 2  # [Ren'Py原生功能 | 变量操作：route / 好感度]
            $ route_akari = True  # [Ren'Py原生功能 | 变量操作：route / 好感度]
            jump stage_rooftop_night  # [Ren'Py原生功能 | 跳转到舞台「天台 · 月与夜风」]
        "去旧校舍找雫" if affection_shizuku >= 3:  # [Ren'Py原生功能 | 选项（条件显示）]
            # 仅当 affection_shizuku >= 3 为真时显示该选项
            $ affection_shizuku += 2  # [Ren'Py原生功能 | 变量操作：route / 好感度]
            $ route_shizuku = True  # [Ren'Py原生功能 | 变量操作：route / 好感度]
            jump stage_rain_street  # [Ren'Py原生功能 | 跳转到舞台「雨夜 · 旧校舍」]

    hide screen stagelab_ui_stage_classroom_dusk  # [Ren'Py原生功能 | 结束本舞台前隐藏舞台 UI 按钮 screen]
    # [Ren'Py原生功能 | return · 本舞台没有默认后继舞台，结束并返回主菜单（分支由 menu 内的 jump 负责）]
    return  # [Ren'Py原生功能 | return 原生语句 · 结束当前流程]

# =============================================================================
# 舞台：天台 · 月与夜风  ·  Ren'Py label: stage_rooftop_night
# 说明：明里线：月夜天台上的告白与 NVL 真心话。
# =============================================================================
label stage_rooftop_night:
    # [Ren'Py原生功能 | Python 等价语句 · 清空自定义 ui 图层：舞台切换时移除上一舞台可能残留的 UI 叠加图]
    # 因为 scene 只清空 master 图层，所以 UI 图层用 renpy.scene("ui") 单独清理，避免地点标签 / 章节卡串场。
    $ renpy.scene("ui")  # [Ren'Py原生功能 | renpy.scene 的 Python 等价用法 · 清空 ui 图层]
    # [Ren'Py原生功能 | scene · 清空 master 图层并显示舞台主背景「天台夜色」]
    # 关键词：scene expression ... as stage_bg —— 背景置于 master 图层最底层，之后的立绘以 show 叠加。
    scene expression "bg/rooftop_night.svg" as stage_bg  # [Ren'Py原生功能 | scene 原生功能：bg/rooftop_night.svg 作为舞台背景显示在 master 图层]
    with fade  # [Ren'Py原生功能 | 开场转场 fade]
    # [Ren'Py原生功能 | screens 层 UI 按钮 · 先隐藏所有 StageLab UI 按钮 screen，再显示当前舞台的按钮 screen（按钮只在所属舞台显示）]
    hide screen stagelab_ui_stage_classroom_dusk  # [Ren'Py原生功能 | 隐藏上一舞台可能显示的按钮 screen（未显示时为空操作）]
    # [Ren'Py原生功能 | play · BGM / music 通道 · 「夜雨」]
    play music "bgm/night_rain.wav" fadeout 1.2 fadein 1.6 loop volume 0.75  # [Ren'Py原生功能 | play 原生语句 · 切换 BGM，音量 75%]
    # [Ren'Py原生功能 | show · 显示/替换 UI 叠加图「地点标签 · 天台夜风」→ 自定义 ui 图层（位于 master 之上，scene 不会清空它）]
    # 关键词：show expression ... as ui_location_tag onlayer ui zorder 75
    show expression "ui/location_tag.png" as ui_location_tag zorder 75 onlayer ui:
        # [Ren'Py原生功能 | ATL 入场动画：自上方落下，时长 0.5s，强度 0.1]
        xanchor 0.5
        yanchor 0.5
        xpos 0.2
        ypos -0.018
        zoom 0.6
        alpha 0
        easein 0.5 xpos 0.2 ypos 0.16 alpha 1
    # [Ren'Py原生功能 | play · SFX / sound 通道 · 「远雷」]
    play sound "sfx/thunder.wav" volume 0.5  # [Ren'Py原生功能 | play 原生语句 · SFX，音量 50%]
    # [Ren'Py原生功能 | show · 显示/替换 立绘「明里 · 微笑」→ master 图层（立绘层）]
    # 关键词：show expression ... as sprite_akari zorder 20
    show expression "sprites/akari_smile.svg" as sprite_akari zorder 20:
        # [Ren'Py原生功能 | ATL 入场动画：自右侧滑入，时长 0.75s，强度 0.15]
        xanchor 0.5
        yanchor 0.5
        xpos 0.85
        ypos 0.72
        zoom 0.88
        alpha 0
        easein 0.75 xpos 0.7 ypos 0.72 alpha 1
    # [Ren'Py原生功能 | 对白：明里 · ADV 模式]
    akari "看，整座城市都像沉进了水里。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 明里（akari）]

    # [Ren'Py原生功能 | 对白：我 · ADV 模式]
    me "风有点大……你不冷吗？"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 我（me）]

    # [Ren'Py原生功能 | 对白：明里 · ADV 模式]
    akari "冷啊。所以——才想找个人，一起在这里站一会儿。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 明里（akari）]
    # [Ren'Py原生功能 | play · SFX / sound 通道 · 「心跳」]
    play sound "sfx/heartbeat.wav" volume 0.46  # [Ren'Py原生功能 | play 原生语句 · SFX，音量 46%]

    # [Ren'Py原生功能 | 对白：我 · ADV 模式]
    me "……明里。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 我（me）]
    # [Ren'Py原生功能 | 演出特效 · 镜头推拉 · 推近 6.3% 后回落 · 时长 1.6s（camera + ATL 实现，作用于 master 层）]
    camera at fx_zoom(1.6, 0.063)  # [Ren'Py原生功能 | camera 原生语句 · 镜头推拉]

    # [Ren'Py原生功能 | 对白：明里 · ADV 模式]
    akari "别、别用那种表情看我啦。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 明里（akari）]

    # [Ren'Py原生功能 | NVL 段落：月下的真心话 · 行数 2 · 预计停留 7.2s]
    # 通过「NVL 角色 + nvl show/hide + nvl clear」将整页文本插入普通 ADV 流程，结束后恢复 ADV 对话框。
    # 备注：NVL 内心独白段落；与 ADV 共用同一舞台与背景。
    nvl show dissolve
    nvl clear
    # 复古 NVL（类似 90 年代 PC-98 / Windows 98 全屏文字页）由 NVL 角色和 nvl 界面共同实现；可在 gui.rpy 的 nvl 部分继续调整外观。
    akari_nvl "……其实，我并不是忘了值日表。"  # [Ren'Py原生功能 | say · NVL 行 · 会累积显示在同一页]
    akari_nvl "我只是想找个理由，把你留得久一点。"  # [Ren'Py原生功能 | say · NVL 行 · 会累积显示在同一页]
    nvl clear
    nvl hide dissolve
    # [Ren'Py原生功能 | NVL 页结束：清空并隐藏 NVL 窗口，后续对白自动回到 ADV 对话框]
    # [Ren'Py原生功能 | 演出特效 · 闪白 · 峰值透明度 0.4 · 时长 0.5s（screen + ATL 实现，不打断对白）]
    show screen fx_flash(duration=0.5, peak=0.4, color="#ffffff")  # [Ren'Py原生功能 | show screen 原生语句 · 触发闪白]

    # [Ren'Py原生功能 | 对白：旁白 · ADV 模式]
    narrator "夜风把她的声音吹得很远，又轻轻送回到耳边。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 旁白（narrator）]
    # [Ren'Py原生功能 | 变量操作 · affection_akari（add 3）]
    $ affection_akari += 3  # [Ren'Py原生功能 | 单行 Python：修改路线 / 好感度变量]

    # [Ren'Py原生功能 | 对白：明里 · ADV 模式]
    akari "明天……也一起回家吧？"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 明里（akari）]

    # [Ren'Py原生功能 | jump · 舞台结束，进入下一舞台「尾声 · 晨光未央」]
    jump stage_morning_gate  # [Ren'Py原生功能 | jump 原生语句 → stage_morning_gate]

# =============================================================================
# 舞台：雨夜 · 旧校舍  ·  Ren'Py label: stage_rain_street
# 说明：雫线：雨夜旧校舍的等待，NVL 段落与条件选项。
# =============================================================================
label stage_rain_street:
    # [Ren'Py原生功能 | Python 等价语句 · 清空自定义 ui 图层：舞台切换时移除上一舞台可能残留的 UI 叠加图]
    # 因为 scene 只清空 master 图层，所以 UI 图层用 renpy.scene("ui") 单独清理，避免地点标签 / 章节卡串场。
    $ renpy.scene("ui")  # [Ren'Py原生功能 | renpy.scene 的 Python 等价用法 · 清空 ui 图层]
    # [Ren'Py原生功能 | scene · 清空 master 图层并显示舞台主背景「雨夜长街」]
    # 关键词：scene expression ... as stage_bg —— 背景置于 master 图层最底层，之后的立绘以 show 叠加。
    scene expression "bg/rain_street.svg" as stage_bg  # [Ren'Py原生功能 | scene 原生功能：bg/rain_street.svg 作为舞台背景显示在 master 图层]
    with fade  # [Ren'Py原生功能 | 开场转场 fade]
    # [Ren'Py原生功能 | screens 层 UI 按钮 · 先隐藏所有 StageLab UI 按钮 screen，再显示当前舞台的按钮 screen（按钮只在所属舞台显示）]
    hide screen stagelab_ui_stage_classroom_dusk  # [Ren'Py原生功能 | 隐藏上一舞台可能显示的按钮 screen（未显示时为空操作）]
    # [Ren'Py原生功能 | play · BGM / music 通道 · 「夜雨」]
    play music "bgm/night_rain.wav" fadeout 1.2 fadein 1.6 loop volume 0.78  # [Ren'Py原生功能 | play 原生语句 · 切换 BGM，音量 78%]
    # [Ren'Py原生功能 | show · 显示/替换 UI 叠加图「地点标签 · 旧校舍雨夜」→ 自定义 ui 图层（位于 master 之上，scene 不会清空它）]
    # 关键词：show expression ... as ui_rain_tag onlayer ui zorder 75
    show expression "ui/rain_location_tag.png" as ui_rain_tag zorder 75 onlayer ui:
        # [Ren'Py原生功能 | ATL 入场动画：自上方落下，时长 0.5s，强度 0.1]
        xanchor 0.5
        yanchor 0.5
        xpos 0.22
        ypos -0.018
        zoom 0.6
        alpha 0
        easein 0.5 xpos 0.22 ypos 0.16 alpha 1
    # [Ren'Py原生功能 | play · SFX / sound 通道 · 「远雷」]
    play sound "sfx/thunder.wav" volume 0.58  # [Ren'Py原生功能 | play 原生语句 · SFX，音量 58%]
    # [Ren'Py原生功能 | show · 显示/替换 立绘「雫 · 平静」→ master 图层（立绘层）]
    # 关键词：show expression ... as sprite_shizuku zorder 20
    show expression "sprites/shizuku_normal.svg" as sprite_shizuku zorder 20:
        # [Ren'Py原生功能 | ATL 入场动画：淡入，时长 0.9s，强度 0.2]
        xanchor 0.5
        yanchor 0.5
        xpos 0.37
        ypos 0.73
        zoom 0.9
        alpha 0
        easein 0.9 alpha 1
    # [Ren'Py原生功能 | 对白：旁白 · ADV 模式]
    narrator "雨把旧校舍的轮廓泡得发软，只有檐下那盏灯还醒着。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 旁白（narrator）]

    # [Ren'Py原生功能 | 对白：雫 · ADV 模式]
    shizuku "……你来了。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 雫（shizuku）]

    # [Ren'Py原生功能 | 对白：我 · ADV 模式]
    me "你一直在这里等？"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 我（me）]

    # [Ren'Py原生功能 | 对白：雫 · ADV 模式]
    shizuku "嗯。因为我知道，你会来。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 雫（shizuku）]
    # [Ren'Py原生功能 | 演出特效 · 镜头推拉 · 推近 4.2% 后回落 · 时长 1.4s（camera + ATL 实现，作用于 master 层）]
    camera at fx_zoom(1.4, 0.042)  # [Ren'Py原生功能 | camera 原生语句 · 镜头推拉]
    # [Ren'Py原生功能 | show · 显示/替换 立绘「雫 · 微笑」→ master 图层（立绘层）]
    # 关键词：show expression ... as sprite_shizuku zorder 20
    show expression "sprites/shizuku_smile.svg" as sprite_shizuku zorder 20:
        # [Ren'Py原生功能 | ATL 入场动画：淡入，时长 0.5s，强度 0.2]
        xanchor 0.5
        yanchor 0.5
        xpos 0.37
        ypos 0.73
        zoom 0.9
        alpha 0
        easein 0.5 alpha 1
    # [Ren'Py原生功能 | play · SFX / sound 通道 · 「风铃提示」]
    play sound "sfx/chime.wav" volume 0.32  # [Ren'Py原生功能 | play 原生语句 · SFX，音量 32%]

    # [Ren'Py原生功能 | 对白：雫 · ADV 模式]
    shizuku "和明里约好了吗？……不，不用回答。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 雫（shizuku）]

    # [Ren'Py原生功能 | 对白：雫 · ADV 模式]
    shizuku "我只是有点羡慕她，能那么坦率地把你叫住。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 雫（shizuku）]
    # [Ren'Py原生功能 | 演出特效 · 闪白 · 峰值透明度 0.55 · 时长 0.45s（screen + ATL 实现，不打断对白）]
    show screen fx_flash(duration=0.45, peak=0.55, color="#ffffff")  # [Ren'Py原生功能 | show screen 原生语句 · 触发闪白]
    # [Ren'Py原生功能 | play · SFX / sound 通道 · 「远雷」]
    play sound "sfx/thunder.wav" volume 0.78  # [Ren'Py原生功能 | play 原生语句 · SFX，音量 78%]

    # [Ren'Py原生功能 | NVL 段落：旧校舍 · 雨夜 · 行数 3 · 预计停留 7s]
    # 通过「NVL 角色 + nvl show/hide + nvl clear」将整页文本插入普通 ADV 流程，结束后恢复 ADV 对话框。
    # 备注：雨夜中的 NVL 段落；使用三行文字形成复古全屏页。
    nvl show dissolve
    nvl clear
    # 复古 NVL（类似 90 年代 PC-98 / Windows 98 全屏文字页）由 NVL 角色和 nvl 界面共同实现；可在 gui.rpy 的 nvl 部分继续调整外观。
    shizuku_nvl "雨声把每一句话都拉得很长。"  # [Ren'Py原生功能 | say · NVL 行 · 会累积显示在同一页]
    narrator_nvl "她低下头，指尖轻轻碰了碰伞柄。"  # [Ren'Py原生功能 | say · NVL 行 · 会累积显示在同一页]
    shizuku_nvl "如果这条路可以一直走下去——我大概，就不会再害怕明天了。"  # [Ren'Py原生功能 | say · NVL 行 · 会累积显示在同一页]
    nvl clear
    nvl hide dissolve
    # [Ren'Py原生功能 | NVL 页结束：清空并隐藏 NVL 窗口，后续对白自动回到 ADV 对话框]

    # [Ren'Py原生功能 | 对白：我 · ADV 模式]
    me "……回去吧。伞，我来撑。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 我（me）]

    # [Ren'Py原生功能 | 对白：雫 · ADV 模式]
    shizuku "好。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 雫（shizuku）]
    # [Ren'Py原生功能 | 变量操作 · affection_shizuku（add 3）]
    $ affection_shizuku += 3  # [Ren'Py原生功能 | 单行 Python：修改路线 / 好感度变量]

    # [Ren'Py原生功能 | menu · 分支选择 · 选项 2 个]
    menu:
        "屋檐下，你伸出手——"  # [Ren'Py原生功能 | menu 提示语：作为 say 语句显示在选项上方]
        "牵住她的手" if affection_shizuku >= 6:  # [Ren'Py原生功能 | 选项（条件显示）]
            # 仅当 affection_shizuku >= 6 为真时显示该选项
            $ affection_shizuku += 2  # [Ren'Py原生功能 | 变量操作：route / 好感度]
            $ remembered_rain = True  # [Ren'Py原生功能 | 变量操作：route / 好感度]
            jump stage_morning_gate  # [Ren'Py原生功能 | 跳转到舞台「尾声 · 晨光未央」]
        "把伞递给她":  # [Ren'Py原生功能 | 选项]
            $ affection_shizuku += 1  # [Ren'Py原生功能 | 变量操作：route / 好感度]
            jump stage_morning_gate  # [Ren'Py原生功能 | 跳转到舞台「尾声 · 晨光未央」]

    # [Ren'Py原生功能 | return · 本舞台没有默认后继舞台，结束并返回主菜单（分支由 menu 内的 jump 负责）]
    return  # [Ren'Py原生功能 | return 原生语句 · 结束当前流程]

# =============================================================================
# 舞台：尾声 · 晨光未央  ·  Ren'Py label: stage_morning_gate
# 说明：两条路线汇合后的清晨，黑边、标题卡与两人同框。
# =============================================================================
label stage_morning_gate:
    # [Ren'Py原生功能 | Python 等价语句 · 清空自定义 ui 图层：舞台切换时移除上一舞台可能残留的 UI 叠加图]
    # 因为 scene 只清空 master 图层，所以 UI 图层用 renpy.scene("ui") 单独清理，避免地点标签 / 章节卡串场。
    $ renpy.scene("ui")  # [Ren'Py原生功能 | renpy.scene 的 Python 等价用法 · 清空 ui 图层]
    # [Ren'Py原生功能 | scene · 清空 master 图层并显示舞台主背景「晨光校门」]
    # 关键词：scene expression ... as stage_bg —— 背景置于 master 图层最底层，之后的立绘以 show 叠加。
    scene expression "bg/morning_gate.svg" as stage_bg  # [Ren'Py原生功能 | scene 原生功能：bg/morning_gate.svg 作为舞台背景显示在 master 图层]
    with fade  # [Ren'Py原生功能 | 开场转场 fade]
    # [Ren'Py原生功能 | screens 层 UI 按钮 · 先隐藏所有 StageLab UI 按钮 screen，再显示当前舞台的按钮 screen（按钮只在所属舞台显示）]
    hide screen stagelab_ui_stage_classroom_dusk  # [Ren'Py原生功能 | 隐藏上一舞台可能显示的按钮 screen（未显示时为空操作）]
    # [Ren'Py原生功能 | play · BGM / music 通道 · 「放学后」]
    play music "bgm/after_school.wav" fadeout 1.5 fadein 2 loop volume 0.62  # [Ren'Py原生功能 | play 原生语句 · 切换 BGM，音量 62%]
    # [Ren'Py原生功能 | 演出特效 · 电影黑边 · 高度 11% · 时长 7s（screen + ATL 实现）]
    show screen fx_letterbox(duration=7, height=0.11)  # [Ren'Py原生功能 | show screen 原生语句 · 上下黑边自动淡入淡出]
    # [Ren'Py原生功能 | show · 显示/替换 UI 叠加图「章节卡 · 终章晨光未央」→ 自定义 ui 图层（位于 master 之上，scene 不会清空它）]
    # 关键词：show expression ... as ui_ending_card onlayer ui zorder 75
    show expression "ui/ending_card.png" as ui_ending_card zorder 75 onlayer ui:
        # [Ren'Py原生功能 | ATL 入场动画：淡入，时长 1.1s，强度 0.3]
        xanchor 0.5
        yanchor 0.5
        xpos 0.5
        ypos 0.33
        zoom 0.78
        alpha 0
        easein 1.1 alpha 1
    # [Ren'Py原生功能 | 对白：旁白 · ADV 模式]
    narrator "雨停的时候，天边刚好亮起一条很细的金线。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 旁白（narrator）]
    # [Ren'Py原生功能 | hide · 隐藏 tag=ui_ending_card（ui 图层）]
    hide ui_ending_card onlayer ui
    with dissolve  # [Ren'Py原生功能 | 转场 dissolve]
    # [Ren'Py原生功能 | show · 显示/替换 立绘「明里 · 微笑」→ master 图层（立绘层）]
    # 关键词：show expression ... as sprite_akari zorder 20
    show expression "sprites/akari_smile.svg" as sprite_akari zorder 20:
        # [Ren'Py原生功能 | ATL 入场动画：自左侧滑入，时长 0.8s，强度 0.12]
        xanchor 0.5
        yanchor 0.5
        xpos 0.58
        ypos 0.72
        zoom 0.86
        alpha 0
        easein 0.8 xpos 0.7 ypos 0.72 alpha 1
    # [Ren'Py原生功能 | show · 显示/替换 立绘「雫 · 微笑」→ master 图层（立绘层）]
    # 关键词：show expression ... as sprite_shizuku zorder 20
    show expression "sprites/shizuku_smile.svg" as sprite_shizuku zorder 20:
        # [Ren'Py原生功能 | ATL 入场动画：自右侧滑入，时长 0.8s，强度 0.12]
        xanchor 0.5
        yanchor 0.5
        xpos 0.42
        ypos 0.73
        zoom 0.86
        alpha 0
        easein 0.8 xpos 0.3 ypos 0.73 alpha 1
    # [Ren'Py原生功能 | 对白：明里 · ADV 模式]
    akari "早啊。昨晚的雨，好像把什么都洗干净了。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 明里（akari）]

    # [Ren'Py原生功能 | 对白：雫 · ADV 模式]
    shizuku "嗯。包括那些没说出口的话。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 雫（shizuku）]
    # [Ren'Py原生功能 | 演出特效 · 镜头推拉 · 推近 3.5% 后回落 · 时长 1.8s（camera + ATL 实现，作用于 master 层）]
    camera at fx_zoom(1.8, 0.035)  # [Ren'Py原生功能 | camera 原生语句 · 镜头推拉]

    # [Ren'Py原生功能 | 对白：旁白 · ADV 模式]
    narrator "晨光落在她们肩上，像一封终于寄到的信。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 旁白（narrator）]

    # [Ren'Py原生功能 | 对白：我 · ADV 模式]
    me "……我们走吧。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 我（me）]

    # [Ren'Py原生功能 | 对白：明里 · ADV 模式]
    akari "嗯！新的早晨，开始了。"  # [Ren'Py原生功能 | say · ADV 对白 · 角色 明里（akari）]
    # [Ren'Py原生功能 | 演出特效 · 闪白 · 峰值透明度 0.3 · 时长 0.6s（screen + ATL 实现，不打断对白）]
    show screen fx_flash(duration=0.6, peak=0.3, color="#ffffff")  # [Ren'Py原生功能 | show screen 原生语句 · 触发闪白]

    # [Ren'Py原生功能 | return · 本舞台没有默认后继舞台，结束并返回主菜单（分支由 menu 内的 jump 负责）]
    return  # [Ren'Py原生功能 | return 原生语句 · 结束当前流程]
