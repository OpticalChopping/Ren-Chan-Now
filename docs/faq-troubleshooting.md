# FAQ 与排错

> 常见问题按主题分组。找不到答案时，先看 [user-guide.md](user-guide.md) 与 [export-and-renpy-guide.md](export-and-renpy-guide.md)；开场 Logo、四类菜单与多套 UI 的完整说明见 [menus-and-splash-guide.md](menus-and-splash-guide.md)；仍然需要定位时，参考本文最后的「诊断清单」。

## 安装与运行

### 需要什么环境？
Node.js ≥ 20、npm；现代浏览器（推荐最新 Chrome / Edge）。Windows 一键启动只需 Node.js；E2E 另需本机 Chrome / Chromium / Edge 或 `CHROME_PATH`；重新生成演示素材需要 Python 3.10+ 与 Pillow（可选）。

### `npm install` 失败或很慢？
- 先确认 Node 版本：`node -v`、`npm -v`。项目在 Node 24.20.0 / npm 11.19.0 下开发与验证。
- 在受限 / 离线环境中可尝试 `npm install --ignore-scripts`。本次交付环境即因沙箱禁止 npm 生命周期脚本而使用该方式。
- 依赖已包含在仓库的 `node_modules/`（如果目录随工程一起提供）时可直接运行；否则联网安装。

### `npm run build` 或 `npm test` 报权限 / 子进程错误（本机 / 沙箱）？
在 DSH 或受限沙箱中，esbuild 与 Playwright 可能无法创建子进程或访问系统 TEMP。把 TEMP / TMP 指向工作区、并给命令更高权限。例如本次验证环境：

```powershell
$env:TEMP = Join-Path (Get-Location) '.tmp'
$env:TMP=$env:TEMP
New-Item -ItemType Directory -Force -Path $env:TEMP | Out-Null
npm run build; npm test; node tests/e2e.mjs
```

普通本机终端通常不需要。

### 怎么打开应用？
- **Windows 最简单：双击项目根目录的 `StageLab.bat`**。它会检查 Node、按需构建并启动本地服务器，然后自动打开浏览器；关闭控制台窗口或按 `Ctrl+C` 停止。详见 [launcher-and-terminal.md](launcher-and-terminal.md)。
- 命令行：`npm run launch`（启动并打开浏览器）、`npm run preview`（启动本地启动器，不自动开浏览器，地址 http://127.0.0.1:4173）。
- 开发：`npm run dev` → http://127.0.0.1:5173（Vite 开发服务器，**没有**本地日志 / 终端 API，终端仅内置命令）。
- 只想要静态站点：`npm run build` 后 `npm run preview:vite`，或用任意静态服务器托管 `dist/`（此时日志面板可导出，但终端仅内置命令）。

### 端口被占用？
本地启动器（`StageLab.bat` / `npm run preview`）从 4173 开始自动尝试下一个端口，最多 20 个，以控制台打印的地址为准；如果是同一项目的 StageLab 已在运行，会直接打开浏览器并退出。E2E 默认固定访问 `http://127.0.0.1:4173/`，如果实际端口变了，设置 `E2E_BASE_URL` 后重跑；也可以用 `--no-open --port 4181` 指定端口。原始 `npm run preview:vite` 则由 Vite 自动换端口。

## 一键启动（StageLab.bat / 日志 / 终端）

### 双击 `StageLab.bat` 后黑窗口一闪而过？
说明在 `pause` 前就退出了，或命令被外部终止。请打开 cmd，进入项目目录直接运行 `StageLab.bat`，查看完整报错。常见原因：Node.js 未安装 / 不在 PATH；`npm` 不可用；首次 `npm install` 或 `npm run build` 失败（网络 / 权限）；`dist` 目录损坏。

### 提示找不到 Node.js / 版本太旧？
安装 Node.js 20 或更新版本（https://nodejs.org/），安装后重新打开 cmd / 双击 `.bat`（环境变量 PATH 需要新进程生效）。运行 `node -v` 确认。

### 浏览器没有自动打开？
看控制台的地址（通常是 `http://127.0.0.1:4173/`）手动打开。`npm run preview` 默认不开浏览器；`StageLab.bat` 与 `npm run launch` 会调用系统打开命令。某些精简系统 / 安全软件可能拦截 `cmd /c start`，可手动访问。

### 修改源码后启动的还是旧界面？
`StageLab.bat` 只在 `dist/index.html` 缺失时自动构建。改过 `src/` 等源码后请运行 `npm run build`，再重新启动 / 刷新。启动器使用 `Cache-Control: no-cache`，一般刷新即可；特殊情况下硬刷新（Ctrl+F5）。

### 页面内日志面板怎么打开？
顶部右侧的**终端图标**（错误数角标）或快捷键 `Ctrl + 反引号`（Esc 下方、数字 1 左侧）打开底部面板；`Esc` / `×` 关闭。关闭面板不会清空日志或终止运行中的命令。

### 日志面板显示「仅内置命令（静态托管）」？
说明当前页面不是由本地启动器提供的：`npm run dev`、`npm run preview:vite`、Python `http.server` 等都不会提供 `/api/session`。请改用 `StageLab.bat` / `npm run launch` / `npm run preview`。此时模板内置命令（`info`、`lint`、`theme`、`open`、`logs export`、`clear`）仍可用，日志捕获与导出也正常。

### 终端里输入 `node -v` 没反应 / 提示没有连接后端？
按上一条改用本地启动器访问；检查日志面板顶部是否显示「本地终端已连接」。若启动器启动时设置了 `STAGELAB_DISABLE_TERMINAL=1`，系统命令会返回 403，需要去掉该环境变量重启。还要确认启动器进程有权启动子进程（受限沙箱 / 企业策略可能导致 `spawn EPERM`）。

### 终端命令卡住 / 长时间没有输出？
默认超时是 120 秒（`STAGELAB_TERMINAL_TIMEOUT_MS` 可调），超时会终止进程树并提示。需要交互输入的命令（密码、`more`、`npm init` 交互问答等）没有 stdin，会一直等到超时；请使用非交互参数。不要在里面运行长期开发服务器（`npm run dev`）——请另开终端窗口。

### 点「停止」没有立即停止？
停止请求会尝试终止整个进程树（Windows `taskkill /T /F`）；某些子进程 / 权限问题下需要稍等或手动结束残留进程。终止结果会以退出行显示在终端里。日志面板关闭不会停止命令；刷新 / 关闭页面时服务端会终止对应子进程。

### 命令输出里有 `[31m` 之类乱码？
客户端会剥离 ANSI 转义；若仍有难以解析的控制字符，可在命令前加 `NO_COLOR=1` 等（服务端已设置 `NO_COLOR=1`、`FORCE_COLOR=0`）。某些程序输出二进制或进度条时，`\r` 被按新行切分，会出现很多行；属于预期。

### 导出的日志文件在哪里？包含什么？
浏览器默认下载目录；文件名形如 `雨停之后_stagelab-log_20261216-174448.log`。包含环境 / 工程元信息、前端日志（含终端记录与已捕获错误 / 堆栈）、后端日志（服务端启动与命令摘要）和结束标记。日志只保存在页面内存中，刷新即清空；**刷新前请先导出**。后端摘要文件在项目根的 `logs/server.log`。

### 日志面板里的错误和 Ren'Py Lint 是一回事吗？
不是。日志面板显示的是编辑器页面运行时的 JavaScript / 操作错误（以及终端命令输出）；工程体检是 StageLab 的校验规则；Ren'Py Lint 检查的是导出脚本与目标项目。三者互不替代。

### 为什么日志里有「已从 IndexedDB 恢复工程」/「已导出诊断日志」？
成功提示与加载 / 导出等操作也会记入日志（成功 Toast 记 debug，信息记 info），用于还原操作上下文。它们不是错误；可用「错误 / 警告」筛选。导出日志后再追加的「已导出」条目不会出现在该次报告里。

### 终端 API 安全吗？会把服务暴露到网络吗？
启动器只监听 `127.0.0.1`，每次启动生成随机令牌，并通过同源 / `Origin` / `Sec-Fetch-Site` 检查阻止跨站页面调用。但终端仍以当前用户权限执行你输入的命令，分享日志也可能泄露命令参数；不要把端口转发到公网，必要时用 `STAGELAB_DISABLE_TERMINAL=1` 禁用。详见 [launcher-and-terminal.md](launcher-and-terminal.md#安全模型)。

### 页面白屏或一直显示「正在载入本地工程与素材…」？
- 打开浏览器开发者工具 Console，查看错误。
- 可能是旧构建 / 缓存：执行 `npm run build` 后硬刷新；检查访问的地址是否指向最新 `dist/` 或开发服务器。
- 浏览器需要支持 IndexedDB；隐私模式可能禁止或限制。可在应用加载后看顶部保存状态。
- 如果刚修改了代码，开发服务器可能正在重编译，稍等再刷新。

## UI 自定义编辑器与功能按钮

### 「界面」页在哪里？它和时间轴是什么关系？
顶部导航中间，**舞台 / 路线图 / 界面 / 开场菜单 / 对话界面 / 成就 / 素材库 / 变量 / 脚本**（共 9 页）。界面页管理的是**舞台级 UI 按钮**与功能库，不占时间轴事件：按钮从所属舞台开始显示，直到切换舞台（由 `script.rpy` 的 `hide screen` / `show screen` 控制），不能在某个时间点出现 / 消失。按钮现在按 **UI 套件** 分组（页面顶部有「UI 套件」选择器）；开始 / 设置 / 游戏进行中 / 暂停四类菜单与开场 Logo 属于「开场菜单」页；游戏内对话框、名牌、NVL 窗口与快捷按钮属于「对话界面」页；Steam 成就字段、成就墙与 Steamworks 清单属于「成就」页（与界面页共享成就数据）。完整参考见 [ui-editor-guide.md](ui-editor-guide.md)、[menus-and-splash-guide.md](menus-and-splash-guide.md) 与 [steam-achievements-guide.md](steam-achievements-guide.md)。

### 怎样把「成就浏览库」做成按钮放进开始界面？
分两种「开始界面」：

1. **Ren'Py 主菜单 / 开始菜单**：在「界面」页点击「新建功能」→「成就浏览库」（或使用已有库），成就的名称 / 描述 / 提示 / 条件可在「界面」页或「成就」页编辑（两处同一份数据）；Steam API 名称 / 稀有 / 图标 / App ID 请到「成就」页配置。再进入 **开场菜单** 页 → 开始菜单编辑器，添加一个按钮，把动作设为「触发已有功能（`feature`）」并绑定这个成就浏览库功能（生成 `Show("stagelab_feature_<id>")`）。开始菜单会覆盖 Ren'Py 的 `screen main_menu()`；按钮可拖动 / 缩放并设置样式与可见条件。完整说明见 [menus-and-splash-guide.md](menus-and-splash-guide.md) 与 [steam-achievements-guide.md](steam-achievements-guide.md)。
2. **游戏内标题舞台（label）**：示例工程自带一个「成就浏览库」功能和一个按钮（位于「序章 · 黄昏教室」右上角）。在「界面」页选择目标舞台与 UI 套件，点击功能行右侧的「＋ 按钮」，在预览中拖动 / 缩放或输入尺寸、位置、颜色、字号；切到「舞台」页点击按钮测试功能预览，最后导出。

注意：舞台按钮仍是游戏内**舞台 label** 里的 UI，不会写进 Ren'Py 的 `main_menu`；主菜单里的按钮来自「开场菜单」页的开始菜单编辑器。生成后的成就解锁由 `stage_ui.rpy` 的 interaction 回调完成，screen 只读取 `achievement.has`。

### 按钮在舞台页看不到 / 点击后没有打开功能？
- 确认当前选中的舞台就是按钮所属舞台（左侧「本舞台按钮」列表）；
- 检查按钮的「可见条件」：在舞台预览中它按当前预览变量求值，条件为 false 时不会显示；UI 编辑器里为方便定位始终显示；
- 检查「绑定功能」是否丢失（体检 `ui-button-feature`）；未绑定功能的按钮在舞台预览和编译时都会被跳过；
- 点开后若只看到动作说明（如 `ShowMenu("save")`）而不是实际菜单：这是预期，StageLab 预览不会执行真实 Ren'Py `ShowMenu` / `Jump`；请在导出的 Ren'Py 工程中验收。

### 怎样自定义游戏内对话框、名牌或 NVL 文字页？
到顶部 **对话界面** 页（第 5 个标签），选择 UI 套件与 ADV / NVL 模式；在左栏图层列表或画布中选择对象，右栏设置默认位置 / 基础尺寸 / 缩放比例与背景、描边、圆角、内边距；NVL 还可调行距。快捷按钮按模式各自保存，可增删、复制并绑定 Ren'Py 动作。编辑完成后必须打开顶部 **「启用自定义界面」**，否则导出不会生成 `say` / `nvl` 覆盖。完整说明见 [ui-editor-guide.md](ui-editor-guide.md#10-对话与-nvl-界面页)。

### 启用对话界面后，为什么游戏里仍是默认界面 / 快捷菜单重复？
- 确认顶部「启用自定义界面」已打开，并重新导出最新 `stage_frontend.rpy`；目标工程可能还有自己的 `say` / `nvl` / `quick_menu` screen 覆盖了生成版本，需要合并或删除其中一份。
- 生成器会写出空 `screen quick_menu(): pass` 来抑制目标工程默认快捷菜单；若目标项目或插件重新定义 `quick_menu`，请对照加载顺序处理。
- `history` / `save` / `load` / `preferences` 等动作仍依赖目标工程同名 screen；缺失时请在目标工程补上对应 screen。真实 Ren'Py 的 screen 覆盖、displayable id 与样式继承尚未在交付环境验证。

### 为什么我新建了功能，按钮没有自动出现在舞台？
功能库是工程级的，新建功能只会加入功能列表；需要通过每行的「＋ 按钮」或右侧「导入为当前舞台按钮」把它绑定到一个舞台。先选择目标舞台再加入。

### 为什么单个按钮不能按时间出现 / 消失？能用于转场吗？
当前单个按钮是舞台级 screen，生命周期跟随所属舞台，不进入时间轴；它在转场（`with fade`）之后显示，并在下一个舞台开头被 `hide screen` / 替换。**整套按钮**会随时间轴「UI切换」点改变的当前 UI 套件切换（默认第一套），所以“在某个时间点换成另一套 UI 的按钮”请使用 UI 切换点，而不是给单个按钮设时间。若要更复杂的定时显隐，可在导出的 `stage_ui.rpy` 中手动实现，或在「界面」页先设计按钮再把生成内容复制到自己的脚本中。

### 按钮的圆角 / 文字在 Ren'Py 里和预览不完全一样？
预览使用编辑器字体和 CSS 绘制；导出时背景 / 悬停 / 描边 / 圆角写成 9-slice SVG（`ui/generated/`），由 `Frame(..., n, n)` 使用；文字写入 `text ... bold True`，字形与行高取决于目标项目 GUI 字体（默认 GUI 字体可能缺中文字形，建议在 Ren'Py 项目中配置中文字体）。如果目标项目改过 `screens.rpy` / `gui.rpy`，按钮的最终视觉效果以实机为准。

### 导出的工程里多个舞台的按钮会互相串吗？
不会由脚本逻辑造成串场：`script.rpy` 在每个舞台开头（转场之后）先 `hide screen` 全部已生成按钮 screen，再 `show screen` 当前舞台的按钮 screen；没有按钮的舞台只 `hide`；最后一个没有后继的舞台在 `return` 前再隐藏当前按钮。若你在导出的 `stage_ui.rpy` 上做了手动覆盖或额外 `show screen`，需要自己维护这个规则。

### 自定义功能点了没反应 / 导出后 Ren'Py 报找不到 screen 或 label？
自定义功能只生成按钮与触发动作（`Show` / `ShowMenu` / `Jump`），**不自动生成目标界面**。请先在「脚本」页新建手写 `.rpy`（或在已有 Ren'Py 项目中）实现目标 screen / label，再把正确的目标名填进功能设置。目标必须是合法标识符；缺失 / 非法会在体检中报 `feature-target`。存档 / 读档 / 设置依赖目标项目默认的 `screens.rpy`（`save` / `load` / `preferences`）。

### 体检提示成就条件 / 按钮可见条件无法解析？
它们的语法与分支条件相同（工程变量、比较、`and/or/not`、`in`、白名单函数），不支持属性访问 / 下标 / 方法调用等完整 Python。请修正为子集内表达式；成就条件留空表示始终解锁。条件在导出的 `stagelab_achievements_check()` 中于每次 interaction 开始时在 Ren'Py store 中求值（异常跳过、保持未解锁），引用的变量需在工程中声明；成就 screen 只读取 `achievement.has`，不再实时求值。

### 为什么按钮尺寸 / 位置和输入值不一样？
按钮必须完整留在 1920×1080 画布内：位置与尺寸会被夹紧（宽 48–1600、高 32–600）；打开「锁定宽高比」时缩放会按比例推导另一维。导出时编译器也会再次夹紧，因此以夹紧后的值为准。若目标项目不是 1920×1080，请按实际分辨率重新确认位置。

## 开场 Logo、菜单与多套 UI

### 开场 Logo 和菜单生成在哪个文件？为什么不在 `stage_ui.rpy` 里？
它们生成在新增的第 7 个自动文件 **`stage_frontend.rpy`** 中：开场 Logo 是 `stagelab_splash_logo_N` + `label splashscreen`；四类菜单是 `stagelab_menu_<kind>_<setSlug>` 内容 screen 与 `main_menu` / `stagelab_menu_*` 入口 screen。`stage_ui.rpy` 继续负责功能与舞台按钮。菜单按钮的 9-slice SVG 与舞台按钮一样导出到 `ui/generated/`。完整说明见 [menus-and-splash-guide.md](menus-and-splash-guide.md)。

### 怎样在游戏里打开「游戏进行中菜单」或「暂停菜单」？
这两类菜单不会自动出现，也没有用来打开它们的自动按键。在「界面」页点击「新建功能」→ 选择 **游戏内菜单入口**（`ingame_menu`）或 **暂停菜单入口**（`pause_menu`）；选好目标舞台 / UI 套件后，点击功能行右侧的「＋ 按钮」把入口导入为舞台按钮。导出后舞台按钮的动作分别是 `Show("stagelab_menu_ingame")` 与 `Show("stagelab_menu_pause")`，在 Ren'Py 中点击舞台按钮即可打开；浮层显示时 Esc / 鼠标右键会通过入口 screen 的 `key "game_menu"` 关闭它。设置菜单则可以从开始 / 游戏进行中 / 暂停菜单用「打开自定义设置菜单」按钮进入，或在舞台按钮上使用「设置菜单入口」功能。

### 为什么新建的 UI 套件没有生效？
游戏内 UI 由**默认第一套 + 时间轴「UI切换」坐标点**决定，不再依赖条件自动生效。请在「舞台」页时间轴的「UI切换」轨道插入坐标点，并在检查器 / 右键菜单选择目标套件；确认坐标点时间在当前播放头之前、后面没有被另一个切换点覆盖。条件字段只是活动 UI 尚未设置（进入新游戏前）时的备用：留空不再报 `ui-set-condition` warning，语法错误仍报 `ui-set-condition-syntax`。还要确认对应菜单 / 舞台按钮是否真的编辑在这一套里（在「开场菜单」页左栏或「界面」页顶部用「UI 套件」选择器切换检查）。

### 怎样让一套 UI 之后持续生效，直到某个时间点再切回来？
在需要切换的时间点插入「UI切换」坐标点并选择目标套件；游戏执行到该点后，舞台按钮、菜单与后续舞台都会持续使用目标套件，直到下一个「UI切换」点。再在更晚的时间插入一个坐标点并选择默认 UI / UI一号即可切回；没有后续切换点时不会自动恢复默认。新游戏会在 `label start` 重置为第一套，读档 / 回滚则保持存档时的活动 UI。删除被引用的套件时，编辑器会自动把相关切换点改回默认 UI。

### 为什么条件里写了 `route_akari`，开始菜单还是默认套件？
条件只在活动 UI 尚未设置（进入新游戏前，例如开始菜单）时按变量值求值。`route_akari` 这类路线变量通常在玩家做出选择后才变为 True；游戏启动进入主菜单时它仍是初值 False，所以开始菜单通常继续用默认套件。游戏开始后活动 UI 非空，以默认 + 时间轴切换为准；如果希望开始菜单按 DLC 状态切换，需要使用在进入主菜单前就为真的变量（例如 DLC 构建中初值为 True 的 `dlc_night`，或在目标项目启动流程中设置的变量）。条件里未声明的变量在 StageLab 校验时按 falsy 处理、不会报语法错，但 Ren'Py 运行时可能出错，请先在「变量」页声明。

### 导出的工程 Ren'Py 报 `label splashscreen` 重复，或开场 Logo 不播放？
同一个工程只能有一个 `label splashscreen`。如果目标项目已有自己的 `label splashscreen`，同时 StageLab 工程又添加了开场 Logo，需要删除 / 改名目标项目中的旧 label，或清空 StageLab 的开场 Logo 后重新导出（没有 Logo 时 StageLab 不生成 `label splashscreen`，也不会改动目标项目原有的开场）。如果工程没有开场 Logo，不出现在 `stage_frontend.rpy` 中是预期行为。

### 导出后主菜单还是 Ren'Py 默认样式？自定义主菜单没出现？
确认 `stage_frontend.rpy` 已复制进目标项目的 `game/` 且没有被旧文件 / 手动覆盖内容盖住；确认工程里有默认 UI 套件（StageLab 总会为默认套件生成 `screen main_menu()`）；确认目标项目没有自己的 `screen main_menu` 与之冲突（重名 screen 的保留 / 加载顺序请以 Ren'Py Lint 与实机为准）。如果你在 StageLab 中还没有导出过这个工程，先在「开场菜单」页确认开始菜单有标题或按钮，再重新导出。

### 自定义菜单按钮点了没反应 / Ren'Py Lint 报找不到 screen、menu 或 label？
`custom_screen` / `custom_menu` / `custom_jump` 只生成 `Show("目标")` / `ShowMenu("目标")` / `Jump("目标")`，**不会**自动创建目标。请先在「脚本」页手写 `.rpy`（或在目标项目中）实现对应 screen / menu / label，再填写目标名称；目标必须是合法标识符，否则体检报 `menu-button-target` error，导出时会跳过该按钮。`feature` 动作要确认绑定的功能仍然存在且有效。浏览器预览不会执行这些动作，请在 Ren'Py 中验收。

### 设置里的显示 / 跳过 / 转场按钮没有反应？为什么没有勾选高亮？
生成的是 `Preference("display", "window" / "fullscreen")`、`Preference("skip", "seen" / "all")`、`Preference("transitions", "all" / "none")`，只在 Ren'Py 运行时生效，浏览器预览不会执行。StageLab 只生成切换偏好的按钮，不会生成当前选中态的高亮（没有 `selected` 背景），所以按钮看起来始终一样；点击后效果可在 Ren'Py 的设置或行为中确认。另外，「打开 Ren'Py 原生设置（`preferences`）」与这些 `pref_*` 按钮不同：前者会关闭自定义设置浮层，打开 Ren'Py 自带的完整 preferences 界面。

### 为什么设置菜单里找不到「打开自定义设置菜单」按钮？
设置菜单自身不提供 `open_settings`（避免递归打开自己）：编辑器按菜单类型过滤动作列表；若导入数据里仍然存在该组合，工程体检会给出警告，编译器会跳过这个按钮。请在开始菜单 / 游戏进行中菜单 / 暂停菜单里放一个 `open_settings` 按钮，或在舞台按钮上使用「设置菜单入口」（`settings_menu`）功能。从开始菜单打开设置会叠在主菜单上，关闭后回到开始菜单；从游戏进行中 / 暂停菜单打开设置会先隐藏当前菜单，关闭后直接回到游戏。

### 从游戏进行中 / 暂停菜单打开设置后，关闭设置会回到哪里？
回到游戏，不会回到原来的游戏进行中 / 暂停菜单。生成器对浮层中的 `open_settings` 生成 `[Hide("stagelab_menu_ingame"), Show("stagelab_menu_settings")]`（暂停为 `[Hide("stagelab_menu_pause"), Show("stagelab_menu_settings")]`）：先隐藏当前菜单，再打开设置；设置里的「返回」只执行 `Hide("stagelab_menu_settings")`，所以随后直接回到游戏。这样也避免在 Ren'Py 原生 `save` / `load` / `preferences` 界面下同时叠着两个 StageLab 浮层。若你的工程中关闭设置后仍出现原菜单，请检查 `stage_frontend.rpy` 是否被旧版本手动覆盖，或是否有人把动作改成了只 `Show("stagelab_menu_settings")`。

### 从开始菜单打开设置，关闭设置后回到哪里？
回到开始菜单。开始菜单是覆盖后的 `screen main_menu()`（`tag menu`），不是 StageLab 浮层，所以 `open_settings` 直接生成 `Show("stagelab_menu_settings")`，设置叠在主菜单上；关闭设置只隐藏设置。设置里的 6 个偏好按钮（显示 / 跳过 / 转场）会保持设置浮层打开；选择「更多设置（原生）」（`preferences`）、绑定功能或自定义动作时，会先隐藏设置浮层再执行。

### 舞台页预览为什么只显示一套 UI 的按钮 / 菜单没有预览？
「舞台」页预览按**当前活动 UI 套件**过滤舞台按钮（默认第一套 + 时间轴「UI切换」点 + 分支带入），顶部「UI · 套件名」徽标就是活动套件；活动套件在该舞台没有按钮时按钮消失是预期。切换到某个 UI 套件编辑其按钮并不会改变活动套件，请在「界面」页用「UI 套件」选择器切换编辑对象，或拖播放头经过切换点。真实游戏中跨舞台 / 读档的活动 UI 由 `stagelab_active_ui_set` 持久化，以生成脚本与 Ren'Py 为准。菜单本身不会在舞台预览中渲染（绑定菜单入口的按钮只显示动作说明），菜单 / 开场请使用「开场菜单」页的静态预览与 Ren'Py 实机验收。

### 按 Esc / 鼠标右键会发生什么？怎样让它打开自定义暂停菜单？
设置 / 游戏进行中 / 暂停浮层打开时，入口 screen 里有 `key "game_menu" action Hide("入口 screen")`，所以 Esc / 鼠标右键（Ren'Py 的 `game_menu` 键位）会关闭当前 StageLab 浮层，而不是打开 Ren'Py 原生游戏菜单；开始菜单不绑定该键。没有浮层显示时，Esc / 右键仍由目标项目的键位与 `screens.rpy` 决定（通常是原生游戏菜单）。StageLab **不生成打开自定义菜单的按键**，请用舞台按钮（如「游戏内菜单入口 / 暂停菜单入口」功能）触发；如果必须用 Esc 打开暂停菜单，请在目标项目中自行添加 `key` 语句或修改 `_game_menu_screen`（不在 StageLab 导出范围内）。`key "game_menu"` 的行为尚未在 Ren'Py 实机验证，请在目标项目中确认。

### 重命名或删除 UI 套件会怎样？slug 能改吗？
套件名称只是显示名，重命名不会改变生成 screen 名称；生成名只使用创建 / 复制时自动分配的稳定 slug（默认套件固定 `default`，新套件依次为 `set_2`、`set_3`……），界面中不能直接编辑 slug。默认套件不能删除、不能调整顺序，条件被忽略。删除非默认套件会同时删除它的四类菜单、菜单按钮与属于它的舞台按钮，并把指向它的时间轴「UI切换」点改回默认 UI（有确认提示，可撤销）；只删菜单内容而保留舞台按钮是不支持的。

### 旧工程 JSON 没有 `uiSets` / `opening`，导入会丢数据吗？
不会。`sanitizeImportedProject` 会在缺失 `uiSets` 时创建默认 UI 套件（含四类默认菜单、4 / 8 / 6 / 6 个默认按钮），把旧舞台按钮归入默认套件；缺失 `opening` 时按空开场处理；缺失 `features` / `uiButtons` 时补为空数组。原有舞台、事件、素材、角色与变量保留。导入后请按体检结果检查默认菜单内容是否是你想要的。

## Steam 成就与 Steamworks 清单

完整操作、生成代码、清单与真实验收清单见 [steam-achievements-guide.md](steam-achievements-guide.md)。

### StageLab 会连接 Steam / 调用 Steamworks API 吗？
不会。StageLab 不联网、不保存 Steam 凭据、不调用 Steamworks Web / Admin API，也不会自动创建成就、上传图标或发布分支。它只生成 Ren'Py 的 `achievement.register / grant / sync` 代码、`config.steam_appid`（填写合法 App ID 时）与 Steamworks **对照清单**；真正的 Steam 同步发生在安装了 Steam Support 并由 Steam 客户端启动的 Ren'Py 游戏中，Steamworks 后台的成就 / 图标仍要你手动配置。

### 在哪里填写 Steam App ID 和 API 名称？为什么「界面」页找不到？
顶部第 6 个 **「成就」** 页统一配置：左栏 **Steam 对接 → Steam App ID**，右栏 **Steam 对接 → Steam API 名称** / 稀有 / 小图标；「界面」页的成就浏览库编辑保留，与「成就」页是同一份数据，但只有基础字段 +「前往『成就』页」按钮。App ID 留空 = 仅本地成就；合法非空才在 `stage_ui.rpy` 生成 `define config.steam_appid`。

### 成就 API 名称怎么填？报 `achievement-steam-name*` / 重复是什么意思？
有效格式：字母开头、只含字母 / 数字 / 下划线、长度 4–128；建议大写 `ACH_*`（不符合为 warning）。留空时按内部 id 推导（`ach-first-step` → `ACH_FIRST_STEP`）；新成就默认 `ACH_NEW_ACHIEVEMENT`（占用时 `_2`…），复制成就默认 `<源>_COPY`。跨所有成就库的**有效**名称必须在大小写不敏感意义下唯一（`achievement-steam-name-duplicate`；无效名称不参与重复映射）；内部 id 跨库重复报 `achievement-id-duplicate`。Steamworks 发布后 API 名称不可修改，请发布前定好；改名会让 Steam 端映射失配。

### 为什么「稀有」打开了，Steam 却不显示稀有？
`rare` 是 StageLab 成就墙（`稀有` 徽标 / `· 稀有` 标题）与 Steamworks 清单的标记；Steam 的稀有展示由 **Valve 根据全球解锁率**计算，**不能通过游戏 API 强制设置**。Steamworks 后台可以标记稀有，最终以 Steam 展示为准。

### 上传图标后为什么提示 512×512 / 非正方形 / 过小？Steam 图标要什么规格？
Steamworks 推荐 **256×256 方形 PNG / JPG**，最小 64×64；非正方形 / 任一边 <64 体检为 warning，512×512 等其它方形为推荐提示（info / 页面提醒），256×256 无提示；缺失或非图片素材为 `achievement-icon` warning（生成 screen 回退 ★/☆，清单 `icon: null`）。上传只创建工程 UI 素材并自动引用（如 `ui/icon-512.png` → 导出 `game/ui/icon-512.png`），不做格式强制；图标在游戏内成就浏览以 56×56 显示。**Steamworks 后台图标仍需单独上传**，未达成灰度图可由 Steamworks 基于已达成图标生成；一个成就一个图标。

### 条件什么时候检查？变量回落会取消已解锁吗？为什么我一次 interaction 中间的变量没触发？
生成的 `stage_ui.rpy` 通过 `config.start_interact_callbacks.append(stagelab_achievements_check)` 在**每次 interaction 开始时**检查：空条件始终解锁；非空条件在当前 Ren'Py store 中 `eval`，异常跳过（保持未解锁）；`achievement.has` 为假才 `achievement.grant(id)`，有变化才 `achievement.sync()`。解锁写入本地 persistent，**之后变量回落不会撤销**；但条件只在 interaction 开始求值，**一次 interaction 内部**的临时变量变化可能观察不到；请让变量在开始时就是目标值。此行为按 Ren'Py 8.x 约定生成，未在真实环境验证。

### 成就界面打不开 / 全部显示未解锁 / 不触发解锁？
生成 screen 只读 `achievement.has`，不再实时求值条件；解锁由 `stagelab_achievements_check()` 完成。检查：`stage_ui.rpy` 是否包含 `stagelab_achievement_entries`、`achievement.register`、`config.start_interact_callbacks`（若手动覆盖了 `stage_ui.rpy` 或未重新导出会缺失）；条件引用的变量是否在「变量」页声明并在 interaction 开始时满足；空条件才会在首次检查解锁；`achievement-condition` 是否报错。StageLab 预览（「舞台」页 / 成就墙初始变量）只作模拟，不等于真实持久化结果；真实 Ren'Py 行为尚未在本环境验证。

### Steam 没有同步成就，需要做什么？
需要同时满足：Ren'Py 中安装 **Steam Support**（Ren'Py Launcher → preferences → Install libraries）；由 **Steam 客户端**启动游戏；`config.steam_appid` 为正确的 Steamworks App ID 且只定义一次（目标 `options.rpy` 已有同名项时只保留一处）；Steamworks 后台存在**完全一致（区分大小写）**的成就 API 名称；Steamworks 成就更改已发布到对应分支；游戏代码包含 `achievement.register / grant / sync` 与回调。Steam 未启用时解锁仍写入本地 persistent，可在之后安装 Steam Support 自动同步（按文档 / 实现约定，**本环境无法验证真实同步**）。

### App ID 报错 / 与 `options.rpy` 冲突怎么办？
输入框只保留数字；合法值 1–10 位且 ≤ 4294967295，空合法（本地成就）；非空非法报 `steam-app-id` error，且不生成 `define config.steam_appid`。若目标工程 `options.rpy` 已定义 `config.steam_appid`，与 `stage_ui.rpy` 只保留一处（推荐以 StageLab 生成作为唯一来源）；不要在目标工程保留两个同名 define。注意 App ID 只是数字声明，不会自动创建 / 验证 Steamworks 应用；`480` 只是测试示例。

### 下载的清单能直接导入 Steamworks 吗？和 Bulk Import 什么关系？
不能直接导入。`STEAM_ACHIEVEMENTS.json` 是**对照清单**（`schemaVersion / generator / projectName / appId / generatedAt / note / achievements[]`，条目含 `apiName / name / description / rare / icon / hint / condition / localId`），用于照着在后台创建 / 核对；Steamworks 的 Bulk Import 使用其自己的 CSV + 图标格式（以官方后台版本为准）。StageLab 不调用 Steamworks 管理 API。

### 为什么直接 Ren'Py 对接同步后没有 `STEAM_ACHIEVEMENTS.json` / README？
直接同步（`/api/renpy/sync`）只按计划写目标工程 `game/` 下的脚本 / SVG / 素材，不写 ZIP 根目录的 `STEAM_ACHIEVEMENTS.json` 与 `RENPY_EXPORT_README.md`；`stage_ui.rpy`（含 Steam define / 回调）与 `ui/` 图标素材会同步。需要清单时请从「成就」页 **下载 / 复制**，或使用 ZIP 导出。

### 旧工程导入后 Steam 字段会丢吗？App ID / API 名称为什么会自动出现？
不会丢，旧工程会自动迁移：缺失 / 空白的 `steamApiName` 按内部 id 推导（如 `ach-first-step` → `ACH_FIRST_STEP`），`rare: false`，`iconAssetId: null`，`Project.steam.appId: ''`；旧 JSON / IndexedDB 可继续使用。请检查推导出的 API 名称是否与 Steamworks 后台一致（不符合 `ACH_*` 会给 style warning），需要时在「成就」页修改；发布后不要改 API 名称。演示工程 5 个成就已有显式名称、仅「没有忘记的雨」为稀有、无图标、无 App ID；因此体检仍 0 error / 0 warning，但页面会提示未设置图标 / 未配置 App ID。

### 为什么演示工程体检 0 警告，但页面提示缺图标 / 未配置 App ID？
两类提示的职责不同：页面就绪度（`steamAchievementReadiness`）会统计未设置图标、未填写描述、标题重名、空 App ID 等，帮助准备 Steamworks；校验器只在会破坏生成 / 启动的问题上报 error / warning（非法 App ID、API 名称非法 / 重复 / 风格、内部 id 重复、图标引用失效或规格问题等）。未设置图标（`iconAssetId` 为空）和空 App ID 是允许的状态，不进入体检；只有描述与提示都为空时才有既有 `achievement-empty-text` info。512×512 / 推荐提示为 info 级别。

### E2E 里的 App ID 480 是真接入了 Steam 吗？截图 32–33 是真实 Steamworks 吗？
不是。`480` 只是数值示例；E2E 不连接真实 Steam / Steamworks，第 24 步只检查编辑器交互、清单下载与生成文本；截图 32–33 是 E2E 运行后的编辑器状态（App ID 480、2 个稀有、第 21 个素材 `icon-512` 与 512×512 推荐提示）。真实 Steam 同步、Steamworks 后台与 `achievement.*` 行为均未在本环境验证。

### 修改 API 名称 / 图标 / 稀有 / App ID 后要注意什么？
API 名称发布后不可修改；改名需按 Steamworks 流程处理并同步清单与后台。图标在 StageLab 修改后需重新下载 / 导出并在 Steamworks 后台上传对应图标；`rare` 只更新 StageLab / 清单，不影响 Steam 的稀有展示；App ID 变更时重新确认 `config.steam_appid` 的唯一性与 Steamworks 应用。每次更改后建议重新下载清单并核对后台。

### 为什么我的图标 / 稀有 / API 名称在别处看不到？
成就数据只有一份：在「成就」页修改后，成就浏览 screen、Steamworks 清单、ZIP/README 与 `stage_ui.rpy` 都随之更新（重新导出 / 同步后生效）；「界面」页仍能改基础文本，但 Steam 专属字段请回「成就」页。StageLab 预览只显示模拟状态，真实 Steam 端名称 / 描述 / 图标必须由你在 Steamworks 后台维护。

## 墨稿写作 PWA 与 Android

### 怎样在 Android 手机上使用写作 PWA？
「墨稿」现在只以 **PWA（`/writer/`）** 和局域网网页方式提供，**不再有 Android APK**。两种用法：

- 同一 Wi-Fi：电脑双击项目根目录的 [Writer.bat](../Writer.bat)（或执行 `npm run writer`），手机与电脑连同一 Wi-Fi，在 Android Chrome 打开控制台打印的 `http://<电脑IP>:4173/writer/`；Windows 防火墙弹出时请允许 Node.js。
- 离线 PWA：把 `dist/` 或 `dist/writer/` 部署到 HTTPS 静态托管，在手机 Chrome 打开 `/writer/` →「安装应用 / 添加到主屏幕」。localhost 也可安装；局域网 HTTP 地址不能安装离线 PWA。

完整步骤见 [writer-app-guide.md](writer-app-guide.md)。

### 还有 Android APK 安装包吗？旧 APK 怎么办？
**没有。** Android APK 交付已整体移除：不再提供安装包下载、构建、签名、安装或升级说明，也不再有 `npm run apk`、`release/`、`android/` 或 APK 截图 23/24；历史版本 / 真机记录仅保留在 [CHANGELOG.md](../CHANGELOG.md) 作为历史。请改用上面的 PWA / 局域网方式；旧 APK 如需保留请自行备份，但它不再受支持，也不要用旧版 APK 访问新数据。`window.StageWriter` 原生桥接分支只是未使用的旧兼容代码，不是受支持的功能。

### 为什么局域网模式下 StageLab 的日志 / 终端不可用了？
`--lan` / `Writer.bat` / `npm run writer` 会把服务暴露给局域网，出于安全考虑强制关闭全部 `/api/*` 与系统终端（`/api/session`、`/api/terminal/*` 等均返回 403），只提供静态页面。要使用终端 / 日志，请在本机用普通模式（`StageLab.bat` 或 `npm run preview`）访问 `http://127.0.0.1:4173/`。

### 写好的剧本怎样导入 StageLab？
在写作 App 打开项目 →「导出」→「导出给 StageLab」下载 `<手稿名>.stagewriter.json` → StageLab 顶部工程菜单 →「导入写作 App 剧稿…」→ 选择文件、检查预览摘要与提示 → 选择「新建工程」或「追加到当前工程」→ 确认。`【场景】`会变成舞台，旁白 / 对白变成时间轴事件，`【选项】`变成选择事件；角色按显示名复用或自动创建；每次导入会新增一张占位背景；灵感便签可选存入 `writer_notes.rpy`。

### 导入弹窗提示「没有可导入的剧本内容」/「format 不对」？
- `format` 不对或没有手稿：请确认使用的是写作 App「导出给 StageLab」的 `.stagewriter.json`，而不是写作 App 的全量备份（备份只在写作 App 内恢复），也不是 StageLab 工程 JSON；
- 没有可导入内容：请在手稿中使用 `【场景】标题` 并写正文；只有场景标题没有正文的场景会被跳过；
- 文件超过 4MB：写作剧稿通常只有几十 KB；如包含大量文本请拆分项目。

### 选项目标为什么没有连上？
只有「场景最后一段是选择、且后面还有场景」时，未写目标的选项才会自动指向下一场；如果选择后面还有对白 / 旁白，或已经是最后一个场景，未指定目标的选项会保持未连接，并在导入弹窗提示。可在写作 App 中用 `- 选项 -> 场景标题` 显式指定，或导入后在 StageLab 路线图里连接目标。目标按场景标题匹配，同一手稿内优先；追加模式下也可以匹配已有舞台名称或 label。

### 导入后没有背景 / 角色名很奇怪？
每次导入都会创建一张中性的 SVG 占位背景（`bg/writer_placeholder*.svg`）并用于所有导入舞台；在「舞台」页的舞台设置中可换背景。角色按显示名复用现有 ADV 角色；找不到时自动创建，中文名会使用 `char`、`char_2` 等内部 id（显示名保持你写的名字），可在角色管理或脚本页调整。`writer_notes.rpy` 里的便签只是注释，不会变成对白。

### 写作 App 的数据保存在哪？换手机 / 换地址会丢吗？
数据保存在当前设备的浏览器 `localStorage`（键 `stagelab-writer.v1`），按 origin 隔离：从 `http://<IP>:4173/writer/` 改成 `https://<域名>/writer/` 会被视为不同站点，数据不会自动带过去。换设备 / 换地址 / 清理站点数据 / 卸载 PWA 前，请到写作 App「导出」页「备份全部数据」或导出 `.stagewriter.json`。StageLab 工程数据（IndexedDB）与写作 App 数据互相独立。

### 写作 App 能离线吗？为什么我添加主屏幕后还是打不开？
PWA 的离线依赖 service worker 缓存 app shell，注册需要安全上下文：**HTTPS 或 localhost**；通过局域网 `http://192.168.x.x:4173/writer/` 访问时浏览器不会启用 service worker，因此只能在线使用。离线请部署到 HTTPS，首次打开并等待加载完成后再断网。数据保存在浏览器 `localStorage`，不依赖网络，也不会随离线缓存自动备份。

## 工程、保存与迁移

### 数据保存在哪里？会丢失吗？
工程保存在当前浏览器的 IndexedDB：数据库 `renpy-stagelab`、store `projects`、键 `project.current.v1`。主题在 `localStorage` 的 `stagelab.theme`。清除站点数据、换浏览器、使用无痕窗口、磁盘 / 配额问题都可能导致工程不可用；请定期用工程菜单「导出工程 JSON」备份。

### 怎样备份 / 换机器 / 多开几个项目？
导出工程 JSON（`<工程名>.stagelab.json`），在另一个浏览器 / 机器用「导入工程 JSON…」恢复。IndexedDB 只保存**一个当前工程**，所以多项目需要多份 JSON 文件分别存档；切换工程前先导出 JSON，因为新建 / 切换 / 重载演示会替换当前工程（有确认，但不可撤销）。

### 工程 JSON 导入失败？
检查：`schemaVersion` 是否为 `1`；是否包含 `stages / assets / characters / variables` 数组且至少一个舞台；每个舞台是否有 `id` 与 `events`。错误信息会指出缺失项。手工改 JSON 后事件字段不正确可能不会在导入时报错，但预览 / 导出 / 体检会暴露问题，尽量通过界面编辑或参考 [data-and-script-reference.md](data-and-script-reference.md)。

### 顶部显示「保存失败」？
通常说明 IndexedDB 写入失败（存储被禁用、配额不足、隐私模式、工程过大）。立刻「导出工程 JSON」备份；清理不需要的上传素材 / 工程，或者换普通窗口重试。上传素材是 data URL，会显著增大工程体积。

### 刷新后主题还在，但选中的舞台 / 播放头 / 当前页面没了？
这些是界面状态，按设计不保存进工程；刷新后回到起始舞台、`script.rpy`、舞台页。项目数据、手写脚本、覆盖与上传素材会恢复。如果你期望打开时处于上次选中的舞台，需要自行记录或依赖默认的起始舞台。

## 主题与 Tooltip

### 找不到白天 / 黑夜开关？
在顶部栏最右侧、「导出工程」与「帮助」之间，是太阳 / 月亮滑动开关。悬停它可看到「切换到白天模式 / 黑夜模式」。白天模式是暖色纸张配色，舞台预览本身保持深色（这是有意设计）。

### 切换主题后预览也变亮了吗？
不会。`theme-light.css` 只覆盖编辑器外壳，`.stage-scaler` 内的 ADV / NVL / 分支 / 背景 / 立绘保持不变。若你新增了组件并引用了未覆盖的暗色样式，请参考 [architecture.md](architecture.md#101-主题) 在 `theme-light.css` 补规则。

### 主题没有被记住？
主题存在 `localStorage['stagelab.theme']`。如果浏览器禁用 localStorage、每次清理站点数据或使用隐私模式，主题不会保持。检查控制台 / 浏览器站点设置；也可以手动执行 `localStorage.setItem('stagelab.theme','light')` 后刷新，或在无痕窗口外使用。

### 为什么 Tooltip 有时不出现 / 出现两个？
- 触发元素需要有 `title`、`data-tooltip` 或 `data-tip`；没有这些属性不会有提示。
- 自定义 Tooltip 约 0.3 秒后出现（键盘约 0.18 秒）。移动太快、在出现前点击 / 滚动 / Esc / 移出，都不会显示。
- 悬停时原生 `title` 会被临时移除以避免双提示；如果你在开发者工具里看到 `title` 不见了，这是预期行为，移开即恢复。
- 触屏不显示鼠标悬停 Tooltip；禁用按钮在部分浏览器不会触发指针事件。
- 自动化测试 / 选择器不要依赖悬停后的 `title`：改用 `aria-label` 或 `data-tooltip`。

### 怎样给新按钮添加说明或快捷键标签？
在元素上加 `title="说明"` 或 `data-tooltip="说明"`；需要快捷键小标签时加 `data-tooltip-shortcut="Ctrl+Z"`。不需要提示的区域加 class `no-tooltip`。Tooltip 由 `TooltipLayer` 自动处理，不需要每处写组件。

## 预览与音频

### 空格没有开始播放？
空格在以下情况会让位：焦点在输入框 / 下拉框 / 代码编辑器 / 按钮上（按钮会触发自身点击）。先点击预览背景或按 `Esc` 取消按钮焦点，再按空格。弹窗打开时也不会响应。

### 预览会在选项处停住，为什么？
这是设计行为：播放到下一个分支事件起点自动暂停，等待你点击一个选项。点击选项会应用变量操作并跳转到目标舞台；未连接目标的选项只会弹提示。拖动播放头不会触发这个暂停，它只是静态还原那个时间点。

### 预览为什么没有自动进入下一舞台？
浏览器预览只针对当前舞台；舞台末尾停止（循环开启时回到 0）。默认后继 `nextStageId` 会导出为 `jump` 并在路线图体现，但预览不会自动沿它跳转。请手动切换舞台，或通过分支选项跳转来连续查看。

### 预览的 BGM 没有淡入淡出 / 音效重叠表现不同？
预览音频是 HTMLAudio 近似：不模拟 `fadein / fadeout` 音量包络与真实混音；SFX 只在播放头跨过起点时触发，重叠音效在预览中各播各的。Ren'Py 中 BGM 会按参数淡入淡出，`sound` 默认是单文件通道（重叠会打断）。以导出脚本在 Ren'Py 中为准。

### 浏览器没有声音？
- 确认预览音量滑杆、静音按钮与系统音量；
- 浏览器自动播放策略可能阻止无用户交互的音频：先点击播放按钮或选项（通常已满足）；仍无声时检查标签页是否被静音；
- 某些音频格式（如 opus / flac / avif 等）可能在浏览器或 Ren'Py 中支持不一致；演示素材是 WAV + SVG/PNG，兼容性较好。

### 为什么 NVL 在预览里逐行自动出现，而实际 Ren'Py 是点击推进？
预览把 NVL 段落压成 `duration` 窗口内的逐行显现，便于检查版式与节奏；Ren'Py 中每行 NVL 对白仍等待玩家点击。同理，ADV 对白在预览里按 `duration` 显示，Ren'Py 中等待点击。`duration` 主要用于时间轴排布与预览。

### 预览的闪白 / 黑边 / 震动看起来比实际脚本更「叠加」？
预览允许同时显示多个 camera 特效，便于检查；Ren'Py 中 camera 同时只应有一个主变换，重叠会互相覆盖。StageLab 体检会给出 `camera-overlap` 警告。请避免 shake / zoom / blur 时间重叠。

## 舞台、时间轴与路线图

### 为什么我在同一时间拖不出两个对白？
允许存在，但预览只显示起点更晚的一条，体检会给 `dialogue-overlap` 警告。请错开或合并。NVL 与对白也会互相遮挡（NVL / 分支出现时隐藏 ADV 对白），建议错开时间。

### 时间轴上立绘片段为什么不能拖右缘改时长？
立绘的显示跨度是自动推导的：到下一次同图层同 tag 的 `show`、对应的 `hide` 或舞台结束。要延长显示时间，请调整后续 `show` / `hide` 的时间，或删除 hide。BGM 播放跨度同理（到下一个 BGM 事件或舞台结束）。对白、NVL、特效、分支、音效等可以拖右缘改时长。

### 拖完片段 / 画面后怎么一次撤销？
一次拖动对应一步撤销（拖动开始前记录一次历史，移动过程不入栈）。撤销 / 重做：`Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` 或顶部按钮。有些滑杆与连续输入在 1 秒内会合并成一步。

### 时间轴上看不到某个事件？
- 可能它在可视范围外：用鼠标在轨道区域水平滚动、点击「适应宽度」或缩小缩放；
- 可能它的轨道是标记（hide / variable / stop），片段很窄；
- 也可能它被其他片段遮住（同轨道会分行显示；向上 / 下滚动时间轴）；
- 播放头不在它附近时，预览不显示它（预览显示的是该时刻状态，不是全部内容）。

### 为什么「画面」轨道变成了多条横条？
这是按 Ren'Py 图层上下关系展开的画面轨道：UI 层置顶，master 立绘按 zorder 从高到低，舞台主背景永远在最底。每个立绘 / UI 图像 `tag` 各占一条轨道；相同 tag 的替换事件共用一条轨道。可在检查器修改事件「Z 顺序」或 UI / master 图层来调整上下关系。主背景只读条不是事件，点击它会打开舞台设置；中途「背景」事件则在同一背景轨道上分段。

### 为什么我在素材库设置「默认摆放」后，已有立绘没有移动？
默认摆放只用于以后新插入的该素材，不会批量修改已有事件；同理，「设为该素材默认位置」也不会改写当前画布上已经放好的其他实例。若新插入时仍没看到预期位置，请确认你是点击「插入当前舞台」/ 双击素材 / 工具栏按钮（这些使用默认），而不是把素材拖到画布上——拖放的释放点是显式位置，会覆盖默认。还要确认事件检查器里的「摆放方式」没有被单独切到自定义 / 其他预设。

### 为什么 X / Y 滑杆灰掉了，或者拖一下事件就变成「自定义」？
当前事件正在使用 Ren'Py 内建 `at left/center/right` 预设时，X / Y 不再参与编译，所以滑杆停用。要单独移动这个实例，可以直接在画布上拖动它（自动退出预设，只影响该事件），或在检查器切回「自定义」；这不改变素材库里的默认预设。若想把当前事件的位置 / 预设变成以后插入的默认，再点「设为该素材默认位置」。

### 背景素材的「左 / 中 / 右」预设会怎样？
背景在素材库设为左 / 中 / 右后，开场 `scene` 与中途切换的 `show` 会写成 `as stage_bg at left|center|right`；这是 Ren'Py 内建变换，要求按文字语义理解（水平对齐 + 底部对齐）。选择「自定义」时保持原来的舞台全屏显示。若背景图本来就是 1920×1080，几个预设可能看起来接近；建议在真实 Ren'Py / 目标项目中确认实际显示，特别是有缩放或目标工程重定义这些 transform 时。

### 路线图端口拖拽没有连上？
从节点右侧橙色端口按住并拖到**另一个节点的卡片内**再松开。松开在空白处、自己身上、端口外，都不会建立连接（会有 Toast 提示）。如果卡片被缩得很小，先放大 / 适应画布。也可以直接在右侧「默认后继」下拉中选择。

### 为什么改一个选项的目标后，路线图边变了，但预览没有跳？
预览只在**点击分支选项**时跳转；改目标是数据层连接，运行时跳转发生在你选择并点击选项时。若选项条件不满足（变量不满足），该选项不会出现在预览里，自然不能点击。

### 立绘 / UI 的缩放手柄不见了？
选中 sprite 后，缩放手柄会自动放在选中框四个角中**画面内可见**的一个。若四个角都在画面外（元素极大或位置很远），手柄无法显示；此时用检查器的「缩放」滑杆调整，或先把位置调回画面内。画布拖动与方向键始终可用（在选中状态下）。

## NVL、角色与变量

### 点击「NVL」按钮提示「还没有 NVL 角色」？
到「角色管理」中点击「添加 NVL 角色」，或给已有角色创建对应的 NVL 版本（如 `akari_nvl`）。空白工程只有 `narrator_nvl`（NVL 旁白）与 `narrator`、`me`；只要存在任意 `kind=nvl` 角色即可插入 NVL。

### 预览的 NVL 不显示 / 行没有角色？
- NVL 行必须使用 `kind=nvl` 角色，否则体检报 `nvl-character-kind`；预览只会列出 NVL 角色供选择；
- 如果行引用了已删除角色，检查器会显示「缺失角色」，编译回退到 `narrator_nvl`；
- 检查 NVL 事件的起点 / 时长是否覆盖当前播放头，且是否与其它 NVL 重叠（较晚起点者显示）。

### 改了角色 ID 后条件 / 手写脚本没跟着变？
角色 ID 重命名只同步对白与 NVL 行中的引用；选项条件表达式和手写脚本是文本，不会被自动改写。请搜索并手动更新条件（如 `akari` → `akari_new`）与手写文件。变量重命名同理，也不会改写条件表达式。

### 删除角色 / 变量 / 素材后能恢复吗？
删除均可撤销（`Ctrl+Z`），只要没有超过 25 步历史且没有刷新 / 新建工程。撤销恢复的是删除前的工程快照。删除角色会把对白 / NVL 行回退到旁白；删除变量会移除变量事件与选项动作；删除素材会移除引用事件与舞台背景引用，删除字体素材还会清空 ADV / NVL 与角色的字体引用。请留意确认对话框中的影响说明。

### 条件表达式支持到哪里？为什么 `renpy.` / 属性访问报错？
StageLab 的表达式是安全子集：数字 / 字符串 / bool、算术、比较、`and / or / not`、`in`、白名单函数（abs/min/max/len/int/float/str/bool），不支持属性、下标、列表 / 字典、方法调用或任意 Python 函数。详见 [data-and-script-reference.md](data-and-script-reference.md#条件表达式expr)。若确实需要完整 Python，可导出后手动改 `script.rpy`（并接管为覆盖），但要接受预览与 Ren'Py 判定可能不同的风险。

### 变量「当前」值为什么不是某个固定值？
它是按当前播放头对变量事件进行重放的结果（并可能以上一舞台带入的变量为基底），不是游戏存档。拖动时间轴 / 播放时，它会随变量事件变化；在变量页新建 / 修改初值后，所有快照会基于新初值重算。

## 右键快捷菜单与字体排版

### 为什么右键没有出现自定义菜单？
自定义右键菜单只在「舞台」页生效：时间轴片段、舞台画布空白处、预览中的 ADV 对白框 / NVL 页 / 立绘 / UI 叠加图。其他页面（路线图、素材库、变量、脚本等）仍使用浏览器默认菜单。菜单打开时点击外部、滚动、`Esc` 或窗口失焦会关闭；若点击的是 NVL / 对白 / 叠加图，事件菜单会阻止冒泡，不会同时出现舞台菜单。

### 右键添加的演出效果 / 音效落在哪里？
插入到被右键片段的 `start`（0.1s 取整），不是当前播放头。新事件自动选中，可在检查器里继续改时长 / 强度 / 音量；一次 `Ctrl+Z` 可撤销。音效使用 `sound` 通道，多个重叠音效仍会互相打断；菜单只列出 `kind: 'sfx'` 的素材，若为空请先到素材库上传音效（或从右键菜单直接跳到素材库）。

### 怎样让 ADV 和 NVL 使用不同字体？角色字体怎么设置？
打开「字体与排版」（顶部字体图标、工程菜单、舞台设置 / 舞台右键），上传 `.ttf` / `.otf` 后在 **ADV · 常规舞台对白** 与 **NVL · 全屏文字页** 两张卡片分别选择字体；每个角色还能在角色列表或「角色管理」中覆盖字体、设置台词色（`what_color`）与姓名 / 主题色（`color`）。角色字体优先于所在模式的全局字体；留空即跟随全局。旧工程 JSON 缺少 `typography` 会自动补两项 `null`。

### 上传中文字体后，预览里很多字看起来还是默认字体？
浏览器只使用字体文件中实际存在的字形，缺少中文时就会逐字回退到系统字体（通常像默认宋体 / 黑体）。请换用包含中文的字体文件（通常体积较大），或至少确认该字体覆盖剧本用字。浏览器预览如此，导出到 Ren'Py 后缺字同样会回退或显示异常，请在真实目标工程验证。

### 导出后 Ren'Py 里字体没有变化 / Lint 报找不到字体？
确认：① 字体素材在导出 ZIP 的 `game/fonts/` 中，`stage_characters.rpy` 的 `font "fonts/…"` 与角色 `who_font / what_font` 路径一致；② 目标工程 `gui.rpy` / `screens.rpy` 是否用更高初始化优先级自定义了同名 `style`（本环境未验证真实 Ren'Py 的初始化顺序）；③ `stage_characters.rpy` 是否处于手动覆盖状态而旧内容没有字体语句。导出前可展开检查器的代码预览或脚本页核对生成结果；本环境没有真实 Ren'Py SDK，无法替代实机 Lint / 渲染验收。

### 删除字体素材后，角色 / 舞台的字体设置会怎样？
删除字体素材会清空 `Project.typography` 与角色上的字体引用（回退到目标工程默认字体），不会删除角色；操作可通过 `Ctrl+Z` 撤销。舞台其他事件不受影响。

## 脚本与覆盖

### 在自动生成文件里输入后，为什么我的舞台改动不再出现在这个文件？
第一次输入会自动把该文件切换为「手动覆盖」；覆盖内容优先，数据模型后续更新不会自动覆盖你的手写内容。这是为了避免丢失手工修改。要恢复自动生成，点击脚本页工具栏的「恢复自动生成」（可撤销）。导出弹窗会列出处于覆盖状态的文件。

### 怎样只关闭自动注释，而不影响我手写的脚本？
脚本页顶部的「原生类型注释」开关或导出弹窗的开关只影响自动生成文件；覆盖文件与手写文件原样导出。关闭后自动生成文件会去掉 `#` 整行注释与行尾 `[Ren'Py原生功能]` 标签。

### 导入本地 `.rpy` 后为什么没有变成可视化事件？
StageLab 不解析 Ren'Py 语法树；导入的文件只会成为手写脚本（若与自动生成文件同名则成为该文件的覆盖），在代码编辑器中查看 / 编辑 / 导出。要可视化，需要手工在舞台上重建或自行实现 `.rpy` 解析器（当前不支持反向导入）。

### 手写脚本的文件名有什么要求？
- 新建：相对路径，仅字母 / 数字 / 下划线 / 连字符 / `.` / `/`，以 `.rpy` 结尾，不能包含 `..`；不能与 7 个自动生成文件同名；不能与已有手写文件重复。
- 导入本地文件：使用浏览器提供的文件名（只保留基名，不含本地目录）；如果与自动生成文件同名会接管覆盖；与已有手写文件同名会报错，需要先删除 / 改名。
- 手写脚本不会自动检查语法；错误由 Ren'Py Lint 发现。

### 脚本页左侧看不到我刚创建的文件？
检查是否创建成功（Toast / 错误提示）、文件名是否合法、是否已是同名覆盖（覆盖会挂在自动生成文件条目下，不新增手写条目）。刷新后选择脚本页，文件应仍在 `customFiles` 中。

## 导出与 Ren'Py

### 导出按钮一直停在「正在打包素材…」/ 失败？
- 检查是否有素材读取失败：导出会 `fetch` 每个素材；演示素材路径若被删除 / 改动、上传素材过大、内存不足都可能失败，错误会显示在弹窗底部。
- 浏览器可能拦截下载：允许本站点下载后重试。
- 素材 `fileName` 含 `..` 或不安全路径会被拒绝（通常只会来自手工修改的 JSON）。
- 工程非常大时，压缩与内存占用会上升；可减少上传的大素材。

### 导出 ZIP 与干净的演示样例有什么差别？
`samples/rain-letter-renpy.zip` 是用演示工程直接导出的干净样本（并已解压到 `samples/rain-letter-renpy/`）。`screenshots/e2e-export.zip` 是 E2E 过程中导出的，包含测试创建的临时手写脚本（如 `extras/e2e_note.rpy`），只用于验证，不要当交付样本。可用 `npm run sample` 重新生成干净样本（需要本地启动器与 Chrome）。

### 导入 Ren'Py 后 Lint 报重复定义 / 缺文件？
见 [export-and-renpy-guide.md](export-and-renpy-guide.md#lint-常见问题与排查)。常见原因是目标项目已有 `label start`、同名角色 / 变量 / `fx_*` / `ui` 图层 / screen，或素材没有完整复制。

### StageLab 的体检通过了，Ren'Py Lint 还会报错吗？
会，可能。两者检查的内容不同：StageLab 体检检查数据结构和工程内引用；Ren'Py Lint 检查实际脚本语法、目标项目环境、GUI / 字体 / 素材格式与全局命名冲突。手写 / 覆盖 `.rpy` 的语法完全不在 StageLab 体检范围内。**本环境尚未安装 Ren'Py SDK，未运行官方 Lint**；请把「导入 Ren'Py → Lint → 实机走查」作为正式验收步骤。

### 为什么预览画面的 NVL / 对话框样式与 Ren'Py 不一样？
预览中的 ADV 对话框、复古 NVL 与分支面板是 StageLab 自带的视觉皮肤，用于检查版式与节奏；Ren'Py 的最终显示由目标项目的 `gui.rpy` / `screens.rpy` 决定。导出只生成角色、变量与逻辑脚本，不包含 GUI 文件，也不会修改目标项目的 GUI。

### 导出的脚本能在 Ren'Py 8.x 哪个版本运行？
按 Ren'Py 8.6 官方文档语义设计；使用了长期稳定的原生语句。建议使用当前 Ren'Py 8.x，并以首次 Lint 结果为准。不同版本可能对 `blur` 属性、`narrator_nvl`、`screen add` 的样式支持存在差异；如报错请按 Lint 提示调整（也可在 StageLab 中接管相应文件手动修改）。

### 能把 StageLab 编辑器发布到网上吗？导出的工程能发布成网页版吗？
编辑器本身是静态站点（`dist/`），可部署到任意静态服务器；但不要连同本地启动器的终端 API 一起暴露到网络——只部署 `dist/` 即可得到纯静态版本（终端仅内置命令）。导出的 Ren'Py 工程可在 Ren'Py 8.x 中构建为 Web / HTML5 版本；浏览器音频 / 格式 / 字体与路径大小写要求以 Ren'Py 官方 Web 文档与实机为准。StageLab 自身不嵌入 Ren'Py Web 运行时。

## Ren'Py 开发对接（本机 SDK）

完整操作、备份恢复、安全边界与真实 SDK 验收清单见 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md)。常见问题：

### 弹窗显示「无法连接 StageLab 本地启动器」/ 后端不可用？
该功能只在本机启动器下可用。确认地址是 `http://127.0.0.1:4173/`（或启动器打印的实际端口），并用 `StageLab.bat`、`npm run launch` 或 `npm run preview` 启动；`npm run dev`、`npm run preview:vite`、纯静态托管和局域网模式（`--lan` / `Writer.bat` / `npm run writer`）都不提供 `/api/renpy/*`。运行 `npm run preview` 后刷新页面即可。若设置了 `STAGELAB_DISABLE_RENPY=1` 或 `STAGELAB_DISABLE_TERMINAL=1`，接口会返回 403 并说明原因。

### SDK 显示未通过检测（未找到 `renpy.exe` / `renpy.sh`）？
必须选择解压后的 **Ren'Py SDK 根目录**（Windows 根目录有 `renpy.exe`，macOS / Linux 有 `renpy.sh`，另有 `renpy/` 或 `renpy.py`）。常见错误是选了 `renpy` 库子目录或单个文件；选中 `renpy.exe` / `renpy.sh` / `renpy.py` 会自动归一化到所在目录。macOS / Linux 若提示没有执行权限，运行 `chmod +x renpy.sh`。版本号优先来自 `renpy/vc_version.py`，读不到时用 `<exe> --version`。

### 目标工程显示「未找到 game/ 子目录」？我明明选了工程里的 `game`？
先在 Ren'Py Launcher 中创建 / 确认工程包含 `game/`。允许直接选 `<工程>/game`，保存时自动归一化为工程根目录；如果选择器 / 输入框显示的仍是 `game` 路径，先点「保存并检测」再看状态卡。工程还必须可写，否则会提示「可检测但不可写」并禁用同步。

### `screens.rpy` / `options.rpy` / `gui.rpy` 为什么没有被同步？
这三个文件是受保护的核心文件，同步**永远跳过**（即使你把它们作为手写 `.rpy` 加进 StageLab 工程；客户端计划会列为「跳过受保护核心文件」，服务端也会对写入返回 403）。需要更新它们时请用 ZIP 导出后手动复制或直接在目标工程修改。`script.rpy` 不在保护名单，会被覆盖。

### 备份在哪里？怎么恢复？`.stagelab-backup/` 可以删吗？
备份在 `<目标工程>/.stagelab-backup/<批次>/game/...`，批次号显示在上次同步信息、日志与目录名中（如 `sl-...`）；只有被覆盖的**已存在**文件才有备份。恢复时把对应文件从该目录复制回 `game/` 同名路径（或整批复制）；`.stagelab-backup/` 位于 `game/` 外，不会被 Ren'Py 加载，也不参与同步或自动清理，确认不需要后可手动删除。关闭「覆盖前备份」的同步没有备份可恢复。

### 同步后目标工程的 `script.rpy` 被替换了？
这是设计行为：同步用当前 StageLab 工程的 `script.rpy` 覆盖目标工程（含 `label start` 等）。默认开启「覆盖前备份到 `.stagelab-backup/`」时旧内容会被备份；若你关掉了备份开关，只能从自己的其它备份恢复。反过来，在目标工程里手改 `script.rpy` 后再同步也会被覆盖——请把手写改动放进 StageLab 的手写脚本 / 覆盖内容，或每次同步前备份。

### 同步完成后目标工程里还有旧文件？
同步只覆盖同名发送文件，**不删除**其它文件，也不会清理已不再生成的旧按钮 SVG / 旧脚本；需要干净目录请在 Ren'Py 新建项目后重新同步 / 用 ZIP 导入，或手动删除旧文件。`.stagelab-backup/` 也是累积的，按需清理。

### Lint 没有输出 / 提示 `--error-code` 不支持 / 显示「Lint 未通过」？
`Lint 未通过`（非零退出码）是 `--error-code` 的正常结果，查看日志里的报告行号并修改后重新同步再运行。没有输出时：确认 SDK 版本较新且支持 `--error-code` 与 `lint <报告文件> --error-code` 参数顺序；检查 `~/.stagelab/last-lint.txt`（或 `STAGELAB_CONFIG_DIR` 下的 `last-lint.txt`）是否被占用 / 可写；Windows 上 `renpy.exe` 可能不把控制台输出接到管道，服务端优先读报告文件。必要时在终端手动运行 `<sdk>/renpy.exe <工程> lint`（POSIX 用 `renpy.sh`）对照，或升级 / 更换 SDK。真实 SDK 的 Lint 行为尚未在本环境验证。

### 点了「同步并启动游戏」但没看到游戏窗口？
先看调试输出是否有「已启动 Ren'Py」与 pid / 报错；确认 SDK 可执行文件可在终端运行 `<sdk>/renpy.exe <工程> run`（POSIX 为 `renpy.sh`）；关闭仍在运行的旧游戏窗口后再试。启动是 detached 的，服务端不跟踪 / 不终止它，没有停止按钮；终端「停止」也不会结束游戏。真实 `run` 行为尚未在本环境验证。

### 游戏窗口开着，同步失败 / 文件被占用？
关闭游戏窗口后再同步 / 启动（Windows 上被占用的文件无法覆盖）。重新启动会新开一个进程，不会关闭旧窗口。

### 配置保存在哪里？换 StageLab 工程会换目标吗？会同步到云端吗？
配置在本地用户目录 `~/.stagelab/renpy-link.json`（可用 `STAGELAB_CONFIG_DIR` 修改），是**按操作系统用户全局**的，不随 StageLab 工程切换、不写入工程 JSON、也不上传网络；弹窗第 1 节会显示实际配置文件路径。切换 / 新建 StageLab 工程后如要换目标 Ren'Py 工程，请在弹窗中重新选择；更换目标路径时「上次同步」记录会被清空。

### 为什么局域网 / 手机上打不开对接？
局域网模式（`--lan` / `npm run writer` / `Writer.bat`）会禁用全部 `/api/*`（包括 `/api/renpy/*`），只提供静态页面；这是安全边界的一部分，不能用于同步 / Lint / 启动。请在本机使用 `StageLab.bat` / `npm run preview`。

### 同步失败 / 中途报错会怎样？
检查日志：常见原因是目标目录不可写、文件被占用、素材读取失败、单文件超过 32 MB（单次请求 48 MB）、路径 / 扩展名不在允许范围。中途失败时不会调用 finish，因此上次同步记录不会更新；已写入的文件与已创建的备份保留，不会自动回滚；修复后重新同步即可。

### 为什么说「真实 SDK 未验证」？`npm run check:renpy` 不是通过了吗？
`check:renpy` 使用的是 **fake SDK**（Windows 为改名复制的 Node + `fake.js` 代理；POSIX 为 fake `renpy.sh`）、fake 工程与隔离配置目录，只证明协议、同步 / 备份 / 保护、UI 与固定参数调用逻辑。它不能证明真实 Ren'Py 的 `--error-code` 退出码 / 报告文件格式、stdout 捕获差异或 `run` 启动游戏；这些必须按 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md) 第 6.2 节在真实 SDK 上验收。截图 29–31 也来自 fake 环境。

## 测试与 E2E

### `npm run e2e` 提示找不到 Chrome？
安装 Chrome / Chromium / Edge，或设置 `CHROME_PATH`：

```powershell
$env:CHROME_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe'
npm run e2e
```

E2E 会自动探测 Windows 上的 Chrome / Edge 常见路径，以及 macOS / Linux 的 Chrome / Chromium 常见路径；不使用 Playwright 自带下载浏览器。

### E2E 超时 / 一直等待页面？
确认本地启动器已在 `http://127.0.0.1:4173/` 运行（`npm run preview`，**不是** `npm run preview:vite` 或普通静态服务器）且 `dist/` 是最新构建。第 21 步需要终端 API 与启动 shell 子进程的权限；沙箱中请先给启动器足够权限。开发服务器（5173）不是默认 E2E 目标。端口变化时也要更新 `E2E_BASE_URL`。另外，TEMP / 权限问题见前文「安装与运行」。

### 为什么 E2E 选择器用 `aria-label` 而不是 `title`？
自定义 Tooltip 在悬停时会把 `title` 临时移走（存成 `data-tooltip`），所以悬停后的元素可能不再有 `title`。`IconButton` 用 `title` 作为 `aria-label` 的回退，因此 E2E 统一使用 `aria-label^="撤销"` 等稳定属性。自己补 E2E 时请遵循这个约定。

### E2E 截图和 README 里的旧图不一致？
每次 E2E 运行都会重写 `screenshots/` 中其步骤对应的截图（`01`–`22` 系列、`25-frontend-logo.png`、`26-frontend-main-menu.png`、`27-frontend-ui-sets.png`、`28-frontend-generated-script.png`、`32-achievements-editor.png`、`33-achievements-steamworks.png`、`34-context-menu.png`、`35-typography.png`、`36-ui-switch.png`、`37-dialogue-ui.png`、`38-sprite-layers-default-placement.png`，以及 `e2e-export.zip`、`e2e-log-export.txt`、`e2e-writer-draft.stagewriter.json` 与 `e2e-steam-achievements.json`）。`29-renpy-link-dialog.png`、`30-renpy-link-picker.png`、`31-renpy-link-sync-log.png` 由 `npm run check:renpy` 生成（fake SDK / fake 工程，不是真实 Ren'Py 界面）；当前共有 **38 张**截图（01–22、25–38；原 APK 截图 23/24 已随 APK 移除，不再由任何脚本生成）。`32`–`33` 是 E2E 状态（App ID 480、2 个稀有、21 个素材、512×512 提示），`34` 由第 25 步、`36` 由第 26 步、`37` 由第 27 步、`35` 由第 28 步、`38` 由第 29 步生成（`35` 使用 `tests/fixtures/` 的 Noto CJK 子集字体夹具，按 SIL OFL 1.1）；不是纯种子或真实 Steamworks。README 与文档引用同一目录。若你只改了 UI 而没跑 E2E，截图会落后；跑一次 `npm run e2e` 更新即可（涉及对接弹窗时运行 `npm run check:renpy`；涉及成就页时 E2E 第 24 步会更新 32–33）。

### 单元测试需要浏览器吗？
不需要。Vitest 在 Node 环境运行 `tests/**/*.test.ts`（当前 14 个文件 / 119 项，含 `tests/fonts.test.ts` 8 项与 `tests/steamAchievements.test.ts` 14 项）；只有 `tests/e2e.mjs` 需要 Chrome 与本地启动器（30 步，含右键菜单第 25 步、时间轴 UI 切换第 26 步、对话界面第 27 步、字体与排版第 28 步、画面图层与素材摆放第 29 步），`npm run check:renpy` 需要 Chrome + 最新 `dist/`（自己启动隔离服务器）。`npm test` 不会启动服务。

## 性能与大工程

### 应用越来越卡？
- 每个工程修改都会 `structuredClone` 整个工程并写 IndexedDB；工程越大、上传素材（data URL）越多越慢。
- 建议：把大型素材压缩后再上传（图片 ≤ 25MB、音频 ≤ 30MB 是硬上限，但越小越好）；不要把大量无关素材堆在同一个当前工程；定期导出 JSON 后新建工程拆分。
- 预览每帧重渲染，事件极多时可能掉帧；按舞台拆分、关闭不需要的预览音频 / 减少同时显示的效果可以缓解。
- 路线图节点过多时，使用缩放 / 平移与自动布局，或拆分工程。

### 上传大素材后保存失败？
见「顶部显示保存失败」。删除不必要的大素材（素材详情有大小信息），或改用外部管理素材并在 Ren'Py 项目中放置；当前版本不支持把素材放在工程外引用。

## 诊断清单

遇到问题时按顺序检查：

1. **Console**：打开开发者工具（F12），看是否有 `pageerror` / `console.error`；应用加载、预览、导出失败通常会给出中文 Toast 或错误文本。
2. **保存状态**：顶部是否显示「已自动保存」；若「保存失败」，先导出工程 JSON。
3. **当前构建**：确认访问的是最新 `dist/` 或开发服务器；`npm run build` 后重启 `npm run preview`；硬刷新清缓存。
4. **工程体检**：点顶部「体检」，先修 error，再看 warning；点击条目跳转到问题舞台 / 事件 / 文件。
5. **导出内容**：解压 ZIP 检查 `game/script.rpy` 与 `RENPY_EXPORT_README.md`；确认素材在对应目录；对照 [export-and-renpy-guide.md](export-and-renpy-guide.md)。
6. **备份与隔离**：导出 JSON 备份；在空白工程 / 演示工程中复现问题，判断是工程数据还是应用 / 环境问题。
7. **E2E 对照**：若 E2E 通过而你的工程有问题，多半是工程数据 / 自定义脚本 / 目标 Ren'Py 项目环境；若 E2E 也失败，检查依赖、构建、浏览器与服务。
8. **报告问题**：附上浏览器与版本、运行命令、复现步骤、Console 错误、工程 JSON（可脱敏）或最小复现工程、是否已运行 Ren'Py Lint 及结果。

更深入的数据流与实现定位见 [architecture.md](architecture.md) 与 [api-reference.md](api-reference.md)。
