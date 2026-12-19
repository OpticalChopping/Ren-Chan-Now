# 雨停之后 · Ren'Py StageLab 导出工程

> A LETTER AFTER THE RAIN  ·  作者：StageLab Demo

本压缩包由 **Ren'Py StageLab** 自动生成，面向 Ren'Py 8.x（已在 8.6 文档语义下设计）。

## 目录结构

```
game/
  script.rpy              # 舞台主脚本：label start 与全部舞台 label
  stage_characters.rpy    # ADV / NVL 角色声明
  stage_variables.rpy     # default 变量（路线、好感度、标记）
  stage_transforms.rpy    # fx_shake / fx_zoom / fx_blur（ATL）
  stage_effects.rpy       # ui 图层 + fx_flash / fx_letterbox screen
  stage_ui.rpy            # 功能与 UI 按钮：成就浏览库 screen / 数据、Steam 成就注册与自动解锁回调 + 各舞台按钮 screen
  stage_frontend.rpy      # 开场工作室 Logo（label splashscreen）+ 开始 / 设置 / 游戏进行中 / 暂停菜单 screen（按 UI 套件分发）
  ...                     # 你在「脚本」页手写的 .rpy 文件
  bg/ sprites/ ui/ bgm/ sfx/   # 导出路径与脚本中字符串一一对应
  ui/generated/           # 舞台按钮与菜单按钮自动生成的 9-slice SVG 背景（idle / hover）
```

## 快速开始

1. 安装 Ren'Py 8.x SDK，启动 Ren'Py Launcher。
2. 新建一个 1920×1080 的新项目（或使用已有项目；建议先备份）。
3. 将本压缩包中 `game/` 下的所有文件和文件夹复制到新项目的 `game/` 中，覆盖默认 `script.rpy`。
4. 在 Ren'Py Launcher 中点击「启动项目」。
5. 如果 Ren'Py 提示 lint / 语法问题，运行「检查脚本（Lint）」查看具体行号。

> 如果想并入已有项目而不是覆盖：把生成脚本中的 `label start:` 改为你自己的入口，并将各个 `label stage_*` 与 `stage_*.rpy` 一起复制进去；确认没有同名的角色变量、`fx_*` 变换与 `ui` 图层冲突。

## Steam 成就对接

- `STEAM_ACHIEVEMENTS.json` 是 Steamworks 对照清单（不参与游戏运行时）。StageLab 不调用 Steamworks 管理 API，也不会自动上传图标或创建成就；请按 `apiName` 在 Steamworks 后台录入名称、描述、图标与稀有标记。
- Steam App ID：未填写，未生成 `config.steam_appid`；本地成就仍可使用。 若目标工程 `options.rpy` 已定义同名项，请只保留一处，避免重复定义。
- 运行时通过 Ren'Py 内置 `achievement` 模块注册（`achievement.register(id, steam=API_NAME)`），每次 interaction 开始时检查条件，首次满足时调用 `achievement.grant(...)` 与 `achievement.sync()`；本地 persistent 始终记录，安装并启用 Steam 支持后会自动同步到 Steam。
- 在 Ren'Py Launcher 的 preferences → Install libraries 中安装 Steam Support，并通过 Steam 客户端启动游戏；Steamworks 后台的成就 API 名称必须与本清单的 `apiName` 完全一致（区分大小写）。
- 图标建议 256×256 方形 PNG/JPG（最小 64×64）；Steamworks 后台可基于已达成图标生成未达成（灰度）图标。`rare` 是 StageLab / 清单标记：Steam 是否将成就显示为稀有由 Valve 按全球解锁率判定，不能由游戏 API 强制设置。
- 条件字段仅用于 StageLab 与本地生成代码，Steamworks 后台无需填写；修改 API 名称前请确认 Steamworks 尚未发布同名成就。

| API 名称 | 名称 | 描述 | 稀有 | 图标文件 | 解锁条件 |
| --- | --- | --- | --- | --- | --- |
| `ACH_FIRST_STEP` | 初次见面 | 在《雨停之后》的世界里迈出第一步。 | 否 | — | 始终解锁 |
| `ACH_AFTER_RAIN` | 雨停之后 | 完成明里线或雫线，迎来雨停后的清晨。 | 否 | — | `route_akari or route_shizuku` |
| `ACH_ROOFTOP_WIND` | 天台的风 | 和明里一起上了天台。 | 否 | — | `route_akari` |
| `ACH_OLD_SCHOOL` | 旧校舍的等待 | 在雨夜的旧校舍找到了雫。 | 否 | — | `route_shizuku` |
| `ACH_REMEMBERED_RAIN` | 没有忘记的雨 | 在屋檐下牵住了她的手。 | 是 | — | `remembered_rain` |

## 生成脚本如何对应 Ren'Py 原生能力

| 编辑器功能 | Ren'Py 原生语句 | 说明 |
| --- | --- | --- |
| 舞台背景 | `scene expression "bg/xxx" as stage_bg` + `with fade` | 清空 master 并显示舞台主背景 |
| 立绘 / UI 叠加 | `show expression "sprites/xxx" as sprite_xxx zorder 20` + ATL 块 | 立绘在 master 层；UI 在 `onlayer ui` 图层（`renpy.add_layer("ui", above="master")`）；每个舞台开头用 `$ renpy.scene("ui")` 清空 UI 图层，避免上一舞台的章节卡/地点标签串场 |
| ADV 对白 | `akari "台词"` | 使用 `define akari = Character(...)` |
| NVL 混排 | `nvl show dissolve` → `nvl clear` → `角色_nvl "台词"` → `nvl clear` → `nvl hide dissolve` | 使用 `kind=nvl` 角色，结束后自动回到 ADV |
| 分支选择 | `menu:` / `menu (nvl=True):`、`"选项" if 条件:`、`jump stage_*` | 选项条件使用 Python 表达式 |
| BGM / 音效 | `play music "bgm/xxx" fadein ... fadeout ... loop volume ...` / `play sound "sfx/xxx" volume ...` | 停止使用 `stop music/sound fadeout` |
| 闪白 / 黑边 | `show screen fx_flash(...)` / `show screen fx_letterbox(...)` | 由 `stage_effects.rpy` 中的 screen 与 ATL 实现，自动计时隐藏 |
| 镜头震动 / 推拉 / 模糊 | `camera at fx_shake(...)` / `fx_zoom(...)` / `fx_blur(...)` | 作用于 master 图层，UI 图层与 screens 层不受影响 |
| 功能按钮 / 成就浏览库 | `show screen stagelab_ui_<stage>` / `hide screen`、`button ... action Show("stagelab_feature_...")`、`ShowMenu("save")`、`Jump("label")` | 按钮 screen 位于 screens 层 zorder 150；背景使用 `Frame("ui/generated/...svg", n, n)`；成就数据与 screen 由 `stage_ui.rpy` 自动生成。舞台按钮不占时间轴事件，整个舞台期间有效 |
| 开场工作室 Logo | `label splashscreen` + `show screen stagelab_splash_logo_<n>` + `with Dissolve(fade)` + `$ renpy.pause(duration[, hard=True])` | 进入主菜单前按顺序播放；allowSkip=false 时使用 hard pause（不可点击跳过）。若目标工程已有 `label splashscreen`，请先删除或改名旧 label |
| 菜单界面（开始 / 设置 / 游戏进行中 / 暂停） | `screen main_menu()` / `screen stagelab_menu_<kind>()`、菜单按钮 `button ... action ...`、`ShowMenu("save" / "load" / "preferences")`、`Preference(...)`、`Start()`、`MainMenu(confirm=True)`、`Quit(confirm=True)` | `stage_frontend.rpy` 为每个 UI 套件生成 4 个 screen；入口 screen 按套件 condition 依次 `use`，默认套件兜底。浮层菜单为 modal True（进行中 / 暂停 zorder 220，设置 zorder 230）；`close_menu` 生成 `Hide`。`main_menu` 会覆盖 Ren'Py 自带同名 screen；按钮样式使用与舞台按钮相同的 9-slice SVG |
| 多套 UI（路线 / DLC） | 入口 screen 与舞台按钮分发器的 `if / elif / else`；舞台按钮 `screen stagelab_ui_<set>_<stage>` | 第一套 UI 是默认兜底；其余套件按 condition（工程变量表达式子集）依次匹配，第一个为真者生效。舞台按钮按套件分组，`script.rpy` 仍只 hide / show 舞台级分发器 |
| Steam 成就 | `define config.steam_appid`、`achievement.register(id, steam=API_NAME)`、`achievement.grant`、`achievement.sync()`、`config.start_interact_callbacks` | 由「成就」页配置的 Steam API 名称 / App ID、解锁条件、稀有标记与图标生成到 `stage_ui.rpy`；运行时在每个 interaction 开始时求值条件并解锁；Steamworks 后台仍需维护名称、描述与图标。详见上方「Steam 成就对接」与 `STEAM_ACHIEVEMENTS.json` |
| 路线变量 | `default route_akari = False`、`$ affection_akari += 2` | `default` 会自动参与存档与回滚 |

## NVL 混排设置

- `stage_characters.rpy` 已经定义 `define narrator_nvl = nvl_narrator` 与若干 `kind=nvl` 角色；
- 若希望 NVL 菜单在整页文本之后出现，可在「分支选择」属性中勾选「NVL 菜单」（生成 `menu (nvl=True):`）；
- 若想微调 NVL 外观，请编辑项目 `game/gui.rpy` 的 `gui.nvl_*` 变量与 `screens.rpy` 中的 `screen nvl`；
- 分页回滚可在 `options.rpy` 中添加：`define config.nvl_paged_rollback = True`；
- 需要让 NVL 窗口在转场期间保持可见时，文档建议设置 `config.empty_window = nvl_show_core`。

## 素材清单

| 名称 | 类型 | 导出路径 | 尺寸 / 时长 |
| --- | --- | --- | --- |
| 黄昏教室 | background | `game/bg/classroom_sunset.svg` | 1920×1080 |
| 天台夜色 | background | `game/bg/rooftop_night.svg` | 1920×1080 |
| 雨夜长街 | background | `game/bg/rain_street.svg` | 1920×1080 |
| 晨光校门 | background | `game/bg/morning_gate.svg` | 1920×1080 |
| 雫 · 平静 | sprite | `game/sprites/shizuku_normal.svg` | 800×1200 |
| 雫 · 微笑 | sprite | `game/sprites/shizuku_smile.svg` | 800×1200 |
| 雫 · 低落 | sprite | `game/sprites/shizuku_sad.svg` | 800×1200 |
| 明里 · 平静 | sprite | `game/sprites/akari_normal.svg` | 800×1200 |
| 明里 · 微笑 | sprite | `game/sprites/akari_smile.svg` | 800×1200 |
| 明里 · 惊讶 | sprite | `game/sprites/akari_surprised.svg` | 800×1200 |
| 章节卡 · 黄昏的序章 | ui | `game/ui/chapter_card.png` | 1120×420 |
| 地点标签 · 天台夜风 | ui | `game/ui/location_tag.png` | 620×148 |
| 地点标签 · 旧校舍雨夜 | ui | `game/ui/rain_location_tag.png` | 650×148 |
| 章节卡 · 终章晨光未央 | ui | `game/ui/ending_card.png` | 1120×420 |
| 放学后 | bgm | `game/bgm/after_school.wav` | 21.82s |
| 夜雨 | bgm | `game/bgm/night_rain.wav` | 16.00s |
| 风铃提示 | sfx | `game/sfx/chime.wav` | 2.40s |
| 远雷 | sfx | `game/sfx/thunder.wav` | 3.40s |
| 心跳 | sfx | `game/sfx/heartbeat.wav` | 1.50s |
| 转场风切 | sfx | `game/sfx/whoosh.wav` | 1.10s |

## 注意

- 时间轴是「导演时间」：导出时事件按 start 升序线性化为 Ren'Py 语句；对白在 Ren'Py 中始终等待玩家点击，因此对白时长仅用于预览和排布。
- 同一时间只建议存在一个 camera 特效（shake/zoom/blur）；两个重叠的 camera 变换会互相覆盖。可运行 StageLab 的体检（Lint）检查。
- 对话文本中的 `[` 已转义为 `[[`，避免被 Ren'Py 当作变量插值；如需文本标签（如 `{w}`），可直接在台词中输入。
- UI 叠加图位于自定义 `ui` 图层，不受 `scene` 清空 master 图层影响；镜头特效不会缩放/震动 UI 图层。
- 导出未包含 `options.rpy` / `gui.rpy` / `screens.rpy`，请沿用 Ren'Py 新建项目自带文件；若你的项目改过分辨率，请确保为 1920×1080 或在 StageLab 中按实际分辨率新建工程。
- 舞台 UI 按钮不占时间轴事件：`stage_ui.rpy` 由「界面」页的按钮与功能库生成；切换舞台时 `script.rpy` 会先 hide 所有 `stagelab_ui_*` screen 再 show 当前舞台的 screen。多套 UI 时，舞台按钮按套件生成各自的 screen，再由舞台级分发器按 condition use；默认套件作为兜底。保存 / 读档 / 设置按钮依赖 Ren'Py 自带 GUI 的 `ShowMenu("save" / "load" / "preferences")`；自定义功能需要你在目标项目中提供对应 screen / menu / label。
- 开场与菜单由「开场与菜单」页生成到 `stage_frontend.rpy`：`main_menu` 会覆盖目标工程的同名 screen（只要工程里有默认 UI 套件就会生成，没有单独的开关）；`stagelab_menu_settings` / `stagelab_menu_ingame` / `stagelab_menu_pause` 是由「设置菜单入口 / 游戏内菜单入口 / 暂停菜单入口」功能打开的 modal 浮层。若目标工程已定义 `label splashscreen`，请先删除或改名旧 label。如想完全保留目标工程原有菜单，请在导入时不要复制 `stage_frontend.rpy`，或删除其中你不需要的 `screen main_menu()` / 菜单入口 screen。
- 浮层关闭后回到游戏：`close_menu` 生成 `Hide("入口 screen")`；从进行中 / 暂停菜单点击「打开自定义设置菜单」会先隐藏当前菜单再打开设置（`[Hide("stagelab_menu_ingame"), Show("stagelab_menu_settings")]` 等），避免与 Ren'Py 原生存读档 / 设置界面叠层；设置内的偏好开关保持设置打开。
- 浮层菜单支持 Esc / 鼠标右键关闭：入口 screen 内生成 `key "game_menu" action Hide("...")`，因此右键或 Esc 会先关闭 StageLab 菜单，而不是打开 Ren'Py 原生游戏菜单；开始菜单本身不绑定该键。
- 设置菜单中的「显示 / 跳过 / 转场」按钮使用 Ren'Py 的 `Preference("display" / "skip" / "transitions", ...)` 原生动作；音量、文字速度等完整偏好可通过「更多设置（原生）」进入 Ren'Py 自带 preferences 界面。UI 套件 condition 使用工程变量（如 `route_akari` 或 `dlc_night == True`），变量需在「变量」页定义且初值可参与条件求值。
- `ui/generated/stagelab_button_*.svg` 是按钮的 9-slice 背景（由 UI 编辑器样式生成）；如要修改按钮外观，建议在 StageLab 中调整后重新导出。成就条件使用工程变量在当前 store 中求值；自定义 label / screen 目标需要手动确认存在。
- 成就的真实 Steam 同步需要 Steam Support 库、正确的 App ID、Steamworks 后台成就与图标；本导出已在 StageLab 校验器与单测中检查生成结构，但本交付环境未安装真实 Ren'Py SDK / Steam 客户端进行联调。
- 本工程为编辑器初始导出，建议在 Ren'Py 中通过 Lint 与实机运行做最终验收。

---
生成工具：Ren'Py StageLab。脚本内注释规范：`# [Ren'Py原生功能 | 语句] 作用说明`。
