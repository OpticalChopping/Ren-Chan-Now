# 开场 Logo、菜单与多套 UI 指南

> 本文覆盖顶部「开场菜单」页：开始游戏前的工作室 Logo 开场（`label splashscreen`）、开始 / 设置 / 游戏进行中 / 暂停四类自定义菜单、多套 UI 套件，以及它们与「界面」页舞台按钮、导出文件 `stage_frontend.rpy` 的配合。游戏内对话框、名牌、NVL 文字页与快捷按钮在独立的「对话界面」页编辑，见 [ui-editor-guide.md](ui-editor-guide.md#10-对话与-nvl-界面页)。
>
> 对应代码状态：2026-12-17。通用导出与 Ren'Py 接入见 [export-and-renpy-guide.md](export-and-renpy-guide.md)，字段与默认值见 [data-and-script-reference.md](data-and-script-reference.md)，舞台按钮与功能库见 [ui-editor-guide.md](ui-editor-guide.md)。
>
> ⚠️ **本环境没有安装 Ren'Py SDK**：本文与生成器中的 screen / action 均按 Ren'Py 8.x 官方文档编写，并经过生成器单元测试与浏览器 E2E 检查；**尚未执行 Ren'Py Lint 或实机运行**。请按文末「Ren'Py 验收清单」在 Ren'Py 8.x 中做最终确认。

## 1. 这个功能解决什么问题

在本次功能加入之前，StageLab 的舞台按钮只存在于游戏内舞台（label）中：它不能写进 Ren'Py 的主菜单，也无法替换开始 / 设置 / 暂停界面。本次新增的 **「开场菜单」页**（顶部导航第 4 个标签，`frontend` tab）把「游戏前台」也变成可编辑的数据：

- **开场工作室 Logo**：一个按顺序播放的 Logo 序列（图片、标题、副标题、时长、淡入淡出、是否允许跳过），导出为 `label splashscreen` + 一组 `screen stagelab_splash_logo_N()`。没有 Logo 时完全不生成 splashscreen，目标工程原有的开场不受影响。
- **四类菜单**：开始菜单、设置菜单、游戏进行中菜单、暂停菜单。每类菜单都可以单独设计标题 / 副标题、背景图与背景色、压暗遮罩、标题 / 副标题位置与样式，以及自由摆放的按钮（拖拽、缩放、预设、数值、样式、可见条件、动作）。开始菜单会覆盖 Ren'Py 的 `screen main_menu()`；其余三类是 StageLab 生成的 modal 浮层。
- **多套 UI 套件**：每个工程至少有一套默认 UI（列表第一套，新游戏默认从它开始）。可以新建 / 复制更多套件；在舞台时间轴放置「UI切换」坐标点来选择之后的 UI，切换状态会持续到下一个坐标点 / 新游戏。旧的条件字段保留为备用（仅在活动 UI 尚未设置时生效）。
- **菜单入口功能**：在「界面」页的功能库里新增了 **设置菜单入口 / 游戏内菜单入口 / 暂停菜单入口** 三种功能，分别生成 `Show("stagelab_menu_settings")`、`Show("stagelab_menu_ingame")`、`Show("stagelab_menu_pause")`；把它们导入为任意舞台按钮，就能在游戏中通过舞台按钮打开对应浮层。

它和已有的「界面」页分工如下：

| 页面 | 管理内容 | 生成去向 |
|---|---|---|
| 界面 | 功能库（成就、存档、读档、设置、三种菜单入口、自定义）、舞台按钮（按舞台与 UI 套件分组）、参考标准 | `stage_ui.rpy` 与舞台按钮 SVG |
| 开场菜单 | 开场 Logo、每个 UI 套件的四类菜单与菜单按钮、UI 套件列表与备用条件 | `stage_frontend.rpy` 与菜单按钮 SVG |
| 舞台 | 时间轴、舞台背景、事件、路线图 | `script.rpy` 等 |

两页共享同一个「当前 UI 套件」选择（切换后另一个页面也跟着切换）。开场 Logo 属于整个工程，**不随 UI 套件变化**；四类菜单与舞台按钮则**按套件分别保存**。

演示工程《雨停之后》首次打开时自带：

- 1 个演示开场 Logo（标题 `StageLab`、副标题 `PRESENTS`、2.4 秒、淡入淡出 0.5 秒、允许点击跳过）；
- 1 套默认 UI（名称「默认 UI」，slug `default`，背景使用「黄昏教室」）；
- 四类菜单的默认按钮数分别为 **4 / 8 / 6 / 6**（开始 / 设置 / 游戏进行中 / 暂停）；
- 1 个舞台按钮（位于默认套件）。

空白工程没有开场 Logo，但同样自带默认 UI 套件与四类菜单（4 / 8 / 6 / 6 个默认按钮，未绑定菜单背景；因此空白工程体检只会提示缺少舞台背景）。旧版保存的工程 JSON 与 IndexedDB 工程在载入时由 `sanitizeImportedProject` 自动补齐 `opening` 与 `uiSets`，原有舞台按钮会归入默认套件。

![开场 Logo 编辑器](../screenshots/25-frontend-logo.png)

## 2. 开场工作室 Logo

### 2.1 工作流

1. 进入顶部 **开场菜单** 页，左栏「页面导航」默认选中 **开场工作室 Logo**；左栏下方是「开场序列」列表。
2. 点击工具栏 / 空状态里的 **添加 Logo**（左栏右上角的加号、预览工具栏或右栏空状态都可以）；新 Logo 会按默认值创建并自动选中。
3. 在右栏编辑图片素材、标题、副标题、颜色、展示时长、淡入淡出、是否允许点击跳过与提示文字。
4. 用列表项右侧的 **上移 / 下移** 调整播放顺序（列表顺序就是播放顺序；屏幕名按顺序重新编号）。
5. 删除某个 Logo 会先弹出确认；删除后其余 Logo 重新编号。删除到 0 个即关闭开场。
6. 中栏「开场预览」是 1920×1080 设计空间的静态示意，按左侧选中的 Logo 绘制；底部会显示总时长、是否含 hard pause 以及当前对应的 screen 名。

### 2.2 字段说明

| 字段 | 说明 |
|---|---|
| 内部名称 | 只用于编辑器列表与确认框，不会显示在游戏画面里 |
| Logo 图片素材 | 可留空（只显示标题 / 副标题 / 纯色背景）。下拉只列出背景 / 立绘 / UI 图片素材；若引用的素材不存在或不是图片，导出时只显示文字，体检给出 `logo-image` / `logo-image-kind` 警告 |
| 标题 / 副标题 | 可留空；标题 56px 粗体、副标题 22px，均使用 Logo 的「文字色」 |
| 背景色 | 全屏纯色背景（默认 `#0b0a10`） |
| 文字色 | 标题与副标题的颜色（默认 `#f5efe2`） |
| 展示时长 | 0.4–30 秒，保留 1 位小数；导出为 `$ renpy.pause(时长)` |
| 淡入 / 淡出 | 0–5 秒，保留 2 位小数；`0` 表示不生成 `with Dissolve(...)` |
| 允许点击跳过 | 默认开启。开启时用普通 `renpy.pause(时长)`（玩家可点击提前结束），并在底部显示跳过提示文字；关闭时生成 `renpy.pause(时长, hard=True)`，计时结束前点击不会跳过，提示文字也不显示 |
| 跳过提示文字 | 仅在允许点击跳过时显示；位置固定在画面底部 93% 高度、18px、`#ffffff99`。关闭跳过后导出脚本不会包含这行文字 |
| 备注 | 只保存在工程数据中，不进入生成脚本 |

时长与淡入淡出在编辑器中会夹到以上范围；体检对超出范围的值给出警告，导出逻辑也会再次夹紧。Logo 标题、副标题、提示文字中的 `[` / `{` 会按 Ren'Py 文本规则转义为字面量，避免被当作插值。

### 2.3 生成的脚本

开启注释时，每个 Logo 生成一个 `screen stagelab_splash_logo_N()`，最后生成 `label splashscreen:`（节选）：

```renpy
screen stagelab_splash_logo_1():
    add Solid("#0b0a10")
    add "ui/studio_logo.png" xalign 0.5 yalign 0.38
    text "StageLab" xalign 0.5 yalign 0.72 size 56 color "#f5efe2" bold True
    text "PRESENTS" xalign 0.5 yalign 0.81 size 22 color "#f5efe2"
    text "点击继续" xalign 0.5 yalign 0.93 size 18 color "#ffffff99"

label splashscreen:
    show screen stagelab_splash_logo_1 with Dissolve(0.5)
    $ renpy.pause(2.4)
    hide screen stagelab_splash_logo_1 with Dissolve(0.5)
    return
```

规则与边界：

- 按列表顺序为每个 Logo 生成 `show screen ... [with Dissolve(fade)]` → `$ renpy.pause(duration[, hard=True])` → `hide screen ... [with Dissolve(fade)]`；全部播放完毕后 `return`，Ren'Py 随后进入主菜单。
- 关闭「允许点击跳过」时只改变 pause 形式，不会改变淡入淡出或时长。关闭跳过时底部提示文字也不会生成。
- **没有 Logo 时**：不生成 `label splashscreen` 与任何 `stagelab_splash_logo_*` screen（只留下说明注释，前提是开启注释）。此时目标工程原有的 `label splashscreen` 保持不变，StageLab 不会改动它。
- **同一个 Ren'Py 工程只能有一个 `label splashscreen`**：如果目标工程已经定义过自己的 `label splashscreen`，同时导出带 Logo 的 StageLab 工程，Lint / 运行时会遇到同名 label。请删除或改名目标工程中的旧 `label splashscreen`（或保留 StageLab 的开场为空，继续用目标工程自己的开场）。
- `label splashscreen` 由 Ren'Py 在游戏启动、进入主菜单前自动调用一次；之后回到正常的主菜单流程。它不是时间轴事件，也不在浏览器预览中播放。
- Logo 标题 / 副标题使用目标项目的文字字体；如果默认字体缺少中文字形，请按 Ren'Py 项目惯例配置中文字体。Logo 图片若自带文字，与下方标题可能重复，建议图片只放图形标识。

### 2.4 图片与尺寸建议

- Logo 图片通过 `add "<素材 fileName>" xalign 0.5 yalign 0.38` 显示，**没有 `zoom`**：以图片的原始像素尺寸显示，水平居中，垂直方向以画面 38% 高度为锚点。在 1920×1080 下，建议使用**透明 PNG 或 SVG，宽度不超过约 1200px**，避免使用 4K / 超大尺寸位图占据画面。
- 标题位于画面 72% 高度、副标题位于 81%、提示文字位于 93%；如果把标题也画进 Logo 图片，容易与固定文案重叠。
- 菜单背景图通过 `add "<素材 fileName>" xalign 0.5 yalign 0.5` 居中铺放，同样按原始尺寸显示、不缩放；**建议背景图直接按 1920×1080 准备**，否则可能露出背景色。Logo 与菜单都不对素材做自动裁边或缩放。
- 目标 Ren'Py 项目建议保持 1920×1080。如果目标分辨率不同，`xalign` / `yalign` 仍按相对位置显示，但按 1920 准备的图片与字号可能过大或过小，需要自行调整素材或在目标项目中改写生成的 screen。
- Ren'Py 8.x 支持 SVG 子集；若目标平台或导出方式对 SVG 兼容性有顾虑，Logo 与菜单背景请优先使用 PNG / WEBP。演示素材（章节卡 / 地点标签）的文字由图片渲染，而 Logo / 菜单的标题文字仍依赖目标项目的字体。

### 2.5 预览与实际

编辑器里的「开场预览」是按当前 Logo 生成的静态 DOM 画面，用来检查构图、颜色与图片大小；它**不会播放**淡入淡出、`renpy.pause` 或允许跳过逻辑，也不会出现在「舞台」页预览中。Logo 的实际字号、字体、点击跳过与 hard pause 行为以 Ren'Py 运行时为准。

## 3. 四类菜单编辑器

### 3.1 页面结构与默认内容

在左栏「页面导航」选择 **开始菜单 / 设置菜单 / 游戏进行中菜单 / 暂停菜单** 中的任意一项；左栏下方会变成「UI 套件」列表，中栏上方有 **UI 套件** 下拉框（与「界面」页共享选择）。切换 UI 套件会同时切换四类菜单和菜单按钮的数据。

四类菜单都有各自的标题、副标题、背景图 / 背景色、遮罩、标题 / 副标题排版与按钮。新建 / 复制 UI 套件时四类菜单都会带默认内容：

| 菜单 | 默认标题 / 副标题 | 默认按钮（动作） |
|---|---|---|
| 开始菜单 `main` | 工程名 / 工程副标题（缺省 `MAIN MENU`） | 开始游戏（`start`）、读取存档（`load`）、设置（`open_settings`）、退出游戏（`quit`）——共 4 个 |
| 设置菜单 `settings` | 设置 / `SETTINGS` | 窗口模式、全屏模式、跳过：仅已读、跳过：全部、转场：开启、转场：关闭（6 个 `pref_*` 切换）、更多设置（原生）（`preferences`）、返回（`close_menu`）——共 8 个 |
| 游戏进行中菜单 `ingame` | 游戏菜单 / `IN-GAME MENU` | 继续游戏（`close_menu`）、保存进度（`save`）、读取进度（`load`）、设置（`open_settings`）、返回开始菜单（`main_menu`）、退出游戏（`quit`）——共 6 个 |
| 暂停菜单 `pause` | 暂停 / `PAUSED` | 继续游戏（`close_menu`）、保存进度（`save`）、读取进度（`load`）、设置（`open_settings`）、返回开始菜单（`main_menu`）、退出游戏（`quit`）——共 6 个 |

演示工程的默认 UI 套件已经带好以上内容；默认 UI 的开始菜单标题是「雨停之后」、副标题是 `A LETTER AFTER THE RAIN`，背景引用「黄昏教室」。所有文案、按钮与样式都可以修改或清空。

![开始菜单编辑器](../screenshots/26-frontend-main-menu.png)

### 3.2 画面字段

| 分组 | 字段 | 说明 |
|---|---|---|
| 文案 | 标题 / 副标题 | 可以留空；为空时不会在 screen 中生成对应 `text`。开始菜单没有标题时体检给 info（`menu-title-empty`） |
| 背景与遮罩 | 背景素材 | 可留空；只从图片素材（背景 / 立绘 / UI）中选择。引用缺失或非图片素材时体检给警告，导出回退为只显示背景色 |
| 背景与遮罩 | 背景色 | 全屏纯色底（先于背景图绘制） |
| 背景与遮罩 | 遮罩颜色 + 遮罩不透明度 | 叠在背景图 / 背景色之上的压暗层；不透明度 0–1，只有大于 0.005 才会生成 `add Solid("#rrggbbAA")`。默认不透明度：开始 0.38、设置 0.45、游戏进行中 0.38、暂停 0.6 |
| 标题样式 | X / Y 位置、字号、颜色 | 位置是标题中心点相对 1920×1080 的归一化坐标（0–1）；字号会夹在 18–120。默认内容中：开始 68、设置 48、游戏进行中 46、暂停 56；无效值回退为 68（开始）/ 48（其余） |
| 副标题样式 | X / Y 位置、字号、颜色 | 同上；字号夹在 12–80。默认内容中：开始 22、设置 18、游戏进行中 18、暂停 20；无效值回退为 22（开始）/ 18（其余） |

标题与副标题在生成的 screen 中使用 `xpos / ypos`（像素坐标）+ `xanchor 0.5 / yanchor 0.5`，因此与编辑器预览中的中心点一致。背景图按原始尺寸居中显示、不缩放；背景不铺满时应检查图片分辨率是否为 1920×1080。文案中的 `[` / `{` 会转义为字面量。

### 3.3 按钮编辑

每个菜单可以有任意数量的按钮；按钮样式与舞台 UI 按钮共用同一套 9-slice 模型：

- **添加 / 复制 / 删除**：中栏工具栏「添加按钮」、左栏按钮列表或检查器底部的「复制按钮 / 删除按钮」。新按钮默认动作：开始菜单为「开始游戏」（宽 420×高 80），其余菜单为「关闭 / 继续」（420×68）；按钮数为 0 时首次添加的默认标签分别是开始菜单「开始游戏」、设置菜单「返回」、游戏进行中 / 暂停菜单「继续游戏」，之后添加时标签为「新按钮 N」，纵向位置逐级错开。
- **选中与编辑**：在预览或右栏按钮列表中点击按钮；选中后右栏显示按钮检查器，未选按钮时右栏显示菜单画面设置。
- **拖拽与缩放**：在预览中按住按钮拖动（整次拖动合并为一步撤销），拖动选中按钮右下角的把手缩放；按住 `Shift` 会吸附到 8px 网格。位置与尺寸会被夹回 1920×1080 画面内。
- **数值与预设**：右栏可输入宽度 / 高度（宽 48–1600、高 32–600 设计像素）、X 中心 / Y 中心（0–1920 / 0–1080）；「尺寸与比例」里可一键套用主操作 / 标准 / 紧凑 / 图标 / 长条 / 卡片预设。下方实时显示占画布百分比与距左 / 距上像素。
- **外观**：背景色、悬停背景色、文字色、描边色（建议 6 位十六进制 `#rrggbb`；3 位简写导出时会被展开，但体检会给警告）、描边 0–6、圆角 0–32、字号 12–72。不是合法十六进制颜色的值体检警告，导出回退默认色；范围外的数值在导出时夹紧。
- **文案与动作**：按钮文案可以是任意文字；动作下拉框只列出适合当前菜单类型的动作（见 3.4）。选择 `feature` 时出现「绑定功能」下拉框；选择自定义动作时出现「目标名称」输入框。
- **可见条件**：可选。留空表示始终显示；填写工程变量表达式后，导出会在 screen 中用 `if 条件:` 包裹按钮。条件解析失败时输入框下方会即时提示，体检报 `menu-button-condition` 错误。**编辑器预览始终绘制按钮**，不会按条件隐藏，方便排版。
- **备注 / 内部名称**：备注不进入脚本；内部名称只用于编辑器识别与报错信息。

新建套件时，菜单按钮会从默认（或复制的）套件复制并重新生成内部 id；舞台按钮**不会**随之复制，需要到「界面」页按套件另行导入。

### 3.4 动作对照表

编辑器按菜单类型过滤动作（`MENU_ACTIONS_BY_KIND`），生成器按以下映射输出 Ren'Py 8.x 动作。动作名称按官方 Screen Actions / Preferences 文档书写；部分动作依赖目标项目默认 GUI（见第 7 节）。

| 编辑器动作 | 生成动作 | 说明 |
|---|---|---|
| 开始游戏 `start` | `Start()` | 开始新游戏（沿用 Ren'Py 的 start 语义）；只在开始菜单提供 |
| 读取存档 `load` | `ShowMenu("load")` | 依赖目标项目默认 `load` screen；开始 / 游戏进行中 / 暂停菜单提供（设置菜单不提供） |
| 保存进度 `save` | `ShowMenu("save")` | 依赖目标项目默认 `save` screen；只有游戏进行中 / 暂停菜单提供（开始与设置菜单不提供） |
| 打开 Ren'Py 原生设置 `preferences` | `ShowMenu("preferences")` | 音量、文字速度等 Ren'Py 自带设置界面；四类菜单都提供 |
| 打开自定义设置菜单 `open_settings` | 开始菜单中为 `Show("stagelab_menu_settings")`；游戏进行中 / 暂停菜单中为 `[Hide("当前入口"), Show("stagelab_menu_settings")]` | 开始 / 游戏进行中 / 暂停菜单提供；**设置菜单自身不提供**（避免自己叠自己）。从浮层打开设置会先隐藏当前菜单，关闭设置后回到游戏 |
| 关闭菜单 / 继续游戏 `close_menu` | `Hide("stagelab_menu_<kind>")` | 仅对设置 / 游戏进行中 / 暂停浮层有效；**开始菜单不提供** |
| 返回开始菜单 `main_menu` | `MainMenu(confirm=True)` | 带确认返回 Ren'Py 主菜单；游戏进行中 / 暂停菜单提供 |
| 退出游戏 `quit` | `Quit(confirm=True)` | 带确认退出；开始 / 游戏进行中 / 暂停菜单提供 |
| 显示：窗口模式 `pref_display_window` | `Preference("display", "window")` | 设置菜单提供 |
| 显示：全屏模式 `pref_display_fullscreen` | `Preference("display", "fullscreen")` | 设置菜单提供 |
| 跳过：仅已读文本 `pref_skip_seen` | `Preference("skip", "seen")` | 设置菜单提供 |
| 跳过：全部文本 `pref_skip_all` | `Preference("skip", "all")` | 设置菜单提供 |
| 转场：开启 `pref_transitions_all` | `Preference("transitions", "all")` | 设置菜单提供 |
| 转场：关闭 `pref_transitions_none` | `Preference("transitions", "none")` | 设置菜单提供 |
| 触发已有功能 `feature` | 绑定功能的动作 | 成就 → `Show("stagelab_feature_<id>")`；存档 / 读档 / 设置 → `ShowMenu(...)`；设置菜单入口 → `Show("stagelab_menu_settings")`；游戏内菜单入口 → `Show("stagelab_menu_ingame")`；暂停菜单入口 → `Show("stagelab_menu_pause")`；自定义功能 → `Show` / `ShowMenu` / `Jump`。四类菜单都提供 |
| 自定义：Show(screen) `custom_screen` | `Show("目标")` | 目标必须是合法标识符，且由你在脚本或目标项目中提供 |
| 自定义：ShowMenu(menu) `custom_menu` | `ShowMenu("目标")` | 目标 menu 必须存在 |
| 自定义：Jump(label) `custom_jump` | `Jump("目标")` | 目标 label 必须存在；请自行设计返回路径。四类菜单都提供 |

编辑器中四类菜单可用的动作集合：

- **开始菜单**：`start`、`load`、`preferences`、`open_settings`、`quit`，加上 `feature` 与三个自定义动作；
- **设置菜单**：`close_menu`、6 个 `pref_*`、`preferences`，加上 `feature` 与三个自定义动作；
- **游戏进行中菜单 / 暂停菜单**：`close_menu`、`save`、`load`、`preferences`、`open_settings`、`main_menu`、`quit`，加上 `feature` 与三个自定义动作。

校验与过滤规则：

- 动作不在全部动作集合内 → 体检 error（`menu-button-action`），导出跳过。
- 动作能识别但不属于当前菜单的常见动作 → 体检 warning（`menu-button-action-kind`）；除下面两种组合外，编译器仍按该动作生成：
  - **开始菜单的 `close_menu`**：不适用于开始菜单（`main_menu` 是原生 screen，不应被 `Hide` 隐藏），导出跳过该按钮；体检 warning `menu-button-action-main`。
  - **设置菜单的 `open_settings`**：设置菜单不能再打开设置菜单，导出跳过该按钮；体检 warning `menu-button-action-settings`。
- `feature` 未绑定有效功能 → error `menu-button-feature`；自定义动作缺少目标或目标不是合法标识符 → error `menu-button-target`；目标不合法时导出跳过该按钮。
- 切换动作时，如果新动作需要功能 / 目标且字段为空，编辑器会自动填入第一个可用功能或占位目标 `my_screen` / `my_menu` / `my_label`，请记得改成你的真实名称。
- `preferences` 与 `pref_*` 是两类不同东西：`preferences` 打开 Ren'Py 自带的**完整设置界面**；`pref_*` 是直接切换某个偏好的单个按钮。生成的 `pref_*` 按钮不会显示当前偏好的选中态（没有生成 `selected` 或高亮），如需选中态请在目标项目中自行扩展。

![多套 UI 套件编辑器](../screenshots/27-frontend-ui-sets.png)

### 3.5 浮层行为与动作组合

生成器对「开始菜单」与「浮层菜单」采用不同策略：

- **开始菜单**：生成 `screen main_menu():` 并带 `tag menu`，直接覆盖 Ren'Py 的同名主菜单 screen。开始菜单里的动作都直接输出，不包裹隐藏动作（其中 `close_menu` 会被编译器跳过）。
- **设置菜单**：生成 `screen stagelab_menu_settings():`，带 `modal True`、`zorder 230` 与 `key "game_menu" action Hide("stagelab_menu_settings")`。
- **游戏进行中菜单 / 暂停菜单**：分别生成 `screen stagelab_menu_ingame():` 与 `screen stagelab_menu_pause():`，带 `modal True`、`zorder 220` 与 `key "game_menu" action Hide("stagelab_menu_ingame")` / `key "game_menu" action Hide("stagelab_menu_pause")`。
- 多套 UI 的入口 screen 优先按活动 UI（`stagelab_active_ui_set`）`use` 对应的内容 screen（`stagelab_menu_<kind>_<setSlug>`）；活动 UI 尚未设置（开始游戏前）时才按备用条件 `use`，没有非默认套件条件时直接 `use` 默认套件。单套 UI 保留旧的直接 `use` 逻辑。`modal` / `zorder` / `key "game_menu"` 都在入口 screen 上，内容 screen 本身不带这些属性。
- **Esc / 鼠标右键关闭浮层**：三个浮层入口 screen 都包含 `key "game_menu" action Hide("<入口 screen>")`。浮层显示时，Esc / 鼠标右键（Ren'Py 的 `game_menu` 键位）会触发 `Hide` 关闭当前浮层，而不是打开 Ren'Py 原生游戏菜单。开始菜单不绑定该键，主菜单上的 Esc / 右键仍按目标项目与 Ren'Py 默认行为处理。**没有生成打开浮层的按键**：这些 `key` 只负责关闭；打开仍靠舞台按钮 / 菜单按钮。该行为取决于 Ren'Py 的 `game_menu` 键位与 screen `key` 语义，尚未实机验证，请按验收清单确认。
- **保持设置浮层打开**：6 个 `pref_*` 不包裹 `Hide`，点击后设置浮层保持可见。`close_menu` 本身就是 `Hide("入口 screen")`。设置内的「更多设置（原生）」（`preferences`）、`feature`、自定义动作、`quit`、`main_menu` 等离开设置的动作会先 `Hide("stagelab_menu_settings")` 再执行。
- **离开浮层**：除开始菜单、`close_menu` 与 6 个 `pref_*` 外，浮层动作都会生成为 `[Hide("入口 screen"), 动作]` —— 先隐藏当前浮层，再执行动作；这包括 `start`、`load`、`save`、`preferences`、`main_menu`、`quit`、`feature`、三个自定义动作，以及 **`open_settings`**。例如：

  ```renpy
  # 游戏进行中菜单的「保存进度」
  action [Hide("stagelab_menu_ingame"), ShowMenu("save")]

  # 游戏进行中菜单的「设置」：先隐藏当前菜单，再打开设置
  action [Hide("stagelab_menu_ingame"), Show("stagelab_menu_settings")]

  # 暂停菜单的「设置」
  action [Hide("stagelab_menu_pause"), Show("stagelab_menu_settings")]

  # 设置菜单的「返回」
  action Hide("stagelab_menu_settings")

  # 设置菜单的「窗口模式」：保持设置打开
  action Preference("display", "window")

  # 开始菜单的「设置」：main_menu 不是 StageLab 浮层，直接 Show，不包裹 Hide
  action Show("stagelab_menu_settings")
  ```

- **开始菜单 → 设置**：`open_settings` 直接生成 `Show("stagelab_menu_settings")`；`main_menu` 是 `tag menu` 的原生 screen、不是 StageLab 浮层，所以不隐藏它。设置叠在主菜单上；关闭设置（`Hide("stagelab_menu_settings")`）后回到开始菜单。
- **游戏进行中 / 暂停菜单 → 设置**：先生成 `[Hide("stagelab_menu_ingame"), Show("stagelab_menu_settings")]`（暂停对应 `Hide("stagelab_menu_pause")`），当前菜单先隐藏，屏幕上只剩设置这一个 StageLab 浮层；在设置里点「返回 / 关闭」只隐藏设置，随后**直接回到游戏**，不会返回原来的进行中 / 暂停菜单。这样也不会在 Ren'Py 原生 `save` / `load` / `preferences` 界面下叠着两个 StageLab modal 浮层。
- 因为每个浮层的「打开设置」都会先隐藏自身，正常流程下不会同时显示两个 StageLab 浮层；设置 `zorder 230`、进行中 / 暂停 `zorder 220` 仅用于区分各自与原生界面的层级。若你手动接管 `stage_frontend.rpy` 把「打开设置」改成 `Show("stagelab_menu_settings")` 而不 Hide，就会回到旧的两层叠放行为，需要自行处理关闭路径。
- 开关 `modal True` 会阻挡下层界面的点击；浮层显示期间，Ren'Py 停在当前交互上等待输入。StageLab **没有**生成暂停 BGM / 音效、冻结计时器或暂停游戏逻辑的代码——音乐是否继续、ATL / 计时器如何运行由 Ren'Py 交互语义决定。若需要真正的音频暂停或逻辑冻结，请在目标项目中自行扩展。
- 开始菜单之外的浮层都是 modal screen；它们不会出现在时间轴，也不会在「舞台」页预览中真实渲染。

### 3.6 预览与实际

「开场菜单」页中栏是 1920×1080 设计空间的静态 DOM 预览：标题 / 副标题按归一化中心坐标与夹紧后的字号绘制，按钮按真实样式绘制；背景图按原始尺寸显示。它与 Ren'Py 实际效果的差异包括：

- 使用编辑器字体，按钮文字 / 标题字形取决于编辑器字体；Ren'Py 使用目标项目 GUI 字体；
- **始终绘制全部按钮**（含可见条件为 false 的按钮、含被编译器跳过的动作按钮），方便排版；可见条件与动作有效性只在导出 / Ren'Py 中生效；
- 不会打开原生 `load` / `save` / `preferences` 界面，也不会执行 `Start()` / `Quit()` / `MainMenu()` / `Jump`；
- 以 CSS 近似遮罩与颜色，不显示 9-slice SVG 的最终抗锯齿效果，也不会执行 Ren'Py 的转场或交互；
- 「舞台」页的舞台预览也不渲染这些菜单（绑定菜单入口功能的舞台按钮在舞台预览里只会打开一个动作说明弹窗）。

请在 Ren'Py 中完成最终视觉与交互验收。

## 4. 在游戏里打开各类菜单

四类菜单的入口机制不同；这是实际使用时最容易困惑的地方。

### 4.1 开始菜单：自动显示

开始菜单不需要任何按钮或功能来打开。Ren'Py 启动后会调用 `label splashscreen`（若有），随后进入主菜单并显示游戏定义的 `screen main_menu()`。StageLab 生成的 `screen main_menu()` 带 `tag menu`，会覆盖目标项目自带的同名 screen。

- 如果你在目标工程里自定义过 `screen main_menu`，请先确认保留 / 移除哪一份（生成文件会在加载时与旧定义冲突或按初始化顺序覆盖；请以 Ren'Py Lint 与实机为准）。更稳妥的做法是：只使用一份主菜单定义，把 StageLab 的 `main_menu` 与目标项目中的同名 screen 合并或删除其一。
- 目标项目的主菜单界面（`screens.rpy`）不需要删除；`gui.rpy` / `screens.rpy` 可以保留给存档 / 读档 / 原生设置等使用。
- 演示工程默认的主菜单按钮「开始游戏」生成 `Start()`，选择后会进入 `label start`（即 StageLab 起始舞台）。

### 4.2 设置菜单

设置菜单不自动出现在任何地方，有两种打开方式：

1. **从菜单内打开**：在开始菜单 / 游戏进行中菜单 / 暂停菜单中放一个动作为「打开自定义设置菜单（`open_settings`）」的按钮（默认的默认 UI 套件已经带了这个按钮）。在开始菜单中生成 `Show("stagelab_menu_settings")`（叠在主菜单上，关闭设置后回到开始菜单）；在游戏进行中 / 暂停菜单中生成 `[Hide("当前入口"), Show("stagelab_menu_settings")]`（先隐藏当前菜单，关闭设置后直接回到游戏）。设置菜单自身不能再用 `open_settings`。
2. **从舞台按钮打开**：在「界面」页新建功能，类型选 **设置菜单入口**（`settings_menu`），生成动作是 `Show("stagelab_menu_settings")`；选择目标舞台并点击功能行右侧的「＋ 按钮」，把入口按钮放到舞台上（或在「开场菜单」页顶部点击「添加菜单入口按钮」快捷跳到「界面」页）。在 Ren'Py 中点击该舞台按钮即可打开设置浮层。

### 4.3 游戏进行中菜单与暂停菜单

游戏进行中菜单与暂停菜单是**两套独立的菜单数据**，也使用两个独立的功能与入口 screen；它们都不会自动出现：

1. 在「界面」页点击「新建功能」→ 选择 **游戏内菜单入口**（`ingame_menu`）或 **暂停菜单入口**（`pause_menu`）；
2. 在右侧功能设置里可改名称 / 说明；动作分别固定为 `Show("stagelab_menu_ingame")` 与 `Show("stagelab_menu_pause")`；
3. 在上方选择目标舞台，注意同时选择目标 **UI 套件**（默认 / DLC 等）；点击该功能行的「＋ 按钮」，把入口导入为当前舞台、当前 UI 套件的按钮；
4. 在预览中调整位置 / 样式 / 可见条件；切到「舞台」页点击按钮可查看功能预览（只显示动作说明，不是真实菜单）；
5. 在 Ren'Py 中运行并点击该舞台按钮，浮层打开；点击浮层里的「继续游戏（`close_menu`）」隐藏浮层回到游戏。

设计建议与限制：

- 你可以把「游戏进行中菜单」当作游戏内主菜单（继续、存档、读档、设置、返回标题、退出），把「暂停菜单」做成更轻量的暂停层（继续、设置、返回标题等）；两者只是不同的菜单数据与入口 screen，**没有自动的“暂停”行为差异**——两者都是 `modal True` 的浮层。
- **按键行为**：不生成用来**打开**浮层的按键（没有把 Esc / 右键绑定为打开自定义菜单），仍请用舞台按钮（或菜单内按钮）触发。三个浮层入口 screen 会生成 `key "game_menu" action Hide("入口 screen")`，因此浮层显示时按 Esc / 鼠标右键会关闭该浮层，而不会打开 Ren'Py 原生游戏菜单；开始菜单不绑定该键，主菜单上的 Esc / 右键按目标项目 / Ren'Py 默认行为处理。若想用 Esc **打开**自定义暂停菜单，需要在目标项目中自行添加按键语句或修改 `_game_menu_screen`（不在 StageLab 导出范围内）。`game_menu` 键位与 screen `key` 的实机行为尚未验证，请按验收清单确认。
- 浮层为 `modal True`，显示期间阻挡下层界面点击；BGM / 音效不会自动停止，游戏逻辑的暂停程度由 Ren'Py 交互决定（通常脚本会停在当前 `say` / 交互处等待）。StageLab 不生成音频暂停 / 恢复代码。
- 游戏进行中菜单与暂停菜单是「设计不同、触发不同、screen 不同」的两套浮层，不会互相替代；请按需要分别设计按钮，或在两者中复用相同布局。

## 5. 多套 UI 套件

### 5.1 游戏内生效逻辑：默认持续 + 时间轴坐标点

`Project.uiSets` 是一个数组，**数组第一套永远是默认 / 初始套件（`uiSets[0]`）**：

1. **新游戏默认持续使用第一套 UI**。`label start` 会把 `stagelab_active_ui_set` 初始化为第一套的 slug（如 `"default"`）。没有切换点时，之后的舞台、菜单与舞台按钮一直使用它。
2. **时间轴坐标点切换**。舞台时间轴有独立的 **「UI 切换」轨道**；在时间轴顶部点「UI切换」会在播放头处插入一个 `ui_switch` 事件（坐标点）。在右侧检查器选择「切换为」哪一套 UI（也可右键坐标点直接选择目标）。
3. **切换后持续生效**。执行到该坐标点后，`stagelab_active_ui_set` 改为目标套件的 slug；之后的舞台按钮、设置 / 游戏进行中 / 暂停菜单与后续舞台持续使用该套件，直到遇到下一个「UI切换」点。没有后续切换点时不会自动回到默认 UI。新游戏开始时再次回到第一套 UI。
4. **再切回第一套**。在更晚的时间点再放一个「UI切换」点并选择默认 UI（或界面里命名为 UI一号的套件），后续就会持续使用第一套，直到另一个切换点。
5. **保存与回滚**。`default stagelab_active_ui_set = ""` 是 Ren'Py 的默认变量，会随存档 / 回滚保存；读档后保持存档时的活动 UI；只有新游戏 `label start` 才会重置为第一套。空字符串表示“活动 UI 尚未设置”（通常发生在进入新游戏前的主菜单 / 外部入口），此时才回退到旧的条件选择逻辑。
6. **旧 `condition` 字段保留为备用**。非默认套件仍可填写 `condition`（工程变量表达式子集）；一旦进入游戏，活动 UI 由默认值与时间轴切换点决定，不再按条件自动选择。活动 UI 为空时按列表顺序匹配条件，都不命中则默认套件兜底。

**生效范围**：

- **舞台按钮**：多套 UI 时，分发 screen 优先按 `stagelab_active_ui_set` 使用对应套件的按钮；活动套件没有配置按钮时该舞台不显示按钮。活动 UI 为空时才按备用条件 / 默认套件。
- **四类菜单**：入口 screen（`main_menu` 与三个浮层入口）同样优先按活动 UI 使用对应套件的菜单，活动 UI 为空时按备用条件 / 默认套件。
- **开始菜单**：进入新游戏前活动 UI 为空，因此开始菜单默认仍按旧条件逻辑；如果游戏进行中返回主菜单（活动 UI 非空），开始菜单会沿用当前活动 UI；新游戏重置为第一套。
- **跨舞台**：舞台 `jump` 不会重置 `stagelab_active_ui_set`；切换状态持续后续舞台与分支跳转（预览中通过分支选项跳转会携带当前套件；直接手动切换舞台预览则从默认 UI 重新模拟）。
- **开场 Logo**：不属于任何 UI 套件，始终对整个工程生效。

每套 UI 拥有：

- 四类菜单（开始 / 设置 / 游戏进行中 / 暂停）各自的画面与按钮；
- 若干舞台按钮（`UiButtonDef.uiSetId` 指向套件；旧工程缺失时归入默认套件）。
- 每套套件还带 `dialogue` / `nvl` 对话界面配置（ADV 对话框、名牌、快捷按钮；NVL 窗口、行距、快捷按钮），在顶部「对话界面」页编辑；它们与菜单 / 舞台按钮按同一套件归属，但 `dialogueUi.enabled` 是工程级开关。

### 5.2 新建、复制、排序、删除

在「开场菜单」页左栏的「UI 套件」区域：

- **新建套件（＋）**：以默认套件的四类菜单、菜单按钮与对话 / NVL 配置为模板，生成一套新的 UI；名称默认「路线 / DLC UI」（重名时自动加序号），slug 自动分配为 `set_2`、`set_3`……；菜单按钮与对话 / NVL 快捷按钮会获得新的内部 id；**舞台按钮不会复制**。新套件不需要填写条件：在时间轴插入「UI切换」点并选择它即可使用。
- **复制当前**：复制当前选中的套件（包括它的四类菜单、菜单按钮与对话 / NVL 配置），新 slug、名称加「副本」；菜单按钮与快捷按钮也会重新生成 id。舞台按钮同样不会复制。
- **套件名称**：只影响编辑器显示与报错信息，不会改变生成的 screen 名称；生成的名称只依赖稳定的 slug。slug 不能在界面中直接编辑（由创建 / 复制时自动生成）；如果手工改 JSON 的 slug，请同步检查生成名称相关的目标项目脚本。
- **上移 / 下移**：调整备用条件与默认插入目标循环的顺序（默认套件始终在第 1 位）；时间轴切换点按套件 id 引用，不受排序影响。
- **删除**：默认套件不能删除（点击会提示）；删除非默认套件会同时删除它的四类菜单、菜单按钮以及**属于该套件的舞台按钮**，并把指向它的所有「UI切换」点改为默认 UI（Toast 会显示重定向数量）；操作可撤销，删除后选中项回到默认套件。
- **备用条件（可选）**：在套件属性里仍可填写 `condition`（如 `route_akari`、`dlc_night == True`）。它只在活动 UI 尚未设置时按列表顺序匹配；非默认套件留空不再产生体检警告，填写了但语法错误仍报 `ui-set-condition-syntax`。表达式使用 StageLab 表达式子集，引用变量应先在「变量」页声明。

### 5.3 在「界面」页使用 UI 套件

「界面」页中栏上方同样有 **UI 套件** 下拉框（与「开场菜单」「对话界面」页共享当前选择）：

- 「本舞台按钮」列表与预览只显示**当前舞台 + 当前 UI 套件**的按钮（这是编辑对象，不是运行时活动套件）；
- 点击功能行的「＋ 按钮」导入按钮时，按钮会归属当前选中的 UI 套件；要创建另一套的按钮，先切换 UI 套件再导入；
- 按钮检查器中没有「所属套件」字段，套件在创建时确定；
- 「舞台」页预览按**当前活动 UI**（默认第一套 + 时间轴切换点 + 分支带入）渲染，只显示活动套件的舞台按钮；切到没有按钮的套例会看到按钮消失。顶部会显示当前活动 UI 徽标（多套 UI 时可见），调试 HUD 的 ACTIVE CUES 也会显示 `UI：套件名`。

### 5.4 舞台按钮 / 菜单的生成规则（重要）

`stage_ui.rpy` 与 `stage_frontend.rpy` 按「是否多套 UI」及「是否存在切换点」生成：

- **单套 UI 且没有 UI 切换点**：保持旧生成结果（`screen stagelab_ui_<舞台>` 直接放按钮；菜单入口直接 `use stagelab_menu_*_default`）；不会生成 `stagelab_active_ui_set`。
- **多套 UI 或存在 UI 切换点**：`stage_ui.rpy` 顶部生成 `default stagelab_active_ui_set = ""`；`script.rpy` 的 `label start` 写入第一套 UI 的 slug。
- **舞台按钮**：多套 UI 时，所有有按钮的舞台都会为**每个有按钮的套件**生成 `screen stagelab_ui_<setSlug>_<舞台>()`，原本的 `screen stagelab_ui_<舞台>()` 变成 `zorder 150` 的分发器：

  ```renpy
  screen stagelab_ui_stage_classroom_dusk():
      zorder 150
      if stagelab_active_ui_set:
          if stagelab_active_ui_set == "default":
              use stagelab_ui_default_stage_classroom_dusk
          elif stagelab_active_ui_set == "set_2":
              use stagelab_ui_set_2_stage_classroom_dusk
      elif route_akari:
          use stagelab_ui_set_2_stage_classroom_dusk
      else:
          use stagelab_ui_default_stage_classroom_dusk
  ```

  活动 UI 非空时只进入内层 if/elif；若活动套件没有按钮 screen，则不会 fallback 到条件分支或默认按钮（该舞台不显示按钮）。活动 UI 为空时才执行外层 `elif condition` / `else` 备用逻辑。`script.rpy` 仍只在每个舞台开头 `hide` / `show` 舞台级分发 screen；未配置按钮的舞台不会生成分发 screen。
- **菜单**：多套 UI 时入口 screen 先判断 `if stagelab_active_ui_set:`，按项目顺序匹配每套 UI 的 slug；活动 UI 为空时 `elif condition` / `else` 回退到备用条件与默认套件。单套 UI 时保留旧的直接 `use` / 条件逻辑。
- **时间轴赋值**：每个 `ui_switch` 事件编译为 `$ stagelab_active_ui_set = "<目标套件 slug>"`；同一时刻的 UI 切换点先于对白 / 画面等事件执行，保证该时刻开始的语句已使用新 UI。
- **体检**：`ui-switch-target`（error）检测切换点引用了不存在的套件；`ui-set-condition` 不再因留空报 warning，`ui-set-condition-syntax` 仍检测无效条件。导出时缺失目标的切换点回退为第一套 UI。
- **SVG**：每个有效舞台按钮与菜单按钮仍生成 9-slice SVG 背景：`ui/generated/stagelab_button_<按钮 id>_{idle,hover}.svg`。

### 5.5 时间轴切换示例（推荐）

1. 在「开场菜单」页新建第二套 UI（如命名「UI二号」或「夜篇 DLC」），编辑它的四类菜单；默认套件保持为新游戏起始 UI（可重命名为「UI一号」）。
2. 到「界面」页，选择第二套 UI，为需要的舞台导入它自己的按钮（例如另一个成就按钮 / 菜单入口）。这一步可选：没有按钮的套件切换后该舞台不显示舞台按钮。
3. 回「舞台」页选中舞台；把播放头放到需要切换的时间（例如 3.2s），点时间轴顶部 **「UI切换」**。默认会选中下一套 UI；在右侧检查器确认「切换为」目标。预览顶部的活动 UI 徽标与舞台按钮立即变化。
4. 在更晚时间（例如 5.0s）再插入一个「UI切换」点，把目标改为「默认 UI / UI一号」；之后 8.0s 仍应保持该套件。
5. 导出后检查：`script.rpy` 的 `label start` 有 `$ stagelab_active_ui_set = "default"`，3.2s / 5.0s 处分别有 `$ stagelab_active_ui_set = "set_2"` / `"default"`；`stage_ui.rpy` / `stage_frontend.rpy` 的入口 screen 含 `if stagelab_active_ui_set:` 与活动分支；条件分支仍在 `elif` 中作为备用。

### 5.6 路线 / DLC 备用条件示例

旧的条件切换仍可在“进入新游戏之前”工作（此时活动 UI 为空）；例如 DLC 条件要在开始菜单生效，请使用在进入 `main_menu` 之前已为真的变量（如在目标工程的启动流程里设置，或把 DLC 判定变量初值设为 True）：

1. 在「变量」页确认存在路线 bool `route_akari`（初值 False）或 DLC bool；
2. 在「开场菜单」页新建 UI 套件，命名「夜篇 DLC」，触发条件填 `route_akari`；
3. 切到该套件，编辑四类菜单与舞台按钮；
4. 导出后检查 `stage_frontend.rpy`：活动 UI 为空时开始菜单按 `if route_akari:` 选择套件；活动 UI 非空（游戏进行中 / 返回主菜单）时优先使用当前活动 UI。

注意：

- 条件在**运行时**按当前 store 变量值求值；如果两个条件同时为真，列表中靠前的生效。
- 未在「变量」页声明的变量在 StageLab 校验时按 falsy 处理，但 Ren'Py 中可能引用未定义变量并报错 / 一直不命中——**请先声明**。
- StageLab 的「开场菜单」页预览始终只显示当前选中的编辑套件；「舞台」页会按活动 UI 模拟切换并过滤按钮。最终以生成脚本 / Ren'Py 实机为准；**真实 Ren'Py 的 screen 重绘时机、`default` 存档 / 回滚与 `main_menu` 场景下的活动 UI 行为未在本环境验证**（本环境没有 Ren'Py SDK）；E2E 第 26 步只验证编辑器预览与生成文本。

## 6. 生成结果与命名

### 6.1 生成文件

自动生成文件现在共 **7 个**，顺序为：

1. `script.rpy`
2. `stage_characters.rpy`
3. `stage_variables.rpy`
4. `stage_transforms.rpy`
5. `stage_effects.rpy`
6. `stage_ui.rpy`
7. `stage_frontend.rpy`（开场 Logo、四类菜单、多套 UI 分发；启用对话界面时还包含 say / nvl 覆盖）

「脚本」页会列出全部 7 个文件，`stage_frontend.rpy` 的文件说明包含开场 / 菜单 / 多套 UI，以及可选的 say / nvl 覆盖。和以前一样，你可以直接在脚本页输入以接管为手动覆盖，或点「恢复自动生成」。`stage_frontend.rpy` 的自动生成内容依赖 `opening`、`uiSets`、`dialogueUi.enabled`，以及其中引用的素材与功能数据；导出时还会按当前菜单按钮与对话界面数据重新生成 SVG。

`stage_frontend.rpy` 包含：

- 每个 Logo 的 `screen stagelab_splash_logo_<N>()`（N 从 1 开始，按列表顺序）与一个 `label splashscreen:`（没有 Logo 时这两部分都不生成）；
- 每套 UI 的 4 个内容 screen：`stagelab_menu_main_<setSlug>`、`stagelab_menu_settings_<setSlug>`、`stagelab_menu_ingame_<setSlug>`、`stagelab_menu_pause_<setSlug>`；
- 4 个入口 screen：`main_menu`（带 `tag menu`）、`stagelab_menu_settings`、`stagelab_menu_ingame`、`stagelab_menu_pause`（后三者带 `modal True` 与对应 zorder）。
- 若「对话界面」页启用了自定义界面：每套 UI 的 `screen stagelab_say_<setSlug>(who, what)` / `screen stagelab_nvl_<setSlug>(dialogue, items=None)`、命名 transform `stagelab_dialogue_<mode>_<window|namebox>_<setSlug>`、入口 `screen say(who, what)` / `screen nvl(dialogue, items=None)`（按活动 UI 分发或单套 `use`）与空 `screen quick_menu(): pass`；未启用时不生成。

### 6.2 名称对应表

| 数据 | 生成的 screen / 名称 | 示例 |
|---|---|---|
| 开场 Logo 第 N 个 | `stagelab_splash_logo_N` | `stagelab_splash_logo_1` |
| 开场序列入口 | Ren'Py 约定的 `label splashscreen` | — |
| 开始菜单（每套） | `stagelab_menu_main_<setSlug>` | `stagelab_menu_main_default`、`stagelab_menu_main_set_2` |
| 设置菜单（每套） | `stagelab_menu_settings_<setSlug>` | `stagelab_menu_settings_set_2` |
| 游戏进行中菜单（每套） | `stagelab_menu_ingame_<setSlug>` | `stagelab_menu_ingame_set_2` |
| 暂停菜单（每套） | `stagelab_menu_pause_<setSlug>` | `stagelab_menu_pause_set_2` |
| 菜单入口 | `main_menu`、`stagelab_menu_settings`、`stagelab_menu_ingame`、`stagelab_menu_pause` | — |
| 设置菜单入口功能 | `Show("stagelab_menu_settings")` | — |
| 游戏内菜单入口 / 暂停菜单入口功能 | `Show("stagelab_menu_ingame")` / `Show("stagelab_menu_pause")` | — |
| 舞台按钮（仅默认套件有按钮） | `stagelab_ui_<舞台 label 净化字>`（旧命名不变） | `stagelab_ui_stage_classroom_dusk` |
| 舞台按钮（多套件） | 分发器 `stagelab_ui_<舞台 label 净化字>` + 套件 screen `stagelab_ui_<setSlug>_<舞台 label 净化字>` | `stagelab_ui_set_2_stage_classroom_dusk` |
| 菜单按钮背景 | `ui/generated/stagelab_button_<按钮 id 净化字>_{idle,hover}.svg` | 与舞台按钮同一命名规则、同一目录 |
| 对话 / NVL 内容 screen（启用时） | `stagelab_say_<setSlug>(who, what)` / `stagelab_nvl_<setSlug>(dialogue, items=None)` | `stagelab_say_set_2`、`stagelab_nvl_set_2` |
| 对话 / NVL 入口（启用时） | `say(who, what)` / `nvl(dialogue, items=None)`；`quick_menu()` 为空 | 覆盖目标工程同名 screen |
| 对话 / NVL 变换（启用时） | `stagelab_dialogue_<mode>_<part>_<setSlug>`（mode 为 adv / nvl，part 为 window / namebox） | `stagelab_dialogue_adv_window_default` |
| 对话 / NVL 面板 / 按钮背景（启用时） | `ui/generated/stagelab_dialogue_<mode>_<setSlug>_<window或namebox>.svg` / `..._btn_<buttonId>_{idle,hover}.svg` | 仅无图片背景的面板生成面板 SVG |

说明：

- `<setSlug>` 由套件 slug 经净化（仅保留字母、数字、下划线）得到；默认套件固定使用 `default`。显示名称可以自由重命名，不影响生成名。
- `<舞台 label 净化字>` 使用舞台 label（缺省时用舞台 id）净化后的标识符。舞台 label 改名会改变生成名，请同步目标项目。
- `stagelab_menu_main_<setSlug>` 只是内容 screen；Ren'Py 真正的开始菜单是覆盖后的 `screen main_menu()`。
- 菜单按钮与舞台按钮的内部 id 不同，SVG 文件名不会冲突。如果手工覆盖 `stage_frontend.rpy`，导出仍会为当前有效按钮生成 SVG，请自行保证引用路径一致。

### 6.3 生成示例

多套 UI 下的菜单入口（`stage_frontend.rpy` 节选；假设第二套 UI 的备用条件是 `route_akari`，由 `label start` 初始化默认 UI、由时间轴控制活动 UI）：

```renpy
screen stagelab_menu_main_set_2():
    add Solid("#101522")
    ...
    button:
        ...
        action Start()

screen main_menu():
    tag menu
    if stagelab_active_ui_set:
        if stagelab_active_ui_set == "default":
            use stagelab_menu_main_default
        elif stagelab_active_ui_set == "set_2":
            use stagelab_menu_main_set_2
    elif route_akari:
        use stagelab_menu_main_set_2
    else:
        use stagelab_menu_main_default

screen stagelab_menu_pause():
    modal True
    zorder 220
    if stagelab_active_ui_set:
        if stagelab_active_ui_set == "default":
            use stagelab_menu_pause_default
        elif stagelab_active_ui_set == "set_2":
            use stagelab_menu_pause_set_2
    elif route_akari:
        use stagelab_menu_pause_set_2
    else:
        use stagelab_menu_pause_default
```

多套 UI 下的舞台按钮（`stage_ui.rpy` 节选）：

```renpy
screen stagelab_ui_default_stage_classroom_dusk():
    button:
        ...
        action Show("stagelab_feature_feature_achievements")

screen stagelab_ui_set_2_stage_classroom_dusk():
    button:
        ...
        text "夜篇成就"

screen stagelab_ui_stage_classroom_dusk():
    zorder 150
    if stagelab_active_ui_set:
        if stagelab_active_ui_set == "default":
            use stagelab_ui_default_stage_classroom_dusk
        elif stagelab_active_ui_set == "set_2":
            use stagelab_ui_set_2_stage_classroom_dusk
    elif route_akari:
        use stagelab_ui_set_2_stage_classroom_dusk
    else:
        use stagelab_ui_default_stage_classroom_dusk
```

`script.rpy` 仍然只关心舞台级分发名：`show screen stagelab_ui_stage_classroom_dusk` / `hide screen stagelab_ui_stage_classroom_dusk`，并在 `label start` 初始化 `stagelab_active_ui_set`。如果某舞台没有任何舞台按钮，就不会生成对应的分发 screen，也不会在 `script.rpy` 中出现 `show`。当活动 UI 指向的套件在该舞台没有按钮时，内层 if/elif 不命中，舞台不显示按钮（不会改走备用条件分支）。

## 7. 导入 Ren'Py 目标工程

与普通 StageLab 导出一致：解压 ZIP，保留目标项目自带的 `gui.rpy` / `options.rpy` / `screens.rpy`，把 `game/` 下所有文件（现在包含 `stage_frontend.rpy` 与 `ui/generated/` 中的菜单按钮 SVG）复制进去，覆盖默认 `script.rpy`，然后运行 Lint 与实机走查。完整步骤见 [export-and-renpy-guide.md](export-and-renpy-guide.md)。

### 7.1 需要特别注意的冲突与依赖

- **`label splashscreen` 冲突**：如果目标项目已有 `label splashscreen`，同时复制了带 Logo 的 StageLab 开场，会出现同名 label。请删除 / 改名旧 label，或保持 StageLab 开场为空。
- **`main_menu` 覆盖**：StageLab 导出**始终**生成 `screen main_menu()`（只要工程有默认 UI 套件；新建 / 导入工程会自动补齐默认套件）。它会顶替 Ren'Py 默认的开始菜单。如果目标项目有自己的 `screen main_menu`，请合并或删除其中一份并检查加载顺序。目前 UI 里没有“关闭开始菜单生成”的开关——如果只想用开场 Logo 而保留目标项目原主菜单，导出后请在脚本页把 `stage_frontend.rpy` 接管为手动覆盖并删除 / 改写 `screen main_menu()` 与四类菜单入口，或只把所需片段合并进目标项目。
- **原生菜单依赖**：`load` / `save` / `preferences` 动作依赖目标项目默认 GUI 的 `load` / `save` / `preferences` screen（新建 Ren'Py 项目默认具备）；`Start()`、`MainMenu(confirm=True)`、`Quit(confirm=True)` 与 `Preference(...)` 均为 Ren'Py 内置动作。导出不包含 `gui.rpy` / `options.rpy` / `screens.rpy`，也不会修改它们。
- **字体**：生成的菜单 / 开场 screen 使用目标项目的默认文字字体；默认 GUI 字体可能缺中文字形，请在目标项目 `gui.rpy` 中配置支持中文的字体后再验收。
- **图片尺寸**：Logo 与菜单背景均按原始像素尺寸显示；请按 2.4 节建议准备素材，或按目标分辨率调整生成的 screen。
- **同名 screen**：`stagelab_splash_logo_*`、`stagelab_menu_*`、`main_menu`、`stagelab_ui_*` 由 StageLab 生成；与目标项目已有 screen 冲突时请重命名其一。功能 screen 仍为 `stagelab_feature_*`。
- **保留开始菜单的默认逻辑**：StageLab 的 `main_menu` 只包含你设计的标题 / 背景 / 按钮，不包含 Ren'Py 默认主菜单的存档列表、更改语言等其它按钮；需要时请用菜单按钮的 `load`、`preferences` 或自定义动作补回，或在目标项目中合并默认 `screens.rpy` 的 `main_menu` 内容。
- **`RENPY_EXPORT_README.md`**：ZIP 内说明已加入开场、菜单、多套 UI 与时间轴 UI 切换的对照行与注意事项，包括 `label splashscreen` 冲突、`main_menu` 覆盖、`Preference(...)` 动作、活动 UI 分发 / 备用条件 `if / elif / else` 与舞台按钮 `use`。

### 7.2 合并已有项目时的清单

除 [export-and-renpy-guide.md](export-and-renpy-guide.md) 中列出的角色 / 变量 / 变换 / 图层 / screen 冲突外，本次新增：

- 复制 `stage_frontend.rpy` 与菜单按钮 `ui/generated/*`；
- 检查 `label splashscreen` 是否重复；
- 检查 `screen main_menu` 是否重复；
- 检查 `stagelab_menu_*`、`stagelab_splash_logo_*`、`stagelab_ui_*`（含 `stagelab_ui_<set>_<stage>` 形式）与 `stagelab_feature_*`；
- 多套 UI 备用条件中引用的变量必须在变量页 / 目标项目中声明；时间轴「UI切换」点引用的套件必须仍然存在（删除套件时编辑器会自动把切换点改回默认 UI）；
- 自定义菜单动作的 screen / menu / label 目标必须在目标项目中存在。

### 7.3 未在 Ren'Py 中验证

StageLab 生成的是按 Ren'Py 8.x 文档书写的 screen / action；本环境没有 Ren'Py SDK，**没有运行官方 Lint，也没有实机点击**。以下内容尤其需要在 Ren'Py 中确认：`label splashscreen` 的调用与 `renpy.pause(..., hard=True)` 的行为、`screen main_menu()` 的覆盖效果、`Preference(...)` 动作、`modal` + `zorder` 的叠层与点击阻挡、`key "game_menu" action Hide("...")` 的 Esc / 右键行为、从进行中 / 暂停菜单打开设置时先隐藏当前菜单的顺序、多套 UI 备用条件求值、`default stagelab_active_ui_set` 在 screen 条件中的重绘 / 存档 / 回滚 / 返回主菜单行为、时间轴 `$` 赋值与同一时刻事件顺序、`Frame("ui/generated/*.svg", n, n)` 9-slice、按钮 SVG 的悬停态，以及菜单 / 开场的中文字体显示。

## 8. 校验与排错

### 8.1 新增体检项

「体检」现在包含（代码为 StageLab 内部 code，不是 Ren'Py Lint code）：

| code | 级别 | 触发条件 |
|---|---|---|
| `ui-set-missing` | error | 工程没有任何 UI 套件（通常由新建 / 导入自动补齐默认套件） |
| `ui-set-id` | error | UI 套件内部 id 缺失或重复 |
| `ui-set-slug` | error | slug 不是合法标识符（字母 / 数字 / 下划线，不能以数字开头） |
| `ui-set-slug-duplicate` | error | 两个 UI 套件 slug 重复（生成的 screen 名会冲突） |
| `ui-set-name` | warning | 套件缺少名称 |
| `ui-set-condition-syntax` | error | 非默认套件备用条件无法解析（导出时该分支被跳过；时间轴切换仍可使用该套件） |
| `ui-switch-target` | error | 时间轴 UI 切换点引用的 UI 套件不存在（导出时回退为第一套 UI） |
| `menu-missing` | error | 某套件缺少某类菜单数据 |
| `menu-background` | warning | 菜单背景素材不存在（导出回退为背景色） |
| `menu-background-kind` | warning | 菜单背景引用了音频等非图片素材（导出回退为背景色） |
| `menu-button-name` | warning | 菜单按钮未命名 |
| `menu-button-label` | warning | 菜单按钮没有文案 |
| `menu-button-id` | error | 菜单按钮内部 id 缺失或重复（与 UI 按钮 id 同池检查） |
| `menu-button-action` | error | 动作类型不在支持列表中 |
| `menu-button-action-kind` | warning | 动作不常用于当前菜单类型（除下文两种外仍按该动作生成） |
| `menu-button-action-main` | warning | 开始菜单使用 `close_menu`（导出跳过该按钮） |
| `menu-button-action-settings` | warning | 设置菜单使用 `open_settings`（导出跳过该按钮） |
| `menu-button-feature` | error | `feature` 动作未绑定有效功能 |
| `menu-button-target` | error | 自定义动作缺少目标或目标不是合法标识符 |
| `menu-button-color` | warning | 背景 / 悬停 / 文字 / 描边不是 6 位十六进制（导出回退默认色） |
| `menu-button-size` | error | 尺寸超出宽 48–1600、高 32–600 的范围 |
| `menu-button-position` | warning | 归一化中心位置超出 0–1（导出夹回画面） |
| `menu-button-offscreen` | warning | 按钮部分超出 1920×1080 画面（导出夹回，建议在编辑器中调整） |
| `menu-button-border` | warning | 描边不在 0–6px |
| `menu-button-radius` | warning | 圆角不在 0–32px |
| `menu-button-font` | warning | 字号不在 12–72px |
| `menu-button-condition` | error | 按钮可见条件无法解析 |
| `menu-title-empty` | info | 开始菜单没有标题（背景与按钮仍然可用） |
| `logo-id` | error | 开场 Logo 内部 id 缺失或重复 |
| `logo-image` | warning | 开场 Logo 图片素材不存在（导出只显示文字） |
| `logo-image-kind` | warning | 开场 Logo 引用了音频等非图片素材（导出只显示文字） |
| `logo-empty` | warning | Logo 没有图片也没有标题 / 副标题（只显示纯色背景） |
| `logo-duration` | warning | 展示时长不在 0.4–30 秒 |
| `logo-fade` | warning | 淡入淡出不在 0–5 秒 |
| `logo-color` | warning | 背景色 / 文字色不是 6 位十六进制（导出回退默认色） |
| `ui-button-ui-set` | error | 舞台按钮绑定的 UI 套件不存在（导出跳过该按钮） |

演示工程为 0 错误 / 0 警告；空白工程除既有的缺舞台背景外无新增问题。**StageLab 体检通过不等于 Ren'Py Lint 通过**：前者检查数据与引用，后者检查真实 Ren'Py 脚本语法与目标项目环境。

### 8.2 常见问题

| 现象 | 排查与处理 |
|---|---|
| 新建的 UI 套件不生效 | 在「舞台」页时间轴的「UI切换」轨道插入坐标点并选中该套件；检查坐标点时间是否在当前播放头之前，以及其后是否有别的切换点；旧条件只在活动 UI 为空时备用，游戏开始后请使用时间轴切换 |
| 条件明明为真，但开始菜单还是默认套件 | 开始菜单在进入新游戏前活动 UI 为空，才会按备用条件求值；请确认条件引用的变量在主菜单显示前已被设置，或改用时间轴切换。游戏开始后活动 UI 非空，会优先于条件 |
| 舞台按钮没有按套件切换 | 检查按钮是否导入到了目标套件（在「界面」页切换 UI 套件查看）；确认当前活动 UI 与切换点目标；查看 `stage_ui.rpy` 是否生成了 `stagelab_ui_<setSlug>_<舞台>` 与舞台级分发 screen；活动套件在该舞台没有按钮时不显示按钮是预期。`script.rpy` 只 show 分发 screen |
| 舞台页预览里切换点之后仍是默认 UI | 预览从当前舞台时间 0 的默认 UI 开始模拟，并会携带分支选项跳转的当前 UI；直接手动切换舞台会重置为该舞台默认 UI。先拖播放头经过「UI切换」点，查看顶部活动 UI 徽标；或检查该点是否在之后被另一个切换点覆盖。真实跨舞台 / 读档持久性请以生成脚本 / Ren'Py 为准 |
| UI切换点引用的套件被删了 | 编辑器删除套件时会自动把相关切换点改为默认 UI；如果手工改 JSON 导致套件缺失，体检报 `ui-switch-target`，导出会回退为第一套 UI。重新选择目标套件或删除该切换点 |
| 导出的工程 Ren'Py 报 `label splashscreen` 重复 | 目标工程已有同名 label。删除 / 改名旧 `label splashscreen`，或清空 StageLab 的开场 Logo 重新导出 |
| 导出后主菜单仍是 Ren'Py 默认样式 | 确认 `stage_frontend.rpy` 已复制到 `game/` 且没有被覆盖 / 改写；确认目标项目中是否有自己的 `screen main_menu` 与之冲突；确认 Lint 没有阻止加载；重新运行游戏 |
| 自定义菜单按钮点了没反应 / Lint 报找不到 screen / label | `custom_screen` / `custom_menu` / `custom_jump` 的目标必须真实存在于目标项目；目标必须是合法标识符；先修体检 error（`menu-button-target`），再检查 `stage_frontend.rpy` 是否被手动覆盖为旧内容；`feature` 动作要确认功能仍在且目标有效 |
| 保存 / 读档 / 原生设置按钮打不开 | 依赖目标项目默认 GUI 的 `save` / `load` / `preferences` screen；如果目标项目删改过 `screens.rpy`，请保留这些 screen 或改用自定义动作 |
| 设置里的显示 / 跳过 / 转场按钮不生效 | 确认是在 Ren'Py 中运行（浏览器预览不会执行 `Preference(...)`）；确认生成的是 `Preference("display", "window")` 等正确动作，且没有被其他 `pref_*` 按钮或目标项目的偏好覆盖；某些偏好只在游戏过程中或重启后可见，请按 Ren'Py 文档与实机确认 |
| 设置菜单里找不到「打开自定义设置菜单」按钮 | 设置菜单不能用 `open_settings` 打开自己；请在开始 / 游戏进行中 / 暂停菜单里放该动作，或在舞台按钮上使用「设置菜单入口」功能 |
| 从游戏进行中 / 暂停菜单打开设置后，关闭设置回到哪里？ | 回到游戏。生成动作先 `Hide("当前入口")` 再 `Show("stagelab_menu_settings")`，不会留下下层 StageLab 浮层。若关闭后仍看到原菜单，检查 `stage_frontend.rpy` 是否被旧覆盖内容或手工改成了只 `Show` 的版本 |
| 导出后没有 splashscreen | 工程里没有开场 Logo 时不会生成 `label splashscreen`，这是预期；目标项目原有 splashscreen 不会被改动 |
| Logo 图片过大 / 被裁切 / 文字重叠 | Logo 图片不缩放，按原始像素显示在 38% 高度处；请使用透明 PNG / SVG 且宽度不超过约 1200px；标题 / 副标题固定在下方的 72% / 81%，不要把文字画进图片 |
| 图片素材下拉里找不到某个素材 | 开场 Logo 与菜单背景只接受图片素材（背景 / 立绘 / UI）；音频素材不会出现在列表中 |
| 开始菜单里「关闭 / 继续」按钮被跳过 | 开始菜单不使用 `close_menu`（`main_menu` 是原生 screen，不应被 Hide）；请在其它浮层使用 `close_menu`，或为开始菜单改用 `start` / `quit` / 自定义动作 |
| 菜单按钮文案 / 标题显示成方框 | 目标项目默认字体缺少中文字形；在 Ren'Py 项目 `gui.rpy` 中配置中文字体后验收 |
| 菜单背景没有铺满画面 | 背景图按原始尺寸居中显示，不缩放；请准备 1920×1080 背景，或改用背景色 / 遮罩 |
| 菜单按钮的悬停色 / 圆角在 Ren'Py 中不对 | 按钮背景由生成的 `ui/generated/stagelab_button_*.svg` 提供；确认 SVG 已复制、路径一致、未被同名文件覆盖；最终字体 / 渲染以 Ren'Py 为准 |
| 场景里按 Esc 为什么没有打开自定义暂停菜单？ | Esc / 右键用于关闭**已经打开**的 StageLab 浮层（入口 screen 中的 `key "game_menu"`）；没有浮层时走目标项目 / Ren'Py 默认行为（可能打开原生游戏菜单）。StageLab 不生成打开自定义菜单的按键；请用舞台按钮，或在目标项目中自行添加按键 / 修改 `_game_menu_screen` |

## 9. Ren'Py 验收清单（本环境尚未执行）

> 以下清单用于安装 Ren'Py SDK 后的最终验收。当前环境没有 Ren'Py SDK，以下项目**均未实际运行**；浏览器 E2E 只验证编辑器交互与生成文本。通用验收步骤见 [testing-and-acceptance.md](testing-and-acceptance.md)。

1. 使用演示工程或自己的工程重新导出，解压 ZIP，确认 `game/` 下存在 `stage_frontend.rpy` 与 `ui/generated/` 中的菜单按钮 SVG。
2. 在 Ren'Py 8.x Launcher 中新建（或备份已有）1920×1080 项目，复制 `game/` 内容，保留目标项目的 `gui.rpy` / `options.rpy` / `screens.rpy`；如果目标项目已有 `label splashscreen` 或自己的 `screen main_menu`，先按 7.1 节处理冲突。
3. 运行「检查脚本（Lint）」，处理所有错误 / 警告，特别留意：
   - 生成的 `label splashscreen` 与目标项目已有的 `label splashscreen` 冲突；
   - `screen main_menu()` 与目标项目已有定义；
   - `Preference("display" / "skip" / "transitions", ...)`、`MainMenu(confirm=True)`、`Quit(confirm=True)`、`Start()`；
   - `stagelab_menu_*` 的 `modal True` / `zorder` / `key "game_menu" action Hide("...")` / `if / elif / else` / `use`；
   - `Frame("ui/generated/stagelab_button_*.svg", n, n)` 与菜单按钮 `text` 缩进；
   - 多套 UI 备用条件中引用的变量是否已声明；`default stagelab_active_ui_set` 与时间轴 `$` 赋值、screen 内 `if stagelab_active_ui_set:` 是否被 Ren'Py 接受。

启动游戏后逐项确认：

- [ ] **开场**：Logo 按列表顺序播放；每张展示时长正确；淡入淡出生效；允许点击跳过时点击 / 继续键可提前结束，提示文字显示；关闭跳过后使用硬 pause，点击不能跳过，计时结束自动进入下一张 / 主菜单；
- [ ] **无开场**：删除全部 Logo 后重新导出，目标工程原有的 `label splashscreen` 仍可使用（或工程没有 splashscreen 时不会报错）；
- [ ] **开始菜单**：启动后显示自定义开始菜单（标题 / 副标题 / 背景 / 遮罩 / 按钮位置与样式）；`开始游戏` 能进入 `label start`；`读取存档` 打开目标项目的读档界面；`退出游戏` 弹出确认；按钮悬停显示 hover 背景；
- [ ] **开始菜单的设置入口**：点击「设置」后设置浮层叠在主菜单上；「返回」隐藏设置并回到主菜单；主菜单本身没有被隐藏；
- [ ] **设置菜单**：显示 / 全屏、跳过已读 / 全部、转场开 / 关 6 个 `Preference(...)` 按钮各自生效且设置浮层保持打开；「更多设置（原生）」能打开 Ren'Py 原生 preferences；「返回」关闭设置浮层；
- [ ] **游戏进行中菜单**：通过目标舞台上的「游戏内菜单入口」舞台按钮打开；`继续游戏` 关闭浮层并回到游戏；`保存进度` / `读取进度` 打开原生界面并正确返回；`返回开始菜单` / `退出游戏` 带确认；点击下层界面被 modal 阻挡；从该菜单打开设置时当前菜单先隐藏，关闭设置后直接回到游戏；
- [ ] **暂停菜单**：通过「暂停菜单入口」舞台按钮打开独立的暂停菜单设计；`继续游戏` 关闭；若从暂停菜单打开设置，暂停菜单先隐藏，关闭设置后直接回到游戏（不会回到暂停菜单）；设置浮层显示时 Esc / 右键关闭它而不打开原生游戏菜单；设置里的偏好按钮保持设置打开，选择「更多设置（原生）」时先隐藏设置；
- [ ] **按键**：Esc / 鼠标右键在设置 / 游戏进行中 / 暂停浮层显示时关闭当前浮层（`key "game_menu" action Hide("...")`），不会打开 Ren'Py 原生游戏菜单；开始菜单不绑定该键，无浮层时 Esc / 右键按目标项目设置处理；StageLab 不生成打开浮层的按键；
- [ ] **时间轴 UI 切换**：新游戏从一开始持续使用第一套 UI（舞台按钮 / 菜单均为第一套）；在时间轴播放经过第一个「UI切换」点后，对应套件的菜单与舞台按钮生效；经过下一个切换点后持续使用其后目标，直到再下一个点；没有后续切换点时保持当前套件；新游戏重新开始会回到第一套；
- [ ] **跨舞台 / 读档保持**：从一个舞台 `jump` 到下一个舞台后活动 UI 不变；保存后读取存档，活动 UI 保持存档时的套件；回滚到切换点之前时 UI 回到切换前的套件；
- [ ] **备用条件回退**：活动 UI 尚未设置时（例如进入新游戏前的主菜单）条件（如 `route_akari`、`dlc_night == True`）按列表顺序生效、全部不命中时默认套件兜底；进入游戏后切换 / 默认优先于备用条件；没有默认按钮的舞台在活动套件无按钮时不显示按钮且不改走备用分支；
- [ ] **菜单按钮动作**：`open_settings` / `close_menu` / `main_menu` / `quit` / `start` / `load` / `save` / `feature` / 自定义 screen / menu / jump 均按 3.4 节生成并可点击；自定义目标存在且知道如何返回；
- [ ] **SVG 与字体**：菜单按钮的 idle / hover 9-slice 背景显示正常；中文字体显示正常；按钮位置 / 尺寸与编辑器一致；
- [ ] **存档与读档**：保存 / 读取后变量值与多套 UI 的活动 / 备用条件状态保持一致；`stagelab_active_ui_set` 与舞台按钮 / 菜单入口的状态一致；读档后菜单入口按钮可用；`default` 变量参与存档与回滚；`screen` 的 modal 状态不会被写入存档（重新显示时按规则出现）；
- [ ] **兼容性**：手动接管 `stage_frontend.rpy` 后 Lint 与实机仍正常；目标项目修改过分辨率 / 自定义 GUI 时按 7.1 节调整。

验收记录模板可复用 [testing-and-acceptance.md](testing-and-acceptance.md) 的模板，并注明 Ren'Py 版本与 Lint 结果。

## 10. 相关文档

- [user-guide.md](user-guide.md) · 完整操作说明（含开场菜单页工作流与界面导览）
- [ui-editor-guide.md](ui-editor-guide.md) · 「界面」页、功能库与舞台按钮
- [data-and-script-reference.md](data-and-script-reference.md) · `opening` / `uiSets` / 菜单字段、生成脚本与体检规则
- [export-and-renpy-guide.md](export-and-renpy-guide.md) · 导出、ZIP 结构、Ren'Py 接入与 Lint 排查
- [testing-and-acceptance.md](testing-and-acceptance.md) · 测试与 Ren'Py 验收清单
- [faq-troubleshooting.md](faq-troubleshooting.md) · 常见问题
- [renpy-doc-notes.md](renpy-doc-notes.md) · Ren'Py 官方文档依据
- [architecture.md](architecture.md) · 实现与数据流
- [api-reference.md](api-reference.md) · 函数、Store Action 与组件
