# API 与模块参考

> 读者：在 StageLab 上写扩展、脚本或测试的开发者。  
> 函数与 Action 名称以当前源码为准；数据字段见 [data-and-script-reference.md](data-and-script-reference.md)。

## 1. 入口与全局

| 模块 | 说明 |
|---|---|
| `src/main.tsx` | 读取 `localStorage['stagelab.theme']` 并在首帧前设置 `document.documentElement.dataset.theme`；引入 `styles.css` 与 `theme-light.css`；在 `createRoot` 前调用 `installRuntimeLogging()`；挂载 `<App />` |
| `src/App.tsx` | 启动 `hydrate()`；同步主题到 DOM；字体素材签名变化时调用 `ensureProjectFontsLoaded` 注册浏览器 FontFace；弹窗 / 确认框 / 快速编辑打开时暂停预览；全局快捷键（撤销 / 重做 / `Ctrl+反引号` 日志面板 / Esc 关闭确认、弹窗与日志面板；Help 自行处理）；按 `activeTab` 切换 9 个页面（含 `FrontendEditorView`、`DialogueUiView`、`AchievementsView`）；挂载 `ModalHost`、`LogDock` 与 `TooltipLayer`；加载态显示 `.app-loading` |
| `index.html` | 标题 `Ren'Py StageLab · 可视化舞台编辑器`；内联主题预设脚本；`meta[name=theme-color]`；favicon |

`AppTab = 'stage' | 'routes' | 'ui' | 'frontend' | 'dialogue' | 'achievements' | 'assets' | 'variables' | 'scripts'`（`frontend` = 顶部「开场菜单」页，`dialogue` = 第 5 个「对话界面」页，`achievements` = 第 6 个「成就」页）。

## 2. Store（`src/store.ts`）

### 2.1 状态字段

工程数据（持久化到 IndexedDB）：`project: Project`（含 `uiSets`、`dialogueUi: { enabled }`、`opening`、带 `uiSetId` 的 `uiButtons`、`typography: { advFontId, nvlFontId }`，以及可选 `steam: { appId }` 与成就的 `steamApiName / rare / iconAssetId`；角色含可选 `textColor` / `fontId`，素材 `kind` 可为 `'font'`）、`saveStatus: 'saved' | 'saving' | 'error'`、`hydrated: boolean`。

历史：`past: Project[]`、`future: Project[]`、`lastMergeKey`、`lastMergeAt`（各最多 25 条）。

界面 / 预览：`activeTab`、`selectedStageId`、`selectedEventId`、`selectedFeatureId`、`selectedUiButtonId`、`selectedUiSetId`（界面页 / 开场菜单页 / 对话界面页共享的当前编辑 UI 套件）、`stageSidebarTab: 'stages' | 'assets'`、`playhead`、`playing`、`loop`、`playbackRate`、`previewVolume`、`muted`、`debugMode`、`showGuides`、`timelineZoom`（Store 限 8–80，工具栏滑杆 10–64，默认 24）、`snap`、`snapStep`（默认 0.1）、`previewVarsBase: VarState | null`、`previewVarsStageId: string | null`、`previewUiSetBase: string | null`、`selectedAssetId`、`assetFilter: AssetKind | 'all'`、`assetSearch`、`selectedVariableId`、`selectedScriptFile`、`scriptAnnotations`、`theme: 'dark' | 'light'`、`logPanelOpen`、`modal: ModalType | null`、`quickEditEventId: string | null`、`confirm: ConfirmState | null`、`toast: ToastState | null`。

`ModalType = 'help' | 'export' | 'new-project' | 'characters' | 'typography' | 'shortcuts' | 'lint' | 'renpy-link'`（`shortcuts` 为兼容保留，实际快捷键在 Help 的 tab 中；`typography` 打开「字体与排版」；`renpy-link` 打开「Ren'Py 开发对接」弹窗）。`quickEditEventId` 与 modal 相互独立，对应「快速编辑对白 / NVL」弹窗。`ConfirmState` 包含 `title / message / confirmLabel / cancelLabel? / danger? / onConfirm()`。

Ren'Py 开发对接没有新增 Store Action：SDK / 工程配置保存在本机 `~/.stagelab/renpy-link.json`，同步 / Lint / 启动日志、是否开启素材 / 备份 / 注释等都是 `RenpyLinkDialog` 的本地状态；`scriptAnnotations` 只作为弹窗打开时「脚本包含中文类型注释」开关的初始值。`ModalHost` 挂载 `RenpyLinkDialog` 并新增 `renpy-link` 分支。

### 2.2 Action 一览

**生命周期与工程**

| Action | 说明 |
|---|---|
| `hydrate()` | 从 IndexedDB 加载工程或演示工程；重置 UI 选择；首次无存档时保存 |
| `mutate(fn, opts?)` | 克隆工程、应用修改、入撤销栈、调度保存；`opts.history === false` 不入栈；`opts.mergeKey` 1 秒内合并连续修改 |
| `checkpoint()` | 把当前工程记入历史（用于拖拽开始） |
| `commitTransient()` | 瞬态拖拽结束后调度保存 |
| `patchEventTransient(eventId, patch)` / `patchStageTransient(id, patch)` | 直接改当前工程而不入栈（拖拽 / 滑杆的临时更新） |
| `undo()` / `redo()` | 撤销 / 重做，最多 25 步；停止播放并校正播放头 / 选中项 |
| `insertAssetAt(assetId, { start?, x?, y? })` | 素材 → 当前舞台（背景直接设舞台背景；立绘 / UI / 音频生成事件并选中；字体素材打开「字体与排版」并 Toast 说明，不创建事件） |
| `setProjectMeta(patch)` | 修改 `name / subtitle / author / nvlRetro`（mergeKey: project-meta） |
| `setSteamAppId(appId)` | 写入 `project.steam = { appId: appId.trim() }`（mergeKey `steam-app-id`；页面输入框自行只保留数字；空 = 本地成就；旧工程 / 非法值由校验器 / 页面提示） |
| `setTypography(patch)` | 合并 `project.typography = { advFontId, nvlFontId }`（mergeKey `typography`）；UI 传字符串 id 或 `null` |
| `importProjectObject(raw)` | 校验并替换工程；返回 `{ ok, error? }`；旧工程缺少的 `uiSets` / `dialogueUi` / `opening` / `steam` 与成就 Steam 字段由 `sanitizeImportedProject` 补齐（API 名称按 id 推导、默认 `rare: false` / `iconAssetId: null` / `appId: ''`；每套 UI 缺 `dialogue` / `nvl` 时补默认几何 / 默认快捷按钮），旧舞台按钮归入默认套件 |
| `applyWriterImport(plan)` | 应用 `planWriterImport` 的计划：替换工程、重置历史、`activeTab: 'stage'`、选中首个导入舞台 / 自动保存；写入 `source: 'writer'` 日志 |
| `newProject(kind, name?)` | `'demo'` 载入《雨停之后》，`'blank'` 创建空白工程 |

**导航与选择**

`setActiveTab(tab)`、`selectStage(id, { keepVars? })`（同时清除 `selectedUiButtonId`）、`openStageFromGraph(id)`、`selectEvent(id | null)`、`selectFeature(id | null)`、`selectUiButton(id | null)`、`selectUiSet(id)`（同时清除 `selectedUiButtonId`；不存在的 id 忽略）、`setStageSidebarTab(tab)`。

**功能与 UI 按钮**

| Action | 说明 |
|---|---|
| `addFeature(kind)` | 新建功能（`achievements` / `save` / `load` / `preferences` / `settings_menu` / `ingame_menu` / `pause_menu` / `custom`）；默认值由 `makeFeature` 生成；选中新功能并 Toast；返回 id |
| `updateFeature(id, patch, opts?)` | 更新功能（含 `achievements` 数组整体替换）；`updatedAt` 刷新；默认 mergeKey `feature:<id>:<字段>` |
| `deleteFeature(id)` | 删除功能，同时移除引用它的舞台按钮（`uiButtons`）与菜单按钮（`uiSets[*].menus[*].buttons` 中 `action === 'feature'` 且 `featureId` 匹配者）；清理选中项；可撤销 |
| `addUiButton(featureId, stageId?)` | 创建按钮并加入指定舞台（默认当前舞台），归属于当前选中的 UI 套件（`selectedUiSetId`，无效时回退默认套件）；自动错开纵向位置、选中按钮并 Toast；无效功能 / 舞台返回 null 并 Toast 错误 |
| `updateUiButton(id, patch, opts?)` | 更新按钮字段；`updatedAt` 刷新；默认 mergeKey `uibtn:<id>:<字段>`；拖动 / 缩放用 `{ history: false }` |
| `deleteUiButton(id)` | 删除按钮并清理选中项；可撤销 |

`deleteStage` 会移除该舞台的按钮；`duplicateStage` 会复制属于它的按钮（新 id / 名称去重）；`features` / `uiButtons` 随 `sanitizeImportedProject` 补齐（缺失 → `[]`）。

**开场、菜单与多套 UI**

| Action | 说明 |
|---|---|
| `selectUiSet(id)` | 切换当前 UI 套件（界面页 / 开场菜单页 / 对话界面页共享）并清除按钮选中 |
| `addUiSet() → id` | 以默认套件的四类菜单与菜单按钮为模板（克隆、菜单 / 按钮新 id），并克隆对话 / NVL 配置且重新生成快捷按钮 id；名称「路线 / DLC UI」去重、slug `set_2` / `set_3`……、备用条件为空、不复制舞台按钮；选中新套件并 Toast，提示可用时间轴「UI切换」点启用 |
| `duplicateUiSet(id) → id` | 复制指定套件的四类菜单、菜单按钮与对话 / NVL 配置（快捷按钮新 id）；slug 新分配、名称加「副本」、条件清空、不复制舞台按钮；选中副本 |
| `updateUiSet(id, patch)` | 更新 `name` / `description` / `condition`；默认套件的 `condition` 更新会被忽略；mergeKey `uiset:<id>:<字段>` |
| `deleteUiSet(id)` | 默认套件拒绝并 Toast；否则删除该套件及其舞台按钮，并把所有引用它的 `ui_switch` 事件目标改为默认套件（Toast 报告数量），选中回到默认套件；可撤销 |
| `moveUiSet(id, dir)` | 上移 / 下移非默认套件以调整备用条件优先级与切换点默认插入目标；默认套件固定在第 1 位 |
| `addStudioLogo() → id` | 新建开场 Logo（默认标题 `Studio`、时长 2.4s、淡入 0.5s、允许跳过、提示「点击继续」）；追加到序列末尾并 Toast |
| `updateStudioLogo(id, patch)` | 更新 Logo 字段；`duration` 经 `logoDuration` 夹在 0.4–30 秒、`fade` 经 `logoFade` 夹在 0–5 秒；mergeKey `logo:<id>:<字段>` |
| `deleteStudioLogo(id)` | 从开场序列移除 Logo（可撤销） |
| `moveStudioLogo(id, dir)` | 调整 Logo 在序列中的顺序 |
| `updateMenuScreen(setId, kind, patch)` | 更新某套 UI 的某类菜单画面字段（不含 `id` / `kind` / `buttons`）；刷新菜单与套件的 `updatedAt`；mergeKey `menu:<setId>:<kind>:<字段>` |
| `addMenuButton(setId, kind) → id \| null` | 在菜单末尾添加按钮（默认动作：开始菜单 `start`；其它 `close_menu`；文案 / 尺寸 / 位置由 `makeMenuButton` 生成）；Toast 并返回 id；套件不存在返回 null |
| `duplicateMenuButton(setId, kind, buttonId) → id \| null` | 复制按钮（新 id、名称加副本、位置 +0.03 / +0.04 并夹紧） |
| `updateMenuButton(setId, kind, buttonId, patch, opts?)` | 更新菜单按钮；默认 mergeKey `menubtn:<buttonId>:<字段>`；拖动 / 缩放用 `{ history: false }` |
| `deleteMenuButton(setId, kind, buttonId)` | 删除菜单按钮（可撤销） |

**对话 / NVL 界面**

| Action | 说明 |
|---|---|
| `setDialogueUiEnabled(enabled)` | 设置 `project.dialogueUi.enabled` 并 Toast（启用会提示覆盖 `say` / `nvl`） |
| `updateDialoguePanel(setId, mode, part, patch, opts?)` | 更新指定套件的对话框 / 名牌 / NVL 窗口；数值经 `clampDialogue*` 夹紧；`part` 为 `'window' \| 'namebox'`；`dialogue` 模式的 `namebox` 才能启用 / 关闭名牌；支持 `{ history: false }` 与 mergeKey |
| `updateDialogueNvlSettings(setId, patch, opts?)` | 更新 NVL 配置（目前为 `lineSpacing`，0–80） |
| `addDialogueButton(setId, mode) → id \| null` | 追加一个快捷按钮（优先使用当前模式尚未使用的下一个动作；ADV 默认 y=64%、NVL 默认 y=91%，文案 / 样式取默认）；返回 id，由组件选中 |
| `duplicateDialogueButton(setId, mode, buttonId) → id \| null` | 复制按钮（新 id、文案加「副本」、位置 +0.03 / +0.04 并夹紧）；返回 id，由组件选中 |
| `updateDialogueButton(setId, mode, buttonId, patch, opts?)` | 更新按钮（文案 / 动作 / 位置 / 尺寸 / 颜色 / 描边 / 圆角 / 字号）；默认 mergeKey 含按钮 id 与字段名 |
| `deleteDialogueButton(setId, mode, buttonId)` | 删除按钮并 Toast（可撤销） |

**预览**

`play()`、`pause()`、`togglePlay()`、`tick(deltaSeconds)`、`seek(t, { pause?: boolean })`（默认暂停）、`restartPreview()`、`setPlaybackRate(rate)`、`setLoop(loop)`、`setPreviewVolume(volume)`、`setMuted(muted)`、`toggleDebug()`、`toggleGuides()`、`setTimelineZoom(zoom)`、`setSnap(on)`、`setSnapStep(step)`、`chooseOption(choiceEventId, optionId)`。

**舞台**

`addStage({ name?, backgroundAssetId?, graph?, open? }) → id`、`duplicateStage(id)`、`deleteStage(id)`、`updateStage(id, patch, opts?)`、`setStartStage(id)`、`connectStages(fromId, toId | null)`、`updateStageGraph(id, { x, y })`。

**事件**

`insertEvent(kind, start?)`、`updateEvent(eventId, patch, opts?)`、`removeEvent(eventId)`、`duplicateEvent(eventId)`（起点 +0.5s；choice 选项重新生成 id）。快捷动作：`insertPresetEffect(effect, start, preset?) → id | null`、`insertPresetSfx(assetId, start) → id | null` 在指定时间追加预设效果 / SFX 事件、选中并 Toast；`openQuickEdit(eventId)` / `closeQuickEdit()` 控制快速编辑弹窗并设置 `selectedEventId`。

`InsertKind = 'dialogue' | 'nvl' | 'sprite' | 'ui' | 'effect' | 'bgm' | 'sfx' | 'choice' | 'variable' | 'hide' | 'background'`。

**素材**

`addAsset(asset)`、`addAssets(assets, warnings?)`、`updateAsset(id, patch, opts?)`、`deleteAsset(id)`、`setAssetFilter(kind | 'all')`、`setAssetSearch(text)`、`selectAsset(id | null)`。

**变量**

`addVariable()`、`updateVariable(id, patch, opts?)`、`deleteVariable(id)`、`selectVariable(id | null)`。

**角色**

`addCharacter(kind)`、`updateCharacter(id, patch, opts?)`、`renameCharacter(oldId, newId) → { ok, error? }`、`deleteCharacter(id)`。

**脚本**

`setSelectedScriptFile(name)`、`setScriptAnnotations(value)`、`setScriptOverride(name, content)`、`resetScriptOverride(name)`、`addCustomFile(name, content?) → { ok, error? }`、`importScriptFile(fileName, content) → { ok, error? }`、`updateCustomFile(id, content)`、`deleteCustomFile(id)`。

**主题与 UI 反馈**

`setTheme('dark' | 'light')`、`toggleTheme()`、`setLogPanelOpen(open)`、`toggleLogPanel()`、`openModal(type)`（含 `'typography'`）、`closeModal()`、`askConfirm(confirm)`、`closeConfirm()`、`showToast(message, kind?)`、`dismissToast(id)`。

> `showToast` 会同时写入日志（error → error、info → info、success → debug，source 为 `app`）；`hydrate()` 记录加载结果；自动保存失败会写入 error 日志。日志本身不进入工程 JSON / IndexedDB。

> `mutate` 内部使用 `structuredClone`，所以传给 `fn` 的草稿可以自由修改；不要在 `fn` 外持有草稿引用。多数更新通过 `updateEvent` 的默认 `mergeKey`（事件 ID + 修改字段名）合并 1 秒内的连续输入。

### 2.3 派生工具

`useApp.getState()` 用于事件处理器 / 非 React 上下文读取最新状态；`useApp(selector)` 是组件订阅方式。`getEffectiveDefaultFile(project)` 目前返回 `script.rpy`（若不在生成列表中则返回第一个手写文件 / `script.rpy`）。

## 3. 领域库（`src/lib`）

### 3.1 `types.ts`

全部数据结构与标签常量：`KIND_LABEL`、`CATEGORY_LABEL`、`EVENT_LABEL`、`EFFECT_LABEL`、`ENTRANCE_LABEL`、`TRANSITION_LABEL`、`FEATURE_KIND_LABEL`、`CUSTOM_ACTION_LABEL`，以及 `MenuKind`、`MenuActionType`、`UiSetDef`、`MenuScreenDef`、`MenuButtonDef`、`DialogueUiMode`、`DialogueUiDef`、`DialogueNameboxDef`、`DialogueUiButtonDef`、`DialogueQuickAction`、`NvlUiDef`、`DialogueUiSettings`、`OpeningConfig`、`StudioLogoDef`、`AchievementDef`、`SteamSettings`；`AppTab` 新增 `'dialogue'`。完整字段见 [data-and-script-reference.md](data-and-script-reference.md)、[ui-editor-guide.md](ui-editor-guide.md#10-对话与-nvl-界面页)、[menus-and-splash-guide.md](menus-and-splash-guide.md) 与 [steam-achievements-guide.md](steam-achievements-guide.md)。

### 3.2 `compiler.ts`

```ts
interface CompileOptions { annotations?: boolean } // 默认 true
interface CompiledFile { name: string; content: string; generated: boolean; overridden?: boolean }
interface CompiledProject { files: Record<string, string>; order: string[] }

compileProject(project, options?): CompiledProject
getEffectiveScriptFiles(project, options?): CompiledFile[]
getGeneratedUiAssets(project): Array<{ path: string; content: string }>
getGeneratedFrontendAssets(project): Array<{ path: string; content: string }>
compileSingleEvent(project, stage, event, options?): string
computeStageLength(stage): number
eventEnd(event): number
labelOfStage(stage): string
escapeDialogue(text): string
pyString(value): string
pyValue(value, type?): string
pyInitial(variable): string
fmt(n, digits=3): string; fmtFixed(n, digits=2): string; pyBool(v): string
markAnnotation(text): string         // "# [Ren'Py原生功能 | text]"
RENPY_NOTE_TAG = "[Ren'Py原生功能"
GENERATED_FILE_NAMES = ['script.rpy','stage_characters.rpy','stage_variables.rpy','stage_transforms.rpy','stage_effects.rpy','stage_ui.rpy','stage_frontend.rpy']
getAsset / getCharacter / getVariable / getStage(project, id): 查找或 undefined
stageEventSort(a, b): 按 start 升序（同值返回 0，保持稳定）
```

- `compileProject` 的返回内容始终包含 7 个生成文件；`annotations: false` 会去注释（见架构文档）。`stage_ui.rpy` 由成就功能、Steam 成就元数据与有效按钮生成（含 `usesUiSwitchingState` 时的 `default stagelab_active_ui_set`、`define config.steam_appid`（合法非空 App ID）、成就 screen / 数据、`achievement.register / grant / sync` 注册与自动解锁回调、多套 UI 时的套件 screen 与舞台级分发器）；`stage_frontend.rpy` 由 `generateFrontend` = 开场 `generateSplash` + 菜单 `generateMenus` + 可选 `generateDialogueUi` 生成（内部函数，未导出）。无 Logo 时不生成 `label splashscreen`；无默认套件时不生成菜单；`dialogueUi.enabled` 为 false 时不生成任何对话 / NVL 代码。按钮的可见条件 / 自定义目标不合法时该按钮会在编译时跳过（体检报错），`getGeneratedUiAssets` 同样只为有效按钮生成 SVG。`generateDialogueUi` 按每套 UI 生成 say / nvl 内容 screen 与 transform、原生入口 `screen say` / `screen nvl`（多套 UI 按活动 UI 分发）与空 `quick_menu`；动作映射由 `dialogueUi.ts` 的 `dialogueQuickActionExpression` 提供。Steam 生成代码细节见 [steam-achievements-guide.md](steam-achievements-guide.md) 与 [architecture.md](architecture.md) §21。
- `compileSingleEvent` 给检查器代码预览；返回行之间用 `\n`。
- `getEffectiveScriptFiles` 顺序：7 个生成文件（覆盖优先）→ `customFiles`（跳过与生成文件同名者）；`generated: true` + `overridden` 标识生成 / 覆盖状态。
- `getGeneratedUiAssets` 返回舞台按钮的 `ui/generated/stagelab_button_*_{idle,hover}.svg`；`getGeneratedFrontendAssets` 返回菜单按钮的同格式资源（按 UI 套件 → 菜单类型 → 有效按钮遍历），启用对话界面时再返回无图片背景的窗口 / 名牌 SVG 与每个快捷按钮的 idle / hover SVG（`stagelab_dialogue_*`）；导出器负责写入 ZIP，测试共用。

### 3.3 `preview.ts`

```ts
type VarState = Record<string, string | number | boolean>
initialVars(project): VarState
applyVarOp(current, op, value, currentType?): string | number | boolean
applyVarAction(project, vars, variableId, op, value): VarState   // 返回新对象
computeVarsAt(project, stage, time, base?): VarState
clamp01(v): number
transitionDuration(name): number
nvlLineTiming(event, elapsed): { visibleCount; starts; gap }
getPreviewState(project, stage, time, varsBase?, uiSetBase?): PreviewState
nextChoiceAfter(stage, time): ChoiceEvent | null
activeCueSummary(state): string[]
conditionScope(vars): Record<string, ExprValue>
```

`PreviewState` 字段：`stageId`、`time`、`activeUiSetId`、`background`、`elements`、`dialogue?`、`nvl?`、`choice?`、`effects`、`bgm?`、`sfx[]`、`variables`。`activeUiSetId` 由 `uiSetAtTime` 从第一套 / 基底开始重放 `ui_switch`；`PreviewPanel` 用同一 helper 显示活动 UI 徽标。元素 / 背景 / 特效 / 音频接口字段与事件字段同名或为其插值版本，详见源码类型定义。

`PreviewElement` 额外包含 `baseX / baseY`（入场动画目标；素材预设时按原生底对齐算出）与 `positionPreset`；`positionPreset` 时拖拽起点取 `baseX / baseY`。背景素材设置 `positionPreset` 时，预览按原始尺寸与底部对齐近似定位；无预设保持全屏近似。

### 3.4 `lanes.ts`

```ts
TL_LABEL_WIDTH = 108; TL_ROW_HEIGHT = 25; TL_RULER_HEIGHT = 28
buildTimelineLanes(project, stage, stageEnd, pps): TimelineLane[]
timelineDisplayLength(stage): number
upcomingEventTitle(project, e): string
```

`TimelineClip`：`key`、`event`、`start`、`end`、`row`、`minPx`、`resizable`、`minDuration`、`kind`、`label`、`title`、`isMarker`、`derived?`、`trackId?`、`locked?`。`TimelineLane`：`id`、`label`、`tone`、`rows`、`height`、`clips`、`tracks?`、`hint?`。`TimelineVisualTrack`：`id / kind / label / zorder / row / rows`。

当前固定 9 条轨道：`dialogue / nvl / visual / ui-switch / effect / bgm / sfx / choice / variable`；`ui_switch` 使用 `kind: 'is-ui-switch'` 的标记片段，标签为 `UI → 套件名`。

`visual` 轨道由 `buildVisualLane()` 按图层生成：UI 层 → master 层（各按 zorder 降序）→ 舞台主背景底部。主背景片段 `locked: true`（合成事件 id `__stage_background__:<stageId>`），点击只打开舞台设置；`background` 事件从切换点延伸至下次切换 / 舞台结束。`TimelineLane.tracks` 给出每层的 id / zorder / 起始行 / 行数。

### 3.5 `validator.ts`

```ts
isValidIdentifier(name): boolean   // 标识符格式 + 内置关键字表
validateProject(project): LintIssue[]
```

`LintIssue = { id, severity: 'error'|'warning'|'info', code, message, stageId?, eventId?, file? }`。`validateProject` 无副作用；结果按 error → warning → info 排序。规则见 [data-and-script-reference.md](data-and-script-reference.md#体检规则validator)；UI 套件 / 菜单 / 开场 Logo / `uiSetId` 检查见 [menus-and-splash-guide.md](menus-and-splash-guide.md) 的「校验与排错」。Steam 相关新增：`steam-app-id`、`achievement-steam-name`、`achievement-steam-name-style`、`achievement-steam-name-duplicate`、`achievement-id-duplicate`、`achievement-icon`、`achievement-icon-size`（图标非正方形 / <64 为 warning，256 推荐 / 512 等为 info）；未设置图标、空 App ID、仅描述为空与标题重名只作为页面就绪度提示，不进入校验器；演示工程仍 0 error / 0 warning。

### 3.6 `expr.ts`

```ts
type ExprValue = number | string | boolean | null | undefined
evaluateExpression(expr, scope?): { ok: boolean; value?; error? }
evaluateCondition(expr, scope?): boolean   // 空条件 true；解析失败 false
validateExpression(expr, scope?): { ok; error? }
```

只解析，不执行代码；支持范围见 [data-and-script-reference.md](data-and-script-reference.md#条件表达式expr)。

### 3.7 `exporter.ts`

```ts
type AssetBlobLoader = (asset: Asset) => Promise<Blob>
safeFileName(name): string
resolveAssetUrl(url): string
fetchAssetBlob(asset): Promise<Blob>
buildExportReadme(project): string           // RENPY_EXPORT_README.md
buildRenpyZip(project, { annotations?, fileName?, loader? }): Promise<{ blob, fileName, files: string[] }>
downloadBlob(blob, fileName): void
downloadText(text, fileName, mime?): void
serializeProject(project): string
```

- `fetchAssetBlob` 对 `data:` / `blob:` / `http(s):` 直接 fetch，其他 URL 按当前页面解析；失败抛中文错误。
- `buildRenpyZip` 的 `loader` 可替换（测试 / 自定义素材源）；默认 `fetchAssetBlob`。
- 文件名默认 `<safeFileName(project.name)>_renpy_<ISO 日期>.zip`。
- 开场 / 菜单 / 对话界面：ZIP 写入 `stage_frontend.rpy`（经生成文件集合）与 `getGeneratedFrontendAssets` 的菜单按钮及可选对话窗口 / 快捷按钮 SVG；`buildExportReadme` 增加开场 / 菜单 / 多套 UI 的能力对照行、目录项与注意事项（`label splashscreen` 冲突、`main_menu` 覆盖、`Preference(...)`、多套 UI 活动分发与备用条件），以及可选对话 / NVL 界面的能力行与 `.rpy` / SVG 说明。
- Steam 成就：`buildExportReadme` 在有成就或合法 App ID 时增加「Steam 成就对接」一节（App ID / `options.rpy` 冲突、运行时机制、Steam Support / Steam 启动、图标 / 稀有 / 条件说明、全部成就表与映射表行、未验证声明）；`buildRenpyZip` 在 `achievementEntries.length || manifest.appId`（有 ≥1 个成就或 App ID 非空）时在 ZIP 根目录写 `STEAM_ACHIEVEMENTS.json`；无成就且无 App ID 不写；直接 Ren'Py 同步不复制该清单 / README。清单字段与真实 Steam 限制见 [steam-achievements-guide.md](steam-achievements-guide.md)。

### 3.8 `assets.ts`

```ts
extensionOf(name): string; baseNameOf(name): string
isImageKind(kind): boolean
inferAssetKind(file): AssetKind
createAssetFromFile(file, requestedKind: AssetKind | 'auto', project): Promise<{ asset, warning? }>
```

校验扩展名、MIME、大小；读取 data URL、图片宽高、音频时长；`uniqueAssetFileName` 生成去重路径；失败抛中文 `Error`。图片格式 `png/jpg/jpeg/webp/avif/svg`；音频 `wav/mp3/ogg/opus/flac`；字体 `ttf/otf`（`FONT_EXT`，上限 20MB，不做二进制解析）。`inferAssetKind` 对 `.ttf` / `.otf` 返回 `'font'`。

### 3.9 `factories.ts`

```ts
uid(prefix?): string
slugAscii(input, fallback?): string
pythonTag(input, fallback?): string
uniqueValue(base, taken): string
uniqueStageLabel / uniqueStageName / uniqueVariableName / uniqueCharacterId / uniqueAssetFileName
createEventOfType(project, stage, kind, startRaw): { event, message? }   // 可能抛错（缺素材 / 角色 / 变量）
createEventForAsset(project, stage, asset, startRaw, pos?): { event, message? }
QUICK_EFFECT_PRESETS: Array<{ effect, label, detail, duration, intensity }>
createPresetEffectEvent(effect, startRaw, preset?): EffectEvent
createPresetSfxEvent(project, assetId, startRaw): AudioEvent | null
makeStage(project, opts?): Stage
makeChoiceOption(text?): ChoiceOption
makeVariable(project): VariableDef
makeCharacter(project, kind?, baseId?): CharacterDef
makeAchievement(overrides?): AchievementDef
makeFeature(project, kind): FeatureDef
makeUiButton(project, feature, stageId, uiSetId?): UiButtonDef
cloneUiButton(project, source, stageId): UiButtonDef
uniqueFeatureName / uniqueUiButtonName(project, base?): string
makeMenuButton(kind, project?, menu?): MenuButtonDef
makeDefaultMenuScreen(kind, projectName?, subtitle?, backgroundAssetId?, now?): MenuScreenDef
makeDefaultUiSet(projectName?, subtitle?, backgroundAssetId?, now?): UiSetDef
makeUiSet(project, name?): UiSetDef
makeDefaultDialogueUi(now?): DialogueUiDef
makeDefaultNvlUi(now?): NvlUiDef
makeDefaultDialogueUiSettings(): DialogueUiSettings
makeDialogueUiButton(mode, buttons): DialogueUiButtonDef
cloneDialogueUi / cloneNvlUi(source, now?): DialogueUiDef / NvlUiDef
uniqueUiSetName / uniqueUiSetSlug(project, base?): string
defaultMenuButtonStyle(kind): Pick<MenuButtonDef, 'backgroundColor' | ...>
makeStudioLogo(now?): StudioLogoDef
makeDefaultOpening(withDemoLogo?, now?): OpeningConfig
nextGraphPosition(project): { x, y }
```

`startRaw` 会被 `max(0, round(t × 10) / 10)` 规整。`InsertResult.message` 是给 Toast 的中文提示，可空。`createPresetEffectEvent` / `createPresetSfxEvent` 生成右键快捷预设（效果时长 / 强度与音效音量 0.6 见 data reference；非法 / 缺失音效返回 `null`）。`makeUiButton` 第 4 个参数是所属 UI 套件 id（缺省或无效时用默认套件）；`makeUiSet` 克隆默认套件的四类菜单与按钮（新 id）并生成 `set_N` slug、名称「路线 / DLC UI」；`makeDefaultOpening(true)` 生成种子工程的演示 Logo，`false` 为空开场。`makeAchievement` 默认 `steamApiName = deriveSteamApiName(id)`、`rare: false`、`iconAssetId: null`；`makeFeature(project, 'achievements')` 创建首个成就时用 `uniqueSteamApiName(project, 'ACH_NEW_ACHIEVEMENT')`，成就页「新建成就」/复制也使用唯一 API 名称（`ACH_NEW_ACHIEVEMENT` / `<源>_COPY`）。菜单按钮 / Logo / 开场 / 成就默认值见 [data-and-script-reference.md](data-and-script-reference.md)。

### 3.10 `describe.ts`

```ts
opSymbol(op): string; opLabel(op): string
truncate(text, max?): string
assetName(project, id): string
characterName(project, id): string
eventTitle(event, project): string
eventTypeShort(event): string
typeBadgeClass(event): string
```

用于时间轴片段标签、检查器标题、日志与 UI 徽章。

### 3.11 `storage.ts`

```ts
loadStoredProject(): Promise<Project | null>
saveStoredProject(project): Promise<void>
clearStoredProject(): Promise<void>
```

IndexedDB 数据库 `renpy-stagelab`，store `projects`，键 `project.current.v1`。`loadStoredProject` 校验 `schemaVersion === 1` 与 `stages` 数组，异常返回 `null`。

### 3.12 `logger.ts`

```ts
type LogLevel = 'error' | 'warn' | 'info' | 'debug'
type LogSource = 'app' | 'console' | 'runtime' | 'terminal' | 'system'
type LogTag = 'command' | 'stdout' | 'stderr' | 'meta' | 'exit' | 'builtin' | 'server'
interface LogEntry { id; time; level; source; message; detail?; tag? }
interface ServerLogEntry { time: string; level: string; message: string }
LOG_LIMIT = 2000

subscribeLogs(listener): () => void        // 供 useSyncExternalStore 订阅
getLogs(): LogEntry[]                       // 不可变快照（addLog / clearLogs 时替换）
getLogStats(): { total; errors; warnings }  // 缓存的统计快照
addLog(level, source, message, detail?, tag?): LogEntry
clearLogs(): void
formatLogTime(time): string                 // YYYY-MM-DD HH:mm:ss.SSS（本地时间）
formatLogClock(time): string                // HH:mm:ss
formatConsoleArgs(args): { message; detail? }
formatLogReport({ entries?, serverLogs?, meta?, generatedAt? }): string
installRuntimeLogging(): void               // 幂等，仅浏览器；捕获 console / window.error / unhandledrejection
```

- `installRuntimeLogging` 必须只调用一次（`main.tsx` 已调用）；测试环境不会安装（避免篡改测试进程的 console）。
- `formatLogReport` 的 `meta` 为 `[标签, 值][]` 有序数组；`entries` 默认用当前缓冲；`serverLogs` 缺省为空；报表结构见 [launcher-and-terminal.md](launcher-and-terminal.md#导出日志)。
- 日志快照只在 `addLog` / `clearLogs` 时替换引用；`getLogStats` 只在数量变化时替换引用。

### 3.13 `terminal.ts`

```ts
interface TerminalBackendInfo { available; cwd?; platform?; node?; port?; logsFile? }
interface TerminalExitInfo { code; signal; durationMs; timedOut?; killed? }
interface SystemCommandHandlers { onStart?; onStdoutLine?; onStderrLine?; onExit?; onError? }

getTerminalBackend(): TerminalBackendInfo
detectTerminalBackend(force = false): Promise<TerminalBackendInfo>
stripAnsi(text): string
createLineSplitter(onLine): { push(chunk); flush() }
executeSystemCommand(command, handlers?): Promise<void>
stopSystemCommand(): Promise<boolean>
fetchServerLogs(): Promise<ServerLogEntry[]>
```

- `detectTerminalBackend` 请求同源 `/api/session`，缓存结果；非 JSON / 非 `renpy-stagelab` / 失败都回退为 `{ available: false }`。令牌保存在模块私有变量中，不出现在返回的 `TerminalBackendInfo` 或日志里。
- `executeSystemCommand` 使用 `fetch` 读取 NDJSON 流，按 `start / stdout / stderr / exit / error` 分发；`stdout` / `stderr` 会经过 `createLineSplitter` 与 `stripAnsi` 后按行回调。非 2xx 或非 `application/x-ndjson` 响应会抛出带服务端错误文本的异常。
- `stopSystemCommand` 请求 `/api/terminal/stop`；`fetchServerLogs` 用于导出日志时拉取后端摘要。

### 3.14 `ui.ts`

UI 编辑器的参考标准、几何 / 颜色规范化、Ren'Py 命名与按钮 SVG 生成；纯函数，既被 `UiEditorView` 使用，也被体检 / 编译器 / 导出器共享。

```ts
UI_CANVAS = { width: 1920, height: 1080 }
UI_SAFE_MARGIN = 0.05; UI_GRID = 8
UI_MIN_BUTTON = { width: 48, height: 32 }; UI_MAX_BUTTON = { width: 1600, height: 600 }
UI_MAX_RADIUS = 32; UI_MAX_BORDER = 6
UI_TEXT_SIZES = [24, 28, 32, 36, 40]
UI_RESOLUTION_STANDARDS: UiResolutionStandard[]      // 1920×1080 … 4K、16:10 / 4:3 / 21:9
UI_RATIO_STANDARDS: UiRatioStandard[]                // 16:9 / 4:1 / 3:1 / 2:1 / 1:1 …
UI_BUTTON_PRESETS: UiButtonSizePreset[]              // 主操作 / 标准 / 紧凑 / 图标 / 长条 / 卡片
UI_DESIGN_NOTES: { grid, safeMarginPx, safeMarginPercent, spacing, textSizes, minTapTarget, note }
UI_BUTTON_STYLE_DEFAULTS: UiButtonColorDefaults

aspectLabel(width, height): string                    // 320×80 → "4:1"；420×96 → "4.38 : 1"
normalizeHexColor(value, fallback): string            // 支持 3 / 6 位，输出小写 #rrggbb
clampButtonSize(width, height): { width, height }
clampButtonCenter({ x, y, width, height }): { x, y } // 让按钮完整留在 1920×1080 内
buttonRect(button): { left, top, right, bottom, width, height }
buttonCssStyle(button): CSSProperties                 // 背景 / 文字 / 边框 / 圆角 / 字号 + --ui-btn-hover-bg
sanitizeUiIdentifier(value, fallback?): string
featureScreenName(feature): string                    // stagelab_feature_<id>
stageUiScreenName(stage): string                      // stagelab_ui_<label>
buttonSvgAssetPath(button, 'idle' | 'hover'): string   // ui/generated/...svg
buttonSvgFrameBorder(button): number                  // Frame(..., n, n) 的 n
buttonSvg(button, 'idle' | 'hover'): string           // 96×96 9-slice SVG
featureActionSummary(feature): string                 // 编辑器显示用动作摘要
```

- 尺寸 / 位置夹紧、颜色回退与 SVG 生成规则同时用于编辑器预览与编译 / 导出，避免两边不一致；
- `featureActionSummary` 仅用于界面显示；真正的 Ren'Py 动作表达式由 `compiler.ts` 的 `featureActionExpression` 生成（成就 → `Show`，内置 → `ShowMenu`，自定义 → `Show` / `ShowMenu` / `Jump`）；
- `UI_RESOLUTION_STANDARDS` / `UI_RATIO_STANDARDS` / `UI_BUTTON_PRESETS` 是参考面板的数据源，修改文案 / 预设只需改此文件，相关文档见 [ui-editor-guide.md](ui-editor-guide.md)。
- 多套 UI 的套件 screen 命名（`stageUiSetScreenName`）、菜单 screen / 入口名与菜单动作集合在 `frontend.ts`，不在 `ui.ts`。

### 3.15 `writerImport.ts`

「墨稿」写作 App → StageLab 的纯函数导入模块；不访问 DOM / 网络 / localStorage。

```ts
WRITER_FORMAT = 'stagelab-writer'; WRITER_VERSION = 1
interface WriterDraft / WriterProjectDraft / WriterScriptDraft / WriterNoteDraft
interface WriterSceneDraft / WriterSceneBlockDialogue / WriterSceneBlockChoice / WriterChoiceOptionDraft
interface WriterImportSummary / WriterImportedStage / WriterImportPlan / WriterImportOptions

parseWriterScriptText(text, fallbackTitle = '未命名场景'): { scenes: WriterSceneDraft[]; warnings: string[] }
parseWriterDraft(raw: unknown): { ok: true; draft: WriterDraft } | { ok: false; error: string }
planWriterImport(draft, currentProject, mode: 'new' | 'append', options?: { includeNotes?: boolean }): { ok: true; plan } | { ok: false; error: string }
writerPlaceholderSvg(): string
```

- `parseWriterScriptText` 实现 [data-and-script-reference.md](data-and-script-reference.md#写作-app-剧稿stagewriterjson) 中的简写语法；空场景跳过并提示，`//` 行忽略，`注：/说明：/…` 不导入并提示；选项归属在所有非选项行、场景切换与文末处结算。
- `parseWriterDraft` 只接受 `format === 'stagelab-writer'`、合法 `version`、`project.scripts` 数组与每个 script 的字符串 `text`；限制在 TopBar 文件处理中（4MB）；不接受 `stagelab-writer-backup`（备份只在写作 App 中恢复）。
- `planWriterImport` 不修改入参：`new` 基于 `createBlankProject` 重建（清空默认舞台 / 素材 / 变量 / 覆盖 / 手写文件，保留默认角色），`append` 基于 `structuredClone(current)`；解析规则与计数见数据参考；无法找到目标 / 未指定目标的选项保留 `null` 并写入 `warnings`；每次导入都会新增 1 个 SVG 占位背景资产；`includeNotes` 默认 true，将灵感便签写入唯一的 `writer_notes*.rpy`。
- `writerPlaceholderSvg` 返回 1920×1080 的深色渐变 + 光晕 + 山形的 SVG 字符串（不含 `<text>`，兼容 Ren'Py 8.x 的 SVG 子集）；调用方转成 data URL 供预览与导出。
- 导入弹窗与 Store 的使用链路：`TopBar` 读取文件 → `parseWriterDraft` → `WriterImportDialog` 用 `planWriterImport` 预览 → 确认后 `applyWriterImport(plan)`。`tests/writerImport.test.ts` 的 6 项测试覆盖上述解析与转换。

### 3.16 已移除的 Android APK（历史）

原 `android/` WebView 壳、`release/*.apk`、构建脚本、签名密钥、图标生成脚本与 `docs/android-apk-guide.md` 已整体移除；`package.json` 不再有 `apk` / `apk:fast`，`serve.mjs` 不再提供 APK 下载。**当前只支持「墨稿」写作 PWA（`public/writer/`）与局域网网页**；`public/writer/app.js` 中检测 `window.StageWriter` 的旧原生桥接（`loadData` / `saveData` / `saveFile` / `shareFile`）仅作为未使用的遗留兼容代码保留，不对应任何仓库内原生端或构建产物，也不作为产品功能测试。历史事实见 [CHANGELOG.md](../CHANGELOG.md) 顶部与 `docs/writer-app-guide.md`。

### 3.17 `frontend.ts`

开场 / 菜单 / 多套 UI 的共享常量与命名工具；不访问 DOM / 网络。编译器（`compiler.ts`）、校验器、导出与编辑器共用。

```ts
MENU_KIND_ORDER = ['main', 'settings', 'ingame', 'pause']
MENU_KIND_LABEL / MENU_KIND_EN / MENU_KIND_HINT       // 中文 / 英文标题与说明
MENU_ACTION_LABEL: Record<MenuActionType, string>     // 编辑器动作文案
MENU_ACTIONS_BY_KIND: Record<MenuKind, MenuActionType[]>  // 每类菜单可用的动作
MENU_PREF_ACTIONS: MenuActionType[]                   // 6 个 pref_* 切换

menuActionNeedsTarget(action): boolean                // custom_screen / custom_menu / custom_jump
menuActionUsesFeature(action): boolean                // action === 'feature'
menuSetScreenName(slug, kind): string                 // stagelab_menu_<kind>_<sanitize(slug)>
menuDispatcherName(kind): string                      // main → 'main_menu'；其它 → stagelab_menu_<kind>
isMenuOverlayKind(kind): boolean                      // kind !== 'main'
stageUiSetScreenName(slug, stage, stageSlug?): string // stagelab_ui_<slug>_<stage>
defaultUiSet(project) / defaultUiSetId(project) / findUiSet(project, id) / resolveUiSetForButton(project, uiSetId)
orderedConditionalUiSets(project): Array<{ set, condition }>  // 非默认、按顺序、跳过空条件
uiSetRuntimeKey(set): string                          // 编译为运行时 slug 值（sanitizeUiIdentifier）
hasUiSwitchEvents(project): boolean                   // 任一舞台存在 ui_switch
usesUiSwitchingState(project): boolean                // uiSets.length > 1 || hasUiSwitchEvents
uiSetAtTime(project, stage, time, baseUiSetId?): string  // 第一套 / 基底 + 时间轴切换
nextUiSetId(project, currentId?): string              // 列表循环取下一套（插入默认目标）
menuTitleSize(value, fallback?): number               // 夹在 18–120
menuSubtitleSize(value, fallback?): number            // 夹在 12–80
logoDuration(value, fallback?): number                // 夹在 0.4–30，保留 1 位小数
logoFade(value, fallback?): number                    // 夹在 0–5，保留 2 位小数
```

- `MENU_ACTIONS_BY_KIND`：开始菜单 = `start / load / preferences / open_settings / quit / feature / custom_*`；设置菜单 = `close_menu / 6 个 pref_* / preferences / feature / custom_*`；游戏进行中与暂停菜单 = `close_menu / save / load / preferences / open_settings / main_menu / quit / feature / custom_*`。注意 `close_menu` 不在开始菜单中、`open_settings` 不在设置菜单中（编译器也会跳过这两种组合）。
- `orderedConditionalUiSets` 只返回非默认套件中 `condition.trim()` 非空者，保持 `uiSets` 顺序；是否语法合法由调用方（编译器 / 体检）用 `evaluateExpression` 判断。默认套件即使手写了条件也会被忽略（sanitize 强制为空）。
- 活动 UI 的逻辑不在 `orderedConditionalUiSets` 中：`uiSetAtTime` 不看 `condition`，只应用默认 / 基底与 `ui_switch`；`condition` 只作为活动 UI 为空时的回退顺序。插入新切换点时 `createEventOfType('ui-switch', start)` 用 `uiSetAtTime`（起点之前）与 `nextUiSetId` 选默认目标。
- `menuDispatcherName('main')` 是 Ren'Py 原生 `main_menu`；其余为 StageLab 生成的入口 screen。`menuSetScreenName` 的 slug 会经 `sanitizeUiIdentifier` 处理。
- 这些函数是生成名与菜单动作集合的单一来源；修改菜单类型 / 动作时需同步 `types.ts` 的 `MenuActionType`、这里的映射、编译器的 `menuActionExpression`、校验器与编辑器。

### 3.18 `renpyLink.ts`

Ren'Py 开发对接的客户端：通过本地启动器 API 读取 / 保存 SDK 与目标工程路径、浏览文件夹、生成并上传同步计划、运行 Lint / 启动游戏 / 打开文件夹。静态托管或局域网模式下 `detectTerminalBackend` 返回不可用，函数会抛出中文错误；没有新增 Store Action。

```ts
type RenpySyncFile = RenpySyncTextFile | RenpySyncAssetFile
  // { path, kind: 'script' | 'generated-svg', encoding: 'utf8', content }
  // { path, kind: 'asset', encoding: 'base64', asset: Asset }
interface RenpySyncPlan {
  files: RenpySyncFile[]; scripts: number; generatedSvgs: number; assets: number;
  skippedCore: string[]; skippedUnsafe: string[];
}
interface RenpySyncOptions { annotations?: boolean; includeAssets?: boolean; backup?: boolean; onProgress?: (p: { index; total; path; kind }) => void }
interface RenpySyncSummary { batchId; filesWritten; filesSkipped; bytes; backups; backupDir; lastSync: RenpyLastSync | null }
interface RenpyLinkStatus { ok: true; apiVersion: number; backend: { available; platform; cwd }; linkEnabled: boolean; configFile; limits: { maxFileBytes; lintTimeoutMs }; config: { sdkPath; projectPath }; sdk: RenpySdkInfo; project: RenpyProjectInfo; lastSync: RenpyLastSync | null }
interface RenpyLintResult { ok: true; passed: boolean; exitCode: number | null; timedOut: boolean; output: string; durationMs: number; command: string; executable: string; sdkVersion: string | null }
interface RenpyLaunchResult { ok: true; pid: number | null; projectPath: string; executable: string; command: string }

getRenpyLinkStatus(): Promise<RenpyLinkStatus>
saveRenpyLinkConfig({ sdkPath, projectPath }): Promise<RenpyLinkStatus>
browseRenpyFolders(path, purpose: 'sdk' | 'project'): Promise<RenpyBrowseResult>
runRenpyLint(): Promise<RenpyLintResult>
launchRenpyGame(): Promise<RenpyLaunchResult>
openRenpyFolder(target: 'sdk' | 'project'): Promise<{ ok: true; target; path }>
buildRenpySyncPlan(project, { annotations?, includeAssets? }): RenpySyncPlan
uploadRenpySyncPlan(plan, { annotations?, includeAssets?, backup?, onProgress? }): Promise<RenpySyncSummary>
blobToBase64(blob): Promise<string>       // 分块（0x8000）避免超长参数
makeSyncBatchId(): string                  // sl-<base36 时间戳>-<随机 6 位>
formatBytes(bytes): string                 // B / KB / MB
```

- **请求封装**：内部 `renpyRequest` 先经 `detectTerminalBackend` 确认本地启动器可用；请求带 `X-StageLab-Token`（`getStageLabSessionToken`）；遇到 401 会强制重新探测会话并重试一次，否则提示刷新页面。响应 `ok === false` / 非 2xx / 非 JSON 都转成中文 Error；所有请求 `cache: 'no-store'`。
- **`buildRenpySyncPlan(project, options)`**：`annotations` 默认 `true`、`includeAssets` 默认 `true`。脚本取 `getEffectiveScriptFiles(project, { annotations })`（生成 / 覆盖 / 手写）；生成 SVG 取 `getGeneratedUiAssets` + `getGeneratedFrontendAssets`；素材仅在 `includeAssets` 时加入 `project.assets`（按 `asset.fileName` 映射到 `game/`，与已有路径冲突时跳过且不计数）。`game/screens.rpy` / `game/options.rpy` / `game/gui.rpy` 被列入 `skippedCore`，不进入 `files`；不安全的路径（绝对路径、`..`、反斜杠、盘符、`game/` 之外、非允许扩展名）列入 `skippedUnsafe`；不包含 `RENPY_EXPORT_README.md`。演示工程默认：`scripts 8`、`generatedSvgs 50`、`assets 20`、`files.length 78`；仅脚本模式 `assets 0`、`files 58`。
- **`uploadRenpySyncPlan(plan, options)`**：`backup` 默认 `true`，`includeAssets` 默认 `true`。先 `POST /api/renpy/sync/begin`（`batchId = makeSyncBatchId()`、`backup`），创建批次备份目录（如开启）；再按 `plan.files` 顺序逐个上传——脚本 / SVG 用 utf8 文本，素材先 `fetchAssetBlob`、检查 `maxFileBytes`（32MB）后 `blobToBase64`，用 base64 上传；每个文件调用 `/api/renpy/sync/file` 并累计字节 / 备份数，`onProgress` 在每项开始时回调；全部成功后才调用 `/api/renpy/sync/finish` 写入 `lastSync`（`mode`：`scripts` 或 `full`）。中途抛错时**不会调用 finish**，已写入的文件与备份保留；`filesSkipped = skippedCore.length + skippedUnsafe.length`。
- **同步素材读取**：素材经 `fetchAssetBlob`（`exporter.ts`，支持 `data:` / `blob:` / `http(s):` / 相对 URL）读取；超过 32 MB 会在客户端直接中止并给出错误，不发送该文件。
- **Lint / 启动**：`runRenpyLint()` / `launchRenpyGame()` / `openRenpyFolder(target)` / `getRenpyLinkStatus()` / `saveRenpyLinkConfig()` / `browseRenpyFolders()` 直接对应同名本地 API；客户端不自行解析 SDK 或执行命令。
- **测试**：`tests/renpyLink.test.ts`（5 项）覆盖 `buildRenpySyncPlan` 的演示计划 / 核心保护 / 不安全路径 / 仅脚本 / 注释开关，以及 `blobToBase64` / `formatBytes` / `makeSyncBatchId`。整体行为与 fake SDK 验证见 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md)。

### 3.19 `steamAchievements.ts`

Steam 成就的纯函数工具（不访问 DOM / 网络 / Steamworks，只依赖 `expr.ts`）：

```ts
STEAM_ACHIEVEMENT_API_NAME_RE   // /^[A-Za-z][A-Za-z0-9_]{3,127}$/
STEAM_ACHIEVEMENT_API_NAME_STYLE_RE // /^ACH_[A-Z0-9_]+$/（仅提示）
STEAM_ICON_RECOMMENDED_SIZE = 256; STEAM_ICON_MIN_SIZE = 64
interface AchievementEntry { feature; achievement; apiName; rare; icon: Asset | null; iconPath: string }
interface SteamAchievementReadiness { total; rareCount; missingIconCount; iconWarningCount; missingDescriptionCount; invalidApiNameCount; styleWarningCount; invalidConditionCount; duplicateApiNames; duplicateIds; duplicateTitles; appId; appIdValid; appIdConfigured }
interface SteamAchievementManifest { schemaVersion: 1; generator: 'RenPy StageLab'; projectName; appId; generatedAt; note; achievements: SteamAchievementManifestEntry[] }

deriveSteamApiName(id, fallback='ACHIEVEMENT'): string
achievementApiName(ach): string            // 填写值优先（可能非法），否则推导
safeSteamApiName(ach): string              // 非法时回退推导（生成注册表用）
isValidSteamApiName(value): boolean; hasSteamApiNameStyle(value): boolean
uniqueSteamApiName(project, preferred, excludeAchievementId?): string  // 大小写不敏感，冲突加 _2…
isValidSteamAppId(value): boolean          // 1–10 位数字且 1..0xffffffff
steamAppIdOf(project): string; normalizedSteamAppId(project): string   // 后者非法 / 空返回 ''
isImageAsset(asset): boolean; steamIconAsset(project, ach): Asset | null
achievementIconIssues(asset): string[]      // 非正方形 / <64 / 非 256 / 未知尺寸
collectAchievementEntries(project): AchievementEntry[]
steamAchievementReadiness(project): SteamAchievementReadiness
buildSteamAchievementManifest(project): SteamAchievementManifest
scopeOfProject(project): Record<string, string | number | boolean>  // 变量初始值（预览用）
```

- `collectAchievementEntries` 跨全部 `kind === 'achievements'` 功能收集，`apiName = achievementApiName(ach)`、`rare = ach.rare === true`、`iconPath = icon?.fileName || ''`；清单 / screen 的对照显示填写值，生成注册表用 `safeSteamApiName`。
- `steamAchievementReadiness` 只供页面读数 / 提示（缺失图标、缺失描述、重名、无效名称 / 条件、App ID 状态），**不等于**校验器；例如未设置图标 / 空 App ID / 仅描述为空不进入 `validateProject`；已有 / 新增校验规则见 §3.5 与 [data-and-script-reference.md](data-and-script-reference.md)。
- `buildSteamAchievementManifest` 条目字段：`apiName / name / description / rare / icon / hint / condition / localId`；`icon` 为相对 `game/` 的路径或 `null`；`appId` 为配置原始值；清单不是 Steamworks 官方导入格式，页面 / ZIP 下载与直接同步差异见 [steam-achievements-guide.md](steam-achievements-guide.md) 第 6 节。
- 测试：`tests/steamAchievements.test.ts`（14 项）覆盖上述函数、生成代码、校验器、ZIP / README；总测试数见 §6。真实 Ren'Py / Steam 未验证。
- 本功能**不新增服务端 API / 脚本**：编辑、图标上传（浏览器本地素材）、清单下载 / 复制、生成代码与导出都在浏览器完成，不联网、不调用 Steamworks API；`scripts/serve.mjs` / 本地 API 不变。

### 3.20 `fonts.ts`

```ts
DEFAULT_TYPOGRAPHY: TypographySettings                  // { advFontId: null, nvlFontId: null }
normalizeTypography(raw: unknown): TypographySettings
getTypography(project): TypographySettings
getFontAsset(project, id): Asset | undefined
isSupportedFontAsset(asset): asset is Asset             // kind === 'font' 且 fileName 以 .ttf / .otf 结尾
projectFontAssets(project): Asset[]                     // 仅有效 TTF / OTF 字体素材
fontFamilyForId(id): string                             // StageLabFont_<净化 id>_<hash>
cssFontFamily(project, fontId): string | undefined     // 浏览器 CSS 字体栈
modeFontFamily(project, 'adv' | 'nvl'): string | undefined
characterFontFamily(project, character, 'adv' | 'nvl'): string | undefined  // 角色优先，再回退模式字体
ensureFontAssetLoaded(asset): Promise<void>
ensureProjectFontsLoaded(project): Promise<void>
```

- `cssFontFamily` / `characterFontFamily` 用于 `PreviewStage` 与 `TypographyModal` 的预览；缺失 / 非法字体返回 `undefined`（沿用 CSS 默认）。
- `ensureFontAssetLoaded` 仅在浏览器且 `FontFace` 可用时运行；按 `id:url长度:url尾段` 缓存已加载与进行中的 Promise，失败静默处理；供 `App.tsx` 的字体签名 effect 调用。`DEFAULT_TYPOGRAPHY` / `normalizeTypography` 用于旧工程迁移与 `setTypography`。
- `TypographyModal.tsx`、`CharactersModal.tsx` 与 `AssetLibrary.tsx` 共享同一组字体素材 / 角色字段；真实 Ren'Py 字体加载未验证。

### 3.21 `dialogueUi.ts`

```ts
DIALOGUE_QUICK_ACTIONS: DialogueQuickAction[]
DIALOGUE_QUICK_ACTION_LABEL: Record<DialogueQuickAction, string>
DIALOGUE_MODE_LABEL / DIALOGUE_MODE_EYEBROW / DIALOGUE_MODE_HINT
DIALOGUE_PANEL_LIMITS: { width / height / scale / padding / imageBorder / opacity / radius / borderWidth / lineSpacing }
clampDialogueWidth / Height / Scale / Padding / ImageBorder / Opacity / Radius / BorderWidth / LineSpacing
clampDialogueCenterX / clampDialogueCenterY
dialoguePanelPixels(panel): { x, y }
dialoguePanelRect(panel): { left, top, width, height, overflow }
dialogueQuickActionExpression(action): string
dialogueScreenName(mode, slug): string            // stagelab_say_<slug> / stagelab_nvl_<slug>
dialogueDispatcherName(mode): 'say' | 'nvl'
dialogueTransformName(mode, slug, 'window' | 'namebox'): string
dialoguePanelSvgAssetPath(mode, slug, part): string
dialogueButtonSvgAssetPath(mode, slug, buttonId, 'idle' | 'hover'): string
dialoguePanelSvg(panel): string                   // 96×96 9-slice 源图
dialogueButtonSvg(button, variant): string        // 复用 ui.ts buttonSvg
dialoguePanelFrameBorder(panel): number
dialogueButtonFrameBorder(button, width?, height?): number
dialoguePanelBackgroundImage(panel, asset): { kind: 'image'; fileName; slice } | { kind: 'svg' }
hexToRgba(color, opacity): string
```

- `dialogueQuickActionExpression` 映射：`rollback → Rollback()`、`history → ShowMenu("history")`、`skip → Skip()`、`auto → Preference("auto-forward", "toggle")`、`save / load / preferences → ShowMenu(...)`、`quick_save / quick_load → QuickSave() / QuickLoad()`、`hide → HideInterface()`。
- `dialoguePanelPixels` / `dialoguePanelRect` 与编辑器预览共用 1920×1080 设计像素换算；`overflow` 用于检查器 / 体检提示。`dialoguePanelBackgroundImage` 只在素材是图片类型时返回 `image`（`Frame` + `imageBorder`）；否则返回 `svg`，与 `getGeneratedFrontendAssets` 的生成条件一致。
- 资源路径见 [ui-editor-guide.md](ui-editor-guide.md#10-对话与-nvl-界面页)。测试见 `tests/compiler.test.ts`、`tests/frontend.test.ts`、`tests/validator.test.ts` 的对话界面断言。

### 3.22 `placement.ts`

```ts
POSITION_PRESETS: PositionPreset[]
POSITION_PRESET_LABEL / POSITION_PRESET_SHORT / POSITION_PRESET_AT
ASSET_PLACEMENT_OPTIONS: Array<{ value: 'custom' | PositionPreset; label; title }>
normalizePositionPreset(value): PositionPreset | null
resolveAssetCreationPlacement(asset, fallback): { x; y; positionPreset }
effectiveSpriteCenter(event, asset, frame?): { x; y; positionPreset }
assetDefaultPlacementSummary(asset): string
positionPresetAtClause(value): string            // " at left" / ""
```

- `resolveAssetCreationPlacement`：素材 `positionPreset` 优先；否则 `defaultX/defaultY`（若都有）；否则传入的旧类型默认坐标。预设事件仍记录 x / y 作为自定义回退坐标。`effectiveSpriteCenter` 按 Ren'Py 内建 left/center/right（xpos+xanchor 0/0.5/1、ypos+yanchor 1）与素材像素尺寸 / 事件缩放计算预览中心。
- `normalizePositionPreset` 供 store 导入清洗、编译器、检查器与素材库共用；非法值回退 `null`。`src/lib/placement.ts` 不依赖 React / store。

## 4. 组件参考

| 组件 | 主要职责 / 关键行为 |
|---|---|
| `TopBar.tsx` | 工程名菜单（新建 / 切换、导入 / 导出 JSON、导入写作 App 剧稿、打开写作 App、导出 ZIP、角色管理、**字体与排版…**、**Ren'Py 对接与调试…**、重载演示）；导航（舞台 / 路线图 / 界面 / 开场菜单 / 对话界面 / 成就 / 素材库 / 变量 / 脚本，共 9 页）；保存状态；撤销 / 重做；体检按钮；导出按钮；角色管理、**字体与排版**（`aria-label="字体与排版"`）与 **Ren'Py 对接** 图标；日志与终端开关（错误数角标）；主题开关；帮助；本地持有写作导入弹窗状态与隐藏文件输入。`TABS` 内带 Tooltip 文案 |
| `StageWorkspace.tsx` | 舞台页三栏布局；RAF 播放循环（每帧 dt ≤ 80ms）；`Space` / `Delete` / `Esc` / 方向键；非按钮区域按下时释放按钮焦点 |
| `StageSidebar.tsx` | 「舞台 / 素材」分段；舞台列表（缩略图、START、路线 / 事件图标）；素材抽屉（全部 / 图像 / 音频 / 字体筛选、搜索、双击插入、HTML5 拖到舞台；字体素材不可拖入时间轴，双击打开字体与排版） |
| `usePreviewAudio.ts` | BGM / SFX 的 HTMLAudio 近似同步（见架构文档） |
| `Timeline.tsx` | 插入按钮（含「UI切换」）、吸附、缩放、适应宽度；刻度尺与播放头；9 条轨道片段渲染（画面按 `tracks` 分层，`data-track` 图层钩子 / 行分隔线；主背景只读条点击打开舞台设置）；拖动 / 裁剪 / 双击 / 选中；**右键片段快捷菜单**；自动跟随；底部统计 |
| `Inspector.tsx` | 根据选中事件类型渲染对应检查器（含 `UiSwitchInspector`：起点 / 目标套件 / 执行前后说明 / 缺失警告）；立绘 / UI 检查器的「摆放方式（仅此事件）」、X/Y 禁用提示与「设为该素材默认位置」；舞台设置；代码片段预览；本舞台体检；复制事件（+0.5s）/ 删除；复制 / 删除舞台；「设为起始舞台」「角色管理」「字体与排版」；`EffectInspector` 等子组件 |
| `PreviewStage.tsx` | 单舞台预览：`getPreviewState` 驱动画面 / 对白 / NVL / 选项 / 特效 / 音频 / 变量 / **活动 UI 套件**；舞台按钮按当前舞台 + 活动 UI + 可见条件过滤；素材预设事件的底对齐近似与拖拽退出预设；背景素材预设的原始尺寸近似；`PreviewPanel` 显示活动 UI 徽标；Debug HUD 显示 `UI：套件`；分支跳转同时携带变量与 UI 基底 |
| `UiEditorView.tsx` | 「界面」页：功能库 + 新建功能菜单（含三种菜单入口）、当前舞台选择器 + **UI 套件选择器**、本舞台 + 当前套件按钮列表、1920×1080 拖动 / 缩放预览、按钮属性（尺寸 / 位置 / 对齐 / 样式 / 可见条件 / 绑定功能）、功能属性（成就增删改排序 / 自定义动作 / 删除确认；成就功能保留基础字段，Steam 字段引导到「成就」页并提供「前往『成就』页」按钮）、固定参考标准面板；`UiEditorContent` 持有预览缩放与拖动状态 |
| `FrontendEditorView.tsx` | 「开场菜单」页：左栏页面导航（开场工作室 Logo + 四类菜单）、开场序列 / UI 套件列表（新建、复制、上移 / 下移、删除）、套件名称 / 描述 / 备用条件；中栏 Logo / 菜单静态预览（1920×1080，`ResizeObserver` 缩放）与 UI 套件下拉框；右栏 Logo / 菜单画面 / 菜单按钮检查器（动作按菜单类型过滤、功能绑定、自定义目标、拖拽 / 缩放 / 预设 / 颜色 / 可见条件） |
| `DialogueUiView.tsx` | 「对话界面」页：ADV / NVL 模式导航、元素图层列表（对话框 / 名牌 / 快捷按钮）、共享 UI 套件列表（新建 / 复制 / 删除 / 改名）；中栏示例背景舞台、1920×1080 预览（参考线 / 拖动 / 缩放 / 添加按钮）；右栏面板 / 名牌 / 快捷按钮检查器与 NVL 行距；启用开关；`checkpoint` / `{ history: false }` / `commitTransient` |
| `AchievementsView.tsx` | 第 6 个「成就」页（`STEAM ACHIEVEMENTS`）：左栏 Steam 对接（App ID，输入只保留数字；已配置 / 未配置 / 无效）/ 成就库（新建、多库选择、名称）/ 成就列表；中栏成就墙预览与 Steamworks 清单（读数卡、核对清单、全部行、下载 / 复制清单）与成就检查器；右栏图标上传（创建 UI 素材并引用）/ 选择 / 清除、名称 / 描述 / 提示、Steam API 名称 / 稀有 / App ID 读数、解锁条件 / 初始变量预览、生成代码对照；与 Store 共享 `selectedFeatureId` |
| `WriterImportDialog.tsx` | 写作 App 导入预览弹窗：文件与项目信息、新建 / 追加模式卡片、灵感注释文件开关、摘要、将生成舞台列表、解析提示、映射说明；Esc / 遮罩关闭；确认后调用 `applyWriterImport` 并 Toast |
| `ChoiceEditor.tsx` | 提示语、NVL 菜单开关、选项文本 / 条件 / 目标 / 变量操作、上下移动、增删选项、跳转目标 |
| `RouteGraph.tsx` | 节点与 SVG 边、端口拖线、节点拖动、画布平移缩放、自动布局 / 适应画布、右侧详情（打开 / 起始 / 默认后继 / 选项目标 / 入边） |
| `AssetLibrary.tsx` | 上传（多选 / 拖放；图片 / 音频 / TTF·OTF 字体）、筛选 / 搜索、卡片网格、详情编辑（图片素材「默认摆放（新插入）」：自定义 / 左 / 中 / 右与当前默认摘要）、试听、复制路径、插入当前舞台（字体打开字体与排版）、删除、拖放提示；`AudioArt` / 波形缩略图、`FontArt` 字体字样 |
| `VariableManager.tsx` | 分类筛选、变量卡片列表、实时快照、检查器（生成声明 / 当前值 / 定义 / 范围 / 引用）；新建 / 删除 |
| `ScriptEditorView.tsx` | 生成 / 覆盖 / 手写文件树（7 个生成文件，含 `stage_frontend.rpy`）；新建 / 导入 .rpy；工具栏（注释开关、复制、下载、恢复自动生成）；CodeMirror；文件信息与体检；`key` 控制 CodeMirror 重挂载 |
| `CodeEditor.tsx` | CodeMirror 6：行号、活动行、历史、搜索（`Ctrl+F`）、括号匹配、多选区、行包裹；Ren'Py 流式高亮；暗 / 亮主题；`onChange` 用 ref 避免重建 |
| `TooltipLayer.tsx` | 全局 Tooltip（详见架构文档） |
| `LogDock.tsx` | 底部「日志与终端」面板：输出 / 终端标签、级别筛选、错误 / 警告统计、后端状态、导出 / 清空、内置命令（help / info / lint / theme / open / logs / clear）、系统命令流式输出、停止、历史命令、隐藏时保持挂载 |
| `ModalShell.tsx` | 共享模态壳（`title` / `eyebrow` / `icon` / `footer` / `width` / `className`；Esc 关闭、遮罩点击关闭、`role="dialog"` + `aria-modal`）；`ModalHost` 与 `RenpyLinkDialog` 共用（自 `ModalHost` 抽出，仅重构不改行为） |
| `ContextMenu.tsx` | 通用右键菜单：`ContextMenuState`（x / y / title / subtitle / items）、分组标题、分隔线、动作项（图标 / 副标题 / 危险 / 禁用 / `data-action`）；Portal、视口避让、首项聚焦、方向键 / Home / End / Esc、点击外 / 滚动 / resize / blur 关闭 |
| `contextMenus.tsx` | `buildEventContextMenu(project, event, x, y)` 与 `buildStageContextMenu(project, stage, x, y)`：属性、删除、字体与排版、快速编辑、复制 / 起点、预制效果与 SFX 素材 |
| `QuickEditDialog.tsx` | 全局快速编辑弹窗：`QuickCharacterSelect`、对白（角色 / 正文 / 起点 / 时长）、NVL 页（标题 / 起点 / 时长 / 逐行角色与文字 / 增删行）；`Ctrl+Enter` 保存、Esc 取消 |
| `TypographyModal.tsx` | 字体与排版弹窗：TTF / OTF 上传、ADV / NVL 全局字体卡片与实时预览、`ModePreview`、角色字体 / 姓名色 / 台词色列表与预览；打开角色管理；代码 / 边界说明 |
| `RenpyLinkDialog.tsx` | 「Ren'Py 开发对接」弹窗：`RenpyFolderPicker`（嵌套文件夹选择器：路径输入 / 转到 / 上一级 / roots / 候选徽标 / 当前提示 / 选择即保存并检测 / Esc 只关选择器）、第 1 节配置路径与状态卡（重新检测 / 保存并检测 / 打开文件夹）、第 2 节同步与调试（同步计划计数 / 三类开关 / 五个操作按钮 / 进度）、第 3 节调试输出（自动滚动、复制、清空）；本地状态 `status / log / busy / progress / picker` 等 |
| `ModalHost.tsx` | 使用 `ModalShell`；Help（快速上手 14 步，第 10 步 Steam 成就，第 13 步字体与角色排版，第 14 步对话与 NVL 界面）、Lint、Characters、Typography、Export（页脚含「Ren'Py 对接…」按钮）、NewProject、Confirm、Toast；挂载 `RenpyLinkDialog`（`modal === 'renpy-link'`）与 `QuickEditDialog`（`quickEditEventId`）；`HelpModal` 自己监听 Escape；角色 ID 输入框的 Esc 只还原输入 |
| `common.tsx` | `Button`、`IconButton`、`Field`、`TextInput`、`TextArea`、`NumberInput`、`Select`、`SliderField`、`Switch`、`Segmented`、`Kbd` 等；`IconButton` 自动使用 title 作为 aria-label（可用 `ariaLabel` 覆盖） |

## 5. 数据属性与样式约定

| 属性 / 类 | 用途 |
|---|---|
| `title="说明"` | 原生提示 + 自动接入自定义 Tooltip（悬停时转为 data-tooltip，移开恢复） |
| `data-tooltip="说明"` / `data-tip="说明"` | 不写原生 title 的 Tooltip 内容（优先） |
| `data-tooltip-shortcut="Ctrl+Z"` / `data-shortcut` | Tooltip 底部快捷键小标签 |
| `.no-tooltip` | 该子树不显示 Tooltip |
| `.sr-only` | 仅供屏幕阅读器 / 文件输入等隐藏控件 |
| `.app-tooltip` | Tooltip 气泡；`[data-placement]` 为 top / bottom |
| `data-theme="dark" \| "light"` | `<html>` 上的当前主题；CSS 变量与 `theme-light.css` 的根作用域 |
| `.stage-scaler` 内的内容 | 预览画面；不随编辑器主题变色 |

## 6. 测试辅助

`tests/e2e.mjs` 中：

- `step(name, fn)`：执行步骤，成功打印耗时；失败抛出并停止。
- `shot(name)`：把页面截图保存为 `screenshots/<name>.png`。
- `nav(label)`：按标签前缀正则点击导航（标签可能带数量角标，且「界面」需避免误中点「对话界面」）并等待 350ms。
- `seekRuler(seconds, pps = 24)`：按当前 24px/s 点击时间轴刻度尺到指定秒。
- `confirmDanger()`：点击确认对话框的危险按钮。
- `setNativeColor(locator, value)`：用原生 `HTMLInputElement.value` setter 与 `input` / `change` 事件设置颜色输入（React 受控 input 需要此方式），随后失焦；E2E 第 28 步设置角色台词色 `#ffd166` 时使用。

环境变量：`E2E_BASE_URL`（默认 `http://127.0.0.1:4173/`）、`CHROME_PATH`（默认自动探测 Chrome / Edge 的 Windows / macOS / Linux 常见路径）。运行前需 `npm run preview` 与一个构建好的 `dist/`。

Vitest 测试直接从 `../src/lib/...` 导入纯函数；没有 DOM 环境（`environment: 'node'`）。新增测试文件需匹配 `tests/**/*.test.ts`。

当前单元测试为 **14 个文件 / 119 项**（含 `tests/ui.test.ts`、`tests/fonts.test.ts`、`tests/frontend.test.ts`、`tests/steamAchievements.test.ts`、`tests/renpyLink.test.ts`、`tests/writerImport.test.ts`；`tests/fonts.test.ts` 8 项、`tests/frontend.test.ts` 10 项、`tests/exporter.test.ts` 7 项、`tests/renpyLink.test.ts` 5 项、`tests/steamAchievements.test.ts` 14 项）；E2E 为 **30 步**，第 22 步覆盖「界面」页、第 23 步覆盖「开场菜单」页（Logo / 四类菜单 / 多套 UI 套件）、第 24 步覆盖「成就」页（App ID / 稀有 / 图标 / 条件 / Steamworks 清单 / `stage_ui.rpy`）、第 25 步覆盖右键快捷菜单（舞台属性 / 对白快速编辑 / 预制效果与音效）、第 26 步覆盖时间轴 UI 切换（默认 UI 持续、切换点改目标并持续、舞台按钮过滤、活动 UI 徽标、生成文本）、第 27 步覆盖对话界面（ADV / NVL 尺寸、缩放、位置、名牌、快捷按钮增改复制删除、启用开关与 `stage_frontend.rpy` 生成文本）、第 28 步覆盖字体与排版（上传字体、ADV / NVL 字体、角色字体与台词色、生成文本）、第 29 步覆盖画面图层时间轴 / 素材默认位置 / `at left` 预设与生成文本、第 30 步覆盖「墨稿」写作 App → StageLab 导入（选择器与断言见 `tests/e2e.mjs`）。Ren'Py 开发对接不在 E2E 中，由独立脚本 `npm run check:renpy`（`scripts/check-renpy-link.mjs`）使用隔离服务器 + fake SDK / fake 工程验证（API + 浏览器 UI，输出截图 29–31；不属于 Vitest 计数；同步计划仍为 78 文件）。Steam 成就测试只覆盖纯函数 / 生成文本 / JSON 与浏览器 E2E，**未在真实 Ren'Py / Steam 验证**；字体测试的 Ren'Py 生成文本与浏览器 FontFace 预览同样**未验证真实 Ren'Py 渲染**；对话界面测试的生成文本与浏览器预览同样未在真实 Ren'Py 中验证 `say` / `nvl` 覆盖、id 查找与样式继承。画面图层 / 素材摆放的 `at left/center/right` 同样未在真实 Ren'Py 实机确认。

## 7. 脚本与生成器

| 脚本 | 说明 |
|---|---|
| `scripts/gen_backgrounds.py` | 生成 4 张 1920×1080 SVG 背景到 `public/demo/bg/` |
| `scripts/gen_sprites.py` | 生成 6 张 800×1200 透明立绘到 `public/demo/sprites/` |
| `scripts/gen_audio.py` | 合成 2 首 BGM 与 4 个音效 WAV 到 `public/demo/bgm/`、`sfx/` |
| `scripts/gen_demo_assets.py` | 用 Pillow 生成 4 张 UI PNG，汇总 `public/demo/manifest.json` 与 `src/seedAssets.generated.ts` |
| `scripts/export-sample.mjs` | Playwright 打开预览页 → 导出演示工程 ZIP → 保存到 `samples/rain-letter-renpy.zip` 并解压；需预览服务与 Chrome |
| `npm run sample` | 运行 `scripts/export-sample.mjs`（同 `node scripts/export-sample.mjs`） |
| `scripts/check-docs.mjs` | 校验 README / CHANGELOG / `docs/*.md` 的相对链接与标题锚点；`npm run docs:check` |
| `scripts/generate-version-graph.mjs` | 读取本地 Git 分支 / 标签 / 父提交，生成 `docs/version-graphs/version-topology.svg` 与 `commit-topology.svg`；`npm run graph:versions`（手动运行，不创建 tag / commit / push）；支持 `--repo` / `--out`（测试用） |
| `scripts/preview-version.mjs` | 为指定 tag / 分支 / 提交建立 `.versions/<安全名称>` detached worktree，必要时 `npm ci` + `npm run build`，在第二个端口启动该版本；`npm run preview:version -- <ref> --port 4174`；不修改当前工作区，不自动发布 |
| `scripts/check-renpy-link.mjs` | Ren'Py 对接自检：隔离启动器（随机端口、临时 `STAGELAB_CONFIG_DIR`、fake SDK / fake 工程）验证 `/api/renpy/*` 与浏览器弹窗；输出截图 29–31；`npm run check:renpy`（需先 `npm run build` + Chrome） |
| `scripts/serve.mjs` | 本地启动器：静态 `dist/`、会话令牌、终端 NDJSON API、Ren'Py 对接 API、后端日志、端口回退、打开浏览器；`npm run preview` / `npm run launch` / `StageLab.bat` |
| `scripts/check-server-api.mjs` | 启动器 API 冒烟测试（需服务已启动）：鉴权、跨站、流式执行、并发、停止、后端日志；`npm run check:server` |
| `StageLab.bat` | Windows 双击启动：Node 检测、首次构建、`node scripts/serve.mjs --open` |
| `Writer.bat` | 局域网模式启动并打开 `/writer/`（调用 `StageLab.bat --lan --open-writer`）；适合 Android 同 Wi-Fi 使用 |
| `scripts/gen_writer_icons.py` | 用 Pillow 生成「墨稿」PWA 图标（192 / 512 / maskable 512 / Apple 180）；输出到 `public/writer/` |
| `public/writer/` | 「墨稿」写作 PWA 静态资源（`index.html` / `app.js` / `writer.css` / `manifest.webmanifest` / `sw.js` / 图标）；构建时原样复制到 `dist/writer/` |
| `npm run writer` | 启动局域网模式并打开 `/writer/`（`--lan --open --open-writer`）；终端 API 禁用 |

演示素材全部原创、程序化生成；重新生成会覆盖 `src/seedAssets.generated.ts` 与 `public/demo/`，请在干净工作区执行并检查差异。

### 7.1 本地启动器 HTTP API（`scripts/serve.mjs`）

| 方法 / 路径 | 鉴权 | 请求 / 响应 |
|---|---|---|
| `GET /api/session` | 拒绝跨站；同源可用 | 返回 `{ app: 'renpy-stagelab', token, cwd, platform, node, port, logsFile, serverTime, terminal: { enabled, timeoutMs, maxOutputChars } }` |
| `GET /api/server-logs` | `X-StageLab-Token` + 同源 | `{ entries: ServerLogEntry[], logsFile }`（最近 300 条） |
| `POST /api/terminal/exec` | `X-StageLab-Token` + 同源 | 请求 `{ command }`；`200` 返回 `application/x-ndjson` 流（`start / stdout / stderr / exit / error`）；非 POST `405`；空 / 过长命令 `400`；已有命令运行 `409`；禁用终端 `403` |
| `POST /api/terminal/stop` | `X-StageLab-Token` + 同源 | 请求 `{}`；返回 `{ ok: true, stopped: boolean, pid? }` |
| `GET /api/renpy/status` | `X-StageLab-Token` + 同源 | 返回配置、检测结果、`lastSync`、`configFile`、`limits`、`backend`、`linkEnabled`；见 3.18 的 `RenpyLinkStatus` |
| `POST /api/renpy/config` | 同上 | 请求 `{ sdkPath, projectPath }`；规范化路径并保存（目标工程变化清空 `lastSync`），返回 `RenpyLinkStatus` |
| `GET /api/renpy/browse?path=&for=sdk\|project` | 同上 | 返回 `{ path, parent, home, roots, purpose, current: { isSdk, isProject }, entries: [{ name, path, isSdk, isProject }], truncated }`；目录不可读 / 不存在 400 |
| `POST /api/renpy/sync/begin` | 同上 | 请求 `{ batchId, backup }`；返回 `{ ok: true, batchId, projectPath, gameDir, backup, backupDir, protectedCore, maxFileBytes }`；工程无效 409 |
| `POST /api/renpy/sync/file` | 同上 | 请求 `{ batchId, path, encoding: 'utf8' \| 'base64', content, backup }`；返回 `{ ok: true, path, bytes, existed, backedUp, backupPath }`；不安全路径 / 扩展名 / base64 无效 400，受保护核心 403，超过 32MB 413，工程无效 / 不可写 409，请求体过大 413 |
| `POST /api/renpy/sync/finish` | 同上 | 请求 `{ batchId, filesWritten, filesSkipped, bytes, backup, backupDir, mode }`；写 `lastSync`，返回 `{ ok: true, lastSync }` |
| `POST /api/renpy/lint` | 同上 | 运行 `<SDK>/renpy.exe\|renpy.sh "<工程>" lint "<配置目录>/last-lint.txt" --error-code`；返回 `RenpyLintResult`；并发 / SDK 或工程无效 409；启动失败 500；报告文本优先于 stdout/stderr；超时默认 120s、输出上限约 400KB |
| `POST /api/renpy/launch` | 同上 | detached 运行 `<SDK>/renpy.exe\|renpy.sh "<工程>" run`（stdio ignore）；返回 `{ ok: true, pid, projectPath, executable, command }`；SDK / 工程无效 409；启动失败 500；服务端不跟踪 / 不终止游戏 |
| `POST /api/renpy/open-folder` | 同上 | 请求 `{ target: 'sdk' \| 'project' }`；用系统文件管理器打开已配置路径；返回 `{ ok: true, target, path }`；未配置 / 不存在 409 |

所有 `/api/*` 响应都带 `Cache-Control: no-store` 与 `X-Content-Type-Options: nosniff`，不设置 CORS 响应头。鉴权失败：缺少 / 错误令牌 `401`，`Origin` 不属于当前端口或 `Sec-Fetch-Site: cross-site` → `403`。完整说明与安全模型见 [launcher-and-terminal.md](launcher-and-terminal.md)，实现解析见 [architecture.md](architecture.md#15-本地启动器日志与终端)。

`/api/renpy/*` 额外受功能开关限制：仅当本地终端启用且非 LAN 模式时可用（`STAGELAB_DISABLE_RENPY=1` 或 `STAGELAB_DISABLE_TERMINAL=1` 时返回 403 并说明原因）；LAN 模式所有 `/api/*` 一律 403。配置 / `lastSync` 写入 `~/.stagelab/renpy-link.json`（`STAGELAB_CONFIG_DIR` 可覆盖），Lint 报告写入同目录 `last-lint.txt`。启动的游戏是 detached 进程，服务端不提供停止接口；终端 `/api/terminal/stop` 不会停止它。

`--lan` / `npm run writer` / `Writer.bat` 启动的局域网模式：绑定 `0.0.0.0`，**所有 `/api/*` 直接返回 403**（不返回 token，不暴露日志与终端）；`--open-writer` 让本地浏览器打开 `/writer/`。`serveStatic` 对 `/writer/` 这类目录自动补 `index.html`，`/writer` 会 302 到 `/writer/`；`.webmanifest` 返回 `application/manifest+json`。

## 8. 相关文档

- 使用：[user-guide.md](user-guide.md)
- 导出：[export-and-renpy-guide.md](export-and-renpy-guide.md)
- 数据字段：[data-and-script-reference.md](data-and-script-reference.md)
- 开场 / 菜单 / 多套 UI：[menus-and-splash-guide.md](menus-and-splash-guide.md)
- Steam 成就与 Steamworks 清单：[steam-achievements-guide.md](steam-achievements-guide.md)
- 本机 Ren'Py SDK 对接：[renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md)
- 架构：[architecture.md](architecture.md)
- 测试：[testing-and-acceptance.md](testing-and-acceptance.md)
- 排错：[faq-troubleshooting.md](faq-troubleshooting.md)
- 一键启动 / 日志 / 终端：[launcher-and-terminal.md](launcher-and-terminal.md)
