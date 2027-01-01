# 导出与 Ren'Py 接入指南

本文说明 StageLab 如何把工程变成 Ren'Py 8.x 工程、ZIP 里每个文件是什么、导入步骤、生成语法逐项对照、冲突处理与验收清单。  
字段定义与编译内部函数见 [data-and-script-reference.md](data-and-script-reference.md)；官方文档出处见 [renpy-doc-notes.md](renpy-doc-notes.md)。

## 导出前检查

1. 打开顶部「体检」：目标是 **0 错误**；警告尽量处理。错误不会阻止导出，但可能导致缺失引用或非法命名（导出弹窗会红色提示）。
2. 逐舞台播放一遍，重点检查：NVL 与前后 ADV 的衔接、分支选项在播放头处自动暂停、选项变量操作与目标舞台、BGM / 音效、镜头特效是否重叠、舞台末尾的默认后继。
3. 如果修改过自动生成脚本：确认哪些文件处于「手动覆盖」状态（导出弹窗会列出）。手动覆盖的内容优先于数据模型，数据后续改动不会自动更新覆盖文件。
4. 检查工程名、作者、素材名与导出路径；上传素材的大小会影响导出时间。
5. 如果工程添加了开场 Logo 或自定义菜单：确认目标 Ren'Py 项目是否已有 `label splashscreen` / `screen main_menu`（见下文「开场、菜单与多套 UI」与「并入已有项目」）；确认多套 UI 备用条件引用的变量已在「变量」页声明；时间轴「UI切换」点引用的套件仍然存在。

## 导出弹窗

顶部「导出工程」或工程菜单 →「导出 Ren'Py 工程 ZIP…」：

| 选项 / 区域 | 说明 |
|---|---|
| 原生类型注释（开关） | 默认开启。关闭后 7 个自动生成文件输出无注释纯脚本；**手动覆盖文件与手写文件不受影响，原样导出** |
| 摘要与统计 | 工程名、副标题、作者、舞台 / 素材 / 角色 / 变量数量 |
| ZIP 结构预览 | 显示会写入的顶层结构；手写文件会列举最多 3 个，语音目录仅在存在语音素材时显示 |
| 覆盖提示 | 有手动覆盖文件时用蓝色提示条列出文件名 |
| 体检提示 | 错误 / 警告 / 全部通过三种状态；可直接打开体检列表 |
| 导出后如何使用 | 4 步快速指引 |
| 导出工程 JSON | 与菜单同名操作一致：下载 `.stagelab.json`（不是 Ren'Py 工程） |
| 导出 Ren'Py 工程 ZIP | 生成 ZIP；按钮显示「正在打包素材…」；完成后显示文件名与写入的文件列表（弹窗内最多列 14 个，其余显示数量） |
| Ren'Py 对接…（弹窗页脚） | 打开「Ren'Py 开发对接」弹窗：配置本机 SDK / 目标工程后直接同步、运行 Lint 或启动游戏（仅本地启动器可用；见下节） |
| 错误提示 | 素材读取失败、路径不安全、打包异常等会在此显示 |

**下载失败**：检查浏览器是否拦截了本站点下载。成功生成后 ZIP 一定已生成 Blob；如未触发下载，可关闭拦截后重试。JSZip 在浏览器内存中生成 ZIP，超大素材可能占用较多内存。

## ZIP 导出 vs 本机 Ren'Py 开发对接

StageLab 有两条把内容送到 Ren'Py 的路径：**ZIP 导出**（本指南其余章节）和 **本机 Ren'Py 开发对接**（由顶部链接图标 / 工程菜单「Ren'Py 对接与调试…」/ 导出弹窗「Ren'Py 对接…」打开）。两者不是替代关系：

| 维度 | ZIP 导出 | 本机 Ren'Py 开发对接 |
|---|---|---|
| 目的 | 交付、存档、干净样本、导入到新项目 | 在本机已存在的目标 Ren'Py 工程里反复开发调试 |
| 运行条件 | 浏览器内完成，静态托管 / 局域网也可用 | 仅本地启动器（`StageLab.bat` / `npm run preview` / `npm run launch`）；静态托管、`npm run dev`、`npm run preview:vite`、局域网不可用 |
| 产物 | 下载 ZIP；含 7 个生成脚本、手写脚本、素材、按钮 SVG、`RENPY_EXPORT_README.md` 与（有成就或 App ID 时）`STEAM_ACHIEVEMENTS.json` | 直接写入本机目标工程的 `game/`；含有效脚本、生成 SVG、（可选）素材；**不写** `RENPY_EXPORT_README.md` / `STEAM_ACHIEVEMENTS.json` |
| 目标工程 | 你手动解压 / 合并；不直接触碰已有项目 | 由弹窗配置的目标工程（全局配置，不随 StageLab 工程走） |
| 核心文件 | ZIP 不包含 `screens.rpy` / `options.rpy` / `gui.rpy` | 永不覆盖这三个文件；客户端跳过并在日志提示，服务端也会拒绝 |
| 已存在文件 | 由你决定是否覆盖 | 覆盖同路径文件（`script.rpy` 必然被覆盖），覆盖前默认备份到目标工程 `.stagelab-backup/<批次>/game/...` |
| 其它文件 / 清理 | 不影响目标工程 | 不删除目标工程既有文件；旧生成文件不会自动清理 |
| Lint / 启动 | 打开 Ren'Py Launcher 手动执行 | 弹窗内执行 `lint <报告文件> --error-code`、`run`，并在调试输出显示结果 |
| 验证状态 | 尚未在真实 Ren'Py 中实机验收 | 真实 SDK 同样**尚未验证**；自动检查使用 fake SDK / fake 工程（`npm run check:renpy`） |

使用直接同步时的要点（完整细节、恢复备份与排错见 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md)）：

- **写入范围**：同步计划由当前工程实时生成——有效 `.rpy`（生成 / 覆盖 / 手写）、舞台按钮与菜单按钮的生成 SVG、开启「同步素材」时的素材；只写目标工程 `game/` 下的 `.rpy` / `.svg` / 图片 / 音频扩展名。演示工程默认计划为 8 脚本 + 50 SVG + 20 素材 = 78 个文件；关闭素材后为 58 个。
- **核心保护**：`game/screens.rpy`、`game/options.rpy`、`game/gui.rpy` 永不覆盖；`game/script.rpy` 会被覆盖，所以请保留默认备份开关。
- **备份**：开启「覆盖前备份到 `.stagelab-backup/`」时，每个被覆盖的已存在文件先复制到 `<目标工程>/.stagelab-backup/<batchId>/<相对路径>`；新文件不产生备份；同批次重试不会覆盖已有备份。恢复时从该目录把文件复制回 `game/`。
- **开关**：同步素材（默认开）、覆盖前备份（默认开）、脚本包含中文类型注释（默认取脚本页当前开关，影响生成脚本）；「本次将发送」显示脚本 / 生成 SVG / 素材数量与跳过项。
- **调试回路**：**同步并启动游戏**（主按钮）、**同步并 Lint**、**仅同步**，以及不重新同步的 **启动游戏** / **运行 Lint**；「仅同步」不要求 SDK 通过检测，但要求目标工程有效且可写；启动的游戏是 detached 进程，服务端不跟踪 / 不终止它。Lint 报告写入 `~/.stagelab/last-lint.txt`（或 `STAGELAB_CONFIG_DIR` 指定目录）。
- **与手工导入的冲突处理相同**：目标工程已有 `label splashscreen` / `screen main_menu` 等冲突仍需处理；直接同步不会替你合并目标工程里的 `screens.rpy` 或其它手写脚本。
- **前提与配置**：需本机 Ren'Py SDK（Windows `renpy.exe`，macOS / Linux `renpy.sh`）与用 Launcher 创建的目标工程（含 `game/`）；配置 `~/.stagelab/renpy-link.json` 按 OS 用户全局保存，不写入工程 JSON，也不上传网络。
- **Steam 成就**：`stage_ui.rpy`（含 `config.steam_appid` 与 `achievement.register / grant / sync` 回调）及 `ui/` 图标素材会随同步写入，但 `STEAM_ACHIEVEMENTS.json` 不写入；需要清单请从「成就」页下载 / 复制，或使用 ZIP。若目标 `options.rpy` 已定义 `config.steam_appid`，只保留一处。详见 [steam-achievements-guide.md](steam-achievements-guide.md)。

> 与 ZIP 一样，直接同步只是把文件交给真实 Ren'Py 工程并调用 CLI；**最终画面 / 交互与 Lint 结果以真实 Ren'Py SDK 为准**。本环境没有安装真实 SDK，`npm run check:renpy` 的通过不代表真实 `lint --error-code` / `run` 已验证；请按 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md) 第 6 节的真实验收清单确认。

## ZIP 结构

导出文件名：`<安全化工程名>_renpy_YYYY-MM-DD.zip`。ZIP 根目录：`<安全化工程名>_renpy/`。

```text
雨停之后_renpy/
├─ RENPY_EXPORT_README.md        # 自动生成的接入说明（含素材清单与语法对照）
├─ STEAM_ACHIEVEMENTS.json       # Steamworks 对照清单（有 ≥1 个成就或 App ID 时生成；不是官方导入格式）
└─ game/
   ├─ script.rpy                 # label start + 每个舞台的 label stage_*
   ├─ stage_characters.rpy       # 角色 define + 可选的 ADV / NVL 字体 style 与角色 who_font / what_font / what_color
   ├─ stage_variables.rpy        # 变量 default
   ├─ stage_transforms.rpy       # fx_shake / fx_zoom / fx_blur
   ├─ stage_effects.rpy          # ui 图层 + fx_flash / fx_letterbox
   ├─ stage_ui.rpy               # 功能与 UI 按钮：成就 screen / 数据、Steam 注册与自动解锁回调 + 各舞台按钮 screen
   ├─ stage_frontend.rpy         # 开场 Logo（label splashscreen）+ 四类菜单 screen（按 UI 套件分发）+ 可选对话 / NVL screen
   ├─ author_note.rpy            # 演示工程自带的手写脚本（示例）
   ├─ <你的手写脚本 / 子目录>     # 例如 extras/e2e_note.rpy
   ├─ bg/                        # 背景素材（导出路径与脚本字符串一致）
   ├─ sprites/                   # 立绘
   ├─ ui/                        # UI 叠加图
   ├─ ui/generated/              # 舞台 / 菜单按钮与可选对话窗口 / 快捷按钮的 9-slice SVG 背景（idle / hover）
   ├─ bgm/                       # BGM
   ├─ sfx/                       # 音效
   ├─ voice/                     # 语音（仅当存在时）
   └─ fonts/                     # 可选：在「字体与排版」中使用的 TTF / OTF 字体素材
```

- 安全化工程名会去掉 `\ / : * ? " < > |`，空白替换为下划线，最长 60 字符；为空时使用 `project`。
- 素材按其在素材库中的 `fileName` 原样写入 `game/` 下；脚本中的路径字符串就是 `fileName`。
- 自动生成文件与覆盖文件的写出规则：
  - 注释开启：7 个自动生成文件（被覆盖的用覆盖内容）+ 全部手写脚本 + 全部素材 + 生成的舞台按钮 SVG + 生成的菜单按钮 SVG + 启用对话界面时的窗口 / 快捷按钮 SVG + 根目录 README +（有成就或 App ID 时）`STEAM_ACHIEVEMENTS.json`；
  - 注释关闭：7 个生成文件输出无注释版本（被覆盖的仍用覆盖内容）+ 手写脚本 + 素材 + 生成的舞台按钮 SVG + 生成的菜单按钮 SVG + README + 清单；关闭注释只影响注释，Steam 代码与清单仍生成；
  - 手写文件若与生成文件 / 覆盖文件同名会被忽略（界面会阻止，体检也会报 `script-collision`）。
- 导出不会包含 `options.rpy`、`gui.rpy`、`screens.rpy` 等 Ren'Py 项目文件；但如果你在「字体与排版」中使用了 TTF / OTF 字体素材，这些文件会原样写入 `game/fonts/`，并在 `stage_characters.rpy` 中生成对应 `style` / `Character` 字体参数。只存在于目标工程、未上传到 StageLab 的字体不会被打包。
- `RENPY_EXPORT_README.md` 包含：目录结构（含 `stage_frontend.rpy`、菜单 / 对话 SVG、`fonts/` 与 Steam 清单）、快速开始、原生能力对照表（含字体排版 / 对话 NVL / 开场 Logo / 四类菜单 / 多套 UI / Steam 成就行）、NVL 混排设置、字体排版与样式边界、素材清单（名称 / 类型 / 路径 / 尺寸或时长）、功能按钮 / `stage_ui.rpy` 与 SVG 背景说明、开场 / 菜单 / 多套 UI 的入口与注意事项、可选对话 / NVL 界面覆盖 `say` / `nvl` / `quick_menu` 的说明、**Steam 成就对接**（清单、App ID / define 冲突、运行时机制、Steam Support / Steam 启动、图标 / 稀有 / 条件说明、全部成就对照表与映射表行、真实 Steam 未验证声明）、注意事项。无成就且无合法 App ID 时不出现 Steam 章节；空白工程也不导出 `STEAM_ACHIEVEMENTS.json`。

## Steam 成就与 Steamworks 清单

「成就」页配置的 Steam 元数据会进入三个产物，用途不同：

| 产物 | 位置 / 方式 | 内容与用途 | 会随直接 Ren'Py 同步写入吗 |
|---|---|---|---|
| `stage_ui.rpy` | ZIP `game/`；同步计划 | `define config.steam_appid`（合法非空时）、成就 `_data`（含 `steam / rare / icon`）、screen、全局注册 / 自动解锁回调 | 会（仍受 `game/screens.rpy` 等核心保护；`stage_ui.rpy` 非核心文件） |
| 成就图标素材 | `game/ui/...`（如 `ui/icon-512.png`） | 上传图标创建的 UI 素材，供生成 screen 以 56×56 显示 | 会（随素材同步，开启「同步素材」时） |
| `STEAM_ACHIEVEMENTS.json` | ZIP 根目录；或「成就」页下载 `<工程安全名>-steam-achievements.json` / 复制清单 | Steamworks 对照清单（API 名称 / 名称 / 描述 / rare / icon / hint / condition / localId）；**不是** Steamworks 官方导入格式，不会自动上传 | **不会**（直接同步只写 `game/` 脚本 / SVG / 素材；README 也不写） |

- 清单结构：`{ schemaVersion: 1, generator: "RenPy StageLab", projectName, appId, generatedAt, note, achievements: [...] }`；`icon` 是相对 `game/` 的路径或 `null`；`appId` 为配置原始字符串；`rare` 为 StageLab 标记；
- ZIP 根目录的 `STEAM_ACHIEVEMENTS.json` 只在 **有 ≥1 个成就或 App ID 非空**时生成；干净样本 `samples/rain-letter-renpy.zip` 已包含（App ID 为空、5 个成就、`ACH_REMEMBERED_RAIN` 为 rare、无图标）；
- 页面「下载 Steamworks 清单」使用 `<safeFileName(projectName)>-steam-achievements.json` 文件名（E2E 保存为 `screenshots/e2e-steam-achievements.json`）；「复制清单」只复制 JSON 到剪贴板；
- **StageLab 不调用 Steamworks Web / Admin API**，不保存 Steam 凭据，不创建 / 上传 Steamworks 成就或图标；Steamworks 后台的名称 / 描述 / 图标 / 稀有（后台选项）仍需手动维护；Steamworks Bulk Import 使用其自己的 CSV + 图标格式（以官方版本为准），不能直接把本清单当成官方导入文件；
- `rare` 只是 StageLab / 清单字段；Steam 是否把成就显示为稀有由 Valve 按全球解锁率决定，**不能通过游戏 API 强制设置**；
- `config.steam_appid` 若已在目标工程 `options.rpy` 定义，只保留一处（二选一，推荐以 StageLab 生成作为唯一来源）；App ID 为空 / 非法时不生成 define，本地成就仍可用；
- 真实 Steam 同步需要：安装 Steam Support（Ren'Py Launcher → preferences → Install libraries）、由 Steam 客户端启动、Steamworks 后台成就 API 名称与清单完全一致（区分大小写，发布后不可改）、`achievement.register / grant / sync` 与 `config.start_interact_callbacks` 行为正常。**本环境未安装真实 Ren'Py SDK / Steam 客户端，未验证真实同步**；详见 [steam-achievements-guide.md](steam-achievements-guide.md) 第 10 节。

## 导入 Ren'Py 8.x 与验收

### 标准步骤（推荐）

1. 安装 Ren'Py 8.x SDK（本项目按 8.6 文档语义设计），启动 Ren'Py Launcher。
2. 新建一个 **1920×1080** 项目（建议空白项目，例如命名 `RainLetter`）。不要直接改动你珍视的现有项目，除非已备份。
3. 解压 StageLab 导出的 ZIP，打开 `RENPY_EXPORT_README.md` 阅读说明。
4. 把 ZIP 中 `game/` 目录下的**全部内容**（含 `stage_frontend.rpy` 与 `ui/generated/` 中的舞台 / 菜单 / 可选对话按钮 SVG）复制到新项目的 `game/` 下，覆盖默认 `script.rpy`（通常会同时有默认 `gui.rpy`、`options.rpy`、`screens.rpy`：保留它们，只覆盖 / 合并脚本和素材）。
5. 如果新建项目 / 已有项目本身带有 `label splashscreen`，而 StageLab 工程也添加了开场 Logo，请先删除或改名旧的 `label splashscreen`；StageLab 的 `stage_frontend.rpy` 会定义 `screen main_menu()`，启用对话界面时还会定义 `screen say` / `screen nvl` / `screen quick_menu`。如果目标项目自定义过同名 screen，请先合并并确认保留哪一份。
6. 在 Launcher 中运行 **「检查脚本（Lint）」**，先处理所有报告项。
7. 启动项目，按下列清单走查：
8. 如使用 Steam 成就：阅读 README 的「Steam 成就对接」与根目录 `STEAM_ACHIEVEMENTS.json`（不需要复制进 `game/`）；在 Launcher 的 preferences → Install libraries 安装 **Steam Support**；确认目标 `options.rpy` 与 `stage_ui.rpy` 只有一处 `config.steam_appid`；在 Steamworks 后台按清单 API 名称创建成就 / 图标；由 **Steam 客户端**启动游戏并按 [steam-achievements-guide.md](steam-achievements-guide.md) 第 10 节验收（真实 Ren'Py / Steam 未在交付环境验证）。

### Ren'Py 验收清单

- [ ] 游戏启动后进入起始舞台（`label start` → `stage_*`），背景与开场转场正确；
- [ ] 普通 ADV 对白使用 `Character(...)` 显示名与颜色，逐句等待点击；
- [ ] 插入的 NVL 段落：`nvl show dissolve` → 多行 NVL 角色台词 → `nvl clear` → `nvl hide dissolve`；之后普通对白回到 ADV 对话框；
- [ ] NVL 外观符合你的项目 `gui.rpy` / `screens.rpy` 设置（StageLab 的复古样式只在浏览器预览中）；
- [ ] 明里线：选「和明里一起上天台」→ 变量 `affection_akari` / `route_akari` 更新 → 跳到天台舞台 → 默认后继到晨光尾声；
- [ ] 雫线：选「去旧校舍找雫」→ 雨夜舞台 → 条件选项（`affection_shizuku >= 6`）按变量是否显示 → 选择后进入尾声；
- [ ] 章节卡、地点标签、片尾卡等 UI 叠加图出现与消失正确；换舞台后上一舞台的 UI 不会残留（`$ renpy.scene("ui")`）；
- [ ] 舞台 UI 按钮出现在所属舞台的预期位置，切换舞台后上一舞台的按钮消失；点击「成就浏览」能打开成就界面，按 `achievement.has` 显示已解锁 / 未解锁（解锁由 interaction 开始的回调触发）；存档 / 读档 / 设置等按钮能打开对应 Ren'Py 原生界面；
- [ ] 开场（如有）：按列表顺序播放 Logo，时长、淡入淡出正确；允许跳过时可点击 / 继续提前结束并显示提示文字；不允许跳过时点击不能跳过，计时结束后自动进入下一张 / 主菜单；没有开场时不会出现 splashscreen，目标工程原有的 `label splashscreen` 不被破坏；
- [ ] 开始菜单：显示自定义标题 / 副标题 / 背景 / 遮罩 / 按钮；`开始游戏` 进入起始舞台；`读取存档` 打开原生读档；`退出游戏` 弹出确认；
- [ ] 设置菜单（从开始 / 进行中 / 暂停菜单或舞台按钮打开）：窗口 / 全屏、跳过已读 / 全部、转场开 / 关按钮生效且设置浮层保持打开；`更多设置（原生）` 打开 Ren'Py 自带 preferences；关闭 / 返回能隐藏设置浮层；
- [ ] 游戏进行中 / 暂停菜单（通过舞台按钮的「游戏内菜单入口 / 暂停菜单入口」打开）：浮层为 modal，下层界面不可点；`继续游戏` 隐藏浮层返回游戏；保存 / 读取 / 返回开始菜单 / 退出等离开浮层的动作先 Hide 当前入口 screen 再执行；从浮层打开设置时先隐藏当前菜单，关闭设置后直接回到游戏；浮层显示时 Esc / 右键关闭当前浮层且不打开原生游戏菜单；开始菜单上的 Esc / 右键不触发该关闭键；
- [ ] 多套 UI 切换：新游戏持续使用第一套 UI；经过时间轴「UI切换」点后，四类菜单与对应的舞台按钮（`stagelab_ui_<set>_<stage>`）按目标套件显示；经过下一个切换点再改变并持续；没有后续切换点时保持当前套件；新游戏重置为第一套；跨舞台 / 读档 / 回滚保持活动 UI；活动套件无按钮时该舞台不显示按钮；
- [ ] 多套 UI 备用条件：活动 UI 尚未设置（进入新游戏前）时按列表顺序检查 `condition`，默认套件兜底；两个条件同时为真时取第一个；
- [ ] BGM 切换、循环、音量与停止；音效触发；无 `sound` 通道重叠覆盖导致的意外静音；
- [ ] 闪白 / 黑边自动淡入淡出并隐藏；镜头震动 / 推拉 / 模糊结束回到正常状态；
- [ ] 所有素材路径正确、没有缺图；字体能显示中文；
- [ ] 字体与排版（如配置）：`game/fonts/` 已复制且文件名与 `stage_characters.rpy` 的 `font "fonts/…"` / `who_font` / `what_font` 一致；ADV 常规对白与 NVL 全屏页使用不同字体；角色独立字体 / 台词颜色覆盖全局设置；旁白自定义时 `Character(None, …)` 生效；目标工程自定义 `style` 的继承顺序、缺字与字体替换情况符合预期（**本环境未在真实 Ren'Py 验证**）；
- [ ] 对话 / NVL 界面（如启用）：对话框、名牌、NVL 窗口的背景 / 圆角 / 描边 / 内边距 / 位置 / 缩放与「对话界面」页一致；名牌可关闭；`who` / `what` / `namebox` 显示正确；NVL 行距与 `items` 可操作；快捷按钮动作生效；目标工程默认 `quick_menu` 不重复显示；多套 UI 时切到对应套件后界面改变；`style_prefix` / `gui.rpy` 继承顺序与目标工程自有 `say` / `nvl` / `quick_menu` 扩展无冲突（**本环境未在真实 Ren'Py 验证**）；
- [ ] 存档 / 读档 / 回滚后变量与剧情表现正常（`default` 会参与存档与回滚）。
- [ ] Steam 成就（如有）：`config.steam_appid` 仅一处定义；在 Steam 客户端启动并安装 Steam Support 后，触发各成就在 interaction 开始时解锁 / `achievement.sync()`；已解锁成就在变量回落或重启后保持；成就浏览 screen 图标（56×56）与 `· 稀有` 显示正确；Steam 端成就与 Steamworks 后台一致（**本环境未验证真实 Steam**）；

### 并入已有项目

不要直接覆盖已有 `script.rpy`，推荐合并：

1. 把 `stage_characters.rpy`、`stage_variables.rpy`、`stage_transforms.rpy`、`stage_effects.rpy`、`stage_ui.rpy`、`stage_frontend.rpy` 复制进 `game/`，并把 `ui/generated/` 下的舞台 / 菜单按钮与可选对话窗口 / 快捷按钮 SVG 一起复制；若使用了「字体与排版」，再把 `fonts/` 下的字体素材复制进 `game/fonts/`。如果目标项目已有同名文件，请逐段合并。
2. 把每个 `label stage_*:` 块复制到你的脚本中，或把 `script.rpy` 中的舞台 label 整体拷贝进来。
3. 把 `label start:` 的内容合并到你的入口（例如把 `jump stage_classroom_dusk` 放到你的 start 中），**不要保留两个 `label start:`**。
4. 复制 `bg/ sprites/ ui/ bgm/ sfx/` 与手写脚本（避免与现有文件同名覆盖；如冲突，重命名素材与脚本中的路径；注意保留 `ui/generated/` 与 `stage_ui.rpy` / `stage_frontend.rpy` 中 `Frame(...)` 路径一致）。
5. 检查以下全局命名是否冲突：
   - 角色变量：`narrator_nvl`、`me`、`akari`、`akari_nvl`、`shizuku`、`shizuku_nvl` 等；
   - 变量：`route_akari`、`route_shizuku`、`affection_akari`、`affection_shizuku`、`courage`、`remembered_rain`；
   - 变换：`fx_shake`、`fx_zoom`、`fx_blur`、`fx_flash_alpha`、`fx_bar_fade`；启用对话界面时还有 `stagelab_dialogue_<mode>_<window|namebox>_<slug>`；
   - screen：`fx_flash`、`fx_letterbox`；启用对话界面时还可能与 `say`、`nvl`、`quick_menu`、`stagelab_say_*`、`stagelab_nvl_*` 冲突；
   - 功能 / 按钮 screen：`stagelab_feature_*`、`stagelab_ui_*`（StageLab 自动生成；与目标项目已有 screen 冲突时需重命名）；
   - 开场 / 菜单 screen 与 label：`stagelab_splash_logo_*`、`stagelab_menu_*`、`label splashscreen`、`screen main_menu`、`stagelab_ui_<set>_<stage>`；如果目标项目已有自己的 `label splashscreen` 或 `screen main_menu`，只保留一份（见下方问题表）；
   - 成就数据 / 辅助函数：`stagelab_feature_*_data`、`*_rows`、`*_progress`；
   - Steam / 成就注册：`stagelab_achievement_entries`、`stagelab_achievements_check`、`config.start_interact_callbacks`、`config.steam_appid`（与目标 `options.rpy` 已有定义冲突时只保留一处）；
   - 图层：`ui`（`renpy.add_layer("ui", above="master")` 只需定义一次，若目标项目已有同名图层请改名并同步 `onlayer ui` 与 `renpy.scene("ui")`）；
   - 手写脚本中的 `stage_slow_fade` 等自定义变量。
6. 合并后重新运行 Lint 并实机验收。

### Lint 常见问题与排查

| 现象 | 可能原因与处理 |
|---|---|
| `label start` / `label stage_*` 重复 | 目标项目与你复制的内容中存在同名 label；只保留一份入口，重命名冲突舞台的 label 后同时更新 `jump` |
| 角色变量 / 变量 / `fx_*` 重复定义 | 目标项目已有同名 `define` / `default`；重命名或删除其中一份，并同步所有引用 |
| `ui` 图层相关错误 | `renpy.add_layer("ui", ...)` 重复调用或目标项目已有 `ui` 层；只保留一处注册，或改图层名 |
| NVL 行为异常（不像是全屏页 / 混排错乱） | NVL 行使用了非 `kind=nvl` 角色；或目标项目把 `narrator` 改成了 `nvl_narrator`。检查 `stage_characters.rpy` 与 `gui.rpy` / `screens.rpy` |
| 找不到图片 / 音频 | 复制时漏掉 `bg/ sprites/ ui/ bgm/ sfx/`；或素材路径大小写与文件名不一致（Windows 不敏感，Linux / Web 构建敏感） |
| 音频不出声 / 报格式错误 | 浏览器 / Ren'Py 对 OGG / MP3 / WAV 的支持差异、损坏的音频、或 `voice` 素材被放在不匹配的通道；换成 Ren'Py 确认支持的格式 |
| 页面/标签错位 | 项目不是 1920×1080，或修改过 `gui.init`；在 1920×1080 新项目中重试，或按实际分辨率重新调整坐标（StageLab 固定 1920×1080 设计空间） |
| 第一帧缺背景 | 舞台缺少主背景、或背景素材路径不存在；运行 StageLab 体检的 `stage-background*` 错误检查 |
| 脚本覆盖内容与可视化数据不一致 | 覆盖优先。回到 StageLab 的脚本页「恢复自动生成」或在覆盖内容中手动同步 |
| 手写脚本语法错误（StageLab 不检查） | 用 Ren'Py Lint 定位行号；手写文件与覆盖文件按原样导出，StageLab 不解析其语法 |
| 按钮 screen / 自定义功能目标报 `screen` / `label` 不存在 | 自定义功能的目标需在项目脚本中定义；检查 `stage_ui.rpy` 是否被覆盖、是否连同 `/ui/generated/` SVG 一起复制；存档 / 读档 / 设置依赖目标项目默认 `screens.rpy` |
| 按钮点击报错 / 成就页无法打开 | 检查成就条件中的变量名是否存在于目标项目；`eval` 异常会按未解锁处理；在 Ren'Py 中运行 Lint 并点击每个按钮确认 |
| 成就界面已打开但全部未解锁 / Steam 不同步 | 解锁由 `stagelab_achievements_check()` 在每次 interaction 开始时判断：条件引用的变量是否在开始时满足、空条件才是始终解锁、`config.start_interact_callbacks` 是否生成 / 被覆盖；成就 screen 只读 `achievement.has`；Steam 同步还需安装 Steam Support、由 Steam 客户端启动、App ID 正确且 Steamworks 后台 API 名称一致（未在交付环境实机验证） |
| `config.steam_appid` 重复定义 / App ID 不生效 | 目标 `options.rpy` 已有同名 `define` 时只保留一处；检查 App ID 为合法数字（1–10 位且 ≤ 4294967295），空 / 非法时不生成 define；App ID 的 define 位于 `stage_ui.rpy` 顶部 |
| 成就 API 名称 / 图标在 Steamworks 报错 | API 名称须字母开头、字母 / 数字 / 下划线、4–128，建议大写 `ACH_*`，并与 Steamworks 完全一致（区分大小写，发布后不可改）；图标按 256×256 方形 PNG/JPG（最小 64×64）在 Steamworks 后台上传；StageLab 不上传图标 / 不调用 Steamworks 管理 API |
| `label splashscreen` 重复定义 | 目标项目已有 `label splashscreen`；删除 / 改名其中一份，或清空 StageLab 的开场 Logo 后重新导出（无 Logo 时 StageLab 不生成该 label） |
| 主菜单仍是默认样式 / `screen main_menu` 行为异常 | 检查 `stage_frontend.rpy` 是否已复制且未被覆盖；目标项目是否也定义了 `screen main_menu`（只保留一份并确认加载顺序）；Lint 是否报告 screen 相关错误；菜单 / 界面数据是否为空 |
| `stage_frontend.rpy` 报 `Preference(...)` / `Start()` / `MainMenu` / `Quit` 错误 | 这些是 Ren'Py 内置 Screen Action / Preference 动作。确认目标 Ren'Py 版本为 8.x 且 `Preference("display" / "skip" / "transitions", ...)` 参数与官方一致；检查是否有人工改写过 `stage_frontend.rpy`（覆盖） |
| 多套 UI 备用条件报 `NameError` / 永远不命中 | 备用条件里引用的变量没有在目标项目中声明（工程中应在「变量」页声明）；补齐 `stage_variables.rpy` 的 `default` 或目标项目变量后再 Lint / 实机验证。游戏进行中不依赖备用条件，如需切换请用时间轴「UI切换」点 |
| 启用对话界面后没有出现自定义对话框 / NVL | 确认「对话界面」页顶部「启用自定义界面」开关为开、导出了最新 `stage_frontend.rpy`，且目标工程没有同名 `say` / `nvl` screen 覆盖它；检查 `ui/generated/stagelab_dialogue_*` 与快捷按钮 SVG 是否一起复制；运行 Lint 查看 screen / Frame 报错 |
| 快捷按钮重复 / 原生快捷菜单仍出现 | 启用对话界面会生成空 `screen quick_menu(): pass` 覆盖目标工程默认快捷菜单；如果目标项目或其它插件重新定义了 `quick_menu` / 在 `say` / `nvl` 中追加 `use quick_menu`，请合并或关闭本开关；按钮动作中的 `history` / `save` / `load` / `preferences` 依赖目标工程同名 screen |
| 自定义 `say` / `nvl` 后 displayable id 或样式异常 | 目标工程自定义过 `screens.rpy` 的 `say` / `nvl` 时先检查 `window` / `what` / `who` / `namebox` 是否被同名覆盖与 `style_prefix` 继承顺序；真实 Ren'Py 的 screen 重绘 / 存档 / 加载顺序未在交付环境验证，请用 Lint 与实机逐项确认 |
| 菜单 / 开场图片不显示或比例不对 | 检查开场 Logo 与菜单背景的素材类型（必须是图片）并确认素材已复制；Logo 与菜单背景均按原始像素尺寸显示，不缩放，建议按 1920×1080 设计准备素材 |
| SVG 在目标环境显示异常 | Ren'Py 8.x 支持 SVG，但某些平台 / 导出方式可能不理想；可上传 PNG / WEBP 替换背景与立绘（素材库允许上传常见位图与 SVG） |

> **重要说明**：本次交付环境没有安装 Ren'Py SDK / Steam 客户端 / Steamworks，因此以上 Lint 结果、实机表现与 Steam 同步**尚未实际运行**。生成器按 Ren'Py 8.6 官方文档语法实现，并通过单元测试检查关键语句；请把首次 Lint 视为正式验收的一部分；真实 Steam 验收见 [steam-achievements-guide.md](steam-achievements-guide.md) 第 10 节。

## 生成语法逐项对照

以下内容是 `src/lib/compiler.ts` 的实际输出规则，注释示例省略（开启注释时才有）。完整字段见 [data-and-script-reference.md](data-and-script-reference.md#事件类型与字段)。

### 文件与入口

```renpy
label start:
    jump stage_classroom_dusk
```

- `label start` 始终跳到 `startStageId` 对应的舞台；若 `startStageId` 无效（体检会报错），回退到第一个舞台；没有舞台时 `return`。
- 每个舞台依次输出：舞台注释头、`label <舞台.label>:`、清理 UI（若工程存在任意 UI 叠加事件）、`scene` 背景（或裸 `scene`）、开场转场、按 `start` 升序的事件、末尾 `jump <默认后继>` 或 `return`。
- 同一 `start` 的事件保持数组中的原始顺序。

### 舞台开头与 UI 图层

```renpy
label stage_classroom_dusk:
    $ renpy.scene("ui")
    scene expression "bg/classroom_sunset.svg" as stage_bg
    with fade
    ...
```

- `$ renpy.scene("ui")`：**只要工程中任意舞台存在 UI 叠加（`layer: ui`）事件**，每个舞台开头都会生成；用于清空自定义 `ui` 图层，避免上一舞台的章节卡 / 地点标签残留。这是 `renpy.scene(layer="ui")` 的 Python 等价用法。
- `scene expression "<背景 fileName>" as stage_bg`：清空 master 并显示主背景；`stage.transition` 不是 `none` 时下一行 `with <transition>`。若舞台没有背景，输出裸 `scene`（体检会报 `stage-background`）。
- `stage_effects.rpy` 在 `init python:` 中注册图层：`renpy.add_layer("ui", above="master")`；UI 事件的 `show` 带 `onlayer ui`。因此 `scene` 清空 master 不会清掉 UI，镜头特效（作用于 master）也不会影响 UI。

### 对白

```renpy
akari "台词"  # 角色为 ADV 或 NVL 时，导出都是普通 say；NVL 角色在 NVL 段落外不会自动全屏
```

- 使用角色的 `id` 作为 say 对象；角色缺失时仍使用原 id（体检会报 `dialogue-character`）。
- 文本转义：`\` → `\\`，`"` → `\"`，换行 → `\n`，`[` → `[[`（防插值）；`{w}` 等标签保留。
- `duration` 不写入脚本，只用于时间轴、预览与注释。
- 使用 NVL 角色写 ADV 对白时，体检给 info 提示；导出仍是普通 `say`。

### NVL 段落

```renpy
nvl show dissolve
nvl clear
narrator_nvl "……"
shizuku_nvl "……"
nvl clear
nvl hide dissolve
```

- 无论配置如何，都以 `nvl show dissolve` 开始、`nvl clear`、逐行 say、`nvl clear`、`nvl hide dissolve` 结束；每行角色使用其自身的 NVL `id`。
- 行角色不存在：回退为 `narrator_nvl`（注释中说明）；行角色存在但不是 `kind=nvl`：仍输出该 id，并在注释中写警告（体检会报 `nvl-character-kind`）。
- `retro` 只影响预览与注释；`pageBreakBefore` 字段在当前编译器中**未使用**（保留字段）。
- `menu (nvl=True):` 仅由分支事件的「NVL 菜单」开关决定，不对 `nvl` 事件自动生效。
- NVL 的时长仅用于时间轴 / 预览节奏 / 注释；Ren'Py 的每行 NVL 对白仍会等待玩家点击。

### 立绘 / UI 叠加

```renpy
show expression "sprites/akari_smile.svg" as sprite_akari zorder 20:
    xanchor 0.5
    yanchor 0.5
    xpos 0.7
    ypos 0.72
    zoom 0.88
    alpha 0
    easein 0.75 xpos 0.7 ypos 0.72 alpha 1
```

UI 叠加仅多一个 `onlayer ui`：

```renpy
show expression "ui/chapter_card.png" as ui_chapter_card zorder 75 onlayer ui:
    ...
```

- 基础属性（自定义位置）：`xanchor 0.5`、`yanchor 0.5`、`xpos x`、`ypos y`、`alpha opacity`；无翻转时 `zoom scale`，翻转时 `xzoom -scale`、`yzoom scale`；`rotation` 非零时额外 `rotate <度>`；`zorder` 取整。
- 使用素材或事件的 `positionPreset` 时改为 Ren'Py 内建 `at left/center/right`：xpos+xanchor 0 / 0.5 / 1、ypos+yanchor 1（底部对齐）；内联 ATL 块只写 `zoom / xzoom / yzoom / alpha / rotate` 与滑入 `xoffset / yoffset`，不写位置属性，让原生变换继承生效。无预设时保持原有 `x / y` 输出。
- 入场动画（`entrance` 与 `entranceDuration`、`intensity`）：
  - `none`：只输出静态属性；
  - `fade`：初始 `alpha 0`，`easein dur alpha opacity`；
  - `slide_left / slide_right`：初始 `xpos = x ∓ intensity`、`alpha 0`，`easein dur xpos x ypos y alpha opacity`；
  - `slide_up / slide_down`：初始 `ypos = y ± intensity × (width/height)`，`easein dur xpos x ypos y alpha opacity`；
  - `zoom_in`：初始 `zoom = scale × (1 − intensity × 0.6)`、`alpha 0`，`easein` 到目标；`zoom_out`：初始 `zoom = scale × (1 + intensity × 0.5)`；
  - 水平翻转时 `easein` 行使用 `xzoom/yzoom` 而非 `zoom`。
- 同一个 `tag` 的后一次 `show` 会替换前一次（包括换表情）；`hide` 按 `tag` + 图层隐藏。
- 立绘 `scale` 是图片的显示缩放（Ren'Py `zoom` 语义），素材原始像素尺寸乘以 `scale` 即显示尺寸。

#### 位置预设与素材默认位置

在素材库把图片素材的「默认摆放（新插入）」设为左 / 中 / 右，或在检查器切换单个事件的「摆放方式（仅此事件）」后，导出代码直接使用 Ren'Py 内建变换：

```renpy
show expression "sprites/akari_smile.svg" as sprite_akari at left zorder 20:
    zoom 0.86
    alpha 0
    easein 0.6 alpha 1
```

滑入类入场在预设模式下使用 `xoffset / yoffset`（像素 = intensity × 工程宽度）做起始偏移，再 `easein ... xoffset 0 yoffset 0 alpha ...`；不覆盖原生位置。`left / center / right` 是 Ren'Py 自带的、在目标项目里可被重定义的变换；StageLab 只负责 `at` 引用与其余 ATL 属性。预览按素材记录的像素尺寸与底部对齐近似计算，旋转 / 翻转 / 缩放围绕 DOM 中心的近似与真实 Ren'Py 不完全一致，需按第 6 节清单实机确认。

素材库的默认坐标不是导出期的全局设置：它只在新事件插入时写入事件的 `x / y`；显式拖放到画布会覆盖预设 / 默认坐标并把该事件设为自定义。检查器的「设为该素材默认位置」保存的是素材级 `positionPreset` 或 `defaultX / defaultY`，不会批量改动已有事件。详细 UI 流程见 [user-guide.md](user-guide.md#素材默认位置与图层时间轴)。

### 隐藏与背景切换

```renpy
# 隐藏（有转场时）
hide sprite_akari
with dissolve

# 隐藏（无转场时）
hide ui_chapter_card onlayer ui

# 舞台中途换背景
show expression "bg/rooftop_night.svg" as stage_bg zorder -100
with dissolve
```

- 隐藏保留图层：UI 的 `hide` 带 `onlayer ui`；无转场时是单行。隐藏不会删除时间轴事件。
- 中途换背景使用 `show ... as stage_bg zorder -100`，不 `scene`，因此已有立绘保留；转场为 `none` 时不输出 `with`。
- 若背景素材设置了位置预设，舞台开场为 `scene expression "<fileName>" as stage_bg at left|center|right`，中途切换为 `show expression ... as stage_bg at ... zorder -100`；未设置时保持上面的全屏写法。背景预设也属于目标项目可重定义的 Ren'Py 内建变换，实际外观需实机确认。
- 转场白名单：`dissolve / fade / pixellate / move / vpunch / hpunch / blinds / squares / wipeleft / wiperight`；未知值回退为 `dissolve`（UI 中类型受限于固定列表）。`none` 不输出。

### 音频

```renpy
play music "bgm/after_school.wav" fadeout 1.5 fadein 1.2 loop volume 0.72
stop music fadeout 1.5
play sound "sfx/chime.wav" volume 0.32
play sound "sfx/loop.wav" loop volume 0.5 fadein 0.2
stop sound
```

- BGM 播放：`play music "<fileName>" fadeout <fadeOut> fadein <fadeIn> loop|noloop volume <volume>`（`fadeout/fadein` 始终输出，即使为 0；`volume` 限制在 0–1）。
- BGM 停止：`stop music fadeout <fadeOut>`；`fadeOut` 为 0 时使用 0.5。
- SFX 播放：`play sound "<fileName>" [loop] volume <volume> [fadein <fadeIn>]`；`fadeOut` 不用于 SFX。
- SFX 停止：`stop sound`（不输出 fadeout）。
- 播放事件缺少素材：输出注释 `# 警告：音频资产 ... 已跳过`；停止事件不需要素材。
- 通道固定为 `music` / `sound`；没有 `voice` / 自定义 audio 通道输出。
- 音频素材的 `fileName` 必须在 `game/` 下存在（`bgm/`、`sfx/` 等由上传类型决定）。

### 演出特效

| 类型 | 生成语句 | 参数换算 |
|---|---|---|
| 闪白 `flash` | `show screen fx_flash(duration=..., peak=..., color="#ffffff")` | `peak = clamp(intensity, 0.05, 1)`；`duration = max(0.1, duration)` |
| 镜头震动 `shake` | `camera at fx_shake(dur, strength)` | `strength = max(1, intensity × 32)` px；`dur = max(0.2, duration 或 0.45)` |
| 镜头推拉 `zoom` | `camera at fx_zoom(dur, strength)` | `strength = max(0.005, intensity × 0.14)`（推近 14% × 强度）；`dur = max(0.2, duration 或 1.0)` |
| 模糊 `blur` | `camera at fx_blur(dur, strength)` | `strength = max(0.5, intensity × 14)`；`dur = max(0.2, duration 或 0.7)` |
| 电影黑边 `letterbox` | `show screen fx_letterbox(duration=..., height=...)` | `height = clamp(0.04 + intensity × 0.1, 0.02, 0.3)`（单侧屏幕高度比例）；`duration = max(0.8, duration 或 2.0)` |

- `fx_shake / fx_zoom / fx_blur` 定义在 `stage_transforms.rpy`；`fx_flash_alpha / fx_bar_fade` 与两个 screen 定义在 `stage_effects.rpy`。
- 闪白与黑边由 screen 内的 `timer duration action Hide(...)` 自动隐藏，不占用 camera。
- 镜头 `camera` 同时只应有一个主变换；两个重叠的镜头特效会互相覆盖（体检 `camera-overlap` 警告）。UI 在独立 `ui` 层，`screens` 也不受 `camera` 影响。
- 特效时长会写入时间轴与预览，但 Ren'Py 中 `show screen` 不阻塞剧情；`camera` 变换也在后续对白期间持续执行。不要把需要精确等待的时序完全依赖在特效时长上。

### 功能按钮与成就浏览库

`stage_ui.rpy` 由「界面」页的「功能库」、成就页的 Steam 字段与舞台按钮生成；「脚本」页可直接查看，导出时若与 `/ui/generated/` 下的 SVG 一起复制即可使用。示例（节选）：

```renpy
# 合法非空 Steam App ID 时位于文件顶部（定义在成就 screen / init python 之前）
define config.steam_appid = 480

# 每个成就功能一个 init python 块：数据（含 steam / rare / icon）+ 解锁状态读取 + 进度
init python:
    stagelab_feature_feature_achievements_data = [
        {"id": "ach-first-step", "steam": "ACH_FIRST_STEP", "title": "初次见面", "description": "…", "hint": "…", "condition": "", "rare": False, "icon": ""},
        {"id": "ach-after-rain", "steam": "ACH_AFTER_RAIN", "title": "雨停之后", "description": "…", "hint": "…", "condition": "route_akari or route_shizuku", "rare": False, "icon": ""},
    ]
    def stagelab_feature_feature_achievements_rows():
        # bool(achievement.has(item["id"])) 读取已解锁状态；不再在 screen 中重新求值条件
        ...
    def stagelab_feature_feature_achievements_progress():
        ...

screen stagelab_feature_feature_achievements():
    modal True
    zorder 200
    ...

# 全局注册 / 自动解锁（所有成就库共用；位于成就 screen 之后、舞台按钮 screen 之前）
init python:
    stagelab_achievement_entries = [
        {"id": "ach-first-step", "steam": "ACH_FIRST_STEP", "condition": "", "rare": False, "icon": ""},
    ]
    def stagelab_achievements_check():
        # 每次 interaction 开始由 config.start_interact_callbacks 调用：
        # 空条件 = 始终解锁；非空条件 eval（异常跳过）；未解锁才 grant；有变化才 sync
        ...
    for _ach in stagelab_achievement_entries:
        achievement.register(_ach["id"], steam=_ach["steam"])
    config.start_interact_callbacks.append(stagelab_achievements_check)

# 属于某个舞台的按钮 screen（screens 层，zorder 150）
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

- 在每个舞台开头（转场之后），`script.rpy` 会先 `hide screen` 所有已生成的 `stagelab_ui_*`，再 `show screen` 当前舞台的按钮 screen；没有按钮的舞台只 `hide`。最后一个舞台 `return` 前再 `hide` 当前按钮 screen；多套 UI 时 `script.rpy` 仍只使用舞台级名称（该名称是分发 screen，内部用 `use` 选择套件）；
- 按钮动作按功能生成：成就 → `Show("stagelab_feature_*")`；存档 / 读档 / 设置 → `ShowMenu("save" / "load" / "preferences")`；自定义 → `Show` / `ShowMenu` / `Jump`；
- 按钮样式通过 `Frame("ui/generated/*_idle.svg", n, n)` 与 `hover_background` 实现；`n = clamp(round(radius + borderWidth + 2), 4, 42)`；
- 可见条件会生成 `if 条件:` 包裹按钮；条件与成就条件都使用 StageLab 表达式子集，成就条件在导出后由 `stagelab_achievements_check()` 在每次 interaction 开始时于 Ren'Py store 中 `eval`（空条件始终解锁，异常保持未解锁）；首次满足时 `achievement.grant(id)`，有变化才 `achievement.sync()`；解锁写入本地 persistent，变量回落不撤销；
- 成就浏览 screen 的图标在 `icon` 有效时以 56×56 显示、否则 ★/☆；`rare` 为真时标题追加 `  ·  稀有`；API 名称非法时注册表回退为推导安全名（体检报错）；合法 App ID 生成 `config.steam_appid`，为空 / 非法不生成；无成就时不生成注册 / 回调；关闭注释只去掉注释。Steam 规则与限制见 [steam-achievements-guide.md](steam-achievements-guide.md)（真实 Ren'Py / Steam 未验证）；
- `stage_effects.rpy` 与 `stage_ui.rpy` 都使用 `Solid(...)` 与 `screen` 语法；目标项目应保留默认 `screens.rpy`（存档 / 读档 / 设置依赖它）。完整规则、数据与排错见 [ui-editor-guide.md](ui-editor-guide.md)。

### 开场、菜单与多套 UI

`stage_frontend.rpy` 由 `opening`、`uiSets` 与 `features` 数据生成；完整字段、编辑器用法、动作表与验收清单见 [menus-and-splash-guide.md](menus-and-splash-guide.md)。生成规则摘要（节选，注释省略）：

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

screen stagelab_menu_main_default():
    add Solid("#101522")
    add "bg/classroom_sunset.svg" xalign 0.5 yalign 0.5
    add Solid("#00000061")
    text "雨停之后" xpos 960 ypos 280.8 xanchor 0.5 yanchor 0.5 size 68 color "#fff6e9" bold True
    button:
        ...
        action Start()

screen main_menu():
    tag menu
    use stagelab_menu_main_default

screen stagelab_menu_settings():
    modal True
    zorder 230
    key "game_menu" action Hide("stagelab_menu_settings")
    use stagelab_menu_settings_default

screen stagelab_menu_ingame():
    modal True
    zorder 220
    key "game_menu" action Hide("stagelab_menu_ingame")
    use stagelab_menu_ingame_default

screen stagelab_menu_pause():
    modal True
    zorder 220
    key "game_menu" action Hide("stagelab_menu_pause")
    use stagelab_menu_pause_default
```

- **开场 Logo**：每个 Logo 一个 `screen stagelab_splash_logo_<N>`，`label splashscreen` 依次 `show screen ... [with Dissolve(fade)]` → `$ renpy.pause(duration)`（不允许跳过时为 `$ renpy.pause(duration, hard=True)`）→ `hide screen ...`；全部结束后 `return`。没有 Logo 时不生成 `label splashscreen` 与这些 screen；如果目标工程已有 `label splashscreen`，两者同名，必须先删除 / 改名旧的。标题 / 副标题 / 提示文字分别固定在 72% / 81% / 93% 高度，Logo 图片按原始像素尺寸显示在 38% 高度锚点（无缩放）。
- **菜单内容 screen**：每套 UI 的四类菜单分别生成 `stagelab_menu_<kind>_<setSlug>`；背景色 `add Solid(...)`、可选背景图（不缩放、居中）、可选遮罩（`#rrggbb` + 两位十六进制透明度，仅在遮罩不透明度大于 0.005 时生成）、标题 / 副标题 `text`（中心锚点与归一化坐标换算为设计像素），以及按钮（`Frame("ui/generated/...svg", n, n)` 与 `hover_background`、居中 `text`、可见条件 `if`）。开始菜单默认标题字号 68，其余内容由数据决定并被夹紧。
- **菜单入口**：开始菜单覆盖 `screen main_menu()` 并带 `tag menu`（不绑定关闭键）；设置菜单入口 `screen stagelab_menu_settings()` 为 `modal True`、`zorder 230` 并带 `key "game_menu" action Hide("stagelab_menu_settings")`；`stagelab_menu_ingame` / `stagelab_menu_pause` 为 `modal True`、`zorder 220` 并带各自的 `key "game_menu" action Hide("入口 screen")`。浮层显示时 Esc / 右键关闭当前浮层，不会打开 Ren'Py 原生游戏菜单；没有生成用来打开浮层的按键。多套 UI 时入口 screen 先 `if stagelab_active_ui_set:` 按活动套件 `use`，外层再按 `condition` 的 `if / elif` / `else` 回退默认套件；单套 UI 保持旧的直接 / 条件分发。
- **菜单按钮动作**：`start → Start()`、`load/save/preferences → ShowMenu("load" / "save" / "preferences")`、`open_settings → Show("stagelab_menu_settings")`（在游戏进行中 / 暂停浮层中被包裹为 `[Hide("当前入口"), Show("stagelab_menu_settings")]`）、`close_menu → Hide("入口 screen")`、`main_menu → MainMenu(confirm=True)`、`quit → Quit(confirm=True)`、`pref_display_window/fullscreen → Preference("display", "window" / "fullscreen")`、`pref_skip_seen/all → Preference("skip", "seen" / "all")`、`pref_transitions_all/none → Preference("transitions", "all" / "none")`；`feature` 使用绑定功能的动作；`custom_screen / custom_menu / custom_jump → Show / ShowMenu / Jump("目标")`。开始菜单的 `close_menu` 与设置菜单的 `open_settings` 在编译时跳过，其余不适合当前菜单的动作在体检中给 warning 但仍会生成。
- **浮层动作组合**：开始菜单内的动作直接输出，不包裹 `Hide`；浮层内的 `close_menu` 输出 `Hide("入口 screen")`；6 个 `pref_*` 直接输出并保持设置浮层打开；其余离开浮层的动作（包括 `open_settings`、`preferences`、`feature`、自定义动作、`start/load/save/main_menu/quit`）输出 `[Hide("入口 screen"), 动作]`。例如 `[Hide("stagelab_menu_ingame"), ShowMenu("save")]`、`[Hide("stagelab_menu_ingame"), Show("stagelab_menu_settings")]`、`[Hide("stagelab_menu_pause"), Show("stagelab_menu_settings")]`。因此从游戏进行中 / 暂停菜单打开设置时当前菜单先隐藏，关闭设置后直接回到游戏（不会回到原菜单，也避免在原生 save / load / preferences 界面上方叠两个 modal）；从开始菜单打开设置只是 `Show("stagelab_menu_settings")`，叠在主菜单上，关闭后回到开始菜单。设置内的 `preferences`（原生设置）、`feature`、自定义动作、`quit/main_menu` 等也先隐藏设置。设置 `zorder 230`、进行中 / 暂停 `zorder 220` 用于区分层级。
- **多套 UI 的舞台按钮**：单套 UI 时保持 `stagelab_ui_<舞台 label>`；多套 UI 时为有按钮的舞台中的每个有按钮套件生成 `stagelab_ui_<setSlug>_<舞台 label>`，舞台级 `stagelab_ui_<舞台 label>` 变成带 `zorder 150` 的分发器：先按 `stagelab_active_ui_set` 使用对应套件按钮（该套件无按钮时不显示且不 fallback），活动 UI 为空时才按备用条件 / 默认套件。没有按钮的套件 / 舞台不会生成 screen。
- **时间轴 UI 切换**：多套 UI 或存在 `ui_switch` 时 `stage_ui.rpy` 生成 `default stagelab_active_ui_set = ""`，`script.rpy` 的 `label start` 写入第一套 UI 的 slug；每个切换点生成 `$ stagelab_active_ui_set = "<目标 slug>"`，同一时刻的切换点先于其他事件执行。变量跨舞台保持、随存档 / 回滚保存；舞台 label 不重置它。目标套件缺失时回退第一套并报 `ui-switch-target`；备用 `condition` 只作为活动 UI 为空时的回退。
- **菜单按钮 SVG**：导出 ZIP 时 `getGeneratedFrontendAssets(project)` 为每个有效菜单按钮生成 `ui/generated/stagelab_button_<按钮 id>_{idle,hover}.svg`（与舞台按钮同一命名规则与 96×96 9-slice 源图）；`stage_frontend.rpy` 用 `Frame(...)` 引用它们。这些 SVG 不受手动覆盖文本文件的影响，导出时始终按当前数据生成。
- **注意**：以上 screen / action 均按 Ren'Py 8.x 文档编写并由生成器单元测试检查关键片段；本环境未安装 Ren'Py SDK，尚未运行官方 Lint 或实机。`stage_frontend.rpy` 的 `key "game_menu"` 只在浮层显示时关闭浮层，没有生成打开菜单的按键、音频暂停或自动弹出逻辑；游戏进行中 / 暂停菜单的入口按钮来自「界面」页的功能与舞台按钮（`settings_menu` / `ingame_menu` / `pause_menu`）。`key "game_menu"`、`Hide`/`Show` 顺序与 `Preference(...)` 等都需要在 Ren'Py 中按 [menus-and-splash-guide.md](menus-and-splash-guide.md) 的清单实机验收。

### 对话 / NVL 界面（启用时）

默认 `Project.dialogueUi.enabled = false`，此时不会生成任何 `say` / `nvl` 覆盖。启用后 `stage_frontend.rpy` 末尾追加：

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
            xysize (280, 60)
            background Frame("ui/generated/stagelab_dialogue_adv_default_namebox.svg", 16, 16)
            padding (0, 0, 0, 0)
            text who id "who":
                xalign 0.5
                yalign 0.5
    if not renpy.variant("small"):
        add SideImage() xalign 0.0 yalign 1.0
    # 每个快捷按钮：button + xpos/ypos/xanchor/yanchor/xysize/background/hover_background/action/text

screen say(who, what):
    use stagelab_say_default(who, what)

screen quick_menu():
    pass
```

- 每套 UI 生成 `screen stagelab_say_<slug>(who, what)` 与 `screen stagelab_nvl_<slug>(dialogue, items=None)`；多套 UI 时入口 `screen say` / `screen nvl` 先按活动 `stagelab_active_ui_set` 选择，再以默认套件兜底；单套 UI 直接 `use`。
- 面板背景：图片素材 → `Frame("<fileName>", imageBorder, imageBorder)`；否则用生成的 96×96 SVG 9-slice。缩放比例写入 ATL `zoom`；位置 / 基础尺寸 / 内边距 / 名牌分别映射到 transform、`xysize`、`padding`、`namebox`。
- NVL 使用 `style_prefix "nvl"`、`window id "window"`、`vbox id "vbox"`、`for d in dialogue` 的 `d.window_id` / `d.who_id` / `d.what_id`、`spacing` 与 `if items:` 的 `textbutton i.caption action i.action`。
- 快捷按钮使用 Ren'Py 动作（`ShowMenu(...)`、`Skip()`、`Preference(...)`、`QuickSave()`、`HideInterface()` 等）；`history` / `save` / `load` / `preferences` 依赖目标工程对应 screen。
- 空 `screen quick_menu(): pass` 覆盖目标工程默认快捷菜单，避免与自定义按钮重复；如目标工程有自定义 `quick_menu` 扩展，请先合并 / 关闭本开关。
- 资源：`ui/generated/stagelab_dialogue_<mode>_<slug>_<window|namebox>.svg`（无图片背景时）与 `..._btn_<buttonId>_{idle,hover}.svg`；ZIP 导出会写入 `game/ui/generated/`。
- **注意**：`screen say` / `screen nvl` 会与目标工程 `screens.rpy` 中的同名 screen 发生覆盖，与目标项目自有 `say` / `nvl` / `quick_menu` 扩展的加载顺序、displayable id、`style_prefix`、9-slice 与 NVL `items` 需要真实 Ren'Py Lint / 实机确认；本环境未验证。

### 来自「墨稿」写作 PWA 的剧稿

写作 PWA 导入的舞台与普通 StageLab 舞台没有导出差异；它们会出现在 `script.rpy` 的 `label stage_writer*:` 中，台词 / 选项照常编译。

- 占位背景作为 `game/bg/writer_placeholder*.svg` 导出（每次导入都会新增一个）；在 StageLab 舞台设置里换成真实背景后，旧占位素材仍可能留在工程素材库中，可在导出前删除未使用素材；
- 灵感便签注释文件 `writer_notes.rpy` 属于手写文件（`customFiles`），会原样进入 ZIP；每行以 `#` 开头，Ren'Py 会忽略；不参与 `stage_ui.rpy` 等自动生成文件；
- 「墨稿」写作 PWA 导出的 `.stagewriter.json` 可直接导入；StageLab 导入在浏览器中完成（手机端可先通过下载 / 分享把文件传到电脑）。独立 Android APK 已移除，不再提供 APK 导出 / 文件选择器说明，详见 [writer-app-guide.md](writer-app-guide.md)；
- 未写目标的选项在 StageLab 中保持未连接；导入时只有「场景最后一段且后面还有场景」的选择会自动指向下一场。导出前请在路线图补连，或回到写作 App 用 `-> 场景标题` 显式指定；
- 自动创建的导入角色 id 为 `char`、`char_2` 等（显示名保留你在写作 App 中写的名字）；如果目标 Ren'Py 项目已有同名变量 / 角色，请按「合并到已有项目」的冲突清单处理。

### 分支选择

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

    # 未指定目标舞台的选项：选择后继续执行菜单后的语句
```

- `prompt` 非空时作为 `menu` 块内的 say 提示语输出；为空时没有提示行。
- `nvlMenu` 为 true 时输出 `menu (nvl=True):`，否则 `menu:`。
- 选项条件原样写为 `"选项" if <条件>:`；条件由 StageLab 的表达式子集校验（见下节）；**不会**自动改写条件中的变量名。
- 变量操作输出：`set → $ var = value`、`add → $ var += value`、`sub → $ var -= value`、`toggle → $ var = not var`；值的格式由变量类型决定（int 截断、float 三位小数、bool `True/False`、str 加引号）。
- 有目标舞台时输出 `jump <目标舞台 label>`；没有目标时不生成 jump，仅注释说明。`menu` 之后的语句是这些无目标选项的继续执行位置。
- 舞台末尾的默认后继 / `return` 在所有选项都带 `jump` 时是不可达兜底；Ren'Py 运行时会直接跳走。

### 变量与角色声明

```renpy
# stage_variables.rpy
default route_akari = False
default affection_akari = 3
default remembered_rain = False

# stage_characters.rpy（节选）
define narrator_nvl = nvl_narrator
define me = Character("我", color="#c7d2fe")
define akari = Character("明里", color="#ffbf85")
define akari_nvl = Character("明里", color="#ffbf85", kind=nvl)

# 可选：在「字体与排版」中设置 ADV / NVL 全局字体与角色字体 / 台词颜色时追加
# style say_dialogue:
#     font "fonts/adv.ttf"
# style say_label:
#     font "fonts/adv.ttf"
# style nvl_dialogue:
#     font "fonts/nvl.otf"
# style nvl_label:
#     font "fonts/nvl.otf"
# style nvl_thought:
#     font "fonts/nvl.otf"
# define akari = Character("明里", color="#ffbf85", what_color="#fff0dd", who_font="fonts/hero.otf", what_font="fonts/hero.otf")
```

- 每个变量输出 `default <name> = <初始值>`。`int` 初值截断为整数，`float` 初始值格式化为 3 位小数并在需要时补 `.0`，`bool` 输出 `True/False`，`str` 双引号转义。类型不匹配时体检给 warning，导出仍按变量类型强制格式化。
- 角色 `Character(显示名, color=..., kind=nvl)`；`kind` 非 nvl 时不写 `kind`（默认 ADV）。设置了台词颜色或角色字体时追加 `what_color=...` 与 `who_font=...` / `what_font=...`（仅在字体素材存在且为 TTF / OTF 时生成）；无角色字体时由 `style say_* / nvl_*` 的全局字体生效。
- `isNarrator` 为 true：
  - `narrator`（ADV 且 id 为 narrator）：不输出 define，使用内置 narrator；
  - 其他 ADV 旁白：`define <id> = narrator`；
   - NVL 旁白：默认 `define <id> = nvl_narrator`；
   - 如果旁白设置了独立字体或台词颜色：改为 `define <id> = Character(None, …)`（NVL 旁白带 `kind=nvl`，写入 `what_color` / `who_font` / `what_font`）；仅设置姓名 / 主题色的旁白仍使用内置定义。
- 角色 id 重复时只保留第一个生成的 define（体检报 `character-duplicate`）。
- 手写的角色 / 变量 / `define` 不在此范围；请在脚本页或目标项目里维护。

### 注释与去注释

```renpy
# [Ren'Py原生功能 | scene 原生功能：bg/classroom_sunset.svg 作为舞台背景显示在 master 图层]
scene expression "bg/classroom_sunset.svg" as stage_bg  # [Ren'Py原生功能 | scene 原生功能：...]
```

- 注解标签固定为 `[Ren'Py原生功能 | 类型] 说明`（`RENPY_NOTE_TAG`）；行内注解以两个空格 + `#` 开头；舞台 / BGM 等事件前有独立注释行；`# 关键词：` 给出原生写法提示；`# 备注：` 来自事件 `note`。
- 关闭注释：`compileProject({ annotations: false })` 会去掉所有以 `#` 开头的整行，并删除行尾的 `  # [Ren'Py原生功能...`，再压缩 3 个以上连续空行；手写 / 覆盖内容不受影响。
- 文件名、路径与注释都是 UTF-8 文本；ZIP 打包时脚本以字符串写入，素材以原始字节写入。

## 条件表达式子集与限制

StageLab 的选项条件、UI 套件备用条件、菜单按钮可见条件、体检 / 预览使用同一个**安全表达式求值器**（`src/lib/expr.ts`），不执行任意 Python：

- 支持：整数 / 小数（可用下划线）、单双引号字符串、`True / False / None`、变量、`+ - * / % //`、`== != > < >= <=`、`and / or / not`、`in / not in`（右侧字符串时做子串判断）、括号；
- 白名单函数：`abs`、`min`、`max`、`len`、`int`、`float`、`str`、`bool`；
- 不支持：属性访问、下标 / 列表 / 字典字面量、赋值、三元表达式、f-string、方法调用、任意 Python 函数（如 `renpy.` 或自定义函数）。
- 校验时以**变量的初值**作为作用域；未定义变量按 `undefined`（falsy）参与；条件为空视为 `True`。
- 预览与选择分支使用运行时变量快照，语义与校验器一致。
- UI 套件备用条件与菜单 / 舞台按钮可见条件在导出时原样写入 Ren'Py screen 的 `if / elif`；StageLab 只用变量初值做语法与预览校验，运行时按 Ren'Py store 中的当前值求值。因此条件里引用的变量必须在目标项目中存在（在 StageLab 中由「变量」页声明）。注意：非默认 UI 套件的条件为空时不会作为**备用条件**选中（生成器先跳过空条件，不适用「空条件视为 True」）；默认套件的条件始终被忽略。游戏开始后活动 UI（默认第一套 / 时间轴切换）优先于备用条件；`stagelab_active_ui_set` 才是主要分发依据。
- 如果你的条件必须使用完整 Python（例如调用函数），可以：在 StageLab 中写一个近似条件用于校验 / 预览，导出后手动修改实际 `script.rpy`（并接管 `script.rpy` 为手动覆盖）；但这样 Ren'Py 与 StageLab 预览的判定可能不同，需要自行保证一致。

## Web / HTML5 发布说明

- StageLab 编辑器本身是纯静态 Web 应用（`npm run build` → `dist/`，`base: './'`），可以部署到任意静态服务器；本机没有后端。
- 导出的 Ren'Py 工程可在 Ren'Py 8.x Launcher 中按官方流程构建为 Web / HTML5 版本。Web 发布能力、浏览器音频解码与资源格式要求以你使用的 Ren'Py 版本的 [Web / HTML5 文档](https://www.renpy.org/doc/html/web.html) 为准。
- 未配置「字体与排版」时，文字与 UI 字体取决于目标 Ren'Py 项目默认 GUI；中文显示需要确认项目字体覆盖中文字符（默认 GUI 字体可能无法显示全部中文，建议在 Ren'Py 项目中配置支持中文的字体）。配置后，ADV / NVL 对白与说话者分别使用 `stage_characters.rpy` 中的字体素材路径，字体文件随 `game/fonts/` 一同构建；但 NVL 窗口标题、页码等 screen 级 UI 字体仍由目标 GUI 决定。演示素材文字为图片（章节卡 / 地点标签），由素材本身渲染字体。
- 构建为 Web 后，素材路径大小写、音频格式、SVG 渲染与本地开发环境可能不同，请以 Web 构建实机为准；StageLab 不包含 Ren'Py Web 运行时，也不替代这项验收。
- 演示音频为 32kHz 单声道 16-bit WAV、素材为 SVG / PNG，体积小；实际发布前按目标平台要求评估格式与体积。

## 已知导出边界

- 未包含 Ren'Py 官方 GUI（`gui.rpy` / `screens.rpy` / `options.rpy`），也不会覆盖已有 GUI；预览中的复古 NVL 与对话框只是 StageLab 的显示近似。
- 字体与排版：仅 `.ttf` / `.otf` 字体素材会随工程导出到 `game/fonts/`；`stage_characters.rpy` 使用 `style say_* / nvl_*` 覆盖默认样式并可用 `Character(who_font / what_font / what_color)` 覆盖角色。目标工程已有同名 `style` 时的初始化顺序、缺少字形时的字体回退、`Character(who_font=...)` 对 `kind=nvl` 角色的实际效果均**未在真实 Ren'Py 8.x 中验证**；如与目标工程 GUI 冲突，请合并 / 调整 `stage_characters.rpy` 或目标 `screens.rpy`。浏览器预览使用 FontFace，不能代表 Ren'Py 的字体渲染。
- 舞台 UI 按钮是舞台级（不是时间轴事件），不会写入 Ren'Py 主菜单；自定义功能不会自动生成目标界面；生成的 `Frame("*.svg", n, n)` 9-slice 与成就条件 `eval` 尚未在 Ren'Py 实机验证，请在 Lint 与点击测试中确认。主菜单 / 设置 / 进行中 / 暂停菜单由「开场菜单」页另行生成到 `stage_frontend.rpy`，开始菜单会覆盖 `screen main_menu()`；`label splashscreen` 与目标工程重名时需处理；菜单入口（进行中 / 暂停）依赖舞台按钮或项目自定义按键来打开，不生成打开按键；浮层显示时 `key "game_menu"` 让 Esc / 右键关闭浮层（开始菜单不绑定）。
- 开场 / 菜单 / 多套 UI 的 screen 与 action 尚未在 Ren'Py SDK 中实机验收：生成器只做语法与结构检查；`Preference(...)` 偏好按钮、`modal` 叠层与 zorder、`key "game_menu"` 的 Esc / 右键行为、从游戏中 / 暂停菜单打开设置时先 Hide 当前入口的顺序、活动 UI / 备用条件的 `if / elif / else` 分发、`default stagelab_active_ui_set` 的 screen 重绘与存档 / 回滚 / 返回主菜单行为、时间轴 `$` 赋值与同刻顺序、`renpy.pause(..., hard=True)` 与菜单按钮 SVG 的 9-slice 需要按 [menus-and-splash-guide.md](menus-and-splash-guide.md) 的清单逐项确认。
- Steam 成就的 `config.steam_appid`、`achievement.register / grant / has / sync`、`config.start_interact_callbacks`、Steam Support 自动同步、真实 Steamworks 后台成就 / 图标与 `run` 启动均**未在真实 Ren'Py / Steam 验证**；StageLab 不调用 Steamworks 管理 API、不上传图标、不创建成就；`rare` 只是 StageLab / 清单字段，Steam 稀有由 Valve 按全球解锁率判定；清单不是 Steamworks 官方导入格式；API 名称发布后不可改；直接 Ren'Py 对接同步不写清单 / README；`config.steam_appid` 与目标 `options.rpy` 只能保留一处；详见 [steam-achievements-guide.md](steam-achievements-guide.md) 第 10 节。
- NVL 的 `pageBreakBefore` 字段、`config.nvl_paged_rollback` 等高级选项不会自动写入；可在目标项目手动添加。
- 无 `call / return` 子程序、无 `label` 参数、无内嵌 Python 块、无 `show layer`、无多段 ATL；这些可在导出后的手写脚本或覆盖文件中补充。
- 跨平台浏览器 / Ren'Py 差异、`Lint` 与真实 Steam 同步尚未在本环境实际执行；`samples/rain-letter-renpy.zip`（约 2.60 MB / 2,723,268 字节，含 `STEAM_ACHIEVEMENTS.json`）与 `samples/rain-letter-renpy/` 是演示工程直接导出的干净样本，可用于核对。
- 重新导出不会合并旧导出中的手工改动；所有修改应保存在 StageLab（脚本覆盖 / 手写脚本）或目标 Ren'Py 项目中，并明确唯一来源。

更完整的官方章节与设计推导见 [renpy-doc-notes.md](renpy-doc-notes.md)；验收流程见 [testing-and-acceptance.md](testing-and-acceptance.md)。
