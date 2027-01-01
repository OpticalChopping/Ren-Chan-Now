# UI 自定义编辑器与功能按钮

> 本文覆盖「界面」页的完整用法（参考分辨率 / 比例标准、可拖动缩放的按钮预览、功能库与舞台按钮），并在第 10 节说明独立顶部页面「对话界面」：按 UI 套件编辑 ADV 对话框、名牌、NVL 文字页与快捷按钮的默认位置、尺寸、缩放比例与样式。舞台按钮按 **UI 套件** 分组；四类菜单与开场 Logo 见 [menus-and-splash-guide.md](menus-and-splash-guide.md)；把工程直接同步到本机 Ren'Py 工程并运行 Lint / 启动游戏见 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md)；**Steam 成就的 App ID、API 名称、稀有标记、小图标与 Steamworks 清单在顶部「成就」页统一配置**（与本页编辑同一份成就数据），见 [steam-achievements-guide.md](steam-achievements-guide.md)。
>
> 对应代码状态：2026-12-28。一键启动与页面内终端见 [launcher-and-terminal.md](launcher-and-terminal.md)。

## 1. 这个页面解决什么问题

StageLab 的时间轴负责「舞台演出」（背景、立绘、对白、NVL、特效、BGM、分支），而**界面按钮**是另一类东西：它们通常在整个舞台期间都要显示，点击后打开某个界面或触发动作（例如右上角的「成就浏览」）。

「界面」页把这些需求拆成两层：

- **功能库**：功能是项目级的可复用能力。可以新建：
  - 成就浏览库——由 StageLab 生成数据、解锁判断函数与 modal screen；Steam 字段（App ID / API 名称 / 稀有 / 图标 / 清单）在「成就」页配置，两处编辑同一份数据；
  - 存档 / 读档 / 设置——调用 Ren'Py 自带 GUI 的 `ShowMenu("save" / "load" / "preferences")`；
  - 设置菜单入口 / 游戏内菜单入口 / 暂停菜单入口——打开「开场菜单」页设计的自定义菜单（`Show("stagelab_menu_settings" / "stagelab_menu_ingame" / "stagelab_menu_pause")`）；
  - 自定义功能——按钮触发你自己写的 `Show(screen)` / `ShowMenu(menu)` / `Jump(label)`。
- **舞台 UI 按钮**：把某个功能绑定成一个按钮，放进**任意舞台**、归属于当前选中的 **UI 套件**。按钮属于舞台级 UI（不是时间轴事件），在舞台开始时显示、切换舞台时自动隐藏 / 替换，整个舞台期间都可点击。

示例工程《雨停之后》开箱包含：

- 一个「成就浏览库」功能，配置了 5 个基于工程变量的示例成就；
- 一个「成就浏览」按钮，放在「序章 · 黄昏教室」右上角，可以在「舞台」页直接点开预览。

该按钮属于默认 UI 套件「默认 UI」。默认 UI 套件同时也是四类菜单（开始 / 设置 / 游戏进行中 / 暂停）的兜底套件。

![UI 编辑器 · 按钮选中与参考标准](../screenshots/16-ui-editor.png)

## 2. 页面布局

顶部导航新增 **界面**（图标为分栏面板，带当前工程的按钮数）。页面分三栏：

| 区域 | 内容 |
|---|---|
| 左栏 | **功能库**（新建功能、编辑功能、每行「＋ 按钮」导入当前舞台）+ **本舞台按钮**列表（选择按钮、显示功能 / 尺寸 / 宽高比） |
| 中栏 | 标题与**当前舞台**选择器、**UI 套件**选择器、「在舞台中预览」、参考摘要条、**1920×1080 预览窗口**（安全框 / 模拟对话框开关、可拖动按钮、缩放把手） |
| 右栏 | 选中按钮 / 选中功能 / 新手引导；底部固定显示**分辨率 / 比例标准参考面板** |

切换「当前舞台」只会切换预览与按钮列表；功能库是工程级共享的。切换到其它舞台后，左侧只显示属于那个舞台的按钮。「UI 套件」选择器同样只影响预览与按钮列表：左侧只显示当前舞台 + 当前 UI 套件的按钮，功能库仍共享；这个选择与「开场菜单」「对话界面」页共享，用于决定新导入按钮的归属套件。旧工程没有 UI 套件概念时，所有按钮自动归入默认 UI 套件。

## 3. 分辨率与比例标准（参考面板）

预览使用与 Ren'Py 项目一致的 **1920×1080 设计空间**；按钮的尺寸单位是设计像素，位置是按钮中心的归一化坐标（0–1）。参考面板会完整列出以下内容并始终可滚动查看：

### 3.1 画面分辨率与比例

| 参考 | 比例 | 说明 |
|---|---|---|
| **1920 × 1080** | **16:9** | 基准。StageLab 设计空间与 Ren'Py 8.x 推荐分辨率；按钮坐标、字号都以它为基准 |
| 1280 × 720 | 16:9 | 低配窗口 / 小屏参考；UI 等比缩小到 66.7%，建议在 1920×1080 设计后再整体缩放 |
| 1600 × 900 | 16:9 | 常见 16:9 笔记本分辨率 |
| 2560 × 1440（2K） | 16:9 | 2K 屏幕参考；SVG 按钮背景与文字可随窗口缩放保持清晰 |
| 3840 × 2160（4K） | 16:9 | 与 1920×1080 同比例；需准备足够清晰的素材 |
| 1920 × 1200 | 16:10 | 上下空间更多；核心入口建议放在中心安全区 |
| 1440 × 1080 | 4:3 | 横向更窄；横向按钮组需收窄或换行 |
| 2560 × 1080 | 21:9 | 超宽屏；两侧可能留黑 / 裁切，尽量用中心定位并避开边缘 |

> StageLab 固定以 1920×1080 作为设计空间；其它分辨率是**比例与安全边距参考**。如果目标项目使用其它分辨率，请在导出后确认按钮在目标 Resolution 下的位置，或按目标画面尺寸等比重排。

### 3.2 UI 元素比例标准

| 比例 | 用途 | 说明 |
|---|---|---|
| 16:9 | 画面 / 弹窗 | 基准画面比例；全屏面板、插图与过场使用 |
| 4:1 | 标准横向按钮 | 如 320×80；适合「存档 / 读档 / 设置 / 成就」等功能按钮 |
| 3:1 | 紧凑横向按钮 | 如 240×80；适合次级操作或角落入口 |
| 2:1 | 卡片式按钮 | 较宽，可放主文字 + 副标题的入口 |
| 1:1 | 图标按钮 | 如 88×88 / 96×96；适合齿轮、返回、菜单等图标 |
| 16:10 / 4:3 / 21:9 | 屏幕参考 | 主要提醒：把核心内容放在安全区，避免贴边 |

### 3.3 按钮尺寸参考（@1920×1080）

| 预设 | 尺寸 | 比例 | 典型用途 |
|---|---|---|---|
| 主操作按钮 | 420×96 | 约 4.38 : 1 | 开始游戏 / 继续游戏 |
| 标准功能按钮 | 320×80 | 4:1 | 存档 / 读档 / 设置 / 成就 |
| 紧凑按钮 | 240×64 | 15:4 | 角落入口 / 次级操作 |
| 图标按钮 | 88×88 | 1:1 | 设置齿轮 / 返回 / 菜单（只放图标或单字） |
| 长条按钮 | 560×88 | 70:11 | 标题界面的大入口 |
| 卡片式按钮 | 560×120 | 14:3 | 主文字 + 副标题的功能卡片 |

选中按钮后，右侧「按钮属性 → 尺寸与比例」里点击预设可一键套用；也可以输入任意宽度 / 高度（宽 48–1600、高 32–600 设计像素）。宽高比会实时显示在面板中，并可打开「锁定宽高比」。

### 3.4 版式建议

- 网格：**8 px**（拖动 / 缩放时按住 `Shift` 吸附到 8 px 网格）；
- 安全区：**5%**（左右 96 px、上下 54 px）；重要入口不要贴边；
- 字号参考：24 / 28 / 32 / 36 / 40 px（设计空间 @1920×1080），按钮高度建议至少为字号的 1.5 倍；
- 最小点击目标：48 px；成组按钮间距建议 8 / 16 / 24 / 32 px；
- 对齐工具提供：左安全边 / 居中 / 右安全边、上安全边 / 居中 / 下安全边。

## 4. 功能库

### 4.1 新建功能

点击左栏「新建功能」，选择类型：

| 类型 | 生成内容 | 按钮动作 |
|---|---|---|
| 成就浏览库 | `stage_ui.rpy` 中的成就数据、解锁判断 / 进度函数、`modal True` 的成就浏览 screen | `Show("stagelab_feature_<id>")` |
| 存档 | 不生成界面；依赖目标项目的默认保存界面 | `ShowMenu("save")` |
| 读档 | 依赖默认读档界面 | `ShowMenu("load")` |
| 设置 | 依赖默认设置界面 | `ShowMenu("preferences")` |
| 设置菜单入口 | 打开「开场菜单」页设计的自定义设置菜单（`stage_frontend.rpy` 生成） | `Show("stagelab_menu_settings")` |
| 游戏内菜单入口 | 打开自定义的游戏进行中菜单（`stage_frontend.rpy` 生成） | `Show("stagelab_menu_ingame")` |
| 暂停菜单入口 | 打开独立的暂停菜单（`stage_frontend.rpy` 生成） | `Show("stagelab_menu_pause")` |
| 自定义功能 | 不生成界面；由你在「脚本」页或目标项目里提供 screen / menu / label | `Show(screen)`、`ShowMenu(menu)` 或 `Jump(label)` |

新建后功能会自动选中并进入右侧「功能设置」。功能是工程级对象，可在任意舞台使用；左侧每行显示类型、成就数量以及被多少个按钮引用。

### 4.2 成就浏览库

> Steam 成就字段（Steam API 名称、稀有、小图标、App ID 与 Steamworks 清单）在顶部「成就」页统一配置；本页与「成就」页编辑同一份成就数据。功能设置底部有说明与 **「前往『成就』页」** 按钮。

在功能设置中：

1. 修改功能名称（同时作为成就界面的标题）、说明和类型；
2. 在「成就列表」中新增 / 删除 / 上移 / 下移成就；
3. 每个成就包含：
   - **标题**：列表中加粗显示；
   - **描述**：达成说明 / 纪念文字；
   - **未解锁提示**：未解锁时显示的条件提示；
   - **解锁条件**：使用与分支选项相同的安全表达式子集，可引用工程变量，例如 `route_akari or route_shizuku`、`affection_shizuku >= 6`。**留空表示始终解锁**（示例中的「初次见面」即如此）。
4. 条件无法解析时，输入框下方即时显示错误，同时「体检」会给出 `achievement-condition` 错误；导出前请修复。

导出时每个成就功能会生成（`stage_ui.rpy`）：

- `*_data` 列表（标题 / 描述 / 提示 / 条件，以及 `steam` / `rare` / `icon`）；
- `*_rows()`：逐项读取 `bool(achievement.has(item["id"]))`（不再在 screen 中重新求值条件）；
- `*_progress()`：返回「已解锁 n / m」；
- `stagelab_feature_<id>()` screen：`modal True`、`zorder 200`，带滚动列表和「关闭」按钮；有图标时以 56×56 显示，否则 ★/☆；`rare` 为真时标题追加 `  ·  稀有`；
- 全局 `stagelab_achievement_entries`、`achievement.register(_ach["id"], steam=_ach["steam"])`、`stagelab_achievements_check()` 与 `config.start_interact_callbacks`（所有成就库共用；每个 interaction 开始时检查条件，首次满足时 `achievement.grant` + `achievement.sync`；详情见 [steam-achievements-guide.md](steam-achievements-guide.md)）；合法非空 App ID 时文件顶部还会生成 `define config.steam_appid`。

条件最终在生成的 `stagelab_achievements_check()` 中于 Ren'Py store 中 `eval`（每次 interaction 开始时；空条件视为始终解锁，异常跳过）；StageLab 已先用表达式子集校验过语法。请确保条件中引用的变量在工程中已声明。真实 Ren'Py / Steam 行为尚未在本环境验证。

### 4.3 自定义功能

选择自定义功能后，可在右侧设置：

- **触发方式**：
  - `Show(screen)` — 打开一个 screen；
  - `ShowMenu(menu)` — 打开一个菜单 screen；
  - `Jump(label)` — 跳转到 label（注意跳转后的流程与返回逻辑需在 Ren'Py 项目中设计好）；
- **目标名称** — 必须是合法标识符（字母 / 数字 / 下划线，不能以数字开头，也不能是 Python 关键字）；留空或非法会给出错误并阻止按钮生成。

典型工作流：先在「脚本」页新建一个手写 `.rpy`，写好自己的 `screen` 或 `label`，再回到「界面」页新建「自定义功能」并填写目标。StageLab 只生成触发按钮，不会自动实现目标画面。

### 4.4 删除功能

在功能设置底部点击「删除功能」会弹出确认框：

- 若没有按钮引用它，直接删除；
- 若有舞台按钮或菜单按钮引用它，会同时删除这些按钮（`uiButtons` 中的绑定按钮与 `uiSets[*].menus[*].buttons` 中动作 `feature` 的按钮），并提示数量；
- 删除可以撤销（`Ctrl+Z`）。

## 5. 把功能作为按钮导入任意舞台

1. 在页面上方选择「当前舞台」；
2. 在左侧「功能库」找到目标功能，点击行右侧的 **＋ 按钮**（或者选中功能后在右侧点「导入为当前舞台按钮」）；
3. 按钮会以标准功能按钮尺寸（320×80）出现在当前舞台、**当前 UI 套件**的右上区域，自动选中，并绑定该功能；按钮的所属套件在导入时确定，检查器中没有切换套件的字段；
4. 若同一舞台已有按钮，新按钮会自动向下错开 0.09 的纵向间距，避免完全重叠。

左侧「本舞台按钮」会列出当前舞台 + 当前 UI 套件的按钮（颜色色块、文案、功能、尺寸、宽高比）；点击即可在预览中选中。整个工程按钮总数显示在顶部「界面」导航角标。切换舞台或 UI 套件时，不属于新组合的按钮会从预览与列表中消失。通过开场菜单入口功能打开的自定义菜单外观不在「界面」页编辑，而是在「开场菜单」页按套件编辑。

按钮的初始文案取自功能名称；可以在右侧修改为更短的按钮文案（例如把功能「设置菜单」的按钮文案改成「设置」）。

## 6. 预览窗口与编辑操作

### 6.1 预览内容

- 当前舞台背景（若没有背景，显示占位提示）；
- 可选「模拟对话框」：在下方叠加一个 ADV 对话框示意，帮助判断按钮是否遮挡对白；
- 可选「安全框」：5% 安全区、中心线、48 px 视觉网格与「安全区 5% · 1920×1080」标签；
- 当前舞台 + 当前 UI 套件的 UI 按钮（按工程中的样式与绑定功能绘制）；
- 预览缩放比例实时显示（自动适配可用空间）。

预览窗口是排版示意：按钮文字使用编辑器字体，Ren'Py 实际字形以目标项目 GUI 字体为准；按钮最终外观由 `stage_ui.rpy` 的 screen 与生成的 SVG 背景决定。

### 6.2 调整位置

- 在预览中**按住按钮拖动**即可移动；位置实时写回工程，可撤销（整次拖动合并为一步撤销）；
- 按住 `Shift` 拖动会吸附到 8 px 网格；
- 按钮始终被限制在 1920×1080 画面内（中心与尺寸会自动夹紧）；
- 右侧「位置」：
  - **X 中心 / Y 中心**：设计像素数值（0–1920 / 0–1080），输入后同样会夹紧；
  - 显示归一化百分比、距左边 / 上边的像素；
  - 水平 / 垂直对齐按钮（左 / 居中 / 右安全边，上 / 居中 / 下安全边）。

### 6.3 调整尺寸

- 选中按钮后，拖动按钮**右下角的圆形把手**缩放；按住 `Shift` 吸附 8 px；打开「锁定宽高比」后按原比例缩放；
- 右侧「宽度 / 高度」直接输入（宽 48–1600、高 32–600 px）；
- 点选尺寸预设（主操作 / 标准功能 / 紧凑 / 图标 / 长条 / 卡片）；
- 实时显示宽高比与占画布百分比。

### 6.4 外观

右侧「外观」可编辑：

- 背景色、悬停背景色、文字色、描边色（6 位十六进制；可直接在取色器或文本框中输入）；
- 字号（12–72 px，提供 24 / 28 / 32 / 36 / 40 快捷值）；
- 圆角（0–32 px）、描边宽度（0–6 px）。

非法颜色会即时显示提示；导出时非法颜色回退到默认色。颜色只支持 6 位十六进制（不支持透明度）；如需半透明效果，可以在目标 Ren'Py 项目中调整生成的 SVG 或样式。

首次加载时颜色 / 圆角 / 描边会生成 **9-slice SVG**（96×96 源图 + `Frame(...)` 边框），因此不同尺寸的按钮都能保持圆角而不被拉伸。

### 6.5 按钮属性其余字段

- **名称**：仅用于编辑器列表与可访问名称，不导出；
- **按钮文案**：显示在按钮上的文字（`[[` / `{{` 会被转义为字面量，避免被 Ren'Py 当作文本插值）；
- **绑定功能**：可以更换按钮点击后打开的功能；如果未绑定或功能缺失，体检会报错，导出时跳过该按钮；
- **可见条件（可选）**：使用工程变量表达式；条件满足时才在 Ren'Py 中显示该按钮。UI 编辑器预览始终绘制按钮以便编辑，舞台预览与导出会按当前预览变量求值；留空表示始终显示。

### 6.6 舞台页中的按钮与功能预览

切到「舞台」页后（预览只显示**当前活动 UI 套件**的舞台按钮，再按可见条件求值；活动套件由新游戏第一套、时间轴「UI切换」点与分支带入决定，顶部有「UI · 套件名」徽标；某个套件没有为该舞台配置按钮时切过去后按钮消失）：

- 属于当前舞台的 UI 按钮会叠在舞台预览之上（包括 ADV / NVL / 选项 / 闪白之上），位置与尺寸和 UI 编辑器一致；
- 按钮的可见条件会按当前预览变量求值；
- **点击按钮**会打开内嵌的功能预览：
  - 成就浏览库：按当前预览变量显示已解锁 / 未解锁、进度条与提示，并显示小图标 / 稀有标记（这是 StageLab 预览；导出游戏用 interaction 回调与本地 persistent）；
  - 存档 / 读档 / 设置 / 自定义：显示将触发的动作与说明（不会真的执行 Ren'Py 的 `ShowMenu` / `Jump`）；
  - 设置菜单入口 / 游戏内菜单入口 / 暂停菜单入口：显示动作说明与「实际外观由开场与菜单页的当前 UI 套件决定」的提示，不渲染真实菜单本身；
- 关闭按钮或点击遮罩关闭。预览只是帮助确认入口与条件，实际 Ren'Py 界面外观以运行时为准。

![在舞台预览中打开成就浏览库](../screenshots/17-stage-achievements.png)

## 7. 导出后发生了什么

### 7.1 生成文件

`stage_ui.rpy` 是 7 个自动生成文件之一（排在第 6 个；与其它生成文件一样可在「脚本」页查看、手动覆盖、恢复自动生成）；第 7 个 `stage_frontend.rpy` 由「开场菜单」页生成。下面节选舞台按钮部分：

```renpy
# 成就功能示例（节选）
init python:
    stagelab_feature_feature_achievements_data = [
        {"id": "ach-first-step", "steam": "ACH_FIRST_STEP", "title": "初次见面", "description": "…", "hint": "…", "condition": "", "rare": False, "icon": ""},
        {"id": "ach-after-rain", "steam": "ACH_AFTER_RAIN", "title": "雨停之后", "description": "…", "hint": "…", "condition": "route_akari or route_shizuku", "rare": False, "icon": ""},
    ]
    def stagelab_feature_feature_achievements_rows():
        ...
    def stagelab_feature_feature_achievements_progress():
        ...

screen stagelab_feature_feature_achievements():
    modal True
    zorder 200
    ...

# 全局注册 / 自动解锁回调（所有成就库共用，位于成就 screen 之后、舞台按钮 screen 之前；节选）
init python:
    stagelab_achievement_entries = [
        {"id": "ach-first-step", "steam": "ACH_FIRST_STEP", "condition": "", "rare": False, "icon": ""},
    ]
    def stagelab_achievements_check():
        ...
    for _ach in stagelab_achievement_entries:
        achievement.register(_ach["id"], steam=_ach["steam"])
    config.start_interact_callbacks.append(stagelab_achievements_check)

screen stagelab_ui_stage_classroom_dusk():
    zorder 150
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
```

舞台脚本在**每个**舞台开头（转场之后）生成：

```renpy
    hide screen stagelab_ui_stage_classroom_dusk
    show screen stagelab_ui_stage_classroom_dusk
```

对每个生成过按钮 screen 的舞台都会先 `hide` 全部舞台按钮 screen，再 `show` 当前舞台的 screen；没有按钮的舞台只执行 `hide`（`hide screen` 对未显示的 screen 是空操作）。最后一个舞台若没有默认后继、在 `return` 前还会再 `hide` 当前舞台的 screen。这样按钮不会串到其它舞台。

**多套 UI 时**（工程有超过一套 UI，不论是否有条件）：上面这个舞台级名称 `stagelab_ui_<舞台 label>()` 变成 `zorder 150` 的分发 screen，优先用 `if stagelab_active_ui_set:` 按活动套件 `use`；活动 UI 为空（开始游戏前）时才用 `if / elif / else` + `use` 按备用条件与默认套件选择。每个有按钮的套件生成 `screen stagelab_ui_<setSlug>_<舞台 label>()`；活动套件在该舞台没有按钮 screen 时不显示按钮，且不会回退到其他套件的按钮。`script.rpy` 生成的 `hide screen` / `show screen` 仍然只使用舞台级名称，不直接出现套件名；`label start` 初始化第一套 UI。只有一套 UI 时保持上面的旧命名与直接按钮 screen。详细命名与示例见 [menus-and-splash-guide.md](menus-and-splash-guide.md)。

按钮 screen 使用 `zorder 150` 位于 screens 层，因此位于 ADV / NVL / 选项等默认 screen 之上，也与镜头特效、`ui` 图层无关。功能预览 screen 使用 `modal True` 与 `zorder 200`，打开时阻挡下层按钮点击。

### 7.2 生成的按钮背景

导出 ZIP 会在 `game/ui/generated/` 中为每个有效舞台按钮与每个有效菜单按钮写入两张 SVG（菜单按钮由「开场菜单」页生成，详见 [menus-and-splash-guide.md](menus-and-splash-guide.md)）：

```text
game/ui/generated/stagelab_button_<按钮 id>_idle.svg    # 正常背景 + 描边 + 圆角
game/ui/generated/stagelab_button_<按钮 id>_hover.svg   # 悬停背景色
```

每个 SVG 是 96×96 的 9-slice 源图，`Frame(..., n, n)` 的 `n` 由圆角与描边计算（示例中 14 + 2 + 2 = 18）。这些文件由 StageLab 导出时生成；如果先手动放进同名文件，导出时会以生成的版本为准。

### 7.3 动作与依赖

| 功能 | 生成的按钮动作 | 依赖 |
|---|---|---|
| 成就浏览库 | `Show("stagelab_feature_<id>")` | 无需额外依赖；screen 与函数由 `stage_ui.rpy` 提供 |
| 存档 / 读档 / 设置 | `ShowMenu("save" / "load" / "preferences")` | 目标项目需保留 Ren'Py 默认 GUI 的对应 screen（新建项目默认具备） |
| 设置菜单入口 / 游戏内菜单入口 / 暂停菜单入口 | `Show("stagelab_menu_settings" / "stagelab_menu_ingame" / "stagelab_menu_pause")` | 菜单 screen 由 `stage_frontend.rpy` 按 UI 套件生成；未在 Ren'Py 实机验证 |
| 自定义 `Show(screen)` | `Show("目标")` | 目标 screen 必须存在于项目脚本或手写脚本中 |
| 自定义 `ShowMenu(menu)` | `ShowMenu("目标")` | 目标 menu screen 必须存在（如默认的 `history` / `save` 等） |
| 自定义 `Jump(label)` | `Jump("目标")` | 目标 label 必须存在；请自行设计返回路径 |

### 7.4 严格边界

- **不是时间轴事件**：按钮不能在某个时间点出现 / 消失；它属于整个舞台。需要按时间显隐时，目前只能在 `stage_ui.rpy` 中手动改写 screen 逻辑（会变成手动覆盖），或以后扩展到时间轴事件。
- **舞台按钮不是 Ren'Py 主菜单**：舞台按钮显示在游戏内舞台 label 运行期间，不会写进 Ren'Py 的 `main_menu` 界面。如果想把按钮 / 成就入口放进**开始界面**，请使用「开场菜单」页的开始菜单编辑器，把菜单按钮的动作设为「触发已有功能」并绑定相应功能；那里生成的 `main_menu` 会覆盖 Ren'Py 的开始菜单。若只想在游戏内做一个标题舞台（label）并把按钮放上去，也仍然可行。详见 [menus-and-splash-guide.md](menus-and-splash-guide.md)。
- **成就解锁条件**最后在 Ren'Py 的 Python store 中求值；StageLab 校验的是表达式子集。请确保引用的变量名在工程中存在，避免 Ren'Py 运行时出现异常（异常按未解锁处理，但变量名拼写错误仍建议修复）。
- **未在 Ren'Py 中实机运行**：本交付环境没有 Ren'Py SDK；按钮 screen、SVG 背景、`Frame` 与 `eval` 均按 Ren'Py 8.x 文档编写，但请务必在目标项目中运行 Lint 并实际点击每个按钮。若目标项目自定义了 `screens.rpy` / `gui.rpy`，本编辑器不会修改它们，按钮的最终字号 / 字体 / 布局可能受其影响。
- **自定义功能不会自动实现目标界面**；它只是触发器。
- **功能 / 按钮的 id 会进入 screen 名称与文件名**：删除并重建功能会得到新 id；不要依赖旧的生成名称。
- **冲突提示**：生成的 screen 名称以 `stagelab_feature_` / `stagelab_ui_` 开头；「开场菜单」页还会生成 `stagelab_menu_*` / `stagelab_splash_logo_*`，并覆盖 `main_menu`、可能与目标项目的 `label splashscreen` 冲突。如果目标项目已有同名 screen / label，请重命名目标项目中的定义或调整本工程后重新导出；详见 [menus-and-splash-guide.md](menus-and-splash-guide.md)。

## 8. 数据模型与兼容性

工程 JSON 与 UI 编辑器相关的顶层字段包括 `features`、`uiButtons` 以及 `uiSets`、`opening`（后两者见 [menus-and-splash-guide.md](menus-and-splash-guide.md)；完整字段见 [data-and-script-reference.md](data-and-script-reference.md)）：

```jsonc
{
  "features": [
    {
      "id": "feature-achievements",
      "name": "成就浏览库",
      "kind": "achievements",
      "achievements": [
        { "id": "ach-first-step", "title": "初次见面", "description": "…", "hint": "…", "condition": "" }
      ]
    }
  ],
  "uiButtons": [
    {
      "id": "uibtn-achievements",
      "name": "成就浏览 按钮",
      "stageId": "stage-classroom",
      "uiSetId": "uiset-default",
      "featureId": "feature-achievements",
      "label": "成就浏览",
      "x": 0.84, "y": 0.1, "width": 320, "height": 80,
      "backgroundColor": "#1b2438", "hoverColor": "#2c3a56",
      "textColor": "#f7f1e6", "borderColor": "#ff9d72",
      "borderWidth": 2, "radius": 14, "fontSize": 26
    }
  ]
}
```

- 旧版工程 JSON 与 IndexedDB 数据没有 `features` / `uiButtons` 时，载入 / 导入会自动补为空数组；没有 `uiSets` 时会创建默认 UI 套件（第一套，slug `default`），旧舞台按钮缺少 `uiSetId` 时归入默认套件；没有 `opening` 时为空开场。其它内容保留；
- 删除舞台会同时移除该舞台的按钮；复制舞台会复制属于它的按钮（新 id / 去重名称）；
- 删除功能会同时移除引用它的舞台按钮与菜单按钮（有确认提示，可撤销）；删除非默认 UI 套件会移除该套件的菜单 / 菜单按钮与舞台按钮；默认套件不能删除；
- 手动覆盖 `stage_ui.rpy` 后，自动生成不再覆盖你的内容；导出仍会生成按钮 SVG 背景，需自行保证覆盖内容与 SVG 文件名对应。

## 9. 体检与故障排查

「体检」会新增以下检查：

- 成就条件无法解析（error，`achievement-condition`）；
- 自定义功能目标缺失 / 非法（error，`feature-target` / `feature-action`）；
- 按钮的舞台不存在（error，`ui-button-stage`）、未绑定有效功能（error，`ui-button-feature`）；
- 舞台按钮绑定的 UI 套件不存在（error，`ui-button-ui-set`，导出跳过）；
- 按钮尺寸超出范围、可见条件无法解析（error）；
- 颜色不是 6 位十六进制、位置超出 0–1、按钮部分超出 1920×1080（warning；导出时会夹紧 / 回退）；
- 圆角、描边、字号超出范围（warning；导出时会夹紧）；
- 功能 / 成就 / 按钮内部 id 重复（error），功能重名、空成就列表、未命名等（warning / info）。

开场 Logo、四类菜单、UI 套件、菜单按钮、`uiSets` 备用条件、`ui-switch` 目标以及 `uiSetId` 的完整检查项见 [menus-and-splash-guide.md](menus-and-splash-guide.md) 的「校验与排错」一节。

常见问题：

| 现象 | 处理 |
|---|---|
| 舞台页看不到按钮 | 确认按钮属于当前舞台；检查可见条件是否在当前预览变量下为 false；查看体检是否有 `ui-button-feature` 错误（未绑定功能时导出与舞台预览都会跳过） |
| 切换 UI 套件后按钮列表为空 / 找不到按钮 | 按钮属于某个 UI 套件：用页面上方的「UI 套件」选择器切回它所属的套件；新建按钮会归入当前选中的套件 |
| 多套 UI 时舞台页预览只出现一套 / 不出现某套按钮 | 舞台页预览只显示**当前活动 UI 套件**的舞台按钮；顶部「UI · 套件名」徽标就是活动套件。活动套件由新游戏第一套、时间轴「UI切换」点与分支带入决定；某个套件没有为该舞台配置按钮时，切过去后按钮消失是预期。编辑另一套按钮请在「界面」页切换「UI 套件」选择器（不改变运行时活动套件），或拖播放头经过切换点 |
| 按钮位置 / 尺寸与输入值不一致 | 位置与尺寸会被夹在 1920×1080 画面内；尺寸限制宽 48–1600、高 32–600；检查是否打开了「锁定宽高比」 |
| 舞台预览中按钮点击没有反应 / 打开的不是预期功能 | 按钮绑定功能可能被修改；在「界面」页选中按钮检查「绑定功能」；自定义功能的目标必须真实存在 |
| 导出后 Ren'Py 提示找不到 screen / label | 自定义功能的目标没有定义；请先在脚本页或目标项目中实现，再重新导出 |
| 成就界面打不开 / 解锁状态全部为未解锁 | 检查条件中的变量名；生成游戏里解锁由 `stagelab_achievements_check()` 在 interaction 开始时完成，条件求值失败会跳过（保持未解锁）；成就 screen 只读取 `achievement.has`，不再实时求值条件；检查 `stage_ui.rpy` 是否生成了注册 / 回调、变量是否在开始时已满足；「成就」页的初始变量预览与「舞台」页预览仅作模拟 |
| 想快速修改外观 | 在 UI 编辑器改样式后重新导出；`ui/generated/*.svg` 为自动生成文件，会覆盖你手动放入的同名文件 |
| 实际字体 / 圆角效果与预览不同 | 预览使用编辑器字体；Ren'Py 使用项目 GUI 字体。生成的 SVG 圆角与 `Frame` 按设计尺寸写出；请以 Ren'Py 实机为准 |

## 10. 对话与 NVL 界面页

顶部 **对话界面** 页（第 5 个导航标签，`AppTab = 'dialogue'`）专门编辑游戏内的对话文字界面，不放在「开场菜单」页内部：

- **对话界面（ADV）**：对应 Ren'Py 的 `say` screen——对话框、说话人名牌与快捷按钮；
- **NVL 界面**：对应 `nvl` screen——全屏文字窗口、段落行距与快捷按钮。

本页不改变菜单、开场 Logo 或舞台按钮；这些仍在「开场菜单」「界面」页。三页共享 `selectedUiSetId`，因此切换 UI 套件后，舞台按钮、菜单、对话 / NVL 界面编辑的是同一套套件。

### 10.1 数据与默认值

数据保存在每个 `UiSetDef` 的 `dialogue` / `nvl` 字段，工程级开关是 `Project.dialogueUi.enabled`（默认 `false`）。完整类型见 [data-and-script-reference.md](data-and-script-reference.md)。默认套件包含：

| 元素 | 默认位置（中心） | 默认基础尺寸 | 默认缩放 | 默认外观 |
|---|---|---|---|---|
| ADV 对话框 | 50% / 82% | 1400×240 | 1.00 | 背景 `#101522` @ 92%、描边 `#ff9d72` 2px、圆角 18、内边距 48 |
| ADV 名牌（启用） | 28% / 70.5% | 280×60 | 1.00 | 背景 `#1b2438` @ 96%、圆角 12、文字居中 |
| NVL 窗口 | 50% / 52% | 1500×760 | 1.00 | 背景 `#101522` @ 88%、圆角 20、内边距 64、行距 12 |
| 快捷按钮 | 各模式 6 个 | 92×44 | — | 每个按钮自带位置、动作与颜色；ADV 默认在 y=69%、NVL 默认在 y=94.5% |

默认快捷按钮为历史 / 跳过 / 自动 / 存档 / 读档 / 设置，分别映射到 Ren'Py 内置动作。两个模式的按钮彼此独立；复制 UI 套件时会给副本的对话 / NVL 快捷按钮重新生成 id。

### 10.2 页面布局与操作

| 区域 | 内容 |
|---|---|
| 左栏 | ADV / NVL 模式导航；「画布元素」图层列表（对话框、名牌、每个快捷按钮）；UI 套件列表（新建 / 复制 / 上移 / 下移 / 删除 / 改名）与「管理菜单 / 备用条件」入口 |
| 中栏 | 当前套件的 1920×1080 预览：示例背景舞台选择、参考线开关、对话框 / 名牌 / 按钮拖动与右下角缩放手柄、添加按钮 |
| 右栏 | 面板 / 名牌 / 快捷按钮检查器；选中对话框时含 NVL 行距；底部显示生成 screen / transform 名与实际尺寸 |
| 顶部 | 「启用自定义界面」开关、UI 套件下拉、参考条；预览工具栏显示已启用 / 未启用徽标 |

操作要点：

- **选中**：点画布元素，或点左栏图层列表；名牌关闭后仍可从列表选中，再到右栏重新启用。
- **移动**：在画布拖动元素；`Shift` 吸附 8px 网格。位置以归一化中心 X/Y 表示（相对 1920×1080）。
- **改尺寸**：拖右下角圆形手柄，或在检查器输入基础宽高；面板的缩放比例会作用于基础尺寸，文字也随之缩放。
- **默认位置与缩放**：检查器「默认位置与缩放」可输入默认 X/Y%、基础宽高与缩放比例；「恢复默认位置与缩放」只重置几何，不覆盖背景 / 颜色 / 字体等设置。
- **背景**：可为对话框 / 名牌 / NVL 窗口选一张图片素材，导出为 `Frame("素材路径", 图片九宫格边距, 图片九宫格边距)`；不选图片时按背景色、背景不透明度、描边色 / 宽度、圆角生成 96×96 SVG 并 9-slice。内边距只对窗口生效，名牌文字居中。
- **快捷按钮**：顶部 / 图层栏可添加；右栏可改文案、动作、X/Y、宽高、四色、描边、圆角、字号，并复制 / 删除。复制会选中文案加「副本」的新按钮。
- **NVL**：选中 NVL 窗口可改行距（0–80px）；`items` 菜单项由 Ren'Py 的 `nvl` screen 参数传入。
- **预览**：背景使用所选示例舞台的 `backgroundAssetId`；没有图片时显示编辑器渐变。预览用首个非旁白 ADV / NVL 角色作为说话人与字体 / 颜色参考；这只是编辑器示意，真实文字字体与颜色仍由「字体与排版」「角色管理」与目标工程 GUI 决定。图片背景在预览里按整图拉伸近似，Ren'Py 中按 9-slice 绘制。

### 10.3 启用与生成结果

未启用时：预览可正常编辑，但 `stage_frontend.rpy` **不会**生成任何对话 / NVL screen，也不会新增对话资源；目标工程原有界面不受影响。

启用后，在 `stage_frontend.rpy` 末尾追加（文件总数仍为 7 个）：

- 每套 UI 的 `screen stagelab_say_<slug>(who, what)` 与 `screen stagelab_nvl_<slug>(dialogue, items=None)`，内含对话框 / 名牌 / NVL 窗口与快捷按钮；
- `transform stagelab_dialogue_<adv|nvl>_<window|namebox>_<slug>`：`xpos` / `ypos` 按 1920×1080 像素、`xanchor 0.5` / `yanchor 0.5`、`zoom` 为面板缩放比例；
- 原生入口 `screen say(who, what)` 与 `screen nvl(dialogue, items=None)`：只有一套 UI 时直接 `use` 该套件内容 screen；多套 UI 时按活动 `stagelab_active_ui_set` 依次判断，默认套件作为 `else` 兜底；
- 空 `screen quick_menu(): pass`：抑制目标工程默认快捷菜单，避免与嵌入 `say` / `nvl` 的自定义快捷按钮重复。

例如单套 UI、默认套件启用后的核心结构（省略按钮与样式，实际输出带 Ren'Py 原生功能注释）：

```renpy
transform stagelab_dialogue_adv_window_default:
    xpos 960
    ypos 885.6
    xanchor 0.5
    yanchor 0.5
    zoom 1

screen stagelab_say_default(who, what):
    style_prefix "say"
    window:
        id "window"
        at stagelab_dialogue_adv_window_default
        xysize (1400, 240)
        background Frame("ui/generated/stagelab_dialogue_adv_default_window.svg", 22, 22)
        padding (48, 48, 48, 48)
        text what id "what":
            yalign 0.5
    if who is not None:
        window:
            id "namebox"
            style "namebox"
            at stagelab_dialogue_adv_namebox_default
            ...
    ...
    # 快捷按钮（button xpos / ypos / xanchor / yanchor / xysize / background / action）

screen say(who, what):
    use stagelab_say_default(who, what)

screen quick_menu():
    pass
```

生成时会保留 `window` / `what` / `who` / `namebox` id、`style_prefix "say"` / `"nvl"` 与 `SideImage()`；NVL 内容按 `for d in dialogue`、`d.window_id` / `d.who_id` / `d.what_id` 与 `items` 循环生成。名牌 `<slug>` 仅在该套件启用名牌时生成。

资源路径：

| 资源 | 路径 |
|---|---|
| 窗口 / 名牌纯色 9-slice | `ui/generated/stagelab_dialogue_<mode>_<slug>_<window 或 namebox>.svg` |
| 快捷按钮 idle / hover | `ui/generated/stagelab_dialogue_<mode>_<slug>_btn_<buttonId>_{idle,hover}.svg` |

使用图片素材作为面板背景时，不生成该面板的 SVG，`Frame()` 直接引用素材路径；快捷按钮仍生成 SVG。

### 10.4 快捷按钮动作

| 动作 | 生成表达式 | 依赖 |
|---|---|---|
| 回退上一步 | `Rollback()` | Ren'Py 内置 |
| 对话历史 | `ShowMenu("history")` | 目标工程的 history screen（默认 GUI 具备） |
| 跳过 | `Skip()` | Ren'Py 内置 |
| 自动播放 | `Preference("auto-forward", "toggle")` | Ren'Py 内置偏好 |
| 存档 / 读档 | `ShowMenu("save")` / `ShowMenu("load")` | 目标工程 save / load screen |
| 快速存档 / 快速读档 | `QuickSave()` / `QuickLoad()` | Ren'Py 内置 |
| 设置 | `ShowMenu("preferences")` | 目标工程 preferences screen |
| 隐藏界面 | `HideInterface()` | Ren'Py 内置 |

本页不创建存档 / 读档 / 设置 screen；它们仍来自目标工程（或你合并的自定义 GUI）。

### 10.5 校验与边界

体检会检查对话 / NVL 数据：

- 面板背景素材缺失 / 非图片（`dialogue-panel-background` / `dialogue-panel-background-kind` warning）；
- 面板尺寸超出 80–1920 × 48–1080（`dialogue-panel-size` error）、缩放 / 位置 / 偏移 / 样式超出建议范围（warning）；
- 快捷按钮 id 缺失或重复（`dialogue-button-id` error）、动作不受支持（`dialogue-button-action` error）、尺寸越界（`dialogue-button-size` error），文案 / 位置 / 颜色 / 描边 / 圆角 / 字号问题（warning）；
- NVL 行距超出 0–80（`dialogue-nvl-spacing` warning）。

**尚未实机验证**：真实 Ren'Py 8.x 中覆盖 `say` / `nvl` 后的 screen 重绘、`use` 与 `id "window"` / `id "what"` / `id "who"` / `id "namebox"` 的查找、目标工程 `style_prefix` / `gui.rpy` / `screens.rpy` 加载顺序、`quick_menu` 空 screen 覆盖、9-slice 背景、`renpy.variant("small")` 与 `SideImage()`、NVL `items` 菜单项都需要在真实工程里按 [menus-and-splash-guide.md](menus-and-splash-guide.md) / [export-and-renpy-guide.md](export-and-renpy-guide.md) 的验收清单确认。E2E 第 27 步只检查编辑器交互与生成文本。

## 11. 验证记录

- 单元测试：`tests/ui.test.ts`（比例标签、颜色规范化、尺寸夹紧、SVG 生成、预览样式与命名同步），`tests/compiler.test.ts` 新增成就 / 按钮 screen 与 SVG 资源断言，以及对话 / NVL 界面的默认不生成 / 启用后生成 / 快捷按钮 / 资源 / 图片背景 / 单套直连；`tests/validator.test.ts` 新增功能 / 按钮与对话界面体检断言；`tests/frontend.test.ts` 新增旧工程补齐 `dialogue` / `nvl` 与 `dialogueUi` 的断言；`tests/exporter.test.ts` 新增 `stage_ui.rpy` 与生成 SVG 的 ZIP 断言；
- E2E 第 22 步：打开「界面」页 → 验证参考标准 → 选中示例按钮拖动 / 缩放 / 数值输入 / 预设 / 对齐 → 新建「设置」功能并改名 → 切到「天台」舞台导入按钮并设置尺寸与位置 → 成就列表增删 → 回到序章并在舞台预览点击成就按钮（校验 1/5 解锁）→ 脚本页检查 `stage_ui.rpy` 生成内容；截图见 `screenshots/16-ui-editor.png`、`17-stage-achievements.png`、`18-ui-generated-script.png`；
- 开场 / 菜单 / 多套 UI 的生成由 `tests/frontend.test.ts`（10 项，含时间轴 UI 切换优先于备用条件、`key "game_menu"` 关闭键、从暂停菜单打开设置的 `[Hide, Show]`、旧工程补齐与素材摆放字段清洗断言）覆盖，导出断言扩展到 `tests/exporter.test.ts` 第 7 项；Steam 成就的界面 / 数据共享、API 名称、图标、稀有与生成代码由 `tests/steamAchievements.test.ts`（14 项）覆盖；字体与排版由 `tests/fonts.test.ts`（8 项）覆盖；当前单元测试共 14 个文件 / 119 项（含 `tests/renpyLink.test.ts` 5 项）。E2E 第 23 步覆盖「开场菜单」页、第 24 步覆盖「成就」页、第 25 步覆盖右键快捷菜单、第 26 步覆盖时间轴 UI 切换、第 27 步覆盖对话界面、第 28 步覆盖字体排版、第 29 步覆盖画面图层与素材摆放（详见 [testing-and-acceptance.md](testing-and-acceptance.md)）；
- 1366×768 下检查顶部导航不溢出（加入「界面」后，自动保存在 1440px 以下收起）与页面各栏布局；白天模式下检查 UI 编辑器可读性；
- **未做**：Ren'Py SDK Lint 与实机点击按钮 / 实际 `Frame("*.svg")` 渲染（本环境没有 Ren'Py SDK）。请把 [samples/rain-letter-renpy.zip](../samples/rain-letter-renpy.zip) 导入 Ren'Py 8.x 后执行 Lint 并逐一点击「成就浏览」按钮。

相关文档：[user-guide.md](user-guide.md)、[menus-and-splash-guide.md](menus-and-splash-guide.md)、[steam-achievements-guide.md](steam-achievements-guide.md)、[renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md)、[export-and-renpy-guide.md](export-and-renpy-guide.md)、[data-and-script-reference.md](data-and-script-reference.md)、[architecture.md](architecture.md)、[api-reference.md](api-reference.md)、[testing-and-acceptance.md](testing-and-acceptance.md)、[faq-troubleshooting.md](faq-troubleshooting.md)。
