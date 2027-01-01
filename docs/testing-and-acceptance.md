# 测试与验收

> 对应代码状态：2027-01-02（含画面图层时间轴、素材默认位置、Ren'Py left/center/right 预设、对话 / NVL 界面页、右键快捷菜单、快速编辑、预制演出 / 音效、字体与角色排版、时间轴 UI 切换、Steam 成就编辑器、本机 Ren'Py SDK 开发对接；Android APK 已移除）。
> 本文记录自动化测试的范围、运行方式、最新结果、浏览器人工检查、Ren'Py 侧验收步骤与尚未验证的项目。

## 1. 最新结果摘要

| 检查 | 命令 | 结果 |
|---|---|---|
| TypeScript 类型检查 | `npm run typecheck` | 通过（strict） |
| 生产构建 | `npm run build` | 通过（Vite 6，输出 `dist/`） |
| 单元测试 | `npm test` | **14 个文件 / 119 项全部通过**（画面图层 / 素材摆放新增 8 项；`tests/fonts.test.ts` 8 项；`tests/steamAchievements.test.ts` 14 项） |
| 端到端测试 | `npm run e2e` | **30 步全部通过**（Chrome headless，主流程 1600×1000；写作 PWA 步骤为第 30 步的 430×900 手机视口） |
| 对话 / NVL 界面自动化 | 单测 + E2E 第 27 步 + 生成文本断言 | 按套件 say / nvl 生成、快捷按钮、缩放 / 位置、`quick_menu` 覆盖、资源与体检通过；**真实 Ren'Py screen 覆盖 / id 查找 / 样式继承 / NVL items 未验证** |
| 时间轴 UI 切换自动化 | 单测 + E2E 第 26 步 + 生成文本断言 | 默认 UI 持续、切换点改变并持续、舞台按钮过滤、活动 UI 徽标、`stage_ui.rpy` / `stage_frontend.rpy` / `script.rpy` 生成文本通过；**真实 Ren'Py screen 重绘 / 存档行为未验证** |
| 字体与排版自动化 | 单测 + E2E 第 28 步 + 生成文本断言 | 浏览器 FontFace 加载、ADV / NVL / 角色字体与颜色预览、`stage_characters.rpy` 生成文本通过；**真实 Ren'Py 字体加载 / 渲染未验证** |
| 画面图层 / 默认位置 / 预设自动化 | 单测 8 项 + E2E 第 29 步 + 生成文本断言 | 画面轨道按 UI 层 → master zorder → 主背景分层，主背景只读条与换背景分段、素材默认坐标、显式拖放覆盖、`at left/center/right` 生成文本与预览中心几何通过；**真实 Ren'Py 中 at 变换的外观 / 目标项目 GUI 交互未验证** |
| 右键快捷菜单自动化 | E2E 第 25 步 | 舞台属性 / 删除入口、对白快速编辑、预制镜头震动与音效、预览对白右键通过；截图 34 |
| Steam 成就自动化 | 单测 + E2E 第 24 步 + 生成文本 / JSON 断言 | 通过；**真实 Ren'Py / Steam / Steamworks 未验证**（本环境未安装 / 无权限） |
| 启动器 / 终端 API | `npm run check:server`（需先运行 `npm run preview`） | 已验证 session、鉴权 401、跨站 403、`node -v` 流式输出、并发 409、停止命令树与后端日志（正式验收也由 E2E 第 21 步覆盖） |
| Ren'Py 开发对接自检 | `npm run check:renpy`（需先 `npm run build` + Chrome） | **通过**（本功能未改其同步计划，仍为 78 文件 / 不含 README 与清单）：隔离启动器 + 临时配置目录 + fake SDK / fake 工程，覆盖 `/api/renpy/*` 与浏览器弹窗（API 与 UI 两段）；截图 29–31。**真实 Ren'Py SDK 未验证**（本环境未安装） |
| 文档链接 / 锚点检查 | `npm run docs:check` | 通过：18 个 Markdown 文件 0 问题（文档更新后） |
| Git 版本管理工具 | `npm run graph:versions`、`npm run preview:version -- v1.0.1 --port 4174` | 临时仓库的分支 / fork / 合并 / 标签拓扑生成通过；旧版本独立 worktree 构建并同时运行于 4173 / 4174，localStorage 隔离通过；**未配置生产多版本部署** |
| 演示工程体检 | 应用内「体检」 | 0 错误 / 0 警告 |
| Ren'Py 官方 Lint（真实 SDK） | — | **未执行**（本环境没有 Ren'Py SDK；`check:renpy` 的 Lint 由 fake SDK 代理） |
| Ren'Py 实机运行（真实 SDK） | — | **未执行**（同上） |
| 真实 Steam / Steamworks | — | **未执行**：无 Steam 客户端 / Steamworks 权限；E2E 的 App ID `480` 仅作数值示例；StageLab 不调用 Steamworks 管理 API；真实同步与 Steamworks 后台均未验证 |

演示工程：4 个舞台、2 条分支路线（路线图共 5 条边：1 条默认后继 + 4 条选项跳转）、3 段插入式 NVL、7 个角色版本、6 个变量、20 个素材、1 个成就功能（5 个成就，全部带 `ACH_*` API 名称，仅「没有忘记的雨」为稀有，图标为空，App ID 为空）、1 个舞台按钮、1 套默认 UI（四类菜单共 4 / 8 / 6 / 6 个按钮；默认对话 / NVL 界面与各 6 个快捷按钮，自定义对话界面默认关闭）与 1 个演示开场 Logo。

## 2. 运行测试

### 2.1 环境要求

- Node.js ≥ 20、npm；依赖已安装（或执行 `npm install`）。
- E2E 需要本机 Chrome / Chromium / Edge，或设置 `CHROME_PATH` 指向可执行文件；E2E 使用 `playwright-core`，不会自动下载浏览器。
- E2E 需要一个**最新构建**的站点运行在 `http://127.0.0.1:4173/`（默认 `npm run preview`，即本地启动器；**不能**用 `npm run preview:vite` 或普通静态服务器，第 21 步需要本地终端 API），或在环境变量 `E2E_BASE_URL` 指定其它地址；本地启动器必须允许它启动 shell 子进程（受限沙箱中需给服务器执行权限）。
- `npm run check:renpy` 需要最新的 `dist/`（先 `npm run build`）与 Chrome / Chromium；它**自己**用随机端口启动隔离启动器（不要求先运行 `npm run preview`），会创建 fake SDK（Windows 复制 Node 为 `renpy.exe`；POSIX 写 fake `renpy.sh`）、fake 工程与临时配置目录，不触碰真实 `~/.stagelab` 或真实 SDK。
- 测试不需要联网。

### 2.2 命令

```bash
# 单元测试（Vitest，Node 环境）
npm test

# 类型检查与生产构建
npm run typecheck
npm run build

# E2E：先在一个终端启动本地启动器服务器，再在另一个终端运行
npm run preview          # node scripts/serve.mjs → http://127.0.0.1:4173（含终端与 Ren'Py 对接 API）
npm run e2e              # node tests/e2e.mjs

# Ren'Py 对接隔离自检（独立于 E2E；先 npm run build；不需要真实 SDK）
npm run check:renpy      # node scripts/check-renpy-link.mjs → fake SDK / fake 工程 + 截图 29–31

# 文档链接 / 锚点完整性检查（不需要浏览器）
npm run docs:check

# 可指定：
# CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" npm run e2e
# E2E_BASE_URL="http://127.0.0.1:4173/" npm run e2e
```

`npm run preview` 现在运行 `node scripts/serve.mjs`（绑定 `127.0.0.1:4173`，被占用时会自动顺延端口）；若实际端口不是 4173，请相应设置 `E2E_BASE_URL`。也可以直接双击 `StageLab.bat` 启动（它会自动打开浏览器），再运行 E2E。

> 在本次交付的受控环境（Windows + DSH 沙箱）中，构建、Vitest 与 Playwright 需要更高权限并设置 `TEMP` / `TMP` 到工作区内可写目录：
>
> ```powershell
> $env:TEMP = Join-Path (Get-Location) '.tmp'; $env:TMP=$env:TEMP
> npm run build; npm test; node tests/e2e.mjs
> ```
>
> 另外，E2E 第 21 步会通过页面终端执行 `node -v`，因此启动 `npm run preview` 的进程必须具备启动本地子进程的权限（本次验证中启动了带完整权限的后台启动器）。
>
> 普通本机环境通常不需要这些步骤。

### 2.3 运行产物

- `npm run e2e` 会覆盖 `screenshots/` 中其步骤对应的截图（01–22 系列 PNG、`25-frontend-logo.png`、`26-frontend-main-menu.png`、`27-frontend-ui-sets.png`、`28-frontend-generated-script.png`、`32-achievements-editor.png`、`33-achievements-steamworks.png`、`34-context-menu.png`、`35-typography.png`、`36-ui-switch.png`、`37-dialogue-ui.png`、`38-sprite-layers-default-placement.png`）、`screenshots/e2e-export.zip`、`screenshots/e2e-log-export.txt`、`screenshots/e2e-writer-draft.stagewriter.json` 与 `screenshots/e2e-steam-achievements.json`（第 24 步下载的 Steamworks 清单）；测试完成时打印 `E2E passed: 30 steps.`。
- `npm run check:renpy` 会写出 `screenshots/29-renpy-link-dialog.png`、`30-renpy-link-picker.png`、`31-renpy-link-sync-log.png`（来自 fake SDK / fake 工程，不是真实 Ren'Py 界面），并在结束时打印 `Ren'Py link check passed.` 与截图文件名；`screenshots/` 当前共 **38 张**（01–22、25–38；23/24 原 APK 截图已随 APK 移除）。
- Vitest 不写文件；如果失败会打印断言位置与 diff。
- E2E 的浏览器上下文是**全新的**（没有旧 IndexedDB），因此每次从演示工程种子开始；测试中间创建的手写脚本 / 上传素材只存在该临时上下文，不会污染真实站点数据。

## 3. 单元测试（119 项）

运行环境：Vitest `environment: 'node'`，`include: tests/**/*.test.ts`。测试直接导入 `src/lib` 的纯函数，不启动浏览器、不访问 IndexedDB。

| 文件 | 项数 | 覆盖内容 |
|---|---|---|
| `tests/compiler.test.ts` | 20 | 演示工程入口与 4 个舞台 label；`scene / with / play / camera / screen` 原生语句；NVL 的 `nvl show/clear/hide` 混排；`kind=nvl` 与 `nvl_narrator`；菜单条件 / 变量操作 / `jump`；变量与特效文件完整；`[Ren'Py原生功能]` 注释与主要语句覆盖；去注释输出；同一时刻稳定排序；`menu (nvl=True)`；文本 / 路径 / Py 字面量转义；翻转用 `xzoom/yzoom`；覆盖与手写文件合并；空白工程骨架；**成就功能 / 按钮 screen 与舞台切换 hide/show；自定义动作与 SVG 资源只生成有效按钮；时间轴 UI 切换赋值 / 同刻先于对白 / 单套工程不生成状态变量；对话 / NVL 界面默认不生成 / 启用后 say、nvl、分发、快捷按钮、资源、图片背景与单套直连；立绘 / UI 的 `at left/right` 预设与缩放动画；背景 `scene/show ... as stage_bg at center`** |
| `tests/validator.test.ts` | 9 | 演示工程 0 error / 0 warning；空白工程只缺背景错误；命名 / 引用 / 条件 / 路线错误；不可达舞台与重复 label；camera 特效重叠警告；对白重叠警告；**成就 / 自定义目标 / UI 按钮配置错误；UI 切换缺失目标；无备用条件不告警；对话 / NVL 面板与快捷按钮校验** |
| `tests/preview.test.ts` | 13 | t=0 主背景与 BGM；立绘入场插值与稳定位置；ADV 时间窗；NVL 逐行显现；选项出现与 NVL 隐藏、点击前变量快照；BGM 切换 / 停止；SFX 窗口、特效相位、camera 叠加；背景切换提供前一张背景；变量基底与事件叠加；**默认 UI 持续 / 切换点目标 / 持续到下一个点；跨舞台 UI 基底与非法基底回退；素材默认坐标 / 显式拖放覆盖 / 预设事件中心几何** |
| `tests/expr.test.ts` | 4 | 比较与逻辑；白名单函数与 `in`；空条件与错误诊断；缺变量不抛异常 |
| `tests/lanes.test.ts` | 11 | 固定 9 条轨道（含 UI 切换）；立绘跨度到舞台结束；NVL / 对白 / 分支时长；BGM 跨度截断；重叠子行；显示长度 ≥ 12s 且带尾巴；隐藏 / 变量标记；UI 切换标记与目标套件名；**画面按 UI → master zorder → 主背景分轨、主背景只读条与换背景分段、同 zorder 最近显示顺序** |
| `tests/exporter.test.ts` | 7 | ZIP 含脚本、素材、README；关闭注释但保留覆盖；素材加载失败错误；README 与安全文件名；缺失素材 / 不参与导出的素材处理；**`stage_ui.rpy` 与按钮 SVG 导出**；**`stage_frontend.rpy`、菜单按钮 SVG 与开场 / 多套 UI 说明导出** |
| `tests/fonts.test.ts` | 8 | 字体素材扩展名识别与旧工程 `typography` 归一化；浏览器字体族 / CSS 栈；ADV / NVL 全局 `style` 字体与角色 `what_color / who_font / what_font`；旁白自定义字体 / 颜色生成 `Character(None, …)`；关闭注释仍保留字体 `style`；缺失 / 非法字体回退与 `character-font` / `typography-font-missing` / `font-format` 警告；快捷预设效果 / 音效工厂；ZIP 含 `game/fonts/`、字体 `style` 与 README 字体说明 |
| `tests/ui.test.ts` | 4 | 比例标签与颜色规范化；尺寸 / 位置夹紧；9-slice SVG 与 `Frame` 边框；预览样式 / screen 命名 / SVG 资源路径同步 |
| `tests/frontend.test.ts` | 10 | 演示工程与空白工程都带默认 UI 套件、开场可独立启用；`stage_frontend.rpy` 的 `label splashscreen` / 四类菜单 / 入口 dispatcher / `key "game_menu"` 关闭键 / 菜单按钮 SVG；关闭跳过时 `hard=True`、无淡入淡出与空开场仍生成菜单；多套 UI 的活动分发 / 备用条件、舞台按钮套件 screen 与舞台级分发器；**无条件的非默认套件也可按活动 UI 分发（菜单 / 舞台），`label start` 只初始化一次默认 UI**；菜单按钮动作（`Hide` / `ShowMenu` / 自定义目标、开始菜单跳过 `close_menu`、从暂停菜单打开设置生成 `[Hide("stagelab_menu_pause"), Show("stagelab_menu_settings")]`）；三种菜单入口功能由舞台按钮打开；UI 套件条件与菜单按钮校验错误 / 警告；旧工程补齐 `dialogue` / `nvl` 与 `dialogueUi`；**素材摆放字段导入清洗 / 坐标夹紧 / 非法预设回退** |
| `tests/renpyLink.test.ts` | 5 | 同步计划：演示工程 8 脚本 / 50 生成 SVG / 20 素材 / 共 78 文件且不含 README；`screens.rpy` / `options.rpy` / `gui.rpy` 不进入计划并记录 `skippedCore`；不安全路径跳过与仅脚本模式（0 素材）；注释开关影响生成脚本内容（`[Ren'Py原生功能` 在 / 不在）；`blobToBase64` / `formatBytes` / `makeSyncBatchId` 格式 |
| `tests/steamAchievements.test.ts` | 14 | API 名称推导 / 校验 / 唯一命名（`ACH_NEW_ACHIEVEMENT`、`_2`、`_COPY`）；成就收集、稀有与图标素材；App ID 校验与就绪度；图标规格（方形 / 过小 / 推荐 256）；清单字段与 `rare` / `icon` / `condition`；`stage_ui.rpy` 生成（App ID、注册 / grant / has / sync、图标 56×56、稀有后缀、注释关闭仍生成代码）；校验器新代码（App ID、API 名称、重复、图标、内部 id 重复）与 80×40 规格警告；演示工程仍干净；ZIP 清单 / README；空白工程无成就 / 无 App ID 不导出清单 |
| `tests/writerImport.test.ts` | 6 | `.stagewriter.json` 格式 / 版本校验；简写剧本解析（场景 / 旁白 / 对白 / 选项 / 目标 / 注释）；新建工程（角色 / 占位背景 / 目标 / 自动目标 / 时间轴 / 灵感注释文件）；追加工程（保留原数据、复用角色与已有舞台目标）；缺失目标 / 未指定目标 / 空稿错误；占位 SVG 不含文字 |
| `tests/logger.test.ts` | 5 | 日志环形缓冲与快照 / 订阅；上限与最新条目保留；console 参数 / Error / 对象格式化；带元信息与后端日志的诊断报告；清空与通知 |
| `tests/terminal.test.ts` | 3 | ANSI 清理与跨 chunk / CRLF / 多余换行的流式分线；非 StageLab 后端回退；本地后端探测且令牌不出现在公开信息中 |

## 4. 端到端测试（30 步）

使用 `tests/e2e.mjs`：Playwright Core + 本机 Chrome（headless，`--no-sandbox --disable-gpu`），视口 1600×1000，`deviceScaleFactor: 1`，`acceptDownloads: true`。每个页面 `pageerror` 与 `console.error` 在结束时被断言为空（favicon 与日志测试的哨兵错误 `[e2e-log-test]` 被过滤）。测试默认访问 `http://127.0.0.1:4173/`，必须由本地启动器 `npm run preview`（或 `StageLab.bat`）提供，因为第 21 步需要本地终端 API。

### 4.1 步骤与覆盖

| # | 步骤 | 验证要点 / 截图 |
|---|---|---|
| 1 | 首屏加载演示工程与四个舞台 | 页面标题、4 个舞台、默认选中序章、时间轴 15 个事件；`01-stage-editor.png` |
| 2 | 悬停按钮显示自定义 Tooltip，移开后收起 | 悬停「调试 HUD」：气泡出现、文案匹配、**不超出视口**；移开后消失；`01b-tooltip.png` |
| 3 | 调试 HUD 打开且不遮挡舞台 | HUD 位于预览视口上方；打开后可见活动 Cue / 变量等 |
| 4 | NVL 段落可在普通 ADV 舞台中预览 | 跳到 15.5s，NVL 出现、标题与行内容可见；`02-nvl-mixed-preview.png` |
| 5 | 分支选择在播放头处展示，点击选项可跳转并携带变量 | 播放到选项自动暂停、选择面板出现、点击选项 → 目标舞台、变量变化与 Toast；`03-choice-branch-preview.png`、`04-stage-after-choice-jump.png` |
| 6 | 画布拖拽立绘调整位置，撤销可还原 | 选中明里、拖动、检查器 X/Y 变化、撤销回到 69%；`05-sprite-selected-inspector.png` |
| 7 | 拖动选中框可见角的缩放手柄，缩放后撤销还原 | 选中框手柄 bounding box 可见、拖动后缩放变化、撤销回 86% |
| 8 | 时间轴拖动片段改起点、拖右缘改时长，撤销还原 | 对白片段从 1.2s 拖到 3.2s、时长从 1.9s 改到 2.9s、两次撤销恢复 |
| 9 | 时间轴插入 NVL 与 Delete | 工具按钮插入 NVL、选中、焦点在按钮上按 Delete 仍删除、事件数恢复 15 |
| 10 | 插入镜头特效并调整强度，代码预览同步，随后删除 | 震动强度 75% → 代码片段含 `camera at fx_shake(0.5, 24)`；删除后效果数 0 |
| 11 | 素材抽屉双击插入立绘，再从素材抽屉拖放到舞台 | 双击插入、拖到画布（HTML5 拖放）、新事件位置与数量正确 |
| 12 | 路线图 4 节点 5 边，端口拖拽、默认后继、撤销、自动布局 | 边数 5、从端口拖到目标节点 → 6、撤销回 5、改默认后继 → 撤销、自动布局后截图；`06-route-graph.png` |
| 13 | 素材库：选择素材、上传新 UI 图片并删除、插入当前舞台 | 20 个素材、选择背景详情、上传生成 `ui/chapter_card_2.png`、删除回 20；从素材详情插入当前舞台并删除；`07-asset-library.png` |
| 14 | 变量管理器：新建、重命名、删除变量并查看引用 | 6 个变量、新建、重命名、查看引用、删除回 6；`08-variable-manager.png` |
| 15 | 脚本页：访问原文件、接管编辑、恢复自动生成、注释开关、新建手写脚本、导入本地 `.rpy` | 自动生成 / 覆盖 / 恢复；注释开关；创建 `extras/e2e_note.rpy`；导入 `tests/fixtures/custom_import.rpy` 成为手写文件；`09-script-editor.png` |
| 16 | 导出 Ren'Py 工程 ZIP 并校验内容大小与成功提示 | 导出弹窗、`acceptDownloads`、ZIP ≥ 阈值、成功提示、下载到 `screenshots/e2e-export.zip`（含测试临时文件，不是清洁样本）；`10-export-modal.png` |
| 17 | 刷新页面后工程仍从 IndexedDB 恢复 | 刷新后仍存在 `extras/e2e_note.rpy`（手写文件保留） |
| 18 | 角色管理：添加 NVL 角色并删除 | 7 行 → 添加 8 行 → 删除回 7 行 |
| 19 | 帮助手册（Ren'Py 对照）与工程菜单可用 | 打开帮助、切换 Ren'Py 对照、关闭；工程菜单打开；新建 / 切换工程弹窗打开后用 `Esc` 关闭；`11-help-renpy-reference.png` |
| 20 | 白天 / 黑夜模式切换、全页面适配与刷新后保持 | 初始 dark → 点击主题开关 → light、localStorage 记录、舞台 / 素材 / 路线图 / 脚本页面亮色、CodeMirror 背景变化、刷新后仍为 light、切回 dark；`12-light-theme.png`、`13-light-assets.png`、`14-light-routes.png` |
| 21 | 日志与终端：捕获错误、执行内置与系统命令并导出日志；Esc 与 Ctrl+反引号 | 打开日志面板、等待「本地终端已连接」；`console.error('[e2e-log-test] 模拟错误', Error)` 被捕获为错误条目（堆栈可见、顶部角标出现）→ `15-log-output.png`；终端执行内置 `info`，再执行系统命令 `node -v`，等待版本输出与「退出码 0」→ `15-terminal-panel.png`；点击导出日志，保存 `screenshots/e2e-log-export.txt` 并断言包含诊断标题、哨兵错误与堆栈、Node 版本、工程名、「后端日志」与「终端命令结束」；按 `Esc` 关闭面板，按 `Control+Backquote` 重新打开，再按 `Esc` 关闭 |
| 22 | UI 编辑器：参考标准、拖动 / 缩放、功能库与任意舞台按钮 | 打开「界面」页；断言参考面板包含 1920×1080 / 16:9 / 4:1 / 按钮尺寸参考；选中示例「成就浏览」按钮（320×80）→ 拖动改变 X → 拖右下角手柄改变宽高 → 宽度输入 360 → 套用「标准功能按钮」预设并右 / 上安全边对齐（X=1664, Y=94）；新建「设置」功能改名「设置菜单」→ 切到天台舞台 → 点击功能行「＋ 按钮」导入 → 文案改「设置」、套用「紧凑按钮」、设置 X=1704 / Y=86 → `16-ui-editor.png`；功能库中「成就浏览库」成就 5 → 添加 6 → 删除回 5；切回序章 → 舞台页点击 `.stage-button` 打开功能预览，断言「成就浏览库」「初次见面」「已解锁 1 / 5」→ `17-stage-achievements.png`；脚本页滚动检查 `stage_ui.rpy` 含 `stagelab_ui_stage_rooftop_night`、`action ShowMenu("preferences")` 与成就 screen → `18-ui-generated-script.png` |
| 23 | 开场与菜单：工作室 Logo、四类菜单与多套 UI 套件 | 打开「开场菜单」页 → 断言默认 1 个演示 Logo、含「开场工作室 Logo」→ 添加第 2 个 Logo → 标题改 `STARLIGHT`、时长改 1.8s、关闭「允许点击跳过」→ 断言预览标题、提示不可跳过 / hard pause、底部为 `stagelab_splash_logo_2` → `25-frontend-logo.png`；切到开始菜单 → 断言默认 4 个按钮 → 标题改「雨停之后 · 序」→ 添加第 5 个按钮「制作人员」、动作 `custom_screen`、目标 `my_credits` → `26-frontend-main-menu.png`；检查暂停菜单标题「暂停」、设置菜单含「窗口模式」「更多设置（原生）」；新建 UI 套件 → 改名「夜篇 DLC」、条件 `route_akari` → 在其开始菜单把标题改为「夜篇 · 开始」并切回默认套件确认标题仍为「雨停之后 · 序」→ `27-frontend-ui-sets.png`；脚本页打开 `stage_frontend.rpy`，断言含 `label splashscreen:`、`screen stagelab_splash_logo_1():`、`screen stagelab_splash_logo_2():`、`hard=True`、`screen main_menu():`、`screen stagelab_menu_pause():`、`use stagelab_menu_main_set_2`、`if route_akari:`、`use stagelab_menu_pause_set_2` → `28-frontend-generated-script.png` |
| 24 | 成就编辑器：Steam App ID、稀有 / 图标 / 条件与 Steamworks 清单 | 打开「成就」页，断言 5 张卡片 / 5 行、初始 App ID 为空；填 App ID `480` → 已配置；选中「雨停之后」→ API 名称 `ACH_AFTER_RAIN` → 打开「稀有」→ 上传 `public/writer/icon-512.png`，图标预览出现、导出路径 `game/ui/icon-512.png`，512×512 显示推荐提示（不是错误）；新建成就 → 默认 `ACH_NEW_ACHIEVEMENT`、改名 / 描述 / 条件 `route_akari`、预览显示「尚未满足」；复制 → `ACH_NEW_ACHIEVEMENT_COPY`、删除副本与新建成就后回 5 个；回到「雨停之后」检查稀有徽标与图标 → `32-achievements-editor.png`；切到「Steamworks 清单」，断言含 `480` / `ACH_AFTER_RAIN` / `game/ui/icon-512.png` → `33-achievements-steamworks.png`；下载清单并保存为 `screenshots/e2e-steam-achievements.json`，断言 appId `480`、5 个成就、`ACH_AFTER_RAIN` rare=true、icon `ui/icon-512.png`、condition `route_akari or route_shizuku`；脚本页检查 `stage_ui.rpy` 含 `define config.steam_appid = 480`、`"rare": True, "icon": "ui/icon-512.png"`、`achievement.register(_ach["id"], steam=_ach["steam"])`、`achievement.grant(_ach["id"])`、`achievement.sync()`、`config.start_interact_callbacks.append(stagelab_achievements_check)` |
| 25 | 右键快捷菜单：舞台属性、对白快速编辑与预制特效 / 音效 | 右键舞台空白处 → 菜单含「打开舞台属性 / 删除舞台 / 字体与排版」→ `34-context-menu.png`；点击「打开舞台属性」→ 检查器显示「舞台设置」；右键第一条对白片段 → 菜单含快速编辑 / 镜头震动 / 快速添加音效 → 快速编辑正文为「右键改词：雨还在下。」并保存 → 片段标签更新；再次右键添加 `fx-shake` → 特效片段数 +1、含「镜头震动」、检查器显示演出特效；再次右键点击首个 SFX 预设 → 音效片段数 +1、检查器显示音效；跳到 3.2s 右键预览中的 `.adv-box` → 同一对白菜单，`Esc` 关闭；最后右键 NVL 片段 → 菜单含「快速编辑 NVL 页」→ 打开 NVL 快速编辑弹窗（「快速编辑 NVL 页面」）并取消 |
| 26 | 时间轴 UI 切换：默认 UI 持续生效，切换点之后持续使用目标套件 | 在已有两套 UI 的工程中（第 23 步新建「夜篇 DLC」后）选序章：2.0s 预览活动 UI 徽标为「默认 UI」、默认舞台按钮可见；3.2s 点「UI切换」插入切换点，断言时间轴出现 1 个 `.tl-clip.is-ui-switch`、检查器「切换为」目标为夜篇 DLC、徽标切换为夜篇 DLC、没有按钮的套件使 `.stage-button` 数量变为 0；4.0s 仍为夜篇 DLC → `36-ui-switch.png`；2.5s 回到默认 UI 且按钮恢复；7.5s 仍保持夜篇 DLC（没有后续切换点）；5.0s 插入第二个切换点并默认回到默认 UI，5.0s / 8.0s 徽标与按钮保持默认；脚本检查 `stage_ui.rpy`（`default stagelab_active_ui_set = ""` / `if stagelab_active_ui_set:` / `== "default"` / `use stagelab_ui_default_stage_classroom_dusk`）、`stage_frontend.rpy`（`== "set_2"` / `elif route_akari:` / `use stagelab_menu_main_set_2` / `use stagelab_menu_main_default`）与 `script.rpy`（`$ stagelab_active_ui_set = "default"` / `"set_2"` 与两条切换注释）；用剪贴板读取完整脚本，避免长文件滚动漏行 |
| 27 | 对话界面：按 UI 套件自定义对话框、名牌、NVL 与快捷按钮 | 打开「对话界面」页，断言 9 个顶层标签、默认 ADV 预览 6 个快捷按钮与 1 个名牌；在右栏把对话框基础宽度改 1280、缩放改 1.1、默认 X 改 46%，断言画布宽度 / transform / left 与实际尺寸 `1408 × 264 px`；选择名牌并把 Y 改 67%；添加按钮后改文案「快进」、动作 `quick_save`、位置 (42%, 60%)、宽高 112×48，断言新按钮渲染；复制后删除副本回 7 个，选中「快进」；切到 NVL 模式断言无名牌、6 个按钮、独立缩放 0.9，再切回 ADV；打开「启用自定义界面」，断言徽标 / 按钮状态并无 console error → `37-dialogue-ui.png`；脚本页读取 `stage_frontend.rpy`，断言 `screen say(who, what):`、`screen nvl(dialogue, items=None):`、`screen stagelab_say_default` / `set_2`、`screen stagelab_nvl_default` / `set_2`、活动 UI 分发 `use`、`transform stagelab_dialogue_adv_window_default:`、`xysize (1280, 240)`、`zoom 1.1` / `zoom 0.9`、`text "快进":`、`action QuickSave()`、`screen quick_menu():` |
| 28 | 字体与排版：上传字体、ADV / NVL 分设字体并覆盖角色颜色 | 点击顶部「字体与排版」→ 弹窗打开；通过 `.typography-file-input` 上传 `tests/fixtures/e2e-adv-sans.otf` 与 `e2e-nvl-serif.otf` → 两个字体出现在下拉；ADV / NVL 分别选择对应字体；用 computed font-family 与 `document.fonts.check` 断言两者不同且已加载；角色 `akari` 行选择 NVL 字体并用 `setNativeColor` 设置台词色 `#ffd166` → 角色预览字体等于 NVL 字体、颜色为 `rgb(255, 209, 102)`；关闭导入 Toast 后 `35-typography.png`；关闭弹窗 → 跳到 6.3s，`.adv-text` 使用 NVL 字体与 `rgb(255, 209, 102)`；脚本页打开 `stage_characters.rpy`，断言含 `style say_dialogue` / `style nvl_dialogue`、`font "fonts/e2e-adv-sans.otf"` / `font "fonts/e2e-nvl-serif.otf"`、`who_font="fonts/e2e-nvl-serif.otf"` 与 `what_color="#ffd166"` |
| 29 | 画面图层时间轴、素材默认位置与左 / 中 / 右引擎预设 | 选首舞台验证 `.tl-clip[data-track^="ui:"]` 在上、`[data-track^="sprite:"]` 居中、`[data-track="background"]` 的只读「背景 · 黄昏教室」在下；6.6s 选中明里，断言 X=69% / Y=72% → 点「设为该素材默认位置」→ 单独拖动事件后素材默认仍是 69% / 72% → 撤销；素材库选中「明里 · 微笑」确认自定义默认，插入后新事件 X/Y 为 69% / 72%，删除；把素材「默认摆放（新插入）」切到「左」，插入后检查器显示 `at left`，剪贴板读取 `script.rpy` 断言 `as sprite_akari_smile at left zorder 20`；截图 `38-sprite-layers-default-placement.png` |
| 30 | 墨稿写作 PWA：灵感与手稿 → 导出 → 导入 StageLab（新建工程） | 新标签打开 `/writer/`（430×900）→ 新建项目改名为「E2E 雨夜」→ 新建手稿「雨夜便利店」，填入 2 场 / 旁白 / 对白 / 选项（一项带 `-> 收银台前`）→ 等待自动保存「已保存」、统计 2 场 → `19-writer-editor.png`；打开格式帮助断言含「【场景】标题」并关闭；切到灵感页添加 1 条便签；导出并下载 `E2E_雨夜.stagewriter.json`，校验 format / 版本 / 项目名 / 1 篇手稿 / 1 条灵感 → `screenshots/e2e-writer-draft.stagewriter.json`；回到 StageLab 工程菜单，断言菜单含「导入写作 App 剧稿」，选择文件 → 弹窗含项目名 / 场景 / 灵感注释选项 → 切到追加模式断言按钮「追加到当前工程」与「将追加 2 个舞台」→ 切回新建 → `20-writer-import-modal.png`；点击「创建新工程并导入」→ 项目名「E2E 雨夜」、2 个舞台、首舞台 4 个事件 → `21-writer-imported-stage.png`；脚本页存在并打开 `writer_notes.rpy`，内容含便签 → `22-writer-notes-script.png`；写作页面的 `pageerror` / `console.error` 同样计入最终断言 |

> 说明：第 15 步的标题沿用旧名，实际已包含「导入本地 .rpy」断言。第 17 步刷新后测试会重新进入脚本页检查手写文件；第 20 步在末尾会再次刷新，验证主题持久化；第 21 步若访问的是静态托管（`preview:vite` / 普通静态服务器），会因「本地终端已连接」/ 系统命令不可用而失败——这是预期，E2E 必须用本地启动器。测试结束时会过滤第 21 步故意触发的 `[e2e-log-test]` console 错误。第 22 步在全新浏览器上下文中修改 / 新增的功能与按钮只存在该测试上下文；第 23 步新增的 Logo、菜单与 DLC UI 套件、第 24 步新增的 App ID / 稀有 / 图标 / 成就同样只存在于该测试上下文（第 24 步之后为 5 个成就、21 个素材、2 个稀有、App ID 480 的 E2E 状态）。第 25 步在此状态上修改首条对白、追加镜头震动与 SFX 事件；第 26 步在首舞台插入两个「UI切换」点并验证活动 UI / 舞台按钮切换与生成文本（不新增素材或事件类型以外的数据）；第 27 步编辑默认套件的对话 / NVL 几何、名牌与快捷按钮并启用自定义界面；第 28 步上传字体并设置 ADV / NVL / 角色字体与台词色（新增 2 个字体素材、1 个类型修改）；第 29 步设置「明里 · 微笑」的素材默认坐标 / `at left` 预设并在首舞台再插入一个预设立绘；这些状态都会被第 30 步新建工程覆盖。
>
> 第 30 步依赖 `/writer/` 页面与导入弹窗；使用本地启动器时 `/writer/` 由 `dist/writer/` 提供。该步骤新建工程会替换前面步骤（含第 23 / 24 步的成就状态、第 25 / 26 步的右键与 UI 切换、第 27 步的对话界面修改、第 28 步的字体修改、第 29 步的素材默认位置 / 预设与新增立绘）累积的 E2E 工程数据，因此它排在整个 E2E 最后；写作 App 使用独立标签页、独立 localStorage 数据。第 23 步的 `stage_frontend.rpy`、第 24 步的 `stage_ui.rpy`、第 26 步的 `stage_ui.rpy` / `stage_frontend.rpy` / `script.rpy`、第 27 步的 `stage_frontend.rpy` 与第 28 步的 `stage_characters.rpy` 断言都是文本层面的生成结果检查，**不是** Ren'Py 运行验证；第 24 步不连接真实 Steam，App ID `480` 仅作数值示例。

### 4.2 截图清单（`screenshots/`）

| 文件 | 内容 |
|---|---|
| `01-stage-editor.png` | 舞台页首屏（暗色） |
| `01b-tooltip.png` | 悬停「调试 HUD」的自定义 Tooltip |
| `02-nvl-mixed-preview.png` | 序章 15.5s 的复古 NVL 页 |
| `03-choice-branch-preview.png` | 分支选择面板 |
| `04-stage-after-choice-jump.png` | 点击选项后跳到天台舞台 |
| `05-sprite-selected-inspector.png` | 选中立绘 + 检查器 |
| `06-route-graph.png` | 路线图（4 节点 5 边） |
| `07-asset-library.png` | 素材库 |
| `08-variable-manager.png` | 变量管理器 |
| `09-script-editor.png` | 脚本编辑器（含注释） |
| `10-export-modal.png` | 导出弹窗 |
| `11-help-renpy-reference.png` | 帮助 · Ren'Py 对照 |
| `12-light-theme.png` | 白天模式 · 舞台页 |
| `13-light-assets.png` | 白天模式 · 素材库 |
| `14-light-routes.png` | 白天模式 · 路线图 |
| `e2e-export.zip` | E2E 下载的导出包（含测试临时文件，**不是**用于交付的干净样本） |
| `15-log-output.png` | 日志与终端面板 · 输出页：捕获到的错误、堆栈与筛选 |
| `15-terminal-panel.png` | 日志与终端面板 · 终端页：`info` 与 `node -v` 输出 |
| `e2e-log-export.txt` | E2E 导出的诊断日志样本（含测试哨兵错误与终端输出） |
| `16-ui-editor.png` | UI 编辑器：天台舞台的「设置」按钮选中、尺寸 / 位置 / 参考面板 |
| `17-stage-achievements.png` | 舞台预览中点击「成就浏览」打开的功能预览（1 / 5 已解锁） |
| `18-ui-generated-script.png` | 脚本页中的 `stage_ui.rpy`（按钮 screen 与 `ShowMenu("preferences")`） |
| `19-writer-editor.png` | 墨稿写作 PWA · 手稿编辑器（430×900 手机视口） |
| `20-writer-import-modal.png` | StageLab 的「导入写作 App 剧稿」预览弹窗 |
| `21-writer-imported-stage.png` | 导入后的新工程：2 个舞台、占位背景、对白与选择事件 |
| `22-writer-notes-script.png` | 脚本页中的 `writer_notes.rpy`（灵感便签注释文件） |
| `e2e-writer-draft.stagewriter.json` | E2E 第 30 步从写作 PWA 导出的剧稿（可直接在 StageLab 导入） |
| `25-frontend-logo.png` | 开场 Logo 编辑器：第 2 个 Logo（`STARLIGHT`、1.8s、关闭允许跳过）与 hard pause 提示 |
| `26-frontend-main-menu.png` | 开始菜单编辑器：标题「雨停之后 · 序」、新增「制作人员」自定义 screen 按钮 |
| `27-frontend-ui-sets.png` | 多套 UI 套件：「夜篇 DLC」、备用条件 `route_akari`、独立开始菜单标题「夜篇 · 开始」 |
| `28-frontend-generated-script.png` | 脚本页中的 `stage_frontend.rpy`（`label splashscreen`、`main_menu`、暂停入口按活动 UI / 备用条件分发） |
| `29-renpy-link-dialog.png` | Ren'Py 开发对接弹窗（fake SDK 演示环境）：配置检测、本次将发送与操作按钮 |
| `30-renpy-link-picker.png` | 嵌套文件夹选择器：SDK / 工程候选徽标与根目录快捷入口（fake 路径） |
| `31-renpy-link-sync-log.png` | 同步完成 + 启动 + Lint 的调试输出（fake SDK 的 Lint 文本） |
| `32-achievements-editor.png` | 成就编辑器（E2E 第 24 步状态）：App ID 480、2 个稀有（「雨停之后」+ 种子「没有忘记的雨」）、上传 512×512 图标为第 21 个素材并显示推荐提示 |
| `33-achievements-steamworks.png` | Steamworks 清单（同一 E2E 状态）：读数卡、后台核对清单与 5 个成就行（含图标 `ui/icon-512.png`） |
| `e2e-steam-achievements.json` | E2E 第 24 步下载的 Steamworks 清单（appId 480、5 个成就、`ACH_AFTER_RAIN` rare=true、icon `ui/icon-512.png`、condition `route_akari or route_shizuku`） |
| `34-context-menu.png` | 舞台页右键舞台画布打开的快捷菜单：打开舞台属性、字体与排版、角色字体与颜色、复制 / 设为起始 / 删除舞台 |
| `35-typography.png` | 字体与排版弹窗（E2E 第 28 步状态）：上传的 ADV / NVL 字体、两种模式预览、角色 `akari` 使用独立字体与台词色 `#ffd166` |
| `36-ui-switch.png` | 时间轴 UI 切换（E2E 第 26 步状态）：活动 UI 徽标为「夜篇 DLC」、Inspector 的 UI 切换目标、时间轴「UI切换」轨道上的坐标点与舞台按钮隐藏 |
| `37-dialogue-ui.png` | 对话 / NVL 界面编辑器（E2E 第 27 步状态）：默认 UI 的 ADV 预览、已启用徽标、修改为 1280×240 / 1.1 倍 / X=46% 的对话框、移动后的名牌、新增「快进」快捷按钮与快捷按钮检查器 |
| `38-sprite-layers-default-placement.png` | 画面图层时间轴与素材摆放（E2E 第 29 步状态）：UI 层 / 两条立绘 / 主背景分轨，检查器选中 `at left` 预设事件、「设为该素材默认位置」与素材默认说明 |

> `25`–`28` 由 E2E 第 23 步生成；`screenshots/` 目录中可能还保留少量历史 / 中间版本截图，它们不被当前 E2E 引用或重写，以本表列出的当前截图为准。
>
> `29`–`31` 由 `npm run check:renpy` 生成（`scripts/check-renpy-link.mjs`），使用隔离的 fake SDK / fake 工程，**不是真实 Ren'Py 安装或真实 Lint 结果**。
>
> `32`–`33` 由 E2E 第 24 步生成，是 **E2E 状态**（App ID 480、2 个稀有、21 个素材、512×512 推荐提示），**不是纯演示种子，也不是真实 Steamworks 后台 / Steam 界面**；App ID `480` 仅作数值示例。`34` 来自 E2E 第 25 步，`36` 来自 E2E 第 26 步，`37` 来自 E2E 第 27 步，`35` 来自 E2E 第 28 步（使用 `tests/fixtures/` 中的 Noto CJK 子集字体夹具，按 SIL OFL 1.1，见 `tests/fixtures/OFL-NotoCJK.txt`），`38` 来自 E2E 第 29 步。当前截图共 **38 张（01–22、25–38）**；原 APK 截图 `23-apk-embedded-home.png` / `24-apk-embedded-export.png` 已随 APK 移除，不再存在，也不由任何当前脚本生成。

清洁样本另存于 `samples/rain-letter-renpy.zip`（及解压目录 `samples/rain-letter-renpy/`），由 `npm run sample`（`scripts/export-sample.mjs`）生成；Steam 成就功能合入后样本已按演示工程重新生成：**2,723,268 字节（约 2.60 MB）**，包含 `stage_frontend.rpy`、开场 `label splashscreen`、四类菜单、`key "game_menu"` 关闭键、菜单按钮 SVG，以及 **`STEAM_ACHIEVEMENTS.json`**（appId 为空、5 个成就、`ACH_REMEMBERED_RAIN` 为 rare、无图标）与更新后的 `stage_ui.rpy`（5 个 API 名称、注册 / 自动解锁回调）和 `RENPY_EXPORT_README.md`（Steam 章节）；20 素材 / 50 生成 SVG 不变。历史 / 中间版本截图不会被自动更新；以后若生成器再调整，请重新运行 `npm run sample`。

### 4.3 Ren'Py 对接隔离自检（`npm run check:renpy`）

`scripts/check-renpy-link.mjs` 是独立于 30 步 E2E 的自包含脚本（需要先 `npm run build` 且本机有 Chrome）：

- 启动隔离的 `serve.mjs`（随机端口、`--no-open`、临时 `STAGELAB_CONFIG_DIR`、`STAGELAB_QUIET=1`）；临时配置目录与 fake SDK / fake 工程都在系统临时目录中创建，**不触碰 `~/.stagelab` 或任何真实 Ren'Py 安装**；fake 工程包含 sentinel `screens.rpy` / `options.rpy` / `gui.rpy` / `script.rpy`，fake SDK 的版本号是 `8.6.2.24010101`。
- fake SDK：Windows 把当前 Node 可执行文件复制为 `renpy.exe`，在 fake 工程里用 `package.json` 的 `main` 指向 `fake.js` 代理（记录参数、按 `lint-fail.txt` 返回 1 或 0、`run` 写 marker）；POSIX 写 fake `renpy.sh`（同样记录参数 / 返回码 / marker）。另写 `renpy/vc_version.py` 与 `renpy.py` 供检测。
- API 段：无令牌访问 `/api/renpy/status` 断言 401；保存带引号 SDK 路径与 `<工程>/game`（断言归一化为工程根目录、版本检测 8.6.2）；`/browse` 返回 SDK / 工程候选与 roots；`sync/begin` 返回 `backupDir` / `protectedCore`；`sync/file` 新文件写入、覆盖 `script.rpy` 并备份旧 sentinel、`screens.rpy` 返回 403 且内容不变、`game/../escape.rpy` 与 `game/evil.txt` 返回 400、base64 SVG 写入；`sync/finish` 更新 `lastSync`；`lint` 通过（`passed:true`）与 fake `lint-fail.txt` 下的失败（`passed:false, exitCode:1`）；`launch` 写出 marker。
- 浏览器 UI 段（1600×1000）：点击 `Ren'Py 对接` 打开弹窗，断言检测到 fake 8.6.2、工程含 `game/` 与「本次将发送」；点 SDK 的「浏览…」打开嵌套选择器，断言同时显示 SDK / 工程徽标，`Esc` 只关闭选择器而主弹窗保留；重新进入选择 fake `sdk` 文件夹并「选择此文件夹」，断言自动保存（输入框归一化为 SDK 路径）；点击 **同步并启动游戏** 后检查日志「同步完成」+「已启动 Ren'Py」、目标 `game/` 中有 `stage_frontend.rpy`、生成 SVG、`script.rpy` 被覆盖、`screens.rpy` / `options.rpy` 保持 sentinel、存在备份批次与 `script.rpy` 备份；点击 **运行 Lint** 检查日志含 fake Lint 文本且自动滚动到底部；断言无 pageerror / console error。截图 29–31 在此过程中写出。
- 本环境该检查已通过（Steam 成就加入后同步计划不变，仍为 78 个文件 / 不含 README 与 Steam 清单），脚本打印「API」与「UI」两段结果和 `Ren'Py link check passed.`。fake lint 只向 stdout 输出、不会写 `last-lint.txt`，所以「报告文件优先读取 / 回退 stdout」的逻辑未在该自检中实际触发；它验证的是协议、同步 / 备份 / 保护逻辑、fake 进程调用与浏览器 UI，**不能证明真实 Ren'Py CLI、退出码、报告文件或游戏启动**；真实 SDK 验收见第 6 节与 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md)。

### 4.4 Git 版本管理工具（本地开发流程）

这不是产品 UI 的 E2E；它们验证本轮新增的版本管理辅助工具，不属于 Vitest 计数：

- `npm run graph:versions`：在当前仓库生成 `docs/version-graphs/version-topology.svg` 与 `commit-topology.svg`，包含 `v1.0.1` 基线标签与 `main`。另用临时克隆构造 `fork/dlc`、`fork/dlc/v1.0.0`、`feature/merge-demo`、合并提交与 `v1.1.0` / `v1.2.0`，确认版本主图显示 fork 节点 / 合并祖先、完整图显示每个提交与分支；SVG 在 Chrome 中渲染正常。
- `npm run preview:version -- v1.0.1 --port 4174`：在 `.versions/v1.0.1` 创建 detached worktree、执行 `npm ci` + `npm run build` 并在 4174 启动旧版本；同时 4173 运行当前版本。用浏览器确认 4174 可加载旧版页面，且 4173 写入的 localStorage 在 4174 不可见（反之亦然）；验证后停止服务并清理 worktree。首次准备约 1 分钟，后续复用。
- 手动版本标签策略：本轮只创建 `v1.0.1` annotated tag；未引入自动发版 / 自动改版本号脚本。GitHub Fork 按钮、分支保护与 Required checks 属于 GitHub 网页设置，本地脚本没有代改；生产环境多版本部署也未配置。
- 工程数据备份 / 恢复流程见 [git-versioning-guide.md](git-versioning-guide.md) §9；它是浏览器导出 / 导入 JSON 的手动流程，Git 无法自动访问 IndexedDB。

## 5. 浏览器人工检查（未全部自动化）

以下项目由开发过程中的人工 / 临时脚本检查，未全部纳入 E2E 或单元测试：

- 1600×1000 与 1366×768 布局截图；1366 宽度下隐藏预览舞台 label、时间轴插入按钮仅显示图标；白天 / 黑夜两套。
- 空白工程：创建、插入对白、体检提示（缺背景、无变量等）。
- 工程 JSON 导出再导入。
- 素材真实文件上传（PNG）、音频试听、删除；素材详情「插入当前舞台」。
- 时间轴片段拖拽 / 裁剪、画布缩放圆点、特效强度修改（现已在 E2E 中覆盖）。
- 帮助弹窗、角色管理、导出弹窗、新建 / 切换工程、体检弹窗的视觉检查。
- 主题在舞台 / 素材 / 路线图 / 变量 / 脚本 / 导出 / 帮助等页面的视觉检查（E2E 只断言部分页面与部分计算样式 / 截图）。
- 预览 audio 的实际可听性依赖浏览器自动播放策略，自动化只验证 DOM / 状态，不验证声音输出。
- 一键启动器与页面内终端：通过命令行运行 `StageLab.bat --no-open --port 4181` 确认能自动找到 Node 并启动服务；`npm run check:server` 验证 session、无令牌 401、跨站 Origin 403、流式执行、并发 409、停止与后端日志；浏览器中人工检查了白天 / 黑夜日志面板与 1366px 顶部栏布局（E2E 第 21 步覆盖主要路径）。
- UI 编辑器：1600×1000 与 1366×768 下的布局截图、功能菜单展开与 Esc 关闭、白天模式按钮属性 / 参考面板；1366px 顶部导航不溢出（1440px 以下隐藏自动保存文字）；E2E 第 22 步覆盖主要交互。
- Steam 成就编辑器：E2E 第 24 步覆盖 App ID / 稀有 / 图标上传（512×512 推荐提示）/ 新建 / 复制 / 删除 / 初始变量预览 / 成就墙 / Steamworks 清单 / 清单下载 / 生成代码；截图 32–33 是 E2E 状态。未连接真实 Steam / Steamworks，未验证真实解锁、Steam 同步与 Steamworks 后台录入。
- 右键快捷菜单与字体排版：E2E 第 25 / 26 步覆盖舞台右键菜单、对白快速编辑、预制镜头震动 / 音效、预览对白右键、NVL 快速编辑弹窗打开 / 取消、字体上传与加载、ADV / NVL / 角色字体与台词色、生成文本与截图 34–35；真实 Ren'Py 字体渲染未验证。
- 墨稿写作 PWA：430×900 手机视口下的首页 / 手稿编辑器 / 格式帮助 / 灵感页 / 导出页截图；手动检查项目重命名、删除、便签转手稿、备份导出与恢复、`.stagewriter.json` 导回写作 PWA；service worker 在 localhost 安装后通过 `context.setOffline(true)` 验证离线刷新仍能打开首页；
- 局域网模式：`node scripts/serve.mjs --lan --port 4190 --no-open` 和 `Writer.bat --no-open --port 4191` 实测启动，输出局域网地址；`/writer/` 返回 HTML、`/writer/manifest.webmanifest` 返回 `application/manifest+json`、`/api/session` 与 `/api/terminal/exec` 返回 403；`Writer.bat` 调用的 `StageLab.bat` 正常构建检查。
- Android APK：已整体移除，不再构建、签名或分发；不再有 APK 截图 / 真机验收项（历史记录见 [CHANGELOG.md](../CHANGELOG.md) 顶部）。写作 PWA 在 Android 真机上的安装 / 离线安装 / 分享与文件选择器仍属未验证项。
- Ren'Py 开发对接：`npm run check:renpy` 在隔离服务器 + fake SDK / fake 工程上验证 API 与浏览器 UI（见 4.3）；未使用真实 Ren'Py SDK，未做真实 `lint --error-code` / `run` 与 Windows 控制台捕获验收。

**未做的检查**：Firefox / Safari；移动端 / 触控布局；系统辅助技术（屏幕阅读器）实测；自动化无障碍扫描（如 axe）；高对比度 / 减少动效偏好；超大工程与压力测试；长时间播放稳定性；真实用户手写 `.rpy` 的大样本；双平台（macOS / Linux）`.bat` 不适用（`serve.mjs` 在 POSIX 下通过 `--open` 打开浏览器，但未在此环境实测）；开场 / 菜单页在 1366×768 与白天模式下的独立视觉检查（E2E 第 23 步在 1600×1000 下覆盖主要交互）；Ren'Py 实机上的开场、菜单与多套 UI 验收；真实 Ren'Py SDK 的对接配置检测、同步、Lint 与启动验收；**真实 Ren'Py 8.x 中的字体加载、`Character(who_font=…)` / `style say_* / nvl_*` 优先级与 CJK 字形显示**；**真实 Steam / Steamworks 的成就注册、解锁、同步、图标显示与后台录入验收**；**Android 真机上的写作 PWA 安装、离线启动、分享与文件选择器验收**（独立 APK 已移除，不再属于支持面）。

<a id="renpy-验收清单"></a>

## 6. Ren'Py 验收清单

> 在安装 Ren'Py SDK 的机器上进行。详细导入与冲突处理见 [export-and-renpy-guide.md](export-and-renpy-guide.md#导入-renpy-8x-与验收)。

1. 使用 `samples/rain-letter-renpy.zip`（或从应用重新导出）解压，阅读 `RENPY_EXPORT_README.md`。
2. 在 Ren'Py 8.x Launcher 中新建 1920×1080 项目；把 ZIP 的 `game/` 下全部内容（含 `stage_frontend.rpy` 与 `ui/generated/` 菜单 / 对话 SVG、成就图标 `ui/`）复制到新项目 `game/`（保留项目自带的 `gui.rpy` / `options.rpy` / `screens.rpy`，覆盖默认 `script.rpy`）；根目录的 `STEAM_ACHIEVEMENTS.json` / README 不需要复制进 `game/`，按需对照。如果目标项目已有 `label splashscreen`、自定义 `screen main_menu`，或启用了对话界面而目标项目也有 `say` / `nvl` / `quick_menu`，先按导出指南处理冲突。
3. 运行「检查脚本（Lint）」，记录并修复所有错误 / 警告；特别留意：
   - 手写 `author_note.rpy` 中的 `define stage_slow_fade = Fade(0.8, 0.3, 0.8)` 是否能被目标 Ren'Py 版本接受；
   - `stage_effects.rpy` 的 `screen fx_flash` / `fx_letterbox` 的 `add Solid(...) ... xysize` 语法；
   - `define narrator_nvl = nvl_narrator` 在目标版本中是否存在内置 `nvl_narrator`；
   - `camera at fx_blur(...)` 的 `blur` 属性与 `camera at fx_*` 调用；
   - `stage_characters.rpy` 中的角色 / 变量是否与目标项目冲突。
   - `stage_characters.rpy` 的字体排版：`style say_dialogue / say_label`、`style nvl_dialogue / nvl_label / nvl_thought` 的 `font "fonts/…"` 路径存在（对应字体素材在 ZIP 的 `game/fonts/`）；角色 `who_font` / `what_font` / `what_color` 与旁白 `Character(None, …)` 语法被目标 Ren'Py 接受；若目标工程自定义了同名 `style`，确认初始化顺序与最终字体（预期后加载的 StageLab `stage_characters.rpy` 覆盖默认样式，但以实际 Lint / 运行为准）。
   - `stage_ui.rpy`：成就 `init python` / screen 语法、`Frame("ui/generated/*.svg", n, n)` 9-slice、舞台开头的 `hide screen` / `show screen`、按钮动作（`Show` / `ShowMenu` / `Jump`）与 `text ... bold True`。
   - `stage_ui.rpy`（Steam）：`define config.steam_appid` 与目标 `options.rpy` 是否重复定义（只保留一处）、`achievement.register / grant / has / sync`、`config.start_interact_callbacks.append(...)`、`eval` 条件与引用的变量、`achievement` 模块是否可用（Ren'Py 8.x）。
    - `stage_frontend.rpy`：`label splashscreen` 是否与目标项目重复、`screen main_menu()` 是否与目标项目已有定义冲突、`renpy.pause(..., hard=True)` 的 Python 语句、`Preference("display" / "skip" / "transitions", ...)` 参数、`Show` / `Hide` / `MainMenu(confirm=True)` / `Quit(confirm=True)`、`modal True` 与 `zorder`、`key "game_menu" action Hide("...")`、`use` / `if / elif / else` 缩进、从游戏进行中 / 暂停菜单打开设置时的 `[Hide("入口"), Show("stagelab_menu_settings")]` 组合、菜单按钮 `Frame("ui/generated/*.svg", n, n)`、多套 UI 备用条件中引用的变量是否已声明；
    - `stage_frontend.rpy`（对话 / NVL，启用时）：`screen say(who, what)` / `screen nvl(dialogue, items=None)` 是否与目标项目已有定义冲突、`screen stagelab_say_*` / `stagelab_nvl_*` 的 `use`、`style_prefix "say"` / `"nvl"`、`window id "window"` / `text what id "what"` / `namebox` / `text who id "who"`、可选 `SideImage()`、ATL `xpos` / `ypos` / `xanchor` / `yanchor` / `zoom`、`xysize` / `padding` / `Frame(..., n, n)`、`for d in dialogue` / `d.window_id` / `d.who_id` / `d.what_id` / `spacing` / `items`、快捷按钮 `button` + 动作 + `quick_menu(): pass`、目标工程 own `say` / `nvl` / `quick_menu` 的加载顺序与合并方式；
   - `stage_ui.rpy` / `script.rpy` 的 UI 切换：`default stagelab_active_ui_set = ""` 与 `label start` 的第一套初始化、每个 `ui_switch` 的 `$ stagelab_active_ui_set = "…"`、同一时刻切换点先于对白、screen 内 `if stagelab_active_ui_set:` 的活动分发 / `elif condition` 备用回退缩进；
   - 由写作 App 导入的工程：`writer_placeholder*.svg` 背景是否被 Ren'Py 正常加载、导入角色的 `define`、`writer_notes.rpy` 是否仅注释、`stage_writer*` 与选择 `jump` 是否合法。
4. 启动游戏并验收：
   - [ ] 起始舞台背景、转场、章节卡与地点标签；
   - [ ] 普通 ADV 对白逐句等待点击，角色名 / 颜色正确；
   - [ ] 字体与角色排版（如配置）：ADV 常规对白使用指定的 ADV 字体，NVL 全屏页使用指定的 NVL 字体；为角色单独设置的 `who_font / what_font / what_color` 覆盖全局字体 / 默认文字色；旁白自定义字体 / 颜色时 `Character(None, …)` 生效；中文字形不缺字、字号与行距在 `gui.rpy` 下仍可读；自定义字体文件能随工程加载（否则 Lint / 启动会报告字体路径错误）；目标工程已有自定义 `say_* / nvl_*` 样式时确认优先级是否符合预期；
   - [ ] 序章 15.5s 附近的 NVL 三行显示、切换回 ADV 后对话框正常；
   - [ ] 明里线选项 → 天台舞台 → 晨光尾声的默认后继；
   - [ ] 雫线选项 → 雨夜舞台 → 条件选项 → 晨光尾声；
   - [ ] UI 图层不跨舞台残留；`$ renpy.scene("ui")` 行为；
   - [ ] BGM 切换 / 停止 / 循环、SFX；镜头震动 / 推拉 / 模糊；闪白 / 黑边自动消失；
   - [ ] 存档 / 读档 / 回滚变量与剧情保持一致；
   - [ ] 按钮出现在所属舞台；切换舞台后上一舞台按钮消失；点击「成就浏览」打开成就页，按 `achievement.has` 显示已解锁 / 未解锁（解锁由 interaction 开始的回调触发）；存档 / 读档 / 设置按钮能打开原生界面；自定义功能目标存在且可返回；
   - [ ] Steam 成就（如配置了 App ID / 启用）：`stage_ui.rpy` 的 `config.steam_appid` 只定义一次；在已安装 Steam Support 且由 Steam 客户端启动的环境，interaction 开始触发解锁 / `achievement.sync()`；成就浏览显示 56×56 图标或 ★/☆、`· 稀有` 与正确解锁状态；条件空 / 满足 / 回落 / 重启后的持久化行为符合第 6.2 节（**本环境未验证**）；
   - [ ] 开场（如启用）：Logo 按列表顺序播放、时长与淡入淡出正确、允许跳过时可点击跳过并显示提示文字、关闭跳过后为 hard pause 且点击不跳过；没有开场时不会出现 `label splashscreen`，目标工程原有开场不受影响；
   - [ ] 开始菜单：自定义标题 / 副标题 / 背景 / 遮罩 / 按钮显示正确；`开始游戏` 进入起始舞台、`读取存档` 打开原生读档、`退出游戏` 弹出确认；按钮 hover 背景正常；
   - [ ] 设置菜单：6 个显示 / 跳过 / 转场 `Preference(...)` 按钮生效且设置浮层保持打开；「更多设置（原生）」先隐藏设置再打开 Ren'Py preferences；`返回` 关闭设置浮层；从开始菜单打开设置时叠在主菜单上、关闭后回到开始菜单；从游戏进行中 / 暂停菜单打开设置时先隐藏当前菜单、关闭设置后直接回到游戏；
   - [ ] 游戏进行中 / 暂停菜单：通过舞台按钮的「游戏内菜单入口 / 暂停菜单入口」打开；浮层 modal 阻挡下层点击；`继续游戏` 关闭浮层；保存 / 读取 / 返回开始菜单 / 退出等离开浮层的动作先隐藏当前浮层；浮层显示时 Esc / 鼠标右键关闭当前浮层而不打开原生游戏菜单；开始菜单不绑定该关闭键；
    - [ ] 多套 UI：新游戏持续使用第一套 UI；经过时间轴「UI切换」点后四类菜单与舞台按钮（`stagelab_ui_<set>_<stage>` + 舞台级分发 screen）切换为目标套件并持续到下一个切换点；没有后续切换点时保持当前套件；新游戏重置为第一套；跨舞台 / 存档 / 读档 / 回滚保持活动 UI；活动套件无按钮时该舞台不显示按钮；进入新游戏前（活动 UI 为空）备用条件按列表顺序生效、默认套件兜底、两个条件同时为真按列表顺序取第一个；
    - [ ] 对话 / NVL 界面（启用时）：对话框、名牌、NVL 窗口的背景 / 圆角 / 描边 / 内边距 / 位置 / 基础尺寸 / 缩放按编辑结果显示；名牌可关闭；`who` / `what` 与角色名 / 字体 / 颜色正确；NVL 行距与 `items` 菜单项可用；快捷按钮可点击并执行对应 Ren'Py 动作；目标工程默认 `quick_menu` 不重复显示；切换活动 UI 套件后对话 / NVL 界面随之变化；目标工程已有 `say` / `nvl` / `quick_menu` 扩展时按合并策略检查加载顺序；
   - [ ] 菜单按钮的 idle / hover SVG、中文字体与按钮位置 / 尺寸正常；
   - [ ] 写作 App 导入的舞台可运行；旁白 / 对白、选项与跳转目标正确；占位背景可替换；`writer_notes.rpy` 不影响 Lint。
   - [ ] 浏览器预览的观感与 Ren'Py 实机差异在可接受范围（GUI 皮肤由项目决定）。
5. 若需要发布为 Web / HTML5，再按 Ren'Py 官方 Web 文档构建并在目标浏览器验收（详见导出指南）。

### 6.1 本机 Ren'Py SDK 开发对接（真实 SDK）

> 本环境**没有安装真实 Ren'Py SDK**；以下验收未执行。`npm run check:renpy` 只使用 fake SDK / fake 工程，不能替代这里的项目。完整清单与排错见 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md) 第 6 节。

- [ ] 用 Ren'Py Launcher 创建 1920×1080 目标工程（含 `game/`、`screens.rpy`、`options.rpy`、`gui.rpy`）；通过 `StageLab.bat` / `npm run preview` 打开；
- [ ] 配置真实 SDK 根目录与目标工程（带引号路径、`~` 路径、`<工程>/game`、SDK 可执行文件路径均试一次），保存并检测通过；
- [ ] 同步前先关闭备份测试一次：确认 `script.rpy` 被覆盖、旧内容在 `.stagelab-backup/<批次>/game/`；再完整同步一次（开素材）：确认 7 个生成脚本 + `author_note.rpy` + 50 个生成 SVG + 20 个素材写入、`RENPY_EXPORT_README.md` 不出现、目标其它文件保留；
- [ ] 在 StageLab 临时加入手写 `screens.rpy` / `options.rpy` / `gui.rpy`：确认它们被列入跳过，目标工程对应文件内容不变；
- [ ] 点「运行 Lint」：确认真实退出码、stdout / stderr 与 `~/.stagelab/last-lint.txt` 报告显示；制造并修复一个真实 Lint 错误，验证通过 / 未通过状态；验证 `--error-code` 在目标 SDK 版本可用；验证 Windows 下报告文件回退与并发 409 / 超时；
- [ ] 点「启动游戏」/「同步并启动游戏」：确认真实 Ren'Py 游戏窗口打开、pid 记录、关闭窗口后可再次启动；确认服务端不跟踪 / 不终止已启动游戏；
- [ ] 验证备份恢复（从 `.stagelab-backup/` 复制回 `game/` 后启动），并确认 `.stagelab-backup/` 可安全删除；
- [ ] 验证不可写目录、缺失 `game/`、选择错误 SDK 目录、`renpy.sh` 无执行权限、`STAGELAB_DISABLE_RENPY=1` / `STAGELAB_DISABLE_TERMINAL=1` / LAN 模式下 `/api/renpy/*` 403 等错误路径；
- [ ] 同步后在真实 Ren'Py 中按第 6 节与 [menus-and-splash-guide.md](menus-and-splash-guide.md) 清单走查游戏内容（开场 / 菜单 / 多套 UI / 按钮 / 素材）。

### 6.2 Steam 成就（真实 Ren'Py / Steam / Steamworks）

> 本环境**没有安装真实 Ren'Py SDK、Steam 客户端与 Steamworks 权限**；以下验收未执行。E2E 第 24 步与单测只验证编辑、清单 JSON、生成文本与浏览器交互，`480` 仅作数值示例。完整说明见 [steam-achievements-guide.md](steam-achievements-guide.md) 第 10 节。

- [ ] 在 Ren'Py 8.x 目标项目中安装 **Steam Support**（Launcher → preferences → Install libraries）；填写真实 Steamworks App ID；确认 `stage_ui.rpy` 的 `config.steam_appid` 与 `options.rpy` 不重复；
- [ ] 在 Steamworks 后台按清单的 `apiName` 创建 5 个（或你的）成就：API 名称完全一致（区分大小写，发布后不可改）、名称 / 描述 / 图标 / 稀有标记（后台可用）与 StageLab / 清单一致；上传 256×256 方形 PNG/JPG 图标（最小 64×64；未达成灰度图可由 Steamworks 生成）；如后台更改需发布到对应分支；
- [ ] 导出 ZIP（或直接同步后单独下载清单）：确认 `STEAM_ACHIEVEMENTS.json` / README 的成就表与页面一致；直接同步不写清单；
- [ ] 用 Steam 客户端启动游戏并运行真实 Lint；在真实游戏中触发 `route_akari` / `route_akari or route_shizuku` / 空条件等，验证在 **interaction 开始** 时解锁、本地持久化、重启保持、Steam 端解锁与 `achievement.sync()`；
- [ ] 验证变量回落不撤销已解锁、一次 interaction 内的临时变量变化可能未被观察（回调时机）、未满足条件保持未解锁；
- [ ] 验证成就浏览 screen：56×56 图标或 ★/☆、`· 稀有` 标题后缀、进度函数与 `achievement.has` 一致；
- [ ] 验证 App ID 空（仅本地成就）、非法 App ID（体检 error、不生成 define）、目标 `options.rpy` 已有 define 的冲突处理；
- [ ] 验证 512×512 / 非正方形 / 过小 / 缺失图标提示与 Steamworks 后台上传要求的对应关系；验证 `rare` 不被当作 Steam API 字段（Steam 稀有展示按全球解锁率）；
- [ ] 验证 JSON 清单与 Steamworks 自己的 Bulk Import CSV 不同（按官方后台说明导入成就 / 图标）；更改 API 名称 / App ID 前确认 Steamworks 侧；
- [ ] 完成真实验收后再更新文档 / CHANGELOG 的「未验证」声明。

**验收记录模板**：

```text
Ren'Py 版本：
操作系统：
项目分辨率 / 基于模板：
Lint 结果：__ errors, __ warnings（附日志）
手工检查项：__ / __ 通过
问题与截图：
结论：通过 / 有条件通过 / 不通过
```

## 7. 已知验证缺口

- **没有 Ren'Py SDK**：上述 Lint 与实机清单尚未执行；导出脚本仅按 Ren'Py 8.6 文档语法编写，并通过生成器单元测试与 ZIP 结构检查。请把 Ren'Py 验收作为正式上线前的必要步骤。
- **没有真实 Ren'Py 运行时预览**：StageLab 预览是独立引擎，存在已知近似（见 [architecture.md](architecture.md#64-已知近似)）；预览通过不代表 Ren'Py 表现完全一致，尤其是 NVL 外观、转场、camera、音频淡入淡出与 `sound` 通道。
- **UI 按钮 / 生成的 SVG 未在 Ren'Py 实机验证**：`stage_ui.rpy` 的 `Frame("*.svg", ...)`、成就注册 / `grant` / `sync` / interaction 回调、`ShowMenu` / 自定义 `Jump` 与按钮字体渲染仅经过生成器测试；必须用 Ren'Py Lint 与实际点击验收。
- **时间轴 UI 切换未在 Ren'Py 实机验证**：`default stagelab_active_ui_set`、`label start` 初始化、`ui_switch` 的 `$` 赋值、同一时刻先于对白执行、screen 内 `if stagelab_active_ui_set:` 的活动分发与备用条件回退、跨舞台保持、存档 / 回滚与 `main_menu` 场景仅经过单测（`tests/compiler.test.ts`、`frontend.test.ts`、`preview.test.ts`、`lanes.test.ts`、`validator.test.ts`）、E2E 第 26 步的预览 / Inspector 与生成文本断言；真实 Ren'Py 的 screen 重绘时机与读档行为未验证。
- **开场、菜单与多套 UI 未在 Ren'Py 实机验证**：`stage_frontend.rpy` 的 `label splashscreen` / `renpy.pause(..., hard=True)` / `Preference(...)` / `screen main_menu()` 覆盖 / modal 叠层与 zorder / `key "game_menu" action Hide("...")` 的 Esc / 右键行为 / 从游戏进行中 / 暂停菜单打开设置时的 Hide/Show 顺序 / 多套 UI 备用条件分发与活动 UI 分发 / 菜单按钮 SVG 9-slice 仅经过生成器单元测试与浏览器文本断言（`tests/frontend.test.ts`、E2E 第 23 / 26 步）；本环境没有 Ren'Py SDK，必须按 [menus-and-splash-guide.md](menus-and-splash-guide.md) 的验收清单在 Ren'Py 中运行 Lint 与实机验收。E2E 第 23 / 26 步覆盖编辑器交互与生成文本，不代表 Ren'Py 运行结果。
- **对话 / NVL 界面未在 Ren'Py 实机验证**：启用后的 `screen say` / `screen nvl` 覆盖、`use` 与 `window` / `what` / `who` / `namebox` id 查找、`style_prefix` / 目标 `gui.rpy` 加载顺序、9-slice 面板与快捷按钮 SVG、空 `quick_menu` 覆盖、`SideImage()` / `renpy.variant("small")` 与 NVL `items` 仅经过单测（`compiler.test.ts`、`frontend.test.ts`、`validator.test.ts`）、生成文本断言与 E2E 第 27 步的编辑器/文本检查；必须在真实 Ren'Py 中运行 Lint 与实机点击验收。`history` / `save` / `load` / `preferences` 仍依赖目标工程 screen；详见 [ui-editor-guide.md](ui-editor-guide.md#10-对话与-nvl-界面页)。
- **Steam 成就只经过单元测试 / E2E / 生成文本与 JSON 断言**：`achievement.register / grant / has / sync`、`config.steam_appid`、`config.start_interact_callbacks`、Steam Support 自动同步、真实 Steam 解锁与成就浏览 56×56 图标 / `· 稀有` 显示均未在真实 Ren'Py / Steam 验证；StageLab 不调用 Steamworks Web / Admin API、不保存凭据、不创建成就或上传图标；清单不是 Steamworks 官方导入格式；`rare` 不是 Steam API 字段，Steam 稀有展示由 Valve 按全球解锁率决定；E2E 的 App ID `480` 仅作数值示例，不能证明 Steam 对接；详见 [steam-achievements-guide.md](steam-achievements-guide.md) 第 10 节。E2E 第 24 步只验证编辑、清单与生成文本。
- **Ren'Py 开发对接只经过 fake SDK 验证**：`scripts/check-renpy-link.mjs`（`npm run check:renpy`）验证了 API、同步 / 备份 / 核心文件保护、fake 进程调用与浏览器弹窗 UI，但 fake `renpy.exe` / `renpy.sh` 不会模拟 Ren'Py 的 `lint --error-code` 退出码、报告文件格式、stdout 捕获差异、`--version` 输出或真实 `run` 启动窗口。真实 Ren'Py SDK 的 CLI 行为、Windows 控制台 / 报告回退、Lint 超时 / 报告文本和启动游戏必须按 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md) 第 6.2 节验收；当前环境没有真实 SDK，因此均未验证。`npm run e2e` 的 30 步也不包含该弹窗；直接同步不写 Steam 清单 / README。
- **墨稿写作 PWA 未在 Android 真机验证**：当前环境无 Android 设备 / 模拟器加速，PWA 在 Android Chrome 的安装提示、HTTP 局域网不可离线安装、HTTPS 离线启动、分享 / 文件选择器 / 下载行为尚未实机确认；PWA 的离线缓存不包含用户数据，数据仍在 `localStorage`，清理站点数据或换设备会丢失，需先导出备份。写作导入只在 StageLab 侧校验，未在 Ren'Py 实机执行。**独立 Android APK 已移除**：不再构建、签名、验证或分发，旧 APK 的 1.0.0 / 1.0.1 真机记录仅作为历史保存在 [CHANGELOG.md](../CHANGELOG.md)。
- **E2E 仅 Chrome**：Firefox / Safari / Edge（虽可探测）未作为独立浏览器版本跑完整套件。
- **截图不是视觉回归断言**：E2E 保存截图供人工检查，但不会将截图与基线像素比较；CSS 回归可能不被自动化捕获。
- **上传 / 导出大文件未做压力测试**：25MB / 30MB 上限内的极端组合、IndexedDB 配额与浏览器内存未系统测试。
- **手写 `.rpy` 语法不检查**：StageLab 只把它当文本保存与导出；任何语法问题由 Ren'Py Lint 发现。
- **`doc.renpy.cn` 不可自动访问**：语法依据为官方 8.6.3 英文文档 + 中文检索术语，未能逐页对照中文站；详见 [renpy-doc-notes.md](renpy-doc-notes.md)。

## 8. 如何补测试

### 8.1 单元测试

- 新建或编辑 `tests/*.test.ts`，直接导入 `../src/lib/xxx`。
- 优先测试纯函数：编译器输出片段、体检 code、预览状态、表达式结果、轨道跨度与导出文件列表。
- 导出测试可用自定义 `loader` 避免访问网络 / 文件系统。
- 断言生成脚本时，匹配稳定的关键片段而不是整文件全等，便于演进注释文案。

### 8.2 E2E

- 在 `tests/e2e.mjs` 中按 `await step('步骤名', async () => { ... });` 追加；文件顶部已启动浏览器与页面。
- 选择器优先使用稳定的类、`aria-label` 或可见文本；**不要依赖悬停后的 `title` 属性**（自定义 Tooltip 会把 title 临时转存为 `data-tooltip`）——使用 `aria-label`，例如 `.topbar .icon-btn[aria-label^="撤销"]`。
- 拖拽用 `page.mouse.move / down / move / up`；需要等动画 / 自动保存时使用明确的 `waitForTimeout` 或 `waitForFunction`（现有测试用 `waitForFunction` 等待状态）。
- 需要新页面状态时，可考虑在测试末尾重新 `newContext`；当前测试使用单个 context，最后刷新验证 IndexedDB 持久化。
- 截图命名按 `NN-name.png`，与 README / 文档引用同步更新（E2E 当前到 `36-ui-switch.png`；`29-renpy-link-*.png`–`31-renpy-link-sync-log.png` 由 `npm run check:renpy` 生成；E2E 下载清单保存为 `screenshots/e2e-steam-achievements.json`；23/24 原 APK 截图已移除，不再复用这些编号）。
- 测试结束会断言 `pageErrors` 与 `consoleErrors` 为空；不要忽略真实页面错误。

### 8.3 提交前建议

```bash
npm run typecheck
npm run build
npm test
# 在另一个终端：npm run preview
npm run e2e
npm run check:renpy   # 需先 build + Chrome；fake SDK，不依赖真实 Ren'Py
```

如修改了演示数据、生成器或导出逻辑，再运行 `npm run sample` 刷新 `samples/rain-letter-renpy.zip` 与解压目录，并人工查看生成脚本。

### 8.4 Ren'Py 对接自检（`check:renpy`）

- 新功能 / 接口变更时，先在 `tests/renpyLink.test.ts` 加纯函数断言（同步计划、路径 / 保护 / 开关），再考虑扩展 `scripts/check-renpy-link.mjs` 的 API 与 UI 断言。
- 脚本是自包含的：自行创建 fake SDK / fake 工程 / 临时配置目录、启动隔离启动器并调用 Playwright；不要在其中读写真实 `~/.stagelab` 或真实 Ren'Py 安装（临时配置目录通过 `STAGELAB_CONFIG_DIR` 注入，服务以 `--no-open` 随机端口启动）。
- 修改 fake SDK 行为或测试断言时，保持 fake `renpy` 的调用约定与 `serve.mjs` 的实现一致；截图 29–31 会被覆盖，更新时要同步文档截图说明（注明 fake SDK）。
- 涉及真实 Ren'Py CLI 参数、退出码或启动行为的修改，不能仅凭 `check:renpy` 判定通过，必须在真实 SDK 上按第 6.1 节与指南验收。

### 8.5 Steam 成就测试

- 纯函数 / 生成代码 / 校验 / 导出测试放在 `tests/steamAchievements.test.ts`：API 名称推导 / 校验 / 唯一命名、App ID、图标规格、就绪度、清单、`stage_ui.rpy` 生成与 ZIP / README；新增规则时同步更新 `data-and-script-reference.md` 的校验表。
- 页面交互与清单下载加入 `tests/e2e.mjs`（当前第 24 步）；E2E 不连接真实 Steam，使用固定 App ID `480` 仅作数值示例；不要加入依赖真实登录 / Steamworks 权限的断言。
- 图标测试可用小尺寸 / 非图片素材断言 warning / info（如现有 80×40 用例）；真实 Steamworks 图标 / API 名称 / 解锁 / 同步必须按第 6.2 节在真实环境验收，不能由自动化代替。
