# Ren'Py 文档阅读笔记与 StageLab 的设计推导

> 文档中心：[docs/README.md](README.md) · 使用说明：[user-guide.md](user-guide.md) · 导出与接入：[export-and-renpy-guide.md](export-and-renpy-guide.md)
>
> 阅读时间：2026-12-15。目标版本：Ren'Py 8.6.3 官方文档（与题述中文文档站对应的当前版本）。
>
> **关于中文文档站**：`https://doc.renpy.cn/zh-CN` 通过浏览器与 HTTP 访问时返回 JS 安全验证 / 反爬页面（`Security Verification`），无法作为稳定资料源抓取正文；中文检索结果中的术语与目录结构（NVL 模式、显示图像、变换、转场、音频、菜单、界面语言等）与官方文档一致，因此本项目的语法与语义依据全部来自 Ren'Py 官方文档。官方帮助手册入口：<https://www.renpy.org/doc/html/index.html>；中文站入口仍列于此供人工查阅：<https://doc.renpy.cn/zh-CN>。

本文件记录：每个相关章节的关键事实 → StageLab 里的具体实现 → 已知取舍。它是 `README.md` 中「Ren'Py 原生能力对照」的详细版。

---

## 1. 语言基础 / 脚本结构

**读到的关键事实**

- Ren'Py 脚本由 `label`、对白/旁白语句、`define`、`default`、`init`、Python 单行/块、流程控制与图像/音频语句组成；缩进定义块。
- `default` 在启动时初始化变量，会自动参与存档与 rollback；`define` 适合定义角色、转场等常量（[Python Statements](https://www.renpy.org/doc/html/python.html)、[Store Variables](https://www.renpy.org/doc/html/store_variables.html)）。
- `Character(...)` 默认是 ADV 风格；传入 `kind=nvl` 切换到 NVL 角色；`narrator` 是内置 ADV 旁白，`nvl_narrator` 是内置 NVL 旁白（[Dialogue](https://www.renpy.org/doc/html/dialogue.html)、[NVL-Mode Tutorial](https://www.renpy.org/doc/html/nvl_mode.html)）。
- `Character(...)` 接受以 `who_` / `what_` / `window_` 开头的样式属性（去前缀后分别作用于姓名、对白、窗口），如 `who_font`、`what_font`、`what_color`、`color`；ADV 默认样式为 `say_label` / `say_dialogue`，NVL 默认样式为 `nvl_label` / `nvl_dialogue` / `nvl_thought`（[Dialogue § Styling Text and Windows](https://www.renpy.org/doc/html/dialogue.html)、[Styles](https://www.renpy.org/doc/html/style.html)）。NVL 样式继承自对应 `say_*`，但 NVL 窗口标题 / 页码仍来自目标工程 GUI / `screens.rpy`。
- 简单表达式与 `$` 单行 Python 可以修改 store 中的变量，从而驱动分支（[Python Statements](https://www.renpy.org/doc/html/python.html)）。

**StageLab 的实现**

- `stage_variables.rpy` 用 `default` 输出所有变量，保证参与存档/回滚；变量管理器初值实时映射到声明。
- `stage_characters.rpy` 为每个角色输出 `define id = Character("显示名", color="#......")`；NVL 角色附加 `kind=nvl`。
- 旁白：`id === "narrator"` 不再重复定义（使用内置 narrator）；NVL 旁白定义为 `define narrator_nvl = nvl_narrator`。
- 支持每个角色一份 ADV 声明与一份 NVL 声明（`akari` / `akari_nvl`），因此同一角色可以在普通对白与 NVL 页之间切换。
- 「字体与排版」生成 `style say_dialogue / say_label`（ADV）与 `style nvl_dialogue / nvl_label / nvl_thought`（NVL）的 `font` 覆盖，并把角色 `fontId` / `textColor` 写入 `Character(who_font=…, what_font=…, what_color=…)`。为旁白设置独立字体或台词颜色时改为 `Character(None, …)`；仅主题色仍使用内置旁白。由于本环境未安装真实 SDK，`who_font` / `what_font` 对 `kind=nvl` 的实际效果与目标项目自定义 `style` 的初始化优先级仍需实机确认。

**取舍**：角色标识符需为合法 Python 标识符并在工程内唯一；体检会检查关键字与重名。角色改名会同步对白 / NVL 引用，但不会自动改写手写的条件表达式（UI 会提示）。

---

## 2. NVL 模式与混排

**读到的关键事实**（[NVL-Mode Tutorial](https://www.renpy.org/doc/html/nvl_mode.html)、[Menus § Menu Arguments](https://www.renpy.org/doc/html/menus.html#menu-arguments)）

- 将角色声明为 `Character(..., kind=nvl)` 即可在 NVL 模式下说话；NVL 会累积多行到几乎全屏的窗口。
- 分页通过 `nvl clear`；显式控制窗口使用 `nvl show [transition]` / `nvl hide [transition]`；`window show` / `window hide` 也起作用，`config.window_show_transition` 等可配置窗口转场。
- NVL 菜单：`define menu = nvl_menu` 作为全局默认，或使用菜单参数 `menu (nvl=True):` 让单次菜单以 NVL 风格显示在整页文本之后——后者适合 ADV/NVL 混排项目，不会影响普通菜单。
- 配置项：`config.nvl_layer = "screens"`、`config.nvl_list_length`、`config.nvl_page_ctc`、`config.nvl_paged_rollback`；`NVLCharacter(clear=True, page_ctc=..., page_ctc_position=...)` 可控制清页与页尾点击提示。
- 单行替代：`{clear}` 文本标签等价于 `nvl clear`（独白模式）。
- 官方建议在 NVL 游戏里设置 `define narrator = nvl_narrator`；**混排游戏**则应保留 ADV narrator，另建 NVL 角色/旁白，否则普通旁白会全部变成 NVL。

**StageLab 的实现**

- 数据模型有独立的 `nvl` 事件，包含标题与多行 `{characterId, text}`；还可以选择 `overlayTitle`、复古预览开关与备注。
- 编译器（`src/lib/compiler.ts` → `compileNvl`）输出：

  ```renpy
  nvl show dissolve
  nvl clear
  narrator_nvl "……"
  shizuku_nvl "……"
  nvl clear
  nvl hide dissolve
  ```

  其后紧跟的下一条 ADV 对话由角色自带的对话框自动显示；如果同一页 NVL 很长，可用 `config.nvl_list_length` 做滚动式 NVL，或按页拆分事件。
- 检查器「NVL 行」只列出 `kind=nvl` 角色，避免误用 ADV 角色；体检对 ADV 角色出现在 NVL 行给出 **error**。
- 分支选择支持「NVL 风格菜单」→ `menu (nvl=True):`。
- 预览的「复古 NVL」是 StageLab 自己的视觉语言：全屏深色层、扫描线、衬线字、页码、发丝线与逐行打字显现，用来模拟 90 年代 PC-98 / Windows 98 时期 galgame 的整页文字演出；它不依赖也不篡改 Ren'Py 的 nvl screen。
- 导出 README 给出可选增强：`define config.nvl_paged_rollback = True`、`config.empty_window = nvl_show_core`、`config.window_show/hide_transition`。

**取舍 / 已知限制**

- 在 Ren'Py 中每行 NVL 对白仍然等待点击，不能像时间轴预览那样按固定秒数自动翻行；事件 `duration` 只影响时间轴宽度、预览节奏与编译注释。
- NVL 的最终外观由 Ren'Py 项目的 `gui.rpy` / `screens.rpy` 决定；StageLab 只生成语义正确的语句，不覆盖 GUI 文件。
- 未做基于 `{clear}` 的 monologue mode；一行行 `nvl show / nvl clear / 角色 "..." / nvl clear / nvl hide` 更直接、更可控。

---

## 3. 显示图像、图层与背景

**读到的关键事实**（[Displaying Images](https://www.renpy.org/doc/html/displaying_images.html)）

- `image` 定义图像，`show` 在图层上显示，`scene` **清空一个图层**并可选显示一张图，`hide` 移除 tag；`with` 应用转场（会触发一次 interaction）。
- 内置图层：`master`（默认 scene/show/hide 图层）、`transient`、`screens`、`overlay`；可用 `renpy.add_layer(name, above=..., below=...)` 添加自定义图层；`config.layers` 决定顺序。
- `show` 支持属性：`as`（显示别名 / 同图多次出现）、`at`（变换）、`behind`、`onlayer`、`zorder`；`show expression <expr> as <tag>` 可以显示任意 displayable（例如文件路径字符串）。
- Ren'Py 自带 `left / center / right` 变换（[Built-in Transforms](https://www.renpy.org/doc/html/transforms.html)）：`00definitions.rpy` 中 `left` 为 `xpos 0 xanchor 0 ypos 1 yanchor 1`，`center / right` 分别为 `xpos+xanchor 0.5 / 1.0`，三者都 `ypos 1 yanchor 1`（底部对齐）。`show ... at left|center|right` 与在 ATL 中显式写等价 x/y 属性效果相同；目标项目可重新定义这些 transform。
- 同名 tag 的 `show` 会替换已有图像，因此换表情不需要先 hide；hide 语句只接受 tag。
- 图像搜索路径：`images/` 目录按文件名自动注册（扩展名含 `.png`、`.jpg`、`.webp`、`.avif`、`.svg` 等）；`game/` 下的相对路径也可直接被 `show expression "sprites/xxx.png"` 使用。
- 分辨率：`gui.init()` 决定逻辑分辨率；默认示例 1920×1080。

**StageLab 的实现**

- **背景**：每个舞台有 `backgroundAssetId`。舞台开头生成：

  ```renpy
  scene expression "bg/classroom_sunset.svg" as stage_bg
  with fade
  ```

  清空 master 并显示背景。舞台中途换背景则用：

  ```renpy
  show expression "bg/rooftop_night.svg" as stage_bg zorder -100
  with dissolve
  ```

  只替换背景 tag，不 `scene`，因此已有立绘不会被清掉；`zorder -100` 让背景位于所有默认立绘（zorder 20 起）之下。

  若该背景素材在素材库选择了左 / 中 / 右「默认摆放」，对应的 `scene expression ... as stage_bg` 会追加 `at left|center|right`；中途 `show expression ... as stage_bg zorder -100` 同理。没有预设时保持全屏原输出。

- **立绘位置预设**：素材 / 事件选择 `positionPreset` 时生成 `show expression ... as tag at left|center|right zorder N: ...`，内联 ATL 只设置 `zoom / alpha / rotate` 与滑入 `xoffset / yoffset`，位置由原生 transform 提供。`xoffset / yoffset` 的像素偏移 = StageLab 的 `intensity × project.resolution.width`；背景与立绘的预设仍属于“README 已知边界”里的待真实 Ren'Py 验证项。
- **立绘**：显示在 master（`show expression "sprites/..." as sprite_akari zorder 20:`），用 ATL 块设置 `xanchor/yanchor 0.5`、归一化 `xpos/ypos`、`zoom`、`alpha`、可选 `rotate`，翻转用 `xzoom -scale` / `yzoom scale`。
- **UI 叠加图**：单独放在自定义 `ui` 图层。`stage_effects.rpy` 在 `init python` 中：

  ```renpy
  init python:
      renpy.add_layer("ui", above="master")
  ```

  显示为 `show expression "ui/..." as ui_xxx zorder 75 onlayer ui:`。这样做的好处：
  1. `scene` 只清空 master，不会顺带清掉 UI；
  2. 镜头特效作用于 master（camera），不会缩放/震动 UI；
  3. 用户要求的「显示在 layer 上层」有明确的图层语义。
- **UI 跨舞台残留**：正因为 `scene` 不清空 `ui`，如果上一舞台结束时还留着地点标签、章节卡，它会在下一个舞台继续存在。文档确认 `scene` 的 Python 等价是 `renpy.scene(layer=...)`，因此每个舞台开头、`scene` 之前额外生成：

  ```renpy
  $ renpy.scene("ui")
  ```

  清空 `ui` 图层。预览引擎按舞台独立渲染，天然没有跨舞台残留，与此语义一致。
- **入场动画**：使用 ATL 插值。例如从左侧滑入：

  ```renpy
  show expression "sprites/akari_smile.svg" as sprite_akari zorder 20:
      xanchor 0.5
      yanchor 0.5
      xpos 0.57
      ypos 0.72
      zoom 0.86
      alpha 0
      easein 0.7 xpos 0.69 ypos 0.72 alpha 1
  ```

  位置以「屏幕中心百分比」存储，编译器再转换为 `xpos/ypos + anchor 0.5`；归一化坐标使不同舞台和画布拖拽保持一致。
- **图层顺序**（预览）：`.stage-camera`（背景 + master 立绘）→ `.stage-ui-layer`（UI，不受 camera 影响）→ 黑边 / screen 类特效 → 安全框 → ADV / NVL / 分支面板 → 闪白。与 Ren'Py 的 master → ui（自定义层）→ screens 顺序对应。

**取舍**

- 立绘使用原始像素尺寸 × `scale` 作为显示尺寸（Ren'Py 的 `zoom` 语义），因此 800×1200 的立绘缩放到 0.86 即 688×1032。
- `scene` 语句不带 `with` 子句，而是下一行 `with <transition>`；与文档示例 `scene bg washington` + `with dissolve` 一致。
- 透明 PNG/SVG 的原点、裁剪与 oversampling 由素材本身决定，StageLab 不做自动裁边。
- 背景中途切换只支持内置转场；更复杂的 `ImageDissolve` 等可在手写脚本里追加。

---

## 4. ATL / Transform / 镜头特效

**读到的关键事实**（[Transforms](https://www.renpy.org/doc/html/transforms.html)、[Transform Properties](https://www.renpy.org/doc/html/transform_properties.html)）

- `transform name(参数):` 定义可复用的 ATL 变换；`show ... at transform_name` 应用；`camera [layer] at transform` 将变换应用到整个图层（默认 master）。
- ATL 语句按顺序执行；`pause <duration>` 暂停；`linear/ease/easein/easeout ... <properties>` 在时长内插值；`repeat` 循环；`parallel` 并行；`block` 分组；`on show/hide` 处理事件；`animation` 使用 animation 时间基准。
- 变换属性包括 `xpos/ypos/xanchor/yanchor/xalign/yalign/zoom/xzoom/yzoom/alpha/rotate/xoffset/yoffset/blur` 等；`blur` 官方示例为 `show layer master: blur 10`。
- 插值中的时长与属性值都支持表达式（如 `linear (duration / 2) rotate 360.0`）。

**StageLab 的实现**

- 立绘入场动画内联在 `show` 的 ATL 块里（便于阅读与代码预览）。
- `stage_transforms.rpy` 提供三个参数化变换：

  ```renpy
  transform fx_shake(duration=0.45, strength=16.0):
      xoffset 0 yoffset 0
      linear (duration * 0.12) xoffset strength yoffset (-strength * 0.35)
      linear (duration * 0.24) xoffset (-strength) yoffset (strength * 0.3)
      linear (duration * 0.28) xoffset (strength * 0.65) yoffset (-strength * 0.22)
      linear (duration * 0.24) xoffset (-strength * 0.35) yoffset (strength * 0.12)
      linear (duration * 0.12) xoffset 0 yoffset 0

  transform fx_zoom(duration=1.0, strength=0.05):
      xalign 0.5 yalign 0.5
      zoom 1.0
      linear (duration * 0.45) zoom (1.0 + strength)
      linear (duration * 0.55) zoom 1.0

  transform fx_blur(duration=0.7, strength=8.0):
      blur 0.0
      linear (duration * 0.35) blur strength
      linear (duration * 0.65) blur 0.0
  ```

- 事件编译为 `camera at fx_shake(duration, strength)` / `fx_zoom` / `fx_blur`。强度映射：
  - 震动：`strength = 32 × intensity`（px，1920 设计空间）；
  - 推拉：`strength = 0.14 × intensity`（最大推近 14%）；
  - 模糊：`strength = 14 × intensity`（像素）。
- 预览引擎用分段线性函数按同样的关键帧重建震动 / 推拉 / 模糊，并叠加到 `.stage-camera` 上，因此拖动时间轴时能与脚本动画相位大致对齐。
- 闪白与黑边不使用 `camera`，而用 screen + ATL + timer（避免占用 camera 状态）。

**取舍**

- 同一时刻只应存在一个 camera 特效；多个重叠会互相覆盖。体检用 `camera-overlap` 警告，并建议错开或合并（例如用「闪白」代替震动 + 模糊同时发生）。预览为了「导演检查」会叠加多个 camera 效果，这与 Ren'Py 实际不同，需要按提示避免重叠。
- 缩放以 master 层的中心为基准，预览用 `scale()`、`transform-origin: center` 与 ATL 的 `xalign/yalign 0.5 + zoom` 对应；镜头震动不作用于 UI / screens。
- 未实现 `show layer` 与多段关键帧；立绘单段入场动画足够覆盖常规 galgame 演出，复杂需求可直接写入手写脚本。

---

## 5. 转场

**读到的关键事实**（[Transitions](https://www.renpy.org/doc/html/transitions.html)）

- 预定义转场：`dissolve`（0.5s）、`fade`（0.5s 变黑 + 0.5s 变亮）、`pixellate`、`move`、`ease` 系列、`vpunch` / `hpunch`（屏幕震动 0.25s）、`blinds`、`squares`、`wipeleft/right`、`slide*`、`push*`、`irisin/out` 等。
- `with` 语句触发 interaction；`with None` 用于合批，让后续多个 show/hide 共享下一次转场。
- `show/scene/hide` 支持行尾 `with` 子句，等价于 `with None` + 语句 + `with transition`。
- `Fade(out, hold, in, color=...)`、`Dissolve(time)` 等是函数式转场，可以存成 `define` 变量复用。

**StageLab 的实现**

- 每个舞台有开场转场（`with <transition>`）；每个 hide 与中途背景切换事件可选转场（`with <transition>`）；选择项包括 `none / dissolve / fade / pixellate / move / vpunch / hpunch / blinds / squares / wipeleft / wiperight`。
- 预览对溶解 / 擦除 / 淡出到黑做了近似：背景切换阶段保存上一张背景，按 `transitionDuration` 做交叉淡化或 clip-path 擦除；`fade` 使用黑色遮罩近似；hide 直接消失（预览不模拟 hide 的具体转场）。
- 未在 UI 中列出 `slide*`、`push*`、`irisin/out`，但手写脚本可以直接使用；`author_note.rpy` 演示了 `define stage_slow_fade = Fade(0.8, 0.3, 0.8)`。

**取舍**：`show ... with` 的子句在某些场景下会与待处理的显示操作合并，StageLab 统一使用 `scene ...` 后另起 `with`、`hide ...` 后另起 `with`，更直观并与文档示例一致。

---

## 6. 音频

**读到的关键事实**（[Audio](https://www.renpy.org/doc/html/audio.html)）

- 默认普通通道：`music`（BGM）、`sound`（音效）；普通通道一次只播放一个文件；`audio` 通道可同时播放多个；`voice` 为语音通道。
- `play music "file" fadeout 1.0 fadein 1.0 loop volume 0.7`；`queue` 排队；`stop music fadeout 1.0`；`if_changed` 避免重播；`<from 5 to 15.5>`、`<loop 6.333>` 片段播放；`<silence 3.0>` 静音延时。
- 音频搜索顺序：`game/` → `game/audio/`；`game/audio/` 下的文件会自动进入 audio namespace（变量名由文件名推导）；其它路径可用 `define audio.xxx = "..."`。
- 支持的格式：Opus、Ogg Vorbis、MP3、MP2、FLAC、16-bit PCM WAV。
- 音量链：main mixer × channel mixer × channel volume × track `volume` × filename `<volume ...>`。

**StageLab 的实现**

- BGM 事件 → `play music "bgm/..." fadeout F fadein I loop|noloop volume V`；停止事件 → `stop music fadeout F`。
- SFX 事件 → `play sound "sfx/..." volume V`（循环时加 `loop`）；停止 → `stop sound fadeout ...`。
- 路径以 `game/` 为根（`bgm/after_school.wav`、`sfx/chime.wav`），与导出 ZIP 的目录一一对应；不依赖 audio namespace，避免文件名大小写/空格带来的命名问题。
- 时间轴上 BGM 片段从播放事件持续到下一个 BGM 事件或舞台结束；SFX 片段按素材 / 事件时长排布。预览的 `usePreviewAudio` 用 HTMLAudio 按播放头偏移同步循环 BGM，并在播放头跨过 SFX 起点时触发音效；拖动时间轴不会误触发 SFX。
- 演示音频由 Python 合成：两首 16s / 21.8s 的 BGM 循环 + 风铃、远雷、心跳、转场风切四个音效，32kHz 单声道 16-bit WAV（Ren'Py 支持 WAV）。

**取舍**

- 使用 `sound` 通道（符合 Ren'Py 默认），因此同一时刻重叠的两个 SFX 会互相打断；体检对「同一时间多个 SFX」未做强校验，但帮助与 README 说明了这一点，需要重叠时建议错开或手写 `play audio` / 自定义通道。
- BGM 切歌会中断旧曲并按 `fadeout` 淡出，新曲按 `fadein` 淡入；预览不做渐入渐出音量包络（仅在切歌时直接播放），用于节奏检查足够。
- 使用的是简单文件名而非 audio namespace，方便用户直接看出导出路径；如果想要 `<loop 6.333>` 这类局部循环，可在手写脚本中替换。

---

## 7. 菜单与分支

**读到的关键事实**（[In-Game Menus](https://www.renpy.org/doc/html/menus.html)）

- `menu:` 块内可先有一条 say 语句作为提示，随后是至少一个选项；选项是字符串加冒号 + 缩进块；块内可执行任意脚本语句（包括 `$` 与 `jump`）。
- 选项可带 `if` 条件：`"Fly above." if drank_tea:`；条件不满足的选项不显示（除非 `config.menu_include_disabled`）。
- 菜单支持参数：`menu (nvl=True):` 用于 NVL 风格菜单；普通菜单保持 `menu:`。

**StageLab 的实现**

- `choice` 事件包含提示语、NVL 菜单开关与选项列表；选项包含文本、显示条件表达式、目标舞台与变量操作列表。
- 编译器 `compileChoice`：

  ```renpy
  menu:
      "要怎么做？"
      "和明里一起上天台":
          $ affection_akari += 2
          $ route_akari = True
          jump stage_rooftop_night
      "去旧校舍找雫" if affection_shizuku >= 3:
          $ affection_shizuku += 2
          $ route_shizuku = True
          jump stage_rain_street
  return
  ```

  每个选项以 `jump` 跳到目标舞台 label（而不是嵌套块）；选项没有目标时落入菜单后的语句，最终落到舞台末尾的默认后继 / `return`。菜单后的 `return` 在所有分支都有 `jump` 时是不可达的兜底。
- 条件表达式由自研的安全表达式求值器 `src/lib/expr.ts` 解释（支持数字、字符串、bool、变量、算术、比较、`and/or/not`、括号、`in` 与少量白名单函数）；**不执行任意 Python**，避免在浏览器中引入执行风险。支持语法错误提示；预览与体检都调用同一个求值器，保持行为一致。
- 选项变量操作支持 `set / add / sub / toggle`；bool 默认 `toggle / set`，数字默认 `add`。变量来自变量管理器。
- 预览中，播放头到达选项起点自动暂停；分支面板只显示满足条件的选项；点击选项会对当前变量快照应用操作并跳转到目标舞台继续播放，方便验收路线与好感度变化。
- 路线图的连线器直接读取这些目标：默认后继（`nextStageId`）用灰色实线，选项跳转用彩色虚线；可以在节点端口拖拽修改默认后继，也可以在侧栏或舞台检查器里修改目标。

**取舍**：条件表达式是 Python 的子集，不支持函数调用（除白名单）与属性访问；如果确实需要复杂 Python 条件，可以直接接管 `script.rpy` 覆盖并在导出后手动维护。体检会检查语法与目标引用，但不会检测变量运行时的越界等语义问题。

---

## 8. 界面语言 / Screen（用于特效）

**读到的关键事实**（[Screens and Screen Language](https://www.renpy.org/doc/html/screens.html)、[Screen Actions](https://www.renpy.org/doc/html/screen_actions.html)）

- `screen name(args):` 用声明式语句构建界面；`add` 添加 displayable；`timer <delay> action <action>` 定时执行 action；`Hide("screen_name")` 隐藏 screen；`Solid(color)` 是纯色 displayable。
- 语句可带 `at <transform>` 应用变换；screen 上的参数可以是 Python 表达式（如 `config.screen_width`）。
- `show screen name(args)` 显示 screen；多次显示同名 screen 会替换。

**StageLab 的实现**（`stage_effects.rpy`）

```renpy
screen fx_flash(duration=0.4, peak=0.8, color="#ffffff"):
    add Solid(color) at fx_flash_alpha(duration, peak)
    timer duration action Hide("fx_flash")

screen fx_letterbox(duration=2.0, height=0.1):
    add Solid("#000000") at fx_bar_fade(duration) xysize (config.screen_width, int(config.screen_height * height)) xpos 0 ypos 0
    add Solid("#000000") at fx_bar_fade(duration) xysize (config.screen_width, int(config.screen_height * height)) xpos 0 yalign 1.0
    timer duration action Hide("fx_letterbox")
```

- 闪白由 `show screen fx_flash(duration=..., peak=..., color="#ffffff")` 触发；`peak = intensity`，`fx_flash_alpha` 从 `peak` 线性淡出到 0，`timer` 到点 `Hide("fx_flash")`。
- 黑边由 `show screen fx_letterbox(duration=..., height=0.04 + 0.1*intensity)` 触发；上下两个黑色 `Solid` 分别固定在顶部与底部，由 `fx_bar_fade` 在 0.25s 内淡入、保持、0.45s 淡出；`height` 是单侧高度占屏幕比例。
- 两者都在 `screens` 层，不占用 camera；预览在对应时间区间内计算与 ATL 等价的 alpha / 高度并叠加渲染。

**取舍**：`fx_flash` 使用同名 screen，同一时刻只应有一个闪白（使用不同时长的连续闪白会由后一个替换前一个）；`fx_letterbox` 同理。这符合常规演出；如需叠加多个独立闪白，可扩展为带唯一 tag 的 screen 名。

---

## 9. Web / HTML5

**读到的关键事实**（[Web / HTML5](https://www.renpy.org/doc/html/web.html)）

- Ren'Py 支持把项目发布为 Web / HTML5 版本（基于 WebAssembly / Ren'Py web 构建）；音频格式要求受浏览器支持情况影响，可用 `config.webaudio_required_types` 调整；建议避免依赖本地文件系统能力等。
- Ren'Py 的命令行与 Launcher 提供 Web 构建入口（具体以当前 SDK 的 Launcher / `renpy.sh web` 等为准）。

**StageLab 的实现**

- 编辑器本身是纯前端 Web 应用（React + Vite + TypeScript），构建产物在 `dist/`，可托管在任意静态服务器。
- 导出的 Ren'Py 工程可在 Ren'Py 8.x 的 Launcher 中构建为 Web 版发布；`README` 的限定说明提醒：图片格式（SVG 兼容性）、音频格式（浏览器支持）、资源路径大小写等需在真机 / 浏览器里验证。演示音频选择 WAV / 兼容格式。
- 浏览器预览引擎不依赖 Ren'Py 的 Web 运行时，因此 StageLab 可在没有安装 Ren'Py 的机器上运行；代价是它不执行真实的 `.rpy`（见「已知边界」）。

---

## 10. 设计推导：时间轴如何变成脚本

1. **舞台是 label，事件是语句**：每个舞台输出一个 `label <stage.label>:`；`label start` 跳到 `startStageId`。
2. **事件按 `start` 升序线性化**：同一时刻按添加顺序。导出注释会说明这一点。
3. **对白的「时长」是导演时间**：Ren'Py 的 say 会等待玩家点击，因此时间轴上的 duration 只用于排布、自动预览与 NVL 节奏；实际游戏中点击速度决定。
4. **并行演出靠 ATL / screen / camera 实现**：立绘入场、闪白、黑边、镜头震动 / 推拉 / 模糊在 Ren'Py 中由 ATL、screen+timer、camera 在后续对白显示期间继续运行；因此导出的脚本虽然按时间线性排列，仍然能获得并行演出的效果。这也是时间轴适合做「导演台」的原因。
5. **需要时序对齐的镜头特效不要重叠**；`camera` 同时只能承载一个主变换（见上）。
6. **分支跳转优先**：选项里的 `jump` 是路线的主要表达；舞台末尾的默认 `jump` / `return` 是兜底。路线图与选择事件共用同一份数据。
7. **UI 图层生命周期**：每个舞台开头 `$ renpy.scene("ui")` 清空 UI 图层，舞台内用 `hide ... onlayer ui` 主动退场；这样章节卡、地点标签不会跨舞台串场。
8. **覆盖与手写**：自动生成的 7 个文件是「编译产物」；用户可在脚本页直接输入接管为手动覆盖（导出使用覆盖内容），或新建手写 `.rpy` 文件。它们都是工程的一等文件，可单独下载 / 复制 / 删除。
9. **按钮是舞台级 screen，不是时间轴事件**：按钮 screen 位于 screens 层 `zorder 150`，切换舞台时由 `script.rpy` 先 `hide screen` 全部 StageLab 按钮 screen 再 `show screen` 当前舞台的；`hide screen` 对未显示的 screen 是空操作（Screen Language · Hide Screen）。成就 / 自定义功能 screen 由 `Show(...)` 打开，存档 / 读档 / 设置调用 `ShowMenu(...)`。
10. **按钮背景用 SVG + Frame 9-slice**：Ren'Py 8.x 支持 SVG 子集作为图像，`Frame(image, left, top)` 可缩放并保持边框；界面元素可以选择 SVG 以在缩放时保持清晰。生成器为每个按钮写出 96×96 的 idle / hover SVG，边框宽度覆盖圆角与描边。SVG 不支持文字与部分特性，因此按钮文字由 screen 的 `text` 渲染，而不是画进 SVG。
11. **成就条件的求值**：StageLab 在浏览器用安全表达式子集校验成就条件；导出后在 `stage_ui.rpy` 的 `stagelab_achievements_check()` 中，于每次 interaction 开始时用 Python `eval(condition)` 读取当前 store 变量（异常则跳过、保持未解锁），首次满足时 `achievement.grant` + `achievement.sync()`；解锁后用 `achievement.has` 保持，不因变量回落撤销。成就浏览 screen 只读 `achievement.has`，不再在打开时重新求值。这是把「数据驱动」与「Ren'Py 原生 store 变量」连接起来的最小方案，代价是目标项目中变量名拼写错误只能在运行 / Lint 时发现；真实 Ren'Py / Steam 行为尚未在本环境验证。
12. **手机写作 App 的导入产物是普通舞台 / 脚本**：`【场景】`成为普通 `label stage_writer*`；对白、旁白与 `menu` 都是现有生成器逻辑，没有新增 Ren'Py 语法。占位背景写成 `bg/writer_placeholder*.svg`（不含文字的 SVG 子集）；灵感便签保存为全 `#` 注释的 `writer_notes.rpy` 手写文件，Ren'Py 会忽略。真正需要在 Ren'Py 中验收的是导入后的 label / 对白 / 选项链路与占位 SVG 的加载。

---

## 11. 开场 Logo、菜单与多套 UI（启动流程、主菜单覆盖与 Screen 动作）

**读到的关键事实**

- **特殊标签 `label splashscreen`**：Ren'Py 在启动时、显示主菜单之前自动调用 `label splashscreen`；它执行完后进入正常的启动 / 主菜单流程。常见的 `label` 特殊标签还有 `start`、`before_main_menu`、`after_load` 等（[Labels & Control Flow](https://www.renpy.org/doc/html/label.html)）。
- **`renpy.pause(delay, hard=...)`**：等待 `delay` 秒；默认情况下玩家点击 / 推进可以提前结束；`hard=True` 时无法被点击跳过（[Other Functions](https://www.renpy.org/doc/html/other.html)）。
- **特殊 screen `main_menu`**：Ren'Py 的默认 GUI 在 `screens.rpy` 中定义 `screen main_menu()`；`tag menu` 让 screen 作为菜单 screen 使用。主菜单是 Ren'Py 的一个显示阶段，可以用同名 screen 替换（[Screens and Screen Language](https://www.renpy.org/doc/html/screens.html)）。
- **Screen Language**：`screen` 内可用 `add`（displayable）、`text`、`button`、`textbutton`、`use`、`if / elif / else`、`for`、`key` 与 `modal` / `zorder` / `tag` 等属性；`use` 复用另一个 screen；`if` 条件在显示 / 刷新 screen 时按 Python store 求值。`modal True` 阻止下层 displayable / screen 被聚焦或点击；`zorder` 决定 screen 在层内的绘制顺序（[Screens and Screen Language](https://www.renpy.org/doc/html/screens.html)）。
- **`key` 语句与 `game_menu` 键位**：screen 内可以用 `key "<键名>" action <动作>` 为指定按键绑定动作；`game_menu` 是 Ren'Py 的键位名，默认键位中对应 Esc 与鼠标右键（以目标项目的键位配置为准）。在浮层 screen 内写 `key "game_menu" action Hide("入口 screen")`，可以在浮层显示时让 Esc / 右键关闭浮层，而不是落到默认的打开游戏菜单行为（[Screens and Screen Language](https://www.renpy.org/doc/html/screens.html)、[Keymap](https://www.renpy.org/doc/html/keymap.html)）。
- **Screen Actions**：`Show("screen")` 显示 screen、`Hide("screen")` 隐藏 screen、`ShowMenu("screen")` 打开菜单 screen、`Start()` 开始游戏、`MainMenu(confirm=True)` 返回主菜单（可选确认）、`Quit(confirm=True)` 退出（可选确认）、`Jump("label")` 跳转到 label。它们是 Ren'Py 自带的 Action，不必自己实现（[Screen Actions](https://www.renpy.org/doc/html/screen_actions.html)）。
- **`Preference(name, value)`**：Ren'Py 的偏好动作，如显示模式 `Preference("display", "window" / "fullscreen")`、跳过模式 `Preference("skip", "seen" / "all")`、转场开关 `Preference("transitions", "all" / "none")`；音量、文字速度、自动前进等完整偏好由自带的 `preferences` screen / `ShowMenu("preferences")` 提供（[Screen Actions](https://www.renpy.org/doc/html/screen_actions.html)、[Preferences](https://www.renpy.org/doc/html/preferences.html)）。
- **`show screen` / `hide screen` 与 `Show` / `Hide`**：`show screen name` 是脚本语句，`Show("name")` / `Hide("name")` 是 screen / 按钮动作；`Show` 多用于在交互中叠加 screen，`show screen` 更适合写在 label 中的固定流程。`hide screen` 对未显示的 screen 是空操作。
- **依赖默认 GUI**：`ShowMenu("save" / "load" / "preferences")` 依赖目标项目默认 `screens.rpy` 中定义的 `save` / `load` / `preferences` screen；新建 Ren'Py 项目默认具备，改写过 GUI 的项目可能没有。
- **图片与文本**：`add "文件路径"` 显示图片（displayable），`xalign` / `yalign` 是位置属性；`add Solid("#rrggbbaa")` 可绘制带 alpha 的纯色层；`Frame(image, left, top)` 做 9-slice 拉伸，适合按钮背景（[Displayables](https://www.renpy.org/doc/html/displayables.html)）。screen 的 `text` 默认使用项目 GUI 字体。
- 以上依据为 Ren'Py 8.6.3 官方英文文档；中文文档站无法稳定自动抓取（见文首），术语以官方英文 + 常见中文译名并列。

**StageLab 的实现**

- 开场：`opening.logos` 每个 Logo 生成 `screen stagelab_splash_logo_N()`（`add Solid(背景色)`、可选 `add "<image fileName>" xalign 0.5 yalign 0.38`、标题 / 副标题 / 提示文字）；`label splashscreen` 逐个 `show screen` → `$ renpy.pause(duration)`（`allowSkip` 关闭时 `hard=True`）→ `hide screen`，全部结束后 `return`。`fade > 0` 时 `show` / `hide` 带 `with Dissolve(fade)`；没有 Logo 时不生成该 label，目标工程原有开场不受影响。
- 菜单：每套 UI 的四类菜单各一个内容 screen `stagelab_menu_<kind>_<setSlug>`；入口 `main_menu`（`tag menu`）、`stagelab_menu_settings`（`modal True`、`zorder 230`、`key "game_menu" action Hide("stagelab_menu_settings")`）、`stagelab_menu_ingame` / `stagelab_menu_pause`（`modal True`、`zorder 220`、各自的 `key "game_menu" action Hide("入口 screen")`）。多套 UI 时入口先按活动 UI 变量 `stagelab_active_ui_set` 的 `if / elif` + `use` 选择套件，活动 UI 为空时才按备用 `condition` / 默认套件；单套 UI 保持直接 `use`。开始菜单不绑定 `key "game_menu"`。
- 菜单按钮的动作直接使用上述内置 Action：`Start()`、`ShowMenu("load" / "save" / "preferences")`、`Show("stagelab_menu_settings")`、`Hide("入口 screen")`、`MainMenu(confirm=True)`、`Quit(confirm=True)`、6 个 `Preference(...)`、功能对应的动作与自定义 `Show` / `ShowMenu` / `Jump`。浮层中的 `close_menu` 生成 `Hide`；6 个 `pref_*` 直接输出（保持设置浮层）；其余会离开浮层的动作（**包括从游戏进行中 / 暂停菜单打开设置的 `open_settings`**）生成 `[Hide("入口 screen"), 动作]`：当前菜单先隐藏，关闭设置后直接回到游戏。开始菜单内的动作直接输出（从开始菜单打开设置为 `Show("stagelab_menu_settings")`，叠在主菜单上，关闭后回到主菜单）。
- 菜单入口与舞台按钮分离：入口菜单不会自动打开，游戏进行中 / 暂停菜单由「界面」页的 `ingame_menu` / `pause_menu` 功能（功能名「游戏内菜单入口」/「暂停菜单入口」）+ 舞台按钮 `Show("stagelab_menu_*")` 触发；设置菜单可由 `open_settings` 或 `settings_menu` 功能（「设置菜单入口」）触发。StageLab 没有生成用来**打开**浮层的按键；`key "game_menu"` 只在浮层显示时用于关闭它。

**取舍 / 已知限制**

- 覆盖 `screen main_menu()` 是最直接的「自定义开始菜单」方案，但它会替换目标项目 `screens.rpy` 中的默认主菜单（连同默认的存档列表、语言切换等），需要自行用 `load` / `preferences` 等按钮补回；本环境未在 Ren'Py 实机确认 `screen main_menu` 重定义与加载顺序（官方允许 screen 重定义，但以 Lint / 实机为准）。
- 同理，`label splashscreen` 是全局单例；StageLab 不尝试与目标项目已有 splashscreen 自动合并或在无 Logo 时删除旧 label，而是明确提示用户处理冲突。
- 浮层方案用 `modal True` + `zorder` 实现；`zorder` 只用于区分设置（230）与游戏进行中 / 暂停（220），正常流程不会同时显示两个 StageLab 浮层：从进行中 / 暂停菜单打开设置会先隐藏当前菜单。浮层不修改 Ren'Py 的 `_game_menu_screen` 或打开菜单的按键映射；`key "game_menu"` 只拦截浮层显示时的 Esc / 右键并关闭浮层，没有浮层时的行为仍按目标项目 / Ren'Py 键位。该 `key` 行为依赖 Ren'Py 的 `game_menu` 键位与 screen `key` 语义，需要实机确认。需要「Esc 直接打开自定义暂停菜单」「音频自动暂停」等行为时仍需在目标项目中扩展生成脚本。
- `Preference(...)` 按钮只生成「设置某个偏好」的动作，不会展示当前值 / 选中态；也没有生成 `SetField` 等更复杂的偏好控制。音量、文字速度等完整偏好交给 `ShowMenu("preferences")`。
- UI 套件备用条件与按钮可见条件在 Ren'Py screen 中用 Python 表达式直接求值；StageLab 的校验只使用变量初值（未声明变量按 falsy）。变量必须由 `stage_variables.rpy` 或目标项目声明，否则运行时可能出错。游戏进行中的活动 UI 由 `default stagelab_active_ui_set` 保存（`label start` 初始化为第一套 slug，时间轴 `ui_switch` 赋值），随存档 / 回滚保存；备用条件只在活动 UI 为空时生效。Screen 条件在显示 / 刷新时求值，但 `$` 赋值后当前已显示 screen 的重绘时机、存档 / 回滚与 `main_menu` 场景行为仍需真实 Ren'Py 验证。
- 开场与菜单 screen 都假设目标分辨率约为 1920×1080；Logo / 菜单背景按原始像素尺寸显示，不会自动缩放。菜单背景、标题 / 副标题位置按 1920×1080 设计坐标写死为像素值；在其它分辨率下位置比例会偏移，需要自行调整。对话 / NVL 界面页同样按 1920×1080 设计坐标与设计像素基础尺寸生成 `xpos` / `ypos` / `xysize`，图像九宫格边距 0–96px。
- 同其它 screen 一样，`Frame("ui/generated/*.svg", n, n)` 菜单按钮背景、`Preference(...)` 等动作与 `key "game_menu"` 的键位行为**未在 Ren'Py SDK 实机验证**；时间轴 UI 切换依赖的 `default stagelab_active_ui_set`、screen 条件求值与 `$` 赋值的重绘 / 存档行为同样未实机验证；完整清单见 [menus-and-splash-guide.md](menus-and-splash-guide.md)。

## 12. Ren'Py CLI 与本机开发对接

**读到的关键事实**（官方 CLI 文档：<https://www.renpy.org/doc/html/cli.html>）

- Ren'Py SDK 的命令行入口随平台不同：Windows 使用 `renpy.exe`，macOS / Linux 使用 `renpy.sh`；SDK 目录同时包含 `renpy/` 库与 `renpy.py` 等文件。CLI 的一般形式是 `<SDK 可执行文件> <工程目录> <命令> [参数…]`，常见命令有 `run`（运行工程）、`lint`（检查脚本）等。
- `lint` 可以接收一个报告文件名参数，把检查结果写入该文件；`--error-code` 让 Ren'Py 在 Lint 发现错误时返回非零退出码。StageLab 使用 `<exe> "<project>" lint "<reportFile>" --error-code`，工作目录设为 SDK 根目录。
- `run` 启动工程；StageLab 用 detached 方式启动它，不等待退出。
- Ren'Py 的官方文档也建议用 Launcher 的「检查脚本（Lint）」做检查，Launcher 本质上调用同一 CLI / lint 机制。
- 自动化环境没有安装真实 SDK，无法在本环境核对当前 SDK 版本对 `lint <报告文件> --error-code` 的参数顺序、`--error-code` 支持情况、退出码与 stdout / stderr 行为；`npm run check:renpy` 用 fake 可执行文件覆盖了调用协议，真实 CLI 行为仍需按 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md) 验收。

**StageLab 的实现**

- 本地启动器 `scripts/serve.mjs` 只使用 Node 内置模块：通过 `inspectRenpySdk` / `inspectRenpyProject` 检测 SDK 与工程；通过 Node `spawn` 执行 SDK 的 `lint` / `run` / `--version`；通过配置文件 `~/.stagelab/renpy-link.json` 保存 `sdkPath` / `projectPath` / `lastSync`（可用 `STAGELAB_CONFIG_DIR` 覆盖目录）。
- 同步工作由浏览器端 `src/lib/renpyLink.ts` 生成计划（`getEffectiveScriptFiles` + 生成 SVG + 素材），服务端只负责按路径 / 扩展名 / 大小 / 核心保护校验和原子写入；每次覆盖前可选备份到目标工程 `.stagelab-backup/<batchId>/`；不写 `RENPY_EXPORT_README.md`，不删除目标工程中的其它文件。
- Lint：先删除旧报告文件，以 `<sdk.executable> <project> lint <last-lint.txt> --error-code` 运行（`runCapture`，cwd SDK），读取报告文本并优先显示；报告为空时回退到捕获的 stdout / stderr，再回退到提示文本。这样处理的原因是 Windows 上 GUI 子系统的 `renpy.exe` 可能不把控制台输出接到管道，而报告文件更可靠；但该假设尚未在真实 Windows SDK 上验证。
- 启动：`spawnDetachedProcess` 运行 `<sdk.executable> <project> run`，返回 pid 后不跟踪 / 不终止；停止本地服务不会关闭游戏。Lint 通过 `renpyLintRunning` 限制为同一时间一个；超时默认 120 秒（`STAGELAB_RENPY_LINT_TIMEOUT_MS`，最小 5000）、输出上限约 400 KB。
- 安全：`/api/renpy/*` 与既有 API 一样使用会话令牌、同源检查，仅在本地启动器、非 LAN、终端启用时可用；同步只写目标工程 `game/` 下允许扩展名与白名单相对路径，拒绝 `screens.rpy` / `options.rpy` / `gui.rpy`；CLI 只调用配置中检测到的 SDK 与固定三种用途（`--version` / `lint` / `run`），不执行用户输入的任意命令。

**取舍 / 已知限制**

- 选择直接调用官方 CLI 而不是把 Ren'Py 的 Python 运行时嵌入 Node / 浏览器：CLI 是 Ren'Py 的公开入口、实现简单、与用户手动在终端执行一致；代价是依赖 SDK 版本对参数 / 退出码的支持，且无法拿到更细的结构化诊断。
- 报告文件路径固定在配置目录（`last-lint.txt`），多次 Lint 只保留最近一次报告；需要保留历史请在终端手动指定报告文件或自行复制。
- Lint 与启动是「直接对目标工程操作」：不做额外同步与清理，需要用户自己先同步最新 StageLab 内容；不管理已启动的游戏进程，不自动关闭旧窗口，也不做文件监视 / 热重载。
- 真实 SDK 的 CLI 退出码、`--error-code` 支持、报告文件名参数顺序、stdout 捕获、`renpy.sh` 权限与 `run` 启动窗口均**未在本环境实机验证**；fake SDK 仅模拟调用协议。这是本功能当前最大的未验证边界。
- 官方 CLI 文档在本次更新时未重新抓取（本环境网络受限），以上 CLI 事实来自项目实现与既有官方文档阅读笔记；请以目标 Ren'Py 版本的实际 `--help` / 官方 CLI 页面为准。

## 13. Steam 成就（`achievement` 模块与 Steamworks）

**官方文档 / API 事实（按 Ren'Py 8.x 与 Steamworks 文档整理；本环境未安装真实 SDK / Steam，未在线重新抓取页面）**

- Ren'Py 内置 `achievement` 模块用于本地 / Steam 成就：`achievement.register(name, steam=None)` 注册成就（`steam=` 指定 Steamworks 后台的 API 名称，本地名与 Steam 名称可以不同）、`achievement.grant(name)` 解锁、`achievement.has(name)` 查询、`achievement.sync()` 与 Steam 后端同步；本地解锁状态写入 `persistent`。官方文档中这些 API 位于「Achievement」/「Other Functions」相关章节；`achievement` 也可与 Steam Support 配合自动同步（具体签名与行为以目标 Ren'Py 版本为准）。
- Ren'Py 的 **Steam Support** 是需要单独安装的库：Ren'Py Launcher → **preferences → Install libraries** → 安装 Steam Support；游戏需通过 Steam 客户端启动，Steam 后端才会启用。`config.steam_appid` 声明 Steamworks 应用 App ID（通常写在 `options.rpy`；StageLab 把它写进 `stage_ui.rpy` 时需避免与目标 `options.rpy` 重复定义）。
- `config.start_interact_callbacks` 是 Ren'Py 配置的回调列表，交互（interaction）开始时调用其中函数（官方 `config` 文档的 start_interact_callbacks）；StageLab 用它把成就条件检查放到每次 interaction 开始。
- Steamworks 成就：在 Steamworks 后台创建时定义一个**唯一的 API 名称**（发布后不可修改，区分大小写；常见约定大写 `ACH_` 前缀）；名称、描述、图标在后台维护。图标通常要求方形 PNG / JPG，推荐 256×256、最小 64×64（以 Steamworks 后台当前要求为准）；Steamworks 可基于已达成图标生成未达成灰度图；Steam 的「稀有」展示由 Valve 根据全球解锁率自动判定，**游戏 API 不能强制设置**。Steamworks 的 Bulk Import 使用其自己的 CSV + 图标格式，并非任意的 JSON 清单。
- 本环境没有安装真实 Ren'Py SDK / Steam 客户端，也未重新抓取对应官方页面；以上事实来自项目实现与既有官方文档阅读笔记；**真实 `achievement.*`、Steam Support 同步、`config.steam_appid` 与 Steamworks 后台行为均未验证**。

**StageLab 的实现**

- `AchievementDef` 保存 `steamApiName / rare / iconAssetId`；`Project.steam.appId` 保存 App ID。`src/lib/steamAchievements.ts` 提供 API 名称推导 / 校验 / 唯一命名、App ID 校验、图标规格提示、成就收集、就绪度与清单构建；由成就页与校验器 / 编译器 / 导出器共用。
- 合法且非空的 App ID 在 `stage_ui.rpy` 头部生成 `define config.steam_appid = <数字>`；该 define 只在 App ID 合法时生成，空 / 非法不生成；目标 `options.rpy` 若已有定义只保留一处。
- 成就浏览 screen 的 `_data` 每行含 `steam / rare / icon`，`_rows()` 读取 `achievement.has`；有图标以 56×56 显示，否则 ★/☆；`rare` 时标题追加 `  ·  稀有`。screen 不再在打开时重新求值条件。
- 全局 `stagelab_achievement_entries` 与 `stagelab_achievements_check()` 在每次 interaction 开始通过 `config.start_interact_callbacks` 检查：空条件视为始终解锁；非空条件 `eval`，异常跳过（保持未解锁）；`achievement.has` 为真跳过；否则 `achievement.grant`；有变化才 `achievement.sync()`；解锁后不因变量回落撤销；注册循环使用 `achievement.register(id, steam=safeSteamApiName)`（非法 API 名称回退推导值，校验器报 error）。全部成就库共用注册表与回调。
- 页面 / ZIP 根目录的 `STEAM_ACHIEVEMENTS.json` 是对照清单（API 名称、名称、描述、rare、icon、hint、condition、localId），由 `buildSteamAchievementManifest` 生成；ZIP 在 ≥1 个成就或 App ID 非空时包含；直接 Ren'Py 对接同步只写 `game/`，不写清单 / README。

**取舍 / 已知限制**

- 选择 Ren'Py 内置 `achievement` 模块 + `config.start_interact_callbacks`，而不是调用 Steamworks Web / Admin API：无需凭据、不联网、可在无 Steam 时本地工作，Steam 启用后由 Ren'Py 自动同步；代价是依赖 Ren'Py 8.x 的 `achievement` / Steam Support 行为，且 Steamworks 后台配置必须手工保持一致。
- 条件只在 interaction 开始时求值：一次 interaction 内部的临时变量变化可能观察不到；解锁后本地 persistent 保留、不撤销；这适合路线 / 结局类里程碑成就。
- `rare` 只是 StageLab / 清单字段，不是 Steam API 参数；Steam 稀有展示由全球解锁率决定。
- API 名称发布后不可修改，改名会使 Steam 端映射失配；图标由 StageLab 上传为工程素材但不自动上传到 Steamworks；App ID 与目标 `options.rpy` 的 `config.steam_appid` 只能保留一处；清单不是 Steamworks 官方导入格式；StageLab 不调用 Steamworks 管理 API、不保存 Steam 凭据。
- **最大未验证边界**：真实 Ren'Py 8.x 的 `achievement.register / grant / has / sync`、`config.start_interact_callbacks`、Steam Support 自动同步、Steamworks 后台成就 / 图标 / 稀有展示与真实游戏启动均未在本环境运行；自动化只有单元测试、Chrome E2E 与生成文本 / JSON 断言；E2E 的 App ID `480` 仅作数值示例。请按 [steam-achievements-guide.md](steam-achievements-guide.md) 第 10 节在真实环境验收，并核对目标版本的 Ren'Py / Steamworks 官方文档。

## 14. 版本与验证局限

- 文档对照版本为 Ren'Py 8.6.3；脚本使用的语法均为长期稳定的原生语句（`scene/show/hide`、`with`、`play/stop`、`menu`、`nvl show/clear/hide`、`camera`、`transform`、`screen`、`default`、`define`、`Character(kind=nvl)`、`renpy.add_layer`、`renpy.scene`、`menu (nvl=True)`）。
- 交付环境没有真实 Ren'Py SDK / Steam 客户端，无法运行官方 `lint.py`、渲染器与 Steam 同步做最终语法 / 行为验收；StageLab 内部通过单元测试验证了生成文本的关键结构，并检查导出 ZIP 的文件路径与内容。**导入 Ren'Py 后请先执行「检查脚本（Lint）」**；若 Lint 报错，通常是项目合并冲突（同名 `label start`、角色变量、`fx_*` 变换、`ui` 图层、`stagelab_*` screen、`label splashscreen`、`screen main_menu`、`say` / `nvl` / `quick_menu` 或 `config.steam_appid`）或目标 Ren'Py 版本差异，需要按实际提示处理。`stage_ui.rpy` 的 `Frame("ui/generated/*.svg", n, n)`、`achievement.register / grant / has / sync`、`config.start_interact_callbacks`、`config.steam_appid` 与自定义功能目标尤其需要实机验证；`stage_frontend.rpy` 的 `label splashscreen` / `renpy.pause(..., hard=True)` / `Preference(...)` / `main_menu` 覆盖 / modal 叠层与 `key "game_menu"` 键位 / 浮层切换顺序 / 多套 UI 活动与备用条件同样需要在实机中确认。启用「对话界面」后追加的 `screen say` / `screen nvl` 覆盖、`use` + `window` / `what` / `who` / `namebox` id 查找、目标工程 `style_prefix` / `gui.rpy` 加载顺序、空 `quick_menu` 覆盖、NVL `items` 与 9-slice 面板也**未在真实 Ren'Py 中验证**；`say` / `nvl` screen 的 displayable id 与自定义行为请以目标工程实际 `screens.rpy` 与 Lint 结果为准。
- 若后续可安装 Ren'Py SDK，建议把「导出 → lint → 实机截图」、「真实 SDK 的 Ren'Py 对接自检」与「真实 Steam / Steamworks 成就验收」加入 CI；当前 E2E 覆盖浏览器端的全部交互与导出，`check:renpy` 覆盖 fake SDK 下的 API / UI，真实 SDK / Steam 验收均未执行。
