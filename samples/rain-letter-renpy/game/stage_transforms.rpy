# =============================================================================
# Ren'Py StageLab · 自动生成文件：stage_transforms.rpy（演出变换）
# 工程：雨停之后 / A LETTER AFTER THE RAIN
# 注释规范：[Ren'Py原生功能 | 语句类型] 作用说明
# 示例：show expression "123.jpg" as img_123   # [Ren'Py原生功能 | show] 123.jpg 将显示在图层上层
# ATL 变换函数：配合 camera 语句完成镜头震动、推拉与模糊；由 stage_effects.rpy 中的 screen 配合实现闪白与黑边。
# =============================================================================

# [Ren'Py原生功能 | transform fx_shake(duration, strength) · 镜头震动：camera at fx_shake(...) 调用]
transform fx_shake(duration=0.45, strength=16.0):
    xoffset 0 yoffset 0
    linear (duration * 0.12) xoffset strength yoffset (-strength * 0.35)
    linear (duration * 0.24) xoffset (-strength) yoffset (strength * 0.3)
    linear (duration * 0.28) xoffset (strength * 0.65) yoffset (-strength * 0.22)
    linear (duration * 0.24) xoffset (-strength * 0.35) yoffset (strength * 0.12)
    linear (duration * 0.12) xoffset 0 yoffset 0

# [Ren'Py原生功能 | transform fx_zoom(duration, strength) · 镜头推近后回落：strength 为缩放增量（如 0.05 表示 105%）]
transform fx_zoom(duration=1.0, strength=0.05):
    xalign 0.5 yalign 0.5
    zoom 1.0
    linear (duration * 0.45) zoom (1.0 + strength)
    linear (duration * 0.55) zoom 1.0

# [Ren'Py原生功能 | transform fx_blur(duration, strength) · 镜头模糊（单位：像素）]
transform fx_blur(duration=0.7, strength=8.0):
    blur 0.0
    linear (duration * 0.35) blur strength
    linear (duration * 0.65) blur 0.0

# 常用法：
#   camera at fx_zoom(1.2, 0.06)
#   camera at fx_shake(0.45, 14.0)
#   camera at fx_blur(0.8, 10.0)
