# 变更记录

本项目使用日期记录。`package.json` 当前版本为 `1.0.1`。

> **历史说明**：下文 2026-12-19 之前关于 Android APK 的记录（构建、签名、版本、SHA-256、真机验证、APK 截图 23/24、旧文档与旧测试计数等）均为 APK 移除前的历史事实；APK 已不再构建或分发。旧条目中的文档数 / 截图数 / APK 计数为当时状态，当前状态以顶部记录与 [README.md](README.md) 为准。

## 2027-01-02 · 画面图层时间轴、素材默认位置与 Ren'Py 左 / 中 / 右预设

在不改变 `schemaVersion: 1`、7 个生成 `.rpy` 契约与 `package.json` 版本 `1.0.1` 的前提下，完成三项编辑能力；仍遵循手动标签策略，未自动 bump / 打新 tag：

- **画面轨道按图层上下关系分层**：`buildVisualLane()`（`src/lib/lanes.ts`）为每个 `layer:tag` 生成一条轨道；从上到下为 UI 层 → master 立绘层（各自按 zorder 从高到低，同 zorder 取最近显示）→ 舞台主背景（最底）。主背景显示为只读长条（点击进入舞台设置），中途 `background` 事件在背景轨道上变成从切换点到下一次切换 / 舞台结束的可编辑条；背景分段 / hide 标记首尾相接时可共享行。时间轴暴露 `TimelineLane.tracks` / `clip.trackId`，并显示图层分隔线。
- **素材默认位置**：`Asset.defaultX/defaultY` 保存立绘 / UI 的自定义默认中心；检查器选中一个立绘 / UI 事件后点 **「设为该素材默认位置」**，以后从素材库「插入当前舞台」、素材抽屉双击与时间轴「立绘 / UI」工具插入时自动使用该位置。单独拖动 / 修改某个事件只改事件本身；已有事件不被新默认批量移动。显式的画布拖放仍落在释放点，并覆盖默认。
- **Ren'Py 内建左 / 中 / 右预设**：`Asset.positionPreset` 与 `SpriteEvent.positionPreset`（`'left' | 'center' | 'right'`）。素材库「默认摆放（新插入）」可为每个图片素材选择自定义 / 左 / 中 / 右；检查器可只切换当前事件的摆放方式。立绘 / UI 生成 `show expression ... as tag at left|center|right zorder N`，并用内联 ATL 保留缩放 / 透明度 / 旋转 / 滑入动画（预设分支不写 xpos / ypos / xanchor / yanchor）；背景素材生成 `scene / show ... as stage_bg at ...`。`src/lib/placement.ts` 统一预设归一化、默认坐标、新事件落点、预览底部对齐中心点与摘要。拖动预设事件或改 X / Y 会退出该事件的预设，素材默认保持不变；素材的预设选择只影响新插入（以及背景的 stage_bg），不改已有事件。
- **数据兼容**：新增字段全部可选；`sanitizeImportedProject()` 清洗非法预设并夹紧默认坐标到 `[-0.2, 1.2]`。旧工程 / 旧素材不迁移字段，按原自定义 x / y 与类型默认坐标运行。演示种子输出不变，未重新生成 `samples/rain-letter-renpy.zip`。
- **验证**：
  - 单测新增 8 项（compiler 2、lanes 3、preview 2、frontend 导入清洗 1），总数 **14 文件 / 119 项通过**；
  - 全量 E2E **30 步通过**，新增第 29 步「画面图层时间轴、素材默认位置与左 / 中 / 右引擎预设」（第 30 步仍为墨稿导入）；新增截图 `screenshots/38-sprite-layers-default-placement.png`、更新对应 E2E 截图；
  - `npm run typecheck`、`npm run build`、`npm run docs:check`（18 个 Markdown 文件）通过；`npm run check:server` / `npm run check:renpy` 与 `npm run sample` 未因本功能重跑（启动器 / 同步 / 种子生成逻辑未改）。
- **边界**：`at left/center/right` 的实际外观及内联 ATL 在真实 Ren'Py 8.x 中的组合（缩放 / 旋转 / 翻转 / 滑入 xoffset、目标工程重定义这些 transform）尚未实机验证；背景自定义模式仍为全屏；自定义默认坐标只面向立绘 / UI；画面轨道按 tag 固定显示，某 tag 中途多次改 zorder 时只能近似排布；预览的中心点 / 背景预设是近似实现。说明见 [README.md](README.md)、[docs/user-guide.md](docs/user-guide.md#素材默认位置与图层时间轴)、[docs/architecture.md](docs/architecture.md)、[docs/testing-and-acceptance.md](docs/testing-and-acceptance.md) 与 [docs/data-and-script-reference.md](docs/data-and-script-reference.md)。

## 2026-12-28 · Git 版本管理、分支 Fork 与本地多版本并行

按用户要求配置本地开发用的 Git 版本体系：当前只有本地开发环境（尚未部署到正式生产），新旧版本通过不同端口 / 不同 origin 隔离；特殊场景使用本仓库内的长期分支；版本标签由用户手动创建；不引入自动发布脚本。应用代码、UI、生成器、`schemaVersion: 1` 与 `package.json` 版本 `1.0.1` 均未改动：

- **初始版本基线**：创建 annotated tag `v1.0.1`，指向 `ea81006`（当前可运行基线），并已推送到远端；`main` 继续作为稳定线，后续发布由用户手动更新 `package.json` / `CHANGELOG.md`、提交、创建并推送标签。
- **版本拓扑 SVG**（[scripts/generate-version-graph.mjs](scripts/generate-version-graph.mjs)、`npm run graph:versions`）：从本地 Git 分支 / 标签 / 父提交生成两张矢量图到 [docs/version-graphs/](docs/version-graphs/)：`version-topology.svg`（版本标签 / 分支尖端到最近版本祖先的压缩主图）与 `commit-topology.svg`（完整提交图）；不修改 Git 历史、不创建标签 / 提交 / 推送，远程跟踪分支不参与绘制。
- **旧版本隔离预览**（[scripts/preview-version.mjs](scripts/preview-version.mjs)、`npm run preview:version -- <ref> --port 4174`）：基于 Git worktree，在忽略的 `.versions/<安全名称>` 中安装依赖、构建并启动旧版本；不同端口属于不同浏览器 origin，IndexedDB / localStorage 自动隔离；当前工作区与 `main` 不变。`--rebuild` 可强制重建；工作区已指向不同提交时不会自动重置，需先手动移除。
- **分支与标签约定**：普通改动使用 `feature/<主题>`；特殊场景使用长期分支 `fork/<场景>` 与独立标签 `fork/<场景>/vX.Y.Z`；GitHub 的独立 Fork、Rulesets / 分支保护与 Required checks 属于网页设置，本次未代改。
- **工程数据备份 / 恢复流程**：新增 [docs/git-versioning-guide.md](docs/git-versioning-guide.md) 第 9 节，按「工程菜单 → 导出工程 JSON」备份到被忽略的 `backups/`，回退或跨版本后按需「导入工程 JSON…」恢复；Git 不接触浏览器 IndexedDB，且提示 `schemaVersion` 兼容性风险。`.gitignore` 新增 `.versions/` 与 `backups/`。
- **文档**：新增 Git 指南（文档集 **18 个 Markdown 文件**）；README、docs/README、AGENTS.md、HANDOFF.md、architecture、api-reference、testing-and-acceptance、user-guide 同步说明；新增 package scripts `graph:versions` / `preview:version`。
- **验证（本轮）**：
  - `npm run graph:versions` 在本仓库及含 `fork/dlc`、`fork/dlc/v1.0.0`、`feature/merge-demo`、合并提交与多版本标签的临时克隆中生成并渲染 SVG 成功；
  - `npm run preview:version -- v1.0.1 --port 4174` 成功创建 worktree、安装依赖、构建并与 4173 的当前版本同时运行；浏览器测试确认 4173 写入的 localStorage 在 4174 不可见（反之亦然）；随后停止服务并移除测试 worktree；
  - `npm run docs:check` 通过（18 个 Markdown 文件）；单测 **14 个文件 / 111 项**与 E2E **29 步**结果沿用上一功能提交（本次未改应用代码与 UI）。
- **未覆盖 / 需要用户操作**：GitHub 网页侧的真正 Fork、分支保护 / Rulesets、Pull Request 审批规则尚未设置；正式生产环境的多版本部署（独立子域名 / 站点）尚未配置；工程数据仍由浏览器导出 / 导入手动备份，Git 无法自动回滚浏览器数据。

## 2026-12-28 · 对话界面：按 UI 套件自定义 ADV / NVL 与快捷按钮

在保持 `schemaVersion: 1`、版本 `1.0.1`、7 个生成 `.rpy` 不变的前提下，新增顶部 **「对话界面」** 页（第 9 个顶层标签），把游戏内 ADV 对话框、说话人名牌、NVL 文字页与快捷按钮做成按 UI 套件保存的可视化数据，并可选地覆盖 Ren'Py 的 `say` / `nvl` screen：

- **数据模型**（[types.ts](src/types.ts)、[factories.ts](src/lib/factories.ts)、[seed.ts](src/seed.ts)、[store.ts](src/store.ts)）：
  - `Project.dialogueUi = { enabled: boolean }`（默认 `false`，显式启用才覆盖目标工程界面）；
  - `UiSetDef.dialogue: DialogueUiDef`（`window`、`namebox`、`buttons`）与 `UiSetDef.nvl: NvlUiDef`（`window`、`buttons`、`lineSpacing`），面板含背景素材 / 背景色 / 不透明度 / 边框 / 圆角 / 内边距 / 图片九宫格边距、归一化中心 X/Y、基础宽高与整体缩放比例；快捷按钮含文案、Ren'Py 动作、位置 / 尺寸、背景 / 悬停 / 文字 / 描边色、描边 / 圆角 / 字号；
  - 默认套件：ADV 窗口 1400×240 @ (50%, 82%)、名牌 280×60 @ (28%, 70.5%)、NVL 窗口 1500×760 @ (50%, 52%)、缩放 1；ADV / NVL 各 6 个默认快捷按钮（历史 / 跳过 / 自动 / 存档 / 读档 / 设置）；
  - 旧工程导入时由 `sanitizeImportedProject` 补齐缺失的 `dialogueUi` / `dialogue` / `nvl` 并按数值范围清洗；复制 UI 套件时为对话 / NVL 快捷按钮重新生成 id；新增 Store actions：`setDialogueUiEnabled`、`updateDialoguePanel`、`updateDialogueNvlSettings`、`addDialogueButton`、`duplicateDialogueButton`、`updateDialogueButton`、`deleteDialogueButton`。
- **新页面**（[DialogueUiView.tsx](src/components/DialogueUiView.tsx)、[styles.css](src/styles.css)、[App.tsx](src/App.tsx)、[TopBar.tsx](src/components/TopBar.tsx)）：
  - 三栏布局：左栏 = ADV / NVL 模式导航、画布元素图层列表与 UI 套件列表（新建 / 复制 / 上移 / 下移 / 删除 / 改名）；中栏 = 1920×1080 预览（示例背景舞台选择、参考线、选框与拖动手柄）；右栏 = 面板 / 名牌 / 快捷按钮检查器；
  - 鼠标拖动元素移动、拖右下角手柄改基础尺寸（`Shift` 吸附 8px 网格）；检查器可输入默认 X/Y%、基础宽高、缩放比例、背景图片 / 纯色 / 描边 / 圆角 / 内边距 / 九宫格边距，以及 NVL 行距与按钮全部样式；「恢复默认位置与缩放」只重置几何，不覆盖用户样式；
  - 顶部「启用自定义界面」开关与 UI 套件下拉；未启用时预览可用但导出不覆盖目标工程；启用时明确提示会覆盖 `say` / `nvl` 与 `quick_menu`。
- **生成与校验**（[dialogueUi.ts](src/lib/dialogueUi.ts)、[compiler.ts](src/lib/compiler.ts)、[validator.ts](src/lib/validator.ts)）：
  - 启用时在 `stage_frontend.rpy` 末尾追加：每套 UI 的 `screen stagelab_say_<slug>(who, what)` / `screen stagelab_nvl_<slug>(dialogue, items=None)`、ATL transform（`xpos / ypos / xanchor / yanchor / zoom`）、9-slice 纯色 SVG 或素材图片背景、内嵌快捷按钮、Ren'Py 原生入口 `screen say` / `screen nvl`（多套 UI 按活动 `stagelab_active_ui_set` 分发，单套 UI 直接 `use`）与空 `screen quick_menu(): pass`（抑制目标工程默认快捷菜单，避免重复）；
  - 保留 `window` / `what` / `who` / `namebox` id、`style_prefix "say"` / `"nvl"` 与 `SideImage()`；NVL 使用 `vbox` / `spacing` / `for d in dialogue` 与 `items` 菜单项；`history` / `save` / `load` / `preferences` 等动作仍依赖目标工程对应 screen；
  - 未启用时 `stage_frontend.rpy` 和 `getGeneratedFrontendAssets()` 输出不变；启用后为无图片背景的窗口 / 名牌生成 `ui/generated/stagelab_dialogue_<mode>_<slug>_<window|namebox>.svg`，为每个快捷按钮生成 `..._btn_<buttonId>_{idle,hover}.svg`；
  - 新增体检代码：`dialogue-panel-size` / `dialogue-panel-background` / `dialogue-panel-background-kind` / `dialogue-panel-scale` / `dialogue-panel-position` / `dialogue-panel-offscreen` / `dialogue-panel-style`、`dialogue-button-id` / `dialogue-button-action` / `dialogue-button-size` / `dialogue-button-position` / `dialogue-button-label` / `dialogue-button-color` / `dialogue-button-style`、`dialogue-nvl-spacing`。演示工程仍保持 0 warning / 0 error。
- **帮助与文档**：帮助快速上手增至 **14 步**（新增第 14 步「对话与 NVL 界面套件」）；[README.md](README.md)、[docs/ui-editor-guide.md](docs/ui-editor-guide.md)（新增对话 / NVL 界面章节）、[docs/data-and-script-reference.md](docs/data-and-script-reference.md)、[docs/api-reference.md](docs/api-reference.md)、[docs/architecture.md](docs/architecture.md)、[docs/testing-and-acceptance.md](docs/testing-and-acceptance.md)、[docs/user-guide.md](docs/user-guide.md)、[docs/export-and-renpy-guide.md](docs/export-and-renpy-guide.md) 等同步更新；导出 README 模板新增「对话 / NVL 界面（可选）」能力行与覆盖说明。文档集仍为 17 个 Markdown 文件。
- **测试、E2E 与截图**：
  - 单测新增 3 项：`tests/compiler.test.ts`（默认不生成；启用后 say / nvl / 分发 / 快捷按钮 / 资源 / 图片背景 / 单套直连）、`tests/frontend.test.ts`（旧工程补齐 `dialogue` / `nvl` 与工程级开关）、`tests/validator.test.ts`（尺寸 / 素材 / 动作 / id / 行距校验）；总计 **14 个文件 / 111 项** 通过；
  - E2E 新增第 27 步「对话界面：按 UI 套件自定义对话框、名牌、NVL 与快捷按钮」（ADV 基础尺寸 / 缩放 / 位置、名牌、添加并修改 / 复制 / 删除快捷按钮、NVL 独立缩放、启用开关、`stage_frontend.rpy` 的 `screen say` / `nvl` / 分发 / `zoom 1.1` / `zoom 0.9` / `QuickSave()` / `quick_menu` 断言），字体排版顺延为第 28 步、写作为第 29 步；E2E 共 **29 步** 通过；新增截图 `37-dialogue-ui.png`，共 **37 张截图**（01–22、25–37）；
  - 本轮最终状态运行 `typecheck`、`test`、`docs:check`、`build`、29 步 E2E、`check:server`、`check:renpy`（详见 [HANDOFF.md](HANDOFF.md) 验证记录）。`samples/rain-letter-renpy.zip` 未重新生成（种子 `dialogueUi.enabled` 为 false，生成脚本与 SVG 不变；现有样本仍为 2,723,268 字节，其内嵌 README 未包含本轮新增的对话界面行）。
- **未验证 / 边界**：真实 Ren'Py 8.x 中覆盖 `say` / `nvl` 后 displayable id（`window` / `what` / `who`）与 `use` 关系、`style_prefix` 继承与目标工程 `gui.rpy` / `screens.rpy` 加载顺序、9-slice 素材与生成 SVG、`quick_menu` 空 screen 的覆盖顺序、`renpy.variant("small")` 下 `SideImage` 行为、`nvl` 的 `items` 菜单项与快捷按钮点击都**未在 Ren'Py SDK 中 Lint / 实机验证**；E2E 第 27 步只覆盖编辑器交互与生成文本。

## 2026-12-27 · 时间轴 UI 套件切换（默认 UI 持续生效）

在保持 `schemaVersion: 1`、版本 `1.0.1`、7 个生成 `.rpy` 不变的前提下，把游戏内 UI 套件从“按条件自动切换”改为“默认 UI 持续 + 时间轴坐标点切换”：

- **数据与时间轴**（[types.ts](src/types.ts)、[factories.ts](src/lib/factories.ts)、[lanes.ts](src/lib/lanes.ts)、[Timeline.tsx](src/components/Timeline.tsx)）：
  - 新增 `UiSwitchEvent { type: 'ui_switch', uiSetId }`（`EVENT_LABEL.ui_switch = 'UI 切换'`）；时间轴新增第 4 条轨道「UI 切换」（共 9 条），插入按钮「UI切换」在播放头处创建坐标点，默认目标从插入点之前的活动套件按 `uiSets` 列表循环取下一套；
  - 检查器新增 `UiSwitchInspector`：起点、目标套件下拉、执行前后套件说明、缺失套件警告与导演备注；右键切换点可直接选择目标套件；
  - `stageEventSort` 让同一时刻的 `ui_switch` 先于对白 / 画面等事件执行。
- **新语义**：新游戏默认持续使用第一套 UI；每个切换点之后持续使用所选 UI，直到下一个切换点；没有后续切换点时不会自动恢复默认；新游戏再次从第一套开始。导出为 `default stagelab_active_ui_set = ""`（`stage_ui.rpy`）、`label start` 初始化为第一套 slug、每个事件 `$ stagelab_active_ui_set = "<slug>"`。变量跨舞台保持并随存档 / 回滚保存；旧的非默认套件 `condition` 保留为“活动 UI 尚未设置（进入新游戏前）”时的备用条件。
- **编译器与分发**（[compiler.ts](src/lib/compiler.ts)、[frontend.ts](src/lib/frontend.ts)、[validator.ts](src/lib/validator.ts)）：
  - `buildStageUiPlan` 在 `uiSets.length > 1` 时即为每个有按钮套件生成按钮 screen，舞台级分发器先按活动 UI `use`；活动套件在该舞台没有按钮时不显示按钮且不回退；活动 UI 为空时才按备用 `condition` / 默认套件；
  - 菜单入口 screen 同样优先按活动 UI，备用条件保留为 `elif`；单套 UI 工程保持旧输出（不生成活动 UI 状态变量）；
  - 新增校验 `ui-switch-target`（error）；不再对非默认套件缺少 `condition` 报 `ui-set-condition` warning，语法错误仍报 `ui-set-condition-syntax`；缺失目标的切换点导出时回退第一套；
  - 删除 UI 套件时自动把指向它的 `ui_switch` 改回默认套件并在 Toast 显示数量；新建 / 复制套件不再提示填写条件。
- **预览与编辑器**（[preview.ts](src/lib/preview.ts)、[store.ts](src/store.ts)、[PreviewStage.tsx](src/components/PreviewStage.tsx)、[Inspector.tsx](src/components/Inspector.tsx)、[contextMenus.tsx](src/components/contextMenus.tsx)）：
  - `PreviewState.activeUiSetId` 用 `uiSetAtTime` 解析；舞台预览只显示活动 UI 套件的舞台按钮，多套 UI 时标题旁显示 `UI · 套件名` 徽标，Debug HUD 显示当前 UI；
  - 分支选项跳转时变量与 UI 基底一起带入下一舞台（`previewUiSetBase`）；手动切舞台 / 重新开始 / 循环回到 0 重置为默认 UI；
  - 预览不修改真实游戏状态；真实游戏中活动 UI 的跨舞台 / 读档持久性由生成的 `default stagelab_active_ui_set` 保证。
- **界面文案与文档**：UI 套件编辑器、帮助步骤 2 / 9、脚本页文件说明、导出 README 与全部指南同步新语义（默认 UI、时间轴切换、备用条件）；README 新增「游戏内 UI 套件切换」小节与截图 `36-ui-switch.png`。
- **测试、E2E 与截图**：
  - 单测新增 6 项（compiler：切换赋值 / 同刻顺序 / 单套无状态变量；frontend：无条件套件活动分发 / `label start` 只初始化一次；preview：默认 + 切换点 + 持续到下一个点；preview：跨舞台基底与非法基底；lanes：UI 切换标记；validator：缺失目标 / 无备用条件不告警），共 **14 个文件 / 108 项** 通过；
  - E2E 新增第 26 步「时间轴 UI 切换」（默认 UI 持续 → 3.2s 切到夜篇 DLC 并保持到 7.5s → 5.0s 切回默认 UI 并保持到 8.0s；检查器目标、预览徽标、舞台按钮过滤、`stage_ui.rpy` / `stage_frontend.rpy` / `script.rpy` 生成文本），字体排版顺延为第 27 步、写作为第 28 步；E2E 共 **28 步** 通过，新增截图 `36-ui-switch.png`，共 **36 张截图**（01–22、25–36）；
  - 文档集仍为 17 个 Markdown 文件；同步更新 README、docs、AGENTS、HANDOFF 与 `RENPY_EXPORT_README` 模板；
  - 本轮最终状态运行 `typecheck`、`test`、`docs:check`、`build`、28 步 E2E、`check:server`、`check:renpy`（详见 [HANDOFF.md](HANDOFF.md) 验证记录）。`samples/rain-letter-renpy.zip` 未重新生成（演示种子没有第二套 UI / 切换点，文件计数仍为 2,723,268 字节；其内嵌 README 描述为旧版）。
- **未验证 / 边界**：真实 Ren'Py 8.x 中 `default stagelab_active_ui_set` 在 screen 条件里的重绘时机、同刻 `$` 赋值后的 UI 刷新、跨舞台 / 存档 / 回滚 / 返回主菜单 / `main_menu` 场景行为均**未实机验证**；E2E 第 26 步只覆盖编辑器预览、Inspector 与生成文本。预览仅模拟单舞台时间轴，直接手动切舞台会重置为该舞台默认 UI。

## 2026-12-20 · 右键快捷编辑与字体 / 角色排版

在保持 `schemaVersion: 1`、版本 `1.0.1`、7 个生成 `.rpy` 与现有数据兼容的前提下，新增「剪辑软件式」右键操作与字体排版：

- **通用右键快捷菜单**（[ContextMenu.tsx](src/components/ContextMenu.tsx)、[contextMenus.tsx](src/components/contextMenus.tsx)）：
  - 右键舞台画布：打开舞台属性、字体与排版、角色字体与颜色、复制 / 设为起始 / 删除舞台（带确认）；
  - 右键时间轴任意片段：打开属性（检查器）、跳到片段起点、复制（+0.5s）/ 删除；右键对白或 NVL 片段追加「快速编辑」、**预制演出效果**（闪白 / 镜头震动 / 镜头推近 / 焦点模糊 / 电影黑边）与**预制音效**（列出素材库 `sfx` 素材；无素材时跳转素材库）；
  - 预览画布中的 ADV 对白框、NVL 页、立绘 / UI 叠加图同样可右键打开对应事件菜单；背景 / 空白处是舞台菜单；
  - Portal 挂载、视口边缘避让、首项聚焦、`↑/↓/Home/End/Enter`、`Esc` / 点击外部 / 滚动 / 失焦关闭；`data-action` 供 E2E 稳定选择。
- **快速编辑**（[QuickEditDialog.tsx](src/components/QuickEditDialog.tsx)）：对白可改角色、正文、起点、时长；NVL 可改页标题、起点、时长、逐行角色与文字、增删行；`Ctrl+Enter` 保存、`Esc` 取消。Store 新增 `quickEditEventId` / `openQuickEdit` / `closeQuickEdit`，弹窗打开时暂停预览。
- **预制事件工厂与 Store Action**（[factories.ts](src/lib/factories.ts)、[store.ts](src/store.ts)）：`QUICK_EFFECT_PRESETS`、`createPresetEffectEvent`、`createPresetSfxEvent`；新增 `insertPresetEffect(effect, start, preset?)` 与 `insertPresetSfx(assetId, start)`，在片段起点（0.1s 取整）插入、选中并写入撤销历史。SFX 预设音量 0.6、`sound` 通道、时长取素材时长或 2.0s。
- **字体素材与排版数据**（[types.ts](src/types.ts)、[assets.ts](src/lib/assets.ts)、[fonts.ts](src/lib/fonts.ts)、[seed.ts](src/seed.ts)）：
  - `AssetKind` 新增 `'font'`（`.ttf` / `.otf`，导出 `fonts/`，上传上限 20MB）；素材库 / 素材抽屉支持字体类型、字样缩略图与筛选；字体素材不插入时间轴，点击 / 双击打开「字体与排版」；
  - `CharacterDef` 新增 `textColor?: string`（`what_color`）与 `fontId?: string | null`（`who_font` / `what_font`）；`Project` 新增 `typography: { advFontId: string | null; nvlFontId: string | null }`；旧工程由 `sanitizeImportedProject` 补齐；删除字体素材会清空 `typography` 与角色引用；
  - 浏览器预览用 FontFace API 按素材 id 注册字体、用 CSS 字体栈应用 ADV / NVL / 角色字体；缺字由浏览器回退。
- **编译、校验与导出**（[compiler.ts](src/lib/compiler.ts)、[validator.ts](src/lib/validator.ts)、[exporter.ts](src/lib/exporter.ts)）：
  - `stage_characters.rpy` 生成 `style say_dialogue / say_label`（ADV 全局字体）与 `style nvl_dialogue / nvl_label / nvl_thought`（NVL 全局字体）；角色独立字体 / 台词颜色写入 `Character(..., who_font=..., what_font=..., what_color=...)`；
  - 旁白默认沿用 `narrator` / `nvl_narrator`；为旁白设置独立字体或台词颜色时生成 `Character(None, …)`（NVL 带 `kind=nvl`）；
  - 新增体检警告 `character-font` / `typography-font-missing` / `font-format` 与提示 `character-text-color`；缺失或非 TTF/OTF 的引用回退默认字体；
  - 字体素材随 ZIP 写入 `game/fonts/`，`RENPY_EXPORT_README.md` 增加字体目录、能力映射与边界；直接 Ren'Py 同步同样包含字体素材（演示种子没有字体，同步计划仍 78 文件）。
- **界面入口**：顶部工具栏新增「字体与排版」图标、工程菜单项；舞台设置底部、舞台右键、角色管理页脚均可打开 [TypographyModal.tsx](src/components/TypographyModal.tsx)（上传字体、ADV / NVL 两套字体卡片与实时预览、角色字体 / 姓名色 / 台词色列表）；角色管理每行新增独立字体与台词色；帮助快速上手增至 **13 步**（新增第 13 步字体与角色排版），Ren'Py 对照表与快捷键说明同步。
- **测试、E2E 与截图**：
  - 新增 `tests/fonts.test.ts` 8 项（字体识别 / `typography` 归一化、CSS 字体族、ADV / NVL `style` 与角色字体 / 颜色、旁白 `Character(None, …)`、关闭注释、缺失 / 非法引用回退与体检、快捷预设工厂、ZIP 字体与 README）；单元测试共 **14 个文件 / 102 项** 通过；
  - E2E 新增第 25 步「右键快捷菜单」（舞台属性 / 删除 / 字体入口、对白快速编辑、预制镜头震动与 SFX、预览对白右键、NVL 快速编辑打开 / 取消）与第 26 步「字体与排版」（上传 `tests/fixtures/e2e-adv-sans.otf` / `e2e-nvl-serif.otf`、FontFace 加载、ADV / NVL 字体不同、角色独立字体与台词色 `#ffd166`、预览与 `stage_characters.rpy` 生成文本断言）；写作 App 步骤顺延为第 27 步；E2E 共 **27 步** 通过，新增截图 `34-context-menu.png`、`35-typography.png`，当前共 **35 张截图**（01–22、25–35）。字体夹具是 Noto Sans / Serif SC 的小型子集（SIL OFL 1.1，见 `tests/fixtures/OFL-NotoCJK.txt` 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)），仅用于测试，不随导出的用户工程打包。
  - `npm run docs:check`、`npm run typecheck`、`npm run build`、`npm test`、`npm run e2e` 与 `npm run check:server` 在本轮最终状态下通过（详见 [HANDOFF.md](HANDOFF.md) 的验证记录）；样本 `samples/rain-letter-renpy.zip` 未重新生成（演示种子没有字体与排版配置，仍为 2,723,268 字节）。
- **未验证 / 边界**：真实 Ren'Py 8.x 中的字体加载、`Character(who_font=…)` / `style say_* / nvl_*` 对 `kind=nvl` 与目标工程自定义 `style` 的优先级、中文字形覆盖与 NVL 窗口 screen 字体均**未实机验证**；右键快捷菜单是编辑器交互，同一 `sound` 通道重叠仍会互相打断；字体素材仅支持 `.ttf` / `.otf`（≤ 20MB）。

## 2026-12-19 · AI 交接文档与 GitHub 发布信息

为让其他 AI / 维护者可以接手，补充了交接资料并更新实际发布地址（无功能、无版本变化，仍为 `1.0.1`）：

- 新增根目录 [AGENTS.md](AGENTS.md)（AI 操作手册：架构地图、硬约束、验证命令、截图规范、禁区、后续流程）、[HANDOFF.md](HANDOFF.md)（2026-12-19 状态快照、验证记录、未完成事项、5 分钟上手步骤）与 [CLAUDE.md](CLAUDE.md)（入口指针）；README 顶部与 `docs/README.md` 增加 AI 协作者入口。
- GitHub 实际仓库为 **OpticalChopping/Ren-Chan-Now**（`https://github.com/OpticalChopping/Ren-Chan-Now`，分支 `main`）；README 的 GitHub 章节更新为克隆 / 日常提交推送 / Pages / CI 说明（Pages 预计地址 `https://opticalchopping.github.io/Ren-Chan-Now/`，是否已在 GitHub 启用未在本环境验证）；`package.json` 增加 `repository` / `homepage` / `bugs` 元数据。旧的 `renpy-stagelab` 远端名与创建空仓库步骤仅保留在历史沟通中。
- 交接状态：基础提交 `20dea51`、维护者在 GitHub 上对 README 的改名编辑 `7c7657d`（保留标题 `Ren酱Now!!!` 与页脚 `Ren-Chan-Now!`）与本交接提交 `b148574` 均已位于 `origin/main`（rebase 后推送，无强推）。GitHub Actions / Pages 的线上运行结果未从本地环境确认。
- 文档与验证计数不变：文档集 **17 个 Markdown 文件**、截图 **33 张**（01–22、25–33）、单测 **13 文件 / 94 项**、E2E **25 步**、样本 **2,723,268 字节**。本轮仅改文档与元数据；交接前的完整本地验证记录见 [HANDOFF.md](HANDOFF.md)。

## 2026-12-19 · 移除 Android APK 交付

按用户决定，Android APK 交付已整体移除：**不再构建、签名、下载或分发 APK**。项目继续提供「墨稿」写作 PWA（`/writer/`）、`Writer.bat` 局域网模式与 StageLab 导入 / 导出流程；版本仍为 `1.0.1`（不代表发布了新的 APK / 应用版本）。

- **删除的 APK 交付物 / 源码**：`android/`（WebView 壳源码、`build-apk.mjs`、本地签名密钥）、`release/`（APK 与 `.sha256`）、`docs/android-apk-guide.md`、`scripts/gen_android_icons.py`、APK 截图 `screenshots/23-apk-embedded-home.png` 与 `screenshots/24-apk-embedded-export.png`；不再有 `dist/stagelab-writer-*.apk` 拷贝。原构建产物与密钥未随仓库保留。
- **脚本与构建入口**：`package.json` 移除 `apk` / `apk:fast` 脚本；`scripts/serve.mjs` 不再扫描 / 复制 / 提供 / 打印 APK 下载，移除 `.apk` MIME；LAN 启动输出只包含编辑器与写作 PWA 地址；`Writer.bat` 标题改为 `StageLab Writer - LAN`。
- **界面与帮助**：帮助弹窗第 11 步与写作 PWA 提示不再提及 APK、`release/` 或旧 Android 指南；写作 PWA 仍显示安装 / StageLab 链接等浏览器功能。
- **`.gitignore`**：移除 Android 专属条目，只保留通用密钥 / 证书规则（`*.keystore`、`*.jks`、`*.p12`、`*.pfx`、`*.pem`、`*.key`、`.env*` 等）与既有构建 / 日志 / 测试输出忽略项。
- **保留的写作能力**：PWA（`public/writer/`、`/writer/`）、`Writer.bat` 局域网模式、`.stagewriter.json` 导入 / 导出、`samples/writer-demo.stagewriter.json` 与 `docs/writer-app-guide.md`（已改为纯 PWA 指南）；`window.StageWriter` 原生桥接仅作为未使用的旧 APK 兼容代码留在 `public/writer/app.js`，不是受支持的产品功能，也不再宣传。
- **文档**：README、docs/README、writer-app-guide、user-guide、architecture、api-reference、testing-and-acceptance、faq-troubleshooting、launcher-and-terminal、export-and-renpy-guide 等已移除 APK 说明、`android/` / `release/` 路径、APK 截图 23/24 与失效链接；当前文档集 **17 个 Markdown 文件**；当前截图 **33 张**（01–22、25–33；23/24 已删除）；单元测试仍 **13 文件 / 94 项**、E2E 仍 **25 步**、`samples/rain-letter-renpy.zip` 仍为 **2,723,268 字节**。
- **许可证与第三方声明**：新增根目录 [LICENSE](LICENSE)（MIT，Copyright 2026 Ren'Py StageLab contributors）、[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)（运行时 / 开发依赖、原创素材说明与 MIT / ISC / Apache-2.0 全文）；`package.json` 添加 `"license": "MIT"`；README 新增「许可证」章节与目录项。导出的 Ren'Py 工程与用户创作内容归用户所有。

## 2026-12-19 · GitHub 仓库整理与发布准备

为公开托管做的仓库整理，**不改变编辑器功能与运行时行为**，版本仍为 `1.0.1`：

- 完善 `.gitignore`：排除 `node_modules/`、`dist/`、`.tmp/`、`logs/`、`*.tsbuildinfo`、`test-results/`、通用密钥 / 证书（`*.keystore` / `*.jks` / `*.pem` / `*.key`）、`.env*` 与 E2E 临时导出包 `screenshots/e2e-export.zip`；新增 `.gitattributes`（`.bat` 保持 CRLF，图片 / 音频 / ZIP / 密钥等为二进制）与 `.editorconfig`。
- 新增 GitHub Actions：`.github/workflows/ci.yml`（push / PR 运行 `typecheck`、Vitest、`docs:check`、`build`）与 `.github/workflows/pages.yml`（`main` 自动构建并部署 GitHub Pages；静态站点下不提供本地启动器 API）。
- README 新增「上传到 GitHub」章节：创建空仓库、Git CLI 提交 / 推送、GitHub Desktop 备选、开启 Pages 与 CI 说明；目录与项目结构补充 `.github/`、忽略规则和本地密钥边界。
- 新增 [LICENSE](LICENSE)（MIT）与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)；`package.json` 添加 `"license": "MIT"`；README 增加「许可证」章节。
- 截图 `29-renpy-link-dialog.png`、`30-renpy-link-picker.png`、`31-renpy-link-sync-log.png` 已在隔离测试中通过临时映射盘 `V:` 重新生成，不再暴露作者本机用户目录路径；`npm run check:renpy` 通过（fake SDK / fake 工程）。当前截图共 33 张（01–22、25–33）。
- 文档与链接：`npm run docs:check` 覆盖 **17 个 Markdown 文件**。

## 未发布（开发中） · Steam 成就编辑器与 Steamworks 清单

> 本次功能尚未发布新版本：`package.json` / APK 仍为 `1.0.1`（APK 未重建、SHA-256 不变）。顶部导航由 7 页增至 **8 页**（新增「成就」），自动生成文件仍为 **7 个** `.rpy`；工程 `schemaVersion` 仍为 `1`。演示样本已重新生成：`samples/rain-letter-renpy.zip` 为 **2,723,268 字节（约 2.60 MB）**，新增根目录 `STEAM_ACHIEVEMENTS.json` 并更新 README / `stage_ui.rpy`（20 个素材、50 个生成 SVG 不变）。上一节（Ren'Py SDK 对接）中「7 个页面」「2,720,038 字节」「24 步 E2E / 截图 01–31」等为当时的记录，当前状态以本节为准。真实 Ren'Py SDK / Steam 客户端 / Steamworks 均未安装，**Steam 成就功能未做真实环境验证**。

- **新增第 8 个顶部页面「成就」**（`AppTab` 新增 `'achievements'`；顺序：舞台 / 路线图 / 界面 / 开场菜单 / **成就** / 素材库 / 变量 / 脚本），页内标题「成就编辑器」（`STEAM ACHIEVEMENTS`），三栏布局：
  - [src/components/AchievementsView.tsx](src/components/AchievementsView.tsx)：左栏 **Steam 对接**（Steam App ID 输入，只保留数字；已配置 / 未配置 / 无效标签）、**成就库**（新建 / 多库选择 / 名称）、**成就列表**（新建；图标或 ★、序号、API 名称、稀有标记、缺图标圆点）；中栏 **成就墙预览** 与 **Steamworks 清单**（下载 / 复制清单、读数卡、核对清单、全部成就行）；右栏检查器（上移 / 下移 / 复制 / 删除，小图标上传 / 选择 / 清除，名称、描述、未解锁提示、Steam API 名称、稀有开关、App ID 读数、解锁条件与初始变量预览、生成代码 / Steamworks 对照）；
  - 「界面」页的成就浏览库编辑保留，与「成就」页编辑**同一份数据**；界面页新增说明与 **「前往『成就』页」** 按钮，Steam 字段在「成就」页统一配置；
  - 帮助弹窗快速上手增至 **12 步**，新增第 10 步「Steam 成就与解锁条件」（原 10 / 11 顺延为 11 / 12）；`PreviewStage` 的成就功能预览也显示图标与 `稀有` 徽标。
- **数据模型与迁移**（`schemaVersion` 仍为 1）：
  - [src/types.ts](src/types.ts)：`AchievementDef` 新增可选 `steamApiName?: string`、`rare?: boolean`、`iconAssetId?: string | null`；新增 `SteamSettings { appId: string }` 与 `Project.steam?: SteamSettings`；
  - 演示工程 5 个成就显式 API 名称：`ACH_FIRST_STEP`、`ACH_AFTER_RAIN`、`ACH_ROOFTOP_WIND`、`ACH_OLD_SCHOOL`、`ACH_REMEMBERED_RAIN`；仅 `ach-remembered-rain`（没有忘记的雨）`rare: true`；所有种子图标为 `null`；演示 / 空白工程 `steam.appId` 为空；
  - 旧工程导入 / IndexedDB 升级：`sanitizeImportedProject` 为缺失 / 空白 `steamApiName` 按内部 id 推导，`rare: false`，`iconAssetId: null`，`steam: { appId: '' }`；旧 JSON 可继续导入；
  - 新建成就（`makeAchievement`）默认按 id 推导 API 名称；成就页 / 新建功能处的默认成就使用 `ACH_NEW_ACHIEVEMENT`（占用时 `_2`…）；复制成就默认 `<源名称>_COPY` 并去重；新增 Store Action `setSteamAppId`。
- **字段语义与工具**：
  - 新增 [src/lib/steamAchievements.ts](src/lib/steamAchievements.ts)：`STEAM_ACHIEVEMENT_API_NAME_RE`（字母开头、字母 / 数字 / 下划线、4–128）、ACH 风格正则 `^ACH_[A-Z0-9_]+$`、`deriveSteamApiName`、`achievementApiName`、`safeSteamApiName`、`uniqueSteamApiName`（大小写不敏感）、App ID 校验（1–10 位、1..0xffffffff）、`achievementIconIssues`（256×256 推荐 / 最小 64 / 非正方形 / 未知尺寸）、`collectAchievementEntries`、`steamAchievementReadiness`、`buildSteamAchievementManifest`；纯函数、不联网、不调用 Steamworks API；
  - 图标：**上传**通过既有 `createAssetFromFile(file, 'ui', project)` 创建 UI 素材并引用（E2E：`public/writer/icon-512.png` → `ui/icon-512.png`，素材数 20 → 21）；也可从全部图片素材选择 / 清除；Steamworks 推荐 256×256 方形 PNG / JPG（最小 64×64）；512×512 给推荐提示，非正方形 / <64 为 warning；缺失 / 非图片为 `achievement-icon` warning；游戏内成就浏览显示 56×56 图标，Steamworks 可基于已达成图标自动生成未达成灰度图（StageLab 不上传）；`rare` 只写入 StageLab 与清单，Steam 稀有展示由 Valve 按全球解锁率决定、不能通过 API 强制。
- **生成代码（[src/lib/compiler.ts](src/lib/compiler.ts) 的 `stage_ui.rpy`）**：
  - 合法非空 App ID 时在文件顶部（文件头后、screen 前）生成 `define config.steam_appid = <数字>`；即使工程没有成就但 App ID 合法也会生成；空 / 非法不生成；
  - 每个成就库的 browser screen / `*_data` / `*_rows` / `*_progress` 保留；`_data` 每行新增 `steam / rare / icon`；解锁状态改用 `bool(achievement.has(item["id"]))`，不再在 screen 中重新求值条件；有图标时 `add (ach["icon"]) xysize (56, 56)`，否则 ★/☆；稀有标题追加 `  ·  稀有`；
  - 在成就 screen 之后、舞台按钮 screen 之前生成全局 `stagelab_achievement_entries`（`id / steam / condition / rare / icon`，`steam` 用 `safeSteamApiName`）、`stagelab_achievements_check()` 与注册循环：`achievement.register(_ach["id"], steam=_ach["steam"])`；回调加入 `config.start_interact_callbacks`；每次 interaction 开始时检查条件（空 = 始终解锁；`eval` 异常跳过），`achievement.has` 为假才 `achievement.grant(id)`，有变化才 `achievement.sync()`；本地 persistent 保留、变量回落不撤销；无条件 / 异常不注册 / 无成就不生成该块；关闭注释时只去注释、代码仍生成；
  - 真实 Ren'Py 的 register / grant / has / sync / `start_interact_callbacks` / Steam 同步、`config.steam_appid` 冲突与图标显示均**未验证**；`config.steam_appid` 与目标项目 `options.rpy` 已有定义只能保留一处。
- **校验器（[src/lib/validator.ts](src/lib/validator.ts)）**：
  - 新增 `steam-app-id`（error，非空非法 App ID）、`achievement-steam-name`（error，有效 API 名称非法）、`achievement-steam-name-style`（warning，合法但非大写 `ACH_*`）、`achievement-steam-name-duplicate`（error，跨库有效 API 名称大小写不敏感重复）、`achievement-id-duplicate`（error，跨库内部 id 重复）、`achievement-icon`（warning，图标素材缺失 / 非图片）、`achievement-icon-size`（warning：非正方形 / <64；info：推荐 256、缩小、尺寸不可确认，含 512×512）；既有 `achievement-id` / `achievement-condition` / `achievement-empty-text` 保留；
  - 未设置图标、未配置 App ID（空）、仅描述为空、标题重名只作为页面就绪度提示，不进入校验器；旧 seed 仍 **0 error / 0 warning**（5 个成就、1 个稀有、无图标、无 App ID）。
- **导出与清单**（[src/lib/exporter.ts](src/lib/exporter.ts)）：
  - ZIP 根目录在有 ≥1 个成就或 App ID 非空时加入 `STEAM_ACHIEVEMENTS.json`（`schemaVersion / generator / projectName / appId / generatedAt / note / achievements[]`；条目含 `apiName / name / description / rare / icon / hint / condition / localId`，`icon` 相对 `game/` 或 `null`）；不是 Steamworks 官方导入格式，也不自动上传；
  - `RENPY_EXPORT_README.md` 新增「Steam 成就对接」一节、全部成就对照表与映射表行；`stage_ui.rpy` 描述更新；真实 Steam 同步未验证的声明；
  - 页面「下载 Steamworks 清单」下载 `<工程安全名>-steam-achievements.json`；「复制清单」复制 JSON；直接 Ren'Py 对接同步（`/api/renpy/sync`）仍只写 `game/` 脚本 / SVG / 素材，**不写 README / 清单**；图标 UI 素材随 `game/` 同步；
  - 演示样本 `samples/rain-letter-renpy.zip` / 解压目录已重新生成（2,723,268 字节，含 `STEAM_ACHIEVEMENTS.json`、更新 README / `stage_ui.rpy`；5 个成就、appId 为空、1 个稀有、无图标；素材 20 / 生成 SVG 50 不变）。
- **测试、E2E 与截图**：
  - 新增 `tests/steamAchievements.test.ts`（14 项）覆盖 API 名称推导 / 校验 / 唯一命名、成就收集与稀有 / 图标、App ID 与就绪度、图标规格、清单字段、`stage_ui.rpy` 生成（App ID / 注册 / 解锁 / 同步 / 图标 / 稀有 / 注释关闭）、校验器新代码、ZIP 清单 / README、空白工程不导出清单；单元测试共 **13 个文件 / 94 项** 通过；
  - E2E 新增第 24 步「成就编辑器：Steam App ID、稀有 / 图标 / 条件与 Steamworks 清单」（App ID `480`、雨停之后设稀有、上传 `icon-512.png` 并检查推荐提示、新增 / 编辑 / 复制 / 删除成就、初始变量预览、成就墙、Steamworks 清单、下载 `e2e-steam-achievements.json`、检查 `stage_ui.rpy` 的 define / register / grant / sync / 回调）；E2E 共 **25 步** 通过，墨稿写作 App 顺延为第 25 步；
  - 新增截图 `32-achievements-editor.png`、`33-achievements-steamworks.png`（E2E 后状态：App ID 480、2 个稀有（种子 1 + 雨停之后）、上传 512×512 成就图标为第 21 个素材并显示推荐提示；非纯 seed），`screenshots/e2e-steam-achievements.json` 为 E2E 下载清单；当前截图系列 **01–33**（29–31 仍来自 `check:renpy` 的 fake SDK 环境）；
  - `npm run check:renpy` 未受本功能影响，最终运行通过：其伪 SDK 同步计划仍为 78 个文件（8 脚本 + 50 生成 SVG + 20 素材；不含 README / 清单）；`npm run check:server`、`npm run typecheck`、`npm run build`、`npm run e2e`、`npm run check:renpy` 与 `npm run docs:check` 均在本轮最终状态下运行通过。
- **文档**：新增 [docs/steam-achievements-guide.md](docs/steam-achievements-guide.md)；同步更新 README、docs/README、user-guide、ui-editor-guide、data-and-script-reference、architecture、api-reference、export-and-renpy-guide、renpy-sdk-integration-guide、testing-and-acceptance、faq-troubleshooting、renpy-doc-notes、writer-app-guide、android-apk-guide（仅计数）；应用内帮助新增第 10 步并改为 12 步。`npm run docs:check` 覆盖 18 个 Markdown 文件（本次 0 问题）。
- **验证与未验证**：
  - 已确认：`npm run typecheck`、`npm run build`；Vitest **13 个文件 / 94 项**；E2E **25 步**（含新增第 24 步）；`npm run check:server`；`npm run check:renpy`（仍为 78 文件 fake 自检，通过）；`npm run docs:check` 为 **18 个文件 0 问题**；
  - **未验证**：本环境没有真实 Ren'Py SDK / Steam 客户端 / Steamworks 后台；`achievement.register / grant / has / sync`、`config.start_interact_callbacks`、`config.steam_appid`、Steam Support 自动同步、真实 `run` / 解锁、Steamworks 后台按 API 名称创建成就与图标上传均未验证；StageLab 不调用 Steamworks Web / Admin API、不保存凭据；`rare` 不是 Steam API 字段，Steam 稀有由 Valve 按全球解锁率判定；清单不是 Steamworks 官方导入格式；API 名称发布后不可修改；E2E 的 App ID `480` 仅作数值示例；
  - Android APK 仍为 1.0.1（399,481 字节、SHA-256 不变、未重建、未真机回归）；写作 PWA / APK 逻辑未改动；此前有关真实 Ren'Py SDK 与真机未验证的声明继续有效。

## 未发布（开发中） · Ren'Py SDK 开发对接

> 本次功能尚未发布新版本：`package.json` / APK 仍为 `1.0.1`；顶部导航仍为 7 个页面，自动生成文件仍为 7 个，工程数据 schema 不变；`samples/rain-letter-renpy.zip`（2,720,038 字节、50 个生成 SVG）与 Android APK 均未因本功能变化。以下为开发中记录。

- **新增「Ren'Py 开发对接」弹窗**（不新增标签页）：
  - 三个入口：顶部工具栏的链接图标按钮（`aria-label="Ren'Py 对接"`，title 说明配置 SDK 与目标工程、同步 / Lint / 启动）、工程菜单 **「Ren'Py 对接与调试…」**、导出弹窗页脚 **「Ren'Py 对接…」**；帮助弹窗新增 Ren'Py 对接说明框；
  - [src/components/RenpyLinkDialog.tsx](src/components/RenpyLinkDialog.tsx)：标题「Ren'Py 开发对接」（eyebrow `REN'PY SDK LINK · LOCAL DEV`），三节——**1 · 配置路径**（SDK / 工程并排输入与「浏览…」、保存并检测、重新检测、打开文件夹、状态卡、配置文件路径）、**2 · 同步与调试**（本次将发送计数与跳过警告、素材 / 备份 / 注释三个开关、同步并启动游戏 / 同步并 Lint / 仅同步 / 启动游戏 / 运行 Lint、上次同步）、**3 · 调试输出**（逐文件进度、Lint 报告、启动信息、复制 / 清空、自动滚动）；同步 / Lint / 启动进行中或路径未保存 / 检测未通过时相应按钮禁用；
  - 嵌套文件夹选择器（`RenpyFolderPicker`）：标题「选择 Ren'Py SDK 目录」/「选择 Ren'Py 工程根目录」，路径输入 + 转到、上一级、Windows 盘符 `C:`–`Z:` + 主目录 / POSIX `/` + 主目录快捷入口、文件夹列表与「Ren'Py SDK」「Ren'Py 工程」徽标、当前文件夹提示；「选择此文件夹」后自动保存并检测；`Esc` 与点击遮罩只关闭选择器；打开时若初始路径不可读 / 无权限则回退主目录并提示（手动转到失败只显示错误）；
  - [src/components/ModalShell.tsx](src/components/ModalShell.tsx)：把共享模态壳从 `ModalHost.tsx` 抽出的纯重构（Esc / 遮罩关闭、标题 / eyebrow / footer），供 `ModalHost` 与 `RenpyLinkDialog` 共用；`ModalType` 新增 `'renpy-link'`；
  - 打开弹窗时读取 `scriptAnnotations` 作为「脚本包含中文类型注释」开关初值；素材、备份默认开启。
- **本机配置与检测**（本机启动器 API，Node 内置模块）：
  - 配置保存在 `~/.stagelab/renpy-link.json`（`STAGELAB_CONFIG_DIR` 可覆盖；按 OS 用户全局，不是 StageLab 工程数据，不写入工程 JSON / IndexedDB）；含 `sdkPath`、`projectPath`、`lastSync`；Lint 报告写同目录 `last-lint.txt`；弹窗显示实际配置文件路径；
  - 路径规范化：去空白、去掉成对外层单 / 双引号、`~` 展开、`renpy.exe` / `renpy.sh` / `renpy.py` 归一化为 SDK 根目录、`<工程>/game` 归一化为工程根目录、完整 SDK 下的 `renpy` 子目录尝试归一化；无效 / 不存在的路径仍可保存并报告；
  - SDK 检测：Windows 需 `renpy.exe`、POSIX 需 `renpy.sh`，且需 `renpy/` 或 `renpy.py`；`renpy.sh` 缺执行权限给 warning；版本读 `renpy/vc_version.py`，否则 `<exe> --version`（8s 超时，缓存 10 分钟）；
  - 目标工程检测：必须含 `game/`；检查 `screens.rpy` / `options.rpy` / `gui.rpy` / `script.rpy`（缺失只是 warning）、统计 `.rpy`（跳过 `cache` / `saves` / `__pycache__`，最多 5000 项）、检查可写性；`game/` 缺失是错误；不可写禁止同步。
- **同步、备份与核心文件保护**（[src/lib/renpyLink.ts](src/lib/renpyLink.ts)）：
  - 同步计划由当前工程实时生成：`getEffectiveScriptFiles`（7 个生成文件 + 手写；覆盖内容优先）+ 生成 SVG（舞台按钮 + 菜单按钮）+ 可选素材；演示工程为 **8 脚本 + 50 生成 SVG + 20 素材 = 78 文件**（关闭素材为 58 个）；不发送 `RENPY_EXPORT_README.md`；
  - 开关：**同步素材（图片 / 音频）**（默认开）、**覆盖前备份到 `.stagelab-backup/`**（默认开）、**脚本包含中文类型注释**（默认取脚本页当前设置）；「本次将发送」实时显示 `N 脚本 .rpy / N 生成 SVG / N 素材` 以及「跳过受保护核心文件」「跳过不支持的路径」；
  - `game/screens.rpy`、`game/options.rpy`、`game/gui.rpy` **永不覆盖**：客户端计划列为 `skippedCore`，服务端再次拒绝（403）；`game/script.rpy` 会按设计被覆盖（默认备份）；目标工程中其它文件不删除、不清理；允许写入 `game/` 下的 `.rpy` / `.svg` / 图片 / 音频扩展名；
  - 备份：被覆盖的已存在文件先复制到 `<目标工程>/.stagelab-backup/<batchId>/game/...`（批次 `sl-<base36>-<随机>`；同批次重试不覆盖已有备份；新文件不产生备份）；`.stagelab-backup/` 在 `game/` 外、不会被 Ren'Py 加载、不自动清理，可手动删除或按批次恢复；
  - 单文件上限 32 MB，请求体上限 48 MB；客户端读取素材后先做大小检查；服务端临时文件 + rename 原子写入；
  - 客户端 `uploadRenpySyncPlan`：`sync/begin` → 逐文件 `sync/file` → 全部成功后 `sync/finish` 写 `lastSync`（`scripts` / `full` 模式）；中途失败不调用 finish、不回滚已写入文件 / 备份。
- **本地 API（`scripts/serve.mjs`，仅本机启动器、带 `X-StageLab-Token` + 同源校验）**：
  - 新增 `GET /api/renpy/status`、`POST /api/renpy/config`、`GET /api/renpy/browse`、`POST /api/renpy/sync/begin|file|finish`、`POST /api/renpy/lint`、`POST /api/renpy/launch`、`POST /api/renpy/open-folder`；
  - 功能开关：仅终端启用且非 LAN 时可用；`STAGELAB_DISABLE_RENPY=1` 单独禁用，`STAGELAB_DISABLE_TERMINAL=1` 同时禁用；LAN 模式所有 `/api/*` 为 403；静态托管 / `npm run dev` / `npm run preview:vite` 无 API，弹窗显示不可用提示；
  - Lint：`<SDK>/renpy.exe|renpy.sh "<目标工程>" lint "<配置目录>/last-lint.txt" --error-code`（cwd SDK 目录）；删除旧报告 → 运行 → 优先读取报告文件文本，回退 stdout / stderr；`passed = exitCode === 0 && 未超时`；非零退出码仍返回 200 + `passed:false`；并发请求 409；启动失败 500；超时默认 120s（`STAGELAB_RENPY_LINT_TIMEOUT_MS`，最小 5000），输出上限约 400KB；
  - 启动：`<SDK>/renpy.exe|renpy.sh "<目标工程>" run`，detached、stdio ignore，返回 pid；**服务端不跟踪 / 不终止**已启动的游戏，也没有自动关闭旧窗口；打开文件夹用系统文件管理器（`explorer.exe` / `open` / `xdg-open`）；
  - 服务日志记录配置保存、同步完成摘要、Lint 开始 / 结果、启动与错误（含本机路径）。
- **测试与自检**：
  - 新增 `tests/renpyLink.test.ts`（5 项）：演示同步计划（8 / 50 / 20、78 文件、不含 README）、核心文件保护、不安全路径与仅脚本模式、注释开关影响生成脚本、`blobToBase64` / `formatBytes` / 批次号；单元测试共 **12 个文件 / 80 项** 通过；
  - 新增自包含脚本 `scripts/check-renpy-link.mjs` 与 `npm run check:renpy`（需先 `npm run build` + Chrome）：随机端口隔离启动器 + 临时 `STAGELAB_CONFIG_DIR` + fake SDK（Windows 改名复制的 Node + `fake.js` 代理；POSIX fake `renpy.sh`）+ fake 工程（sentinel 核心文件），不触碰 `~/.stagelab` 或真实 Ren'Py；
  - 该自检覆盖：无令牌 401、配置规范化 / 带引号路径 / `game`→根目录、browse 候选、sync begin/file/备份/核心 403/路径穿越与扩展名 400/base64、finish lastSync、Lint 通过 + 失败（fake `lint-fail.txt`）、launch marker；浏览器弹窗检测 fake 版本、选择器徽标与 Esc 行为、选择文件夹自动保存、**同步并启动游戏**、目标文件写入与核心文件保持、**运行 Lint**、日志自动滚动、无 pageerror / console error；本环境「API」「UI」两段通过，写出截图 `29-renpy-link-dialog.png`、`30-renpy-link-picker.png`、`31-renpy-link-sync-log.png`（fake SDK / fake 工程，**不是真实 Ren'Py 界面**）；
  - E2E 仍为 **24 步**，本次没有为对接弹窗新增步骤（避免依赖使用者真实 SDK 配置）；当前截图系列为 **01–31**。
- **文档**：新增 [docs/renpy-sdk-integration-guide.md](docs/renpy-sdk-integration-guide.md)；同步更新 README、docs/README、user-guide（新增对接工作流）、export-and-renpy-guide（ZIP 导出 vs 直接同步）、launcher-and-terminal（接口 / 环境变量 / 安全模型）、api-reference（`renpyLink.ts` / 组件 / 接口 / 脚本）、architecture（§20）、testing-and-acceptance（12/80、4.4、6.1、8.4）、faq-troubleshooting（对接 FAQ）、renpy-doc-notes（§12 CLI 笔记）、ui-editor-guide 与 data-and-script-reference（交叉链接 / schema 说明）、writer-app-guide 与 android-apk-guide（仅测试计数）；应用内帮助同步（Ren'Py 对接说明）。`npm run docs:check` 覆盖 17 个 Markdown 文件。
- **验证与未验证**：
  - 已确认：`npm run typecheck`、`npm run build`、Vitest **12 个文件 / 80 项**、`npm run check:renpy`（fake SDK，API + UI 两段，自动校验文件夹选择器、Esc 行为、备份、核心文件保护、Lint 通过与失败、启动与日志自动滚动，截图 29–31）、`npm run check:server`、E2E **24 步**（本次未为对接弹窗新增 E2E 步骤，避免依赖用户真实配置）与 `npm run docs:check`（17 个文件 0 问题）均通过；截图 29–31 由 `check:renpy` 在最终构建后重新生成；
  - **真实 Ren'Py SDK 未安装、未验证**：真实 `renpy.exe` / `renpy.sh` 的 `--version`、`lint <报告文件> --error-code` 的参数顺序 / 退出码 / 报告文件内容、Windows `renpy.exe` 的 stdout / stderr 捕获（服务端已设计报告文件优先回退）、`run` 启动真实游戏窗口与 `renpy.sh` 可执行权限均需按指南第 6.2 节实机验收；fake SDK 只验证协议 / 流程 / UI，且 fake lint 只输出 stdout、不写报告文件，所以报告文件优先 / 回退逻辑未在自检中触发；
  - APK 1.0.1 未重建、未重新真机验证；sample / 写作 PWA / APK 逻辑未改动（编译器未变，样本无需重新生成，仍为 2,720,038 字节 / 50 个生成 SVG）；`dist/` 中已恢复同一份 APK 拷贝。提示：若系统还原 / 关闭了本地启动器，请重新双击 `StageLab.bat` 或运行 `npm run preview` 后再打开对接弹窗。

## 未发布（开发中） · 开场 Logo、四类菜单与多套 UI 套件

> 本次功能尚未发布新版本：`package.json` 仍为 `1.0.1`，Android APK 未重新构建（仍为 `release/stagelab-writer-1.0.1.apk`，399,481 字节，SHA-256 不变）。以下条目为开发中记录。

- **新增「开场菜单」页**（顶部导航第 4 个标签，`frontend` tab）：
  - [src/components/FrontendEditorView.tsx](src/components/FrontendEditorView.tsx)：三栏布局——左栏页面导航（开场工作室 Logo + 开始 / 设置 / 游戏进行中 / 暂停菜单）、开场序列 / UI 套件列表；中栏 1920×1080 静态预览与 UI 套件下拉框；右栏 Logo / 菜单画面 / 菜单按钮检查器；
  - [src/lib/frontend.ts](src/lib/frontend.ts)：菜单 / 开场 / 多套 UI 的共享常量与命名（`MENU_KIND_ORDER`、`MENU_ACTIONS_BY_KIND`、`menuSetScreenName`、`menuDispatcherName`、`stageUiSetScreenName`、`orderedConditionalUiSets`、`logoDuration` / `logoFade`、`menuTitleSize` / `menuSubtitleSize` 等）。
- **开场工作室 Logo**：
  - `Project.opening.logos` 有序序列，每个 Logo 可设图片素材（可空）、标题 / 副标题、背景色 / 文字色、展示时长（0.4–30 秒）、淡入淡出（0–5 秒）、是否允许点击跳过、提示文字与备注；支持添加 / 删除 / 上移 / 下移；
  - 生成 `screen stagelab_splash_logo_1`、`_2`…… 与 `label splashscreen:`：每个 Logo 依次 `show screen ... [with Dissolve(fade)]`、`$ renpy.pause(duration)`（关闭跳过时为 `hard=True`）、`hide screen ...`，结束后 `return`；没有 Logo 时不生成 `label splashscreen`，目标工程原有开场保持不变；若目标工程已定义 `label splashscreen`，文档提示删除 / 改名旧 label；
  - 演示工程带 1 个演示开场 Logo（`StageLab` / `PRESENTS`，2.4s、淡入 0.5s、允许跳过）；空白工程为空开场。
- **四类菜单编辑器**：开始菜单 / 设置菜单 / 游戏进行中菜单 / 暂停菜单（`MenuKind`），四类菜单按 UI 套件分别保存：
  - 每类菜单可设置标题 / 副标题、背景素材（可选）/ 背景色、遮罩颜色与不透明度、标题 / 副标题的位置（归一化中心）/ 字号 / 颜色，以及自由摆放的按钮（添加 / 复制 / 删除、拖拽移动、右下角把手缩放、尺寸预设、数值字段、颜色 / 描边 / 圆角 / 字号、可见条件）；
  - 菜单按钮动作支持开始、读取存档、保存进度、Ren'Py 原生设置、打开自定义设置、关闭 / 继续、返回开始菜单、退出、6 个偏好切换（`Preference("display" / "skip" / "transitions", ...)`）、绑定已有功能、自定义 `Show(screen)` / `ShowMenu(menu)` / `Jump(label)`；编辑器按菜单类型过滤动作列表；
  - 开始菜单覆盖 Ren'Py 的 `screen main_menu()`（`tag menu`）；设置 / 游戏进行中 / 暂停菜单为 `modal True` 浮层，入口 `stagelab_menu_settings` 为 `zorder 230`、`stagelab_menu_ingame` / `stagelab_menu_pause` 为 `zorder 220`；三个浮层入口 screen 还生成 `key "game_menu" action Hide("入口 screen")`（浮层显示时 Esc / 右键关闭当前浮层，不打开 Ren'Py 原生游戏菜单；开始菜单不绑定该键）。`close_menu` 生成 `Hide(入口)`；`pref_*` 保持设置浮层打开，其余离开浮层的动作（包括从游戏进行中 / 暂停菜单打开设置的 `open_settings`）生成 `[Hide(入口), 动作]`；从开始菜单打开设置直接生成 `Show("stagelab_menu_settings")`（叠在主菜单上，关闭后回到开始菜单），从游戏进行中 / 暂停菜单打开设置则先隐藏当前菜单、关闭设置后直接回到游戏；开始菜单 `close_menu` 与设置菜单 `open_settings` 在编译时跳过；
  - 「界面」页功能库新增 **设置菜单入口 / 游戏内菜单入口 / 暂停菜单入口**（`FeatureKind` `settings_menu` / `ingame_menu` / `pause_menu`），动作分别为 `Show("stagelab_menu_settings" / "stagelab_menu_ingame" / "stagelab_menu_pause")`，可导入为任意舞台按钮；游戏进行中 / 暂停菜单没有用来打开的自动按键（仍需舞台按钮触发），浮层显示时 Esc / 右键通过 `key "game_menu"` 关闭；设置菜单可通过菜单内「打开自定义设置菜单」或「设置菜单入口」打开；
  - 默认按钮数：开始 4、设置 8、游戏进行中 6、暂停 6（演示工程与空白工程的默认 UI 套件均带默认按钮）；默认 UI 的开始菜单标题取工程名，背景取工程首个背景。
- **多套 UI 套件**：
  - `Project.uiSets[0]` 为默认 / 兜底套件（slug 固定 `default`，不能删除 / 移动，条件被忽略）；其余套件有稳定 ASCII slug（`set_2`……）、显示名、描述与 `condition`（工程变量表达式子集）；按列表顺序第一个为真者生效，默认套件兜底；非默认套件条件为空时不启用（体检 warning），语法错误时导出跳过该分支；
  - 每套 UI 拥有自己的四类菜单与菜单按钮；新建套件克隆默认套件的菜单（新 id、不复制舞台按钮），复制当前套件重置条件并重新分配 slug；删除非默认套件会一并删除其菜单 / 菜单按钮与舞台按钮；支持上移 / 下移调整优先级；
  - 「界面」页新增 **UI 套件选择器**，与「开场菜单」页共享当前套件；按钮列表 / 预览按当前舞台 + 当前套件过滤，新按钮归入当前套件；`UiButtonDef.uiSetId` 记录归属，旧工程缺失时归入默认套件；
  - 舞台按钮生成：只有默认套件有按钮时保持 `stagelab_ui_<舞台 label>` 旧命名；存在带有效条件的非默认套件按钮时，每个有按钮的套件生成 `stagelab_ui_<setSlug>_<舞台 label>`，舞台级 `stagelab_ui_<舞台 label>` 变为 `zorder 150` 分发 screen（`if / elif / else` + `use`）；`script.rpy` 仍只 `hide` / `show` 舞台级 screen；非默认套件没有有效条件时其舞台按钮不导出；
  - 旧工程 JSON / IndexedDB 升级：`sanitizeUiSets` / `sanitizeOpening` 补齐默认 UI 套件 / 空开场并清洗重复 slug / id、未知菜单动作，旧舞台按钮按默认套件归属。
- **生成与导出**：
  - 新增第 7 个自动生成文件 [stage_frontend.rpy](src/lib/compiler.ts)：开场 Logo + 四类菜单内容 screen + 入口 screen；`stage_ui.rpy` 仍为第 6 个；「脚本」页文件树、文件角色说明、帮助面板（7 个生成文件）同步；
  - 菜单按钮与舞台按钮一样导出 `ui/generated/stagelab_button_<id>_{idle,hover}.svg` 9-slice SVG（新增 `getGeneratedFrontendAssets`）；ZIP 内 `RENPY_EXPORT_README.md` 增加开场、菜单、多套 UI 的对照行与注意事项（`label splashscreen` 冲突、`main_menu` 覆盖、`Preference(...)`、UI 套件条件、舞台按钮分发）；
  - 演示样本 `samples/rain-letter-renpy.zip` 与解压目录已按演示工程重新生成（约 2.59 MB），包含 `stage_frontend.rpy`、开场 `label splashscreen`、四类默认菜单与 50 个生成的按钮 SVG（舞台按钮 + 菜单按钮）。
- **体检**：新增 UI 套件（缺失 / id / slug / 重复 slug / 名称 / 条件 / 条件语法）、菜单（缺失、背景、按钮 id / 文案 / 动作 / 动作与菜单匹配 / 功能绑定 / 目标 / 颜色 / 尺寸 / 位置 / 越界 / 描边 / 圆角 / 字号 / 可见条件 / 标题为空）、开场 Logo（id / 图片 / 图片类型 / 内容为空 / 时长 / 淡入淡出 / 颜色）与 `ui-button-ui-set` 检查；演示工程 0 错误 / 0 警告，空白工程除既有缺舞台背景外无新增问题。
- **测试**：
  - 新增 `tests/frontend.test.ts`（7 项）：默认套件与开场、`stage_frontend.rpy` 生成与 `key "game_menu"` 关闭键、hard pause / 无淡入淡出 / 空开场、多套 UI 分发与舞台按钮命名、菜单动作组合（含从暂停菜单打开设置的 `[Hide("stagelab_menu_pause"), Show("stagelab_menu_settings")]`）、三种菜单入口功能、条件与菜单按钮校验；
  - `tests/exporter.test.ts` 增至 7 项（新增 `stage_frontend.rpy`、菜单按钮 SVG 与说明导出）；单元测试共 **11 个文件 / 75 项** 通过；
  - E2E 新增第 23 步「开场与菜单：工作室 Logo、四类菜单与多套 UI 套件」（添加第 2 个 Logo、关闭跳过并检查 `hard=True`、修改开始菜单标题并新增 `custom_screen` 按钮、检查暂停 / 设置菜单、新建「夜篇 DLC」套件与 `route_akari` 条件、检查 `stage_frontend.rpy`），E2E 共 **24 步**通过；新增截图 `25-frontend-logo.png`、`26-frontend-main-menu.png`、`27-frontend-ui-sets.png`、`28-frontend-generated-script.png`（现有截图 01–24 保留；截图系列 01–28）；墨稿写作 App 步骤顺延为第 24 步。
- **文档**：新增 [docs/menus-and-splash-guide.md](docs/menus-and-splash-guide.md)；同步更新 README、docs/README、user-guide、ui-editor-guide、data-and-script-reference、architecture、api-reference、export-and-renpy-guide、testing-and-acceptance、faq-troubleshooting、renpy-doc-notes、writer-app-guide、android-apk-guide（仅测试计数；APK 事实不变）；应用内帮助同步（APK 1.0.1、7 个生成文件、开场 / 菜单说明）。`npm run docs:check` 覆盖 16 个 Markdown 文件。
- **验证与未验证**：
  - 通过：`npm run typecheck`、`npm run build`、Vitest 11 个文件 / 75 项、E2E 24 步（1600×1000 Chrome headless，第 23 步覆盖开场 / 菜单 / 多套 UI）、`npm run docs:check`（16 个文件 0 问题）、`npm run check:server`、`npm run sample`（最终样本 2,720,038 字节，含 3 处 `key "game_menu"` 与从暂停菜单打开设置的 `[Hide, Show]` 组合）；E2E 截图与样本均在最终构建后重新生成；
  - **未执行**：本环境没有 Ren'Py SDK，`stage_frontend.rpy` 的 `label splashscreen` / `renpy.pause(..., hard=True)` / `Preference(...)` / `screen main_menu()` 覆盖 / modal 叠层、zorder 与 `key "game_menu"` 键位 / 浮层切换顺序 / 多套 UI 条件 / 菜单按钮 9-slice SVG 均未运行 Ren'Py Lint 或实机验收；APK 仍为 1.0.1（未重建、未重新真机验证），写作 PWA/APK 逻辑未改动。请按 [docs/menus-and-splash-guide.md](docs/menus-and-splash-guide.md) 的 Ren'Py 验收清单确认。

## 2026-12-17 · APK 1.0.1：修复打开只显示「Not found」

- **问题**：用户安装 1.0.0 APK 后打开只显示 `Not found`，无法进入写作界面。该文案来自 APK 内置的 404 响应 / 未加载到页面；当前环境没有该手机的 logcat，无法百分百区分是 WebView 未拦截虚拟 HTTPS 域名（`appassets.androidplatform.net`）还是 `getAssets()` 打开失败。
- **修复**：
  - `MainActivity` 改为直接从 APK 内加载 `file:///android_asset/writer/index.html`，不再使用 `shouldInterceptRequest` 映射虚拟域名；`shouldOverrideUrlLoading` 只允许 `/android_asset/writer/` 下的 file 导航；主框架加载错误写 `StageWriter` logcat 并 Toast。
  - APK 数据不再依赖 WebView `localStorage`：`WriterBridge` 新增 `loadData() / saveData(json)`，读写 App 私有 `SharedPreferences`（文件 `stagelab_writer`，键 `state_v1`，`saveFile` / `shareFile` 保留）；`app.js` 原生模式优先使用该桥，并在首次加载时尝试把旧版 WebView localStorage 数据迁移过来。浏览器 PWA 的 localStorage 行为不变。
  - 移除 `INTERNET` 权限（现在 APK 不申请任何权限）；页面、脚本、图标全部来自 APK 内部；`allowFileAccess=true`、`allowFileAccessFromFileURLs=false`、`allowUniversalAccessFromFileURLs=false`。
  - 版本升至 **1.0.1（versionCode 10001）**；输出 `release/stagelab-writer-1.0.1.apk`（399,481 字节），SHA-256 `d6d457997359235ae0ecb28aa1219d13acbf454a60ee9f9941a9880e6f82e478`；同一签名密钥、高于旧版的 versionCode，可直接覆盖安装 1.0.0。旧 1.0.0 APK 已从 `release/` / `dist/` 移除。
  - 构建脚本、`dist/` 复制与局域网下载逻辑保持不变；`android/README.md`、`docs/android-apk-guide.md` 及相关文档同步更新 1.0.1 路径、哈希、启动方式、存储方式与权限说明。
- **验证**：Web 类型检查 / 构建通过；APK 1.0.1 构建成功；`apksigner verify`（v2/v3）、`aapt2 dump badging`（versionCode 10001 / versionName 1.0.1）、`zipalign -c -v 4` 通过；Manifest 无任何权限、非 debuggable；ZIP 中 9 个 `assets/writer/*` 与 `dist/writer/` 逐字节一致；DEX 常量包含 `file:///android_asset/writer/index.html`、`loadData`、`saveData`；桌面 Chrome mock `window.StageWriter`（含 `loadData/saveData`）验证保存后刷新仍能读回同一手稿、导出 / 分享 / 备份 / 恢复通过；`npm test` 67 项与 23 步 E2E 通过；`docs:check` 15 个文件 0 问题。
- **未验证**：1.0.1 尚未在 Android 真机上回归（当前 `adb devices` 为空；WHPX / 模拟器加速不可用）。原计划请安装 1.0.1 后按 `docs/android-apk-guide.md` 的清单确认；若仍显示 `Not found`，请提供手机型号、Android / Android System WebView 版本、截图与 `adb logcat -s StageWriter`。（历史记录；该指南与 APK 已移除，见顶部记录。）

## 2026-12-17 · 「墨稿」独立 Android APK

> **已被 1.0.1 取代**：1.0.0 在真机打开只显示 `Not found`；请使用上方 1.0.1。以下为 1.0.0 的原始记录。

- **交付 APK**：新增 `release/stagelab-writer-1.0.0.apk`（399,481 字节，约 0.38 MB）与 `.sha256`（已被 1.0.1 替换，文件已移除）。包名 `com.stagelab.writer`，应用名「墨稿」，versionCode 10000 / versionName 1.0.0，minSdk 24（Android 7.0+），targetSdk 34；SHA-256 `2306274151ad6312373c82b3287aa9b54515a338db8bd3d090691795ef4bff03`；个人侧载密钥签名（v2 + v3，证书 SHA-256 `902416338142fc856622580c2cbf6608722eea7cacd595cd64b53d693b5b7f10`）。
- **APK 内容**：把整个「墨稿」写作 App（`dist/writer/` 的 9 个页面资源）打入 `assets/writer/`，安装后完全离线运行，无需电脑、局域网或网络。APK 仅包含写作 App，不包含 StageLab 编辑器；导出 `.stagewriter.json` → 传到电脑 StageLab 工程菜单导入（新建 / 追加、角色 / 选项 / 占位背景 / `writer_notes.rpy` 映射不变）。
- **原生 Android 壳（`android/`，3 个 Java 类，无 Gradle / AndroidX / 第三方依赖）**：
  - `MainActivity`：WebView + `WebViewClient.shouldInterceptRequest` 将 `https://appassets.androidplatform.net/assets/writer/...` 映射到 APK 内资源（安全 HTTPS 源，localStorage 可持久化，无真实网络请求）；外链交系统浏览器；竖屏、`adjustResize`、返回键先回退页面；开启 WebView remote debugging 仅限 debuggable；
  - `WriterBridge`（`window.StageWriter`）：`saveFile` 在 Android 10+ 用 `MediaStore.Downloads` 保存到系统「下载」，Android 7–9 写 App 专属 Documents 目录；`shareFile` 写缓存后通过只读 `ExportProvider` 打开系统分享面板；
  - `ExportProvider`：只暴露 `cache/exports/` 的只读 `content://` 分享 URI（`exported=false` + `grantUriPermissions=true`）；
  - 原生 `alert / confirm / prompt` 对话框；`onShowFileChooser` + `onActivityResult` 支持「导入备份 / 草稿」；图标由 `scripts/gen_android_icons.py` 生成（mipmap + adaptive icon）。
- **写作前端适配 APK**：`public/writer/app.js` 检测 `window.StageWriter`；APK 中隐藏 PWA 安装 / StageLab 外链、跳过 service worker，导出 / 备份 / 分享走原生桥，仍用同一套简写剧本格式与 localStorage 数据模型（与浏览器 PWA 数据互相独立）。同时将 `app.js` 改为 `defer` 经典脚本、移除 optional chaining / nullish 并为 `dvh` 加 `vh` 回退，扩大旧 WebView 兼容性。
- **构建链**：`npm run apk`（= `npm run build` + `node android/build-apk.mjs`）；无 Gradle 流水线 `aapt2 compile/link → javac → d8 → jar → zipalign → apksigner`；`-parameters` 规避 JDK 25 编译的匿名类在 D8 8.2.2 中的 NPE；`javac` 使用 `android.jar` 作为 bootclasspath；版本来自 `package.json` 并写入清单（不再依赖 aapt2 的版本覆盖参数）。SDK 自动搜索 `--sdk` / `ANDROID_SDK_ROOT` / `ANDROID_HOME` / `../.android-tools/sdk` 等；需要 Android SDK Platform 34 + Build-Tools 34.0.0；`--debug` 生成 debuggable 变体；签名可通过 `WRITER_KEYSTORE*` 环境变量替换。
- **局域网直接下载 APK**：`npm run apk` 会把 APK 与 `.sha256` 复制到 `dist/`；`serve.mjs` 以 `application/vnd.android.package-archive` 提供 `.apk`，LAN 模式与本地启动输出会打印 `http://<IP>:4173/stagelab-writer-1.0.0.apk`（手机同 Wi-Fi 时可直接在 Chrome 下载安装，无需数据线）。`npm run build` 会清空 `dist/`，之后请用 `npm run apk` 重新生成并复制。
- **文档**：新增 `docs/android-apk-guide.md`（安装 / SHA-256 / 签名 / APK 内行为 / 构建 / 真机验收清单）与 `android/README.md`；更新 README、文档中心、writer-app-guide、user-guide、architecture（§18）、API 参考（3.16）、数据参考、导出指南、测试与验收、FAQ。`npm run docs:check` 覆盖 15 个 Markdown 文件。（历史记录；该指南与 `android/` 已移除，见顶部记录。）
- **验证**：
  - Web：`tsc -b`、`vite build` 通过；Vitest **10 个文件 / 67 项通过**；E2E **23 步通过**（E2E 不安装 APK）；
  - APK：构建成功；`apksigner verify` 通过（v2/v3；v1 未启用，minSdk 24 支持 v2）；`aapt2 dump badging`（包名 / 版本 / minSdk / targetSdk / label / launchable activity）通过；Manifest 非 debuggable、仅 INTERNET 权限、`usesCleartextTraffic=false`、Provider 仅授权分享；`zipalign -c -v 4` 通过；9 个 `assets/writer/*` 与 `dist/writer/` 逐字节一致；DEX 含 15 个类；`.sha256` 与实测一致；
  - 浏览器模拟 `window.StageWriter` 验证 APK 原生模式 UI：隐藏安装按钮 / StageLab 链接、跳过 SW、导出 / 备份 `saveFile`、分享 `shareFile`、BASE64 内容可还原、`#restore-file` 恢复可用、无 console 错误；截图 `23-apk-embedded-home.png`、`24-apk-embedded-export.png`（明确为 Chrome mock，不是真机截图）；
  - **未在 Android 真机 / 模拟器安装**：`adb devices` 为空；Windows WHPX / Hypervisor Platform 未启用且无 AEHD 驱动（无管理员权限启用 / 重启），无法运行模拟器。APK 首次启动、WebView 本地资源拦截、MediaStore 保存、系统分享、文件选择器、返回键 / 软键盘原计划按 `docs/android-apk-guide.md` 的真机清单验收；Ren'Py Lint / 实机仍未执行。（历史记录；APK 已移除，见顶部记录。）

## 2026-12-17 · 墨稿手机写作 App 与 StageLab 导入

- **新增「墨稿」写作 PWA（`/writer/`）**：
  - [public/writer/](public/writer/)：原生 HTML / CSS / JS，无第三方依赖、随 `vite build` 复制到 `dist/writer/`；
  - 手机优先界面（430×900 视口验证）：首页项目列表、手稿编辑器（衬线正文、格式工具条、格式说明底部抽屉、自动保存）、灵感箱（快速收集 / 直接编辑 / 一键写成手稿）、导出页；
  - 简写剧本格式：`【场景】标题`、`旁白：` / 无冒号行、`角色名：台词`、`【选项】` + `- 选项`（可用 `-> 场景标题` 指定目标）、`//` 注释、`注/说明/提示/备注` 说明行忽略；编辑器右上角「?」内置规则与示例；
  - 导出 `.stagewriter.json`（`format: 'stagelab-writer'`，version 1）与全量备份（`stagelab-writer-backup`）；支持 Web Share 文件分享、把备份 / 草稿导回写作 App；
  - 数据仅保存在浏览器 `localStorage`（键 `stagelab-writer.v1`），按 origin 隔离；首页 / 导出页说明备份与迁移；
  - PWA：`manifest.webmanifest`、`sw.js`（app shell 离线缓存）、192 / 512 / maskable 512 图标与 Apple touch icon（[scripts/gen_writer_icons.py](scripts/gen_writer_icons.py) 生成）；支持安装到主屏幕（HTTPS / localhost）。
- **Android 使用与局域网启动**：
  - 新增 [Writer.bat](Writer.bat)：调用 `StageLab.bat --lan --open-writer`，以局域网模式启动并打开 `/writer/`；`npm run writer` 等价；`StageLab.bat` 的构建检查新增 `dist/writer/index.html`；
  - [scripts/serve.mjs](scripts/serve.mjs)：新增 `--lan`（绑定 `0.0.0.0`、跳过回环实例复用、打印所有局域网 IPv4 的 `/writer/` 与根地址；**强制禁用 `/api/*` 与系统终端**）、`--open-writer`；静态服务支持目录 index（`/writer/`）与目录 302（`/writer`），新增 `.webmanifest` MIME；
  - 真实 Android 端以 PWA 形式使用（同一 Wi-Fi 用 Writer.bat 即开即用；HTTPS 可安装为离线 App）；本环境无 Android SDK，未打包 APK，文档明确说明。
- **StageLab 导入写作 App 剧稿**：
  - 新增 [src/lib/writerImport.ts](src/lib/writerImport.ts)：`parseWriterScriptText`（简写剧本解析）、`parseWriterDraft`（格式校验）、`planWriterImport`（新建 / 追加工程计划）、`writerPlaceholderSvg`；
  - 映射：场景 → 舞台（`stage_<ascii slug>` 或 `stage_writer*`，默认后继成链）；旁白 / 无冒号行 → 旁白事件；`角色名：台词` → 对白事件；`【选项】` → 选择事件；角色按显示名复用或自动创建 ADV 角色；每次导入生成 1 张 1920×1080 SVG 占位背景；灵感便签可保存为全注释手写文件 `writer_notes.rpy`；选项目标按同手稿 → 导入场景 → 现有舞台名称/label 解析；结尾选择未指定目标的选项自动指向下一场；
  - 新增 [src/components/WriterImportDialog.tsx](src/components/WriterImportDialog.tsx)：预览文件名 / 项目 / 手稿 / 灵感数、新建 vs 追加模式、灵感注释开关、摘要、将生成舞台列表、解析提示与映射说明；Esc / 遮罩关闭；
  - [src/components/TopBar.tsx](src/components/TopBar.tsx)：工程菜单新增 **导入写作 App 剧稿…** 与 **打开写作 App（新标签）**；隐藏文件输入 `writer-file-input`、失败 Toast、4MB 限制；`src/store.ts` 新增 `applyWriterImport(plan)`（替换工程、重置历史、选中首个导入舞台、保存、写 `source: 'writer'` 日志）；
  - 导入不会改动写作 App 原稿；新建 / 追加都会重置撤销历史（文档提示先备份）；`samples/writer-demo.stagewriter.json` 提供示例剧稿。
- **帮助 / 文档**：
  - 帮助面板快速上手新增「用墨稿在手机上积累灵感」（共 10 步）与写作 App 说明卡片；工程菜单 / 脚本页等说明同步；
  - 新增 [docs/writer-app-guide.md](docs/writer-app-guide.md)；更新 README、文档中心、使用说明、架构（§17）、API 参考（3.15）、数据参考、导出指南、启动器文档、测试与验收、FAQ、Ren'Py 文档笔记。`npm run docs:check` 覆盖 14 个 Markdown 文件。
- **测试与验证**：
  - 新增 `tests/writerImport.test.ts`（6 项）：格式校验、简写解析、新建 / 追加转换、角色与目标、灵感注释文件、错误与占位 SVG；单元测试变为 **10 个文件 / 67 项**；
  - E2E 新增第 23 步「墨稿写作 App → 导出 → 导入 StageLab」：430×900 手机视口新建项目 → 写 2 场手稿（4 个事件）→ 格式帮助 → 灵感 1 条 → 下载 `.stagewriter.json` 并校验 → StageLab 工程菜单导入 → 切换追加 / 新建模式 → 新建工程（2 个舞台、首舞台 4 事件）→ 检查 `writer_notes.rpy`；新增截图 `19-writer-editor.png`、`20-writer-import-modal.png`、`21-writer-imported-stage.png`、`22-writer-notes-script.png`；E2E 变为 **23 步**；
  - 验证：`--lan --port 4190` / `Writer.bat --no-open --port 4191` 启动成功，`/writer/` 200、manifest 为 `application/manifest+json`、`/api/session` 与 `/api/terminal/exec` 返回 403；service worker 安装后 `context.setOffline(true)` 刷新仍能打开首页；生成 `samples/writer-demo.stagewriter.json`；
  - 仍未做：Android 真机安装 / 离线启动、APK 打包、Ren'Py SDK Lint / 实机验收、Firefox / Safari 兼容性。

## 2026-12-17 · UI 自定义编辑器与功能按钮

- **新增「界面」页（UI 自定义编辑器）**：
  - [src/components/UiEditorView.tsx](src/components/UiEditorView.tsx)：三栏布局——功能库 / 本舞台按钮列表、1920×1080 预览、属性检查器 + 固定参考标准面板；顶部导航新增「界面」（带按钮数角标）；
  - 参考标准（[src/lib/ui.ts](src/lib/ui.ts)）：画面分辨率与比例（1920×1080 基准、1280×720、1600×900、2K、4K、16:10 / 4:3 / 21:9）、UI 元素比例（16:9 / 4:1 / 3:1 / 2:1 / 1:1 等）、按钮尺寸预设（420×96 / 320×80 / 240×64 / 88×88 / 560×88 / 560×120）、8px 网格、5% 安全区与字号建议；
  - 预览窗口：当前舞台背景 + 可选模拟对话框 / 安全框 / 网格；**拖动按钮移动、拖右下角手柄缩放**（`Shift` 吸附 8px、可锁定宽高比）；数值输入中心坐标与尺寸；安全边对齐与尺寸预设；背景 / 悬停 / 文字 / 描边颜色、字号、圆角、描边；不可见条件与绑定功能；
  - 预览按钮与舞台预览按钮共用 `buttonCssStyle`；舞台页新增 `.stage-buttons-layer` 与内嵌功能预览（成就按当前预览变量计算解锁状态；存档 / 读档 / 设置 / 自定义功能显示动作说明）；预览中点击按钮会触发 StageLab 功能预览，不执行真实 Ren'Py 动作。
- **功能库（可复用游戏功能）**：
  - 新增 `FeatureDef` / `AchievementDef` 与 `Project.features`：成就浏览库（可配置多条成就、标题 / 描述 / 未解锁提示 / 基于工程变量的解锁条件）、存档、读档、设置（`ShowMenu("save" / "load" / "preferences")`）与自定义功能（`Show(screen)` / `ShowMenu(menu)` / `Jump(label)`）；
  - 「新建功能」菜单 / 功能设置面板 / 成就增删改与排序 / 删除确认；在功能行点击「＋ 按钮」即可导入当前舞台，也可用「当前舞台」选择器切到任意舞台后导入；
  - 示例工程新增「成就浏览库」（5 个示例成就：初次见面、雨停之后、天台的风、旧校舍的等待、没有忘记的雨）与序章右上角的「成就浏览」按钮（320×80，zorder 150）。
- **生成与导出**：
  - 新增第 6 个自动生成文件 `stage_ui.rpy`：成就数据 / `*_rows()` / `*_progress()` / `stagelab_feature_*()` modal screen；每个有有效按钮的舞台生成 `stagelab_ui_<舞台 label>()` screen（`zorder 150`）；
  - `script.rpy` 在每个舞台开头（转场后）先 `hide screen` 全部 StageLab 按钮 screen 再 `show screen` 当前舞台的；最后一个无后继的舞台在 `return` 前隐藏当前按钮；按钮不会跨舞台残留；
  - 每个有效按钮导出两张 96×96 的 9-slice SVG：`game/ui/generated/stagelab_button_<id>_{idle,hover}.svg`（圆角 / 描边 / 悬停色），screen 用 `Frame("...svg", n, n)` 引用；`getGeneratedUiAssets(project)` 与 `buildRenpyZip` / `buildExportReadme` / 导出弹窗 ZIP 树同步更新；
  - `validator.ts` 新增功能与 UI 按钮检查（成就条件、自定义目标、按钮舞台 / 绑定功能 / 尺寸 / 颜色 / 位置 / 可见条件、圆角 / 描边 / 字号范围等）；
  - `store.ts` 新增 `selectedFeatureId` / `selectedUiButtonId` 与 `addFeature` / `updateFeature` / `deleteFeature` / `addUiButton` / `updateUiButton` / `deleteUiButton` / `selectFeature` / `selectUiButton`；删除舞台 / 功能清理按钮、复制舞台复制按钮；旧 IndexedDB / JSON 自动补 `features` / `uiButtons`；
  - 工具栏与帮助：顶栏新增「界面」；帮助面板新增 UI 编辑器步骤（快速上手 9 步）与说明卡片；脚本页 FILE_ROLE / 信息栏、导出弹窗、`RENPY_EXPORT_README.md` 均包含 `stage_ui.rpy` 与 `ui/generated/`。
- **样式与适配**：
  - 新增 UI 编辑器、按钮预览、功能菜单、检查器、参考面板、舞台按钮层与功能预览样式；白天模式沿用 var 主题变量；顶部栏在 ≤1440px 隐藏自动保存文字，修复加入「界面」后 1366px 溢出；功能菜单支持 Esc 关闭。
- **测试**：
  - 新增 `tests/ui.test.ts`（4 项）；`compiler.test.ts` 新增 2 项（stage_ui 生成 / hide-show / 自定义动作 / SVG 资源）、`validator.test.ts` 新增 1 项、`exporter.test.ts` 新增 1 项；单元测试变为 **9 个文件 / 61 项**；
  - E2E 新增第 22 步「UI 编辑器：参考标准、拖动缩放、功能库与任意舞台按钮」：选中示例按钮 → 拖动 / 手柄缩放 / 数值输入 / 预设 / 对齐 → 新建「设置」功能并改名 → 切到天台舞台导入按钮 → 调文案 / 预设 / 位置 → 成就增删 → 回序章在舞台预览点击成就按钮（1/5 解锁）→ 检查 `stage_ui.rpy`；新增截图 `16-ui-editor.png`、`17-stage-achievements.png`、`18-ui-generated-script.png`；E2E 变为 **22 步**。
- **文档**：
  - 新增 [docs/ui-editor-guide.md](docs/ui-editor-guide.md)（参考标准、功能库、按钮导入、生成代码与边界）；
  - 更新 README、文档中心、使用说明、导出指南、数据参考、架构、API 参考、测试与验收、FAQ、Ren'Py 文档笔记；帮助面板与导出弹窗同步。
- **验证**：
  - 类型检查 / 生产构建通过；**61 项单测**、**22 步 E2E** 通过；`npm run docs:check` 通过；1366×768 下顶部导航无溢出、UI 编辑器三栏布局正常；白天模式检查通过；示例 ZIP 重新生成（含 `stage_ui.rpy` 与按钮 SVG）；
  - **仍未执行**：Ren'Py 官方 Lint 与实机运行（本环境没有 Ren'Py SDK）。`stage_ui.rpy` 的 `Frame("*.svg")` 9-slice、成就 `eval` 条件、按钮动作与字体渲染请在 Ren'Py 8.x 中按 [测试与验收](docs/testing-and-acceptance.md) 验收。

## 2026-12-16 · 一键启动、日志与终端

- **一键启动**：
  - 新增 [StageLab.bat](StageLab.bat)：双击即可检查 Node.js、按需构建 `dist/`、启动本地服务器并自动打开默认浏览器；关闭控制台窗口或 `Ctrl+C` 停止；首次构建自动 `npm install` + `npm run build`；
  - 新增 [scripts/serve.mjs](scripts/serve.mjs)：零第三方依赖的 Node 启动器，仅监听 `127.0.0.1`，静态托管 `dist/`，支持端口顺延 / 探测已运行的同项目实例、`--open` / `--no-open` / `--port`、日志与终端 API；
  - 命令调整：`npm run preview` 改为本地启动器（含 API）；新增 `npm run launch`（启动并打开浏览器）、`npm run preview:vite`（保留原始静态 Vite preview）、`npm run check:server`（API 冒烟测试）。
- **页面内「日志与终端」面板**：
  - 新增 [src/components/LogDock.tsx](src/components/LogDock.tsx)：顶部终端图标（错误数红色角标）/ `Ctrl + 反引号` 打开底部面板，`Esc` 关闭；输出页支持错误 / 警告筛选与堆栈展开；
  - 新增 [src/lib/logger.ts](src/lib/logger.ts)：在 React 挂载前捕获 `console.error / warn / info`、未捕获异常、资源加载失败与 `unhandledrejection`；Toast 与保存失败写入应用日志；2000 条环形缓冲、单条截断；
  - 新增 [src/lib/terminal.ts](src/lib/terminal.ts) 与本地终端 API：探测启动器后端；`/api/terminal/exec` 以 NDJSON 流式返回 `start / stdout / stderr / exit / error`；一次一条命令、并发 409、默认 120 秒超时、约 400KB 输出上限、停止进程树、客户端断开时终止子进程；
  - 终端支持内置命令 `help / info / lint / theme / open / logs / logs export / clear`；在本地启动器下可将未知命令交给系统 shell（`cmd.exe` / `sh`，工作目录固定为项目根目录）；静态托管下自动回退为仅内置命令；
  - 「导出日志」下载 `工程名_stagelab-log_YYYYMMDD-HHmmss.log`：含环境 / 工程元信息、前端日志（含终端记录）、后端日志；启动器同时把摘要追加写入 `logs/server.log`；
  - 安全：会话令牌（`X-StageLab-Token`）、同源 / `Origin` / `Sec-Fetch-Site` 校验、仅回环监听、无 CORS 响应头、`STAGELAB_DISABLE_TERMINAL=1` 可禁用系统命令；
  - 样式：日志与终端面板的暗 / 亮主题；顶部栏增加终端按钮与错误角标（1366px 宽度仍不溢出）；帮助面板补充日志 / 终端与快捷键说明。
- **测试**：
  - 新增 `tests/logger.test.ts`（5 项）与 `tests/terminal.test.ts`（3 项）；单元测试变为 **8 个文件 / 53 项**；
  - E2E 新增第 21 步：捕获 `console.error` 哨兵、显示堆栈与角标、内置 `info`、系统命令 `node -v`、验证退出码、导出日志并校验内容；E2E 现在必须连接本地启动器；新增截图 `15-log-output.png`、`15-terminal-panel.png` 与 `e2e-log-export.txt`；E2E 变为 **21 步**；
  - 新增 `scripts/check-server-api.mjs`：验证鉴权 401、跨站 403、流式执行、并发 409、停止与后端日志。
- **文档**：新增 [docs/launcher-and-terminal.md](docs/launcher-and-terminal.md)，更新 README、文档中心、使用说明、架构、API 参考、测试与验收、FAQ；`npm run docs:check` 覆盖新文档。
- **验证**：`StageLab.bat --no-open --port 4181` 实测启动成功并响应 `/api/session`；`npm run check:server` 通过；类型检查 / 构建 / 53 项单测 / 21 步 E2E 通过。

## 2026-12-15 · 文档与最终校验

- 新增整套中文文档：
  - [文档中心](docs/README.md)
  - [使用说明](docs/user-guide.md)
  - [导出与 Ren'Py 接入指南](docs/export-and-renpy-guide.md)
  - [数据结构与生成脚本参考](docs/data-and-script-reference.md)
  - [技术架构](docs/architecture.md)
  - [API 与模块参考](docs/api-reference.md)
  - [测试与验收](docs/testing-and-acceptance.md)
  - [FAQ 与排错](docs/faq-troubleshooting.md)
  - 保留并关联 [Ren'Py 文档阅读笔记](docs/renpy-doc-notes.md)
- 根 [README.md](README.md) 增加「文档中心」入口与完整文档地图。
- 修正演示工程 `author_note.rpy`：`define stage_slow_fade = Fade(0.8, 0.3, 0.8)` 改为合法的顶层 `define`（原先把 `define` 放在 `init python:` 块内，Ren'Py Lint 会报语法错误）；已重新构建并重新导出 `samples/rain-letter-renpy.zip`。
- 弹窗 Esc 关闭统一：角色、导出、体检、新建工程弹窗在焦点不位于输入框时可按 `Esc` 关闭（帮助弹窗自行处理；输入框内的 Esc 仍优先用于还原输入）。
- 重新执行类型检查、构建、45 项单元测试、20 步 E2E，并刷新 `samples/` 与 `screenshots/`。
- 新增 `npm run docs:check`（`scripts/check-docs.mjs`）：校验 README / CHANGELOG / `docs/*.md` 的相对链接与标题锚点。

## 2026-12-15 · UI 增强

- **全局自定义 Tooltip**：
  - 新增 `src/components/TooltipLayer.tsx`，事件委托接管所有 `title` / `data-tooltip` 元素；
  - 延迟显示（鼠标约 0.32s / 键盘约 0.18s）、视口边缘翻转与夹紧、方向箭头、明暗两套气泡；
  - 悬停期间原生 `title` 临时转存为 `data-tooltip`，避免双提示；移开、点击、Esc、滚动即收起；
  - 为顶部导航、工程菜单、主题开关、预览控制、时间轴、检查器、分支、路线图、素材库、变量、脚本项、弹窗等大量按钮补充中文说明；
  - 修复：悬停态下 `title` 被移除导致自动化选择器失效——`IconButton` 使用 `aria-label`，E2E 改用 `aria-label` 选择器。
- **白天 / 黑夜主题**：
  - 顶部新增太阳 / 月亮滑动开关；默认黑夜，偏好写入 `localStorage['stagelab.theme']`；
  - 新增 `src/theme-light.css`：暖色纸张主题，覆盖顶栏、侧栏、预览控制条、调试条、时间轴、检查器、路线图、素材库、变量、脚本、CodeMirror、全部弹窗、Toast 与加载页；
  - 舞台预览内的 ADV / NVL / 分支 / 立绘保持电影感深色，不随编辑器主题变化；
  - CodeMirror 6 增加亮色语法高亮与亮色搜索面板，切换主题时重挂载编辑器；
  - `index.html` 与 `main.tsx` 首帧前应用主题，更新 `theme-color`，避免闪烁。
- **画布缩放修复**：立绘过高时右下缩放手柄会落到画布外；现在根据选中框四角自动选择画面内可见的角（`is-br / is-tr / is-bl / is-tl`），并更新提示文案。
- **脚本导入**：脚本页新增「导入本地 .rpy…」；同名自动生成文件会被接管为手动覆盖，其余成为手写文件。
- **E2E**：从 18 步扩展为 20 步，新增 Tooltip 与主题切换 / 持久化 / 亮色适配断言；更新截图脚本（`01b-tooltip`、`12-light-theme`、`13-light-assets`、`14-light-routes`）。
- **文档**：README 增加「白天模式与悬停提示」章节与截图。

## 2026-12-15 · 1.0.0 初版

- 建立 React 18 + TypeScript + Vite 6 + Zustand + CodeMirror 6 + JSZip 项目。
- 舞台 / 8 轨时间轴 / 路线图 / 素材库 / 变量管理 / 脚本编辑器 / 导出弹窗 / 帮助 / 角色管理 / 体检 / 新建工程 / 确认 / Toast。
- Ren'Py 脚本生成器：`script.rpy`、`stage_characters.rpy`、`stage_variables.rpy`、`stage_transforms.rpy`、`stage_effects.rpy`；中文原生类型注释；手动覆盖与手写脚本；NVL 混排；UI 自定义图层；镜头 / 闪白 / 黑边；`menu` / `menu (nvl=True)`；变量与条件。
- 演示工程《雨停之后》：4 个舞台、2 条路线、3 段 NVL、7 个角色版本、6 个变量、20 个原创素材；Python 生成脚本与 SVG / PNG / WAV 演示素材。
- 预览引擎：ADV / 复古 NVL / 分支 / 特效 / BGM / SFX / Debug HUD / 安全框 / 画布拖拽与缩放。
- 持久化：IndexedDB 自动保存、工程 JSON 导入导出、主题 localStorage。
- 测试：45 项 Vitest 单元测试、18 步 E2E（后续扩展为 20 步）。
- 交付：`samples/rain-letter-renpy.zip`、`samples/rain-letter-renpy/`、`screenshots/`、`docs/renpy-doc-notes.md`、`dist/`。

## 初始约束与说明

- 中文文档站 `doc.renpy.cn` 自动访问返回 `Security Verification`；语法依据为 Ren'Py 官方 8.6.3 文档与中文检索术语。
- 交付环境无 Ren'Py SDK，未执行官方 Lint 与实机渲染；详情见 [测试与验收](docs/testing-and-acceptance.md)。
