# Ren'Py StageLab 文档中心

> 面向 **Ren'Py 8.x** 的 Web 可视化舞台编辑器 / 导演台。  
> 本文档集（共 18 个 Markdown 文件）对应代码状态：2027-01-02（含 **画面图层时间轴 / 素材默认位置 / Ren'Py left-center-right 预设**、**Git 版本管理 / fork 分支 / SVG 版本拓扑 / 新旧版本同机并行**、**对话界面页（按 UI 套件自定义对话框、名牌、NVL 文字页与快捷按钮）**、**时间轴 UI 切换（默认 UI 持续生效 → 「UI切换」坐标点切换并持续到下一个点）**、**右键快捷菜单 / 快速编辑 / 预制演出与音效**、**字体与角色排版（ADV / NVL 独立字体、角色字体与台词颜色）**、一键启动、日志 / 终端、UI 自定义编辑器与功能按钮、开场 Logo / 四类菜单 / 多套 UI 套件、**Steam 成就编辑器与 Steamworks 清单**、**本机 Ren'Py SDK 开发对接**、墨稿写作 PWA 与导入、30 步 E2E；Android 独立 APK 已移除）。

> **AI 协作者**：请先读仓库根目录 [AGENTS.md](../AGENTS.md)（硬约束 / 架构 / 验证命令 / 截图规范）与 [HANDOFF.md](../HANDOFF.md)（当前状态与待办）。本文档集是产品与技术说明；[README.md](../README.md) 是项目入口。

Ren'Py StageLab 把每一个舞台当作一条多轨演出：背景、立绘、UI 叠加、ADV 对白、插入式 NVL 全文页、BGM、音效、镜头特效与路线选择共享同一条时间轴；在浏览器里实时预览，并导出带中文原生类型注释的 Ren'Py 脚本、Steam 成就对接与完整素材工程。

**想配置 Steam 成就**：顶部第 6 个 **「成就」** 页面统一编辑 Steam API 名称、名称 / 描述、稀有标记、小图标、解锁条件与 App ID，在「Steamworks 清单」核对并下载对照 JSON；生成代码写入 `stage_ui.rpy`。真实 Ren'Py / Steam 同步未在交付环境验证，见 [steam-achievements-guide.md](steam-achievements-guide.md)。

## 一分钟快速开始

**Windows 一键启动**：直接双击项目根目录的 [StageLab.bat](../StageLab.bat)，无需输入命令；它会启动本地服务并自动打开浏览器（http://127.0.0.1:4173/）。

**想在手机上写手稿**：双击 [Writer.bat](../Writer.bat)（或 `npm run writer`），按控制台打印的 `http://<电脑IP>:4173/writer/` 在同一 Wi-Fi 的 Android 手机打开；局域网模式会禁用终端与 Ren'Py 对接 API。离线安装与 HTTPS 托管见 [writer-app-guide.md](writer-app-guide.md)。**独立 Android APK 已停止构建 / 分发**，手机端只支持 PWA / 局域网网页方式；把 `dist/` 部署到 HTTPS 后可在手机 Chrome 安装为离线 PWA（局域网 HTTP 地址不能安装离线 PWA）。

```bash
cd renpy-stagelab
npm install
npm run dev          # 开发服务器 http://127.0.0.1:5173（仅静态，无终端 / Ren'Py 对接后端）
npm run launch       # 本地启动器 + 自动开浏览器（等同 StageLab.bat）
npm run preview      # 本地启动器 http://127.0.0.1:4173（含日志 / 终端 / Ren'Py 对接 API，不开浏览器）

# 生产构建与验证
npm run build        # 输出 dist/
npm run typecheck
npm test             # Vitest：14 个文件 / 119 项
npm run e2e          # Playwright + 本机 Chrome：30 步（需先运行 npm run preview）
npm run check:renpy  # Ren'Py 对接隔离自检（fake SDK；需先 build + Chrome）
npm run docs:check   # 检查本地文档链接与锚点
npm run graph:versions  # 手动生成 docs/version-graphs/ 下的 SVG 版本拓扑
npm run preview:version -- v1.0.1 --port 4174  # 独立 worktree 中运行旧版本
```

要求 Node.js ≥ 20、npm；E2E 另需已安装 Chrome / Chromium（或用 `CHROME_PATH` 指定路径）。应用完全在浏览器本地运行，不上传服务器；工程保存在当前浏览器的 IndexedDB。

## 文档地图

| 文档 | 面向读者 | 你会在这里找到 |
|---|---|---|
| [user-guide.md](user-guide.md) | 策划、编剧、美术、制作人、第一次使用的人 | 安装、界面导览（9 个页面）、核心功能完整操作步骤、对话 / NVL 界面套件、Steam 成就配置、从零做一个舞台、NVL / 分支 / 变量 / 素材 / 脚本 / 角色 / 时间轴 / 预览的全部用法、快捷键、数据保存与迁移 |
| [ui-editor-guide.md](ui-editor-guide.md) | 想自定义按钮 / 对话与 NVL 界面 / 导入成就浏览库等游戏功能的人 | 对话 / NVL 界面页（对话框、名牌、NVL 窗口、快捷按钮、默认位置与缩放、`say` / `nvl` 生成）、分辨率 / 比例 / 按钮尺寸参考、拖拽缩放预览、功能库（含三种菜单入口）、按钮按舞台与 UI 套件导入、生成 screen 与 SVG 背景、体检与边界 |
| [menus-and-splash-guide.md](menus-and-splash-guide.md) | 想自定义开场 Logo、开始 / 设置 / 游戏进行中 / 暂停菜单，或用时间轴切换多套 UI 的人 | 开场 Logo 字段与 `label splashscreen`、四类菜单画面与按钮动作、浮层入口与开关顺序（含 Esc / 右键关闭）、多套 UI 的默认 / 时间轴坐标点切换与备用条件、导入 Ren'Py 的冲突与验收清单 |
| [steam-achievements-guide.md](steam-achievements-guide.md) | 想配置 Steam 成就、解锁条件、图标 / 稀有标记与 Steamworks 清单的人 | 「成就」页三栏导览、API 名称 / App ID / 图标 / 稀有 / 条件语义、`achievement.register / grant / sync` 生成代码、Steamworks 清单与 ZIP / 页面下载 / 直接同步差异、校验器与就绪度、真实 Steam 验收清单 |
| [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md) | 想在本机把 StageLab 工程直接同步到 Ren'Py 工程、运行 Lint / 启动游戏的人 | 本机 Ren'Py SDK 对接弹窗与配置、SDK / 工程检测、文件夹选择、同步范围与核心文件保护、备份与恢复、Lint / 启动与日志、本机安全边界、排错与真实 SDK 验收清单 |
| [writer-app-guide.md](writer-app-guide.md) | 在 Android / 手机上积累灵感、写简易剧本并导入 StageLab 的人 | 墨稿写作 PWA 的手机使用与 PWA 安装、灵感箱、简写剧本格式、`.stagewriter.json`、导入 StageLab（新建 / 追加）、角色 / 选项 / 占位背景 / 灵感注释映射、备份与边界 |
| [export-and-renpy-guide.md](export-and-renpy-guide.md) | 需要把工程交付给 Ren'Py 的人 | 导出弹窗选项、ZIP 结构、导入 Ren'Py 8.x 的逐步操作、生成语法逐项对照、冲突处理、Lint 验收清单、Steam 成就清单与 README、与直接同步开发对接的对比、Web / HTML5 说明、已知边界 |
| [data-and-script-reference.md](data-and-script-reference.md) | 高级用户、需要手改工程 JSON 的人 | Project / Stage / Event / Asset / Character / Variable 全字段参考，`opening` / `uiSets` / `dialogue` / `nvl` / `dialogueUi` / 菜单按钮 / `uiSetId`、`steamApiName` / `rare` / `iconAssetId` / `Project.steam`，事件默认值、时间语义、生成脚本动作与命名、Steam 成就生成与清单、预览与编译规则、表达式语法、工程 JSON 校验、全部体检规则 |
| [architecture.md](architecture.md) | 开发者、二次开发者 | 技术栈、目录结构、数据流、状态与撤销栈、编译器 / 预览引擎 / 时间轴 / 路线图 / 主题与 Tooltip 实现、扩展新事件或新特效的步骤、性能与安全边界 |
| [api-reference.md](api-reference.md) | 开发者、写脚本或测试的人 | `src/lib/*` 导出函数、Store 状态与 Action、组件用途、主题 / Tooltip 数据属性、测试工具函数 |
| [testing-and-acceptance.md](testing-and-acceptance.md) | 测试、验收、维护者 | 测试策略、119 项单元测试与 30 步 E2E 明细、`check:renpy` 隔离自检、38 张截图（01–22、25–38）清单、手工浏览器检查、Ren'Py / Steam 验收的步骤与局限、如何补测试 |
| [faq-troubleshooting.md](faq-troubleshooting.md) | 所有人 | 安装与运行、浏览器存储、NVL、开场 / 菜单 / 多套 UI、Steam 成就、导出、脚本覆盖、快捷键 / Tooltip、主题、E2E、性能、浏览器的常见问题与处理方法 |
| [launcher-and-terminal.md](launcher-and-terminal.md) | Windows 用户、想观察报错 / 运行命令的人 | `StageLab.bat` 一键启动、端口与环境变量、日志捕获范围、终端内置 / 系统命令、Ren'Py 对接本地 API、导出日志格式、本地 API 与安全模型 |
| [git-versioning-guide.md](git-versioning-guide.md) | 想回退版本、管理 fork / 多分支、生成版本拓扑图、或同时运行新旧版本的人 | Git 新手流程、`feature/*` / `fork/<场景>` 分支、手动语义化标签、SVG 版本 / 提交拓扑、本机不同端口隔离新旧版本、工程 JSON 备份与恢复 |
| [renpy-doc-notes.md](renpy-doc-notes.md) | 想追溯「为什么这样生成」的人 | Ren'Py 官方文档阅读笔记、achievement 模块 / Steamworks 事实、每个功能对应的官方章节链接、设计推导与取舍 |
| [../README.md](../README.md) | 新访客 | 项目首页：亮点、截图、核心映射、五分钟上手、快速命令 |
| [../CHANGELOG.md](../CHANGELOG.md) | 维护者 | 版本记录与本次 UI 升级内容 |
| [../samples/rain-letter-renpy.zip](../samples/rain-letter-renpy.zip) | 想直接看产物的人 | 演示工程《雨停之后》直接导出的干净 Ren'Py 工程 ZIP（约 2.60 MB / 2,723,268 字节；含 `stage_frontend.rpy`、`stage_ui.rpy`、`STEAM_ACHIEVEMENTS.json`、开场 / 菜单、成就与 50 个生成的按钮 SVG） |

## 推荐阅读路径

### 第一次使用：只想尽快做出一段能跑的剧情

1. [user-guide.md · 安装与启动](user-guide.md#安装与启动)
2. [user-guide.md · 五分钟走查演示工程](user-guide.md#五分钟走查演示工程雨停之后)
3. [user-guide.md · 从零做一个舞台](user-guide.md#从零做一个舞台完整流程)
4. [ui-editor-guide.md](ui-editor-guide.md)（想做界面按钮、成就浏览库与对话 / NVL 界面时）
5. [menus-and-splash-guide.md](menus-and-splash-guide.md)（想自定义开场 Logo、菜单与时间轴多套 UI 切换时）
6. [steam-achievements-guide.md](steam-achievements-guide.md)（想配置 Steam 成就与 Steamworks 清单时）
7. [writer-app-guide.md](writer-app-guide.md)（想在手机上积累灵感 / 写手稿时）
8. [export-and-renpy-guide.md](export-and-renpy-guide.md)
9. [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md)（想在本机直接同步到 Ren'Py SDK 并运行 Lint / 启动游戏时）

### 已经会用：想查某个功能的确切规则

- 所有字段、默认值与编译结果：见 [data-and-script-reference.md](data-and-script-reference.md)
- 某条按钮 / 快捷键 / 页面操作：见 [user-guide.md](user-guide.md) 的快捷键与各页面说明
- 遇到报错或效果与预期不符：见 [faq-troubleshooting.md](faq-troubleshooting.md)

### 开发者：想修改或扩展 StageLab

1. [architecture.md](architecture.md)（先看数据流与模块图）
2. [api-reference.md](api-reference.md)（函数与 Store 接口）
3. [data-and-script-reference.md](data-and-script-reference.md)（改事件类型时必须同步的字段与规则）
4. [testing-and-acceptance.md](testing-and-acceptance.md)（提交前的验证门槛）

## 文档约定

- **舞台 / Stage**：一张主背景加一条多轨时间轴，对应导出脚本里的一个 `label stage_*`。
- **UI 套件 / UI set**：一套四类菜单（开始 / 设置 / 游戏进行中 / 暂停）、按模式分开的对话 / NVL 界面（对话框、名牌、NVL 窗口与快捷按钮）以及若干舞台按钮；第一套为新游戏默认 UI，时间轴「UI切换」坐标点改变活动套件并持续到下一个点；旧 `condition` 保留为活动 UI 未设置时的备用（详见 [menus-and-splash-guide.md](menus-and-splash-guide.md) 与 [ui-editor-guide.md](ui-editor-guide.md)）。
- **导演时间**：时间轴上的 `start` / `duration` 以秒为单位。对白时长用于排布、预览与 NVL 节奏；在真实 Ren'Py 中 `say` 始终等待玩家点击。
- **自动生成文件**：7 个由数据生成、默认跟随工程变化的 `.rpy` 文件（`script.rpy`、`stage_characters.rpy`、`stage_variables.rpy`、`stage_transforms.rpy`、`stage_effects.rpy`、`stage_ui.rpy`、`stage_frontend.rpy`，其中启用对话界面时 `stage_frontend.rpy` 追加 `say` / `nvl` 覆盖），另有舞台按钮、菜单按钮与可选对话窗口 / 快捷按钮自动生成的 `ui/generated/*.svg` 背景。
- **手动覆盖**：直接编辑自动生成文件后，该文件改为使用你输入的内容，直到点击「恢复自动生成」。
- **手写文件**：用户新建或导入的 `.rpy` 文件，不会被自动覆盖。
- **`game/`**：导出目录中相对于 Ren'Py 项目的脚本与素材根目录；素材导出路径与脚本中的字符串一一对应。
- 文档中的路径如无特别说明，均相对于仓库根目录 `renpy-stagelab/`。
- 标注 ⚠️ 的内容是已知边界或需要额外确认的事项；标注 ℹ️ 的内容是提示。

## 当前验证状态速览

| 项目 | 结果 |
|---|---|
| TypeScript 类型检查（`npm run typecheck`） | 通过 |
| 生产构建（`npm run build`） | 通过（`dist/`，Vite 6） |
| Vitest 单元测试 | **14 个文件 / 119 项全部通过**（新增画面图层 / 素材摆放 8 项；`tests/fonts.test.ts` 8 项；`tests/steamAchievements.test.ts` 14 项） |
| Playwright E2E（真实 Chrome headless，1600×1000；写作 PWA 步骤为 430×900 手机视口） | **30 步全部通过**（第 25 步右键快捷菜单、第 26 步时间轴 UI 切换、第 27 步对话界面、第 28 步字体与排版、第 29 步画面图层与素材摆放；墨稿写作 PWA 为第 30 步） |
| Steam 成就自动化 | 单测 + E2E 第 24 步 + 生成文本 / JSON 断言通过；**真实 Ren'Py / Steam / Steamworks 未验证**（本环境未安装） |
| Ren'Py 对接隔离自检（`npm run check:renpy`） | **通过**（fake SDK + fake 工程；API 与浏览器 UI 两段；生成截图 29–31）；本功能未改其同步计划（仍 78 文件）；**真实 Ren'Py SDK 未验证**（本环境未安装） |
| 演示工程体检 | 0 错误 / 0 警告 |
| 演示工程统计 | 4 个舞台、2 条分支路线（5 条连线：1 条默认后继 + 4 条选项跳转）、3 段插入式 NVL、7 个角色版本、6 个变量、20 个素材、1 个成就功能（5 个成就，全部带 API 名称，1 个稀有，无图标，App ID 为空）、1 个舞台按钮、1 套默认 UI（四类菜单共 4 / 8 / 6 / 6 个按钮；默认对话 / NVL 界面与各 6 个快捷按钮，自定义对话界面默认关闭）与 1 个演示开场 Logo |
| 时间轴 UI 切换自动化 | 单测 + E2E 第 26 步通过：默认 UI 持续、切换点改变并保持、舞台按钮切换、活动 UI 徽标、`stage_ui.rpy` / `stage_frontend.rpy` / `script.rpy` 生成文本；**真实 Ren'Py 的 screen 重绘 / 读档保持未验证** |
| 对话界面自动化 | 单测 + E2E 第 27 步通过：按套件 `say` / `nvl` 生成、快捷按钮、缩放 / 位置、`quick_menu` 覆盖、资源与体检；**真实 Ren'Py screen 覆盖 / id 查找 / 样式继承 / NVL items 未验证** |
| 字体与排版自动化 | 单测 + E2E 第 28 步通过：TTF / OTF 上传与 FontFace、ADV / NVL / 角色字体与颜色、`stage_characters.rpy` 生成文本；**真实 Ren'Py 字体加载 / CJK 渲染未验证** |
| 画面图层 / 素材默认位置 / 预设 | 单测 8 项 + E2E 第 29 步通过：画面轨道分层与主背景只读条、背景换段、默认坐标与显式拖放覆盖、`at left/center/right` 生成文本与预览几何；**真实 Ren'Py 中 at 预设的实际外观未验证** |
| Ren'Py 官方 Lint / 实机运行（真实 SDK） | **未执行**：本环境没有安装 Ren'Py SDK；`check:renpy` 仅使用 fake SDK / fake 工程，详见 [testing-and-acceptance.md](testing-and-acceptance.md#renpy-验收清单) 与 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md) |
| 真实 Steam / Steamworks 验证 | **未执行**：本环境没有 Steam 客户端 / Steamworks 权限；E2E 使用 App ID `480` 仅作数值示例；StageLab 不调用 Steamworks 管理 API；详见 [steam-achievements-guide.md](steam-achievements-guide.md) 第 10 节 |
| Git 版本化工具 | 生成器在含分支 / 合并 / 标签的临时仓库通过；`preview:version` 旧版本 worktree 与 4174 端口可同时运行；手动标签不自动发布 |
| 文档链接 / 锚点检查 | **18 个 Markdown 文件 0 问题**（`npm run docs:check`） |

> 关于中文文档站：`https://doc.renpy.cn/zh-CN` 在自动访问时返回 JS 安全验证页面（Security Verification），因此语法依据来自 **Ren'Py 官方当前文档（8.6.3）**，并对照了中文检索结果中的术语。详见 [renpy-doc-notes.md](renpy-doc-notes.md)。
