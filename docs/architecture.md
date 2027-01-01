# 技术架构

> 读者：需要维护、二次开发或排查数据流的人。  
> 具体函数签名见 [api-reference.md](api-reference.md)，字段与规则见 [data-and-script-reference.md](data-and-script-reference.md)。

## 1. 总览

Ren'Py StageLab 是一个**纯前端、本地优先**的单页应用：

```text
React 组件（TopBar / StageWorkspace / PreviewStage / Timeline / ContextMenu / QuickEditDialog / TypographyModal / RouteGraph / UiEditorView / FrontendEditorView / AchievementsView / AssetLibrary / VariableManager / ScriptEditorView / WriterImportDialog / RenpyLinkDialog / ModalHost）
        │  用户操作（点击、拖拽、输入、快捷键）
        ▼
Zustand Store（src/store.ts）—— project + UI 状态 + 撤销/重做栈 + 自动保存
        │
        ├── compiler.ts  ──► 7 个 .rpy 生成文件（含活动 UI 状态 / 时间轴切换赋值）/ 舞台与菜单按钮 SVG / 覆盖 / 手写文件 ──► CodeMirror 视图 / JSZip 导出
        ├── preview.ts   ──► 给定舞台与播放头时刻的纯函数画面状态 ──► PreviewStage + Debug HUD
        ├── lanes.ts     ──► 9 条时间轴轨道与片段（含派生跨度、UI 切换标记） ──► Timeline
        ├── validator.ts ──► 体检问题列表 ──► 顶部体检 / 检查器 / ScriptEditor / 导出弹窗
        ├── expr.ts      ──► 选项条件求值（体检与预览共用）
        ├── factories.ts ──► 事件 / 舞台 / 角色 / 变量 / 功能 / UI 按钮默认值与插入
        ├── ui.ts        ──► UI 参考标准、几何夹紧、颜色、按钮 SVG 与 screen 命名
        ├── frontend.ts  ──► 开场 / 菜单 / 多套 UI 的命名、活动 UI 时间点解析（与编译器、导出、预览共用）
        ├── writerImport.ts ──► .stagewriter.json / 简写剧本 → StageLab 导入计划
        ├── assets.ts    ──► 文件 → 素材（校验、尺寸、时长、导出路径）
        ├── fonts.ts     ──► 字体素材识别 / 字体栈 / FontFace 预览加载 ──► PreviewStage + TypographyModal
        ├── exporter.ts  ──► Ren'Py ZIP / 导出 README / JSON 序列化
        ├── renpyLink.ts ──► 同步计划 / 素材读取 / /api/renpy/* 客户端 ──► RenpyLinkDialog
        └── storage.ts   ──► IndexedDB 读写
        │
        ▼
浏览器：DOM / CSS 预览、HTMLAudio 预览音频、CodeMirror 6、IndexedDB、localStorage（主题）

手机写作侧：public/writer/（无依赖的「墨稿」写作 PWA：手稿 / 灵感 / 导出 .stagewriter.json）
  └─ PWA / Writer.bat 网页形态 ──► 经 StageLab 工程菜单导入（独立 APK 已移除；旧 StageWriter 原生桥接仅保留未使用兼容分支）
诊断侧：logger.ts（console / 运行时 / 操作日志）──► LogDock.tsx（输出 / 终端 / 导出）
                     │ 终端命令
                     ▼
scripts/serve.mjs（Node 内置库实现的本地启动器：静态 dist/ + /api/session /api/server-logs /api/terminal/exec|stop + /api/renpy/*（配置 / 浏览 / 同步 / Lint / 启动 / 打开文件夹）+ logs/server.log）
        │ /api/renpy/*（仅本机、带令牌）
        ▼
    本机配置 ~/.stagelab/（renpy-link.json、last-lint.txt） · Ren'Py SDK（renpy.exe / renpy.sh） · 目标 Ren'Py 工程（game/ 与 .stagelab-backup/）
```

**设计核心**：项目数据是可序列化的结构化「舞台提示表」；预览、时间轴、体检、脚本与导出都是它的**纯函数投影**。这与 Ren'Py 的脚本执行模型分离，因此可以在没有 Ren'Py 运行时的浏览器里快速迭代，同时保持导出结果可读、可导入。

## 2. 技术栈与构建

| 类别 | 选型 |
|---|---|
| UI | React 18、TypeScript 5.7（strict） |
| 状态 | Zustand 4（单一 store，无中间件） |
| 编辑器 | CodeMirror 6（`@codemirror/state`、`view`、`language`、`commands`、`search`，`@lezer/highlight` 自定义 Ren'Py 高亮） |
| 打包 | Vite 6 + `@vitejs/plugin-react`；`base: './'`；target `es2022`；单 chunk 警告阈值 1800KB |
| 导出 | JSZip 3（DEFLATE level 6） |
| 图标 | lucide-react |
| 持久化 | `idb-keyval`（IndexedDB）；`localStorage` 存主题 |
| 单测 | Vitest 2（Node 环境，`tests/**/*.test.ts`） |
| E2E | Playwright Core 1.49 + 本机 Chrome / Edge；headless；1600×1000；`tests/e2e.mjs` |
| 演示素材生成 | Python（SVG / WAV 纯生成，UI PNG 用 Pillow）；见 `scripts/` |

开发服务器：`vite`，`127.0.0.1:5173`（仅静态，无终端 / Ren'Py 对接 API）；默认本地启动器：`node scripts/serve.mjs`（`npm run preview`），`127.0.0.1:4173`，额外提供 `/api/*` 日志、终端与 Ren'Py 对接接口；原始 Vite preview 保留为 `npm run preview:vite`。

构建产物是一个入口 HTML、一个 CSS（约 162KB，gzip 31KB）与一个 JS（约 920KB，gzip 293KB），外加 `public/demo/` 静态素材。Vite 的 `base: './'` 让 `dist/` 可以部署在任意子路径。

## 3. 目录结构

```text
renpy-stagelab/
├─ index.html                  # 应用入口；内联主题预设脚本（避免首帧闪烁）与 theme-color
├─ StageLab.bat                 # Windows 一键启动：检查 Node → 按需构建 → serve.mjs --open
├─ package.json / package-lock.json
├─ vite.config.ts              # base './'、dev/preview 端口、Vitest 配置
├─ tsconfig*.json
├─ README.md                   # 项目首页（概览 / 快速命令 / 截图）
├─ CHANGELOG.md
├─ docs/                       # 本套完整文档
├─ public/demo/                # 演示素材源文件（SVG/PNG/WAV）与 manifest.json
├─ public/writer/              # 「墨稿」写作 PWA：index.html / app.js / writer.css / manifest / sw.js / 图标
├─ src/
│  ├─ main.tsx                 # React 挂载；渲染前应用已保存主题；引入样式
│  ├─ App.tsx                  # 加载屏、页面切换、全局快捷键、主题同步、弹窗打开时暂停预览
│  ├─ store.ts                 # Zustand：项目、UI 状态、撤销/重做、自动保存、播放、所有 Action
│  ├─ types.ts                 # 全部数据结构与标签常量
│  ├─ seed.ts                  # 演示工程《雨停之后》与空白工程
│  ├─ seedAssets.generated.ts  # 演示素材清单（由 scripts/gen_demo_assets.py 生成）
│  ├─ styles.css               # 全部基础样式（暗色为默认）、Tooltip、主题开关、响应式
│  ├─ theme-light.css          # 白天模式的暖色纸张主题覆盖（只作用于编辑器外壳）
│  ├─ components/
│  │  ├─ TopBar.tsx            # 品牌、工程菜单、导航、保存状态、撤销/重做、体检、导出、主题开关、帮助
│  │  ├─ StageWorkspace.tsx    # 舞台页三栏组合、播放时钟 RAF、舞台快捷键
│  │  ├─ StageSidebar.tsx      # 舞台列表 / 素材抽屉（筛选、搜索、HTML5 拖拽）
│  │  ├─ PreviewStage.tsx      # 预览头部控制、1920×1080 画布、ADV/NVL/Choice、特效、HUD、安全框、舞台 UI 按钮与功能预览
│  │  ├─ usePreviewAudio.ts    # BGM/SFX 与播放头同步（HTMLAudio）
│  │  ├─ Timeline.tsx          # 9 轨时间轴（画面按图层分轨）、刻度尺、播放头、片段拖动 / 裁剪 / 吸附 / 缩放、右键快捷菜单、UI 切换
│  │  ├─ Inspector.tsx         # 舞台设置 + 各事件检查器（素材默认位置 / 引擎预设）+ 代码预览 + 舞台体检
│  │  ├─ UiEditorView.tsx      # 界面页：功能库、按钮列表、1920×1080 拖拽缩放预览、属性 / 参考面板
│  │  ├─ FrontendEditorView.tsx # 开场菜单页：开场 Logo、四类菜单编辑器、UI 套件与静态预览
│  │  ├─ DialogueUiView.tsx    # 对话界面页：ADV / NVL 模式、画布元素 / 快捷按钮、UI 套件、预览与检查器
│  │  ├─ AchievementsView.tsx   # 成就页：Steam App ID / 成就库 / 成就列表、成就墙、Steamworks 清单、检查器、图标上传
│  │  ├─ WriterImportDialog.tsx # 导入写作 App 剧稿的预览 / 模式 / 灵感注释选择
│  │  ├─ ChoiceEditor.tsx      # 分支选项 / 条件 / 目标 / 变量操作
│  │  ├─ RouteGraph.tsx        # 路线图：SVG 边、节点、端口拖线、自动布局、右侧详情
│  │  ├─ AssetLibrary.tsx      # 素材库：上传、筛选、网格、详情、默认摆放预设、插入、删除
│  │  ├─ VariableManager.tsx   # 变量列表 / 详情 / 可视化 / 引用
│  │  ├─ ScriptEditorView.tsx  # 脚本页：文件树、工具栏、CodeMirror、信息栏
│  │  ├─ CodeEditor.tsx        # CodeMirror 6 封装、Ren'Py 高亮、暗/亮两套主题
│  │  ├─ TooltipLayer.tsx      # 全局 Tooltip 事件委托层
│  │  ├─ LogDock.tsx           # 底部「日志与终端」：输出 / 终端 / 导出日志 / 状态检测
│  │  ├─ ModalShell.tsx        # 共享模态壳（标题 / Esc / 遮罩；ModalHost 与 RenpyLinkDialog 共用）
│  │  ├─ ContextMenu.tsx       # 通用右键菜单（Portal、视口避让、键盘导航、危险操作）
│  │  ├─ contextMenus.tsx      # 舞台 / 事件快捷菜单构建与 action 绑定
│  │  ├─ QuickEditDialog.tsx   # 对白 / NVL 快速编辑弹窗
│  │  ├─ TypographyModal.tsx   # 字体与排版：TTF / OTF 上传、ADV / NVL 字体、角色字体与颜色
│  │  ├─ RenpyLinkDialog.tsx   # 「Ren'Py 开发对接」弹窗 + 嵌套文件夹选择器
│  │  ├─ ModalHost.tsx         # 帮助（14 步）、角色、字体与排版、导出、新建工程、体检、确认、Toast；挂载 RenpyLinkDialog 与 QuickEditDialog
│  │  └─ common.tsx            # Button / IconButton / Field / TextInput / Select / Switch / Segmented 等
│  └─ lib/
│     ├─ compiler.ts           # 舞台 → Ren'Py 脚本（含注释）与有效文件集合
│     ├─ validator.ts          # 工程体检（结构 / 引用 / 语义警告）
│     ├─ preview.ts            # 预览状态推导（纯函数）、变量重放、原生摆放中心点与分支条件作用域
│     ├─ lanes.ts              # 9 轨排布、画面图层 / 背景轨道、片段跨度推导、显示总长
│     ├─ placement.ts          # 素材默认坐标、Ren'Py left/center/right 预设与预览中心 / 夹紧
│     ├─ expr.ts               # 安全 Python 风格表达式求值
│     ├─ exporter.ts           # ZIP、导出 README、JSON、下载辅助
│     ├─ assets.ts             # 文件 → 素材、格式识别、大小校验、尺寸/时长读取
│     ├─ fonts.ts             # 字体素材识别 / 引用、CSS 字体栈、FontFace 预览加载
│     ├─ factories.ts          # 事件/舞台/变量/角色工厂、插入默认值、标签去重
│     ├─ ui.ts                 # UI 参考标准、几何夹紧、颜色 / 比例、screen 命名、按钮 SVG
│     ├─ frontend.ts           # 开场 / 菜单 / 多套 UI 的命名与常量（menuSetScreenName、uiSetAtTime 等）
│     ├─ dialogueUi.ts         # 对话 / NVL screen 名、几何夹紧、面板 / 按钮 SVG 与资源路径
│     ├─ steamAchievements.ts  # API 名称推导 / 校验 / 唯一命名、成就收集、App ID、图标规格、就绪度、Steamworks 清单
│     ├─ writerImport.ts       # .stagewriter.json 校验、简写剧本解析、StageLab 转换计划
│     ├─ describe.ts           # 事件标题、素材名、文本截断
│     ├─ logger.ts             # 日志环形缓冲、console / runtime 捕获、诊断报告格式化
│     ├─ terminal.ts           # 后端探测、流式系统命令、停止、服务端日志
│     ├─ renpyLink.ts          # Ren'Py 对接客户端与同步计划
│     └─ storage.ts            # IndexedDB 读写
├─ tests/                      # 14 个 Vitest 文件 / 119 项 + e2e.mjs + fixtures/（含 e2e 字体夹具与 OFL 许可）
├─ scripts/                    # serve.mjs（本地启动器 / API）+ 演示素材 / PWA 图标生成器 + export-sample.mjs + check-docs.mjs + check-server-api.mjs + check-renpy-link.mjs + generate-version-graph.mjs + preview-version.mjs
├─ logs/                       # 运行期生成：server.log（已 .gitignore）
├─ samples/                    # rain-letter-renpy.zip 与解压目录
└─ screenshots/                # 38 张截图（01–22、25–38；原 APK 截图 23/24 已移除）+ 样例 ZIP
```

## 4. 状态管理与数据流

### 4.1 Store 中的两类状态

`useApp`（`src/store.ts`）同时容纳：

| 类别 | 字段（示例） | 是否进入工程 JSON / IndexedDB |
|---|---|---|
| 工程数据 | `project`（stages、events、assets（含字体素材）、variables、characters（含 `fontId` / `textColor`）、typography（ADV / NVL 字体）、customFiles、scriptOverrides、features、uiButtons、uiSets、opening、startStageId 等） | **是** |
| 编辑历史 | `past`、`future`（各最多 25 个工程快照）、`lastMergeKey`、`lastMergeAt` | 否 |
| 界面状态 | `activeTab`、`selectedStageId`、`selectedEventId`、`selectedFeatureId`、`selectedUiButtonId`、`selectedUiSetId`（界面页 / 开场菜单页 / 对话界面页共享的当前编辑 UI 套件）、`selectedAssetId`、`assetFilter`、`assetSearch`、`selectedVariableId`、`selectedScriptFile`、`scriptAnnotations`、`stageSidebarTab`、`playhead`、`playing`、`loop`、`playbackRate`、`previewVolume`、`muted`、`debugMode`、`showGuides`、`timelineZoom`、`snap`、`snapStep`、`previewVarsBase`、`previewVarsStageId`、`previewUiSetBase`、`modal`、`quickEditEventId`、`confirm`、`toast`、`theme`、`hydrated`、`saveStatus` | 否（`theme` 单独存 localStorage） |

### 4.2 修改数据：`mutate` 与撤销栈

- 所有工程修改都通过 `mutate(fn)`：`structuredClone` 当前工程 → 在草稿上应用 `fn` → 更新 `updatedAt` → 替换 `project` → 入撤销栈 → 调度自动保存。
- 撤销栈只存工程快照，所以撤销不会回滚 UI 选择 / 播放头（会在可用时保留选中项）；限 25 条。
- **合并键**：`mutate(fn, { mergeKey })` 在 1 秒内相同 key 的连续修改不会新增历史条目，用于滑杆、输入框等连续输入；不同字段的 key 通常包含事件 ID 与字段名。
- **瞬态拖拽**：画布拖动、时间轴拖动先用 `checkpoint()` 记录一次历史，再用 `patchEventTransient` / `patchStageTransient` 直接改当前工程（不入栈、不触发整工程克隆），松手时 `commitTransient()` 调度保存；这样一帧内多次指针移动不会产生成百个历史快照。UI 编辑器拖动 / 缩放按钮同样先 `checkpoint()`，随后用 `updateUiButton(..., { history: false })` 更新，松手 `commitTransient()`。
- `undo()` / `redo()`：移动快照、停止播放、按新工程修正选中舞台 / 选中事件、把播放头 clamp 到合法范围，并保存。
- 删除 / 导入 / 新建工程会重置历史。
- 写作 App 导入由 `applyWriterImport(plan)` 应用 `planWriterImport` 的完整计划：替换工程（new 模式清空默认舞台 / 素材 / 变量 / 覆盖文件；append 模式克隆当前工程并追加）、重置历史、选中首个导入舞台、切到舞台页、保存，并写入 `source: 'writer'` 日志。

### 4.3 自动保存与加载

- `scheduleSave(project, set, get)`：立刻把 `saveStatus` 设为 `saving`，600ms 后把**最新的** `get().project` 写入 IndexedDB。若保存完成时工程对象仍是同一引用才设为 `saved`；异常设为 `error`。
- `hydrate()`：应用启动时读 `loadStoredProject()`，再经 `sanitizeImportedProject` 补齐旧版本缺失的 `features` / `uiButtons` / `uiSets` / `opening` 等字段（缺 `uiSets` 会创建默认 UI 套件，缺 `uiSetId` 的旧舞台按钮归入默认套件）；无存档或数据无效时用 `createSeedProject()` 并安排一次保存；恢复后默认选中起始舞台（或第一个舞台）、`script.rpy`、第一个变量、`activeTab: 'stage'`、默认 UI 套件。
- IndexedDB：数据库 `renpy-stagelab`，store `projects`，键 `project.current.v1`（`src/lib/storage.ts`）。
- `newProject(kind, name)`：用演示工程或空白工程替换，重置历史和选中，保存并 Toast。
- `importProjectObject(raw)`：`sanitizeImportedProject` 检查根字段与基本结构，并补齐可选默认值；不逐字段校验事件类型。旧工程的 UI 套件 / 开场 / 舞台按钮套件归并在 sanitize 中完成（见 §19）。
- 主题：`theme` 初始值来自 `localStorage('stagelab.theme')`；`setTheme` / `toggleTheme` 同步 `document.documentElement.dataset.theme`、`colorScheme`、`meta[name=theme-color]` 与 localStorage。`main.tsx` 与 `index.html` 内联脚本在首帧前应用。

### 4.4 播放与变量携带

- `tick(dt)`：仅在 `playing` 时推进；每帧 `dt` 最多 80ms（`StageWorkspace` 的 `requestAnimationFrame` 循环）；乘 `playbackRate`。
- 到下一选项起点时暂停并把播放头放在起点；到末尾时按 `loop` 决定回到 0 或停在末尾。
- `play()` 若播放头已达末尾则先回到 0 并清空 `previewVarsBase` 与 `previewUiSetBase`；`restartPreview()` 回到 0 并播放；`seek()` 默认暂停并 clamp 到舞台长度；`selectStage()` 重置播放头并清空（或按 `keepVars` 保留）变量与 UI 基底。
- `chooseOption(choiceEventId, optionId)`：计算当前舞台播放头的变量快照（若已有带入基底且舞台一致则用它），并解析当前活动 UI 套件（`uiSetAtTime`，基底同上），依次应用选项 `actions`，然后若目标舞台存在：
  - 设置 `selectedStageId` 为目标、`playhead: 0`、`playing: true`、`previewVarsBase: 变量快照`、`previewVarsStageId: 目标`、`previewUiSetBase: 当前活动 UI id`、`activeTab: 'stage'`，Toast 提示；
  - 否则仅 Toast 提示「还没有连接目标舞台」。
- `computeVarsAt(project, stage, time, base)` 只在该舞台内按 `start` 重放 `variable` 事件；选项本身的 `actions` 在 `chooseOption` 中应用，不会写入工程数据（变量事件只改变预览变量，不修改 `VariableDef.initial`）。
- 预览 UI 基底由 `previewUiSetBase` 保存，与 `previewVarsStageId` 共用“是否已带入”判定；所有重置变量基底的位置同时清空它。真实导出中的持久状态是 `default stagelab_active_ui_set`（见 §24）。
- 弹窗打开（`modal` / `confirm`）时 `App` 会暂停预览。

## 5. 编译器（`src/lib/compiler.ts`）

输入 `Project`，输出 `CompiledProject { files, order }`，共 7 个文件（`script.rpy`、`stage_characters.rpy`、`stage_variables.rpy`、`stage_transforms.rpy`、`stage_effects.rpy`、`stage_ui.rpy`、`stage_frontend.rpy`）。关键点：

1. **线性化**：每个舞台的事件按 `start` 升序排序（同起点的 `ui_switch` 先于其他事件，其余稳定保持原顺序），每个事件编译为 1..n 行；行按舞台缩进 4 空格。每个 `ui_switch` 生成 `$ stagelab_active_ui_set = "<slug>"`。
2. **注释**：默认 `annotations: true`。独立注释用 `markAnnotation`：`# [Ren'Py原生功能 | 文本]`；行内注释用两个空格 + `# [Ren'Py原生功能 | 文本]`。`annotations: false` 时 `stripAnnotations` 删除整行 `#` 注释并剥离行尾注释标签，压缩连续空行。
3. **覆盖 / 手写**：`getEffectiveScriptFiles` 合并生成文件与手写文件；生成文件名存在 `scriptOverrides` 时使用覆盖内容并标记 `overridden`。手写文件与生成文件同名时被忽略。
4. **转义**：`pyString` 用于普通字符串（转义反斜杠、双引号、换行、制表符）；`escapeDialogue` 额外把 `[` 变成 `[[`（防 Ren'Py 插值）；`commentText` 压缩备注为单行。
5. **舞台**：`$ renpy.scene("ui")` 仅在工程存在任意 UI 叠加时输出；`scene expression ... as stage_bg` + `with`；无背景时裸 `scene`；若 `buildStageUiPlan` 有舞台条目，在转场后输出所有舞台级 `stagelab_ui_*` 的 `hide screen`，再 `show screen` 当前舞台的舞台级 screen（多套 UI 时它是分发器，`use` 套件 screen）；末尾 `jump` / `return`（无后继且当前有按钮时先 `hide screen`）。
6. **各事件**：见 [data-and-script-reference.md](data-and-script-reference.md) 与 [export-and-renpy-guide.md](export-and-renpy-guide.md)。一些实现细节：
   - `labelOfStage(stage)` = `stage.label` 或 `stage.id` 或 `'stage_unnamed'`，并 `.trim()`。
   - `pyValue` 按变量类型强制格式化；`pyInitial(variable)` 用于 `default`。
   - `entranceATL` 使用 `project.resolution` 的宽高比计算纵向滑入偏移（`intensity × aspect`），但 x/y 坐标仍是归一化值。
   - `compileSingleEvent` 复用 `compileEvent`，给检查器的代码片段用。
7. **`stage_ui.rpy`**：`generateUi(project, annotations)` 输出：`usesUiSwitchingState(project)` 时的 `default stagelab_active_ui_set = ""`（文件头之后）；合法非空 App ID 的 `define config.steam_appid`；成就功能的 `init python` 数据 / 行状态（读取 `achievement.has`）/ 进度函数与 modal screen（有图标 56×56 / 稀有标题后缀）；全局 Steam / 本地成就注册表、`stagelab_achievements_check()`、注册循环与 `config.start_interact_callbacks`（至少一个成就时，位于成就 screen 之后、舞台按钮之前）；以及舞台按钮 screen。有效按钮需通过校验：舞台存在、绑定功能存在且自定义目标合法、`visibleCondition` 解析通过、所属 `uiSetId` 存在（缺省视为默认套件）；无效按钮 / 资源会被跳过，体检对应报错。按钮样式由 `buttonBlockLines` 生成：`xysize`、`Frame("ui/generated/...svg", n, n)` 背景 / `hover_background`、`action` 与居中 `text`。
   - **多套 UI 的舞台按钮计划（`buildStageUiPlan`）**：`project.uiSets.length > 1` 即进入多套模式（不再要求非默认套件有 condition / 有按钮）。多套模式下，为每个有按钮的舞台的每个有按钮套件生成 `stagelab_ui_<setSlug>_<stageSlug>` screen（不带 zorder），再用 `stageUiScreenName(stage)` 作为 `zorder 150` 的分发器：先 `if stagelab_active_ui_set:` 内按活动套件 `use`（活动套件无按钮 screen 时不显示按钮且不 fallback），外层再 `elif condition` / `else` 回退 `orderedConditionalUiSets` 的备用条件与默认套件（默认套件有按钮时）。单套 UI 保持旧的 `stagelab_ui_<stageSlug>` 直接按钮 screen 命名。`generatedStageUiScreens(project)` 给 `script.rpy` 返回的始终是舞台级名称（多套时即分发器名）。
8. **生成资源**：`getGeneratedUiAssets(project)` 为每个有效舞台按钮生成 idle / hover 两个 96×96 9-slice SVG（`ui/generated/`）；`getGeneratedFrontendAssets(project)` 为每个有效菜单按钮（按动作 / 条件过滤后的 `menuButtonsWithActions`）生成同样格式的 SVG。两者由 `exporter.ts` 写入 ZIP；它们不在 `getEffectiveScriptFiles` 中，也不进入 `customFiles` / `scriptOverrides`。
9. **`stage_frontend.rpy`**：`generateFrontend(project, annotations)` = `generateSplash` + `generateMenus`。开场：每个 Logo 生成 `screen stagelab_splash_logo_<N>`，`label splashscreen` 依次 `show screen ... [with Dissolve(fade)]`、`$ renpy.pause(duration[, hard=True])`、`hide screen ... [with Dissolve(fade)]`，最后 `return`；无 Logo 时只有注释（开启注释时）。菜单：每套 UI 的每类菜单生成 `screen stagelab_menu_<kind>_<setSlug>`（背景 `Solid` / 可选背景图 / 可选遮罩 / 标题副标题 / 按钮），再为四类菜单各生成一个入口 screen：`main_menu`（`tag menu`）、`stagelab_menu_settings`（`modal True`、`zorder 230`）、`stagelab_menu_ingame` / `stagelab_menu_pause`（`modal True`、`zorder 220`）。三个浮层入口还生成 `key "game_menu" action Hide("<入口>")`，用于在浮层显示时用 Esc / 右键关闭浮层而非打开原生游戏菜单；开始菜单不绑定该键。单套 UI 时入口保留旧的条件 / 直接 `use`；多套 UI 时入口先 `if stagelab_active_ui_set:` 按项目顺序 `use` 每套菜单，外层 `elif condition` / `else` 回退备用条件与默认套件。菜单按钮动作由 `menuActionExpression` 生成：见 §19.3。菜单按钮的可见条件包裹 `if`；按钮样式与 `Frame` 背景与舞台按钮共用 `buttonSvg*` 系列函数。
10. **默认 UI 初始化**：`script.rpy` 的 `label start` 在 `usesUiSwitchingState(project)` 为真时生成 `$ stagelab_active_ui_set = <第一套 slug>`，位于 `jump` 到起始舞台之前；舞台 label 本身不重置活动 UI。

### 为什么是「时间轴线性化」

Ren'Py 的 say 会阻塞等待玩家点击，而 ATL / camera / screen+timer 可以在后台并行运行。StageLab 把每个事件放在按起点排序的线性脚本里：需要等待的事件（对白、菜单、NVL、hide 等）按导演时间排列；立绘入场、镜头震动、闪白、黑边等由 ATL / screen 在后续对白期间自行完成。因此导出脚本不会包含「等待 N 秒」的 `pause`，也不尝试逐帧复刻时间轴；`start` 只决定事件语句出现的顺序。这就是「导演时间」与「Ren'Py 运行时」的区别，也是 NVL 能自然插入 ADV 流程的原因。

## 6. 预览引擎（`src/lib/preview.ts` + `PreviewStage.tsx`）

### 6.1 纯函数状态

`getPreviewState(project, stage, time, varsBase?, uiSetBase?)` 返回一个 `PreviewState`，包含：

- `activeUiSetId`（默认第一套或传入基底，按时间点重放 `ui_switch`）；
- `background`（当前 / 上一张背景、转场与进度、是否过渡中）；
- `elements`（活动立绘 / UI，含插值后的 x/y/scale/opacity、入场动画目标 `baseX/baseY`、`positionPreset`、zorder、入场进度；按 zorder 升序）；`positionPreset` 为 `left/center/right` 时，按 Ren'Py 内建变换（水平对齐 + 底部对齐）与素材像素尺寸 / 缩放换算目标中心点；
- `dialogue` / `nvl` / `choice`（当前活动事件与已过时间）；
- `effects`（活动特效与相位）；
- `bgm` / `sfx[]`；
- `variables`（`computeVarsAt` 结果）；
- `stageId`、`time`。

规则详见 [data-and-script-reference.md](data-and-script-reference.md#时间与预览语义)。它不读 DOM、不执行 Ren'Py，是确定性的：同一舞台、时间与变量基底总是得到同一状态。

### 6.2 渲染

`PreviewStage.tsx`：

- 预览视口用 CSS transform 把 1920×1080 的 `.stage-scaler` 按可用宽高等比缩放；
- `.stage-camera` 放背景与立绘（master 语义），`.stage-ui-layer` 放 UI（ui 语义）；随后是黑边 / 闪白 / 安全框，再上层是 ADV / NVL / 分支面板；
- 镜头 camera 效果用 `.stage-camera` 的 CSS `transform`（缩放 / 位移）与 `filter: blur` 叠加；
- 入场插值由预览状态计算；背景转场用两层背景 + 透明度 / `clip-path` 近似；背景素材的 `positionPreset` 会用素材原始像素尺寸 + 底部对齐近似定位；闪白用全屏层，黑边用上下条高度；
- 选中的 sprite 会显示选择框与圆形缩放手柄；`ElementLayer` 自动从四个角中选择画面内可见的角（`is-br / is-tr / is-bl / is-tl`），修复高立绘手柄落在画布外无法点击的问题；拖拽用 window 指针事件，`Shift` 吸附 5%；方向键移动（StageWorkspace）；拖动带 `positionPreset` 的事件时从 `baseX/baseY` 起算，并在第一次移动时把该事件的 `positionPreset` 置空（只影响该事件，不触碰素材默认）；
- 选择面板按满足条件的选项渲染，点击调用 `chooseOption`；
- Debug HUD 渲染在预览视口**上方**的独立条（`.debug-strip`），包含当前 UI 套件、活动 Cue、接下来 3 条 Cue、变量快照与时间；多套 UI 时预览标题旁还会显示活动 UI 徽标（`.preview-ui-set-badge`）；
- 安全框：三分线 + 字幕 / 动作安全区（纯 CSS overlay）。
- 舞台 UI 按钮：`StageCanvas` 按 `project.uiButtons` 过滤当前舞台、**当前活动 UI 套件**与可见条件（预览变量），用 `buttonCssStyle` 渲染在 `.stage-buttons-layer`（z-index 1600，高于 ADV / NVL / 选项 / 闪白）；点击打开 `.stage-feature-overlay`（StageLab 内嵌功能预览：成就列表按当前预览变量求值；内置 / 自定义功能显示将要触发的动作）。功能预览不执行真实 Ren'Py 动作。
- 字体：`AdvBox` / `NvlOverlay` 用 `characterFontFamily(project, character, mode)` 生成 CSS 字体栈（角色 `fontId` 优先，回退 `typography.advFontId` / `nvlFontId`）；`color` 用于姓名 / NVL 行标，`textColor` 用于台词正文。`App.tsx` 监听字体素材签名并调用 `ensureProjectFontsLoaded`，通过 FontFace API 注册上传字体；缺少字形时由浏览器回退。
- 右键：`.stage-frame` 捕获舞台空白处的 `contextmenu`；`.stage-bg` / 舞台按钮等未单独处理的区域交给舞台菜单；`ElementLayer` 图片、`AdvBox`、`NvlOverlay` 捕获自己的 `contextmenu` 并调用 `openEventMenu`（`stopPropagation`，不会冒泡成舞台菜单）。菜单与快速编辑弹窗通过 Portal 挂到 body。

### 6.3 预览音频

`usePreviewAudio` 用 `HTMLAudioElement`：

- BGM：根据当前 `previewState.bgm` 的事件 / 素材键切换音频；设置 `loop`、音量（`volume × 事件 volume`，静音为 0）；暂停 / 继续 / 舞台切换时同步 `currentTime` 为 `t − BGM.start`（循环时取模）；
- SFX：仅在 `playing` 且播放头**跨过** SFX 起点时触发（允许 0.6s 的步进窗口，避免掉帧漏触发）；循环回绕时重置；重叠 SFX 各自播放（预览与 Ren'Py 的 `sound` 单通道不同）；
- 不模拟 `fadein / fadeout` 音量包络、音频结束后的通道状态变化、`<loop>` 片段等；这些只体现在导出脚本与 Ren'Py 中；
- 切换舞台 / 卸载时暂停并清理音频。浏览器自动播放策略：预览音频都由用户点击播放 / 选项按钮触发，若浏览器仍阻止，需要先与页面交互。

### 6.4 已知近似

| 行为 | StageLab 预览 | Ren'Py |
|---|---|---|
| 对白显示 | 按 `duration` 的固定窗口 | 等待玩家点击 |
| 入场动画 | `raw²` 近似 easein | ATL `easein`（精确曲线） |
| 背景转场 | crossfade / wipe / fade 近似 | `with fade / dissolve / pixellate / ...` |
| 闪白 / 黑边 | CSS 透明度 / 高度近似 | screen + ATL + timer |
| camera 特效 | 多个可同时叠加 | 同一 camera 状态，多个会覆盖（体检警告） |
| NVL 逐行 | 按 duration 自动显现 | 每行等待玩家点击 |
| 音频 | HTMLAudio，无渐变包络 | Ren'Py audio 通道与完整混音 |
| 默认后继 | 不自动跳转 | 脚本中的 `jump` 自动执行 |
| UI 按钮 | 只显示当前活动 UI 套件的按钮，按绑定功能的内嵌预览 | 按活动 UI 分发 screen；真实 `Show` / `ShowMenu` / `Jump`，目标需存在于项目 |
| UI 切换 | 单舞台时间点模拟；分支选项携带当前活动套件，手动切舞台重置为默认 | `default` 状态跨舞台 / 读档 / 回滚持续；screen 重绘时机未实机验证 |
| 字体 / 角色颜色 | 浏览器 CSS font-family + color；上传字体用 FontFace；缺字回退 | `stage_characters.rpy` 的 `style say_* / nvl_*` 与 `Character(who_font / what_font / what_color)`；还受目标工程 GUI 影响 |
| 图片预设摆放 | 已上传素材用记录的像素尺寸（未知时回退 800×1200 / 1920×1080）计算中心；旋转 / 翻转缩放围绕 DOM 中心近似 | `at left/center/right` 使用原生变换锚点；实际素材尺寸、目标项目的 `left` 重定义与 `xoffset` 动画外观需实机确认 |

这些近似是为了**导演预检**，不替代 Ren'Py 运行结果。

## 7. 时间轴（`src/lib/lanes.ts` + `Timeline.tsx`）

- `buildTimelineLanes(project, stage, stageEnd, pps)` 构建 9 条轨道：对话、NVL、画面、UI 切换、演出、BGM、音效、分支、变量。`ui_switch` 作为标记片段，标题标出目标套件名。
- 每个片段有 `start / end / row / resizable / minDuration / derived / isMarker / trackId / locked` 等；普通轨道用 `pack()` 按起点贪心分配子行，重叠片段自动换行。
- **画面轨道是图层化排布**：`buildVisualLane()` 为每个 `layer:tag` 建一条轨道，顺序为 UI 层（zorder 高在上）→ master 层（zorder 高在上）→ 舞台主背景（最底层）；同 zorder 用最近的 show / hide 时间与事件顺序破平。`packExact()` 让首尾相接的背景分段 / hide 标记共享同一层行，只对真正重叠的片段增加子行。主背景是从 0 开始到第一次换背景 / 舞台结束的只读片段（`locked`，合成 id `__stage_background__:<stageId>`，点击在时间轴里调用 `selectEvent(null)` 打开舞台设置）；`background` 事件变成从切换点到下一次切换 / 舞台结束的可编辑条，不再只是 0.25s 标记。`TimelineLane.tracks` 暴露轨道 id / 类型 / zorder / 起始行 / 行数；`Timeline.tsx` 用 `data-track` 标记片段并用 `.tl-layer-guide` 分隔图层行。
- 立绘 / UI 的 end 推导：找起点更晚的同层同 tag 事件（`sprite` 或 `hide`），取最早者；否则到 `stageEnd`；BGM 播放的 end 推导到下一个 BGM 事件（任意 action）或 `stageEnd`；其余取显式时长。
- 舞台总长由 `computeStageLength` 给出；时间轴视觉总长由 `timelineDisplayLength` 增加尾部空间。
- 像素位置 = `TL_LABEL_WIDTH(108) + 秒 × pps`；`pps = timelineZoom`（Store 限 8–80，工具栏滑杆 10–64，默认 24）；`TL_ROW_HEIGHT=25`，`TL_RULER_HEIGHT=28`。
- 交互（Timeline.tsx）：
  - 刻度尺点击 / 拖动 → `seek`（默认暂停）；
  - 插入按钮 → `insertEvent(kind, playhead)`；
  - 片段体拖动改 `start`（保持 `duration`；按 `snapStep` 取整）；右缘拖动改 `duration`（按轨道的最小值约束）；
  - `checkpoint()` 后 `patchEventTransient`，`pointerup` 时 `commitTransient()`；
  - 双击片段 → `seek(start)`；单击选中事件（不改变播放头）；主背景只读片段点击只取消事件选择 / 打开舞台设置；
  - 右键片段 → `buildEventContextMenu(project, event, x, y)`：快速编辑（对白 / NVL）、属性、跳到起点、复制 / 删除；对白 / NVL 追加 `QUICK_EFFECT_PRESETS` 与 SFX 素材列表，`insertPresetEffect` / `insertPresetSfx` 在片段起点插入新事件；
  - 吸附开关（0.1s）、缩放滑杆、适应宽度、自动跟随播放头；
  - 时间轴只在 `activeTab === 'stage'` 时挂载。
- 9 条轨道与片段规则详见 [user-guide.md](user-guide.md#时间轴9-条轨道) 与 [data-and-script-reference.md](data-and-script-reference.md#事件插入默认值速查)。

## 8. 路线图（`RouteGraph.tsx`）

- 节点卡片使用绝对定位（世界坐标 `stage.graph`）；外层画布通过 CSS `transform: translate(...) scale(...)` 实现平移 / 缩放。
- 边在 SVG 中绘制：默认后继边（灰色实线、带箭头）与每个 choice 选项的边（彩色虚线）。边的 label 位置对多选项错开，尽量不重叠。
- 端口拖拽：从节点右侧 `.node-port.out` 按下 → window `pointermove` 更新预览线；在目标节点内松开 → `hitTestNode` → `connectStages(from, target)`（不能连向自身）；未命中 Toast 提示；整个连接一次撤销。
- 节点拖动：`updateStageGraph`（瞬态 + commit）更新 `graph` 坐标。
- 右侧详情：选中舞台的信息、打开、设为起始、默认后继下拉、每个 choice 的选项目标下拉与条件 / 跳转信息、入边列表、提示。
- 自动布局：按舞台顺序排列为网格；适应画布计算缩放与平移。
- 路线图是**舞台级**连接编辑器；它不直接修改事件时间轴。切换舞台到舞台页用 `openStageFromGraph`。

## 9. 素材、存储与导出

### 9.1 上传

- `createAssetFromFile(file, requestedKind, project)`：按类型校验扩展名 / MIME、大小（图片 25MB、音频 30MB、字体 20MB）→ `FileReader.readAsDataURL` → 图片用 `Image` 读宽高；音频用 `Audio` 读时长；字体不做二进制解析，只接受 `.ttf` / `.otf`（`FONT_EXT`，目录 `fonts/`）→ `uniqueAssetFileName` 生成 `目录/slug.ext` → 返回 `Asset` 与可选 warning。
- 多文件上传通过隐藏 `<input type=file multiple>` 与页面拖放事件触发；`AssetLibrary` 逐个处理、汇总成功 / 失败 Toast；可指定统一类型，否则 `inferAssetKind`。
- 素材数据保存在工程对象中（data URL），因此 IndexedDB 与工程 JSON 可以完整自包含。

### 9.2 导出

- `buildRenpyZip(project, { annotations, fileName?, loader? })`（`exporter.ts`）：
  1. 用 `getEffectiveScriptFiles` / `compileProject` 写出脚本到 `game/`（按注释开关处理覆盖与手写文件）；
  2. 对每个素材调用 `fetchAssetBlob`（默认）：解析 URL（`data:` / `blob:` / `http(s):` 直接 fetch，其余相对当前页面），按 `fileName` 写入 `game/`（字体素材写入 `game/fonts/`）；不安全路径抛错；
  3. 写入 `getGeneratedUiAssets(project)` 返回的舞台按钮 idle / hover SVG，再写入 `getGeneratedFrontendAssets(project)` 返回的菜单按钮 idle / hover SVG 到 `game/ui/generated/`（在用户素材之后写入，若同名则以生成的版本为准）；
  4. 生成 `RENPY_EXPORT_README.md`（`buildExportReadme`，包含 `stage_ui.rpy`、`stage_frontend.rpy`、按钮 SVG、开场 / 菜单 / 多套 UI 与 UI 功能说明）；
  5. JSZip 压缩生成 Blob，文件名 `<safeFileName(project.name)>_renpy_YYYY-MM-DD.zip`；
  6. 返回 `{ blob, fileName, files }` 供 UI 展示与下载（`downloadBlob`）。
- 失败时 UI 展示中文错误；已生成的下载可重试。
- `export-sample.mjs` 用 Playwright 自动从演示工程导出 `samples/rain-letter-renpy.zip` 并解压到 `samples/rain-letter-renpy/`，用于人工检查。

### 9.3 工程 JSON

- `serializeProject(project)` = `JSON.stringify(project, null, 2)`。
- JSON 下载文件名 `<safeFileName>.stagelab.json`。
- 导入通过 TopBar 的隐藏文件输入 → `importProjectObject` → `sanitizeImportedProject`；成功后重置 UI 与历史。`sanitizeUiSets` / `sanitizeOpening` 负责旧工程升级：没有 `uiSets` 时构造默认套件（默认 slug 强制为 `default`，重复 slug 自动加后缀，非默认 id 重用 / 缺失时生成新 id）；没有 `opening` 时为空；旧舞台按钮的 `uiSetId` 若缺失或指向不存在的套件则归入默认套件。
- `sanitizeImportedProject` 还会把缺失的 `typography` 归一化为 `{ advFontId: null, nvlFontId: null }`，角色 `fontId` 归一化为字符串或 `null`、空 `textColor` 归一化为 `undefined`；`setTypography`、`openQuickEdit` / `closeQuickEdit`、`insertPresetEffect` / `insertPresetSfx` 为新功能提供 Store Action。
- **注意**：IndexedDB 只保留一个当前工程；JSON 是唯一的多工程归档方式。

## 10. 主题、Tooltip 与界面外壳

### 10.1 主题

- `styles.css` 以 `:root` 的 CSS 变量（背景、面板、文字、边框、强调色等）构成暗色默认主题；组件样式使用 `var(--...)`，但历史遗留的硬编码暗色仍在多处。
- `theme-light.css` 在 `:root[data-theme='light']` 下重新定义变量，并对硬编码暗色组件追加**作用域限定**的覆盖；它不修改 `.stage-scaler` 内的预览内容（ADV / NVL / 分支 / 立绘），因此预览保持电影感。
- 主题应用路径：`index.html` 内联脚本 → `main.tsx` 预设 → `App` 的 `theme` effect → `setTheme/toggleTheme` 直接改 DOM、`colorScheme`、`meta theme-color` 与 localStorage。
- CodeMirror：`CodeEditor` 根据 `theme` prop 选择 `editorTheme` / `editorThemeLight` 与 `renpyHighlight` / `renpyHighlightLight`；`ScriptEditorView` 将主题拼入 `<CodeEditor key>`，切换时重挂载以应用新主题。
- 主题持久化在 localStorage，不进工程 JSON。
- 页面样式断点：`max-width: 1500px` 下时间轴插入按钮仅显示图标（Tooltip 仍可用）；`max-width: 1440px` 下隐藏预览头部的舞台 label，避免 1366px 宽度下截断；更窄时布局仍可用但属于桌面优先。

### 10.2 Tooltip（`TooltipLayer.tsx`）

- 全局挂载一个 Tooltip 层；在捕获阶段监听 `pointerover / pointerout / pointerdown / focusin / focusout / keydown / scroll / resize`。
- `TIP_SELECTOR = '[data-tooltip], [title], [data-tip]'`；通过 `closest` 找到触发元素，忽略 `.no-tooltip` 内的元素。
- `readTip` 优先 `data-tooltip` / `data-tip`，否则 `title`；空值或 `"true"/"false"` 忽略；`data-tooltip-shortcut` / `data-shortcut` 作为快捷键标签。
- 显示流程（`scheduleShow`）：如果触发元素只有原生 `title`，先把它移到 `data-tooltip` 并标记 `data-tooltipFromTitle=1`，再移除 `title`（避免双提示）；延迟 320ms（鼠标）或 180ms（键盘）后读取 `getBoundingClientRect` 并设置状态。鼠标 `pointerdown` 后 450ms 内不响应 focusin，避免点击后反复弹提示。
- 隐藏流程：移出触发元素、滚动、Esc、点击（若有当前触发元素）；`restoreTitle()` 恢复原生 `title` 与 `aria-describedby`。若元素在悬挂中被移除（`isConnected === false`），直接清理引用。
- 定位（`useLayoutEffect`）：测量提示宽高；默认在元素上方，顶部空间不足翻转到下方；左右 clamp；箭头 x 坐标随触发元素中心 clamp。提示 `visibility` 在定位完成前隐藏，避免跳动。
- 样式：`.app-tooltip`（暗色墨蓝；白天模式覆盖为暖墨色）；`role="tooltip"`、`aria-describedby`。
- 添加说明：在任意按钮 / 元素加 `title="说明"` 或 `data-tooltip="说明"` 即可自动获得自定义 Tooltip；需要快捷键后缀时加 `data-tooltip-shortcut="Ctrl+Z"`。**注意**：悬停时 `title` 会被临时移除，自动化测试应使用 `aria-label` 或 `data-*` 选择器，而不是依赖悬停后的 `title`。

### 10.3 键盘与焦点

- `App.tsx` 全局：`Ctrl/Cmd+Z` 撤销，`Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y` 重做（输入框 / CodeMirror 内不接管）；`Ctrl/Cmd+Backquote`（反引号）打开 / 关闭日志与终端（弹窗 / 确认框打开时不响应，输入框内也生效）；`Esc` 关闭确认框 / 弹窗（焦点在输入框 / 文本域 / 下拉框时先让控件处理；Help 弹窗自行处理）/ 收起日志与终端面板；开启 / 关闭 Tooltip 也会响应 Esc。
- `StageWorkspace.tsx`：`Space` 播放 / 暂停（焦点在按钮上时让位给按钮，输入框 / 代码编辑器不触发）；`Delete/Backspace` 删除选中事件；`Esc` 取消事件选中；方向键移动选中 sprite。
- 指针按下非按钮区域时释放按钮焦点，避免之后空格误触上一个工具按钮。

## 11. 安全与隐私

- 没有后端、没有遥测；数据只在浏览器本地。
- 表达式求值器不使用 `eval` / `new Function`；条件不可能执行任意代码。
- 用户上传的 SVG 作为 `<img>` 与 `fetch` 读取（不是内联 HTML / 脚本执行）；仍建议只导入你信任的素材文件，在 Ren'Py 端按常规素材安全实践处理。
- 导出脚本中的文本会转义 `"`、`\`、换行与 `[`；用户仍可在叙述中写入 Ren'Py 文本标签（`{w}` 等）——这是预期能力，但也意味着不要将不可信文本直接当剧本导出。
- 浏览器存储可能被隐私模式 / 配额限制；`saveStatus` 会显示失败状态。
- 静态资源无 CDN 外链（E2E 时不访问网络）。
- 本地启动器（`scripts/serve.mjs`）的终端与 Ren'Py 对接 API 默认只监听 `127.0.0.1`，用每次启动生成的随机令牌 + 同源 / `Sec-Fetch-Site` 检查防止跨站调用；终端仍会以当前用户权限执行用户输入的命令，Ren'Py 对接则只调用配置的 SDK 可执行文件与固定参数、只写目标工程 `game/` 与 `.stagelab-backup/`（详见 §20）。可用 `STAGELAB_DISABLE_TERMINAL=1` 同时禁用两者，或 `STAGELAB_DISABLE_RENPY=1` 单独禁用对接。`--lan` 模式还会绑定 `0.0.0.0`，并对所有 `/api/*` 返回 403、强制关闭终端与对接，只提供静态页面（供 Android 同 Wi-Fi 打开 `/writer/` 等）。

## 12. 扩展指南

### 12.1 新增事件类型（示例步骤）

1. `src/types.ts`：定义新的 `XxxEvent`（扩展 `BaseEvent`），加入 `StageEvent` 联合类型；在 `EVENT_LABEL` 中加标签；必要时补文案。
2. `src/lib/compiler.ts`：`compileEvent` 增加分支与实际 Ren'Py 输出（含注释）；`computeStageLength` / `eventEnd` 如需新时长规则一并更新。
3. `src/lib/preview.ts`：若事件影响画面 / 声音 / 变量，扩展 `PreviewState` 与 `getPreviewState`。
4. `src/lib/lanes.ts`：把它放入合适的轨道（或新增轨道），定义片段、可裁剪性、最小长度、标题；更新 `Timeline` 的插入按钮与样式。
5. `src/lib/factories.ts`：加 `InsertKind`、默认事件与校验（缺前置数据时抛中文错误）。
6. `src/lib/validator.ts`：加引用 / 语义检查与 `code`。
7. `src/components/Inspector.tsx`：加检查器与 `describe` 标题；如有条件 / 变量，加编辑器。
8. 测试：`tests/compiler.test.ts`、`validator.test.ts`、`preview.test.ts`、`lanes.test.ts`、`exporter.test.ts`；E2E 加一条插入 / 编辑 / 删除 / 导出路径。
9. 文档：在 `docs/data-and-script-reference.md`、`docs/export-and-renpy-guide.md` 与 README 增补字段和生成规则。

### 12.2 新增镜头 / 屏幕特效

- 只需 `camera` 的：在 `stage_transforms.rpy` 生成器里加 ATL transform；`compiler.ts` 的 `compileEffect` 加映射；`types.ts` 的 `EffectType` / `EFFECT_LABEL`；`preview.ts` 的相位计算（可普通叠加）；`PreviewStage` 的渲染；`lanes.ts` 的最小长度与 CSS 颜色；`Inspector.tsx` 的 `detail` 文案；`validator.ts` 的 camera 重叠列表；测试 + 文档。
- 需要 screen 的：在 `generateEffects` 生成 screen + ATL（最好让 `timer` 自动 `Hide`）；预览用叠加层近似。

### 12.3 新增转场

- `types.ts` 的 `TransitionName` / `TRANSITION_LABEL`；`compiler.ts` 的 `TRANSITIONS` 白名单（未知回退 `dissolve`）；`preview.ts` 的 `transitionDuration` 与背景渲染近似；检查器选项自动来自类型 / 标签；补充测试。

### 12.4 新增主题

- 在 `:root[data-theme='...']` 定义变量；在 `theme-light.css`（或新文件）用根作用域覆盖硬编码暗色组件；在 `store.ts` 的 `ThemeMode` 扩展类型、`readInitialTheme` 与 TopBar 开关；`index.html` / `main.tsx` 的预设脚本同步。
- 新增 CSS 时注意不要把 `.stage-scaler` 内的内容纳入主题，以保持预览的中性。

### 12.5 新增生成脚本文件

- 在 `compiler.ts` 增加生成函数与 `compileProject` 输出、`GENERATED_FILE_NAMES` 顺序；更新 `getEffectiveScriptFiles`；`validator.ts` 的 `generatedNames`；`store.ts` 的 `GENERATED_NAMES`；导出与界面文件树；测试。

### 12.6 添加 Tooltip

- 普通说明：给元素加 `title` 或 `data-tooltip`。自动接管，无需改 `TooltipLayer`。
- 需要显示快捷键：`data-tooltip-shortcut="Ctrl+Z"`（同时仍可保留原生 `title` 作为无 JS 回退 / 无障碍信息）。
- 特殊区域不希望显示：加 class `no-tooltip`。

## 13. 质量保障与测试结构

- `npm run typecheck`：`tsc -b`，strict 模式。
- `npm test`：Vitest 14 个文件 119 项，覆盖 compiler / validator / preview / expr / lanes / exporter / fonts / ui / frontend / steamAchievements / renpyLink / writerImport / logger / terminal。
- `npm run e2e`：Playwright 30 步，需本地启动器（`npm run preview`，含终端 API）与 Chrome；第 23 步为开场 / 菜单 / 多套 UI，第 24 步为 Steam 成就编辑器，第 25 步为右键快捷菜单，第 26 步为时间轴 UI 切换，第 27 步为对话界面，第 28 步为字体与排版，第 29 步为画面图层与素材摆放，第 30 步为写作 App 导入；详细步骤和断言见 [testing-and-acceptance.md](testing-and-acceptance.md)。
- `npm run docs:check`：Markdown 相对链接与锚点检查；`npm run check:server`：本地启动器 API 冒烟测试（需先运行 `npm run preview`）；`npm run check:renpy`：Ren'Py 对接隔离自检（需先 `npm run build` + Chrome；fake SDK / fake 工程；输出截图 29–31）。
- E2E 的 `page.on('pageerror')` 与 `console.error` 会在结束时断言为空（过滤 favicon）；每个步骤截图写到 `screenshots/`。
- 建议的提交前门槛：`npm run typecheck && npm run build && npm test`；改动 UI / 交互 / 主题 / Tooltip 时再跑 `npm run e2e` 并检查新截图。

## 14. 性能与已知架构限制

- 整个 project 每次 `mutate` 都用 `structuredClone` 克隆；对演示规模（4 个舞台、20 个素材）足够快；超大工程或大量上传素材（data URL）会明显变慢。优化方向：按舞台 / 字段做不可变更新而不是整树克隆，或在拖拽 / 输入时更多使用 transient 路径。
- 预览每帧通过 React 重渲染，事件很多时可能出现掉帧；当前以演示规模为目标。
- IndexedDB 保存整个工程（包含 data URL），受浏览器配额限制；25MB / 30MB 的单文件上限是为了避免一次保存过大。
- 没有后端同步、协作与多工程管理。
- 没有 Ren'Py 解析器（不能反向导入 `.rpy`）；预览不是 Ren'Py 运行时。
- 路线图是绝对定位 + SVG 轻量实现，没有虚拟化；节点多时性能与可读性会下降。
- 自动化浏览器测试仅覆盖 Chrome（headless），Firefox / Safari 未验证；移动端不是目标场景。
- 主题覆盖依赖类名选择器，新增组件时如果引入硬编码暗色，需要同步在 `theme-light.css` 补规则。

## 15. 本地启动器、日志与终端

### 15.1 启动器（`scripts/serve.mjs` + `StageLab.bat`）

- `StageLab.bat` 仅做环境检查 / 首次构建 / 调用 Node：`chcp 65001`、`where node`、若 `dist/index.html` 或 `dist/writer/index.html` 不存在则按需 `npm install` + `npm run build`，然后 `node scripts/serve.mjs --open %*`；出错时 `pause`。`Writer.bat` 只是调用 `StageLab.bat --lan --open-writer %*`。
- `scripts/serve.mjs` 只使用 Node 内置模块（`http`、`fs`、`path`、`os`、`crypto`、`child_process`、`url`），职责：
  1. 静态托管 `dist/`（MIME、防路径穿越、`Cache-Control: no-cache`、`X-Content-Type-Options: nosniff`）；
  2. `GET /api/session` 返回 `{ app, token, cwd, platform, node, port, logsFile, serverTime, terminal }`；令牌每次启动随机生成（32 字节）；
  3. 鉴权 API：`GET /api/server-logs`、`POST /api/terminal/exec`、`POST /api/terminal/stop`。要求 `X-StageLab-Token`，并检查 `Origin` / `Sec-Fetch-Site` 拒绝跨站；
  4. 端口从 `BASE_PORT` 开始尝试（`EADDRINUSE` 时先探测同端口 `/api/session` 是否同一项目根的 StageLab，是则打开浏览器并退出；否则顺延，最多 20 个）；
5. `--open` / `STAGELAB_OPEN=1` 时调用平台命令打开浏览器（Windows `cmd /c start`，macOS `open`，Linux `xdg-open`）；`--open-writer` 时打开 `/writer/` 而不是根页面；
  6. 后端日志环形缓冲（500 条）+ 追加写入 `logs/server.log`（启动、终端命令开始 / 结束、错误、停止请求等；不写终端 stdout 全文）。
  7. Ren'Py 对接 API（`/api/renpy/*`，全部要令牌 + 同源，且仅在终端启用且非 LAN 时可用）：读取 / 保存配置、目录浏览、同步写入（先备份后原子写入，保护核心文件）、运行 SDK Lint / 启动游戏（detached）、打开文件夹；细节见 §20。
- `npm run preview` → `node scripts/serve.mjs`（不自动开浏览器）；`npm run launch` → `--open`；`npm run writer` → `--lan --open --open-writer`；`npm run preview:vite` 保留原始 Vite preview。`npm run dev` 仍是 Vite 开发服务器（无 `/api/*`，因此 Ren'Py 对接也不可用）。`STAGELAB_DISABLE_TERMINAL=1` 同时关闭终端与 Ren'Py 对接；`STAGELAB_DISABLE_RENPY=1` 只关闭 Ren'Py 对接；`STAGELAB_CONFIG_DIR` 改配置目录；`STAGELAB_RENPY_LINT_TIMEOUT_MS` 改 Lint 超时。
- 目录路由：`/writer/` → `dist/writer/index.html`；`/writer` 无尾斜杠时 302 到带斜杠；`.webmanifest` 使用 `application/manifest+json`。`--lan` 下设备输出会列出所有非回环 IPv4 地址（家庭 Wi-Fi / VPN 等）。
- `StageLab.bat` 的末尾参数原样传给 `serve.mjs`，因此 `StageLab.bat --no-open --port 4181` 可用于测试或无浏览器环境（`--open` 在前、`--no-open` 在后，后者优先）。

### 15.2 终端执行链路

```text
LogDock.runCommand()
  ├─ 内置命令（help / info / lint / theme / open / logs / clear）→ 直接修改 store / logger
  └─ 其它命令 → terminal.ts executeSystemCommand()
        POST /api/terminal/exec {command} + X-StageLab-Token
              │
              ▼
        serve.mjs startTerminalCommand()
          spawn(command, { shell: true, cwd: ROOT, env: { NO_COLOR, FORCE_COLOR, STAGELAB_TERMINAL } })
          流式输出 application/x-ndjson: start / stdout / stderr / exit / error
              │
              ▼
        terminal.ts 读取 ReadableStream → 按行切分 / 去 ANSI → 回调 LogDock
              │
              ▼
        logger.addLog(..., source: 'terminal') → 终端页与导出日志
```

- 一次只允许一条系统命令（模块级 `runningSession`）；并发请求返回 409。
- 超时：`STAGELAB_TERMINAL_TIMEOUT_MS`（默认 120s）；服务端 `setTimeout` 后发 stderr 提示并 `killTree`，`exit` 标记 `timedOut`。
- 输出上限：约 400KB 字符；超出后截断并终止命令（`exit.killed`）。
- 停止：`POST /api/terminal/stop` → 标记 killed 并 `killTree`；Windows 用 `taskkill /pid <pid> /T /F`，否则 `SIGTERM` + 1.5s 后 `SIGKILL`。
- 客户端断开：`res.on('close')` 时终止子进程，避免留下孤儿；退出 / 超时 / 错误都会清理 `runningSession`、定时器与响应。
- 客户端解析 `terminal.ts` 中的 `createLineSplitter`：跨 chunk 累积，处理 `\r\n` 与单独 `\r`，空行忽略，超长行（>12000 字符）强制输出；`stripAnsi` 去掉颜色 / 控制序列。
- `LogDock` 的状态：`tab`（输出 / 终端）、`filter`（全部 / 错误 / 警告）、`backend` 检测结果、`input`、`busy`、`history`；历史用 `↑` / `↓` 浏览，最多 80 条（仅本次页面会话）。
- 内置命令不访问后端：`lint` 复用 `validateProject(store.project)`；`theme` / `open` 调用 store；`logs export` 复用导出函数；`info` 读取 store 并触发后端检测。
- 系统命令的工作目录固定为项目根目录（`serve.mjs` 的 `ROOT`），**不接受客户端传入 cwd**；命令字符串长度上限 4000，请求体上限 64KB。
- 退出码 / 超时 / 终止会以 `exit` 事件显示为终端中的状态行，并进入日志（error / info）。

### 15.3 日志系统与导出

- `src/lib/logger.ts`：
  - 模块级 `entries` 环形数组（`LOG_LIMIT=2000`）、`stats` 缓存（`{ total, errors, warnings }`），`subscribeLogs` / `getLogs` / `getLogStats` 供 `useSyncExternalStore` 使用（快照只在 add / clear 时替换）；
  - `addLog(level, source, message, detail?, tag?)` 截断长消息 / 详情并通知订阅者；`clearLogs()` 清空并通知；
  - `installRuntimeLogging()`（`main.tsx` 在 `createRoot` 前调用，幂等）：包装 `console.error / warn / info`（仍调用原方法）、监听 `window.error`（含资源错误）与 `unhandledrejection`；写入一条 system 启动日志；
  - `formatConsoleArgs`：把 Error 的 message / stack、对象 JSON、多参数整理成 message / detail；
  - `formatLogReport`：按「元信息 → 前端日志 → 后端日志」生成纯文本报告，供 `LogDock` 下载；
  - `formatLogTime` / `formatLogClock`：本地时间显示。
- store 集成：`showToast` 将错误记 `error / app`、信息记 `info / app`、成功记 `debug / app`；自动保存失败、`hydrate` 的加载结果写入应用日志；`logPanelOpen`、`setLogPanelOpen`、`toggleLogPanel` 属于界面状态。
- `LogDock.tsx` 常驻挂载（不随开关卸载，保证关闭后仍在运行的系统命令继续写入日志）；`is-open` 控制显示，`aria-hidden={!open}`；`Ctrl + 反引号` 与 `Esc` 由 `App.tsx` 处理；顶部按钮显示 `getLogStats().errors` 角标。
- 输出页过滤 `source === 'terminal'` 的条目，终端页只显示 `source === 'terminal'`；导出时使用全部条目（含终端）+ 通过 `fetchServerLogs()` 获取的后端日志。导出成功后追加的「已导出」提示与 Toast 发生在报告生成之后，因此不在该报告中。
- 日志不落浏览器持久化存储；刷新 / 关闭页面即丢失。后端摘要落盘 `logs/server.log`（追加、无轮转；目录已在 `.gitignore`）。
- 安全：令牌只在 `terminal.ts` 的内存变量与 `/api/session` 响应中；不进入日志 / 导出报告；命令回显与导出日志可能包含敏感参数，文档已提示脱敏。

### 15.4 文件与入口

| 文件 | 职责 |
|---|---|
| `StageLab.bat` | Windows 一键启动外壳（ASCII、CRLF） |
| `scripts/serve.mjs` | 静态服务、会话令牌、终端流式 API、后端日志、打开浏览器、端口回退 |
| `scripts/check-server-api.mjs` | 启动器 API 冒烟脚本（`npm run check:server`，需先启动服务） |
| `src/lib/logger.ts` | 日志缓冲 / 订阅 / console 与运行时捕获 / 报告格式化 |
| `src/lib/terminal.ts` | 后端探测 / NDJSON 流式命令 / 停止 / 后端日志 / ANSI 与分线 |
| `src/components/LogDock.tsx` | 日志与终端面板 UI、内置命令、系统命令、导出 |
| `tests/logger.test.ts`、`tests/terminal.test.ts` | 上述模块的单元测试 |
| `logs/server.log` | 运行期后端摘要（忽略提交） |

### 15.5 验证

- 单元测试：`logger.test.ts` 5 项、`terminal.test.ts` 3 项；含 UI / 功能 / 按钮 / 开场菜单 / Steam 成就 / Ren'Py 对接 / 写作导入 / 字体排版 / UI 切换 / 对话界面测试后总计 119 项（14 个文件）。
- E2E 第 21 步（共 30 步）：在真实 Chrome 中捕获 `console.error`、执行 `info` 与 `node -v`、验证退出码与导出日志内容；E2E 必须连接本地启动器。第 22 步覆盖 UI 编辑器与功能按钮，第 23 步覆盖开场菜单（Logo / 四类菜单 / 多套 UI 套件），第 24 步覆盖 Steam 成就编辑器，第 25 步覆盖右键快捷菜单，第 26 步覆盖时间轴 UI 切换，第 27 步覆盖对话界面，第 28 步覆盖字体与排版，第 29 步覆盖画面图层与素材摆放，第 30 步覆盖写作 App 与 StageLab 导入。
- 启动器 API 额外用 `npm run check:server` 验证：无令牌 401、跨站 Origin 403、并发 409、`node -v` 流式输出、`stop` 终止进程树、`/api/server-logs` 可读、`/api/session` 字段。
- `StageLab.bat --no-open --port 4181` 已实测可自动找到 Node、启动服务并响应 `/api/session`。
- 未验证：macOS / Linux 上的浏览器自动打开、Windows 以外的 shell 行为、超长 / 超大量输出的真实压力、恶意本地进程 / 非浏览器客户端威胁模型。

## 16. UI 自定义编辑器与功能按钮

### 16.1 数据与流程

- `Project.features: FeatureDef[]` 与 `Project.uiButtons: UiButtonDef[]` 是工程数据，随工程 JSON / IndexedDB 保存；`selectedFeatureId` / `selectedUiButtonId` / `selectedUiSetId` 是界面状态。功能类型包含 `achievements / save / load / preferences / settings_menu / ingame_menu / pause_menu / custom`。
- `UiEditorView.tsx` 是「界面」页；它只通过 Store Action 修改数据：`addFeature` / `updateFeature` / `deleteFeature`、`addUiButton` / `updateUiButton` / `deleteUiButton`、`selectFeature` / `selectUiButton`、`selectUiSet`、`selectStage`、`checkpoint` / `commitTransient`。`UiEditorView` 按当前舞台与 `selectedUiSetId` 过滤按钮，`addUiButton` 将按钮归入当前选中的 UI 套件；`deleteFeature` 同时移除引用该功能的舞台按钮与菜单按钮。
- `ui.ts` 是纯函数库：参考标准常量、`clampButtonSize` / `clampButtonCenter`、`aspectLabel`、`normalizeHexColor`、`buttonCssStyle`、`buttonSvg` / `buttonSvgAssetPath` / `buttonSvgFrameBorder`、`featureScreenName` / `stageUiScreenName`、`featureActionSummary`。验证与编译共用这些函数与 `expr.ts`。
- `factories.ts`（`src/lib/factories.ts`）提供 `makeFeature` / `makeAchievement` / `makeUiButton` / `cloneUiButton`；`makeAchievement` 默认 `steamApiName` 按 id 推导、`rare: false`、`iconAssetId: null`，`makeFeature('achievements')` 的首个成就使用 `uniqueSteamApiName(project, 'ACH_NEW_ACHIEVEMENT')`；`seed.ts` 演示工程预置 1 个成就功能（5 个成就，全部带 `ACH_*` API 名称，仅「没有忘记的雨」为稀有，图标为空，App ID 为空）与 1 个序章按钮。成就编辑由新的 `AchievementsView` 与「界面」页共享同一份数据（见 §21）。

### 16.2 编辑器交互

- 预览按可用空间等比缩放 1920×1080 的 `.ui-design-stage`；背景 / 可选模拟对话框 / 可选安全框与网格在底层，按钮在中间，选中时显示 outline 与右下角 `.ui-resize-handle`。
- 拖动按钮与缩放手柄都使用 window 级 `pointermove` / `pointerup`；开始时 `checkpoint()`，中途 `updateUiButton(id, patch, { history: false })`，结束 `commitTransient()`；`Shift` 吸附 8px；位置 / 尺寸经 `clampButtonCenter` / `clampButtonSize` 夹紧；宽高比锁定时缩放按基准比例计算。
- 左侧功能菜单 / 列表与右侧属性面板共用同一 selected 状态；选中按钮会清除功能选中，选中功能会清除按钮选中（Store 保证互斥）。切换舞台时 `selectStage` 清除 `selectedUiButtonId`；切换 UI 套件时 `selectUiSet` 清除按钮选中；删除功能 / 舞台时 Store 清理相关按钮与选中项。顶部 UI 套件选择器与「开场菜单」页共享 `selectedUiSetId`。
- 预览是 DOM/CSS 近似：按钮用 `buttonCssStyle`（背景 / 描边 / 圆角 / 字体 / hover 变量）；导出用同一套数值生成的 9-slice SVG 和 screen 属性；编辑器字体与 Ren'Py 项目 GUI 字体可能不同。

### 16.3 编译与导出

- `generateUi`（在 `compileProject` 中排第 6 个生成文件，共 7 个）生成：`define config.steam_appid`（合法非空 App ID）；成就功能的 `init python` / screen 与全局注册 / 自动解锁回调；舞台按钮 screen（多套 UI 时为每个套件的 `stagelab_ui_<set>_<stage>` 加舞台级分发器）。有效按钮 = 所属舞台存在 + 绑定功能存在且目标合法 + 可见条件可解析（`evaluateExpression`）。无效按钮被跳过并留待体检报错。
- `script.rpy` 的每个舞台在场景 / 转场后输出所有 `stagelab_ui_*` 的 `hide screen`，再对当前舞台输出 `show screen`；最后舞台无后继时在 `return` 前 `hide` 当前按钮。`hide screen` 对未显示 screen 为空操作（Ren'Py 文档）。
- 按钮 screen `zorder 150`（screens 层）；成就浏览 screen 为 `modal True` / `zorder 200`。动作按功能生成 `Show` / `ShowMenu` / `Jump`；存档 / 读档 / 设置依赖目标项目默认 GUI，自定义目标由用户提供。
- `getGeneratedUiAssets` 为每个有效舞台按钮生成 idle / hover 96×96 SVG；`getGeneratedFrontendAssets` 为每个有效菜单按钮生成同格式 SVG。`exporter.ts` 在用户素材之后写入 `game/ui/generated/`，确保同名文件不覆盖生成背景。`buildExportReadme` 与导出弹窗的 ZIP 树同步列出 `stage_ui.rpy`、`stage_frontend.rpy` 与 `ui/generated/`。
- 手动覆盖 `stage_ui.rpy` 时导出尊重覆盖内容，但仍会写出当前按钮的 SVG；这是有意行为（脚本与资源分别由工程数据驱动），覆盖内容需自行保证文件名一致。

### 16.4 验证与边界

- 单元测试：`tests/ui.test.ts`（4 项）、`tests/frontend.test.ts`（7 项，开场 Logo / 菜单 / 多套 UI）、`tests/compiler.test.ts` 新增 2 项、`tests/validator.test.ts` 新增 1 项、`tests/exporter.test.ts` 新增 2 项（`stage_ui.rpy` 与 `stage_frontend.rpy`）。
- E2E 第 22 步：参考标准、拖动 / 手柄缩放 / 数值 / 预设 / 对齐、功能新建 / 改名、切舞台导入按钮、成就增删、舞台预览点击成就按钮、脚本页检查生成结果；截图 `16-ui-editor.png`、`17-stage-achievements.png`、`18-ui-generated-script.png`。第 23 步覆盖开场 Logo、四类菜单与多套 UI 套件（截图 25–28）。
- 1366px 下「界面」导航不溢出：1440px 以下隐藏自动保存文字；`ui-editor-view` 的栅格在 1380 / 1180px 断点调整。
- 已知边界：舞台按钮是舞台级而非时间轴事件；舞台按钮不会写进 Ren'Py 主菜单（主菜单由「开场菜单」页生成 `screen main_menu()`）；成就 / 可见条件在浏览器只使用表达式子集预览；导出的游戏里解锁由 interaction 开始时的回调 `eval` 并持久化（解锁后不撤销），screen 只读 `achievement.has`；`Frame("*.svg")` 与生成 screen 未在 Ren'Py SDK 实机运行（环境无 SDK）；Steam 注册 / 同步 / 回调与 App ID define 未在真实 Ren'Py / Steam 验证（见 §21）；自定义功能不生成目标界面。详见 [ui-editor-guide.md](ui-editor-guide.md)、[menus-and-splash-guide.md](menus-and-splash-guide.md) 与 [steam-achievements-guide.md](steam-achievements-guide.md)。

## 17. 墨稿写作 PWA 与 StageLab 导入

### 17.1 写作 PWA（`public/writer/`）

- **不经过 Vite 打包**：`public/writer/index.html`、`app.js`（原生、`defer` 加载的单文件脚本，无框架）、`writer.css`、`manifest.webmanifest`、`sw.js` 与图标由 Vite 从 `public/` 原样复制到 `dist/writer/`；无第三方依赖，不使用 React/TS，方便在手机上独立加载、部署到任意静态托管。
- **状态**：单例 `state = { version: 1, currentProjectId, projects: [{ id, name, author, timestamps, scripts, notes }] }`；数据保存在浏览器 `localStorage['stagelab-writer.v1']`。`loadState` 先校验 / 归一化，损坏时回退到示例项目并提示。`normalizeProject` 可作为备份 / 导入的清洗层。（旧 APK 原生桥接入口见 §18，仅遗留兼容。）
- **路由**：hash 路由 `#/`、`#/p/<pid>/scripts|notes|export`、`#/p/<pid>/script/<sid>`；手机浏览器后退自然回到上一层；`window.close` 无。`render()` 按路由替换 `#app` 内容，再 `bindHome / bindProject / bindEditor` 绑定输入事件；按钮通过 `#app` 上的事件委托（`data-action` / `data-tab` / `data-insert` / `data-install`）处理。
- **保存**：结构变更 `persistNow`，输入类 `scheduleSave`（360ms 防抖）；`[data-save-state]` 显示状态；`beforeunload` / `visibilitychange` / 路由切换时 flush；存储失败用 Toast 报错。正文输入不触发整页重绘，避免移动端光标跳动。
- **编辑**：首页 / 项目 / 灵感 / 导出 / 编辑器视图；文本域 `#script-text` 始终 flex 填充（不 autoGrow），灵感便签用 `.auto-grow` 在输入时按 `scrollHeight` 调整。格式工具条只修改当前 textarea 并同步 script 数据。
- **导出 / 备份**：`buildStagewriterDraft(project)` 生成 `format:'stagelab-writer'` 文件；`buildBackup()` 生成全量状态；`handleRestoreFile` 支持备份（替换本机数据）与剧稿（作为新项目）两种导入；`downloadText` 用 Blob + 临时 `<a>`；分享优先 Web Share（`navigator.canShare({files})`）。
- **PWA**：`manifest.webmanifest` 使用相对路径（`start_url: './'`、`scope: './'`），可部署在任意子路径；`sw.js` 预缓存 app shell，导航与 app.js / writer.css 采用网络优先、离线回退缓存，其余同 scope 资源缓存优先；注册仅在 safe context 成功，HTTP 局域网下静默失败但仍可在线使用。安装提示与离线状态在首页 / 导出页按钮中处理；`scripts/gen_writer_icons.py` 可重复生成图标。
- **遗留原生桥接分支**：`app.js` 启动时仍会检测 `window.StageWriter`；存在时隐藏 PWA 安装与 StageLab 外链、跳过 service worker 注册，`saveNativeFile` / `shareFile` 走旧原生桥入口。**APK 壳与原生端已移除**，该分支仅作未使用的兼容代码保留；浏览器环境不会进入该分支，保持原有下载 / Web Share 行为（见 §18）。

### 17.2 导入链路（`src/lib/writerImport.ts` + TopBar + 弹窗）

```text
写作 App 导出 .stagewriter.json
        │
TopBar（工程菜单 → 导入写作 App 剧稿…）读取文件（≤4MB）并 parseWriterDraft 校验
        │
WriterImportDialog 选择 新建工程 / 追加到当前工程，切换灵感注释文件开关
        │  useMemo: planWriterImport(draft, currentProject, mode, { includeNotes })
        ▼
planWriterImport：parseWriterScriptText → flatScenes → 角色 / 占位背景 / 舞台链 → 事件与选项目标 → notes 文件
        │  确认
applyWriterImport(plan)：替换 project、重置历史、选中首舞台、切到舞台页、保存、写日志
```

- `parseWriterScriptText` 为纯文本状态机：维护当前场景、待结算选择与行号；`flushChoice` 在任何非选项内容前、场景切换与文件结束时结算，保证选项块在 blocks 中的顺序；解析器不保留空场景并输出行号警告。
- `planWriterImport` 两遍构建：第一遍为展平场景创建空舞台（供选项目标解析与 `nextStageId`）、占位背景、角色映射；第二遍按块生成 `DialogueEvent` / `ChoiceEvent`，并统计摘要。输入不做变更（`new` 从 `createBlankProject` 重建，`append` 用 `structuredClone`）。目标解析使用同手稿 map → 全局场景标题 map → 现有舞台 name/label map；自动目标只对「场景最后一个块是选择」且存在下一场景的情况生效。
- 占位背景是 `data:image/svg+xml;charset=utf-8,` + `encodeURIComponent(writerPlaceholderSvg())` 的 `Asset`；导出时 `fetchAssetBlob` 直接 fetch data URL，写入 `bg/writer_placeholder*.svg`。它不含文字，兼容 Ren'Py NanoSVG 限制。
- 灵感注释文件按当前 `customFiles` 去重命名，每条便签每行都加 `#` 前缀，确保导出后是合法 Ren'Py 注释；不进入生成文件列表，不会与 `GENERATED_FILE_NAMES` 冲突。
- 预览与提交共用同一 `planWriterImport` 结果；弹窗内重算成本低（纯数据），保证所见摘要与导入结果一致；切换模式 / 笔记开关会重新计算。

### 17.3 手机 PWA 与局域网启动

- `serve.mjs` 新增 `LAN_MODE`、`OPEN_WRITER`、`--lan`、`--open-writer`；LAN 模式绑定 `0.0.0.0`、禁用 API、跳过「已有 loopback 实例」短路（否则无法真正监听局域网），启动时打印所有非回环 IPv4 的 `/writer/` 与根地址；`/api/*` 一律 403。
- `serveStatic`：`/writer/` → `dist/writer/index.html`；无尾斜杠的目录 302；`.webmanifest` 新 MIME；`--open-writer` 控制 `openBrowser` 的目标 URL。
- `Writer.bat` 只调用 `StageLab.bat --lan --open-writer`；`StageLab.bat` 构建检查要求同时存在 `dist/index.html` 与 `dist/writer/index.html`；`npm run writer` 等价于 `--lan --open --open-writer`。根目录的 `Writer.bat` / `StageLab.bat` 为 ASCII 内容，避免控制台编码问题。
- 离线 PWA 安装依赖浏览器安全上下文：HTTPS 静态托管或 localhost；局域网 HTTP 仅用于即时在线写作。独立 APK 已移除（§18）；迁移 / 换设备用导出备份或 `.stagewriter.json`。

### 17.4 验证与边界

- 单元测试：`tests/writerImport.test.ts` 6 项（另在 E2E 第 30 步做端到端校验）；总计 14 文件 / 119 项、E2E 30 步。
- E2E 第 30 步：430×900 手机视口下 `/writer/` 新建项目 → 手稿（2 场）→ 已保存统计 → 格式帮助 → 灵感 → 下载 `.stagewriter.json` → StageLab 工程菜单导入 → 模式切换 → 新建工程（2 舞台、首舞台 4 事件）→ 检查 `writer_notes.rpy`；截图 19–22。该步骤会替换工程，因此排在整个 E2E 最后（Steam 成就为第 24 步，右键快捷菜单 / 时间轴 UI 切换 / 对话界面 / 字体与排版 / 画面图层与素材摆放为第 25 / 26 / 27 / 28 / 29 步）。
- 手动 / 临时脚本验证：service worker 安装后 `context.setOffline(true)` 刷新仍能打开首页；`serve.mjs --lan --port 4190` 与 `Writer.bat --no-open --port 4191` 的静态 / manifest / API 403 行为；使用 `samples/writer-demo.stagewriter.json` 导出的干净示例。
- APK：已移除，不再构建 / 签名 / 验证 / 分发；不再运行 APK 构建或 mock 原生模式测试（历史见 §18 与 CHANGELOG）。
- 边界：写作 PWA 数据不在 StageLab 工程 JSON 中，二者分别存储；导入会替换当前工程并清空历史（new / append 都重置）；写作格式不含 NVL / 变量 / 条件 / 素材；`writer_notes.rpy` 中的便签只是注释，编辑时不被解析；Ren'Py Lint / 实机与 Android 真机上的 PWA 安装 / 离线未验证。

## 18. 已移除的 Android APK 与遗留桥接（历史）

- **APK 交付已整体移除**：原 `android/`（WebView 壳、Manifest、资源、构建脚本、签名密钥）、`release/`（APK 与 `.sha256`）、APK 截图 `23-apk-embedded-home.png` / `24-apk-embedded-export.png`、`scripts/gen_android_icons.py` 与 `docs/android-apk-guide.md` 均不再存在于仓库；`package.json` 的 `apk` / `apk:fast` 脚本与 `serve.mjs` 的 APK 下载 / `.apk` MIME 已删除。历史记录见 [CHANGELOG.md](../CHANGELOG.md) 顶部。
- **当前支持的手机形态**：只有 `public/writer/` 的 PWA（§17）与 `Writer.bat` 局域网静态页面；数据在浏览器 `localStorage['stagelab-writer.v1']`，按 origin 隔离。
- **遗留兼容**：`public/writer/app.js` 仍保留检测 `window.StageWriter` 的分支（原 `loadData/saveData`、`saveFile`、`shareFile` 等原生桥接入口），仅用于避免旧缓存页面报错；仓库中已没有对应的 APK 壳、Provider、图标、构建产物或验证流程，也不作为产品功能宣传或测试。浏览器路径完全绕开该分支。

## 19. 开场、菜单与多套 UI 套件

### 19.1 数据模型与共享命名

- `Project.opening: OpeningConfig`（`logos: StudioLogoDef[]`）：每个 Logo 含 `name / imageAssetId / title / subtitle / backgroundColor / textColor / hintText / duration / fade / allowSkip / note`；`duration` 由 `logoDuration` 夹到 0.4–30 秒、`fade` 由 `logoFade` 夹到 0–5 秒。Logo 的顺序即数组顺序，也是 `stagelab_splash_logo_<N>` 的编号。
- `Project.uiSets: UiSetDef[]`：每套含稳定 `slug`、显示 `name`、`description`、备用 `condition`、`menus: Record<MenuKind, MenuScreenDef>`、`dialogue: DialogueUiDef` 与 `nvl: NvlUiDef`；`uiSets[0]` 永远是默认 / 初始套件。游戏内活动 UI 由 `UiSwitchEvent`（`type: 'ui_switch'`, `uiSetId`）与 `label start` 初始化决定；`condition` 仅在活动 UI 为空时作为备用。`MenuScreenDef` 含标题 / 副标题、背景素材 / 颜色、遮罩颜色 / 不透明度、标题与副标题的归一化位置 / 字号 / 颜色、`buttons: MenuButtonDef[]`；`MenuButtonDef` 的动作类型 `MenuActionType` 共 18 种，位置 / 尺寸 / 样式 / 可见条件 / 备注与舞台按钮同构。`DialogueUiDef` 含 `window`、`namebox`、`buttons`；`NvlUiDef` 含 `window`、`buttons`、`lineSpacing`。面板均有背景素材 / 背景色 / 描边 / 圆角 / 内边距 / 图片九宫格边距、中心 X/Y、基础宽高与 `scale`；快捷按钮与菜单 / 舞台按钮同构（文案 + 动作 + 位置 / 尺寸 / 样式）。
- `Project.dialogueUi` 是工程级开关 `{ enabled: boolean }`（默认 `false`）；关闭时不禁用编辑与预览，只影响生成与导出。
- `Project.uiButtons[*].uiSetId` 可选地指向所属 UI 套件；缺省或指向不存在的套件时按默认套件处理（sanitize 时归入默认套件）。`FeatureKind` 新增 `settings_menu` / `ingame_menu` / `pause_menu`，三者的动作分别是 `Show("stagelab_menu_settings" / "stagelab_menu_ingame" / "stagelab_menu_pause")`（`featureActionExpression`）。
- 命名与解析集中在 `src/lib/frontend.ts`（`MENU_KIND_ORDER`、`MENU_KIND_LABEL`、`MENU_ACTIONS_BY_KIND`、`menuSetScreenName`、`menuDispatcherName`、`stageUiSetScreenName`、`orderedConditionalUiSets`、`defaultUiSet`、`resolveUiSetForButton`、`uiSetRuntimeKey`、`uiSetAtTime`、`nextUiSetId`、`hasUiSwitchEvents`、`usesUiSwitchingState`、`logoDuration`、`logoFade`、`menuTitleSize`、`menuSubtitleSize` 等）。生成名只依赖稳定 slug / 舞台 label 与 Logo 序号，重命名显示名不会改变引用。
- 兼容与清洗（`store.ts`）：`sanitizeUiSets` 在缺失时回退到默认套件；首套 slug 强制为 `default`、条件强制为空；之后套件 slug 重复时追加 `_2` 等后缀，id 重复时重新生成；`sanitizeMenuScreen` / `sanitizeMenuButton` 为旧工程补齐字段、夹紧尺寸 / 位置并只接受已知动作（未知动作回退到该菜单的默认动作）；`sanitizeDialogueUi` / `sanitizeNvlUi` / `sanitizeDialoguePanel` / `sanitizeDialogueButton` 为旧工程补齐对话 / NVL 字段、夹紧尺寸 / 位置 / 缩放并只接受已知快捷按钮动作，同时给快捷按钮分配不冲突的 id；`sanitizeOpening` 在缺失时返回空开场，为旧 Logo 补齐字段；`sanitizeImportedProject` 为旧舞台按钮补 `uiSetId = 默认套件 id`，并补 `dialogueUi` / `dialogue` / `nvl`。种子工程带 1 个演示 Logo 与 1 套默认 UI（背景「黄昏教室」；对话 / NVL 默认几何、默认名牌与各 6 个快捷按钮，工程开关关闭），空白工程带空开场与默认 UI（无菜单背景）。演示 / 空白工程的默认菜单按钮数均为 4 / 8 / 6 / 6。

### 19.2 Store Action 与编辑器

新增 Action（`src/store.ts`）：

- UI 套件：`selectUiSet(id)`、`addUiSet() → id`（克隆默认套件四类菜单与菜单按钮，并克隆对话 / NVL 配置且重新生成其快捷按钮 id；名称「路线 / DLC UI」去重，slug `set_2` / `set_3`……，备用条件为空，不复制舞台按钮；Toast 指引改用时间轴切换）、`duplicateUiSet(id) → id`（克隆当前套件、名称加「副本」、slug 新分配、条件清空、菜单按钮与对话 / NVL 快捷按钮新 id、不复制舞台按钮）、`updateUiSet(id, { name?, description?, condition? })`（默认套件的 condition 被忽略）、`deleteUiSet(id)`（默认套件拒绝；否则移除套件及其舞台按钮，并把所有指向它的 `ui_switch` 事件改为默认套件、Toast 报告重定向数；选中回默认套件）、`moveUiSet(id, dir)`（默认套件不可移动；只调整备用条件 / 默认插入目标循环顺序）。
- 开场 Logo：`addStudioLogo() → id`、`updateStudioLogo(id, patch)`（duration / fade 夹紧）、`deleteStudioLogo(id)`、`moveStudioLogo(id, dir)`。
- 菜单：`updateMenuScreen(setId, kind, patch)`、`addMenuButton(setId, kind) → id | null`（默认动作：开始菜单 `start`，其它 `close_menu`；新标签 / 位置由 `makeMenuButton` 生成）、`duplicateMenuButton(setId, kind, buttonId) → id | null`、`updateMenuButton(setId, kind, buttonId, patch, opts?)`（默认 mergeKey 含按钮 id 与字段名；拖动 / 缩放时 `{ history: false }`）、`deleteMenuButton(setId, kind, buttonId)`。`deleteFeature` 一并清除引用它的舞台按钮与菜单按钮（`action === 'feature'` 且 `featureId` 匹配）。`selectedUiSetId` 是界面状态，由「界面」「开场菜单」「对话界面」页共享；切换舞台 / 套件会清除按钮选中。
- 对话 / NVL 界面：`setDialogueUiEnabled(enabled)`；`updateDialoguePanel(setId, mode, 'window' | 'namebox', patch, opts?)`（数值经 clamp，`mergeKey` 含套件 / 模式 / 部位 / 字段）；`updateDialogueNvlSettings(setId, { lineSpacing }, opts?)`；`addDialogueButton(setId, mode) → id | null`（默认选当前未使用的下一个动作，新按钮 x=50%）；`duplicateDialogueButton(setId, mode, buttonId) → id | null`（文案加「副本」、位置偏移并夹紧、id 新生成）；`updateDialogueButton(...)`；`deleteDialogueButton(...)`。面板拖动 `startMovePanel` / 尺寸手柄 `startResizePanel`、按钮拖动 / 缩放实现于 `DialogueUiView.tsx`，均使用 `checkpoint()` + `{ history: false }` + `commitTransient()`。

`FrontendEditorView.tsx` 三栏布局：左栏 = 页面导航（开场工作室 Logo + 四类菜单）+ 开场序列列表 / UI 套件列表（含新建、复制、上移 / 下移、删除）+ 当前套件设置（名称、描述、条件，显示即时解析错误）；中栏 = 标题区（菜单模式下有 UI 套件下拉框与「添加菜单入口按钮」跳转按钮）、参考条（1920×1080、9-slice、生成文件、入口 screen）、静态预览；右栏 = Logo 检查器 / 菜单画面检查器 / 菜单按钮检查器。预览缩放由 `ResizeObserver` 计算，设计空间 1920×1080。菜单 / 按钮拖拽先 `checkpoint()`、过程中 `updateMenuButton(..., { history: false })`、松手 `commitTransient()`；位置与尺寸经 `clampButtonCenter` / `clampButtonSize` 夹紧；`Shift` 吸附 8px。预览始终绘制全部按钮（不按 `visibleCondition` 过滤，也不判断动作是否有效）；顶部「添加菜单入口按钮」只切换到「界面」页，真正的功能新建与按钮导入在「界面」页完成。UI 套件条件输入用工程变量初值调用 `evaluateExpression` 给出即时语法错误提示。

`DialogueUiView.tsx` 同样是三栏：左栏 = ADV / NVL 模式导航、元素图层列表、共享 UI 套件列表（新建 / 复制 / 上移 / 下移 / 删除 / 改名 / 跳转到「开场菜单」管理菜单与备用条件）；中栏 = 示例背景舞台选择、1920×1080 静态预览、参考线、拖动与缩放手柄、添加按钮；右栏 = 面板 / 名牌 / 快捷按钮检查器与 NVL 行距。预览缩放与 `FrontendEditorView` 一样使用 `ResizeObserver`；面板用 `left/top:%` + 基础宽高 + `translate(-50%,-50%) scale(panel.scale)`，按钮用设计像素位置 / 宽高；检查器数值与拖拽都交给 Store clamp。预览角色 / 字体取工程首个合适的 ADV / NVL 角色作参考，预览图片背景按整图拉伸近似（导出用 `Frame` 9-slice）。启用开关调用 `setDialogueUiEnabled`，切换 UI 套件只改变编辑目标，不改变运行时的活动套件。

### 19.3 编译与导出

- `compileProject` 的文件顺序增加 `stage_frontend.rpy`（第 7 个），`GENERATED_FILE_NAMES` 同步包含它；`getEffectiveScriptFiles` 对 7 个生成文件应用 `scriptOverrides`。
- `generateSplash(project, annotations)`：无 Logo → 开启注释时只返回说明注释，不生成 `label splashscreen`；有 Logo → 每个 Logo 生成 `screen stagelab_splash_logo_<N>`（`add Solid(背景色)`、可选图片 `add "<fileName>" xalign 0.5 yalign 0.38`、可选标题 `text ... xalign 0.5 yalign 0.72 size 56 ... bold True`、可选副标题 `... yalign 0.81 size 22`、仅在 `allowSkip` 时显示提示文字 `... yalign 0.93 size 18 color "#ffffff99"`），`label splashscreen:` 按顺序 `show screen ... [with Dissolve(fade)]`、`$ renpy.pause(duration)` 或 `$ renpy.pause(duration, hard=True)`、`hide screen ... [with Dissolve(fade)]`，最后 `return`。`fade === 0` 时不输出 `with Dissolve`。标题 / 副标题 / 提示文字经 `screenText` 处理（`[` → `[[`、`{` → `{{`）；背景 / 文字色经 `normalizeHexColor` 回退默认色；图片仅当素材存在且不是音频时输出。
- `generateMenus`：若没有默认套件则直接返回。对每套 UI 的每类菜单生成 `screen stagelab_menu_<kind>_<setSlug>`：`add Solid(backgroundColor)`；若背景素材为图片 → `add "<fileName>" xalign 0.5 yalign 0.5`；`overlayOpacity > 0.005` 时 `add Solid(hexWithAlpha(overlayColor, opacity))`；标题 / 副标题按归一化中心换算为 `xpos` / `ypos`（像素）+ 中心锚点，字号经 `menuTitleSize` / `menuSubtitleSize` 夹紧；有效按钮由 `menuButtonsWithActions` 生成（条件解析失败或动作无法生成时跳过）。按钮由 `menuButtonBlockLines` 生成：中心坐标 + `xysize`、`Frame("ui/generated/...svg", n, n)` + `hover_background`、`action`、居中 `text`；有可见条件时整体包在 `if` 内。然后生成四类入口 screen：`main_menu`（`tag menu`）；`stagelab_menu_settings`（`modal True` / `zorder 230` / `key "game_menu" action Hide("stagelab_menu_settings")`）；`stagelab_menu_ingame` 与 `stagelab_menu_pause`（`modal True` / `zorder 220` / 各自的 `key "game_menu" action Hide(...)`）。多套 UI 时入口先 `if stagelab_active_ui_set:` 按项目顺序 `use` 每套菜单，外层 `elif condition` / `else` 回退 `orderedConditionalUiSets`（非默认、按列表顺序、条件非空且 `evaluateExpression(...).ok`）与默认套件；单套 UI 时保持旧的条件 / 直接 `use` 逻辑。
- `generateDialogueUi`：仅在 `project.dialogueUi.enabled === true` 且存在 UI 套件时输出，追加在 `stage_frontend.rpy` 末尾。对每套 UI 生成 ADV / NVL 内容 screen（`screen stagelab_say_<slug>(who, what)` / `screen stagelab_nvl_<slug>(dialogue, items=None)`）与命名的 ATL transform（`stagelab_dialogue_<adv|nvl>_<window|namebox>_<slug>`）；ADV 使用 `style_prefix "say"`、`window id "window"`、`text what id "what"`（`yalign 0.5`）、可选 `window id "namebox" style "namebox"` + `text who id "who"`，并追加 `if not renpy.variant("small"): add SideImage() ...`；NVL 使用 `style_prefix "nvl"`、`window id "window"` + `vbox id "vbox"`、`for d in dialogue` 的 `d.window_id` / `d.who_id` / `d.what_id`、`spacing` 与 `if items:` 的 `textbutton i.caption action i.action`。背景：图片素材 → `Frame("<fileName>", slice, slice)`；否则 `Frame("ui/generated/stagelab_dialogue_<mode>_<slug>_<window|namebox>.svg", border, border)`。快捷按钮由 `dialogueQuickButtonLines` 生成 `button`（`xpos` / `ypos` / 锚点 / `xysize` / `background` + `hover_background` / `action` / 居中 `text`），动作由 `dialogueQuickActionExpression` 映射。最后对每个 mode 生成原生入口 `screen say(who, what)` / `screen nvl(dialogue, items=None)`：单套 UI 直接 `use` 内容 screen；多套 UI 时按项目顺序 `if / elif stagelab_active_ui_set == "<slug>"`，默认套件放在 `else`；并生成 `screen quick_menu(): pass`。未启用时不输出任何代码，也不增加资源。
- `menuActionExpression`：`start → Start()`；`load / save / preferences → ShowMenu("load" / "save" / "preferences")`；`open_settings → Show("stagelab_menu_settings")`（设置菜单中直接跳过）；`close_menu → Hide(menuDispatcherName(kind))`（开始菜单中跳过）；`main_menu → MainMenu(confirm=True)`；`quit → Quit(confirm=True)`；`pref_display_window/fullscreen → Preference("display", "window" / "fullscreen")`；`pref_skip_seen/all → Preference("skip", "seen" / "all")`；`pref_transitions_all/none → Preference("transitions", "all" / "none")`；`feature` 使用绑定功能的 `featureActionExpression`（无效返回 null）；自定义目标须匹配 `RENPY_IDENT_RE`，否则跳过。组合规则：`kind === 'main'`（开始菜单是 Ren'Py 原生 screen，不隐藏自身）、`close_menu` 或 `pref_*` 直接返回动作；其余（浮层中离开当前菜单的动作，**包括 `open_settings`**）返回 `[Hide("入口 screen"), 动作]`。因此从游戏进行中 / 暂停菜单打开设置会生成 `[Hide("stagelab_menu_ingame"), Show("stagelab_menu_settings")]` / `[Hide("stagelab_menu_pause"), Show("stagelab_menu_settings")]`，关闭设置后直接回到游戏，且避免在 Ren'Py 原生 save / load / preferences 界面上方叠两个 modal 浮层；从开始菜单打开设置仍是直接 `Show("stagelab_menu_settings")`。设置内的 6 个 `pref_*` 保持设置打开，其余动作先隐藏设置；`close_menu` 即 `Hide` 当前浮层。
- `getGeneratedFrontendAssets(project)`：按 UI 套件 → 四类菜单 → `menuButtonsWithActions` 的顺序，为每个有效菜单按钮生成 `buttonSvg(button, 'idle' | 'hover')`，路径由 `buttonSvgAssetPath` 给出（`ui/generated/...`）。启用对话界面时继续追加：无图片背景的窗口 / 名牌 `dialoguePanelSvg`（`stagelab_dialogue_<mode>_<slug>_<window|namebox>.svg`），以及每个快捷按钮的 `dialogueButtonSvg(button, 'idle' | 'hover')`（`..._btn_<id>_{idle,hover}.svg`）；有图片背景的面板不生成 SVG。`exporter.ts` 在舞台按钮 SVG 之后写入这些文件。
- 菜单按钮的可见条件与 `MenuActionType` 的合法性在体检中分别报 `menu-button-condition` 与 `menu-button-action`；`close_menu`（开始菜单）/ `open_settings`（设置菜单）在编译时跳过。`stage_frontend.rpy` 与舞台按钮的 `script.rpy` hide/show 互不依赖：`script.rpy` 只使用 `generatedStageUiScreens` 返回的舞台级名称。
- 与「界面」页的衔接：`UiEditorView` 中 `FeatureKind` 顺序为 `achievements / save / load / preferences / settings_menu / ingame_menu / pause_menu / custom`；新建三种菜单入口功能后与其它功能一样导入为舞台按钮（`Show("stagelab_menu_*")`）；它们也可以作为动作 `feature` 绑定到菜单按钮。

### 19.4 对话 / NVL 界面（2026-12-28）

- **数据与默认值**：`Project.dialogueUi` 控制是否覆盖；每套 `UiSetDef` 带 `dialogue` / `nvl`。面板归一化中心、设计像素基础尺寸、`scale`（导出为 ATL `zoom`）；快捷按钮设计像素位置 / 宽高。默认 ADV 窗口 1400×240 @ (50%, 82%)、名牌 280×60 @ (28%, 70.5%)、NVL 窗口 1500×760 @ (50%, 52%)，各模式默认 6 个快捷按钮；旧工程缺失字段在 `sanitizeImportedProject` 中补齐，复制套件时快捷按钮重新生成 id。
- **新页面**：`DialogueUiView.tsx`（独立顶部「对话界面」标签，`AppTab` 新增 `'dialogue'`）与共享 `selectedUiSetId`；三种编辑对象（window / namebox / 按钮）、UI 套件列表与「管理菜单 / 备用条件」入口。预览参考舞台背景与首个非旁白角色；缩放由 `ResizeObserver` 计算，拖动 / 缩放先 `checkpoint()` 再用 `{ history: false }`，松手 `commitTransient()`。面板缩放用 CSS `transform: translate(-50%, -50%) scale(...)` 模拟 ATL `zoom`。
- **命名与辅助函数**：`src/lib/dialogueUi.ts` 提供 `DIALOGUE_QUICK_ACTIONS` / 标签、`dialogueQuickActionExpression`、`dialogueScreenName`、`dialogueDispatcherName`、`dialogueTransformName`、`dialoguePanelSvgAssetPath`、`dialogueButtonSvgAssetPath`、`dialoguePanelSvg`、`dialogueButtonSvg`、`dialoguePanelFrameBorder` / `dialogueButtonFrameBorder`、几何 clamp、`dialoguePanelRect` 与 `hexToRgba` 等；`buttonSvg*` 仍与舞台 / 菜单按钮共用。
- **生成与资源**：`generateDialogueUi` 追加到 `stage_frontend.rpy`；`screen say` / `screen nvl` 覆盖原生入口，`quick_menu` 为空 screen，屏幕内容按 UI 套件分开并由活动 `stagelab_active_ui_set` 分发（单套直连）。`getGeneratedFrontendAssets` 只为没有图片背景的面板生成 SVG，以及所有快捷按钮 idle / hover。
- **校验**：`validator.ts` 新增 `dialogue-panel-*` / `dialogue-button-*` / `dialogue-nvl-spacing` 检查；演示工程默认数据仍 0 error / 0 warning。
- **测试**：`tests/compiler.test.ts` 新增对话 / NVL 生成与资源测试，`tests/frontend.test.ts` 新增旧工程补齐测试，`tests/validator.test.ts` 新增对话界面校验测试；当前 14 文件 / 119 项。E2E 第 27 步覆盖页面编辑、启用开关与生成文本；第 28 / 29 步为字体排版 / 画面图层与素材摆放，第 30 步为写作导入。
- **边界**：真实 Ren'Py 对 `say` / `nvl` 覆盖、`use` + displayable id、`style_prefix` / 目标 `gui.rpy` 加载顺序、`quick_menu` 空 screen、9-slice 与 NVL `items` 的行为**未验证**；`history` / `save` / `load` / `preferences` 仍依赖目标工程 screen。详见 [ui-editor-guide.md](ui-editor-guide.md#10-对话与-nvl-界面页)。

### 19.5 验证、边界与文档

- 单元测试：`tests/frontend.test.ts` 10 项（默认套件与开场、`stage_frontend.rpy` 生成内容与 `key "game_menu"` 关闭键、hard pause / 无淡入淡出 / 空开场、多套 UI 活动分发 / 备用条件与舞台按钮命名、时间轴 UI 切换优先于备用条件与默认初始化、菜单动作 Hide / ShowMenu / 自定义 / 从暂停菜单打开设置的 `[Hide, Show]` 组合、三种菜单入口功能、条件与菜单按钮校验、旧工程对话 / NVL 配置补齐、素材摆放字段清洗）；`tests/exporter.test.ts` 7 项；当前合计 14 个文件 / 119 项。
- E2E 第 23 步（共 30 步）：打开「开场菜单」→ 添加第 2 个 Logo（标题 `STARLIGHT`、1.8s、关闭允许跳过）→ 检查 `hard=True` 提示与 screen 2 → 编辑开始菜单标题为「雨停之后 · 序」、添加「制作人员」按钮绑定 `custom_screen` 目标 `my_credits` → 检查暂停 / 设置菜单默认内容 → 新建 DLC 套件「夜篇 DLC」、备用条件 `route_akari`、独立开始菜单标题「夜篇 · 开始」→ 脚本页检查 `stage_frontend.rpy`（`label splashscreen`、`stagelab_splash_logo_2`、`main_menu`、`stagelab_menu_pause`、`use stagelab_menu_main_set_2`、`if route_akari:`、`use stagelab_menu_pause_set_2`）；截图 `25-frontend-logo.png`、`26-frontend-main-menu.png`、`27-frontend-ui-sets.png`、`28-frontend-generated-script.png`。测试后第 24 步成就编辑器、第 25 步右键快捷菜单、第 26 步时间轴 UI 切换、第 27 步对话界面、第 28 步字体与排版、第 29 步画面图层与素材摆放与第 30 步写作导入继续（写作导入最终替换工程）。
- 已知边界：没有 Ren'Py SDK，`stage_frontend.rpy` 的 `label splashscreen` / `renpy.pause(..., hard=True)` / `Preference(...)` / `main_menu` 覆盖 / modal 叠层、zorder 与 `key "game_menu"` 键位 / 浮层切换顺序 / 多套 UI 备用条件与活动 UI 分发 / 菜单 SVG 9-slice 均未实机验证；不生成用来打开菜单的按键（Esc / 右键只在浮层显示时关闭浮层）；菜单浮层不自动暂停 BGM / 音效；多套 UI 备用条件依赖已声明变量（未声明变量在 StageLab 校验中为 falsy，但 Ren'Py 运行时可能报错）；「舞台」页预览按活动 UI 过滤舞台按钮，但不渲染真实菜单；编辑器菜单预览始终画出全部按钮。详见 [menus-and-splash-guide.md](menus-and-splash-guide.md)。

## 20. 本机 Ren'Py SDK 开发对接

### 20.1 目标与数据流

`RenpyLinkDialog`（经 `ModalShell` 渲染，由 `TopBar` 链接图标、工程菜单、导出弹窗页脚打开；`ModalType` 新增 `'renpy-link'`）负责配置本机 SDK / 目标工程、生成同步计划、调用同步 / Lint / 启动 / 打开文件夹并显示日志。它不是 Store 数据：配置、`lastSync` 与 Lint 报告由本地启动器写在**配置目录**（默认 `~/.stagelab`，`STAGELAB_CONFIG_DIR` 覆盖；`renpy-link.json`、`last-lint.txt`），不在工程 JSON / IndexedDB 中；同步 / Lint / 启动日志、开关状态是组件本地状态（`scriptAnnotations` 只用于初始化注释开关）。

```text
RenpyLinkDialog.tsx ──► src/lib/renpyLink.ts ──► fetch('/api/renpy/*', X-StageLab-Token)
                                                       │ 同源 + 令牌；仅本地启动器、终端启用且非 LAN
                                                       ▼
                                              scripts/serve.mjs
                        ┌──────────────────────────────┼────────────────────────────────┐
                        ▼                              ▼                                ▼
             ~/.stagelab/（配置与报告）       Ren'Py SDK（renpy.exe / renpy.sh）     目标 Ren'Py 工程
             renpy-link.json                   --version / lint / run                game/ 与 .stagelab-backup/
             last-lint.txt
```

- `src/lib/renpyLink.ts`：类型 + `renpyRequest`（等待本地后端、带 token、401 重试一次）；`buildRenpySyncPlan`（纯函数）、`uploadRenpySyncPlan`（begin → 逐文件 → finish）、`blobToBase64`、`formatBytes`、`makeSyncBatchId`，以及 `getRenpyLinkStatus` / `saveRenpyLinkConfig` / `browseRenpyFolders` / `runRenpyLint` / `launchRenpyGame` / `openRenpyFolder` 的直接封装。
- `ModalShell.tsx` 是从原 `ModalHost` 抽出的共享壳（标题 / eyebrow / 关闭 / Esc / 遮罩 / footer），仅重构，不改变既有弹窗行为。
- 测试与自检：`tests/renpyLink.test.ts` 5 项只测纯函数（同步计划 / 保护 / 不安全路径 / 注释开关 / 工具函数）；API 与 UI 的集成由独立脚本 `scripts/check-renpy-link.mjs`（`npm run check:renpy`）完成。它不依赖宿主机配置：临时目录里创建 fake SDK（Windows 为复制并改名的 Node 可执行文件 + `fake.js` 代理；POSIX 为 fake `renpy.sh`）、fake 工程（sentinel 核心文件）与临时 `STAGELAB_CONFIG_DIR`，在随机端口启动 `serve.mjs`（`STAGELAB_QUIET=1`），不触碰 `~/.stagelab`；然后执行 API 断言与 Playwright 浏览器断言（1600×1000）并写出截图 29–31。脚本不加入 30 步 E2E，避免依赖真实 SDK 配置。

### 20.2 配置与检测

- `cleanLocalPath`：trim、去除成对外层引号、展开 `~`、`path.resolve`；`inspectRenpySdk` 识别 Windows `renpy.exe` / POSIX `renpy.sh` + `renpy/`（或 `renpy.py`），文件输入（`renpy.exe` / `renpy.sh` / `renpy.py`）归一化为所在目录，选中完整 SDK 下的 `renpy` 子目录时尝试归一化为父目录；`renpy.sh` 无执行权限给 warning；`vc_version.py` 读版本，否则 `<exe> --version`（8s 超时、10 分钟缓存）；检测结果包含 `executable` / `version` / `versionSource` / `platform` / `warnings` / `error`。
- `inspectRenpyProject`：要求 `game/`；basename 为 `game` 且父目录存在时归一化为父目录；检查 `screens.rpy` / `options.rpy` / `gui.rpy` / `script.rpy`；`countRpyFiles` 递归统计（跳过 `cache` / `saves` / `__pycache__`，最多访问 5000 个条目，超出 `truncated`）；检查工程与 `game/` 的 `W_OK`；核心缺失为 warning。
- 配置保存：`POST /api/renpy/config` 只接受 `sdkPath` / `projectPath` 字符串，规范化并检测后写 `renpy-link.json`；目标工程路径变化时 `lastSync` 置空；`GET /status` 只在 `lastSync.projectPath === config.projectPath` 时返回 `lastSync`。配置按 OS 用户全局，切换 StageLab 工程不会改变它。
- 文件夹选择器：`browseRenpyDirectories` 只列非隐藏目录（跳过回收站 / 系统目录），最多 500 项，`looksLikeRenpySdk` / `looksLikeRenpyProject` 标记候选并按用途排序；Windows roots 枚举存在的 `C:`–`Z:`（避开 A:/B:），POSIX 给 `/`，都追加主目录；`parent` 到根时为 null。选择器是弹窗内嵌套模态，Esc / 遮罩只关闭它；选中后 `RenpyLinkDialog.handlePick` 立即写入并保存（自动检测）。

### 20.3 同步计划、备份与保护

- 计划来源：`getEffectiveScriptFiles(project, { annotations })`（生成 / 覆盖 / 手写）、`getGeneratedUiAssets` + `getGeneratedFrontendAssets`、`project.assets`（`includeAssets`）；按 `game/` 相对路径放入 Map，路径冲突后者跳过（素材与既有文件同名时不覆盖）。`PROTECTED_CORE = screens.rpy / options.rpy / gui.rpy` 的 `game/...` 进入 `skippedCore`；`safeSyncPath` 拒绝绝对路径、`..`、反斜杠、盘符、非 `game/` 前缀与不在扩展名白名单的路径，进入 `skippedUnsafe`。演示工程：脚本 8、SVG 50、素材 20、共 78 文件；不含 `RENPY_EXPORT_README.md`。
- 上传流程（`uploadRenpySyncPlan`）：`makeSyncBatchId()` 生成 `sl-<base36>-<random>` → `POST /sync/begin`（可选创建 `.stagelab-backup/<batchId>`）→ 逐文件 `POST /sync/file`（文本 utf8 / 素材 base64；素材先 `fetchAssetBlob` 并检查 32MB）→ 全部成功后 `POST /sync/finish` 写 `lastSync`；中途失败不调用 finish、不回滚已写文件 / 备份。
- 服务端校验（`serve.mjs`）：`validateBatchId`（6–80 位 `[A-Za-z0-9_-]`）；`validateSyncRelPath` 再次检查 `game/` 前缀、无空段 / `.` / `..`、无反斜杠 / 盘符、扩展名白名单（`.rpy .svg .png .jpg .jpeg .webp .avif .gif .wav .mp3 .ogg .opus .flac`）、受保护核心（403）；`pathIsInside(project.gameDir, target)` 防越界；base64 格式校验；32MB 单文件上限、48MB 请求体上限；`atomicWriteFileSync`（先写 `.stagelab-tmp-*` 再 rename，失败时尽力删除目标后重试）；备份仅在目标已存在且 `backup` 为真时创建，目标备份文件已存在则不覆盖（同批次重试安全）；`filesWritten` / `filesSkipped` / `bytes` 由客户端在 finish 上报，`lastSync.mode` 为 `scripts` 或 `full`。
- 写入范围：只写目标工程 `game/` 与 `.stagelab-backup/`；不删除任何文件、不清理旧文件、不写 `RENPY_EXPORT_README.md`；禁止覆盖三个核心文件（客户端计划与服务端校验双重保护）；`script.rpy` 正常覆盖（覆盖前备份）。

### 20.4 Lint 与启动

- Lint：`POST /api/renpy/lint` 校验 SDK / 工程有效后以 `runCapture` 运行 `<sdk.executable> <project> lint <configDir>/last-lint.txt --error-code`（cwd 为 SDK 目录；无法创建报告文件时省略报告参数）；每次先删除旧 `last-lint.txt`，结束后读取报告文本（回退捕获的 stdout/stderr，再回退提示文本）；`passed = exitCode === 0 && !timedOut`；非零退出码仍返回 200 + `passed:false`；启动失败返回 500；同一时间只允许一个 Lint（`renpyLintRunning`，并发 409）；默认超时 120s（`STAGELAB_RENPY_LINT_TIMEOUT_MS`，最小 5000），输出上限 400KB（`MAX_OUTPUT_CHARS`）；`runCapture` 合并 stdout+stderr、剥离 ANSI、`killTree` 超时。报告文件策略用于规避 Windows GUI 子系统 `renpy.exe` 可能不把控制台输出接入管道的问题（真实 SDK 行为仍待验证）。
- 启动：`POST /api/renpy/launch` 用 `spawnDetachedProcess` 运行 `<sdk.executable> <project> run`（cwd SDK，detached，stdio ignore，`unref`），只返回 `pid`；服务端不跟踪 / 不终止它，终端 `/api/terminal/stop` 与其无关；停止本地服务也不会关掉游戏。
- 打开文件夹：`openPathInOs` 使用 `explorer.exe` / `open` / `xdg-open`，只打开已配置且存在的 SDK / 工程目录。
- 日志：`serverLog` 记录配置保存、同步完成摘要、Lint 开始 / 结果、启动信息与错误（含本机路径，分享前检查）；`RenpyLinkDialog` 的日志最多 800 行，自动滚动，可复制 / 清空。

### 20.5 安全、验证与边界

- 所有 `/api/renpy/*` 与既有 API 一样要求 `X-StageLab-Token` 并做同源 / Sec-Fetch-Site 检查；仅在 `RENPY_LINK_ENABLED = STAGELAB_DISABLE_RENPY !== '1' && TERMINAL_ENABLED` 时启用（`TERMINAL_ENABLED = STAGELAB_DISABLE_TERMINAL !== '1' && !LAN_MODE`）；禁用或 LAN 时返回 403。接口不接受任意命令 / 任意路径：`sync/file` 只写已配置工程的 `game/` + 扩展名白名单；`open-folder` / `lint` / `launch` 只使用配置中检测到的 SDK 可执行文件与固定参数；`browse` 只读目录列表，不返回文件内容。
- 配置与报告写入配置目录（默认 `~/.stagelab`，`STAGELAB_CONFIG_DIR` 可改）；`check:renpy` 使用临时配置目录避免污染真实配置。LAN 模式全部 `/api/*` 403，因此局域网 / 手机无法使用对接。
- 验证：`tests/renpyLink.test.ts` 5 项 + `tests/fonts.test.ts` / `tests/frontend.test.ts` 等共 **14 个文件 / 119 项**；`npm run check:renpy` 的 API 与 UI 两段在 fake SDK / fake 工程上通过（输出截图 29–31）；E2E 共 30 步，其中不含该弹窗（仍为 78 文件同步计划，清单 / README 不在同步范围）。
- 边界：真实 Ren'Py SDK 未安装，`lint <report> --error-code` 退出码 / 报告行为、Windows `renpy.exe` 控制台捕获、`renpy.sh` 权限、`run` 启动真实游戏窗口均未实机验证（按 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md) 第 6 节验收）；没有文件监视 / 热重载、没有自动清理旧文件 / 旧备份、没有同步回滚（只能手动从 `.stagelab-backup/` 恢复）；配置全局、`script.rpy` 会被覆盖；`.stagelab-backup/` 在 `game/` 外，不会被 Ren'Py 加载或再次同步；已启动游戏不由服务端管理；fake SDK 仅证明协议 / 流程 / UI 行为，不代表真实 Ren'Py CLI 已验证。

## 21. Steam 成就编辑器与 Steamworks 清单

### 21.1 数据模型与页面

- `types.ts`：`AchievementDef` 新增可选 `steamApiName`、`rare`、`iconAssetId`；新增 `SteamSettings { appId: string }` 与 `Project.steam?: SteamSettings`；`AppTab` 增加 `'achievements'`（顺序在 `frontend` 与 `assets` 之间）。`schemaVersion` 仍为 1，无新增顶层必填字段；旧工程由 `sanitizeImportedProject` 补齐成就字段 / `steam: { appId: '' }`（`steamApiName` 缺失时按内部 id 推导）。
- 演示种子：5 个成就显式 API 名称 `ACH_FIRST_STEP` / `ACH_AFTER_RAIN` / `ACH_ROOFTOP_WIND` / `ACH_OLD_SCHOOL` / `ACH_REMEMBERED_RAIN`，仅 `ach-remembered-rain` 为稀有；图标均 `null`、App ID 为空；空白工程同样带 `steam: { appId: '' }`；`makeAchievement` 默认按 id 推导 API 名称，成就页与 `makeFeature('achievements')` 创建首个成就时用 `uniqueSteamApiName(project, 'ACH_NEW_ACHIEVEMENT')`，复制成就使用 `<源 API 名称>_COPY` 去重；新增 Store Action `setSteamAppId`（trim 后写入 `project.steam.appId`）。
- `AchievementsView.tsx`：三栏布局（左：Steam 对接 / 成就库 / 成就列表；中：成就墙预览 / Steamworks 清单；右：成就检查器）。组件与 Store 共享 `selectedFeatureId`（与「界面」页同一当前功能），成就选中与当前中栏视图是组件本地状态；成就库 / 成就的新建、重排、复制、删除复用 `addFeature` / `updateFeature` / `makeAchievement` / `uid`；图标上传复用 `createAssetFromFile(file, 'ui', project)` 与 `addAssets`；清单下载使用 `downloadText`（`<safeFileName(project.name)>-steam-achievements.json`），复制使用剪贴板。`UiEditorView` 的成就浏览库编辑保留同一份 `features[].achievements`，并增加说明与「前往『成就』页」按钮；`PreviewStage` 的成就功能预览也读取 `iconAssetId` 与 `rare`（其解锁状态仍按预览变量动态求值，属于编辑器模拟）。
- 帮助弹窗快速上手当前为 14 步（第 10 步 Steam 成就，第 11 步墨稿，第 12 步脚本 / 导出，第 13 步右键快捷菜单与字体排版，第 14 步对话与 NVL 界面）；`TopBar` 导航当前为 9 个页面（含 `dialogue` 与 `achievements`）。

### 21.2 纯函数模块（`src/lib/steamAchievements.ts`）

- `STEAM_ACHIEVEMENT_API_NAME_RE` / `STEAM_ACHIEVEMENT_API_NAME_STYLE_RE`、`deriveSteamApiName` / `achievementApiName` / `isValidSteamApiName` / `hasSteamApiNameStyle` / `safeSteamApiName` / `uniqueSteamApiName`；`isValidSteamAppId` / `steamAppIdOf` / `normalizedSteamAppId`；`isImageAsset` / `steamIconAsset`；`achievementIconIssues`（256×256 推荐、最小 64、非正方形、未知尺寸）；`collectAchievementEntries`（跨全部成就库，附 `apiName` / `rare` / `icon` / `iconPath`）；`steamAchievementReadiness`（缺失图标 / 描述、无效 API 名称 / 风格、重复 API 名称 / 内部 id / 标题、条件解析、App ID 状态）；`buildSteamAchievementManifest`；`scopeOfProject`（变量初始值预览）。模块不访问 DOM / 网络 / Steamworks，只依赖 `expr.ts` 与类型。
- 名称回退细节：`achievementApiName` 优先返回用户填写值（即使非法，供校验 / 页面显示）；`safeSteamApiName` 在填写值非法时回退推导值；`collectAchievementEntries` 使用 `achievementApiName`（清单 / screen 对照显示填写值），生成注册表时另用 `safeSteamApiName`；`uniqueSteamApiName` 基于 `collectAchievementEntries` 的 apiName（大小写不敏感）排除自身。

### 21.3 编译器、校验器与导出器

- `compiler.ts` 的 `generateUi()`：App ID 合法非空时在文件头之后生成 `define config.steam_appid = <normalized>`；成就 screen 的数据行增加 `steam / rare / icon`，`_rows()` 改用 `achievement.has`；在成就 screen 之后、舞台按钮之前生成全局 `stagelab_achievement_entries`（`safeSteamApiName`）、`stagelab_achievements_check()`（空条件直接通过；`eval` 异常跳过；`achievement.has` 为真跳过；`grant` 后置 changed；有变化再 `sync()`）、注册循环与 `config.start_interact_callbacks.append`；成就 screen 在有图标时 `add (...) xysize (56, 56)`，否则 ★/☆，稀有标题追加 `  ·  稀有`。无成就时不生成注册表 / 回调；无 App ID 不生成 define；`annotations: false` 仅去掉注释。无新服务器端点；页面与导出完全在浏览器内完成，不联网调用 Steamworks。
- `validator.ts`：在原有成就规则上新增 `steam-app-id`、`achievement-steam-name`、`achievement-steam-name-style`、`achievement-steam-name-duplicate`、`achievement-id-duplicate`、`achievement-icon`、`achievement-icon-size`（warning：非正方形 / <64；info：推荐 256、缩小、无法确认尺寸；512 为 info）；内部 id 重复跨库检查，单库内仍为既有 `achievement-id`；无效 API 名称不参与重复映射；缺失图标（`iconAssetId` 为空）、空 App ID、仅描述为空、标题重名不进入校验器，只由 `steamAchievementReadiness` 在页面提示。演示工程仍 0 error / 0 warning。
- `exporter.ts`：`buildExportReadme` 在有成就或合法 App ID 时增加「Steam 成就对接」一节（App ID / define 冲突提示、`register/grant/sync` 机制、Steam Support / Steam 启动、图标 / 稀有 / 条件说明、全成就表与映射表行、真实 Steam 未验证声明）；`stage_ui.rpy` 文件角色说明更新；`buildRenpyZip` 在 `achievements.length || appId` 为真时在 ZIP 根目录写 `STEAM_ACHIEVEMENTS.json`（`buildSteamAchievementManifest`），无成就且无 App ID 不写；`STEAM_ACHIEVEMENTS.json` 不是 Steamworks 官方导入格式。
- 直接 Ren'Py 对接同步（§20）只写目标工程 `game/` 的脚本 / SVG / 素材，`STEAM_ACHIEVEMENTS.json` 与 `RENPY_EXPORT_README.md` 不在同步计划，扩展名白名单也不允许它们；`stage_ui.rpy`（含 define / 回调）与 `ui/` 图标素材随计划同步。同步计划仍为 8 脚本 + 50 SVG + 20 素材 = 78 文件（演示工程）。
- 演示样本重新生成：`samples/rain-letter-renpy.zip` 2,723,268 字节（约 2.60 MB），包含 `STEAM_ACHIEVEMENTS.json`（appId 为空、5 个成就、`ACH_REMEMBERED_RAIN` 为 rare、无图标）与更新后的 README / `stage_ui.rpy`；20 素材 / 50 生成 SVG 不变。

### 21.4 验证与边界

- `tests/steamAchievements.test.ts` 14 项：API 名称推导 / 校验 / 唯一命名、收集与稀有 / 图标、App ID 与就绪度、图标规格、清单字段、`stage_ui.rpy` 生成（App ID、注册 / 解锁 / 同步 / 图标 / 稀有、关闭注释仍生成代码）、校验器新代码与图标警告、演示工程仍干净、ZIP 清单 / README、空白工程不导出清单。单元测试共 **14 个文件 / 119 项**。
- E2E 第 24 步（共 30 步）：App ID `480`、把「雨停之后」设为稀有、上传 512×512 图标并断言推荐提示、图标素材 `ui/icon-512.png`、新增 / 编辑 / 复制 / 删除成就、初始变量预览、成就墙与 Steamworks 清单、下载 `screenshots/e2e-steam-achievements.json` 校验 appId / 5 个成就 / `ACH_AFTER_RAIN` rare / icon / condition、检查 `stage_ui.rpy` 的 `define config.steam_appid = 480` / `"rare": True, "icon": "ui/icon-512.png"` / register / grant / sync / `start_interact_callbacks`。截图 `32-achievements-editor.png`、`33-achievements-steamworks.png` 是 E2E 状态（App ID 480、2 个稀有、第 21 个素材、512 推荐提示）；当前共 38 张截图（01–22、25–38；23/24 原 APK 截图已移除）；第 25 步为右键快捷菜单，第 26 步为时间轴 UI 切换，第 27 步为对话界面，第 28 步为字体与排版，第 29 步为画面图层与素材摆放，墨稿写作 PWA 为第 30 步。
- 边界：**真实 Ren'Py SDK / Steam 客户端 / Steamworks 后台均未验证**；`achievement.*`、`config.steam_appid`、`config.start_interact_callbacks` 与 Steam Support 自动同步按 Ren'Py 8.x 约定生成，不能由单测 / E2E 证明；StageLab 不调用 Steamworks 管理 API、不保存凭据、不创建 / 上传 Steamworks 成就与图标；`rare` 只是 StageLab / 清单标记，Steam 稀有展示由 Valve 按全球解锁率判定；条件只在 interaction 开始时求值，一次 interaction 内的临时变化可能未观察，解锁后本地 persistent 不撤销；API 名称发布后不可修改；清单不是官方导入格式；App ID 与 `options.rpy` 的 `config.steam_appid` 只能保留一处；没有成就且无 App ID 的工程不导出清单；直接同步不写清单 / README；图标上传不做格式强制，只给规格提示；E2E 的 App ID `480` 仅作数值示例，不表示拥有 / 接入该应用。

## 22. 右键快捷菜单、快速编辑与预制剪辑动作

### 22.1 组件与交互

- `src/components/ContextMenu.tsx`：通用菜单组件。`ContextMenuState = { x, y, title?, subtitle?, items }`，条目支持分组标题（`heading`）、分隔线、动作（图标 / 副标题 / 快捷键 / 危险样式 / 禁用 / `data-action`）。通过 `createPortal` 挂到 `document.body`；`useLayoutEffect` 测量菜单尺寸并限制在视口内（边距 8px）；打开时聚焦第一个可用项，`↑ / ↓ / Home / End` 在可用项间移动，`Esc`、点击外部、滚动（菜单内部滚动除外）、resize、window blur 关闭。`onSelect` 前先 `onClose`，避免菜单停留。
- `src/components/contextMenus.tsx`：纯菜单构建函数 `buildEventContextMenu(project, event, x, y)` 与 `buildStageContextMenu(project, stage, x, y)`，通过 `useApp.getState()` 读取 action，避免组件层重复绑定。
  - 舞台菜单：打开舞台属性（`selectEvent(null)`）、字体与排版、角色字体与颜色、复制舞台、设为起始舞台（非起始时）、删除舞台（`askConfirm` → `deleteStage`）。
  - 事件菜单：快速编辑（仅 `dialogue` / `nvl`）、打开属性、跳到片段起点、复制事件（`duplicateEvent`，+0.5s）、删除事件；对白 / NVL 追加 `QUICK_EFFECT_PRESETS` 与最多 8 个 `kind: 'sfx'` 素材；无 SFX 时提供前往素材库的入口。菜单标题包含事件类型 / 起点，副标题来自 `eventTitle`。
- 接入点：
  - `Timeline.tsx`：每个 `.tl-clip` 的 `onContextMenu` 选中事件、暂停并构建事件菜单；
  - `PreviewStage.tsx`：`.stage-frame` 处理舞台空白处；`ElementLayer` 图片、`AdvBox`、`NvlOverlay` 分别在自身 `onContextMenu` 中 `stopPropagation` 并打开对应事件 / NVL 菜单；
  - 预览中的 `.adv-box` 拥有 `pointer-events: auto` 才能接收右键；`ContextMenu` 的 z-index 500 高于编辑器面板但低于 Tooltip。

### 22.2 快速编辑弹窗

- Store 界面状态 `quickEditEventId`（不进入工程数据），`openQuickEdit(eventId)` 同时设置 `selectedEventId`；`closeQuickEdit` 清空。`selectStage` / 新建 / 导入 / 撤销到另一舞台时清空或由 `QuickEditDialog` 事件缺失时返回 `null`。
- `ModalHost.tsx` 在 `quickEditEventId` 存在时渲染 `QuickEditDialog`（以事件 id 为 `key`）。对白弹窗可改角色、正文、起点、时长；NVL 弹窗可改页标题、起点、时长、逐行角色 / 文字、添加 / 删除行。`Ctrl + Enter` 保存，保存调用 `updateEvent` 生成一条撤销历史并显示 Toast。完整的备注、复古开关、代码预览仍在检查器。
- `App.tsx` 把 `quickEditEventId` 纳入「弹窗打开时暂停预览」的条件。

### 22.3 预制事件工厂与 Store Action

- `factories.ts`：`QUICK_EFFECT_PRESETS`（flash 0.45s/45%、shake 0.45s/55%、zoom 1.4s/35%、blur 0.8s/40%、letterbox 2.5s/35%）、`createPresetEffectEvent(effect, start, preset?)`、`createPresetSfxEvent(project, assetId, start)`。时间统一 `max(0, round(start × 10) / 10)`；sfx 事件 `channel: 'sfx'`、`action: 'play'`、音量 0.6、时长取素材时长或 2.0s、note 记录快捷来源。
- Store：`insertPresetEffect(effect, start, preset?)` / `insertPresetSfx(assetId, start)` 在 `selectedStageId` 舞台追加、`sortStageEvents`、选中新事件并显示 Toast；不切换舞台。`setTypography(patch)` 合并 `project.typography`（历史合并键 `typography`）。`openQuickEdit` / `closeQuickEdit` 管理弹窗状态。

### 22.4 验证与边界

- 单测：`tests/fonts.test.ts` 覆盖预设效果 / 音效工厂的默认值、取整与非法素材回退（2 项中的一部分）；E2E 第 25 步覆盖舞台右键属性 / 删除入口、对白片段快速编辑、一键镜头震动与音效、预览对白右键，并截图 `34-context-menu.png`。
- 边界：右键菜单仅在「舞台」页 / 预览中提供；其他页面没有自定义右键菜单。删除事件与复制事件直接执行（可撤销），删除舞台仍弹出确认框。快捷音效同样受 Ren'Py `sound` 单通道限制。

## 23. 字体与排版

### 23.1 数据模型与迁移

- `types.ts`：`AssetKind` 新增 `'font'`；`CharacterDef` 新增可选 `textColor?: string` 与 `fontId?: string | null`；新增 `TypographySettings { advFontId: string | null; nvlFontId: string | null }`，`Project.typography` 为新增字段（`schemaVersion` 仍为 1）。演示 / 空白工程默认两项 `null`。
- `store.ts` 的 `sanitizeImportedProject` 用 `normalizeTypography` 补齐旧工程，并归一化角色 `fontId` / `textColor`；`deleteAsset` 删除字体素材时清空角色和 `typography` 中的引用；`insertAssetAt` 遇到字体素材打开「字体与排版」而不是创建时间轴事件。`setTypography` 使用历史合并键。
- `assets.ts`：`FONT_EXT = ['ttf', 'otf']`，`FOLDER.font = 'fonts'`，`inferAssetKind` 按扩展名识别字体；`createAssetFromFile` 接受 TTF / OTF（20MB 上限），不做二进制解析，浏览器端读成 data URL。

### 23.2 浏览器字体预览

- `src/lib/fonts.ts`：`getTypography` / `getFontAsset` / `isSupportedFontAsset`；`projectFontAssets(project)` 只返回路径以 `.ttf` / `.otf` 结尾的字体素材；`fontFamilyForId(id)` 派生稳定族名 `StageLabFont_<净化 id>_<hash>`；`cssFontFamily(project, fontId)` 返回 `"StageLabFont_…", var(--font-display), …` 字体栈；`modeFontFamily` 与 `characterFontFamily(project, character, mode)` 实现「角色字体优先，否则 ADV / NVL 全局字体」。
- `ensureFontAssetLoaded` / `ensureProjectFontsLoaded` 在浏览器用 `new FontFace(family, url(...))` 加载并 `document.fonts.add`；同一素材键缓存 Promise，失败静默回退（不阻塞编辑）。非浏览器环境安全跳过。
- `App.tsx` 用 `fontSignature`（字体素材 id / url 签名）触发加载，避免普通编辑重渲染 App。
- `PreviewStage.tsx`：ADV 对话框把字体栈与 `textColor` 写到 `.adv-box` / `.adv-name` / `.adv-text`；NVL 覆盖层把 NVL 字体栈写到根节点，每行再按角色覆盖字体与文字色。`PreviewStage` 的其他元素（如 Mono 标签）不受影响。若字体缺少字形，浏览器自动回退。

### 23.3 编译器、校验器与导出

- `compiler.ts` 的 `generateCharacters`：
  - 非旁白角色：`Character("显示名", color=…, what_color=…?, kind=nvl?, who_font=…?, what_font=…)`；只有 `fontId` 指向有效 TTF / OTF 时才输出字体参数（角色字体覆盖全局）；
  - 旁白：默认沿用 `narrator` / `nvl_narrator` / `narrator = narrator`；设置独立字体或 `textColor` 时生成 `Character(None, …)`（NVL 带 `kind=nvl`），写入 `what_color` / 字体参数；
  - 全局：`advFontId` 有效生成 `style say_dialogue` / `style say_label` 字体覆盖；`nvlFontId` 有效生成 `style nvl_dialogue` / `style nvl_label` / `style nvl_thought`；
  - 关闭注释时 `stripAnnotations` 仍保留这些 `style` / `define` / `Character` 语句。
- `validator.ts` 新增：`font-format`（警告：字体素材路径非 `.ttf` / `.otf`）、`character-text-color`（提示）、`character-font`（警告）、`typography-font-missing`（警告）。无效字体引用在编译时自动忽略并回退，不会生成路径字符串。
- `exporter.ts`：所有字体素材按 `fileName` 写入 `game/fonts/`；`RENPY_EXPORT_README.md` 增加 `fonts/` 目录说明、字体排版映射表行与边界说明；素材清单自动列出字体及导出路径。同步计划（§20）同样包含字体素材；演示工程没有字体，文件计数保持 78。

### 23.4 编辑器入口

- `TopBar.tsx`：工程菜单新增「字体与排版…」，工具栏新增 `Type` 图标按钮（`aria-label="字体与排版"`）；`Inspector.tsx` 的舞台设置底部、`contextMenus.tsx` 的舞台菜单、`CharactersModal` 页脚都可打开。
- `TypographyModal.tsx`：顶部 `typography-file-input` 上传字体（支持多选，`createAssetFromFile(file, 'font', project)` → `addAssets`）；两张模式卡片分别选择 ADV / NVL 全局字体，并显示代码作用域、字体路径与实时样例；角色列表为每个角色提供台词色（可选 / 清除）、姓名色（非旁白）、字体下拉与预览；旁白显示自定义字体 / 颜色时的导出提示。
- `CharactersModal.tsx` 的角色行新增独立的字体下拉与台词色控件（同一份 `updateCharacter` 数据）；`AssetLibrary.tsx` / `StageSidebar.tsx` 增加字体类型、字体「Aa」缩略图、筛选、上传与特殊插入行为。
- CSS：`styles.css` 增加 `.context-menu`、`.quick-edit-*`、`.typography-*`、`.font-art` 与角色行排版样式；`theme-light.css` 增加对应亮色覆盖（字体样例与舞台预览仍保持深色电影感）。

### 23.5 验证与边界

- 单测：`tests/fonts.test.ts` 8 项覆盖字体识别、默认值归一化、CSS 字体族、ADV / NVL `style` 生成、角色 `what_color / who_font / what_font`、旁白 `Character(None, …)`、关闭注释、缺失 / 非法字体回退与体检警告、字体 ZIP / README；单元测试共 **14 个文件 / 119 项**。
- E2E 第 27 步：上传 `tests/fixtures/e2e-adv-sans.otf`（Noto Sans SC 子集）与 `e2e-nvl-serif.otf`（Noto Serif SC 子集；均按 SIL OFL 1.1，许可在 `tests/fixtures/OFL-NotoCJK.txt`），确认选项出现在 ADV / NVL / 角色下拉，`document.fonts.check` 通过，ADV 与 NVL 的 computed font-family 不同；为 `akari` 覆盖字体并设置台词色 `#ffd166`，验证预览 computed style 与 `stage_characters.rpy` 生成文本（`style say_dialogue` / `style nvl_dialogue` / `font "fonts/…"` / `who_font` / `what_color`）；截图 `35-typography.png`。
- 边界：真实 Ren'Py 的字体加载、CJK 字形覆盖、`Character(who_font=…)` 与目标工程自定义 `style say_* / nvl_*` 的继承优先级未验证；NVL 的窗口标题 / 页码等 screen 级样式仍由目标工程 `gui.rpy` / `screens.rpy` 控制。浏览器预览的 FontFace 回退不能代表 Ren'Py 最终显示。

## 24. 时间轴 UI 切换

### 24.1 数据与共享解析

- `StageEvent` 新增 `UiSwitchEvent { type: 'ui_switch'; uiSetId: string }`，`EVENT_LABEL.ui_switch = 'UI 切换'`；`InsertKind` 新增 `'ui-switch'`，`createEventOfType` 默认从插入点之前活动 UI 按 `project.uiSets` 列表循环取下一套（`nextUiSetId`），`duration: 0.4`。
- `frontend.ts` 新增纯函数：`uiSetRuntimeKey(set)`（slug 净化）、`hasUiSwitchEvents(project)`、`usesUiSwitchingState(project)`（多套 UI 或存在切换点）、`uiSetAtTime(project, stage, time, base?)`（按原始顺序重放 `start <= time` 的切换点）、`nextUiSetId`。
- `describe.ts` 的 `eventTitle` 显示 `UI → 套件名`，`typeBadgeClass` 返回 `is-ui-switch`；`contextMenus.tsx` 的 UI 切换右键菜单可直接选择目标套件。
- Store：`previewUiSetBase` 保存分支跳转带入的活动 UI；`chooseOption` 用 `uiSetAtTime` 记录目标舞台开始时的活动 UI；`deleteUiSet` 把引用被删套件的 `ui_switch.uiSetId` 改为默认套件并 Toast 报告；`addUiSet` / `duplicateUiSet` 不再要求条件。`previewVarsBase` / `previewUiSetBase` 的重置点保持同步。

### 24.2 编译器与运行时状态

- `usesUiSwitchingState(project)` 为真时，`stage_ui.rpy` 顶部生成 `default stagelab_active_ui_set = ""`；`script.rpy` 的 `label start` 生成 `$ stagelab_active_ui_set = "<uiSets[0].slug>"`。
- 每个 `ui_switch` 编译为 `$ stagelab_active_ui_set = "<目标 slug>"`；`stageEventSort` 让同起点的 `ui_switch` 先于其他事件执行，其余维持稳定顺序。目标套件缺失时 `compileUiSwitch` 回退第一套；体检 `ui-switch-target` 报 error。
- 多套 UI 时舞台按钮与菜单入口 screen 先按活动 UI 分发；活动 UI 为空（`""`）才执行备用 `if condition / elif / else`。单套 UI 保留旧输出。活动套件在该舞台没有按钮 screen 时，分发 screen 不会回退显示其他套件的按钮。活动 UI 赋值仍由 `$` 完成，随 Ren'Py 的 `default` 状态参与存档 / 回滚；真实 screen 重绘时机未实机验证。
- 舞台切换不重置状态：`compileStage` 只 hide / show 舞台级分发 screen；因此 `jump` 后的舞台继续使用当前活动 UI，直到下一个切换点或新游戏。

### 24.3 预览与编辑器

- `PreviewState.activeUiSetId` 由 `uiSetAtTime(project, stage, t, uiSetBase)` 计算；`StageCanvas` 只用活动套件的 `uiButtons`（再按舞台与 `visibleCondition` 过滤），顶部 `PreviewPanel` 在多套 UI 时显示 `UI · 套件名` 徽标；Debug HUD 的 ACTIVE CUES 显示当前 UI。
- 时间轴 `lanes.ts` 在「画面」之后加入 `ui-switch` 轨道与标记片段；`Timeline.tsx` 增加「UI切换」插入按钮（`data-insert-kind="ui-switch"`）；`Inspector.tsx` 新增 `UiSwitchInspector`：起点、目标套件下拉、执行前 / 后的套件说明、缺失套件警告与导演备注。
- 选择态：`selectedUiSetId` 只是编辑对象，不影响预览活动 UI；预览活动 UI 由默认 / 时间轴 / 分支带入决定。直接手动切舞台重置为该舞台默认 UI（当前舞台预览的近似）；真实导出的跨舞台 / 读档状态由 `stagelab_active_ui_set` 持久化。

### 24.4 验证与边界

- 单测：`tests/compiler.test.ts`（1 项：UI 切换赋值 / 同时刻顺序 / 单套工程无状态变量）、`tests/frontend.test.ts`（1 项：无需条件的套件活动分发 / 菜单分发 / label start 唯一初始化）、`tests/preview.test.ts`（2 项：默认 + 切换点 + 基底）、`tests/lanes.test.ts`（1 项：UI 切换标记）、`tests/validator.test.ts`（1 项：缺失目标 / 无备用条件不告警）；当前共 **14 个文件 / 119 项**。
- E2E 第 26 步：在已有两套 UI 的工程中，预览从默认 UI 开始；3.2s 插入切换点（目标夜篇 DLC）后活动 UI 徽标与 `stage-button` 数量变化；4.0s / 7.5s 持续保持；2.5s 尚未切换；5.0s 插入切回默认 UI 的点后 8.0s 保持；Inspector 与截图 `36-ui-switch.png`；剪贴板读取 `stage_ui.rpy` / `stage_frontend.rpy` / `script.rpy` 断言活动 UI 分发、备用条件与两个切换赋值。第 27 / 28 / 29 步为对话界面 / 字体排版 / 画面图层与素材摆放，第 30 步为写作导入。
- 边界：没有 Ren'Py SDK，`default stagelab_active_ui_set` 在 screen 条件中重绘、存档 / 回滚 / 返回主菜单行为、跨舞台状态与 `main_menu` 场景未实机验证；预览仅模拟单舞台时间轴，手动切舞台会重置；E2E 只检查编辑器预览、Inspector 与生成文本。

## 25. 画面图层时间轴、素材默认位置与 Ren'Py 位置预设（2027-01-02）

### 25.1 数据与导入兼容

- `Asset` 新增可选字段：`positionPreset?: 'left' | 'center' | 'right' | null`（新插入的图片 / 舞台背景采用的 Ren'Py 内建位置）、`defaultX?: number` / `defaultY?: number`（立绘 / UI 的默认中心点，SVG / 图片自然坐标归一化到 0–1）。`SpriteEvent` 新增 `positionPreset?: 'left' | 'center' | 'right' | null`（仅此事件使用预设；与素材默认解耦）。
- `schemaVersion` 仍为 `1`。`sanitizeImportedProject()`（`src/store.ts`）清洗非法预设为 `null`、夹紧默认坐标到 `[-0.2, 1.2]`；未带新字段的旧事件 / 素材按原 `x / y` / 类型默认行为处理。`src/lib/placement.ts` 是共享纯函数层：预设归一化、默认坐标夹紧、新事件落点、原生预设中心点与摘要文本。

### 25.2 画面轨道分层与背景条

- `src/lib/lanes.ts` 的 `buildVisualLane()` 替代原先把所有视觉事件混合 `pack()` 的做法：对每个 `layer:tag` 建独立轨道；轨道顺序为先 UI 层、再 master 层，各自 zorder 降序，最后舞台主背景（zorder 视为 -100）；同 zorder 按最近 show / hide 时间、事件顺序破平。`packExact()` 允许相邻（首尾相接）的背景分段与 hide 标记共享行，只对真实重叠加子行。
- 主背景的起始条是只读合成 `BackgroundEvent`（id `__stage_background__:<stageId>`，`locked: true`），长度到第一次换背景或舞台结束；点击在 `Timeline.tsx` 中取消事件选择，Inspector 显示舞台设置。真正的 `background` 事件变成从切换点到下一次切换 / 舞台结束的可编辑条；两段都在同一背景轨道，仍可通过检查器修改转场。
- `TimelineLane.tracks` 提供 `id / kind / label / zorder / row / rows`，`TimelineClip.trackId` / `locked` 为数据和 E2E 钩子；Timeline 用 `data-track` 与 `.tl-layer-guide` 显示图层分隔。画面轨道标题及 `hint` 说明「UI 层 → master 立绘（zorder）→ 舞台主背景（最底层）」。
- 该排序与 Ren'Py 实际：UI 用独立图层（始终高于 master）；master 内 zorder 越大越靠前；stage_bg 在最底。因为按 tag 固定轨道、按最近 show 取 zorder，某 tag 中途修改 zorder 时只能展示近似固定轨道；同一 tag 的替换 / hide 仍用原推导跨度。

### 25.3 默认位置、预设编译与预览

- 新事件落点（`createEventForAsset` / `createEventOfType`）走 `resolveAssetCreationPlacement()`：素材 `positionPreset` 优先写入事件预设；否则有自定义 `defaultX/Y` 就用它；否则沿用原有立绘 / UI 默认坐标。显式拖放到画布（`pos.x` / `pos.y`）绕过默认位置并把事件设为自定义；从素材库插入、抽屉双击与时间轴工具按钮不传显式坐标，因此遵守默认。
- 素材库「默认摆放（新插入）」写素材级 `positionPreset`（自定义 / 左 / 中 / 右）；立绘 / UI 素材的当前默认坐标由事件的检查器「设为该素材默认位置」写入（预设事件写回素材预设，自定义事件写回 `defaultX/Y` 并清空素材预设）。该动作只影响以后插入，不修改当前 / 已有事件。检查器可逐事件切换 `positionPreset`，改 X/Y 或画布拖动会清除事件预设；在画布上缩放不改变事件预设。
- `compiler.ts`：`SpriteEvent.positionPreset` 输出 `show expression ... as tag at left|center|right zorder N [onlayer ui]:`；`entranceATL()` 在预设分支不再写 `xanchor/yanchor/xpos/ypos`，只写缩放 / 透明度 / 旋转与滑入的 `xoffset/yoffset`，位置由原生 at 变换继承。素材 `positionPreset` 对背景写入 `scene expression ... as stage_bg at ...` 与 `show expression ... as stage_bg at ... zorder -100`。无预设路径保持旧输出。
- `preview.ts` 的 `PreviewElement` 新增 `baseX/baseY/positionPreset`；原生预设用素材像素尺寸（未知回退 800×1200）与事件缩放计算中心点，`left/center/right` 对应 xpos+xanchor 0 / 0.5 / 1，yalign 1（底部对齐）。预览拖拽从 `baseX/baseY` 起算，并在第一帧移动时清除事件预设；背景预览对带预设的背景按原始尺寸与底部对齐近似定位。
- 该功能不改变任何默认生成文件；未选择预设 / 默认位置的种子工程输出与旧版一致（示例 ZIP 不需重生成）。

### 25.4 验证与边界

- 单元测试新增 8 项：`tests/compiler.test.ts`（立绘 at left/right + 滑入动画、背景 stage_bg at center）、`tests/lanes.test.ts`（画面图层顺序 / 同 zorder 最近顺序 / 主背景只读条与换背景分段）、`tests/preview.test.ts`（默认坐标应用 / 显式拖放覆盖、left/center/right 底部对齐几何）、`tests/frontend.test.ts`（导入清洗与坐标夹紧）。当前合计 **14 个文件 / 119 项**。
- E2E 第 29 步（在字体排版之后、写作导入之前）在首舞台验证画面轨道顺序、设为默认位置后单独拖动不改变默认、素材库插入使用默认、切换 `at left` 后插入并读取 `script.rpy` 的 `at left`；截图 `38-sprite-layers-default-placement.png`。第 30 步仍为墨稿写作导入并最后替换工程。
- **边界**：没有真实 Ren'Py 8.x 实机确认 `at left/center/right` + 内联 ATL 的叠放 / 缩放 / 旋转 / 翻转外观（及目标项目重新定义 `left/center/right` 的影响）；背景用自定义模式仍是全屏，默认坐标只面向立绘 / UI；主背景条不是事件，不能像事件那样直接拖拽（在舞台设置修改）；`hide` 标记与同层片段共享行是视觉分组，密集重叠时仍可能增加子行；预览对预设的几何是近似，不替代 Ren'Py 运行结果。

更完整的「已知边界」见 [../README.md](../README.md#已知边界与后续方向) 与 [faq-troubleshooting.md](faq-troubleshooting.md)。
