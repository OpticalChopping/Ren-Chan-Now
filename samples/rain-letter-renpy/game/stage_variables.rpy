# =============================================================================
# Ren'Py StageLab · 自动生成文件：stage_variables.rpy（变量）
# 工程：雨停之后 / A LETTER AFTER THE RAIN
# 注释规范：[Ren'Py原生功能 | 语句类型] 作用说明
# 示例：show expression "123.jpg" as img_123   # [Ren'Py原生功能 | show] 123.jpg 将显示在图层上层
# 使用 default 语句声明变量，会自动参与存档与 rollback；变量管理器中的初值写入这里。
# =============================================================================

# [路线] 明里线标记：序章选择「一起上天台」后为 True。
default route_akari = False  # [Ren'Py原生功能 | default 原生语句 · bool 类型]
# [路线] 雫线标记：序章选择「去旧校舍找雫」后为 True。
default route_shizuku = False  # [Ren'Py原生功能 | default 原生语句 · bool 类型]
# [好感度] 明里好感度。 · 范围 0..20
default affection_akari = 3  # [Ren'Py原生功能 | default 原生语句 · int 类型]
# [好感度] 雫好感度。 · 范围 0..20
default affection_shizuku = 4  # [Ren'Py原生功能 | default 原生语句 · int 类型]
# [标记] 主角的勇气；在序章末尾 +1。 · 范围 0..5
default courage = 1  # [Ren'Py原生功能 | default 原生语句 · int 类型]
# [标记] 雨夜屋檐下是否牵住了她的手。
default remembered_rain = False  # [Ren'Py原生功能 | default 原生语句 · bool 类型]
