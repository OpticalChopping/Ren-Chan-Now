# 本机 Ren'Py SDK 开发对接指南

> 本文说明 StageLab 的 **Ren'Py 开发对接**（顶部「Ren'Py 对接」/ 工程菜单「Ren'Py 对接与调试…」/ 导出弹窗「Ren'Py 对接…」）：在本机启动器下配置 Ren'Py SDK 与目标工程路径，直接把当前 StageLab 工程同步进目标工程的 `game/`，并在 StageLab 内调用 SDK 运行 **Lint** 或 **启动游戏**。
>
> 对应代码状态：2026-12-17。交付环境**没有安装真实的 Ren'Py SDK**：功能实现依据 Ren'Py 官方 CLI 文档，自动化验证使用自建的 **fake SDK / fake 工程**；真实 SDK 的 Lint、启动与 Windows 控制台捕获仍待验收（见第 6 节）。ZIP 导出与手工导入见 [export-and-renpy-guide.md](export-and-renpy-guide.md)，首次使用的编辑器操作见 [user-guide.md](user-guide.md)。

## 1. 这个功能解决什么问题

打包 ZIP 适合交付与版本存档，但本机反复调试时每次都要下载、解压、复制、启动，流程较长。**Ren'Py 开发对接**把这条回路缩短为：

1. 在 StageLab 里修改舞台、脚本、菜单或素材；
2. 点击「同步并启动游戏」，把当前工程的有效脚本、生成 SVG 与素材直接写进本机目标 Ren'Py 工程的 `game/`，并调用 SDK 启动游戏；
3. 出问题时点击「运行 Lint」，在同一个弹窗里查看输出；修完后再同步、再启动。

它不是把 Ren'Py 运行时搬进浏览器：预览仍是 StageLab 自研引擎，**要看到真实 Ren'Py 渲染与交互仍必须用 Ren'Py SDK 运行**；对接只把「同步 + Lint + 启动」放进编辑器回路，也不会替你编辑目标工程的 `screens.rpy` / `options.rpy` / `gui.rpy`（永远跳过）。

与 ZIP 导出的逐项对比见 [export-and-renpy-guide.md](export-and-renpy-guide.md#zip-导出-vs-本机-renpy-开发对接)；简言之：ZIP 用于交付 / 新项目，直接同步面向已存在的本机目标工程，跳过受保护核心文件、默认备份被覆盖文件，并能直接在弹窗内跑 Lint / 启动。

**前提**：

- 通过本地启动器访问 StageLab（`npm run preview` / `StageLab.bat` / `npm run launch`）；**静态托管、`npm run dev`、`npm run preview:vite`、局域网模式不可用**；
- 本机已安装 Ren'Py 8.x SDK（解压版即可，无需安装到系统）；
- 已用 Ren'Py Launcher 创建好一个 1920×1080 的目标工程（至少有 `game/`）；

### 1.1 入口

三个入口打开同一个弹窗，标题 **Ren'Py 开发对接**（eyebrow：`REN'PY SDK LINK · LOCAL DEV`）：

- 顶部工具栏右侧的**链接图标按钮**，`aria-label="Ren'Py 对接"`，悬停提示「Ren'Py 对接：配置 SDK 与目标工程，直接同步、Lint 或启动游戏」；
- 工程菜单（点击左上角工程名）里的 **「Ren'Py 对接与调试…」**；
- 导出弹窗底部页脚的 **「Ren'Py 对接…」**。

帮助弹窗也加入了 Ren'Py 对接的说明框。它是模态弹窗、不新增标签页；当前顶部导航共 **9 个页面**（「对话界面」与「成就」是后来新增的页面，但对接本身仍不是页面）。

> 若通过静态托管 / 局域网打开，或本地启动器被禁用，弹窗会显示「无法连接 StageLab 本地启动器」并提示改用 `StageLab.bat` 或 `npm run preview`。弹窗内的错误文本来自本地 API 的响应，直接按提示处理即可。

![Ren'Py 开发对接弹窗（fake SDK 演示环境）](../screenshots/29-renpy-link-dialog.png)

> 截图 29–31 由 `npm run check:renpy` 使用隔离的 **fake SDK / fake 工程** 生成，路径与版本号都是测试值，**不是**真实 Ren'Py 安装的界面。

### 1.2 首次配置（第 1 节「配置路径」）

1. 打开弹窗，本地启动器会自动读取已保存的配置并检测 SDK / 目标工程；
2. 在 **Ren'Py SDK 目录** 输入框填入或粘贴 SDK 根目录（Windows 通常是包含 `renpy.exe` 的文件夹；macOS / Linux 是包含 `renpy.sh` 的文件夹），或点 **浏览…** 用内置文件夹选择器选择；
3. 在 **目标 Ren'Py 工程根目录** 填入目标工程根目录（内含 `game/`），或点 **浏览…** 选择；**也可以直接选 `<工程>/game`**，保存时自动归一化为工程根目录；
4. 点击 **保存并检测**（或按输入框内 `Enter`）。保存成功会弹出 Toast，两张状态卡显示检测结果；路径未保存时顶部会提示「路径已修改但尚未保存」；
5. 状态卡变绿后即可进入第 2 节。`重新检测` 会重新读取配置并调用检测，不保存未提交的输入。

**路径规范化规则**（保存 / 检测时执行）：

| 输入 | 处理 |
|---|---|
| 路径两端空白 | 去除 |
| 被一对英文双引号 / 单引号包裹（例如资源管理器「复制为路径」） | 去掉外层引号 |
| `~`、`~/…`、`~\…` | 展开为当前系统用户主目录 |
| 选中 `renpy.exe` / `renpy.sh` / `renpy.py` 文件 | 归一化为其所在文件夹（SDK 根目录） |
| 选中 `<工程>/game` 文件夹 | 归一化为其父目录（工程根目录） |
| 选中完整 SDK 下的 `renpy` 库子目录 | 若上级目录是有效 SDK，则归一化为 SDK 根目录；否则报错请选择 SDK 根目录 |
| 不存在的路径 / 非法路径 | **仍会保存**，随后状态卡显示「不存在 / 未通过检测」及原因；修正或重新选择后再保存 |

**配置的保存位置与作用域**：

- 配置文件是本地启动器所在用户目录下的 **`~/.stagelab/renpy-link.json`**（Windows 为 `%USERPROFILE%\.stagelab\renpy-link.json`）。可用环境变量 `STAGELAB_CONFIG_DIR` 指定其它目录；弹窗第 1 节底部会直接显示实际 `configFile` 路径。
- 这是**按操作系统用户共享的全局配置**，不是 StageLab 工程数据：切换 / 新建 StageLab 工程不会自动切换目标 Ren'Py 工程，配置也不会随工程 JSON 导出或上传；多个 StageLab 工程若要用不同目标，需要在弹窗中重新选择目标工程。换目标 Ren'Py 工程路径时旧的「上次同步」会被清空，只改 SDK 路径不清空。
- 配置只写入本机，不上传网络，也不经过 StageLab 的工程存储或浏览器 IndexedDB。同目录另存有 `last-lint.txt`（最近一次 Lint 报告，见第 4 节）与 `lastSync` 字段（上次同步时间、文件数、批次、备份目录等）；这些都是本机辅助文件，可删除，重新打开弹窗会重建默认值。

## 2. 检测规则与文件夹选择器

### 2.1 SDK 检测（状态卡「Ren'Py SDK」）

| 检查 | 说明 |
|---|---|
| 启动器可执行文件 | Windows 必须有根目录下的 `renpy.exe`；macOS / Linux 必须有 `renpy.sh`。没有时提示选择完整的 SDK 根目录（而不是 `renpy` 库目录） |
| SDK 布局 | 根目录下必须有 `renpy/` 文件夹或 `renpy.py` 文件；缺失时提示可能不是完整 SDK |
| 可执行权限 | macOS / Linux 上 `renpy.sh` 没有可执行权限时给 warning：`chmod +x renpy.sh`；Windows 不检查 |
| 版本号 | 先读 `renpy/vc_version.py` 中的 `version`（兼容读取 `vc_version`）；读不到时用 `<exe> --version`（8 秒超时，成功结果缓存 10 分钟）。状态卡显示版本来源（`renpy/vc_version.py` 或 `--version`） |
| 平台 | 状态卡同时显示本地服务的 `process.platform` |

状态卡绿色时显示可执行文件完整路径与版本；黄色 / 红色时显示错误原因。版本未知但布局有效时显示「已检测到 SDK」。

### 2.2 目标工程检测（状态卡「目标 Ren'Py 工程」）

- 必须有 `game/` 子目录；不存在时状态卡报错并保持红色，不能同步（**注意：`game/` 缺失不是“警告”，是检测不通过**）。
- 检查 `game/` 下是否有 `screens.rpy`、`options.rpy`、`gui.rpy`、`script.rpy`；**缺少核心文件只是 warning，不阻止同步 / Lint**（但 Lint / 启动可能失败；建议先用 Ren'Py Launcher 新建标准工程）。
- 统计 `.rpy` 数量：在 `game/` 下递归统计，跳过 `cache`、`saves`、`__pycache__`，最多检查 5000 个条目；超出时状态卡显示 `N+`（截断）。
- 检查目标工程目录与 `game/` 是否可写；不可写时状态卡仍可能显示工程检测成功，但标记「可检测但不可写」，**同步按钮被禁用**；Lint / 启动是否可用取决于可执行权限与 SDK。
- 目标路径指向 `<project>/game` 时自动归一化（见 1.2）。

### 2.3 文件夹选择器

点任意 **浏览…** 打开嵌套弹窗，标题分别为 **选择 Ren'Py SDK 目录** / **选择 Ren'Py 工程根目录**（比主弹窗高一层的嵌套模态）：

- 顶部：路径输入框 + **转到**；**上一级** 按钮；根目录快捷入口（Windows 列出存在的 `C:`–`Z:` 盘符与「主目录」；macOS / Linux 列出 `/` 与「主目录」）；
- 目录列表：只列文件夹（隐藏目录与 `$Recycle.Bin` 等系统目录跳过），最多 500 项，超出时提示截断；SDK / 工程候选按用途排在前面，每行可带 **Ren'Py SDK** 或 **Ren'Py 工程** 徽标；
- 当前文件夹提示：SDK 模式显示是否包含 `renpy.exe` / `renpy.sh`；工程模式显示是否包含 `game/`（直接进入 `game/` 也能选出，保存时自动归一化）；也显示 `game/` 已存在时的「看起来是 Ren'Py 工程」提示；
- **选择此文件夹**：选中并关闭选择器，同时**自动保存并检测**主弹窗中的路径（成功后有 Toast）；`取消` 只关闭选择器不修改主弹窗输入；当前输入框里未保存的路径会作为选择器起始位置；打开选择器时若初始路径无法读取 / 无权限，会自动回退到主目录并提示（在路径框手动「转到」失败则显示错误，保留当前列表）；
- `Esc` 只关闭选择器，主弹窗保持打开；点击选择器外的遮罩也只关闭选择器。

![文件夹选择器：SDK 与工程候选徽标](../screenshots/30-renpy-link-picker.png)

## 3. 同步语义（第 2 节「同步与调试」）

### 3.1 会发送什么

同步计划在浏览器端用当前内存中的工程实时生成（不依赖是否已导出），通过本地 API 逐文件写入：

| 类别 | 来源 | 说明 |
|---|---|---|
| 脚本 `.rpy` | `getEffectiveScriptFiles(project, { annotations })` | 7 个生成文件 + 手写脚本（如演示工程的 `author_note.rpy`）；自动生成文件若被手动覆盖，发送覆盖内容；手写脚本原样发送；共 **8 个**（演示工程） |
| 生成 SVG | `getGeneratedUiAssets` + `getGeneratedFrontendAssets` | 舞台按钮与菜单按钮的 9-slice 背景（演示工程 2 + 48 = **50 个**） |
| 素材 | `project.assets`（图片 / 音频，按 `fileName` 映射到 `game/`） | 仅在开启「同步素材（图片 / 音频）」时发送（演示工程 20 个）；演示工程素材与脚本 / SVG 同路径冲突时以后者为准（不被覆盖计数） |
| `RENPY_EXPORT_README.md` | — | **不发送**；那是 ZIP 导出的接入说明 |
| `STEAM_ACHIEVEMENTS.json` | — | **不发送**；Steamworks 对照清单只在 ZIP 根目录或「成就」页下载 / 复制；直接同步不会写它 |

- 演示工程默认完整同步计划（`full` 模式）：**78 个文件 = 8 脚本 + 50 生成 SVG + 20 素材**；关闭「同步素材」为 scripts 模式，58 个（8 脚本 + 50 SVG）。
- 弹窗「**本次将发送**」实时显示 `N 脚本 .rpy`、`N 生成 SVG`、`N 素材`（关闭素材时标注「未包含」）；受保护核心文件与不安全路径以警告单独列出。
- 三个开关：
  - **同步素材（图片 / 音频）**：默认开启。关闭后只发送脚本与生成 SVG（`lastSync.mode` 记为 `scripts`；开启时为 `full`）。
  - **覆盖前备份到 `.stagelab-backup/`**：默认开启。关闭后直接覆盖；仍会覆盖同名文件。
  - **脚本包含中文类型注释**：打开弹窗时取当前脚本页的注释开关状态。仅影响自动生成脚本（与 ZIP 导出相同）；覆盖 / 手写文件原样发送。
- 脚本 / SVG / 素材只写入目标工程的 `game/`（备份另写到 `.stagelab-backup/`）。允许的扩展名：`.rpy`、`.svg`、`.png`、`.jpg`、`.jpeg`、`.webp`、`.avif`、`.gif`、`.wav`、`.mp3`、`.ogg`、`.opus`、`.flac`。其它扩展名、绝对路径、含 `..` / 反斜杠 / 盘符的路径、`game/` 之外的路径都会在客户端计划与服务端校验中被拒绝或跳过。
- 单文件上限 **32 MB**（服务端检查，客户端在读取素材时也会提前检查）；单次 sync 文件请求体上限 48 MB。超限会中止同步并给出错误（素材上传本身另有编辑器限制：图片 25 MB / 音频 30 MB）。
- 目标工程中**其它文件不会被删除**；已不再由 StageLab 生成的旧文件（例如删掉的旧按钮 SVG、旧手写脚本）会留在目标 `game/` 中，需要自己清理。
- Steam 成就相关：`stage_ui.rpy` 中的 `define config.steam_appid`、`achievement.register / grant / sync` 与 `config.start_interact_callbacks` 会随 `stage_ui.rpy` 同步；`ui/` 下的成就图标素材也会随素材同步；但 **`STEAM_ACHIEVEMENTS.json` / `RENPY_EXPORT_README.md` 不在同步计划内**；需要清单请从「成就」页下载 / 复制或使用 ZIP。目标 `options.rpy` 属于受保护核心文件，StageLab **不会**改它；若其中已有 `config.steam_appid`，请只保留一处（见 [steam-achievements-guide.md](steam-achievements-guide.md)）。

### 3.2 受保护的核心文件

以下三个文件**永远不写入、不覆盖、不删除**：

- `game/screens.rpy`
- `game/options.rpy`
- `game/gui.rpy`

即使 StageLab 工程把它们作为自定义 / 手写 `.rpy` 加进来，同步计划也会跳过并列在「跳过受保护核心文件」中；服务端对这三个路径的写入请求返回 `403`。如果确实要覆盖它们，请使用 ZIP 导出后手动复制。`script.rpy` 不在保护名单：同步**会覆盖**目标工程的 `game/script.rpy`（演示工程的 `label start` 等以 StageLab 为准），因此请保留备份开关或自行备份。

### 3.3 备份目录与恢复

- 开启备份时，每个被覆盖的**已存在**文件会先复制到目标工程根目录下的：
  `.stagelab-backup/<batchId>/<相对路径>`  
  （这里的相对路径就是发送路径，例如 `game/script.rpy`、`game/ui/generated/stagelab_button_xxx_idle.svg`）。新文件（目标中原来不存在）不会产生备份。
- 每次同步生成一个批次号：客户端格式 `sl-<base36 时间戳>-<随机>`（服务端接受 6–80 位字母 / 数字 / `_` / `-`）。批次目录在同步开始时创建（即使没有文件被覆盖也会存在）；同一次同步内若同名文件被再次写入，已有备份不会被覆盖（重试安全）。
- 目标工程中原有的 `.stagelab-backup/` **不会被清理**；多次同步会累积多个批次目录。备份不在 `game/` 内，不会被 Ren'Py 当作脚本 / 素材加载，也不会被同步发送。确认不再需要后可以手动删除整个 `.stagelab-backup/` 或个别批次。
- 恢复方法：从 `.stagelab-backup/<batchId>/game/...` 复制回目标的 `game/` 对应路径即可。例如 PowerShell：

  ```powershell
  # 恢复单个被覆盖的文件（整批恢复把 -Recurse 用于批次 game\ 目录，会覆盖当前同名文件，先确认）
  Copy-Item "<目标工程>\.stagelab-backup\<batchId>\game\script.rpy" "<目标工程>\game\script.rpy" -Force
  ```

- 上次同步信息（时间、目标路径、批次号、写入 / 跳过数、字节数、是否备份、备份目录、模式）保存在配置文件 `lastSync` 中并显示在弹窗第 2 节标题右侧；可在 `.stagelab-backup/` 下按批次号找到对应备份。
- 同步中途失败（网络 / 权限 / 素材读取错误等）时，客户端不会调用 `sync/finish`，因此 `lastSync` 可能仍是上一次成功的记录；已写入的文件与已创建的备份不会自动回滚，请按日志与备份目录处理后再重试。

### 3.4 同步操作与禁用条件

| 按钮 | 行为 | 可用条件 |
|---|---|---|
| **同步并启动游戏**（主按钮） | 先完整同步，成功后调用 SDK 启动目标工程 | SDK 与目标工程检测通过、目标可写、路径已保存、没有其它任务在跑 |
| **同步并 Lint** | 先完整同步，成功后运行 Lint | 同上（需要 SDK 有效） |
| **仅同步** | 只同步，不调用 Ren'Py | 目标工程检测通过且可写、路径已保存、空闲；**不要求 SDK 通过检测** |
| **启动游戏** | 不同步，直接用当前 SDK 启动当前目标工程 | SDK 与目标工程有效、路径已保存、空闲 |
| **运行 Lint** | 不同步，直接运行 Lint | SDK 与目标工程有效、路径已保存、空闲 |

- 路径被修改但尚未「保存并检测」（dirty）、检测未通过、目标不可写或有任务运行时，相关按钮会被禁用并在提示中说明原因；`同步并 Lint` / `同步并启动游戏` 在同步失败时不会继续。对目标工程里手工维护的额外脚本 / 素材，只要不与本次发送路径冲突就不会被改动。

## 4. 调试流程：Lint 与启动游戏

### 4.1 典型开发回路

1. 首次配置 SDK 与目标工程（第 1 节），保持备份与素材开关打开；
2. 在 StageLab 修改脚本 / 舞台 / 菜单后点 **同步并启动游戏**；弹窗第 3 节显示逐文件进度与启动日志；
3. 在 Ren'Py 打开的游戏窗口中确认实际效果（字体、转场、菜单、存读档等）；
4. 若有 Lint 错误或 StageLab 体检未覆盖的脚本问题，回到弹窗点 **运行 Lint**（不必重新同步；若刚改过 StageLab 内容则先同步）；
5. 根据 Lint 输出修正 StageLab 数据 / 手写脚本后再次同步；重复直到满意；
6. 需要回看旧版本时，从目标工程的 `.stagelab-backup/<批次>/game/` 手动恢复。

> 弹窗的调试输出只保留在内存中（上限约 800 行），关闭 / 刷新页面后清空；需要保留时先点「复制」。
>
> 对接不做文件监视 / 热重载，也不会把目标工程里的改动读回 StageLab：改完 StageLab 后需手动同步；Lint 报告只保留最近一次（`last-lint.txt`）；已启动的游戏不由服务端管理。

### 4.2 Lint

- 服务端执行方式（遵循 Ren'Py 官方 CLI 约定）：

  ```text
  <sdk>/renpy.exe   "<目标工程>" lint "<报告文件>" --error-code     # Windows
  <sdk>/renpy.sh    "<目标工程>" lint "<报告文件>" --error-code     # macOS / Linux
  ```

  工作目录为 SDK 根目录。
- **报告文件**：`<配置目录>/last-lint.txt`（默认 `~/.stagelab/last-lint.txt`；`STAGELAB_CONFIG_DIR` 可改目录）。服务端在每次运行前删除旧报告，运行后读取报告内容并**优先显示报告文件文本**；报告为空 / 读不到时回退到捕获的 stdout / stderr；都没有时显示提示「Ren'Py Lint 没有输出文本；请确认 SDK 版本或直接在终端运行 lint」。这么设计是因为 Windows 上 GUI 子系统的 `renpy.exe` 可能不会把控制台输出接到子进程管道，而报告文件更可靠（仍需真实 SDK 验证）。
- **退出码**：传 `--error-code` 时，Ren'Py 发现错误会以非零退出码结束；服务端将 `passed = (exitCode === 0 && 未超时)`。`exitCode` 为 1 等非零值表示 Lint 未通过，输出在弹窗日志中；API 仍返回 HTTP 200（`ok: true, passed: false`）。
- **超时**：默认 120 秒；环境变量 `STAGELAB_RENPY_LINT_TIMEOUT_MS` 可调整（最小 5000 ms）。超时会终止子进程（含子进程树）并在日志中标记「Lint 超时」，`passed: false`。输出上限约 400 KB，超出会截断。
- **同一时间只允许一个 Lint**：并发请求返回 `409`（「已有 Ren'Py Lint 正在运行，请等待完成」）；弹窗在 Lint 运行期间也会禁用相关按钮。
- 启动失败（可执行文件不存在、权限不足等）会返回错误并在日志显示「Lint 失败 / 无法启动 Ren'Py」。Lint 不会自动同步：刚在 StageLab 改过的内容需先同步，否则 Lint 看到的是目标工程旧文件。
- **旧版本 / 非标准 SDK 注意**：`--error-code` 与 `lint <report> --error-code` 参数顺序按 Ren'Py 8.x CLI 文档实现；不支持的 SDK 可能报参数错误或输出为空。可先用「运行 Lint」看输出，再在终端执行 `renpy.exe <project> lint` / `renpy.sh <project> lint` 比较，必要时升级 SDK。真实 SDK 的退出码与报告文件行为尚未在本环境验收。

### 4.3 启动游戏

- 服务端执行 `<sdk 可执行文件> "<目标工程>" run`（Windows `renpy.exe`，macOS / Linux `renpy.sh`），以 **detached（分离）** 方式启动并立即返回；不等待游戏退出。工作目录为 SDK 根目录。
- 弹窗日志显示启动信息与 pid（如能取得）。**服务端不跟踪、不终止、不管理已启动的游戏**：没有停止按钮 / API，终端面板的「停止」也不会结束它；关闭游戏请直接关闭 Ren'Py 弹出的游戏窗口。
- 重新同步或再次启动前，建议先关闭正在运行的游戏窗口：文件被占用时覆盖可能失败（Windows 下尤其），再次「启动游戏」会打开新进程而不会关闭旧窗口。启动前保存你手动改过的目标文件，同步会按上一节规则覆盖同名文件。

### 4.4 调试输出（第 3 节）

- 日志区域显示：同步逐文件进度 / 跳过提示 / 完成摘要（文件数、字节、跳过、备份、备份目录）、Lint 命令与完整输出、通过 / 未通过 / 超时及耗时、启动命令与 pid、错误消息；有新日志会自动滚动到最新一行。
- **复制**（浏览器拒绝剪贴板权限时 Toast 提示失败）与 **清空**（运行中禁用，不中断任务）；上次同步时间 / 文件数显示在第 2 节标题右侧，刷新或重开弹窗后从配置读取。执行期间按钮显示「正在同步 N/M · 路径」「正在运行 Ren'Py Lint…」「正在启动 Ren'Py 游戏…」等状态。

![同步与 Lint 调试输出（fake SDK 演示环境）](../screenshots/31-renpy-link-sync-log.png)

## 5. 本机安全边界与配置项

- 所有 `/api/renpy/*` 接口都要求请求头 `X-StageLab-Token`（启动时随机生成，通过同源 `/api/session` 获取）并校验 `Origin` / `Sec-Fetch-Site`；缺少 / 错误 token 返回 `401`，跨站返回 `403`。客户端在收到 `401` 时会重新探测会话并重试一次，仍失败则提示刷新页面。
- 服务只监听 `127.0.0.1`（默认端口 4173；被占用自动顺延，以控制台为准）。**局域网模式（`--lan` / `Writer.bat` / `npm run writer`）下 `/api/*` 全部返回 403**，对接与终端都不可用；纯静态托管（`npm run dev`、`npm run preview:vite`、其它静态服务器）没有 `/api/session`，弹窗显示不可用提示。
- 对接功能与本地终端共用启用条件：`TERMINAL_ENABLED` 为真且非 LAN 才启用；可用环境变量关闭：

  | 环境变量 | 作用 |
  |---|---|
  | `STAGELAB_DISABLE_RENPY=1` | 仅禁用 Ren'Py 对接；`/api/renpy/*` 返回 403 |
  | `STAGELAB_DISABLE_TERMINAL=1` | 同时禁用终端与 Ren'Py 对接 |
  | `STAGELAB_CONFIG_DIR=<目录>` | 覆盖配置目录（`renpy-link.json`、`last-lint.txt` 所在位置）；默认 `~/.stagelab` |
  | `STAGELAB_RENPY_LINT_TIMEOUT_MS=<毫秒>` | Lint 超时，默认 120000，最小 5000 |
  | `STAGELAB_QUIET=1` | 少打印一条启动提示（不会完全静默；`check:renpy` 使用） |

- 服务端只使用 Node 内置模块（`fs`、`path`、`child_process`、`os` 等），不引入外部依赖，也不访问外部网络；它只操作你在弹窗中配置的 SDK / 目标工程路径与本机配置目录。
- 本地服务日志（`logs/server.log`）会记录：配置保存（含路径）、同步完成摘要（目标路径、写入数、字节数、批次）、Lint 开始 / 结果（目标路径、耗时、退出码）、启动信息（目标路径、pid）与错误。这些日志可能包含本机路径，分享日志前请留意。
- 弹窗会直接显示配置文件路径；「取消 / 关闭」弹窗不会撤销已完成的同步或已保存的配置。关闭页面不会取消已经启动的游戏。
- 服务端不执行除 SDK CLI 以外的任意命令：Lint / 启动 / 打开文件夹只使用检测到的 SDK 执行文件与系统文件管理器（Windows `explorer.exe`、macOS `open`、Linux `xdg-open`）。

## 6. 验证状态与真实 SDK 验收清单

### 6.1 本环境已做的验证

- **单元测试**：`tests/renpyLink.test.ts`（5 项）覆盖同步计划（演示工程 8 脚本 / 50 SVG / 20 素材 / 共 78 文件、不含 README / 清单）、核心文件保护与跳过项记录、不安全路径跳过与仅脚本模式、注释开关影响生成脚本、`blobToBase64` / `formatBytes` / 批次号格式。当前共 **14 个测试文件 / 119 项**（画面图层 / 素材摆放新增 8 项；演示种子的 `dialogueUi.enabled` 为 false，且没有字体素材，新增字段为缺省值，同步计划仍为 78 个文件；工程新增字体素材时会随 `assets` 同步进 `game/fonts/`）。
- **集成自检**：`npm run check:renpy`（`scripts/check-renpy-link.mjs`，独立于 30 步 E2E）要求先 `npm run build` 且有 Chrome。它在随机端口启动隔离启动器（临时 `STAGELAB_CONFIG_DIR`，不触碰 `~/.stagelab`），用 fake SDK（Windows 改名复制的 Node + `fake.js` 代理 + `renpy/vc_version.py`；POSIX fake `renpy.sh`）与 fake 工程（sentinel 核心文件）验证：**API**（无 token 401、配置归一化、浏览候选、同步 / 备份 / 核心 403 / 路径穿越与扩展名 400 / base64、`lastSync`、Lint 通过 + 失败、启动 marker）与 **浏览器 UI**（弹窗显示 fake 8.6.2、选择器徽标与 Esc、自动保存、同步并启动、备份与核心保持、运行 Lint、日志自动滚动、无 pageerror / console error）。本环境「API」「UI」两段通过，写出截图 29–31；同步计划仍为 78 文件（清单 / README 不在内）。
- **E2E**：`npm run e2e` 当前为 **30 步**（第 24 步 Steam 成就编辑器，第 25 步右键快捷菜单，第 26 步时间轴 UI 切换，第 27 步对话界面，第 28 步字体与排版，第 29 步画面图层与素材摆放，第 30 步写作 App 导入），没有把本机对接弹窗加入 E2E（避免依赖使用者真实 SDK 配置）；本次没有改动该弹窗的 fake 自检。
- **截图**：当前共 **38 张**（01–22、25–38；原 APK 截图 23/24 已移除）；29–31 来自 fake SDK 脚本（**不是**真实 Ren'Py 截图），32–33 来自 Steam 成就 E2E（非真实 Steamworks 界面），34–38 来自右键快捷菜单 / 时间轴 UI 切换 / 对话界面 / 字体与排版 / 画面图层与素材摆放 E2E。

### 6.2 必须用真实 Ren'Py SDK 验收的项目（本环境未执行）

> 本环境没有安装真实 Ren'Py SDK；以上检查均以 fake SDK / fake 工程代替，不能证明真实 CLI 行为。以下清单需在装有 Ren'Py 8.x SDK 的机器上完成。
>
> 特别注意：fake lint 只向 stdout 输出、不会写 `last-lint.txt`，因此「报告文件优先、回退 stdout / stderr」的读取逻辑与 Windows 下 `renpy.exe` 的控制台捕获都**未由自检覆盖**，必须按下列清单验证。

- [ ] 用 Ren'Py Launcher 准备 1920×1080 目标工程（含 `game/` 与 `screens.rpy` / `options.rpy` / `gui.rpy`）；通过 `StageLab.bat` / `npm run preview` 打开并配置真实 SDK 与工程，确认检测到 `Ren'Py 8.x` 与可写；
- [ ] 验证归一化：带空格的路径、带引号的路径、`~`、`<工程>/game`、SDK 可执行文件路径；再试不可写目录、缺失 `game/`、错误 SDK 目录、`renpy.sh` 无执行权限的提示；
- [ ] 开 / 关备份各同步一次：确认 `script.rpy`、`stage_*.rpy`、`author_note.rpy`、50 个生成 SVG 与素材写入，`RENPY_EXPORT_README.md` 不出现，其它文件保留，`.stagelab-backup/<批次>/game/...` 有旧内容；临时把手写 `screens.rpy` / `options.rpy` / `gui.rpy` 加入工程，确认被跳过且目标内容不变；
- [ ] 运行 Lint：确认真实 `renpy.exe` / `renpy.sh` 的退出码、stdout / stderr 与 `last-lint.txt`；制造并修复一个真实错误，确认通过 / 未通过与 `--error-code` 支持；确认 Windows 报告文件回退、并发 409、超时与输出上限；
- [ ] 启动游戏 / 同步并启动游戏：确认真实窗口打开、pid、关闭后可再次启动，且服务端不跟踪 / 不终止进程；
- [ ] 验证 LAN（`Writer.bat` / `npm run writer`）与静态托管下弹窗不可用、`/api/renpy/*` 403；验证 `STAGELAB_DISABLE_RENPY=1` / `STAGELAB_DISABLE_TERMINAL=1` / `STAGELAB_CONFIG_DIR` / `STAGELAB_RENPY_LINT_TIMEOUT_MS`；
- [ ] 在 Ren'Py 中实际运行：7 个生成脚本 + 手写脚本、开场 / 菜单、按钮、多套 UI 符合预期（配合 [menus-and-splash-guide.md](menus-and-splash-guide.md)）；从 `.stagelab-backup/` 恢复一次，确认旧文件可手动清理、`.stagelab-backup/` 可删除；
- [ ] 如使用 Steam 成就：确认 `stage_ui.rpy` 的 `config.steam_appid` 与 `achievement.*` / `config.start_interact_callbacks` 已通过同步写入且与目标 `options.rpy` 不冲突；确认 `ui/` 成就图标同步；`STEAM_ACHIEVEMENTS.json` / `RENPY_EXPORT_README.md` **不会**被同步（从「成就」页或 ZIP 获取清单），并按 [steam-achievements-guide.md](steam-achievements-guide.md) 第 10 节在真实 Ren'Py / Steam 环境验收。

## 7. 排错

| 现象 | 处理 |
|---|---|
| 弹窗显示「无法连接 StageLab 本地启动器」 | 确认通过 `StageLab.bat` / `npm run preview` / `npm run launch` 打开，而不是静态托管、`npm run dev` 或局域网地址；运行 `npm run preview` 后刷新。局域网模式 `/api/*` 全部被禁用 |
| SDK 显示「未找到 renpy.exe / renpy.sh」 | 选择 **SDK 根目录**（解压后的 Ren'Py SDK 顶层），不是 `renpy` 库目录，也不是只选了个别文件；Windows 版 SDK 应含 `renpy.exe`，macOS 应为 `renpy.sh`（或 `renpy.app` 对应的 SDK 布局）；确认路径存在 |
| 工程显示「未找到 game/ 子目录」 | 选择通过 Ren'Py Launcher 创建的工程根目录（内含 `game/`），或直接进入 `game/` 后再选择；创建新工程时确认 `game/` 已生成 |
| 工程显示「可检测但不可写」 | 检查目标工程目录和 `game/` 的权限 / 占用（Windows 只读、杀毒软件、其它进程锁定）；关闭占用程序或以有写权限的用户运行本地启动器 |
| 我选了 `game/` 或 `renpy.exe`，路径被改了 | 这是自动归一化：`game/` → 工程根目录；`renpy.exe` / `renpy.sh` / `renpy.py` → 所在 SDK 文件夹；保存前弹窗输入框会显示归一化后的路径，以状态卡为准 |
| `screens.rpy` / `options.rpy` / `gui.rpy` 没更新 | 这三个文件按设计永不覆盖（客户端跳过、服务端 403）。要更新它们，请用 ZIP 导出后手工复制，或在目标工程中直接修改 |
| 目标工程的 `script.rpy` 被替换了 | 同步按设计覆盖 `game/script.rpy`；默认开启备份时旧内容在 `.stagelab-backup/<批次>/game/script.rpy`。关掉备份开关的同步无法恢复，除非你有其它备份 |
| 备份在哪里？怎么恢复？ | `<目标工程>/.stagelab-backup/<批次>/game/...`；批次号见上次同步信息 / 日志 / 目录名。把对应文件复制回 `game/` 同名路径即可；`.stagelab-backup` 在 `game/` 外，不会被 Ren'Py 加载或同步发送 |
| `.stagelab-backup/` 能删吗？ | 能。它是本机备份，不参与同步也不被 StageLab 自动清理；确认不再需要回滚后手动删除即可 |
| 日志里 Lint 没有输出 | 先确认 SDK 版本与 `--error-code` 支持；在终端手动运行 `<sdk>/renpy.exe <工程> lint`（POSIX 用 `renpy.sh`）看是否报参数 / 权限错；确认 `~/.stagelab/last-lint.txt` 是否可写、是否被占用；检查 `STAGELAB_CONFIG_DIR`。弹窗会回退显示 stdout / stderr，若都为空则显示提示 |
| Lint 退出码非零 / 显示未通过 | 这是 `--error-code` 下的正常行为：看日志里的报告行号 / 错误文本，修完后重新同步再点「运行 Lint」。若报未知参数，则说明 SDK 版本不支持 `--error-code` 或参数顺序不同，可升级 SDK 或手动在终端 lint |
| 点了「同步并启动游戏」但没看到游戏窗口 | 看调试输出是否显示「已启动 Ren'Py」与 pid；确认 SDK 可执行文件真实可用（可先在终端运行 `<sdk>/renpy.exe <工程> run`）；如果旧游戏窗口还开着，先关闭再重试；真实 SDK 的启动行为尚未在本环境验收 |
| 游戏正在运行，重新同步失败 | 关闭游戏窗口后再同步（Windows 上被占用文件无法覆盖）；服务端不管理已启动的游戏，终端「停止」也不会关闭它 |
| 配置会跟着工程走吗？ | 不会。`~/.stagelab/renpy-link.json` 按 OS 用户全局保存；切换 / 新建 StageLab 工程不会更换目标 Ren'Py 工程，需要时在弹窗里重新配置。工程 JSON 不包含对接配置 |
| 局域网 / 手机上能用吗？ | 不能。`--lan` / `Writer.bat` / `npm run writer` 会禁用全部 `/api/*`；本功能只在本机通过 `127.0.0.1` / `localhost` 使用 |

## 8. 相关文档与参考

- Ren'Py 官方 CLI 文档：<https://www.renpy.org/doc/html/cli.html>（`renpy.sh` / `renpy.exe`、`<project> lint`、`--error-code`、`<project> run` 的官方说明）
- [export-and-renpy-guide.md](export-and-renpy-guide.md)：ZIP 导出、手工导入、目标工程冲突与 Lint 验收
- [user-guide.md](user-guide.md)：编辑器导览与「对接本机 Ren'Py SDK 开发调试」工作流
- [launcher-and-terminal.md](launcher-and-terminal.md)：本地启动器、API 鉴权、环境变量与安全模型
- [api-reference.md](api-reference.md)：`src/lib/renpyLink.ts` 客户端函数、服务端接口与数据结构
- [architecture.md](architecture.md)：编辑器 ↔ 本地服务 ↔ SDK / 目标工程的实现结构
- [testing-and-acceptance.md](testing-and-acceptance.md)：测试矩阵、`check:renpy` 与验收
- [faq-troubleshooting.md](faq-troubleshooting.md)：常见问题
- [menus-and-splash-guide.md](menus-and-splash-guide.md)：开场 / 菜单 / 多套 UI 在 Ren'Py 中的验收清单
- [steam-achievements-guide.md](steam-achievements-guide.md)：Steam 成就编辑器、Steamworks 清单（不随直接同步写入）与真实 Steam 验收清单
