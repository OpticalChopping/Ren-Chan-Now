# 一键启动、日志与终端

本文说明 Windows 下的一键启动方式，以及编辑器页面内的「日志与终端」面板：它捕获哪些报错、如何执行命令、如何导出日志，以及本地启动服务器的安全边界。

## 一键启动（Windows）

### 直接双击 StageLab.bat

项目根目录提供 **[StageLab.bat](../StageLab.bat)**。在 Windows 上**双击它**即可：

1. 切换到项目目录；
2. 检查 Node.js（需要 Node.js ≥ 20；若未安装会给出提示并暂停）；
3. 如果 `dist/index.html` 或 `dist/writer/index.html` 不存在，自动执行 `npm install`（缺少 `node_modules` 时）和 `npm run build`；
4. 启动本地启动器服务器（[scripts/serve.mjs](../scripts/serve.mjs)），默认地址 **http://127.0.0.1:4173/**；
5. 自动打开系统默认浏览器进入编辑器；
6. 保留一个控制台窗口；**关闭该窗口或按 Ctrl+C 即停止服务**。

不需要手动输入任何启动指令，也不需要管理员权限。首次构建时需要联网安装 npm 依赖；之后每次启动只需 Node.js 和已有的 `dist/`。

> 若你修改了源码（`src/`、`scripts/` 的生成器、`index.html`、`public/writer/` 等），请先执行 `npm run build` 更新 `dist/`；`.bat` 只在 `dist/index.html` 或 `dist/writer/index.html` 缺失时自动构建，不会在每次启动时重新编译。

### 启动流程

```text
StageLab.bat
  ├─ where node            → 缺失：显示安装提示并 pause
  ├─ dist\index.html 与 dist\writer\index.html 都存在？ → 否：npm install（如需要）→ npm run build
  └─ node scripts\serve.mjs --open
        ├─ 127.0.0.1:4173 被其它程序占用 → 依次尝试 4174、4175 …
        ├─ 127.0.0.1:4173 已是本项目的 StageLab → 直接打开浏览器并退出
        ├─ 启动静态服务（dist/） + 本地 API（/api/*）
        └─ 打开默认浏览器 http://127.0.0.1:<port>/
```

### 在 Android 上打开「墨稿」写作 PWA

手机写作 PWA 位于 `/writer/`（独立 APK 已移除，不再提供下载）。最方便的做法是双击项目根目录的 **[Writer.bat](../Writer.bat)**（或运行 `npm run writer`）：

```text
Writer.bat
  └─ call StageLab.bat --lan --open-writer %*
        ├─ 绑定 0.0.0.0（局域网可访问）；/api/* 全部禁用、终端禁用
        ├─ 打印 http://<电脑局域网IP>:4173/writer/ 等地址
        └─ 在电脑浏览器打开 http://127.0.0.1:4173/writer/
```

1. 确保 Windows 防火墙允许 Node.js 的专用网络访问（第一次启动时可能弹窗）；
2. 让 Android 手机与电脑连接**同一 Wi-Fi**；
3. 在手机 Chrome 打开控制台打印的 `http://<电脑IP>:4173/writer/` 即可写作。数据保存在手机当前浏览器中；
4. 若想用浏览器 PWA 离线（添加到主屏幕），需要通过 **HTTPS** 托管 `dist/` 或 `dist/writer/`（或使用 localhost）；局域网 HTTP 只能在线使用。详见 [writer-app-guide.md](writer-app-guide.md)。

> 局域网模式会跳过「已有回环实例则退出」的复用逻辑，这样即使本机已有 127.0.0.1 服务，也能真正监听 0.0.0.0；若端口被占用会继续尝试下一个端口。**不要**在公共 Wi‑Fi 或不可信网络开启 `--lan`。

> LAN 启动输出只包含编辑器与写作 PWA 地址；独立 APK 下载、`.apk` MIME 与相关启动提示已随 APK 交付移除（历史见 [CHANGELOG.md](../CHANGELOG.md) 顶部）。

- 服务只监听 **127.0.0.1**（回环地址），不会暴露到局域网。
- 端口 4173 被别的程序占用时，会自动顺延（最多尝试 20 个端口），并在控制台打印实际地址。
- 如果 4173 上已经运行着**同一个项目目录**的 StageLab（例如先运行了 `npm run preview` 或另一个 `StageLab.bat`），启动器会识别出来、打开浏览器，然后退出，不会重复启动服务。
- 浏览器没有被自动打开时，手动访问控制台打印的地址即可。

### 为什么是 .bat 而不是 .exe

- `.bat` 是纯文本，可直接查看全部内容，不需要额外构建工具、签名证书或杀毒软件白名单，也不会被误报为未知来源的可执行文件；
- 真正的服务逻辑在 `scripts/serve.mjs`（Node.js 标准库实现，无第三方依赖），`.bat` 只负责找到 Node、按需构建、启动服务并打开浏览器；
- 如果之后需要分发给没有 Node.js 的机器，可以把 `dist/`、`scripts/serve.mjs` 和一个自带 Node 运行时的启动器一起打包成 `.exe`；当前交付选择 `.bat`，并保持所有源码可审计。

你可以右键 `StageLab.bat` →「发送到 → 桌面快捷方式」，以后从桌面双击即可。

### 相关命令

| 命令 | 作用 | 自动打开浏览器 | 本地终端 / 日志 API |
|---|---|---|---|
| `StageLab.bat`（双击） | 一键启动 | 是 | 有（终端 / 日志 + Ren'Py 对接 API） |
| `Writer.bat`（双击） | 以局域网模式启动并打开 `/writer/`（写作 App） | 是（打开 `/writer/`） | **无**（`--lan` 强制禁用 API / 终端） |
| `npm run launch` | 等同于 `node scripts/serve.mjs --open` | 是 | 有（含 Ren'Py 对接 API） |
| `npm run preview` | 启动本地启动器服务器（不自动开浏览器） | 否 | 有（含 Ren'Py 对接 API） |
| `npm run writer` | 局域网模式并打开 `/writer/`（等价 `--lan --open --open-writer`） | 是 | **无** |
| `npm run preview:vite` | 原始的 Vite preview（静态服务） | 否 | **无**（终端仅内置命令） |
| `npm run dev` | Vite 开发服务器（热更新） | 否 | **无**（终端仅内置命令） |

`npm run preview` 与 `StageLab.bat` 使用同一个 `scripts/serve.mjs`；E2E 与需要「终端执行系统命令」的验证都应通过它（或 `.bat`）访问。

Ren'Py 开发对接的本地 API（`/api/renpy/*`）也只在本地启动器下可用，与终端共用启用条件；静态托管、`npm run dev`、`npm run preview:vite` 与局域网模式都不可用。自检命令 `npm run check:renpy` 需要先 `npm run build` 并本机有 Chrome，会自行启动隔离服务器（随机端口 + 临时 `STAGELAB_CONFIG_DIR` + fake SDK / fake 工程），不触碰 `~/.stagelab`；它不属于 24 步 E2E。详见 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md)。

### 常用参数与环境变量

```text
node scripts/serve.mjs [--open] [--no-open] [--port 4181] [--open-writer] [--lan]
```

| 参数 / 变量 | 说明 |
|---|---|
| `--open` | 启动后打开默认浏览器 |
| `--no-open` | 不打开浏览器（优先于 `--open`）；`StageLab.bat` 末尾追加的参数会传给 `serve.mjs` |
| `--open-writer` | 打开浏览器时进入 `/writer/` 而不是 `/`（仍受 `--open` / `--no-open` 控制） |
| `--lan` | 绑定 `0.0.0.0`，允许同一局域网访问静态站点；**所有 `/api/*` 返回 403、终端与 Ren'Py 对接强制禁用**；打印本机所有局域网 IPv4 的 `/writer/` 与 `/` 地址 |
| `--port <n>` | 起始端口（默认 4173，也可用 `PORT` 环境变量） |
| `STAGELAB_OPEN=1` | 等同于 `--open` |
| `STAGELAB_DISABLE_TERMINAL=1` | 禁用本地系统命令执行（`/api/terminal/*` 返回 403；内置命令仍可用），同时禁用 Ren'Py 对接（`/api/renpy/*` 返回 403） |
| `STAGELAB_DISABLE_RENPY=1` | 仅禁用 Ren'Py 对接（`/api/renpy/*` 返回 403）；终端仍可用 |
| `STAGELAB_CONFIG_DIR=<目录>` | Ren'Py 对接配置目录：`renpy-link.json` 与 `last-lint.txt` 的保存位置；默认 `~/.stagelab` |
| `STAGELAB_RENPY_LINT_TIMEOUT_MS` | Ren'Py Lint 超时毫秒数（默认 120000，最小 5000） |
| `STAGELAB_TERMINAL_TIMEOUT_MS` | 单条系统命令的超时毫秒数（默认 120000，最小 1000） |
| `STAGELAB_QUIET=1` | 启动时少打印提示 |

### 停止与重启

- 关闭运行 `StageLab.bat` / `npm run preview` 的控制台窗口，或在窗口中按 `Ctrl+C`。
- 服务会同时终止正在运行的终端子进程（`taskkill /T /F` / `SIGTERM`）；若控制台被强制结束而留下子进程，请手动结束相应进程。由 Ren'Py 对接启动的游戏是 detached 进程，**不会**被停止服务 / 终端「停止」关闭，请直接关闭游戏窗口。
- 再次双击 `StageLab.bat` 会重新启动；如果旧服务还占用 4173 且仍属于同一项目，会直接打开已有页面。

### 启动常见问题

| 现象 | 处理 |
|---|---|
| 黑窗口一闪而过 | 通常是 Node 缺失或启动出错；`.bat` 对错误会 `pause`。若一闪而过，请在命令行（cmd）里定位到项目目录执行 `StageLab.bat` 查看输出 |
| 提示找不到 Node.js | 安装 Node.js 20+（https://nodejs.org/），重新打开命令行 / 双击 `.bat`。安装后需要新开窗口让 PATH 生效 |
| 首次启动卡在 `npm install` / 构建失败 | 检查网络与终端输出；手动执行 `npm install`、`npm run build` 后重试。本项目在受限环境中曾用 `npm install --ignore-scripts`，普通环境不需要 |
| 浏览器没有自动打开 | 看控制台打印的地址并手动打开；部分系统默认浏览器设置或安全策略会阻止 `start` |
| 端口都被占用 | `StageLab.bat --no-open --port 4300` 指定其它端口；不要去掉 `--no-open`（或打开后手动访问打印的地址） |
| 双击后提示已在运行 | 本项目已有服务在运行，按提示地址访问即可；若想重启，先关闭旧服务窗口 |
| 修改源码后页面仍是旧版本 | 执行 `npm run build` 重新构建 `dist/`，再刷新页面（启动器对静态资源使用 `no-cache`，一般刷新即可；特殊浏览器缓存可硬刷新） |
| 360 / 火绒等拦截 | `.bat` 不联网下载内容，只启动本机 Node；若被拦截请允许或将其加入信任。不要把端口或服务暴露到公网 |

---

## 日志与终端面板

### 打开与关闭

- 顶部右侧、「导出工程」与主题开关之间有一个**终端图标**按钮（带错误数红色角标）。鼠标悬停显示日志与终端入口及快捷键提示。
- 快捷键 **`Ctrl + 反引号`**（反引号即键盘左上角、Esc 下方、数字 1 左侧的键）：在任意页面打开或关闭面板（包括焦点在输入框时；弹窗 / 确认框打开时不触发）。
- 面板打开后按 **`Esc`** 关闭；右上角 `×` 也可关闭。**关闭面板不会清空日志，也不会终止正在运行的命令**；重新打开后仍可看到内容。
- 有错误日志时，顶部按钮显示红色角标（数量 >99 显示 `99+`）。

### 界面结构

```text
┌ 日志与终端 ─ 本地终端已连接 ─ 错误 n 警告 n 共 n ───────── [导出日志] [清空] [×] ┐
│ 输出 N   终端 N                                       [全部] [错误] [警告]      │
├────────────────────────────────────────────────────────────────────────────────┤
│ 时间 级别 来源 消息                                                             │
│ 17:46:05 INFO 系统 日志系统已启动                                               │
│ ...                                                                            │
└────────────────────────────────────────────────────────────────────────────────┘
```

- **输出** 标签页：应用日志（操作提示 / 错误）、捕获的 `console.*`、未捕获的运行时错误与资源加载失败。可按「全部 / 错误 / 警告」筛选；来源包括 `系统 / 应用 / 控制台 / 运行时`。
- **终端** 标签页：内置命令与本地系统命令的交互式终端。顶部状态栏显示本地终端连接状态；未连接时只提供内置命令。
- 面板固定停靠在页面底部，高度约屏幕的 46%（最大 380px），会遮住时间轴底部；关闭即可恢复。
- 日志保存在**当前页面内存**中，刷新 / 关闭页面即清空；需要留存请导出日志。服务端自己的摘要日志写入 `logs/server.log`（追加，目录已加入 `.gitignore`）。

### 捕获的日志

日志系统在 `main.tsx` 渲染 React 之前安装（[src/lib/logger.ts](../src/lib/logger.ts)），捕获：

| 来源 | 内容 |
|---|---|
| `console` | `console.error` / `console.warn` / `console.info` 的调用（同时仍会调用原始 console，开发者工具不受影响） |
| `runtime` | `window` 的 `error` 事件（未捕获脚本错误）、资源加载失败（图片 / 音频等元素的 `error` 事件，以 warning 记录）、`unhandledrejection`（未处理的 Promise 拒绝） |
| `app` | 操作提示：Toast 错误记 error、信息记 info、成功记 debug；自动保存失败、工程载入等生命周期事件 |
| `terminal` | 终端里的命令回显、标准输出、标准错误、退出状态、内置命令输出 |
| `system` | 「日志系统已启动」及页面 / 浏览器信息 |
| `server` | 后端日志**不实时合并到输出列表**；导出日志时会向 `/api/server-logs` 拉取并附在报告末尾 |

- 日志缓冲上限 2000 条（环形，超出时丢弃最旧条目）；单条消息超过 4000 字符、详情超过 14000 字符会截断并注明。
- 终端输出只保存「按行切分」后的行；不保留 ANSI 控制序列（颜色码会被剥离）。
- 错误条目默认展开堆栈信息；非错误条目的详情折叠在「详细信息」中，可展开查看。
- 示例：在浏览器 Console 里执行 `console.error('boom')`，输出页会立即出现一条红色 `ERROR / 控制台 / boom`，顶部按钮角标加 1。

### 导出日志

- 点击面板右上角「导出日志」，或在终端输入 `logs export`。
- 下载文件名：`<工程安全名>_stagelab-log_YYYYMMDD-HHmmss.log`（例如 `雨停之后_stagelab-log_20261216-174448.log`）。
- 报告为 UTF-8 纯文本，结构：
  - 标题、生成时间；
  - 元信息：应用版本、页面地址、浏览器 UA、主题、当前页面、选中舞台、工程规模（舞台 / 素材 / 角色 / 变量 / 手写脚本 / 覆盖文件）、自动保存状态、本地终端连接信息、当前前端日志条数；
  - `==== 前端日志（N 条）====`：每条 `时间 [级别] [来源(tag)] 消息`，详情（堆栈等）缩进显示；
  - `==== 后端日志（M 条）====`：本地启动器日志（含服务启动、终端命令开始 / 结束等）；如果是静态托管或未连接后端，会说明无后端日志；
  - `==== 日志结束 ====`。
- 导出时会把当时的全部前端日志（包括终端输出与已捕获错误）和后端日志写入报告；「已导出」这条成功提示在生成报告之后才追加，因此不会出现在本次报告里。
- 建议复现问题后**立即导出**再把工程交给别人；刷新页面会清空前端日志。
- 后端日志文件位于 `logs/server.log`（项目根目录下，追加写入）；启动器启动时的服务记录和终端命令的开始 / 结束摘要会写入该文件（不包含完整终端 stdout；完整输出在页面日志与导出报告中）。

### 内置终端命令

在「终端」标签页输入以下命令并回车（`↑` / `↓` 翻阅本次会话历史）：

| 命令 | 作用 |
|---|---|
| `help` 或 `?` | 显示帮助 |
| `info` | 工程 / 页面 / 主题 / 保存状态 / 本地后端信息摘要 |
| `lint` | 用 StageLab 体检规则检查当前工程，输出错误、警告、提示与 code |
| `theme [light\|dark]` | 切换白天 / 黑夜模式（不带参数则切换） |
| `open <舞台名\|label\|id>` | 在编辑器中打开匹配的舞台（模糊匹配名称或 label） |
| `logs` | 显示当前日志数量与导出提示 |
| `logs export` | 导出诊断日志（同按钮） |
| `clear` / `cls` | 清空当前全部日志（不可恢复；与「清空」按钮相同） |

- 内置命令**不经过系统 shell**，在静态托管的页面中也能使用（但 `lint` / `info` 等反映的是当前浏览器中的工程数据）。
- 内置命令的回显与输出会进入终端日志，并包含在导出的日志报告中。
- 输入框禁用时表示有系统命令正在运行；内置命令等待系统命令结束后才能执行（一次只允许一条命令）。

### 本地系统命令

当页面由本地启动器（`StageLab.bat`、`npm run launch`、`npm run preview`）提供时，`终端` 标签页顶部的状态为 **本地终端已连接**，此时**除了内置命令之外的输入会交给系统 shell**：

- Windows 使用 `cmd.exe`（`ComSpec`），macOS / Linux 使用 `sh`；工作目录固定为**项目根目录**（即包含 `StageLab.bat` 与 `package.json` 的目录）。
- 命令以**当前 Windows / 系统用户的权限**执行；没有沙箱、没有提权。请只运行你确认过的命令。
- 输出实时流式显示；`stdout` 以普通终端文本显示，`stderr` 以警告色显示。
- 常用示例：
  - `node -v`、`npm -v`
  - `npm test`
  - `npm run build`
  - `npm run e2e`（会自动启动浏览器做完整验收，约 40 秒）
  - `node scripts/check-docs.mjs`（文档链接检查）
  - `git status`（如果项目在 git 仓库中）
  - `dir` / `ls`（随 shell 而定）
- 适用限制：
  - **一次只能运行一条命令**；运行中再次提交会得到 409（服务端拒绝并提示等待或停止）。
  - 单条命令默认**最长 120 秒**（`STAGELAB_TERMINAL_TIMEOUT_MS` 可调，最小 1 秒），超时会终止整个进程树。
  - 输出上限约 **400KB**；超出会截断并终止命令。
  - 没有交互式 stdin：需要输入的程序（例如 `npm init` 的交互模式、`more`、密码提示）会卡住直到超时；请使用非交互参数（例如 `npm init -y`）。
  - 不要用它启动长期运行的开发服务器（`npm run dev` 等）——超过 120 秒会被终止；请用单独的终端窗口运行。
  - 运行中可以点击「停止」；服务端会尝试终止进程树（Windows：`taskkill /pid <pid> /T /F`），随后终端显示终止状态。
  - 环境变量中设置了 `NO_COLOR=1`、`FORCE_COLOR=0`、`STAGELAB_TERMINAL=1`；客户端还会移除 ANSI 颜色控制码，所以输出是纯文本。
  - 关闭日志面板不会终止运行中的命令；刷新或关闭页面时，浏览器会断开连接，服务端会终止对应的子进程。若直接关闭控制台窗口，服务端会尝试清理；特殊情况下可手动结束残留进程。
- 环境变量 `STAGELAB_DISABLE_TERMINAL=1` 可在启动前禁用系统命令（页面仍可使用内置命令）。

### 未连接本地终端的回退

以下方式访问时，`/api/session` 不存在，页面会自动回退为**仅内置命令**：

- `npm run preview:vite`（原始 Vite preview）或 `vite preview`；
- `npm run dev`（Vite 开发服务器，除非你另外设置反向代理）；
- 任何普通静态服务器（例如 `python -m http.server`）托管 `dist/`；
- 直接把 `dist/index.html` 作为 `file://` 打开（Vite 产物本身也不建议用 `file://` 打开）。

此时终端会显示「仅内置命令（静态托管）」；输入 `node -v` 等未知命令会提示使用 `StageLab.bat` 或 `npm run preview`。日志面板的捕获 / 筛选 / 导出依然可用（只是导出报告没有后端日志）。

### 安全模型

本地终端本质上是把本机 shell 暴露给浏览器页面，因此启动器做了以下约束：

1. **默认只监听 `127.0.0.1`**：不监听局域网 / 公网接口。只有显式使用 `--lan`（`Writer.bat` / `npm run writer`）才绑定 `0.0.0.0`；此时 `/api/*` 一律返回 403，终端、日志与 Ren'Py 对接 API 都不工作（无法执行命令、无法读取令牌 / 后端日志、无法同步或调用 SDK），只提供静态页面。请在可信局域网使用，并在使用后停止服务。
2. **会话令牌**：每次启动生成随机 32 字节令牌；`/api/session` 把它返回给同源页面；`/api/server-logs`、`/api/terminal/exec`、`/api/terminal/stop` 以及全部 `/api/renpy/*` 必须带 `X-StageLab-Token` 请求头。跨站的第三方脚本无法读取同源响应（无 CORS 响应头），也无法猜出令牌。
3. **同源 / 防跨站**：API 检查 `Origin`（只允许与当前端口一致的 `http://127.0.0.1` / `http://localhost`）与 `Sec-Fetch-Site`（拒绝 `cross-site`）。跨站请求返回 403。
4. **POST + JSON**：执行 / 停止命令只接受 `POST`，请求体必须为 JSON，大小限制 64KB；命令长度限制 4000 字符。
5. **文件读写范围受限**：静态服务只读 `dist/`，且阻止 `..` 路径穿越；终端命令由用户主动输入。Ren'Py 对接不提供通用文件读取接口：`/api/renpy/browse` 只列目录，`/api/renpy/sync/file` 只能写入已配置目标工程 `game/` 下的允许扩展名文件（路径必须为 `game/` 相对路径、不得含 `..` / 反斜杠 / 盘符；单文件 32MB、请求 48MB），并拒绝 `game/screens.rpy`、`game/options.rpy`、`game/gui.rpy`（403）；`config` 只保存 SDK / 工程路径与同步记录。
6. **可禁用**：`STAGELAB_DISABLE_TERMINAL=1`（终端与 Ren'Py 对接一起禁用）、`STAGELAB_DISABLE_RENPY=1`（仅禁用 Ren'Py 对接）。
7. **日志不含令牌**：令牌只在内存中；前端不会把令牌写入日志或导出报告；`/api/session` 的返回在页面内可被 DevTools 看到，但不会被记录到诊断日志。
8. **日志可能含敏感内容**：命令本身（例如 `set KEY=...`、含 token 的 URL）会出现在终端回显、导出日志与 `logs/server.log` 的命令摘要里；终端 stdout 只进入页面日志与导出报告，不写入 `logs/server.log`。分享日志前请自行检查并脱敏。
9. **Ren'Py CLI 的边界**：对接只执行检测到的 SDK 可执行文件（`renpy.exe` / `renpy.sh`）的三个固定用法：`lint <报告文件> --error-code`、`run`、读取 `--version`；不会执行任意 shell 命令。Lint 报告写入配置目录的 `last-lint.txt`（默认 `~/.stagelab`）；启动游戏是 detached 进程，服务端不跟踪、不终止它，停止本地服务也不会关闭已启动的游戏窗口。配置与 `lastSync` 保存在 `~/.stagelab/renpy-link.json`（或 `STAGELAB_CONFIG_DIR`），不在 `dist/` 或工程 JSON 中。

> 不要把本服务通过反向代理、端口转发或局域网绑定暴露到不可信网络；它面向本机单人使用。若需要多人环境，请移除 / 禁用终端 API 并只部署静态 `dist/`。

### API 概览（开发者）

| 方法与路径 | 鉴权 | 说明 |
|---|---|---|
| `GET /api/session` | 同源检查 / 可选（跨站拒绝） | 返回 `app: 'renpy-stagelab'`、本次启动的 `token`、`cwd`、`platform`、`node`、`port`、`logsFile`、`terminal` 配置等；前端据此判断是否启用系统命令 |
| `GET /api/server-logs` | `X-StageLab-Token` | 返回后端日志环形缓冲（最近 300 条）与 `logsFile` |
| `POST /api/terminal/exec` | `X-StageLab-Token` | 请求 `{ command }`；以 `application/x-ndjson` 流式返回 `start / stdout / stderr / exit / error` 事件；有命令在运行时返回 409 |
| `POST /api/terminal/stop` | `X-StageLab-Token` | 停止当前命令；返回 `{ ok, stopped, pid? }` |

NDJSON 事件字段：

```json
{"type":"start","command":"node -v","cwd":"...","shell":"cmd.exe","pid":1234}
{"type":"stdout","data":"v24.20.0\r\n"}
{"type":"stderr","data":"..."}
{"type":"exit","code":0,"signal":null,"durationMs":64,"timedOut":false,"killed":false}
{"type":"error","message":"..."}
```

- `exit.timedOut` 表示超时；`exit.killed` 表示被「停止」、输出超限或客户端断开。
- 历史 / 状态说明：完整实现见 [scripts/serve.mjs](../scripts/serve.mjs) 与 [src/lib/terminal.ts](../src/lib/terminal.ts)；整体架构见 [architecture.md](architecture.md)。

### Ren'Py 对接 API（开发者）

以下接口全部要求 `X-StageLab-Token` 与同源检查；仅在本地启动器且未设置 `STAGELAB_DISABLE_RENPY=1` / `STAGELAB_DISABLE_TERMINAL=1` 时可用，否则 `/api/renpy/*` 返回 403（信息会说明被哪个变量禁用）。配置保存在 `~/.stagelab/renpy-link.json`（`STAGELAB_CONFIG_DIR` 可覆盖），含 `sdkPath`、`projectPath`、`lastSync`；Lint 报告在配置目录 `last-lint.txt`。客户端封装与类型见 [api-reference.md](api-reference.md) 的 `renpyLink.ts` 一节。

| 方法与路径 | 说明 |
|---|---|
| `GET /api/renpy/status` | 返回配置、`configFile`、`limits`（`maxFileBytes` 32MB、`lintTimeoutMs`）、SDK / 工程检测结果、`lastSync`、`backend` / `linkEnabled`；`apiVersion: 1` |
| `POST /api/renpy/config` | 请求 `{ sdkPath, projectPath }`：规范化（去引号、`~` 展开、文件→所在根目录、`game`→工程根目录）、保存并返回最新 status；目标工程路径变化时清空 `lastSync` |
| `GET /api/renpy/browse?path=&for=sdk\|project` | 返回该目录的文件夹列表、`parent` / `home` / `roots`、候选标记（`isSdk` / `isProject`）、`current` 与 `truncated`；不可读 / 不存在返回 400；`for` 仅影响候选排序 |
| `POST /api/renpy/sync/begin` | 请求 `{ batchId, backup }`；校验目标工程；`backup` 为真时创建 `.stagelab-backup/<batchId>`；返回 `projectPath`、`gameDir`、`backupDir`、`protectedCore`、`maxFileBytes`；工程无效返回 409 |
| `POST /api/renpy/sync/file` | 请求 `{ batchId, path, encoding: 'utf8' \| 'base64', content, backup }`；路径必须为 `game/` 下相对路径且扩展名允许；拒绝越界 / 不安全路径（400）、非允许扩展名（400）、受保护核心文件（403）、超大文件（413）、不可写工程（409）；覆盖前按 `backup` 备份；返回 `bytes`、`existed`、`backedUp`、`backupPath`；采用临时文件 + rename 原子写入 |
| `POST /api/renpy/sync/finish` | 请求 `{ batchId, filesWritten, filesSkipped, bytes, backup, backupDir, mode: 'scripts' \| 'full' }`；把 `lastSync` 写入配置并返回；写日志 |
| `POST /api/renpy/lint` | 运行 `<SDK>/renpy.exe\|renpy.sh "<工程>" lint "<配置目录>/last-lint.txt" --error-code`（cwd 为 SDK 目录；若报告文件不可创建则省略报告参数）；返回 `{ ok: true, passed, exitCode, timedOut, output, durationMs, command, executable, sdkVersion, reportFile }`；并发请求 409；启动失败 HTTP 500；超时默认 120s，输出上限约 400KB；报告文本优先于捕获输出 |
| `POST /api/renpy/launch` | detached 执行 `<SDK>/renpy.exe\|renpy.sh "<工程>" run`（cwd SDK 目录，stdio 忽略）；返回 `{ ok: true, pid, projectPath, executable, command }`；失败 HTTP 500；服务端不跟踪 / 不终止该进程 |
| `POST /api/renpy/open-folder` | 请求 `{ target: 'sdk' \| 'project' }`；用系统文件管理器（Windows `explorer.exe`、macOS `open`、Linux `xdg-open`）打开已配置且存在的目录；返回路径 |

- 鉴权失败：缺少 / 错误令牌 401，跨站 403；非法 JSON / 请求体错误 400；方法不对 405。
- SDK / 工程检测：Windows 需 `renpy.exe`，POSIX 需 `renpy.sh`，并需 `renpy/` 或 `renpy.py`；版本从 `renpy/vc_version.py` 或 `<exe> --version` 获取；工程必须含 `game/`，统计 `.rpy`（跳过 `cache` / `saves` / `__pycache__`，最多 5000 项），检查 `screens.rpy` / `options.rpy` / `gui.rpy` / `script.rpy` 与可写性；核心缺失只是 warning。
- 服务端实现见 [scripts/serve.mjs](../scripts/serve.mjs) 的 Ren'Py SDK integration 段；客户端见 [src/lib/renpyLink.ts](../src/lib/renpyLink.ts)；细节与真实 SDK 验收见 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md)。

## 推荐工作流：观察报错

1. 通过 `StageLab.bat` 启动（有完整本地终端）。
2. 操作编辑器复现问题；如果有错误，顶部终端按钮会出现红色角标。
3. 打开「日志与终端」（`Ctrl + 反引号`），在「输出」页查看错误与堆栈；必要时切换到「终端」，输入 `info`、`lint` 或系统命令进一步定位。
4. 点击「导出日志」下载 `.log` 文件（可连同工程 JSON 一起发给维护者）。
5. 如果需要查看服务端摘要，可打开项目根目录的 `logs/server.log`。
6. 清理 / 重启：关闭日志面板只隐藏面板；`Ctrl+Z` 撤销工程操作；刷新页面会清空前端日志；关闭控制台窗口停止服务。

更多启动、环境与导出问题见 [faq-troubleshooting.md](faq-troubleshooting.md)；测试与验收步骤见 [testing-and-acceptance.md](testing-and-acceptance.md)。
