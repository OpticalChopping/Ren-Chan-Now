# Ren酱Now!!!

> 面向 Ren'Py 8.x 的 **Web 可视化舞台编辑器 / 导演台**：把每一个舞台当作一条多轨演出——背景、立绘、UI 叠加、ADV 对白、插入式 NVL 全文页、BGM、音效、镜头特效与路线选择共享同一条时间轴（「画面」可展开为按图层 / zorder 叠放的画面轨道；立绘 / UI 素材可保存默认位置，或直接选用 Ren'Py 内建 `at left/center/right`）；另带 **右键快捷编辑**（右键舞台属性 / 删除；右键对白快速编辑、一键添加预制演出效果与音效）、**字体与排版**（上传 TTF / OTF，为 ADV 常规舞台与 NVL 全屏文字页分别指定字体，并为每个说话角色设置独立字体、姓名颜色与台词颜色）、**游戏内 UI 套件切换**（新游戏默认使用第一套 UI 并持续生效；在时间轴放置「UI切换」坐标点选择下一套 UI 后，舞台 / 菜单 / 舞台按钮持续使用该套件，直到下一个切换点）、**对话界面页**（按 UI 套件可视化编辑游戏内对话框、名牌、NVL 文字页与快捷按钮的位置 / 尺寸 / 缩放，启用后覆盖 `say` / `nvl` screen）、**UI 自定义编辑器**（把成就浏览库、存档 / 读档 / 设置、菜单入口或自定义功能做成按钮导入任意舞台）、**开场工作室 Logo + 开始 / 设置 / 游戏进行中 / 暂停四类自定义菜单 + 多套 UI 套件**、**Steam 成就编辑器**（App ID、Steam API 名称、名称 / 描述、稀有标记、图标、解锁条件、成就墙与 Steamworks 清单）、**本机 Ren'Py SDK 开发对接**（配置 SDK 与目标工程后直接同步、Lint、启动游戏），以及 **「墨稿」手机写作 App**（Android 友好 PWA），在手机上积累灵感、写简易剧本后一键导入编辑器。最后导出带中文原生类型注释的 Ren'Py 脚本、Steamworks 成就对照清单与完整素材工程。

> **AI 协作者**：先读 [AGENTS.md](AGENTS.md)（硬约束、架构、验证命令、截图规范）与 [HANDOFF.md](HANDOFF.md)（当前状态与待办）；`CLAUDE.md` 只是入口指针。

![舞台编辑界面](screenshots/01-stage-editor.png)

## 完整文档

项目的完整文档集在 **[docs/README.md](docs/README.md)**（文档中心，共 18 个 Markdown 文件）。常用入口：

| 文档 | 内容 |
|---|---|
| [使用说明](docs/user-guide.md) | 安装、界面导览、九大页面、核心功能逐步操作、Steam 成就配置、从零做一个舞台、快捷键、主题与 Tooltip、数据保存与迁移 |
| [UI 自定义编辑器与功能按钮](docs/ui-editor-guide.md) | 对话 / NVL 界面页（按 UI 套件编辑对话框、名牌、NVL 窗口与快捷按钮）、分辨率 / 比例 / 按钮尺寸参考、1920×1080 拖拽缩放预览、功能库（成就浏览库 / 存档 / 读档 / 设置 / 三种菜单入口 / 自定义）、按钮按舞台与 UI 套件导入、生成 screen 与 SVG 背景、体检与边界 |
| [开场 Logo、菜单与多套 UI 指南](docs/menus-and-splash-guide.md) | 开场 Logo 与 `label splashscreen`、四类菜单画面 / 按钮 / 动作、浮层入口与开关顺序（含 Esc / 右键关闭）、多套 UI 的默认 / 时间轴坐标点切换与备用条件、舞台按钮分发、生成命名、导入冲突与 Ren'Py 验收清单 |
| [Steam 成就编辑器指南](docs/steam-achievements-guide.md) | 第 6 个「成就」页面、Steam API 名称 / 稀有 / 图标 / 解锁条件 / App ID、成就墙与 Steamworks 对照清单、`achievement.register/grant/sync` 生成代码、清单 JSON 与真实 Steam 验收 |
| [本机 Ren'Py SDK 开发对接指南](docs/renpy-sdk-integration-guide.md) | 从顶部 / 工程菜单 / 导出弹窗打开「Ren'Py 开发对接」，配置 SDK 与目标工程，文件夹选择，直接同步与 `.stagelab-backup/` 备份，核心文件保护，Lint / 启动与调试日志，本机安全边界、排错与真实 SDK 验收清单 |
| [墨稿写作 PWA 与 StageLab 导入](docs/writer-app-guide.md) | 手机浏览器 / PWA 使用方式、灵感便签与简写剧本格式、`.stagewriter.json` 导出、导入 StageLab（新建工程 / 追加）、角色 / 选项 / 占位背景 / 灵感注释映射、PWA 离线、数据与备份 |
| [导出与 Ren'Py 接入指南](docs/export-and-renpy-guide.md) | 导出选项、ZIP 结构、导入 Ren'Py 8.x 的步骤、生成语法逐项对照、冲突处理与 Lint 验收清单；ZIP 导出与直接同步的对比 |
| [数据结构与生成脚本参考](docs/data-and-script-reference.md) | Project / Stage / Event / Asset / Character / Variable 全字段、默认值、事件时间语义、预览规则、表达式子集、全部体检规则 |
| [技术架构](docs/architecture.md) | 技术栈、数据流、状态与撤销、编译器 / 预览 / 时间轴 / 路线图 / 主题 / Tooltip 实现、扩展指南 |
| [API 与模块参考](docs/api-reference.md) | 库函数、Store Action、组件、数据属性、测试工具 |
| [测试与验收](docs/testing-and-acceptance.md) | 119 项单测、30 步 E2E 与 `check:renpy` 隔离自检明细、38 张截图（01–22、25–38）清单、Ren'Py / Steam 验收清单、已知缺口 |
| [Git 版本管理、分支 Fork 与多版本并行](docs/git-versioning-guide.md) | 新手 Git 流程、手动版本标签、`feature/*` / `fork/<场景>` 分支、SVG 版本 / 提交拓扑图、同机不同端口运行新旧版本、工程数据备份与恢复 |
| [FAQ 与排错](docs/faq-troubleshooting.md) | 安装、存储、主题 / Tooltip、NVL、Steam 成就、脚本覆盖、导出、E2E、性能的常见问题 |
| [一键启动、日志与终端](docs/launcher-and-terminal.md) | `StageLab.bat` 双击启动、端口 / 环境变量、页面内日志与终端、内置 / 系统命令、导出日志、API 与安全模型 |
| [Ren'Py 文档阅读笔记](docs/renpy-doc-notes.md) | 官方章节出处、设计推导与取舍 |
| [CHANGELOG.md](CHANGELOG.md) | 变更记录 |

## Git 版本管理与多版本并行

项目已接入 Git 并推送到远端；当前基线标签为 `v1.0.1`。日常改动走 `feature/<主题>`，特殊场景使用本仓库内的长期分支 `fork/<场景>`，版本发布由你**手动创建 Git 标签**（不引入自动发布脚本）。

```bash
npm run graph:versions                          # 生成 docs/version-graphs/ 下两张 SVG 拓扑图
npm run preview -- --port 4173                  # 当前版本（仓库根目录）
npm run preview:version -- v1.0.1 --port 4174   # 旧版本：独立 worktree + 端口
```

不同端口属于不同 origin，IndexedDB / localStorage 天然隔离。回退程序前请先用「工程菜单 → 导出工程 JSON」备份（保存到被忽略的 `backups/`），恢复时用「导入工程 JSON…」；Git 不会自动回退浏览器数据。完整操作、分支 / 标签命名约定、清理方式与边界见 [docs/git-versioning-guide.md](docs/git-versioning-guide.md)。

## 目录

- [完整文档](#完整文档)
- [Git 版本管理与多版本并行](#git-版本管理与多版本并行)
- [右键快捷编辑与字体排版](#右键快捷编辑与字体排版)
- [一键启动与日志终端](#一键启动与日志终端)
- [UI 自定义编辑器与功能按钮](#ui-自定义编辑器与功能按钮)
- [开场菜单、四类菜单与多套 UI](#开场菜单四类菜单与多套-ui)
- [对话界面：按 UI 套件自定义 ADV 与 NVL](#对话界面按-ui-套件自定义-adv-与-nvl)
- [Steam 成就编辑器](#steam-成就编辑器)
- [本机 Ren'Py SDK 开发对接](#本机-renpy-sdk-开发对接)
- [墨稿写作 PWA 与导入](#墨稿写作-pwa-与导入)
- [为什么是 StageLab](#为什么是-stagelab)
- [七大刚需的实现位置](#七大刚需的实现位置)
- [图层时间轴与素材默认摆放（2027-01-02）](#图层时间轴与素材默认摆放2027-01-02)
- [快速开始](#快速开始)
- [五分钟上手（演示工程《雨停之后》）](#五分钟上手演示工程雨停之后)
- [界面与操作](#界面与操作)
- [导出 Ren'Py 工程](#导出-renpy-工程)
- [Ren'Py 原生能力对照与文档依据](#renpy-原生能力对照与文档依据)
- [测试与验证](#测试与验证)
- [项目结构](#项目结构)
- [GitHub 仓库与发布](#github-仓库与发布)
- [已知边界与后续方向](#已知边界与后续方向)
- [演示素材与脚本再生成](#演示素材与脚本再生成)
- [许可证](#许可证)

## 为什么是 StageLab

Ren'Py 本身是一套强大的脚本文本引擎，但「这个舞台的演出节奏对不对、NVL 插在两句普通对白之间是否成立、这一版分支该连到哪里」这些导演层面的判断，单靠纯文本编辑很难快速验证。StageLab 提供一个浏览器中的可视化工作台：

- **舞台是基本单位**：每个舞台 = 一张主背景 + 时间轴 + 多轨事件 + 一张路线图节点；
- **所见即所剪**：在时间轴上拖动片段、拉长特效、加一段 NVL，预览立刻按播放头重建画面与声音；
- **所见即所写**：每个可视化操作都对应一条合法的 Ren'Py 语句，并自动附上 `# [Ren'Py原生功能 | 语句] 作用说明` 注释；
- **可交付**：一键导出包含 `game/` 脚本、素材和接入说明的 ZIP，可直接放进 Ren'Py 8.x 项目。

演示工程《雨停之后》包含 **4 个舞台、2 条分支路线、3 段插入式 NVL、7 个角色版本、6 个变量、20 个素材、1 个成就功能（5 个成就，全部带 `ACH_*` API 名称，1 个稀有标记）、1 个舞台按钮、1 套默认 UI（四类菜单共 4 / 8 / 6 / 6 个按钮）与 1 个演示开场 Logo**，开箱即可体验全部功能（App ID 留空，默认仅本地成就）。

## 七大刚需的实现位置

| # | 你的需求 | StageLab 的落地方式 |
|---|---|---|
| 1 | **舞台 + 多事件叠加 + 路线连线** | 「舞台」页：每个舞台有主背景与开场转场；时间轴包含 **对白 / NVL 段落 / 画面 / UI 切换 / 演出 / BGM / 音效 / 分支 / 变量** 9 条轨道。其中「画面」再按 Ren'Py 图层自上而下分轨：UI 层 → master 立绘（各自按 zorder）→ 舞台主背景；立绘轨道以图像 tag 为单位，主背景是底层只读条，中途换背景在同一背景轨道上分段。立绘与 UI 在画布上以中心锚点 + zorder 叠加，UI 走独立 `ui` 图层。右侧「舞台设置」管理背景、转场、默认后继（`nextStageId`）与选择；「路线图」页是可视化连线器：拖动节点右侧端口连接默认后继，彩色虚线显示每个 `menu` 选项的 `jump` 分支，侧栏可直接修改目标与查看入边，支持自动布局和缩放平移。 |
| 2 | **在普通 ADV 对话中随意插入 NVL** | 时间轴「NVL」事件：一个全屏文字页可包含多行、由 `kind=nvl` 角色发言的台词。导出为 `nvl show dissolve → nvl clear → 多行 NVL 对白 → nvl clear → nvl hide dissolve`，随后的普通对白自动回到 ADV。角色管理器提供 ADV 版 / NVL 版双角色（如 `shizuku` / `shizuku_nvl`、`akari_nvl`、`narrator_nvl`）。NVL 段落可随时放在舞台任意时间点。预览内置复古 NVL 皮肤（扫描线、衬线字、页码、全屏文字页），借鉴 90 年代 PC / Windows 98 时期 galgame 的全屏文本演出。分支选择可勾选「NVL 菜单」，导出 `menu (nvl=True):`。 |
| 3 | **脚本编写 + 随时访问原文件 + 自动类型注释** | 「脚本」页用 CodeMirror 6 打开 7 个自动生成的 `.rpy` 原文件：`script.rpy`、`stage_characters.rpy`、`stage_variables.rpy`、`stage_transforms.rpy`、`stage_effects.rpy`、`stage_ui.rpy`、`stage_frontend.rpy`，可新建任意手写 `.rpy`，也可**导入本地 `.rpy` 原文件**（同名自动生成文件会被接管为手动覆盖，其余成为手写脚本）。每条原生语句都会生成中文注释，例如：`show expression "ui/chapter_card.png" as ui_chapter_card zorder 75 onlayer ui:` 上方标注 `# [Ren'Py原生功能 \| show] 显示/替换 UI 叠加图「…」→ 自定义 ui 图层…`。顶部开关可切到无注释纯脚本（手写 / 覆盖文件不受影响）。直接在自动生成文件里输入即可**接管为手动覆盖**（自动生成暂停写入），随时可「恢复自动生成」。 |
| 4 | **类似 Premiere 的时间轴 + 特效强度与时长** | 9 轨时间轴支持：点击 / 拖动刻度尺定位播放头；点击工具按钮在播放头处插入事件；拖动片段改起点；拖右缘改时长；0.1s 磁吸（可关闭）；缩放滑杆与「适应宽度」；双击片段跳到起点；自动跟随播放头。「画面」轨按图层 / zorder 展开成多条横条（UI 层、master 立绘各 tag、背景），高 zorder 在上；点击主背景只读条可跳到「舞台设置」。立绘与 BGM 的持续跨度由后续 `hide` / 同 tag 替换 / BGM 事件或舞台结束**自动推导**。在检查器中可精细调整特效类型、强度 0–100%、时长、起点，以及立绘入场动画（淡入 / 滑入 / 升降 / 缩放）、动画时长与强度。`UI切换` 轨道上的坐标点控制游戏内活动 UI 套件。 |
| 5 | **单舞台实时预览与 debug** | 预览区始终只针对当前舞台：播放 / 暂停（空格）、循环、0.5×–2.0× 速度、音量 / 静音、回开头播放；播放到选项起点自动暂停，可直接点击选项按分支跳转到目标舞台，并把变量变化带过去。打开「调试 HUD」后，舞台上方会显示当前活动 Cue（入场进度、特效相位、NVL 行数、BGM/SFX）、接下来的 3 条 Cue 以及变量快照。可切换「安全框」（三分线 + 动作/字幕安全区）。<br>**说明**：这是 StageLab 内置的确定性舞台预览引擎（DOM + CSS 动画 + HTMLAudio），不是嵌入的 Ren'Py 运行时；最终以导出脚本在 Ren'Py 中的 Lint 与实机为准。 |
| 6 | **素材处理 + 鼠标拖拽定位** | 「素材库」页集中管理背景 / 立绘 / UI / BGM / 音效 / 语音：缩略图网格、分类筛选、搜索、标签、说明、重命名、音频试听、复制导出路径、删除、上传（支持拖拽文件到页面，自动按文件名推断类型，也可指定目标类型）。选中图片素材可设置**默认摆放**：自定义默认中心点或 Ren'Py 内建 `at left / center / right` 预设；新插入的立绘 / UI 使用该默认，显式拖放仍落在释放点。舞台编辑页左侧「素材」抽屉可把素材**拖到画布**：释放点即落点，背景直接设为当前舞台背景，图像生成叠加事件；音频在当前播放头生成 BGM / 音效事件。放置后的立绘 / UI 可在预览画布上**直接用鼠标拖动位置**，拖动选中框角上的圆点缩放（自动在四个角中选择可见角）；Shift 拖动以 5% 吸附；方向键微调。拖好后可在检查器点「设为该素材默认位置」，只影响以后新插入的该素材。 |
| 7 | **变量管理（路线、好感度等）** | 「变量」页：bool / int / float / str 类型，路线 / 好感度 / 剧情标记 / 资源四类；编辑初值、取值范围与说明，实时看到 `default var = value` 声明；列表与详情在播放头时刻实时显示当前快照（bool 状态胶囊、数值进度条 + 初值标记）。每个变量的「引用位置」列出了所有时间轴变量事件与选项变量操作，点击即可跳转到对应舞台 / 事件。分支选项支持显示条件表达式（`affection_shizuku >= 6` 等）与多重变量操作，路线 bool 与好感度 int 均可直接可视化管理。 |

### 图层时间轴与素材默认摆放（2027-01-02）

- **画面轨道按图层上下关系排列**：每个立绘 / UI 图像 tag 一条轨道，UI 层始终在 master 之上；master / ui 内按 zorder 从高到低；舞台主背景在最底层，主背景显示为只读长条（点击进入舞台设置），中途更换的背景在同一轨道上分段显示。修改事件 `zorder` 会即时改变轨道上下顺序，使时间轴与 Ren'Py 实际叠放顺序一致。
- **素材默认位置**：选中一个立绘 / UI 事件并拖动到满意位置后，点击检查器里的「设为该素材默认位置」；以后从素材库「插入当前舞台」、素材抽屉双击插入或时间轴「立绘 / UI」工具插入该素材时，会自动使用这个位置。单独拖动某个事件只改变该事件，不改变素材默认；把鼠标素材直接拖到画布时仍以释放点为显式位置，不受默认限制。
- **Ren'Py 内建左 / 中 / 右预设**：在素材库选中图片素材，于「默认摆放（新插入）」选择 **自定义 / 左 / 中 / 右**。左 / 中 / 右生成 `show ... at left|center|right`（背景生成 `scene / show ... as stage_bg at ...`）；它们使用 Ren'Py 原生的水平对齐 + 底部对齐语义。单个事件在检查器里也可切换「摆放方式（仅此事件）」；拖动预设事件或修改 X / Y 会自动退出该事件的预设，但素材默认保持不变。默认位置按钮也可把当前事件的引擎预设保存为素材默认。
- 关键代码：`src/lib/placement.ts` 负责默认坐标、预设类型与原生位置的中心点换算；检查器、素材库、工厂、编译器与预览共用它。导入旧工程时无需迁移（`schemaVersion` 仍为 1，缺省字段按旧行为处理）。

![画面图层时间轴、默认位置与引擎预设](screenshots/38-sprite-layers-default-placement.png)

详细操作见 [docs/user-guide.md](docs/user-guide.md)；生成器与结构见 [docs/data-and-script-reference.md](docs/data-and-script-reference.md) / [docs/export-and-renpy-guide.md](docs/export-and-renpy-guide.md)。上述 `at left/center/right` 代码与预览位置经单元测试、生成文本和 E2E 验证；**尚未在真实 Ren'Py 8.x 中实机确认**其外观与目标项目自定义 GUI 的交互，预览里的缩放 / 旋转 / 翻转也只是近似。背景素材用「自定义」时保持全屏；默认位置的自定义坐标面向立绘 / UI 叠加事件。

### 更多界面截图

| NVL 混排预览 | 分支选择预览 |
|---|---|
| ![NVL 混排预览](screenshots/02-nvl-mixed-preview.png) | ![分支选择预览](screenshots/03-choice-branch-preview.png) |

| 路线连线器 | 素材库 |
|---|---|
| ![路线连线器](screenshots/06-route-graph.png) | ![素材库](screenshots/07-asset-library.png) |

| 脚本编辑器与注释 | 变量管理器 |
|---|---|
| ![脚本编辑器](screenshots/09-script-editor.png) | ![变量管理器](screenshots/08-variable-manager.png) |

### 白天模式与悬停提示

顶部右侧的太阳 / 月亮开关可在 **黑夜模式**（深色沉浸，默认）与 **白天模式**（暖色纸张）之间切换。主题会写入浏览器 `localStorage`（键 `stagelab.theme`），刷新页面后保持；白天模式下编辑器外壳、时间轴、检查器、弹窗、路线图、素材库、变量页与脚本编辑器（CodeMirror）都会切换为亮色配色，而**舞台预览里的 ADV / NVL / 立绘仍保持电影感的深色画面**，不会影响你对演出本身的判断。

鼠标悬停在任意按钮、图标、时间轴片段或带说明的控件上约 0.3 秒，会弹出对应的自定义 Tooltip（替代浏览器原生延迟长、样式不统一的 `title` 提示）；提示会自动避让视口边缘、在下方空间不足时翻转到上方；键盘 Tab 聚焦同样会显示，按 Esc、滚动或点击即收起。

| 白天模式 · 舞台编辑 | 悬停提示 · Tooltip |
|---|---|
| ![白天模式舞台编辑](screenshots/12-light-theme.png) | ![Tooltip 悬停提示](screenshots/01b-tooltip.png) |

## 右键快捷编辑与字体排版

| 右键快捷菜单 | 字体与排版 |
|---|---|
| ![右键舞台快捷菜单](screenshots/34-context-menu.png) | ![字体与排版弹窗](screenshots/35-typography.png) |

- **右键舞台画布**：打开舞台属性、字体与排版、角色字体与颜色、复制舞台、设为起始舞台或删除舞台（带确认）。
- **右键时间轴片段**：打开属性、跳到片段起点、复制 / 删除；右键对白或 NVL 片段还可 **快速编辑**（轻量弹窗修改角色、台词与时间；NVL 可逐行编辑角色与台词），以及一键添加 **预制演出效果**（闪白 / 镜头震动 / 镜头推近 / 焦点模糊 / 电影黑边）与 **预制音效**（列出素材库里的 SFX 素材，落在片段起点，可在检查器继续调整）。
- **预览画布**：右键 ADV 对白框或 NVL 页、立绘 / UI 叠加图会打开对应事件的同一快捷菜单；右键背景区域则是舞台菜单。
- **字体与排版**：通过顶部字体图标、工程菜单、舞台设置或舞台右键打开。上传 TTF / OTF 后，分别为 **ADV（常规舞台）** 与 **NVL（全屏文字页）** 选择全局字体；每个角色还可覆盖字体并设置姓名色 / 台词色。预览即时应用；导出写入 `stage_characters.rpy` 的 `style say_* / nvl_*` 与 `Character(..., who_font=..., what_font=..., what_color=...)`，字体文件复制到 `game/fonts/`。
- **边界**：浏览器预览用 FontFace 加载你上传的字体；如果字体不含中文等字形，浏览器会回退显示。导出脚本的 NVL 外观仍受目标工程 `gui.rpy` / `screens.rpy` 影响；真实 Ren'Py 渲染尚未在本机验证。字体素材单文件上限 20MB，支持 `.ttf` / `.otf`。

## 一键启动与日志终端

### Windows 一键启动

在 Windows 上直接**双击项目根目录的 [StageLab.bat](StageLab.bat)**：它会找到 Node.js、按需构建 `dist/`、启动只监听 `127.0.0.1` 的本地服务器并自动打开浏览器，不需要输入任何命令。关闭黑色控制台窗口或按 `Ctrl+C` 即停止服务。详细参数、端口占用、首次构建与常见问题见 [docs/launcher-and-terminal.md](docs/launcher-and-terminal.md)。

- `.bat` 会调用 `node scripts/serve.mjs --open`；默认地址 **http://127.0.0.1:4173/**。
- 也支持 `npm run launch`（启动并开浏览器）、`npm run preview`（启动本地服务器，不开浏览器）、`npm run preview:vite`（原始静态 Vite preview）。
- 因为 `.bat` 需要 Node.js ≥ 20，请先安装 Node.js；项目不需要管理员权限、不会暴露到局域网。

### 页面内日志与终端

编辑器顶部右侧新增**终端图标**（错误数红色角标）与快捷键 **`Ctrl + 反引号`**（键盘左上角、Esc 下方、数字 1 左侧的键）：打开底部「日志与终端」面板。

- **输出**：自动捕获 `console.error / warn / info`、未捕获异常、Promise 拒绝、资源加载失败与编辑器操作错误；支持按错误 / 警告筛选，默认展开错误堆栈。
- **终端**：内置命令 `help / info / lint / theme / open / logs / clear`；通过 `StageLab.bat` 或 `npm run preview` 访问时，还能在项目根目录执行系统命令（`node -v`、`npm test`、`npm run build` 等），支持流式输出、停止、120 秒超时与输出上限。
- **导出日志**：一键下载 `.log` 诊断报告，包含前端日志、终端记录、工程 / 环境摘要与后端日志；服务端摘要同时写入 `logs/server.log`。
- 使用 `npm run dev`、`npm run preview:vite` 或任意静态服务器时，终端自动回退为「仅内置命令」，日志捕获与导出仍可用。

![日志与终端 · 终端命令与导出日志](screenshots/15-terminal-panel.png)

完整的安全模型、内置命令表、API 与限定见 [docs/launcher-and-terminal.md](docs/launcher-and-terminal.md)。

## UI 自定义编辑器与功能按钮

顶部 **界面** 页：在 1920×1080 设计空间里调整 UI 按钮，并把「游戏功能」导入任意舞台；按钮按 **UI 套件** 分组。

![UI 自定义编辑器](screenshots/16-ui-editor.png)

- **参考标准**：始终可见的右侧参考面板列出画面分辨率与比例（1920×1080 基准、1280×720、1600×900、2K、4K、16:10 / 4:3 / 21:9）、UI 元素比例（16:9、4:1、3:1、2:1、1:1 等）、按钮尺寸预设（主操作 420×96、标准 320×80、紧凑 240×64、图标 88×88、长条 560×88、卡片 560×120）以及 8 px 网格 / 5% 安全区 / 字号建议。
- **预览窗口**：用当前舞台背景与可选的模拟对话框做预览，带安全框 / 网格；**拖动按钮移动、拖右下角把手缩放**，`Shift` 吸附 8 px；右侧可输入精确宽高 / 中心坐标、锁定宽高比、套用预设、按安全边对齐，并调整背景 / 悬停 / 文字 / 描边颜色、字号、圆角与描边。
- **功能库**：新建 **成就浏览库**（可配置多条成就：标题、描述、未解锁提示、基于工程变量的解锁条件）、**存档 / 读档 / 设置**（调用 Ren'Py 原生 `ShowMenu(...)`）、**设置菜单入口 / 游戏内菜单入口 / 暂停菜单入口**（打开「开场菜单」页设计的自定义菜单）或 **自定义功能**（`Show(screen)` / `ShowMenu(menu)` / `Jump(label)`）。
- **导入任意舞台**：先选择当前舞台与 **UI 套件**，再点击功能行右侧的 **＋ 按钮**（或功能设置里的「导入为当前舞台按钮」）。按钮立即出现在预览中，绑定该功能并归属当前套件；示例工程已在「序章 · 黄昏教室」右上角放好一个「成就浏览」按钮（属于默认 UI 套件）。
- **舞台内测试**：切回「舞台」页，按钮会叠在舞台 / ADV / NVL / 选项之上；点击直接打开功能预览——成就浏览库按当前预览变量实时计算解锁状态。
- **导出**：生成自动文件 `stage_ui.rpy`（成就数据 / 解锁函数 / 成就 screen + 各舞台按钮 screen；多套 UI 时为每个套件的 `stagelab_ui_<setSlug>_<舞台>` 加舞台级分发 screen），舞台脚本在每次切舞台时自动 `hide` / `show` 舞台级按钮 screen；同时为每个舞台按钮生成 `ui/generated/*_idle.svg` 与 `*_hover.svg` 9-slice 背景。

![在舞台预览中打开成就浏览库](screenshots/17-stage-achievements.png)

> 舞台按钮是**舞台级 UI**，不是时间轴事件：整个舞台期间显示；它显示在游戏内舞台（label）中，不会写进 Ren'Py 主菜单。开始 / 设置 / 游戏进行中 / 暂停四类菜单由下一节的「开场菜单」页单独设计并生成到 `stage_frontend.rpy`。完整字段、生成代码、`自定义功能` 依赖与限制见 [docs/ui-editor-guide.md](docs/ui-editor-guide.md)。

## 开场菜单、四类菜单与多套 UI

顶部新增 **开场菜单** 页（第 4 个导航标签）：设计游戏启动时的开场工作室 Logo、四类菜单（开始 / 设置 / 游戏进行中 / 暂停），并用 UI 套件按时间轴坐标点（或未开始游戏时的备用条件）切换整套界面。完整操作、动作对照、浮层开关与按键行为、Ren'Py 验收清单见 [docs/menus-and-splash-guide.md](docs/menus-and-splash-guide.md)。

| 开场 Logo 编辑器 | 开始菜单编辑器 |
|---|---|
| ![开场 Logo 编辑器](screenshots/25-frontend-logo.png) | ![开始菜单编辑器](screenshots/26-frontend-main-menu.png) |

| 多套 UI 套件 | 生成的 `stage_frontend.rpy` |
|---|---|
| ![多套 UI 套件](screenshots/27-frontend-ui-sets.png) | ![stage_frontend.rpy](screenshots/28-frontend-generated-script.png) |

### 游戏内 UI 套件切换：默认持续，坐标点改变

![时间轴 UI 切换点与活动 UI 套件](screenshots/36-ui-switch.png)

1. **第一套 UI 是新游戏的默认 UI**（演示工程中为「默认 UI」，可重命名为「UI一号」）。没有切换点时，游戏从一开始就持续使用它。
2. 在时间轴顶部点击 **「UI切换」**（或在「UI切换」轨道上编辑标记）在播放头处插入一个坐标点；默认目标按 UI 套件列表循环取下一套（如 默认 UI → 夜篇 DLC）。随后在右侧检查器里清楚选择「切换为」哪一套 UI。该坐标点也支持右键快速切换目标。
3. 从这个坐标点起，后续的 **舞台按钮、设置 / 游戏进行中 / 暂停菜单以及后续舞台** 都持续使用所选套件，直到遇到下一个「UI切换」点；没有后续切换点时不会自动恢复默认。
4. 再插入一个坐标点并选择「默认 UI」（或 UI一号）后，往后再次持续使用默认 UI；新游戏开始时也会恢复第一套 UI。
5. 「舞台」页预览会显示当前活动 UI 徽标、仅渲染活动套件的舞台按钮；拖动播放头、经过 UI 切换点时即时切换。通过分支选项跳到下一个舞台时，预览会带上当前 UI 套件；直接手动切换舞台时预览从该舞台的默认 UI 开始重新模拟。
6. 导出时 `label start` 初始化 `stagelab_active_ui_set` 为第一套 UI 的 slug，每个「UI切换」点生成 `$ stagelab_active_ui_set = "…"`；菜单入口与舞台按钮分发 screen 优先按该变量选择套件。变量随存档 / 回滚保存，所以读档后仍保持当时的 UI。
7. **旧的「触发条件」字段保留为备用**：仅在活动 UI 尚未设置（例如进入新游戏前的开始菜单）时按列表顺序匹配；游戏过程中以时间轴切换与默认值为准。没有填写条件的套件现在也能正常用于时间轴切换，不再报体检警告。

- **开场 Logo**：按列表顺序播放，每个 Logo 可配置图片、标题 / 副标题、背景色 / 文字色、展示时长（0.4–30 秒）、淡入淡出（0–5 秒）与是否允许点击跳过。导出为 `label splashscreen` + `screen stagelab_splash_logo_N`；允许跳过用普通 `renpy.pause`，关闭后用 `renpy.pause(..., hard=True)`；没有 Logo 时不生成 splashscreen，目标工程原有的开场不受影响。目标工程若已有 `label splashscreen`，请先删除或改名旧 label。
- **四类菜单**：每类可分别设置标题 / 副标题、背景素材 / 背景色、压暗遮罩、标题副标题的位置 / 字号 / 颜色，以及可由拖拽 / 缩放 / 预设 / 数值 / 样式 / 可见条件编辑的按钮。开始菜单覆盖 Ren'Py 的 `screen main_menu()`；设置 / 游戏进行中 / 暂停菜单是 `modal True` 浮层（设置 `zorder 230`，进行中 / 暂停 `zorder 220`）。按钮动作覆盖开始 / 存读档 / 原生设置、打开自定义设置、关闭 / 继续、返回开始菜单、退出、6 个偏好切换、已有功能与自定义 `Show` / `ShowMenu` / `Jump`。
- **在游戏中打开与关闭**：开始菜单自动显示；设置菜单可由其他菜单的「打开自定义设置菜单」按钮或舞台按钮上的「设置菜单入口」功能打开；游戏进行中 / 暂停菜单通过在「界面」页新建「游戏内菜单入口」/「暂停菜单入口」功能并导入为舞台按钮来打开。从游戏进行中 / 暂停菜单打开设置时，生成的动作会先隐藏当前菜单再打开设置（`[Hide("stagelab_menu_ingame"), Show("stagelab_menu_settings")]` 等），关闭设置后直接回到游戏；从开始菜单打开设置则叠在主菜单上，关闭后回到开始菜单。设置里的 6 个偏好按钮保持设置浮层打开，其它离开设置的动作为先隐藏设置再执行。三个浮层入口 screen 带 `key "game_menu" action Hide("入口 screen")`：浮层显示时 Esc / 鼠标右键关闭浮层，而不是打开 Ren'Py 原生游戏菜单；开始菜单不绑定该键。StageLab **不生成用来打开这些浮层的按键**（打开仍需菜单按钮或舞台按钮），浮层也不会自动暂停 BGM。
- **多套 UI**：第一套 UI 永远是新游戏默认与兜底；其余套件通过时间轴「UI切换」点切换并持续使用。每套 UI 拥有自己的四类菜单与舞台按钮；在「界面」「开场菜单」页用「UI 套件」选择器切换编辑对象。活动 UI 非空时，舞台按钮分发器直接使用活动套件的按钮（该套件没有按钮时舞台不显示按钮）；活动 UI 为空时（尚未开始游戏）才回退到 `condition` 备用条件与默认套件。有多套 UI 时每个有按钮的套件生成 `stagelab_ui_<setSlug>_<舞台>`、舞台级分发 screen 与菜单入口分发；只有一套 UI 时保持旧的 `stagelab_ui_<舞台>` 命名与生成结果。
- **导出**：自动生成文件增至 7 个，新增 `stage_frontend.rpy`；同时为菜单按钮生成 `ui/generated/*_{idle,hover}.svg` 9-slice 背景。演示样本 [samples/rain-letter-renpy.zip](samples/rain-letter-renpy.zip)（约 2.60 MB）包含 `stage_frontend.rpy`、开场 `label splashscreen`、50 个生成的按钮 SVG，以及 Steam 成就功能加入后的 `STEAM_ACHIEVEMENTS.json`。

> ⚠️ 本环境没有 Ren'Py SDK：这些 screen / action 按 Ren'Py 8.x 文档生成，并通过生成器单元测试与浏览器 E2E 检查，**尚未运行 Ren'Py Lint 或实机**。`main_menu` 覆盖、`label splashscreen` 冲突、`Preference(...)`、modal 浮层与多套 UI 的活动变量 / 备用条件请按 [docs/menus-and-splash-guide.md](docs/menus-and-splash-guide.md) 的清单验收。

## 对话界面：按 UI 套件自定义 ADV 与 NVL

顶部 **对话界面** 页（第 5 个导航标签）专门编辑游戏内对话与 NVL 界面：每套 UI 各自拥有对话框、名牌、NVL 文字窗口与快捷按钮。它不替换「开场菜单」页的菜单 / Logo 编辑，而是与那两页共享当前 UI 套件选择。

![对话 / NVL 界面套件编辑器](screenshots/37-dialogue-ui.png)

- **三种编辑对象**：「对话框」与「名牌」对应 ADV 的 `say` screen；「NVL 窗口」对应 `nvl` screen；快捷按钮按模式（ADV / NVL）各自保存，默认各 6 个（历史 / 跳过 / 自动 / 存档 / 读档 / 设置）。
- **默认位置与缩放**：面板使用归一化中心 X / Y（相对 1920×1080）、基础宽高（设计像素）与整体缩放比例；在画布上拖动移动、拖右下角手柄改基础尺寸（`Shift` 吸附 8px），或在右侧直接输入数值。「恢复默认位置与缩放」只重置几何，不覆盖你的背景 / 颜色配置。
- **外观**：可选一张图片素材作为 `Frame()` 9-slice 背景，或使用背景色 / 不透明度 / 描边色 / 描边宽度 / 圆角 / 内边距生成 96×96 SVG；名牌可单独关闭；按钮可改文案、Ren'Py 动作、位置 / 宽高、四色、描边、圆角与字号，并支持复制 / 删除。
- **可复用快捷按钮动作**：回退 `Rollback()`、历史 `ShowMenu("history")`、跳过 `Skip()`、自动 `Preference("auto-forward", "toggle")`、存档 / 读档 `ShowMenu("save" / "load")`、快速存读档 `QuickSave()` / `QuickLoad()`、设置 `ShowMenu("preferences")`、隐藏 `HideInterface()`。history / save / load / preferences 仍依赖目标工程存在对应 screen（Ren'Py 默认 GUI 具备）。
- **启用开关**：`Project.dialogueUi.enabled` 默认关闭，此时预览可用，但导出不会生成 `say` / `nvl` 覆盖，也不会改动目标工程。开启后 `stage_frontend.rpy` 会追加每套 UI 的 `screen stagelab_say_<slug>(who, what)` / `screen stagelab_nvl_<slug>(dialogue, items=None)`、ATL 放置 / 缩放 transform、内嵌快捷按钮，以及原生入口 `screen say` / `screen nvl`（多套 UI 按活动 `stagelab_active_ui_set` 分发，单套 UI 直接 `use`）和一个空的 `screen quick_menu(): pass`（抑制目标工程默认快捷菜单，避免重复）。
- **资源**：无图片背景时生成 `ui/generated/stagelab_dialogue_<mode>_<slug>_<window|namebox>.svg`；每个快捷按钮生成 `..._btn_<buttonId>_{idle,hover}.svg`。启用后这些 SVG 随 ZIP 一起导出。
- **NVL**：可调窗口背景、位置 / 缩放与段落行距（`spacing`），支持 `items` 菜单项；文字字体与颜色继续使用「字体与排版」/「角色管理」。

> ⚠️ 真实 Ren'Py 中覆盖 `say` / `nvl` 后的 screen 重绘、`use` + displayable id（`window` / `what` / `who` / `namebox`）查找、目标工程 `style_prefix` / `gui.rpy` 加载顺序、`quick_menu` 覆盖与 NVL `items` 行为**尚未实机验证**；E2E 第 27 步只检查编辑器交互与生成文本。启用前请先阅读 [docs/ui-editor-guide.md](docs/ui-editor-guide.md) 的「对话 / NVL 界面页」与 [docs/export-and-renpy-guide.md](docs/export-and-renpy-guide.md) 的验收说明。

## Steam 成就编辑器

顶部第 6 个页面 **「成就」**（在「对话界面」与「素材库」之间，`AppTab` 新增 `achievements`），打开 **「成就编辑器」**（`STEAM ACHIEVEMENTS`）。它用三栏统一管理 Steam 成就：左栏 Steam 对接 / 成就库 / 成就列表；中栏 **成就墙预览** 与 **Steamworks 清单**；右栏成就检查器。旧「界面」页的成就浏览库编辑保留，两处编辑同一份数据，但 Steam 字段（App ID、API 名称、稀有、图标、清单）在「成就」页配置，界面页有说明与 **「前往『成就』页」** 按钮。完整说明见 [docs/steam-achievements-guide.md](docs/steam-achievements-guide.md)。

| 成就编辑器（E2E 运行后的状态） | Steamworks 清单（同一状态） |
|---|---|
| ![成就编辑器](screenshots/32-achievements-editor.png) | ![Steamworks 清单](screenshots/33-achievements-steamworks.png) |

> 两张截图是 E2E 第 24 步后的状态：App ID `480`（仅数值示例，不代表接入该应用）、「雨停之后」也被设为稀有（共 2 个稀有）、上传 `icon-512.png` 后素材数为 21，并显示 512×512 的推荐提示；成就仍是 5 个。

- **字段与数据模型**：每个成就新增可选的 `steamApiName`（Steam API 名称）、`rare`（稀有标记）与 `iconAssetId`（小图标素材）；工程新增 `Project.steam?: { appId: string }`；`schemaVersion` 仍为 1。旧工程导入时自动补 API 名称（按内部 id 推导，如 `ach-first-step` → `ACH_FIRST_STEP`）、`rare: false`、`iconAssetId: null`、`steam.appId: ''`；演示工程 5 个成就已有 `ACH_FIRST_STEP` / `ACH_AFTER_RAIN` / `ACH_ROOFTOP_WIND` / `ACH_OLD_SCHOOL` / `ACH_REMEMBERED_RAIN`，仅「没有忘记的雨」为稀有；所有种子图标为空、App ID 为空。
- **Steam API 名称**：有效格式为字母开头、仅字母 / 数字 / 下划线、4–128 字符；推荐大写 `ACH_` 前缀（不符合时 warning）。新成就默认 `ACH_NEW_ACHIEVEMENT`（占用时 `_2`…），复制成就默认 `<源名称>_COPY`。API 名称在所有成就库间 **大小写不敏感唯一**；重复 / 非法 / 风格问题分别报 `achievement-steam-name-duplicate` / `achievement-steam-name` / `achievement-steam-name-style`。留空使用自动推导名称；**Steamworks 发布后不可修改**。
- **图标 / 稀有 / 条件**：**上传图标**会创建 UI 素材并自动引用（E2E 中 `public/writer/icon-512.png` → `ui/icon-512.png`；游戏内成就浏览显示 56×56，预览也显示图标与 `稀有` 徽标），也可从全部图片素材选择 / 清除。Steamworks 推荐 256×256 方形 PNG/JPG（最小 64×64）：非正方形 / 过小为 warning，512×512 为 info / 推荐提示，缺失 / 非图片素材为 `achievement-icon` warning。`rare` 只写入 StageLab 与清单，Steam 的稀有展示由 Valve 按全球解锁率判定，**不能通过 API 强制**。解锁条件支持工程变量表达式（如 `route_akari or route_shizuku`）；留空 = 始终解锁；页面按初始变量给出预览；非法条件由 `achievement-condition` 报 error。
- **Steam App ID**：Steamworks 应用的纯数字 ID（1–10 位、≤ 4294967295），输入框只保留数字；留空 = 仅本地成就。合法非空时在 `stage_ui.rpy` 顶部生成 `define config.steam_appid = <数字>`（即使工程没有成就也会生成）；为空 / 非法不生成；非法非空值由 `steam-app-id` 报 error。**若目标工程 `options.rpy` 已定义 `config.steam_appid`，只保留一处**；装好 Steam Support 并由 Steam 客户端启动后由 Ren'Py 自动同步（未在真实环境验证）。
- **生成代码（`stage_ui.rpy`）**：在成就浏览 screen 之后、舞台按钮 screen 之前生成全局 `stagelab_achievement_entries`（含 `id / steam / condition / rare / icon`）与 `init python` 注册循环 `achievement.register(_ach["id"], steam=_ach["steam"])`；`stagelab_achievements_check()` 通过 `config.start_interact_callbacks.append(...)` 在每次 interaction 开始时检查：空条件视为始终解锁，非空条件在当前 store 中 `eval`（求值异常跳过），`achievement.has(id)` 为假才 `achievement.grant(id)`，有变化才 `achievement.sync()`；解锁写入本地 persistent，**之后变量回落不会撤销**。成就 screen 的解锁状态改用 `achievement.has` 读取，每行 `_data` 增加 `steam / rare / icon`，有图标时以 `add (...) xysize (56, 56)` 显示、稀有标题追加 `  ·  稀有`。注释开关只影响注释，不影响上述代码。
- **Steamworks 清单**：「Steamworks 清单」视图提供读数卡（App ID / API 名称 / 条件 / 小图标 / 描述）、**Steamworks 后台核对清单**、所有成就库的成就行与 **复制清单**；顶部 **下载 Steamworks 清单** 下载 `<工程安全名>-steam-achievements.json`（如 `雨停之后-steam-achievements.json`），字段为 `schemaVersion / generator / projectName / appId / generatedAt / note / achievements[]`（`apiName / name / description / rare / icon / hint / condition / localId`，`icon` 为相对 `game/` 的路径或 `null`）。它是**对照清单**，不是 Steamworks 官方导入格式；StageLab 不调用 Steamworks 管理 API、不上传图标、不创建成就。
- **导出与同步**：ZIP 导出在根目录加入 `STEAM_ACHIEVEMENTS.json`（有 ≥1 个成就或 App ID 非空时；干净样本已包含，App ID 为空、5 个成就），`RENPY_EXPORT_README.md` 增加「Steam 成就对接」一节与成就对照表；「导出 Ren'Py 工程 ZIP」仍含 `game/` 脚本、素材与说明。**本机 Ren'Py 对接同步不会写 README 或清单**（只写目标工程 `game/` 脚本 / SVG / 素材），需要清单请从页面下载 / 复制或使用 ZIP；`stage_ui.rpy` 与图标素材会照常同步。
- **体检与就绪度**：新增 `steam-app-id`、`achievement-steam-name`、`achievement-steam-name-style`、`achievement-steam-name-duplicate`、`achievement-id-duplicate`、`achievement-icon`、`achievement-icon-size`；既有 `achievement-condition` / `achievement-id` 等保留。未设置图标、未配置 App ID、仅描述为空、标题重名只作为页面的就绪度提示，不进入校验器；演示工程仍为 **0 error / 0 warning**（5 个成就、1 个稀有、无图标、无 App ID）。

> ⚠️ **真实 Steam / Ren'Py 未验证**：本环境没有真实 Ren'Py SDK、Steam 客户端与 Steamworks 后台。`achievement.register / grant / has / sync`、`config.start_interact_callbacks`、`config.steam_appid` 与 Steam Support 自动同步都按 Ren'Py 8.x 文档 / API 约定生成；所有自动化（单元测试、E2E、生成文本 / JSON 断言）不能证明真实解锁、Steam 同步、成就图标显示或后台配置生效。E2E 使用的 App ID `480` 只是数字示例。验收清单见 [docs/steam-achievements-guide.md](docs/steam-achievements-guide.md) 第 10 节。

## 本机 Ren'Py SDK 开发对接

顶部工具栏右侧的链接图标（`aria-label="Ren'Py 对接"`）、工程菜单 **「Ren'Py 对接与调试…」** 与导出弹窗底部的 **「Ren'Py 对接…」** 都会打开 **「Ren'Py 开发对接」** 弹窗（3 节：配置路径 / 同步与调试 / 调试输出）。配置本机 Ren'Py SDK 与目标工程后，可把当前 StageLab 工程直接同步进目标工程 `game/`，并在编辑器内调用 SDK 运行 **Lint** 或 **启动游戏**。该功能**只在本机启动器**（`StageLab.bat` / `npm run preview` / `npm run launch`）下可用，静态托管与局域网模式不可用；它是模态弹窗，不占标签页（当前顶部导航共 9 个页面，新增的是「对话界面」页）。完整说明见 [docs/renpy-sdk-integration-guide.md](docs/renpy-sdk-integration-guide.md)。

| Ren'Py 开发对接（fake SDK 演示环境） | 文件夹选择器 |
|---|---|
| ![Ren'Py 开发对接](screenshots/29-renpy-link-dialog.png) | ![文件夹选择器](screenshots/30-renpy-link-picker.png) |

![同步与 Lint 调试输出（fake SDK 演示环境）](screenshots/31-renpy-link-sync-log.png)

- **配置与检测**：并排填写 **Ren'Py SDK 目录**（Windows 含 `renpy.exe`，macOS / Linux 含 `renpy.sh`，外加 `renpy/` 或 `renpy.py`）与 **目标 Ren'Py 工程根目录**（含 `game/`）；各带 **浏览…** 文件夹选择器（带 SDK / 工程候选徽标、根目录 / 主目录快捷入口、`Esc` 只关闭选择器，选中后自动保存并检测）与「打开 SDK / 工程文件夹」。支持带引号路径、`~` 展开、选择 `game/` 自动归一化为工程根目录、选择 `renpy.exe` / `renpy.sh` / `renpy.py` 归一化为 SDK 根目录；SDK 版本优先读 `renpy/vc_version.py`，否则 `<exe> --version`。配置保存在本机用户目录的 `~/.stagelab/renpy-link.json`（可用 `STAGELAB_CONFIG_DIR` 覆盖），是**按 OS 用户全局**的配置，不是 StageLab 工程数据；弹窗会显示实际配置文件路径。
- **同步**：把当前工程的有效脚本（演示工程 8 个：7 个生成文件 + `author_note.rpy`）、生成 SVG（演示工程 50 个：舞台按钮 + 菜单按钮）与素材（默认开启，演示工程 20 个；共 78 个文件）逐个写入目标工程 `game/`。三个开关：**同步素材（图片 / 音频）**、**覆盖前备份到 `.stagelab-backup/`**、**脚本包含中文类型注释**（默认取当前脚本页设置）；「本次将发送」实时显示数量与跳过项。**`screens.rpy` / `options.rpy` / `gui.rpy` 永远跳过**（客户端计划与服务端 403 双重保护）；`script.rpy` 会被覆盖；目标工程中其它文件不会被删除，旧文件需自行清理；不写 `RENPY_EXPORT_README.md`。被覆盖文件备份到 `<目标工程>/.stagelab-backup/<批次>/game/...`（批次号 `sl-<base36>-<随机>`；同批次重试不会覆盖已有备份）；单文件上限 32 MB、请求上限 48 MB。
- **Lint 与启动**：**同步并启动游戏**（主按钮）、**同步并 Lint**、**仅同步**（不需要 SDK 通过检测，但目标工程须有效且可写）、**启动游戏** / **运行 Lint**（不同步）。Lint 执行 `<SDK>/renpy.exe|renpy.sh "<工程>" lint "<报告文件>" --error-code`（`cwd` 为 SDK 目录），报告写入 `~/.stagelab/last-lint.txt`（或配置目录），优先显示报告文本、回退到捕获的 stdout / stderr；非零退出码即未通过；默认超时 120 秒（`STAGELAB_RENPY_LINT_TIMEOUT_MS`，最小 5000），同一时间只允许一个 Lint（409），输出上限约 400 KB。启动游戏执行 `<SDK>/renpy.exe|renpy.sh "<工程>" run` 后立即返回，**detached 运行，服务端不跟踪 / 不终止**，再次同步前后建议先关闭游戏窗口。
- **调试输出**：逐文件同步进度、Lint 完整输出、启动 pid / 错误；支持复制 / 清空、自动滚动到最新一行、显示上次同步时间与文件数；日志仅保留在内存（约 800 行）。
- **本机安全边界**：全部 `/api/renpy/*` 需要 `X-StageLab-Token` 且同源，仅监听本机；局域网模式（`--lan` / `Writer.bat`）会禁用全部 `/api/*`；可用 `STAGELAB_DISABLE_RENPY=1` 或 `STAGELAB_DISABLE_TERMINAL=1` 关闭对接。服务端仅用 Node 内置模块，配置与 Lint 报告只写本机，不上传网络。

> ⚠️ **真实 Ren'Py SDK 尚未在本环境验证**：本环境没有安装 Ren'Py SDK；自动化用 **fake SDK / fake 工程** 验证（`npm run check:renpy`：隔离服务器 + 临时配置目录，不触碰 `~/.stagelab`；API 与浏览器 UI 两段通过，生成截图 29–31）。真实 SDK 的 `lint <report> --error-code` 行为、Windows `renpy.exe` 控制台捕获 / 报告文件回退、`run` 启动游戏仍需按指南第 6 节清单验收。截图 29–31 中的路径与版本号来自 fake SDK，不是真实 Ren'Py 安装。

## 墨稿写作 PWA 与导入

随项目提供一个 **Android 手机友好的写作 PWA「墨稿」**（`/writer/`）：在手机上随手记灵感、写简易剧本，再导出到 StageLab 变成可编辑的舞台。**独立 Android APK 已不再提供 / 构建 / 分发**；手机端只支持 PWA 与局域网网页方式。

![墨稿 · 手机写作 PWA](screenshots/19-writer-editor.png)

- **灵感箱**：打开就能记一句话 / 一个画面 / 一个名字；每条便签可直接编辑，也能一键「写成手稿」。
- **简写剧本**：`【场景】标题`、`旁白：文字`、`角色名：台词`、`【选项】提示` + `- 选项`（可写 `- 选项 -> 场景标题` 指定跳转）。编辑器带格式工具条、格式说明抽屉与自动保存。
- **手机使用（PWA / 局域网）**：
  - 电脑双击 **[Writer.bat](Writer.bat)**（或 `npm run writer`）→ 手机与电脑连同一 Wi-Fi → 打开控制台打印的 `http://<电脑IP>:4173/writer/`；局域网模式只提供静态页面，**终端与日志 API 自动禁用**；
  - 或部署 HTTPS 静态托管：把 `dist/`（或只把 `dist/writer/`）部署到 HTTPS，手机 Chrome 打开 `/writer/` → 「安装应用 / 添加到主屏幕」，之后可离线写作 PWA。局域网 HTTP 地址不能安装离线 PWA（浏览器要求 HTTPS 或 localhost），可直接在线使用或导出备份。
- **导出 / 导入**：写作 App「导出」页下载 `.stagewriter.json` → StageLab 工程菜单 **导入写作 App 剧稿…** → 预览并选择 **新建工程** 或 **追加到当前工程**。`【场景】`变成舞台，台词 / 旁白变成时间轴事件，`【选项】`变成选择事件；角色按显示名复用或自动创建，生成一张占位背景，灵感便签可选择保存为 `writer_notes.rpy` 手写注释文件。
- **数据与备份**：数据保存在当前设备的浏览器 `localStorage`（键 `stagelab-writer.v1`），不会上传到服务器；换设备、清理站点数据或离线 PWA 缓存之前请用「导出」页导出全部项目备份，或把 `.stagewriter.json` 再导回继续写。示例剧稿在 `samples/writer-demo.stagewriter.json`。

![写作 PWA 导入 StageLab 的预览弹窗](screenshots/20-writer-import-modal.png)

![导入后的舞台与时间轴](screenshots/21-writer-imported-stage.png)

完整格式、映射规则、PWA / 局域网安装与备份说明见 [docs/writer-app-guide.md](docs/writer-app-guide.md)。

## 快速开始

**环境要求**：Node.js ≥ 20（开发时使用 Node 24）、npm。构建与测试不需要联网。

```bash
cd renpy-stagelab
npm install
npm run dev          # http://127.0.0.1:5173
```

Windows 日常使用推荐直接双击 `StageLab.bat`；想在手机上写手稿时双击 `Writer.bat`（局域网模式）。命令行下 `npm run launch` 等价于启动本地启动器并打开浏览器，`npm run writer` 则启动局域网模式并打开 `/writer/`。

生产构建与本地预览：

```bash
npm run build        # 输出 dist/
npm run preview      # 本地启动器：http://127.0.0.1:4173（含日志 / 终端 / Ren'Py 对接 API）
npm run preview:vite # 原始 Vite preview（仅静态，终端仅内置命令）
```

仓库中已经包含一份构建产物 `dist/`，以及演示工程默认数据（首次打开自动载入、自动保存在当前浏览器的 IndexedDB）。

> 首次打开如果之前存过旧工程，会继续加载旧工程；要回到演示工程：点击左上角工程名 →「重新载入演示工程…」，或在「新建 / 切换工程」里重新载入《雨停之后》。

**想在本机 Ren'Py SDK 里直接调试**：用 `StageLab.bat` 或 `npm run preview` 启动后，点击顶部链接图标 **Ren'Py 对接**（或工程菜单「Ren'Py 对接与调试…」/ 导出弹窗「Ren'Py 对接…」），在弹窗里配置 SDK 根目录与目标工程根目录并「保存并检测」，然后即可 **同步并启动游戏**、**同步并 Lint** 或 **仅同步**。该功能只在本机启动器下可用（静态托管 / 局域网不可用），不能替代 Ren'Py 实机验收；首次配置、备份、核心文件保护与真实 SDK 验收清单见 [docs/renpy-sdk-integration-guide.md](docs/renpy-sdk-integration-guide.md)。

**想配置 Steam 成就**：打开顶部第 6 个 **「成就」** 页：填写 Steam App ID、编辑成就名称 / 描述 / 小图标 / 稀有标记 / 解锁条件 / Steam API 名称；在「成就墙预览」查看初始变量下的解锁状态，在「Steamworks 清单」核对并下载 `<工程名>-steam-achievements.json`。生成代码在 `stage_ui.rpy`；真实 Steam 同步需安装 Steam Support、由 Steam 客户端启动并在 Steamworks 后台按 API 名称创建成就（本环境未验证）。详见 [docs/steam-achievements-guide.md](docs/steam-achievements-guide.md)。

## 五分钟上手（演示工程《雨停之后》）

1. 进入「舞台」页，默认选中 **序章 · 黄昏教室**。点击预览区播放按钮（或按空格），可以看到 BGM、章节卡、对白、明里滑入入场与打字机对白依次发生。播放到选项前会自动暂停。
2. 点击时间轴刻度尺约 **15.5s** 处：画面切换为全屏 NVL 复古文字页（标题「旧校舍 · 雨还没停」），三段台词逐行显示——这就是插在普通 ADV 对白中间的 NVL 段落。再点到 19.5s 看三行全部到齐。
3. 拖到 **24s**（或在播放时等它自动停在选项处）：出现两个选择。点击「和明里一起上天台」→ 预览跳到 **天台 · 月与夜风** 并开始播放，调试 HUD 中的 `route_akari` 变为 True、`affection_akari` 从 3 变为 5。也可以换一个选项验证雫线。
4. 回到序章，在 **6.6s** 点击画面里的明里，拖动她到新位置；在右侧检查器里看 X/Y 变化、入场动画、强度与时长。Ctrl+Z 撤销。
5. 打开「调试 HUD」再拖时间轴，可以看到活动 Cue、后续 Cue 与每个变量在那一秒的快照。
6. 到「路线图」拖一次端口、到「素材库」上传一张图片并拖入舞台、到「变量」改一次初值、到「脚本」把 `script.rpy` 改一行再恢复自动生成，最后点击右上角「导出工程」得到 Ren'Py ZIP。

## 界面与操作

### 全局

- 顶部：工程菜单（新建 / 导入 / 导出 JSON / 导出 ZIP / 角色管理 / 字体与排版 / Ren'Py 对接与调试 / 重载演示工程）、主功能导航（共 9 页：舞台 / 路线图 / 界面 / 开场菜单 / 对话界面 / 成就 / 素材库 / 变量 / 脚本）、自动保存状态、撤销 / 重做、工程体检、导出；右侧还有 **角色管理**、**字体与排版** 与 **Ren'Py 对接** 图标。
- 顶部最右：日志与终端开关（带错误数角标）、白天 / 黑夜主题开关（悬停会显示当前可切换到的模式）、帮助；工具按钮、时间轴、检查器、路线图、素材、变量、脚本与弹窗按钮均配有中文 Tooltip 说明。
- 底部「日志与终端」面板（`Ctrl + 反引号`）：实时查看报错与终端输出，可运行内置命令 / 本地系统命令并导出诊断日志；详见 [docs/launcher-and-terminal.md](docs/launcher-and-terminal.md)。
- 自动保存：改动后约 0.6s 写入浏览器 IndexedDB，可关闭页面；刷新后恢复。
- 工程 JSON 便于换浏览器迁移或备份；上传素材以 data URL 存在浏览器本地，不会上传到服务器。

### 快捷键

| 按键 | 作用 |
|---|---|
| `Space` | 播放 / 暂停当前舞台预览（焦点在按钮 / 输入框 / 代码编辑器时让位给控件） |
| 方向键 | 移动选中的立绘 / UI（0.5% 画布步进）；`Shift + 方向键` 2% 步进 |
| `Delete` / `Backspace` | 删除选中的时间轴事件（可撤销） |
| 右键舞台 / 时间轴片段 / 预览对白 | 打开快捷菜单：舞台属性 / 删除；对白快速编辑、添加预制效果与音效、复制、删除（可撤销） |
| `Esc` | 取消选中事件 / 关闭弹窗 / 收起日志与终端面板（焦点在输入框时先由控件处理；帮助弹窗自行处理 Esc） |
| `Ctrl + 反引号` | 打开 / 关闭底部「日志与终端」面板（日志面板聚焦时也可用） |
| `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` | 撤销 / 重做（代码编辑器内部用编辑器自己的撤销） |
| `Ctrl+F`（代码编辑器内） | 查找当前 `.rpy` 文件 |
| 鼠标悬停 / `Tab` 聚焦按钮 | 显示该按钮的功能 Tooltip；`Esc` 收起 |

时间轴：拖动片段改起点，拖右缘改时长，双击片段跳到起点，右键片段打开快捷菜单，右上角可关吸附 / 调整缩放。  
路线图：拖动空白处平移，滚轮缩放，拖动节点调整位置，从节点右侧端口拖出连线，双击节点进入舞台编辑。  
画布：拖立绘 / UI 改位置，拖选中框角上的圆点改缩放（自动选择可见的角），`Shift` 让位置以 5% 吸附；点击背景取消选中；右键背景 / 立绘 / UI / 对白打开对应快捷菜单。

### 各页面说明

- **舞台**：左侧「舞台 / 素材」抽屉；中间「单舞台预览 + 时间轴」；右侧检查器（未选事件时是舞台设置）。检查器底部可展开「查看此事件生成的 Ren'Py 代码」。右键舞台画布或时间轴片段可快速编辑舞台 / 对白、添加预制演出与音效；对白框与 NVL 页在预览里也可右键打开同一菜单。
- **路线图**：节点 = 舞台，灰色实线 = 默认后继，彩色虚线 = 选项分支；右侧可改默认后继、选项目标、起始舞台与打开舞台，也可查看入边。
- **界面**：功能库（成就浏览库 / 存档 / 读档 / 设置 / 设置菜单入口 / 游戏内菜单入口 / 暂停菜单入口 / 自定义功能）+ 当前舞台与 UI 套件选择 + 本舞台按钮列表 + 可拖动缩放预览 + 参考标准面板 + 按钮 / 功能属性检查器。成就浏览库与「成就」页共享同一份成就数据；Steam 字段（App ID / API 名称 / 稀有 / 图标 / 清单）请到「成就」页设置（界面页有说明与「前往『成就』页」按钮）。
- **开场菜单**：左栏页面导航（开场工作室 Logo + 开始 / 设置 / 游戏进行中 / 暂停菜单）、开场序列 / UI 套件列表（新建、复制、上移 / 下移、删除）与套件条件；中栏静态预览；右栏 Logo / 菜单画面 / 菜单按钮检查器。
- **对话界面**：左栏 ADV / NVL 模式导航、画布元素图层列表（对话框 / 名牌 / 快捷按钮）与共享 UI 套件列表；中栏 1920×1080 预览（示例背景舞台、参考线、拖动 / 缩放 / 对齐手柄）；右栏面板 / 名牌 / 快捷按钮检查器与 NVL 行距；顶部有「启用自定义界面」开关。
- **成就**：左栏 Steam 对接（App ID）、成就库（新建 / 切换 / 名称）、成就列表（新建成就）；中栏「成就墙预览」与「Steamworks 清单」（下载 / 复制清单、读数卡、核对清单、全部成就行）；右栏编辑小图标、名称、描述、未解锁提示、Steam API 名称、稀有、解锁条件与生成代码对照。
- **素材库**：卡片网格 + 详情面板。支持上传图片 / 音频 / TTF·OTF 字体、试听、复制导出路径、插入当前舞台（会在当前播放头生成事件；字体素材会打开「字体与排版」而不是插入时间轴）。
- **变量**：卡片列表 + 变量检查器；顶部支持分类筛选。数值变量带范围条，初值位置以白色刻度标出。
- **脚本**：文件树（7 个自动生成文件 + 手写脚本）+ 代码编辑器 + 文件信息 / 注释规范 / 工程体检侧栏。**自动生成文件默认只读式自动内容**，但直接输入就会接管为手动覆盖；输入第一下会提示。恢复自动生成会丢弃该文件的覆盖内容（可撤销）。「导入本地 .rpy…」可以把已有脚本作为手写文件纳入工程；若文件名与自动生成文件同名，则直接作为该文件的覆盖内容。
- **Ren'Py 对接弹窗**：由顶部链接图标、工程菜单「Ren'Py 对接与调试…」或导出弹窗「Ren'Py 对接…」打开；包含配置路径 / 同步与调试 / 调试输出三节，详见 [docs/renpy-sdk-integration-guide.md](docs/renpy-sdk-integration-guide.md)。

## 导出 Ren'Py 工程

点击右上角「导出工程」→ 选择是否带注释 → **导出 Ren'Py 工程 ZIP**。ZIP 结构：

```text
雨停之后_renpy/
├─ RENPY_EXPORT_README.md          # 接入说明（也包含在 ZIP 内）
├─ STEAM_ACHIEVEMENTS.json         # Steamworks 对照清单（有成就或 App ID 时生成）
└─ game/
   ├─ script.rpy                   # label start + 全部舞台 label
   ├─ stage_characters.rpy         # ADV / NVL 角色 define
   ├─ stage_variables.rpy          # default 变量
   ├─ stage_transforms.rpy         # fx_shake / fx_zoom / fx_blur（ATL）
   ├─ stage_effects.rpy            # ui 图层 + fx_flash / fx_letterbox screen
   ├─ stage_ui.rpy                 # 功能与 UI 按钮：成就 screen / 数据、Steam 注册与自动解锁回调 + 各舞台按钮 screen
   ├─ stage_frontend.rpy           # 开场 Logo（label splashscreen）+ 四类菜单 screen（按 UI 套件分发）+ 可选对话 / NVL screen
   ├─ ui/generated/*.svg           # 舞台 / 菜单按钮与可选对话窗口 / 快捷按钮的 9-slice 背景（idle / hover）
   ├─ author_note.rpy              # 手写脚本（演示工程自带）
   ├─ bg/  sprites/  ui/           # 与脚本中的路径字符串完全一致
   ├─ bgm/  sfx/
   └─ fonts/                       # 可选：你上传并在「字体与排版」中使用的 TTF / OTF 字体
```

导入 Ren'Py 8.x：

1. 解压 ZIP，阅读 `RENPY_EXPORT_README.md`（含「Steam 成就对接」一节与成就表；根目录的 `STEAM_ACHIEVEMENTS.json` 是 Steamworks 对照清单，按需在后台核对，不需要复制进 `game/`）。
2. 启动 Ren'Py Launcher，新建 1920×1080 项目（或备份已有项目）。
3. 把 ZIP 中 `game/` 下全部内容（含 `stage_frontend.rpy` 与 `ui/generated/` 中的菜单按钮 SVG）复制进新项目 `game/`，覆盖默认 `script.rpy`。
4. 若目标项目已有自己的 `label splashscreen` / `screen main_menu`，且 StageLab 工程也添加了开场或自定义菜单，请先删除 / 改名其中一份，避免同名 label / screen 冲突。
5. 在 Launcher 中运行「检查脚本（Lint）」并启动项目，走一遍两条路线。若重建自己的项目，请确保 `game/` 中不残留其它同名 `label start` / 角色变量定义。

**本机反复调试**：不必每次走 ZIP + 手动复制。把上面的目标工程直接配置到顶部 **Ren'Py 对接** 弹窗后，可以一键「同步并启动游戏」「同步并 Lint」或「仅同步」：只写入目标工程 `game/`，永远跳过 `screens.rpy` / `options.rpy` / `gui.rpy`，覆盖前默认备份到 `.stagelab-backup/`，且不写 `RENPY_EXPORT_README.md` / `STEAM_ACHIEVEMENTS.json`、不删除其它文件。ZIP 导出仍是交付 / 干净样本的推荐方式；直接同步的配置、备份、Lint 与限制见 [docs/renpy-sdk-integration-guide.md](docs/renpy-sdk-integration-guide.md)。导出弹窗底部的「Ren'Py 对接…」也可直接打开该弹窗。

生成的核心映射（详见 `stage_*.rpy` 注释与包内 README）：

```renpy
label stage_classroom_dusk:
    $ renpy.scene("ui")                                      # 清空自定义 ui 图层，避免上一舞台的 UI 残留
    scene expression "bg/classroom_sunset.svg" as stage_bg   # 清空 master 并显示主背景
    with fade
    play music "bgm/after_school.wav" fadeout 1.5 fadein 1.2 loop volume 0.72
    show expression "ui/chapter_card.png" as ui_chapter_card zorder 75 onlayer ui:
        xanchor 0.5
        yanchor 0.5
        xpos 0.5
        ypos 0.32
        zoom 0.8
        alpha 0
        easein 1 alpha 1
    narrator "放学后的教室……"
    ...
    nvl show dissolve
    nvl clear
    narrator_nvl "夕阳沉下去以后……"
    shizuku_nvl "……原来还有人，和我一样没有离开。"
    shizuku_nvl "如果现在开口，会不会把这场黄昏，吵醒呢。"
    nvl clear
    nvl hide dissolve
    ...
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
```

- **自动注释**：每条 Ren'Py 原生语句都有 `# [Ren'Py原生功能 | 语句类型] 作用说明`（行内或上方）；`# 关键词：...` 给出对应原生写法。关闭「原生类型注释」只影响自动生成文件；手动覆盖与手写文件原样导出。
- **手写覆盖**：被手动覆盖的自动生成文件会以覆盖内容导出，并在导出弹窗里明确列出。
- **按钮与功能**：`stage_ui.rpy` 与 `ui/generated/` 下的舞台按钮 SVG 一起导出；舞台脚本在每次进入舞台时自动替换当前舞台的舞台级按钮 screen（多套 UI 时为分发器）。存档 / 读档 / 设置依赖目标项目默认 GUI；自定义功能需自行提供 screen / menu / label。
- **开场、菜单与多套 UI**：`stage_frontend.rpy` 导出开场 `label splashscreen`（有 Logo 时）与四类菜单 screen；开始菜单覆盖 `screen main_menu()`，设置 / 游戏进行中 / 暂停菜单是 modal 浮层（设置 `zorder 230`、进行中 / 暂停 `zorder 220`），由「打开自定义设置菜单」或「设置菜单入口 / 游戏内菜单入口 / 暂停菜单入口」舞台按钮打开；菜单按钮的 `ui/generated/*.svg` 一并导出；`stage_frontend.rpy` 的自动生成或覆盖规则与其它生成文件一致。多套 UI 的条件在 Ren'Py 中用 `if / elif / else` 求值，变量需已声明。详见 [docs/menus-and-splash-guide.md](docs/menus-and-splash-guide.md)。
- **示例产物**：`samples/rain-letter-renpy.zip` 是使用演示工程直接导出的干净样本（约 2.60 MB / 2,723,268 字节，未含 E2E 过程中新增的临时文件），已包含 `stage_frontend.rpy`、开场 `label splashscreen`、四类默认菜单、`stage_ui.rpy`（含 5 个成就的 API 名称、稀有标记与自动解锁回调）、`STEAM_ACHIEVEMENTS.json`、`RENPY_EXPORT_README.md` 的 Steam 章节、成就数据与「成就浏览」按钮，以及 50 个自动生成的按钮 SVG（舞台按钮 + 菜单按钮），可直接解压查看生成结果。

## Ren'Py 原生能力对照与文档依据

更完整的阅读笔记、章节链接与设计推导见 **[docs/renpy-doc-notes.md](docs/renpy-doc-notes.md)**。简要对照：

| 编辑器概念 | Ren'Py 原生语句 / API | 依据 |
|---|---|---|
| 背景 / 中途换背景 | `scene expression "..." as stage_bg` + `with`；`show expression "..." as stage_bg zorder -100` | Displaying Images（Scene / Show / Layer） |
| 立绘、UI 叠加与动画 | `show expression "..." as tag zorder N [onlayer ui]:` + ATL 属性与 `easein`；翻转用 `xzoom / yzoom` | Displaying Images、ATL / Transforms |
| UI 独立图层 | `renpy.add_layer("ui", above="master")`、`onlayer ui`、`$ renpy.scene("ui")` | `renpy.add_layer`、`renpy.scene`（Statement Equivalents） |
| ADV 对白 / 角色 | `define akari = Character("明里", color="#ffbf85")` → `akari "..."` | Dialogue、Quickstart |
| 字体与排版 | `style say_label / say_dialogue: font "fonts/…"`、`style nvl_label / nvl_dialogue / nvl_thought: font "fonts/…"`、`Character(..., what_color=..., who_font=..., what_font=...)` | Dialogue、Styles |
| NVL 混排 | `define shizuku_nvl = Character("雫", kind=nvl, ...)`、`define narrator_nvl = nvl_narrator`、`nvl show dissolve`、`nvl clear`、`nvl hide dissolve`、`menu (nvl=True):` | NVL-Mode Tutorial、Menus（Menu Arguments） |
| 分支 / 条件 / 变量 | `menu:`、`"选项" if 条件:`、`$ var += 2`、`jump stage_*`、`default` | In-Game Menus、Python Statements |
| BGM / 音效 | `play music "..." fadeout ... fadein ... loop volume ...`、`play sound "..." volume ...`、`stop music/sound fadeout ...` | Audio（Play / Stop / Audio Directory and Namespace） |
| 闪白 / 黑边 | `show screen fx_flash(...)`、`show screen fx_letterbox(...)`；screen 内 `add Solid(...)` + ATL + `timer ... action Hide(...)` | Screens and Screen Language、Transitions |
| 镜头震动 / 推拉 / 模糊 | `camera at fx_shake(...)`、`fx_zoom(...)`、`fx_blur(...)`（ATL transform，定义在 `stage_transforms.rpy`） | Camera and Show Layer Statements、ATL |
| 功能按钮 / 成就浏览库 | `show screen stagelab_ui_*` / `hide screen`、`button ... action Show("stagelab_feature_*")` / `ShowMenu("save")` / `Jump("label")`；背景 `Frame("ui/generated/*.svg", n, n)` | Screens and Screen Language、Displayables（Frame / SVG）、Screen Actions |
| 开场 Logo | `label splashscreen`、`show screen stagelab_splash_logo_N [with Dissolve(fade)]`、`$ renpy.pause(duration[, hard=True])`、`hide screen ...`；无 Logo 时不生成 | Labels & Control Flow（splashscreen 特殊 label）、Other Functions（`renpy.pause`） |
| 四类菜单 / 多套 UI | `screen main_menu()`（`tag menu`）覆盖开始菜单；`stagelab_menu_*`（`modal True`、`zorder`、`key "game_menu" action Hide("入口 screen")`）；`Show` / `Hide` / `Start` / `ShowMenu` / `MainMenu(confirm=True)` / `Quit(confirm=True)` / `Preference("display" / "skip" / "transitions", ...)`；`default stagelab_active_ui_set` 与 `use` / `if / elif / else` 的活动 UI / 备用条件分发 | Screens and Screen Language、Screen Actions、Preferences |
| Steam 成就 | `define config.steam_appid = <App ID>`（合法非空时）；`achievement.register(id, steam=API_NAME)`、`achievement.has(id)`、`achievement.grant(id)`、`achievement.sync()`；`config.start_interact_callbacks.append(...)` 在每次 interaction 开始时检查条件；`achievement` 模块的 Steam 后端由 Steam Support 提供 | Achievements / Steam Support、Other Functions（`config.start_interact_callbacks`）、Steamworks Achievements |
| 本机 Ren'Py 对接（Lint / 启动） | 本地启动器执行 SDK 可执行文件（Windows `renpy.exe` / macOS·Linux `renpy.sh`）的 `"<目标工程>" lint "<报告文件>" --error-code` 与 `"<目标工程>" run`（detached）；报告写入配置目录 `last-lint.txt`，同时捕获 stdout / stderr | Ren'Py CLI（`renpy.sh` / `renpy.exe`、`lint`、`--error-code`、`run`） |
| 转场 | `with dissolve / fade / pixellate / blinds / squares / wipeleft / wiperight` 等内置预定义转场 | Transitions |
| Web 使用 | 编辑器本身是 Web 应用；导出的工程可用 Ren'Py 8.x 的 Web 构建发布为网页版 | Web / HTML5 |

> 关于中文文档站：需求指定的 `https://doc.renpy.cn/zh-CN` 在自动访问时返回 JS 安全验证页面（Security Verification），无法稳定抓取正文。因此实现直接对照 **Ren'Py 官方当前文档（8.6.3）**，并参考中文检索结果中的术语（如 NVL 模式、场景、台词、转场等）。帮助面板的「Ren'Py 对照」页列出了可点击的官方章节链接；`docs/renpy-doc-notes.md` 记录了每一条关键结论的出处。

## 测试与验证

```bash
npm test             # Vitest 单元测试：119 个用例，覆盖编译 / 体检 / 预览 / 分层轨道 / 素材摆放 / 表达式 / 导出 / 对话界面 / UI 切换 / 字体排版 / 右键预设 / UI / 开场与菜单 / Steam 成就 / Ren'Py 对接 / 写作导入 / 日志 / 终端
npm run preview      # 本地启动器（含日志 / 终端 / Ren'Py 对接 API）http://127.0.0.1:4173；E2E 需要它
npm run e2e          # Playwright + 本机 Chrome 端到端，30 步
npm run check:renpy  # Ren'Py 对接隔离自检（fake SDK；需先 build + Chrome；生成截图 29–31）
npm run docs:check   # 文档链接 / 锚点（18 个 Markdown 文件）
npm run graph:versions  # 手动生成 docs/version-graphs/ 下的版本 / 提交拓扑 SVG
# 旧版本本地预览（独立 worktree + 端口；不自动发布）：
npm run preview:version -- v1.0.1 --port 4174
```

- **单元测试（14 个文件，119 项）**：
  - `tests/compiler.test.ts`：原生语句、NVL 混排、菜单、注释开关、转义、覆盖文件、翻转、空白工程、时间轴 UI 切换赋值与同刻优先顺序、对话 / NVL 界面的生成 / 资源 / 图片背景与套件分发、**立绘 / UI `at left/right` 预设与动画属性、背景 `scene/show ... as stage_bg at ...`**；
  - `tests/ui.test.ts`：按钮 / 功能命名、宽高比、颜色规范化、位置 / 尺寸夹紧、9-slice SVG、预览样式与生成路径同步；
  - `tests/frontend.test.ts`：开场 Logo 与 `label splashscreen`、四类菜单入口与菜单按钮 SVG、hard pause / 无淡入淡出 / 空开场、多套 UI 活动分发 / 备用条件回退与舞台按钮套件命名、菜单按钮动作组合（含从暂停菜单打开设置的 `[Hide, Show]` 与 `key "game_menu"` 关闭键）、三种菜单入口功能、UI 套件条件与菜单按钮校验、旧工程补齐 `dialogue` / `nvl` 与 `dialogueUi`、**素材摆放字段导入清洗 / 坐标夹紧 / 非法预设回退**；
  - `tests/writerImport.test.ts`：`.stagewriter.json` 校验、简写剧本解析（场景 / 旁白 / 对白 / 选项 / 目标 / 注释）、新建与追加转换、角色复用、占位背景、灵感注释文件与错误提示；
  - `tests/validator.test.ts`：演示工程 0 错误 / 0 警告，缺失引用与非法命名的检出，镜头 / 对白重叠警告，UI 切换点目标校验，对话 / NVL 面板与快捷按钮校验；
  - `tests/preview.test.ts`：背景 / 立绘插值 / 对白窗口 / NVL 逐行 / 分支 / 变量快照 / 特效相位 / 背景切换 / BGM 停止，默认 UI / 切换点 / 跨舞台 UI 基底，**素材默认坐标 / 显式拖放覆盖 / `left/center/right` 底部对齐几何**；
  - `tests/expr.test.ts`：安全条件表达式求值（不执行任意代码）；
  - `tests/lanes.test.ts`：9 轨构建（含 UI 切换）、立绘与 BGM 跨度推导、重叠子行、UI 切换标记、**画面按 UI / master zorder / 背景底层分轨、同 zorder 显示顺序、主背景只读条与换背景分段**；
  - `tests/exporter.test.ts`：ZIP 内容、素材路径、注释开关、覆盖保留、失败提示、README、`stage_ui.rpy` 与生成 SVG、`stage_frontend.rpy` / 菜单按钮 SVG / 开场与多套 UI 说明。
  - `tests/fonts.test.ts`（8 项）：TTF / OTF 识别、旧工程 `typography` 归一化、浏览器字体族与 CSS 栈、ADV / NVL 全局 `style` 与角色 `what_color` / `who_font` / `what_font`、旁白 `Character(None, …)`、关闭注释、缺失 / 非法字体回退与体检警告、快捷预设效果 / 音效工厂、字体 ZIP 与 README 导出。
  - `tests/renpyLink.test.ts`：同步计划（演示工程 8 脚本 / 50 生成 SVG / 20 素材 / 共 78 文件，不含 README）、核心文件保护与跳过记录、不安全路径跳过、仅脚本模式、注释开关影响生成脚本、`blobToBase64` / `formatBytes` / 批次号；
  - `tests/steamAchievements.test.ts`（14 项）：Steam API 名称推导 / 校验 / 唯一命名；成就收集、稀有与图标素材；App ID 校验与就绪度统计；图标规格（正方形 / 尺寸）；Steamworks 清单字段；`stage_ui.rpy` 的 App ID / 注册 / 自动解锁 / 同步 / 图标 / 稀有 / 注释关闭；校验器新代码（App ID、API 名称、重复、图标、内部 id 重复）；ZIP 清单 / README；无成就无 App ID 不导出清单；
  - `tests/logger.test.ts`：日志环形缓冲、快照与订阅、控制台参数格式化、诊断报告格式；
  - `tests/terminal.test.ts`：ANSI 清理与流式分线、静态托管回退、本地后端探测与令牌不外泄。
- **端到端（30 步，`tests/e2e.mjs`）**：在 1600×1000 的真实 Chrome（headless）中验证：首屏、按钮悬停 Tooltip 的显示 / 定位 / 离开收起、调试 HUD 不遮挡、NVL 预览、分支点击跳转与变量携带、画布拖拽与撤销、选中框可见角缩放与撤销、时间轴拖动起点 / 拖右缘改时长 / 撤销、时间轴插入 NVL 与 Delete、插入镜头特效并调整强度与代码预览同步、素材抽屉双击与 HTML5 拖放、路线图节点 / 端口拖拽连线 / 默认后继 / 撤销 / 自动布局、素材选择 / 上传 / 删除 / 插入当前舞台、变量新建 / 重命名 / 删除、脚本接管 / 恢复 / 注释开关 / 新建与导入手写脚本、ZIP 下载、IndexedDB 刷新恢复、角色管理添加 / 删除 NVL 角色、帮助手册与工程菜单、白天 / 黑夜模式切换（含各页面与 CodeMirror 亮色适配、刷新后保持与切回）、**日志与终端**（捕获 console 错误并显示堆栈 / 角标、内置 `info`、系统命令 `node -v` 流式输出与退出码、导出日志下载并校验内容）、**UI 编辑器**（参考标准、选中示例按钮拖动移动 / 手柄缩放 / 数值输入 / 预设与对齐、新建「设置」功能并改名、切到天台舞台导入按钮并设置尺寸位置、成就列表增删、回到序章在舞台预览点击成就按钮查看 1/5 解锁、检查 `stage_ui.rpy` 生成内容）、**开场与菜单**（「开场菜单」页添加第 2 个 Logo / 关闭「允许点击跳过」并检查 hard pause 提示、开始菜单改标题并新增「制作人员」自定义 screen 按钮、检查暂停与设置菜单默认内容、新建「夜篇 DLC」UI 套件并设置 `route_akari` 条件与独立开始菜单、脚本页检查 `stage_frontend.rpy` 中的 `label splashscreen` / `main_menu` / 暂停入口活动与备用条件分发；截图 25–28）、**成就编辑器**（第 24 步：填写 App ID `480`、把「雨停之后」设为稀有、上传 512×512 图标并检查推荐提示、新建成就并编辑描述 / 条件、复制与删除、回到 5 个成就、检查初始变量预览与成就墙、Steamworks 清单、下载 `e2e-steam-achievements.json` 校验 appId / 数量 / rare / icon / condition、检查 `stage_ui.rpy` 的 `define config.steam_appid` / 注册 / grant / sync / 回调；截图 32–33）、**右键快捷菜单**（第 25 步：舞台右键属性 / 删除 / 字体入口，对白片段快速编辑、一键添加镜头震动与音效，预览对白右键；截图 34）、**时间轴 UI 切换**（第 26 步：默认 UI 持续生效、3.2s 切换到夜篇 DLC 后按钮隐藏且 7.5s 仍保持、5.0s 切回默认 UI 后 8.0s 仍保持；Inspector 目标选择、预览活动 UI 徽标、`stage_ui.rpy` / `stage_frontend.rpy` / `script.rpy` 生成文本；截图 36）、**对话界面**（第 27 步：打开「对话界面」页，修改对话框基础宽度 / 缩放 / 默认 X、移动名牌、添加并编辑 / 复制 / 删除快捷按钮、检查 NVL 独立缩放、打开「启用自定义界面」开关，断言 `stage_frontend.rpy` 的 `screen say` / `screen nvl`、活动套件分发、`zoom 1.1` / `zoom 0.9`、`QuickSave()` 与 `quick_menu`；截图 37）、**字体与排版**（第 28 步：上传 `tests/fixtures/e2e-adv-sans.otf` / `e2e-nvl-serif.otf`，ADV / NVL 分设字体，角色独立字体与台词颜色 `#ffd166`，验证 FontFace 加载、预览样式与 `stage_characters.rpy` 的 style / `who_font` / `what_color`；截图 35）、**画面图层与素材摆放**（第 29 步：验证 UI 层在上 / 立绘按 zorder / 背景在下的画面轨道；把演示立绘当前位置设为素材默认位置并验证单独拖动、撤销不改变默认；从素材库插入时使用默认位置，再切换 `at left` 预设后插入并由剪贴板校验 `script.rpy` 中的 `at left`；截图 38）、**墨稿写作 PWA → StageLab**（第 30 步，430×900 手机视口新建项目 / 写两场剧本 / 格式帮助 / 灵感便签 / 导出 `.stagewriter.json` / 工程菜单导入 / 切换追加与新建模式 / 新建工程并检查舞台与事件 / 检查 `writer_notes.rpy`）。运行后截图与测试 ZIP 会更新到 `screenshots/`（E2E 对应 01–22、25–28 与 32–38，`screenshots/e2e-steam-achievements.json` 为第 24 步下载的清单；`check:renpy` 另写 29–31；当前共 38 张，原 APK 截图 23、24 已移除）；完整测试矩阵、截图清单与 Ren'Py / Steam 验收清单见 [docs/testing-and-acceptance.md](docs/testing-and-acceptance.md)。
- **Ren'Py 对接隔离自检（`npm run check:renpy`，`scripts/check-renpy-link.mjs`）**：需要先 `npm run build` 并本机有 Chrome；在随机端口启动隔离启动器 + 临时配置目录（不触碰 `~/.stagelab`），用 fake SDK（Windows 为改名复制的 Node 可执行文件 + fake `renpy/vc_version.py`；POSIX 为 fake `renpy.sh`）与 fake 工程验证配置归一化 / 文件夹选择 / token 401、同步 / 备份 / 核心文件保护 / 路径穿越与扩展名校验、Lint 通过 + 失败 + 退出码、`run` 启动 marker、浏览器弹窗（检测结果、选择器徽标与 Esc 只关选择器、选中自动保存、**同步并启动游戏** 后目标文件与备份、核心文件保持、**运行 Lint**、日志自动滚动、无 pageerror / console error）。输出「API」「UI」两段结果；截图 `29-renpy-link-dialog.png`、`30-renpy-link-picker.png`、`31-renpy-link-sync-log.png` 来自 fake SDK / fake 工程，**不是真实 Ren'Py 安装**；同步计划仍为 78 个文件（8 脚本 + 50 SVG + 20 素材；清单 / README 不在同步计划内；演示种子没有字体与 UI 切换状态）。该自检独立于 30 步 E2E（E2E 未加入该弹窗步骤，避免依赖使用者真实 SDK 配置）。
- **已做的浏览器检查**：1600×1000 与 1366×768 下的主要页面截图、控制台错误检查（无 pageerror / console error）、空工程流程、工程 JSON 导出再导入、端口拖拽连线、真实上传文件读取。

**尚未做的验证（诚实说明）**：交付环境没有安装真实 Ren'Py SDK，因此没有运行 Ren'Py 自带的 Lint（`lint.py`）、真实 CLI 的 `lint --error-code` / `run` 或实机渲染。导出脚本是严格按 Ren'Py 8.6 文档语法编写的，并经过生成器单元测试与对导出 ZIP 内容的检查；但正式投产前，请务必把 `samples/rain-letter-renpy.zip` 解压进 Ren'Py 8.x 新建项目并执行一次「检查脚本（Lint）」，如遇到版本差异以实际 Lint 信息为准。新增的 `stage_frontend.rpy`（`label splashscreen`、`renpy.pause(..., hard=True)`、`Preference(...)`、`screen main_menu()` 覆盖、modal 浮层与多套 UI 条件 / 活动 UI 分发）与菜单按钮 SVG 同样**未在 Ren'Py 中实机验证**；E2E 第 23 步只检查编辑器交互与生成文本。**时间轴 UI 切换**的 `default stagelab_active_ui_set`、`$` 赋值、屏幕条件求值与跨舞台 / 读档保持、备用条件回退仅在生成文本 / 预览与单测中验证（E2E 第 26 步）；**真实 Ren'Py 的 screen 重绘时机、存档 / 回滚与 `main_menu` 场景下的活动 UI 行为未实机验证**。**对话界面**启用的 `screen say` / `screen nvl` 覆盖、`use` 与 displayable id（`window` / `what` / `who` / `namebox`）查找、目标工程 `style_prefix` / `gui.rpy` 加载顺序、9-slice 背景与空 `quick_menu` 覆盖同样只在单测 / 生成文本 / 浏览器预览与 E2E 第 27 步中验证，**未在真实 Ren'Py 中 Lint 或实机运行**。**Steam 成就**的 `achievement.register / grant / has / sync`、`config.steam_appid`、`config.start_interact_callbacks`、Steam Support 自动同步与 56×56 图标 / 稀有显示均**未在真实 Ren'Py / Steam 环境验证**；E2E 第 24 步只检查编辑、清单下载与生成文本，App ID `480` 仅作示例，且 StageLab 不调用 Steamworks 管理 API。**Ren'Py 开发对接**的自动化仅使用 fake SDK / fake 工程（`npm run check:renpy`），真实 SDK 的退出码、`--error-code` 支持、Windows 控制台捕获 / 报告文件回退与启动游戏仍待按 [docs/renpy-sdk-integration-guide.md](docs/renpy-sdk-integration-guide.md) 第 6 节验收；Steam 验收清单见 [docs/steam-achievements-guide.md](docs/steam-achievements-guide.md) 第 10 节，菜单验收清单见 [docs/menus-and-splash-guide.md](docs/menus-and-splash-guide.md)。**字体与排版**的 `style` / `Character` 字体参数仅通过单测与 E2E 的生成文本 / 浏览器 FontFace 预览验证；真实 Ren'Py 的字体加载、CJK 字形覆盖与目标工程自定义 `style` 的继承优先级**未实机验证**。

## 项目结构

```text
renpy-stagelab/
├─ index.html
├─ .github/                     # GitHub Actions：CI（类型检查 / 单测 / 文档 / 构建）与 Pages 部署
├─ .gitignore                   # 排除依赖、构建产物、日志、签名密钥与 E2E 临时导出包
├─ .gitattributes / .editorconfig
├─ LICENSE                      # 项目原创代码与素材：MIT
├─ THIRD_PARTY_NOTICES.md       # 运行时 / 开发依赖的许可证与版权声明
├─ AGENTS.md / HANDOFF.md / CLAUDE.md  # AI 协作者操作手册、交接快照与入口
├─ StageLab.bat                 # Windows 一键启动（Node + 本地启动器 + 自动开浏览器）
├─ Writer.bat                   # 局域网模式启动并打开「墨稿」写作 PWA（Android 同 Wi-Fi 使用；禁用终端与 Ren'Py 对接 API）
├─ package.json
├─ vite.config.ts
├─ public/demo/                 # 演示素材源文件（SVG / PNG / WAV）与 manifest.json
├─ public/writer/               # 「墨稿」手机写作 PWA（index.html / app.js / writer.css / manifest / sw / 图标）
├─ src/
│  ├─ main.tsx / App.tsx
│  ├─ store.ts                  # Zustand 状态、撤销栈、自动保存、选择分支、预览控制
│  ├─ types.ts                  # 工程 / 舞台 / 事件 / 变量数据模型
│  ├─ seed.ts                   # 演示工程《雨停之后》与空白工程
│  ├─ seedAssets.generated.ts   # 素材清单（由脚本生成）
│  ├─ styles.css                # 全套视觉样式（含全局 Tooltip 与主题开关）
│  ├─ theme-light.css           # 白天模式（暖色纸张）主题覆盖
│  ├─ components/
│  │  ├─ TopBar.tsx             # 顶部导航（9 页，含对话界面 / 成就）、工程菜单（含字体排版 / 角色 / Ren'Py 对接）、体检、撤销重做、主题、字体与排版图标、日志与终端开关
│  │  ├─ StageWorkspace.tsx     # 舞台工作区、播放时钟、快捷键
│  │  ├─ StageSidebar.tsx       # 舞台列表 / 素材抽屉（可拖拽）
│  │  ├─ PreviewStage.tsx       # 单舞台预览：ADV / NVL / 分支 / FX / Debug HUD / 舞台 UI 按钮与功能预览（成就预览含图标 / 稀有）
│  │  ├─ usePreviewAudio.ts     # 预览 BGM / SFX 同步
│  │  ├─ Timeline.tsx           # 9 轨时间轴：播放头、拖动、裁剪、吸附、缩放、右键快捷菜单、UI 切换
│  │  ├─ Inspector.tsx          # 各事件属性检查器 + 舞台设置 + 代码预览
│  │  ├─ UiEditorView.tsx       # 界面页：功能库、舞台按钮、1920×1080 拖拽缩放预览、参考标准
│  │  ├─ FrontendEditorView.tsx # 开场菜单页：开场 Logo、四类菜单、UI 套件与静态预览
│  │  ├─ DialogueUiView.tsx     # 对话界面页：ADV / NVL 模式、画布元素与快捷按钮、UI 套件与预览 / 检查器
│  │  ├─ AchievementsView.tsx   # 成就页：Steam App ID / 成就库 / 成就列表、成就墙、Steamworks 清单、检查器与图标上传
│  │  ├─ WriterImportDialog.tsx # 导入写作 App 剧稿：预览、新建 / 追加、灵感注释文件
│  │  ├─ ChoiceEditor.tsx       # 分支选项 / 条件 / 变量操作编辑器
│  │  ├─ RouteGraph.tsx         # 路线连线器
│  │  ├─ AssetLibrary.tsx       # 素材库
│  │  ├─ VariableManager.tsx    # 变量管理器
│  │  ├─ ScriptEditorView.tsx   # 脚本页：原文件 / 覆盖 / 手写 / 注释开关
│  │  ├─ CodeEditor.tsx         # CodeMirror 6 + Ren'Py 语法高亮（暗 / 亮两套主题）
│  │  ├─ TooltipLayer.tsx       # 全局自定义 Tooltip：事件委托、延迟显示、视口避让、箭头
│  │  ├─ LogDock.tsx            # 底部「日志与终端」面板：输出筛选、内置 / 系统命令、导出日志
│  │  ├─ ContextMenu.tsx        # 通用右键菜单（Portal、视口避让、键盘导航、危险项）
│  │  ├─ contextMenus.tsx       # 舞台 / 事件右键菜单构建：属性、快速编辑、预制效果与音效
│  │  ├─ QuickEditDialog.tsx    # 对白 / NVL 快速编辑弹窗
│  │  ├─ TypographyModal.tsx    # 字体与排版：TTF / OTF 上传、ADV / NVL 字体、角色字体与颜色
│  │  ├─ ModalShell.tsx         # 共享模态壳（标题 / 关闭 / Esc / 遮罩；ModalHost 与 Ren'Py 对接弹窗共用）
│  │  ├─ RenpyLinkDialog.tsx    # 「Ren'Py 开发对接」弹窗：配置 / 检测、文件夹选择器、同步、Lint、启动、日志
│  │  ├─ ModalHost.tsx          # 帮助（14 步快速上手，含 Steam 成就、字体排版、对话界面与 Ren'Py 对接说明）、角色、字体与排版、导出、新建工程、体检、确认、Toast；挂载 RenpyLinkDialog 与 QuickEditDialog
│  │  └─ common.tsx             # 基础控件
│  └─ lib/
│     ├─ compiler.ts            # 舞台 / 开场 / 菜单 / 可选对话与 NVL → 7 个 Ren'Py 脚本（带原生类型注释）
│     ├─ validator.ts           # 工程体检
│     ├─ preview.ts             # 预览状态推导引擎
│     ├─ lanes.ts               # 时间轴轨道排布
│     ├─ placement.ts           # 素材默认位置、Ren'Py left / center / right 预设与预览位置换算
│     ├─ expr.ts                # 安全 Python 风格条件表达式求值
│     ├─ exporter.ts            # Ren'Py ZIP / README / JSON 导出
│     ├─ assets.ts              # 上传素材：尺寸 / 时长 / 导出路径
│     ├─ fonts.ts               # 字体素材识别 / 引用、浏览器 FontFace 预览、ADV / NVL 字体栈
│     ├─ dialogueUi.ts          # 对话 / NVL screen 命名、几何约束、校验上限、9-slice SVG 与资源路径
│     ├─ factories.ts           # 默认事件 / 舞台 / 变量 / 角色工厂
│     ├─ describe.ts            # 事件标题与类型描述
│     ├─ logger.ts              # 日志环形缓冲、控制台 / 运行时捕获、诊断报告格式化
│     ├─ terminal.ts            # 本地终端后端探测、流式系统命令、停止与服务端日志
│     ├─ ui.ts                  # UI 参考标准、几何夹紧、颜色 / 比例、生成 screen 命名与按钮 SVG 背景
│     ├─ frontend.ts            # 开场 / 菜单 / 多套 UI 的命名、条件与动作集合
│     ├─ steamAchievements.ts   # API 名称推导 / 校验、成就收集、App ID、图标规格、就绪度与 Steamworks 清单
│     ├─ renpyLink.ts           # Ren'Py 对接客户端：配置 / 状态 / 浏览、同步计划与上传、Lint / 启动 / 打开文件夹
│     ├─ writerImport.ts        # .stagewriter.json 校验、简写剧本解析、StageLab 转换计划
│     └─ storage.ts             # IndexedDB 持久化
├─ tests/                       # 14 个 Vitest 文件 / 119 项 + Playwright E2E（30 步）+ 字体夹具
├─ scripts/                     # serve.mjs 本地启动器；generate-version-graph.mjs（SVG 拓扑）；preview-version.mjs（旧版本隔离预览）；其余检查 / 生成脚本
├─ docs/                        # 完整文档集（入口：docs/README.md）；version-graphs/ 为自动生成的 SVG 拓扑图
├─ CHANGELOG.md                 # 变更记录
├─ logs/                        # 运行期生成：server.log 后端摘要日志（已 .gitignore）
├─ samples/                     # 演示工程导出的干净 Ren'Py ZIP（含 STEAM_ACHIEVEMENTS.json）
│                               # （另含 writer-demo.stagewriter.json 写作 App 示例剧稿）
└─ screenshots/                 # 38 张截图（01–22、25–38；23/24 原 APK 截图已移除）与样例导出
```

## GitHub 仓库与发布

本项目已发布到 GitHub：**[OpticalChopping/Ren-Chan-Now](https://github.com/OpticalChopping/Ren-Chan-Now)**（Public，默认分支 `main`，版本 1.0.1，MIT）。本地目录名仍为 `renpy-stagelab/`；`origin` 指向 `https://github.com/OpticalChopping/Ren-Chan-Now.git`。AI 协作者请先读 [AGENTS.md](AGENTS.md) 与 [HANDOFF.md](HANDOFF.md)。

仓库卫生：

- `.gitignore` 排除 `node_modules/`、`dist/`、`.tmp/`、`logs/`、`*.tsbuildinfo`、本地密钥 / 证书（`*.keystore`、`*.jks`、`*.pem`、`*.key`、`.env*`）、旧版本预览工作区 `.versions/`、工程数据备份 `backups/`、E2E 临时导出包 `screenshots/e2e-export.zip` 与本地测试输出；
- `.gitattributes` 统一行尾（`.bat` 保持 CRLF，图片 / 音频 / ZIP / 密钥等标记为二进制）；
- `.github/workflows/ci.yml` 在 push / PR 时运行 `typecheck`、Vitest、文档链接检查与生产构建；
- `.github/workflows/pages.yml` 在 `main` 更新时构建并部署 GitHub Pages（需在仓库 Settings → Pages 将 Source 设为 **GitHub Actions**）；
- `.editorconfig` 统一编码、缩进与行尾。

> **不要提交**：任何签名密钥 / 证书（`*.keystore`、`*.jks`、`*.pem`、`*.key`）、`.env*`、访问令牌、`logs/`、`node_modules/`、`dist/`、`*.tsbuildinfo`。这些已在 `.gitignore` 中；`git status` 中若出现它们，请先停止并检查。`../_archive/renpy-stagelab-apk-2026-12-19` 等本地归档不属于仓库，也不要上传。

### 日常提交与推送

```powershell
# 在 renpy-stagelab/ 目录
git status -sb
git add -A
git status --short          # 确认没有密钥 / 证书 / node_modules / dist / logs 等
git commit -m "feat: 简述本次改动"
git push origin main
```

首次在其他机器克隆：

```powershell
git clone https://github.com/OpticalChopping/Ren-Chan-Now.git
cd Ren-Chan-Now
npm ci
npm run build
npm run preview       # 或双击 StageLab.bat
```

- 认证使用本机 **Git Credential Manager**、Personal Access Token 或 SSH；不要把 token 写进远程 URL、README 或任何提交文件。当前维护者的本地 Git 身份为 `opticalchopping`。
- 如果 `git push` 报 `Repository not found`，先确认仓库名（`Ren-Chan-Now`）与登录账号，再在本人终端完成 GitHub 登录。

### GitHub Pages

进入仓库 **Settings → Pages → Build and deployment**，将 **Source** 设为 **GitHub Actions**。`.github/workflows/pages.yml` 会在每次 `main` 更新后执行 `npm ci && npm run build` 并部署 `dist/`，站点地址预计为：

`https://opticalchopping.github.io/Ren-Chan-Now/`

> 该 Pages 站点是否已启用 / 已部署需在 GitHub 上确认；本地环境只验证了构建产物在仓库子路径下的静态加载。静态站点可以体验舞台编辑、导出、UI / 菜单 / 成就 / 写作 PWA 等浏览器端功能；**没有本地启动器 API**，所以页内终端、本机 Ren'Py SDK 同步 / Lint / 启动与局域网功能不可用，这是预期行为（`/api/session` 404 属正常）。写作 PWA 位于同站 `/writer/`。

### 持续集成（自动）

`.github/workflows/ci.yml` 在每次 push / PR 时运行：

`npm ci` → `npm run typecheck` → `npm test` → `npm run docs:check` → `npm run build`

需要 Chrome 和本地启动器 API 的 E2E / Ren'Py 对接自检不在 CI 中运行，按 [docs/testing-and-acceptance.md](docs/testing-and-acceptance.md) 与 [AGENTS.md](AGENTS.md) 在本地执行。

## 已知边界与后续方向

- **不是 Ren'Py 运行时**：预览是独立实现，用于验证构图、节奏、NVL 混排、分支与变量；它不执行真实 `.rpy` 脚本，也不渲染 Ren'Py 的 `say` / `nvl` 界面。导出的工程要在 Ren'Py 里最终验收。
- **不支持反向导入已有 .rpy 为可视化事件**：脚本页的「手动覆盖」与「手写脚本」是单向的；如果双向同步是刚需，需要一个 Ren'Py 语法树解析器与事件模型映射，这是一个独立的大工程。
- **单段入场动画**：立绘 / UI 支持位置、缩放、旋转、翻转、透明度与单段入场动画；多段 ATL、循环、关键帧运动可直接写进手写脚本，或后续扩展为多段动画编辑器。
- **camera 特效互斥**：Ren'Py 的 camera 同时只应有一个主变换，两个震动 / 推拉 / 模糊重叠会互相覆盖；体检会提示。闪白与黑边使用 screen + timer，不占用 camera。音效走 `sound` 单文件通道，重叠音效建议错开或改用 `audio` 通道。
- **NVL 视觉**：浏览器里的复古 NVL 是预览皮肤；Ren'Py 中最终外观由项目 `gui.rpy` / `screens.rpy` 的 `nvl` 界面决定。导出 README 给出了 `config.nvl_paged_rollback`、`config.empty_window = nvl_show_core` 等可选调整。
- **字体与角色排版**：字体素材仅接受 TTF / OTF（单文件 ≤ 20MB），随 ZIP 写入 `game/fonts/`；浏览器预览使用 FontFace，若字体缺少某些字形会回退到系统字体。导出通过 `stage_characters.rpy` 的 `say_*` / `nvl_*` `style` 与 `Character(..., who_font=..., what_font=..., what_color=...)` 应用，真实加载、CJK 字形覆盖与目标工程自定义 `style` 的优先级**未在本机 Ren'Py 验证**；请在目标工程运行 Lint / 实机确认。旁白默认使用内置 `narrator` / `nvl_narrator`，只有设置独立字体或台词颜色时才会生成 `Character(None, …)`。
- **图层与 `at left/center/right` 摆放**：画面轨道的分层是编辑器显示（每个 `layer:tag` 一条，UI → master zorder → 背景），与现有 show / hide / zorder 编译语义一致；某 tag 中途多次变更 zorder 时轨道只能按最近一次 show 近似固定显示。素材 / 事件的左 / 中 / 右生成 Ren'Py 内建 `at left|center|right`，预览按 1920×1080 与素材记录尺寸近似；真实 Ren'Py 中内联 ATL 与原生锚点的缩放 / 旋转 / 翻转 / 滑入、目标项目重定义这些 transform、以及背景 `at` 的实际外观均**未在本机 Ren'Py 验证**。默认坐标仅用于立绘 / UI 叠加事件；背景素材自定义保持全屏。显式拖放会覆盖素材预设。
- **背景与立绘格式**：演示素材为了体积使用 SVG（无文字、纯路径 / 渐变 / 形状），Ren'Py 8.x 支持 SVG；如果目标平台对 SVG 兼容性有顾虑，可在素材库上传 PNG / WEBP 并替换。演示音频为程序合成的 32kHz 单声道 16-bit WAV。
- **未包含 Ren'Py GUI 文件**：导出不覆盖你的 `options.rpy` / `gui.rpy` / `screens.rpy`；默认对话界面沿用新建项目的 GUI，标签、颜色由 `Character(...)` 决定。启用「对话界面」后，`stage_frontend.rpy` 会追加自己的 `say` / `nvl` 与空 `quick_menu` 覆盖，但样式继承、displayable id 与加载顺序仍以目标工程为准。开始 / 设置 / 游戏进行中 / 暂停菜单由「开场菜单」页生成到 `stage_frontend.rpy`（开始菜单会覆盖 `screen main_menu()`），但 `ShowMenu("save" / "load" / "preferences")` 仍依赖目标项目默认 GUI 的对应 screen；导出不包含 `screens.rpy` 的存档 / 读档 / 原生设置界面。若你的项目分辨率不是 1920×1080，请在新建空白工程后按实际分辨率规划位置（预览画布固定 1920×1080 设计空间，菜单 / 开场 / 对话坐标为 1920×1080 设计像素）。
- **浏览器容量**：上传素材限制单文件 25MB（图像）/ 30MB（音频）/ 20MB（字体），整体工程保存在 IndexedDB；大项目建议用工程 JSON + 素材独立管理或后续接后端存储。
- **路线图**：只编辑 `nextStageId` 与选项目标连线，不直接画舞台内部时间轴；跨舞台跳转目前只有 `jump`（无 `call/return` 子程序）——如果后续需要子程序调用，可增加 `call` 边类型。
- **导出脚本的 Lint 未执行**：见上节说明；包含新增 `stage_frontend.rpy` 的菜单 screen、`Preference(...)` 与 `label splashscreen`。
- **舞台按钮是舞台级，不是时间轴事件**：按钮在整个舞台期间显示、切换舞台时自动替换；不支持在某个时间点出现 / 消失，也不写入 Ren'Py 主菜单（主菜单 / 设置 / 进行中 / 暂停菜单由「开场菜单」页另行生成）。按钮可按 UI 套件分组。成就条件与按钮可见条件使用工程变量；自定义功能需要在你自己的脚本 / 项目中提供 screen、menu 或 label。`stage_ui.rpy`、按钮 SVG、`Frame(...)` 与 `eval` 均按 Ren'Py 8.x 文档生成，但尚未在 Ren'Py SDK 中实机执行 Lint / 点击验证；详见 [docs/ui-editor-guide.md](docs/ui-editor-guide.md)。
- **Steam 成就的边界**：`rare` 只是 StageLab / Steamworks 清单标记，Steam 稀有展示由 Valve 按全球解锁率决定，不能用游戏 API 强制；StageLab 不调用 Steamworks Web / Admin API、不保存凭据、不创建 / 上传 Steamworks 成就与图标；清单 `STEAM_ACHIEVEMENTS.json` 是对照清单而非 Steamworks 官方导入格式（Bulk Import 使用其自己的 CSV + 图标）；API 名称发布后不可修改，改名会与 Steamworks 失配；解锁条件在每次 interaction 开始时求值，解锁后写入本地 persistent 且不撤销；没有成就且无 App ID 的工程不导出清单；App ID 为空时只使用本地成就；`config.steam_appid` 与目标 `options.rpy` 只能保留一处定义；真实 Ren'Py / Steam 同步未在交付环境验证，详见 [docs/steam-achievements-guide.md](docs/steam-achievements-guide.md) 第 10 节。
- **开场 / 菜单 / 多套 UI 的边界**：导出会生成 `stage_frontend.rpy`，其中 `label splashscreen` 只在工程有开场 Logo 时生成；目标工程已有 `label splashscreen` 时必须先删除 / 改名旧 label，否则同名冲突。开始菜单始终覆盖 `screen main_menu()`，UI 中没有“保留 Ren'Py 默认主菜单”的开关，需要时可在脚本页接管 `stage_frontend.rpy` 后移除；目标项目自定义过 `main_menu` 时要处理冲突。游戏进行中 / 暂停菜单没有用来打开的自动按键，要用舞台按钮上的「游戏内菜单入口 / 暂停菜单入口」功能（或目标项目自己的按键绑定）打开；浮层显示时 Esc / 右键会通过生成的 `key "game_menu" action Hide("入口 screen")` 关闭当前浮层，不会打开原生游戏菜单（开始菜单不绑定）。从游戏进行中 / 暂停菜单打开设置会先隐藏当前菜单，关闭设置直接回到游戏；设置里的偏好按钮保持设置打开，其它离开设置的动作为先隐藏设置再执行。浮层为 `modal True` 且不自动暂停 BGM / 音效。新游戏默认使用第一套 UI，时间轴「UI切换」点改变活动套件并持续到下一个切换点；`stagelab_active_ui_set` 随存档 / 回滚保存；备用条件引用变量必须已在「变量」页声明。「舞台」页预览按活动 UI 过滤舞台按钮，但不渲染真实菜单，编辑器菜单预览始终画出全部按钮。`stage_frontend.rpy` 的 screen / action（含 `key "game_menu"`）、菜单按钮 9-slice SVG、活动 UI 的 screen 重绘 / 读档行为与备用条件均**尚未在 Ren'Py SDK 中实机 Lint / 运行**；详见 [docs/menus-and-splash-guide.md](docs/menus-and-splash-guide.md)。
- **本机 Ren'Py 开发对接的边界**：只在本机启动器（`StageLab.bat` / `npm run preview` / `npm run launch`）下可用，静态托管、`npm run dev`、`npm run preview:vite` 与局域网模式（`--lan` / `Writer.bat`）不可用；可用 `STAGELAB_DISABLE_RENPY=1` / `STAGELAB_DISABLE_TERMINAL=1` 关闭。配置 `~/.stagelab/renpy-link.json` 是**按 OS 用户全局**的，不会随 StageLab 工程 / 工程 JSON 切换或同步；目标工程 `screens.rpy` / `options.rpy` / `gui.rpy` 永不覆盖，`script.rpy` 会被覆盖（默认备份）；不删除目标工程其它文件、不清理旧文件，也不写 `RENPY_EXPORT_README.md` / `STEAM_ACHIEVEMENTS.json`（同步只写 `game/` 的脚本 / SVG / 素材）。没有文件监视 / 热重载，也没有同步回滚（只能从 `.stagelab-backup/` 手动恢复）；Lint 报告路径固定为配置目录 `last-lint.txt`；已启动的游戏是 detached 进程，服务端不跟踪 / 不终止，也没有自动关闭旧游戏窗口。**真实 Ren'Py SDK 尚未验证**：自动化只使用 fake SDK / fake 工程（`check:renpy`），真实 `lint --error-code` 的退出码与报告、Windows `renpy.exe` 的控制台捕获 / 报告文件回退、`run` 启动等按 [docs/renpy-sdk-integration-guide.md](docs/renpy-sdk-integration-guide.md) 第 6 节验收。
- **墨稿写作 PWA**：手机端只支持「墨稿」PWA（`/writer/`）与 `Writer.bat` 局域网网页方式；独立 Android APK 已停止构建 / 分发。PWA 数据保存在浏览器 `localStorage`（键 `stagelab-writer.v1`），不会上传到服务器；`Writer.bat` 局域网模式只提供静态页面且禁用终端 API，HTTPS 部署可离线安装，局域网 HTTP 地址不能安装离线 PWA。清理站点数据、更换域名 / 设备或卸载 PWA 前请先导出备份；写作格式只含场景 / 旁白 / 对白 / 选项 / 跳转，不含 NVL、变量与素材；导入后的占位背景、角色与 `writer_notes.rpy` 请在 StageLab 中检查。`window.StageWriter` 原生桥接仅作为旧 APK 的遗留兼容代码保留在 `public/writer/app.js`，不再宣传或提供 APK 产品。详见 [docs/writer-app-guide.md](docs/writer-app-guide.md)。
- **终端与日志是开发辅助**：页面内终端在本地启动器下会以当前用户权限执行系统命令；日志保存在页面内存（刷新清空）与 `logs/server.log` 摘要中，可能包含命令参数等敏感信息。浏览器端没有终端后端时（`npm run dev` / `npm run preview:vite` / 普通静态服务器）自动退化为仅内置命令。详见 [docs/launcher-and-terminal.md](docs/launcher-and-terminal.md)。

## 演示素材与脚本再生成

演示素材全部为**原创、程序化生成**，不包含任何第三方受版权保护的图片或音乐：

- `scripts/gen_backgrounds.py`：4 张 1920×1080 SVG 背景（黄昏教室 / 天台夜色 / 雨夜长街 / 晨光校门）；
- `scripts/gen_sprites.py`：6 个 800×1200 透明立绘（雫 normal/smile/sad、明里 normal/smile/surprised）；
- `scripts/gen_audio.py`：2 首 BGM 循环 + 4 个音效（纯 Python 合成 16-bit WAV）；
- `scripts/gen_demo_assets.py`：Pillow 生成 4 张 UI PNG（章节卡 / 地点标签），并汇总为 `public/demo/manifest.json` 与 `src/seedAssets.generated.ts`。

```bash
cd scripts
python gen_demo_assets.py
```

要求 Python 3.10+，安装 Pillow，Windows 下使用了系统自带的 `NotoSansSC-VF.ttf` / `NotoSerifSC-VF.ttf` / 微软雅黑；其他系统可修改脚本中的字体路径或跳过 UI 卡片生成。生成后会重写 `src/seedAssets.generated.ts` 与 `public/demo/`。

## 许可证

本项目的**原创源代码、文档与原创演示素材**采用 [MIT License](LICENSE)。你可以自由使用、修改、分发与再发布本项目，包括用于商业项目，但需在副本或重要部分中保留版权声明与许可文本。

Web 编辑器运行时使用的第三方开源组件（React、CodeMirror、Lucide、JSZip、idb-keyval、zustand、clsx 等）及开发工具仍适用各自许可证；完整清单、版权声明与许可证全文见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

说明：

- 通过 StageLab 导出的 Ren'Py 工程与其中的用户创作内容（剧本、角色、素材等）归用户所有，不受本项目 MIT 许可证的强制约束；
- Ren'Py 引擎、Steam / Steamworks 等第三方平台与工具适用其各自的许可与条款，本项目不包含这些组件；
- 演示工程素材为程序化原创生成，不含第三方受版权保护的图片、音乐或录音；界面使用的系统字体不随仓库分发。`tests/fixtures/e2e-adv-sans.otf` 与 `tests/fixtures/e2e-nvl-serif.otf` 是仅用于 E2E 字体上传测试的 Noto Sans / Serif SC 子集，按 SIL OFL 1.1 分发（许可全文见 `tests/fixtures/OFL-NotoCJK.txt` 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。

---

**Ren-Chan-Now!** · 用导演的方式写视觉小说。  
生成脚本中的注释规范：`# [Ren'Py原生功能 | 语句] 作用说明`。  
