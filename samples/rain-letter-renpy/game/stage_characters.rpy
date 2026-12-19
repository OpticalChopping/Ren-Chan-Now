# =============================================================================
# Ren'Py StageLab · 自动生成文件：stage_characters.rpy（角色声明）
# 工程：雨停之后 / A LETTER AFTER THE RAIN
# 注释规范：[Ren'Py原生功能 | 语句类型] 作用说明
# 示例：show expression "123.jpg" as img_123   # [Ren'Py原生功能 | show] 123.jpg 将显示在图层上层
# ADV 与 NVL 角色分别声明；NVL 角色使用 Ren'Py 原生 Character(kind=nvl)。
# =============================================================================

# 用法：普通对白使用 akari / me / shizuku 等 ADV 角色；NVL 段落使用带 _nvl 后缀的角色。
# 示例：define shizuku_nvl = Character("雫", kind=nvl, color="#8ed8ff")
#       然后 script.rpy 中：nvl show dissolve → shizuku_nvl "……" → nvl clear → nvl hide dissolve

# narrator 由 Ren'Py 内置提供，无需重复定义；这里保持原生 ADV 旁白。
define narrator_nvl = nvl_narrator  # [Ren'Py原生功能 | Ren'Py 内置 nvl_narrator：NVL 旁白]
define me = Character("我", color="#c7d2fe")  # [Ren'Py原生功能 | Character 原生声明 · ADV 角色 · 我]
define akari = Character("明里", color="#ffbf85")  # [Ren'Py原生功能 | Character 原生声明 · ADV 角色 · 明里]
define akari_nvl = Character("明里", color="#ffbf85", kind=nvl)  # [Ren'Py原生功能 | Character 原生声明 · NVL 角色 · 明里]
define shizuku = Character("雫", color="#8ed8ff")  # [Ren'Py原生功能 | Character 原生声明 · ADV 角色 · 雫]
define shizuku_nvl = Character("雫", color="#8ed8ff", kind=nvl)  # [Ren'Py原生功能 | Character 原生声明 · NVL 角色 · 雫]
