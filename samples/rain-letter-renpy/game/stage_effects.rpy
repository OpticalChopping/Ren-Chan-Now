# =============================================================================
# Ren'Py StageLab · 自动生成文件：stage_effects.rpy（舞台特效与图层）
# 工程：雨停之后 / A LETTER AFTER THE RAIN
# 注释规范：[Ren'Py原生功能 | 语句类型] 作用说明
# 示例：show expression "123.jpg" as img_123   # [Ren'Py原生功能 | show] 123.jpg 将显示在图层上层
# 注册 UI 图层并定义闪白 / 电影黑边 screen。依赖 stage_transforms.rpy 中的 ATL 变换。
# =============================================================================

init python:
    # [Ren'Py原生功能 | renpy.add_layer("ui", above="master") · 为 UI 叠加图注册专用图层，位于 master 之上]
    # 舞台的立绘在 master 图层（show）；UI 叠加图在 ui 图层（onlayer ui），因此 scene 清空 master 时 UI 不会被顺带清除。
    renpy.add_layer("ui", above="master")

# [Ren'Py原生功能 | transform fx_flash_alpha · 闪白透明度动画：从 peak 线性淡出到 0]
transform fx_flash_alpha(duration=0.4, peak=0.8):
    alpha peak
    linear duration alpha 0.0

# [Ren'Py原生功能 | screen fx_flash · 全屏闪白；timer 到点后自动 Hide("fx_flash")]
screen fx_flash(duration=0.4, peak=0.8, color="#ffffff"):
    add Solid(color) at fx_flash_alpha(duration, peak)
    timer duration action Hide("fx_flash")

# [Ren'Py原生功能 | transform fx_bar_fade · 电影黑边淡入、停留、淡出（总时长 = duration）]
transform fx_bar_fade(duration=2.0):
    alpha 0.0
    linear 0.25 alpha 1.0
    linear (duration - 0.7) alpha 1.0
    linear 0.45 alpha 0.0

# [Ren'Py原生功能 | screen fx_letterbox · 上下黑边，height 为单侧高度占屏幕高度的比例；timer 到点隐藏]
screen fx_letterbox(duration=2.0, height=0.1):
    add Solid("#000000") at fx_bar_fade(duration) xysize (config.screen_width, int(config.screen_height * height)) xpos 0 ypos 0
    add Solid("#000000") at fx_bar_fade(duration) xysize (config.screen_width, int(config.screen_height * height)) xpos 0 yalign 1.0
    timer duration action Hide("fx_letterbox")

# 提示：镜头类特效（shake / zoom / blur）作用于 master 图层；UI 图层（ui）与 screens 层不受影响。
#       同一时间只应存在一个 camera 特效，避免两个特效互相覆盖 camera 状态。
