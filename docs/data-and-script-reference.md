# 数据结构与生成脚本参考

本文是 StageLab 的**数据字典与规则参考**：工程 JSON schema、事件字段、默认值、时间语义、预览规则、表达式与体检规则。  
生成脚本的实际文本示例与 Ren'Py 接入，见 [export-and-renpy-guide.md](export-and-renpy-guide.md)；实现细节见 [architecture.md](architecture.md) 与 [api-reference.md](api-reference.md)。

## 顶层工程（Project）

```ts
interface Project {
  schemaVersion: 1;
  id: string;
  name: string;
  subtitle: string;
  author: string;
  resolution: { width: number; height: number };
  startStageId: string | null;
  assets: Asset[];
  characters: CharacterDef[];
  variables: VariableDef[];
  stages: Stage[];
  customFiles: ScriptFile[];
  scriptOverrides: Record<string, string>; // key = 文件名，如 "script.rpy"
  features: FeatureDef[];                 // 可复用游戏功能（成就浏览库 / 存档 / 读档 / 设置 / 菜单入口 / 自定义）
  uiButtons: UiButtonDef[];               // 舞台级 UI 按钮（按 uiSetId 归属 UI 套件）
  uiSets: UiSetDef[];                     // 多套 UI：第一套是新游戏默认；时间轴 ui_switch 改变活动套件，condition 仅作备用
  dialogueUi: DialogueUiSettings;         // { enabled: boolean }；默认 false，启用后生成 say / nvl 覆盖
  opening: OpeningConfig;                 // 开场工作室 Logo 序列（label splashscreen）
  steam?: SteamSettings;                  // Steam 对接：{ appId: string }；空字符串 = 仅本地成就
  typography: TypographySettings;         // ADV / NVL 全局字体：{ advFontId, nvlFontId }（字体素材 id 或 null）
  nvlRetro: boolean;
  createdAt: string;  // ISO 8601
  updatedAt: string;  // ISO 8601，每次 mutate 更新（导入时更新）
}
```

| 字段 | 说明 |
|---|---|
| `schemaVersion` | 固定为 `1`；工程 JSON 导入时不是 1 会被拒绝 |
| `id` | 工程内部 ID；导入缺省时自动生成 |
| `name` / `subtitle` / `author` | 显示在顶栏、导出统计与导出 README 中；`name` 也用于 ZIP 文件名 |
| `resolution` | 数据模型与 ATL 距离计算使用；**预览固定 1920×1080 设计空间**，建议保持 1920×1080 |
| `startStageId` | 起始舞台；`label start` 跳转到它；无效时体检报 `start-stage`，编译回退到第一个舞台 |
| `assets` / `characters` / `variables` / `stages` | 工程的四个核心集合 |
| `features` / `uiButtons` | 「界面」页的功能库与舞台按钮；旧工程 JSON / IndexedDB 缺失时会自动补为空数组。字段见下文「功能与 UI 按钮」 |
| `uiSets` / `dialogueUi` / `opening` | 「开场菜单」页的多套 UI（四类菜单、菜单按钮、备用条件与每套的对话 / NVL 界面）、工程级对话界面开关与开场 Logo 序列；旧工程缺失时自动补默认 UI 套件、`dialogueUi = { enabled: false }`、默认对话 / NVL 配置与空开场。字段见下文「开场、菜单与多套 UI 套件」 |
| `steam` | 可选；`{ appId: string }`，Steam App ID（纯数字字符串；空 = 仅本地成就）。旧工程缺失时补 `{ appId: '' }`；`appId` 非法非空由体检 `steam-app-id` 报 error；不影响 `schemaVersion`。字段见下文「Steam 成就与 Steamworks 清单」 |
| `typography` | `TypographySettings`：`{ advFontId: string | null; nvlFontId: string | null }`。ADV（常规舞台）与 NVL（全屏文字页）分别引用的字体素材 id；`null` = 沿用目标工程 GUI 默认字体。旧工程缺失时归一化为两项 `null`；引用缺失 / 非 TTF·OTF 素材时体检 `typography-font-missing` 警告并回退默认。字段见下文「字体与排版」 |
| `customFiles` | 手写 `.rpy` 文件数组（不参与自动生成） |
| `scriptOverrides` | 自动生成文件名到覆盖内容的映射；存在时导出与代码视图使用覆盖内容 |
| `nvlRetro` | 新建 NVL 事件时的默认复古预览开关；不影响导出脚本 |
| `createdAt` / `updatedAt` | 字符串时间戳；新建 / 导入 / 每次 `mutate` 更新 |

**工程 JSON 导入要求**（`sanitizeImportedProject`）：根对象、`schemaVersion === 1`、`stages / assets / characters / variables` 为数组、`stages.length > 0`、每个舞台有字符串 `id` 与数组 `events`。缺失的可选字段会补齐默认值（时间戳、图坐标、转场、时长、`customFiles`、`scriptOverrides`、`nvlRetro`、`features`、`uiButtons`、`uiSets`、`dialogueUi`、`opening`、`steam`、`typography` 等）；功能缺少 `achievements` 时会补为空数组；没有 `uiSets` 时创建默认 UI 套件，没有 `opening` 时为空开场（不添加演示 Logo），旧舞台按钮缺少 / 使用无效 `uiSetId` 时归入默认套件。每套 UI 缺失 `dialogue` / `nvl` 或其中字段时补默认面板、名牌与 6 个 ADV + 6 个 NVL 快捷按钮，数值夹紧、未知快捷按钮动作回退、重复 id 重新生成；`Project.dialogueUi` 缺失补 `{ enabled: false }`。旧成就缺失 / 空白 `steamApiName` 时按内部 id 推导，`rare` 缺失补 `false`，`iconAssetId` 缺失补 `null`；`Project.steam` 缺失补 `{ appId: '' }`；`Project.typography` 缺失补 `{ advFontId: null, nvlFontId: null }`；角色缺失 `textColor` / `fontId` 时分别补 `undefined` / `null`。数据被强制当作 `Project` 使用，**不会逐字段校验事件类型**，所以手工改 JSON 时请对照本文档。

**Ren'Py 开发对接不改变工程 schema**：`schemaVersion` 仍为 `1`，`Project` 字段没有因本机 SDK 同步 / Lint / 启动而变化。SDK 与目标工程路径、`lastSync`、Lint 报告保存在本机 `~/.stagelab/renpy-link.json` / `last-lint.txt`（`STAGELAB_CONFIG_DIR` 可覆盖），不属于工程 JSON 或 IndexedDB，详见 [renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md)。

## 功能（FeatureDef）

功能是工程级可复用能力；「界面」页的按钮通过 `featureId` 绑定功能。用户视角的操作说明见 [ui-editor-guide.md](ui-editor-guide.md)。

```ts
type FeatureKind =
  | 'achievements' | 'save' | 'load' | 'preferences' | 'custom'
  | 'settings_menu' | 'ingame_menu' | 'pause_menu';
type CustomActionType = 'show_screen' | 'show_menu' | 'jump';

interface AchievementDef {
  id: string;
  title: string;
  description: string;
  hint: string;        // 未解锁时显示的提示
  condition: string;   // 解锁条件（工程变量表达式）；留空 = 始终解锁
  steamApiName?: string;      // Steamworks API 名称；留空按内部 id 推导（如 ach-first-step → ACH_FIRST_STEP）
  rare?: boolean;             // StageLab 成就墙 / 清单的稀有标记；不是 Steam API 字段
  iconAssetId?: string | null; // 小图标素材 id；必须指向图片素材（Steamworks 推荐 256×256 方形）
}

interface FeatureDef {
  id: string;
  name: string;                 // 编辑器显示名；同时作为成就浏览 screen 标题
  description?: string;
  kind: FeatureKind;
  achievements: AchievementDef[]; // 仅 kind = achievements 使用；其他类型为空数组
  actionType?: CustomActionType;  // 仅 kind = custom；缺省按 show_screen
  target?: string;                // 仅 kind = custom；screen / menu / label 名
  createdAt: number;
  updatedAt: number;
}
```

| 字段 | 说明 |
|---|---|
| `kind` | `achievements` = 成就浏览库（生成数据、解锁函数、modal screen）；`save` / `load` / `preferences` = 生成 `ShowMenu("save" / "load" / "preferences")`；`settings_menu` / `ingame_menu` / `pause_menu` = 打开「开场菜单」页的自定义设置 / 游戏进行中 / 暂停菜单，分别生成 `Show("stagelab_menu_settings" / "stagelab_menu_ingame" / "stagelab_menu_pause")`；`custom` = 由 `actionType` + `target` 决定动作 |
| `achievements[].condition` | 使用 [条件表达式（expr）](#条件表达式expr) 支持的子集；解析失败会在体检中报 `achievement-condition`。导出后由 `stagelab_achievements_check()` 在每次 interaction 开始时于 Ren'Py store 中 `eval`（空条件视为始终解锁，求值异常跳过）；首次满足时 `achievement.grant` + `sync`，之后由 `achievement.has` 保持解锁，不因变量回落撤销。详见「Steam 成就与 Steamworks 清单」 |
| `achievements[].steamApiName` | Steamworks API 名称；有效格式字母开头、字母 / 数字 / 下划线、4–128（建议大写 `ACH_*`）；跨库大小写不敏感唯一；留空时按内部 id 推导；非法 / 风格 / 重复由体检对应代码报告；生成代码在非法时回退为推导安全名 |
| `achievements[].rare` | 可选的 StageLab 稀有标记；写入成就墙 `稀有` 徽标 / 生成 screen 的 `· 稀有` 标题后缀 / Steamworks 清单 `rare`；**不是 Steam API 字段**，Steam 稀有展示由 Valve 按全球解锁率判定 |
| `achievements[].iconAssetId` | 可选的小图标素材 id；须为图片素材（`ui` / `sprite` / `background` 或 MIME `image/*`）；缺失 / 非图片由 `achievement-icon` warning；规格由 `achievement-icon-size`（warning / info）提示；生成 screen 以 56×56 显示，缺失回退为 ★ / ☆ |
| `actionType` / `target` | `custom` 必填 `target`，且必须是合法标识符；`show_screen` → `Show(target)`，`show_menu` → `ShowMenu(target)`，`jump` → `Jump(target)` |
| `createdAt` / `updatedAt` | 毫秒时间戳；每次更新刷新 `updatedAt` |

生成名称（由 `src/lib/ui.ts` 的 `featureScreenName` 计算）：

- 成就浏览 screen：`stagelab_feature_<id 净化后的标识符>`，例如 `feature-achievements` → `stagelab_feature_feature_achievements`；
- 自定义功能的 `Show` / `ShowMenu` / `Jump` **直接使用 `target`**，StageLab 不会为它生成 screen。
- 三种菜单入口功能的动作由 `featureActionExpression` 生成（`Show("stagelab_menu_*")`），菜单 screen 本身由 `stage_frontend.rpy` 按 UI 套件生成；如果 UI 套件缺失或为空，体检报 `ui-set-missing`，请在「开场菜单」页确认默认套件存在。

## Steam 成就与 Steamworks 清单

```ts
interface SteamSettings { appId: string }      // 纯数字字符串；空 = 仅本地成就
// Project.steam?: SteamSettings；schemaVersion 仍为 1
```

- **界面类型**：`AppTab` 增加 `'achievements'`（顺序 stage / routes / ui / frontend / achievements / assets / variables / scripts）；它只影响导航，不进入工程 JSON。`AchievementsView` 与「界面」页共享 `features[].achievements` 数据。
- **App ID**：`appId` 先 trim；合法值 1–10 位数字且 `1..4294967295`（`isValidSteamAppId`）；空字符串合法（仅本地成就）；非空非法由体检 `steam-app-id` error。生成代码使用 `normalizedSteamAppId`（去掉前导 0）写 `define config.steam_appid = <数字>`，位置在 `stage_ui.rpy` 文件头之后、成就 screen / 数据之前；即使工程没有任何成就，只要 App ID 合法也会生成；空 / 非法不生成。若目标项目 `options.rpy` 已定义同名项，只保留一处。
- **API 名称**：`steamApiName` 留空 / 空白时使用 `deriveSteamApiName(id)` 推导（去 `ach[-_]` 前缀 / 非字母数字转 `_` / 转大写 / 加 `ACH_` 前缀 / 截断 128 字符；无法得到合法值时回退 `ACH_ACHIEVEMENT`）；`achievementApiName()` 返回填写值（若有）否则推导值；`safeSteamApiName()` 在填写值非法时回退推导值（供生成代码 / 注册使用）；`uniqueSteamApiName(project, preferred, excludeId?)` 保证跨库大小写不敏感唯一（冲突加 `_2`、`_3`…）。合法：`/^[A-Za-z][A-Za-z0-9_]{3,127}$/`；风格：`/^ACH_[A-Z0-9_]+$/`（不满足为 warning）。新成就默认 `ACH_NEW_ACHIEVEMENT`（占用时 `_2`…，成就页 / 新建功能时）；复制成就默认 `<源 API 名称>_COPY` 并去重；直接调用 `makeAchievement()` 则按 id 推导。
- **默认值与旧工程**：种子成就显式 API 名称：`ach-first-step` → `ACH_FIRST_STEP`、`ach-after-rain` → `ACH_AFTER_RAIN`、`ach-rooftop-wind` → `ACH_ROOFTOP_WIND`、`ach-old-school` → `ACH_OLD_SCHOOL`、`ach-remembered-rain` → `ACH_REMEMBERED_RAIN`；仅最后一项 `rare: true`；图标均 `null`；`steam.appId` 为 `''`。空白工程同样 `steam: { appId: '' }`。旧 JSON / IndexedDB 导入：缺失 / 空白的 `steamApiName` 按内部 id 推导，`rare: false`，`iconAssetId: null`，`steam.appId: ''`（见 `sanitizeImportedProject`）。
- **内部 id 与本地成就**：`achievement.register` 的本地名称始终是内部 `id`（不是 API 名称）；跨成就库内部 id 不能重复（`achievement-id-duplicate` error，单库内重复仍是既有 `achievement-id` error）。Steam API 名称映射通过 `register(id, steam=API_NAME)` 的 `steam=` 参数完成。
- **图标**：`iconAssetId` 为任意图片素材（`ui` / `sprite` / `background` 或 MIME `image/*`）；页面「上传图标」调用 `createAssetFromFile(file, 'ui', project)` 新建 UI 素材并引用；`icon` 路径取素材的 `fileName`（相对 `game/`，例如 `ui/icon-512.png`）。规格：推荐 256×256 方形 PNG/JPG，最小 64×64；`achievementIconIssues` 对非正方形 / 最小边 <64 给警告，对 512 等非 256 方形给推荐提示，宽高未知给提示；缺失 / 非图片由 `achievement-icon` warning，生成 screen / 清单回退无图标。游戏内成就浏览 screen 以 56×56 显示图标；Steamworks 图标需在后台上传。
- **解锁条件**：`condition` 为工程变量表达式子集；空 = 始终解锁；生成代码在每次 interaction 开始由 `stagelab_achievements_check()` 中 `eval`；异常跳过（保持未解锁）；首次满足 `achievement.grant(id)` 并 `achievement.sync()`；`achievement.has` 为真后不再处理，本地 persistent 不撤销。条件只在 interaction 开始时求值，一次 interaction 内的临时变化可能观察不到。
- **生成代码顺序**（`stage_ui.rpy`，`generateUi`）：文件头 → `define config.steam_appid`（合法非空时）→ 每个成就库的 `_data` / `_rows` / `_progress` / screen（screen 数据含 `steam / rare / icon`；`_rows` 读取 `achievement.has`；图标 56×56 或 ★/☆；稀有标题后缀）→ 全局 `stagelab_achievement_entries` / `stagelab_achievements_check()` / 注册循环 / `config.start_interact_callbacks.append(...)`（仅当至少一个成就；`steam` 用 `safeSteamApiName`）→ 各舞台按钮 screen。关闭注释时只省略注释。
- **Steamworks 清单**：`buildSteamAchievementManifest(project)` 返回 `{ schemaVersion: 1, generator: 'RenPy StageLab', projectName, appId, generatedAt, note, achievements: [{ apiName, name, description, rare, icon, hint, condition, localId }] }`；`icon` 为相对 `game/` 的路径或 `null`；`appId` 为配置原始 trim 值。页面「下载 Steamworks 清单」文件名 `<safeFileName(projectName)>-steam-achievements.json`；ZIP 根目录在**有 ≥1 个成就或 App ID 非空**时包含 `STEAM_ACHIEVEMENTS.json`（空白且无 App ID 不包含）；直接 Ren'Py 对接同步只写 `game/`，不写该清单 / README。它是对照清单，**不是 Steamworks 官方导入格式**，也不会被上传。
- **校验**：新增 `steam-app-id`、`achievement-steam-name`、`achievement-steam-name-style`、`achievement-steam-name-duplicate`、`achievement-id-duplicate`、`achievement-icon`、`achievement-icon-size`；未设置图标、空 App ID、仅描述为空、标题重名只作为页面就绪度提示（`steamAchievementReadiness`），不进入校验器；既有 `achievement-id` / `achievement-condition` / `achievement-empty-text` 保留。演示工程仍 0 error / 0 warning。完整字段 / 工具函数见 [steam-achievements-guide.md](steam-achievements-guide.md) 与 [api-reference.md](api-reference.md)。
- **样本 / 截图**：干净样本 `samples/rain-letter-renpy.zip` 为 2,723,268 字节（含 `STEAM_ACHIEVEMENTS.json`、5 个成就、appId 空、1 个稀有）；E2E 截图 `32-achievements-editor.png` / `33-achievements-steamworks.png` 为 E2E 运行状态（App ID 480、2 个稀有、21 个素材、512×512 提示），不是纯种子或真实 Steamworks。

## UI 按钮（UiButtonDef）

```ts
interface UiButtonDef {
  id: string;
  name: string;                 // 编辑器显示名，不导出
  stageId: string;              // 所属舞台；按钮只在该舞台显示
  uiSetId?: string;             // 所属 UI 套件；缺省 / 无效时归入默认套件（uiSets[0]）
  featureId: string | null;     // 绑定功能；缺失 / null 时体检报错并在编译时跳过
  label: string;                // 按钮文字（显示在 Ren'Py 按钮上）
  x: number;                    // 按钮中心 X，归一化 0..1（相对 1920）
  y: number;                    // 按钮中心 Y，归一化 0..1（相对 1080）
  width: number;                // 设计像素，宽 48..1600
  height: number;               // 设计像素，高 32..600
  backgroundColor: string;      // 6 位十六进制
  hoverColor: string;           // 悬停背景色
  textColor: string;            // 文字色
  borderColor: string;          // 描边色
  borderWidth: number;          // 0..6 px
  radius: number;               // 0..32 px（9-slice SVG 圆角）
  fontSize: number;             // 12..72 px（设计空间）
  visibleCondition?: string;    // 可选；条件为真时才显示按钮
  note?: string;                // 编辑器备注
  createdAt: number;
  updatedAt: number;
}
```

| 约束 / 规则 | 说明 |
|---|---|
| 位置与尺寸 | 位置为按钮中心；UI 编辑器会把中心与尺寸夹到 1920×1080 画面内。编译时也会再次夹紧（`clampButtonSize` / `clampButtonCenter`） |
| 所属 UI 套件 | `uiSetId` 指向 `uiSets` 中某套；缺省或指向不存在的套件时按默认套件（`uiSets[0]`）处理，sanitize 会把它归入默认套件。单套 UI 时全部按钮属于默认套件；多套 UI 时，「界面」页按当前舞台 + 当前 UI 套件过滤与新建按钮 |
| 尺寸预设 | 主操作 420×96、标准 320×80、紧凑 240×64、图标 88×88、长条 560×88、卡片 560×120；可在编辑器中一键套用，也可输入任意合法宽高 |
| 颜色 | 只接受 `#rrggbb`（可输入 3 位简写，编辑器取色器产生 6 位）；非法值体检 warning，编译回退默认色 |
| 按钮文案 | 生成 screen 时按 Ren'Py 文本规则转义（`[[` / `{{` 等）；`name` 仅用于编辑器 |
| 可见条件 | 使用工程变量表达式；为空 = 始终显示。编译为 screen 中 `if 条件:` 包裹的按钮；UI 编辑器预览始终绘制，舞台预览按当前预览变量求值 |
| 默认生成 | 点击功能行的「＋ 按钮」时：宽 320、高 80、中心 `(0.84, 0.10 + 0.09 × 该舞台已有按钮数)`（夹紧到 0.88 内）；名称与文案默认取自功能名；样式默认 `#1b2438 / #2c3a56 / #f7f1e6 / #ff9d72`、2px 描边、14px 圆角、26px 字号；存档 / 读档 / 设置偏蓝、自定义偏紫 |
| 生成 screen 名称 | 仅默认套件有按钮时：`stagelab_ui_<舞台 label 净化后的标识符>`；例如 `stage_classroom_dusk` → `stagelab_ui_stage_classroom_dusk`。存在带有效条件的非默认套件按钮时：每个有按钮的套件生成 `stagelab_ui_<setSlug>_<舞台 label>`，舞台级 `stagelab_ui_<舞台 label>` 变成分发 screen（`zorder 150`，`if / elif / else` + `use`）。同一工程重复 label 时编译器会追加 `_2` 等后缀，但应优先修复 `stage-label-duplicate` |
| 生成 assets | 每个有效舞台按钮输出 `ui/generated/stagelab_button_<按钮 id 净化后的标识符>_idle.svg` 与 `_hover.svg`（96×96 9-slice 源图）；菜单按钮也使用同一目录与命名规则 |
| 引用清理 | 删除舞台时一并删除其按钮；复制舞台时按钮随舞台复制（新 id）；删除功能时连带删除引用它的舞台按钮与菜单按钮（编辑器会确认，可撤销）；删除非默认 UI 套件时连带删除属于它的舞台按钮，并把引用它的时间轴 `ui_switch` 事件改为默认 UI |

> 按钮是**舞台级 UI**：不写入 `StageEvent[]`，不参与时间轴与预览 Cue 计算；编译时由 `script.rpy` 负责切舞台的 `hide screen` / `show screen`。详见 [ui-editor-guide.md](ui-editor-guide.md#7-导出后发生了什么)。多套 UI 的活动分发、备用条件与时间轴切换见 [menus-and-splash-guide.md](menus-and-splash-guide.md)。

## 开场、菜单与多套 UI 套件

用户操作、浮层入口与验收见 [menus-and-splash-guide.md](menus-and-splash-guide.md)。开场 Logo 与 UI 套件都保存在工程 JSON / IndexedDB 中；开场是工程级数据，不随 UI 套件变化。

### 开场（OpeningConfig / StudioLogoDef）

```ts
interface StudioLogoDef {
  id: string;
  name: string;                  // 编辑器显示名，不导出
  imageAssetId: string | null;   // 图片素材（背景 / 立绘 / UI）；null = 不显示图片
  title: string;                 // 画面 72% 高度，56px 粗体
  subtitle: string;              // 画面 81% 高度，22px
  backgroundColor: string;       // 6 位十六进制
  textColor: string;             // 标题 / 副标题文字色
  hintText: string;              // 允许跳过时显示在 93% 高度；关闭跳过后不导出
  duration: number;              // 展示秒数，0.4–30，保留 1 位小数
  fade: number;                  // 淡入淡出秒数，0–5，保留 2 位小数；0 = 不生成 Dissolve
  allowSkip: boolean;            // true = renpy.pause(duration)；false = hard=True
  note?: string;                 // 不进入脚本
  createdAt: number;
  updatedAt: number;
}

interface OpeningConfig {
  logos: StudioLogoDef[];        // 按数组顺序播放；为空 = 不生成 splashscreen
  createdAt: number;
  updatedAt: number;
}
```

| 项 | 说明 |
|---|---|
| 默认 Logo | `makeStudioLogo()`：`name: 工作室 Logo`、`title: Studio`、`subtitle: PRESENTS`、背景 `#0b0a10`、文字 `#f5efe2`、提示「点击继续」、时长 2.4 秒、淡入淡出 0.5 秒、`allowSkip: true` |
| 演示工程 | `opening.logos` 1 项：`id: logo-stagelab-demo`、标题 `StageLab`、副标题 `PRESENTS`、2.4 秒、0.5 秒、允许跳过、提示「点击继续」；演示 Logo 不是从素材库引用图片 |
| 空白工程 | `opening.logos` 为空 |
| 生成 | 第 N 个 Logo → `screen stagelab_splash_logo_<N>`（`add Solid(背景色)`、可选 `add "<image fileName>" xalign 0.5 yalign 0.38`、`text ... yalign 0.72 size 56 ... bold True`、`text ... yalign 0.81 size 22`、`allowSkip` 时的 `text ... yalign 0.93 size 18 color "#ffffff99"`）；`label splashscreen:` 依次 `show screen ...`、`$ renpy.pause(duration[, hard=True])`、`hide screen ...`，最后 `return`。`fade > 0` 时 `show` / `hide` 带 `with Dissolve(fade)` |
| 空开场 | 不生成 `label splashscreen` 与任何 `stagelab_splash_logo_*`；目标工程原有的 `label splashscreen` 不被改动 |
| 颜色 / 范围 | 非法颜色回退（背景 `#0b0a10`、文字 `#f5efe2`）；时长 / 淡入淡出在更新与生成时夹紧；体检对越界值 warning |
| 图片 | 仅当 `imageAssetId` 指向存在且类型不是 `bgm / sfx / voice` 的素材时输出 `add`；非图片 / 缺失素材体检告警并只显示文字 |
| 文本转义 | 标题 / 副标题 / 提示文字经 screen 文本转义：`[` → `[[`、`{` → `{{` |
| 与目标工程冲突 | 目标工程已有 `label splashscreen` 时与生成的同名 label 冲突；需先删除 / 改名旧 label |

### 多套 UI（UiSetDef / MenuScreenDef / MenuButtonDef）

```ts
type MenuKind = 'main' | 'settings' | 'ingame' | 'pause';

type MenuActionType =
  | 'start' | 'load' | 'save' | 'preferences' | 'open_settings' | 'close_menu'
  | 'main_menu' | 'quit'
  | 'pref_display_window' | 'pref_display_fullscreen'
  | 'pref_skip_seen' | 'pref_skip_all'
  | 'pref_transitions_all' | 'pref_transitions_none'
  | 'feature' | 'custom_screen' | 'custom_menu' | 'custom_jump';

interface MenuButtonDef {
  id: string;
  name: string;                  // 编辑器显示名，不导出
  label: string;                 // 按钮文案
  action: MenuActionType;
  featureId?: string | null;     // action === 'feature' 时绑定的功能
  target?: string;               // custom_screen / custom_menu / custom_jump 的目标标识符
  x: number; y: number;          // 按钮中心归一化坐标（0..1，相对 1920×1080）
  width: number; height: number; // 设计像素，宽 48–1600、高 32–600
  backgroundColor: string; hoverColor: string; textColor: string; borderColor: string; // #rrggbb
  borderWidth: number;           // 0–6 px
  radius: number;                // 0–32 px
  fontSize: number;              // 12–72 px
  visibleCondition?: string;     // 可选：StageLab 表达式子集；导出时包裹 if
  note?: string;                 // 不导出
  createdAt: number; updatedAt: number;
}

interface MenuScreenDef {
  id: string;
  kind: MenuKind;
  title: string; subtitle: string;          // 可留空；为空不生成对应 text
  backgroundAssetId: string | null;         // 可选背景图；按原始尺寸居中（不缩放）
  backgroundColor: string;                  // 纯色背景
  overlayColor: string; overlayOpacity: number; // 遮罩；0..1，>0.005 时生成带 alpha 的 Solid
  titleX: number; titleY: number;           // 归一化中心（0..1）
  titleSize: number; titleColor: string;    // 字号导出夹在 18–120
  subtitleX: number; subtitleY: number;
  subtitleSize: number; subtitleColor: string; // 字号导出夹在 12–80
  buttons: MenuButtonDef[];
  createdAt: number; updatedAt: number;
}

type DialogueUiMode = 'adv' | 'nvl';
type DialogueQuickAction =
  | 'rollback' | 'history' | 'skip' | 'auto'
  | 'save' | 'load' | 'quick_save' | 'quick_load'
  | 'preferences' | 'hide';

interface DialogueUiPanelDef {
  backgroundAssetId: string | null;   // 图片素材 id；null = 用下方纯色 / 生成 9-slice SVG
  backgroundColor: string;            // #rrggbb
  borderColor: string;                // #rrggbb
  borderWidth: number;                // 0–6
  radius: number;                     // 0–32
  backgroundOpacity: number;          // 0–1；也作用于描边
  padding: number;                    // 0–200；名牌不导出（文字居中）
  imageBorder: number;                // 0–96；图片 Frame 的九宫格边距
  x: number; y: number;               // 归一化中心（0..1，相对 1920×1080）
  width: number; height: number;      // 基础设计像素，宽 80–1920、高 48–1080
  scale: number;                      // 0.25–3；导出为 ATL zoom
}

interface DialogueNameboxDef extends DialogueUiPanelDef {
  enabled: boolean;                   // false 时不生成 namebox
}

interface DialogueUiButtonDef {
  id: string;
  label: string;
  action: DialogueQuickAction;
  x: number; y: number;               // 归一化中心
  width: number; height: number;      // 设计像素，宽 48–1600、高 32–600
  backgroundColor: string; hoverColor: string; textColor: string; borderColor: string;
  borderWidth: number;                // 0–6
  radius: number;                     // 0–32
  fontSize: number;                   // 12–72
  note?: string; createdAt: number; updatedAt: number;
}

interface DialogueUiDef {
  window: DialogueUiPanelDef;
  namebox: DialogueNameboxDef;
  buttons: DialogueUiButtonDef[];
}

interface NvlUiDef {
  window: DialogueUiPanelDef;
  buttons: DialogueUiButtonDef[];
  lineSpacing: number;                // 0–80 px
}

interface DialogueUiSettings { enabled: boolean; }

interface UiSetDef {
  id: string;
  slug: string;                  // 稳定 ASCII 标识（默认套件固定 default；新套件 set_2…）
  name: string;                  // 显示名；改名不影响生成 screen 名
  description?: string;
  condition: string;             // 备用条件；第一套忽略；活动 UI 为空（游戏尚未开始）时才参与匹配
  menus: Record<MenuKind, MenuScreenDef>;
  dialogue: DialogueUiDef;       // ADV 对话框 / 名牌 / 快捷按钮
  nvl: NvlUiDef;                 // NVL 窗口 / 行距 / 快捷按钮
  createdAt: number; updatedAt: number;
}
```

规则与默认值：

| 项 | 说明 |
|---|---|
| 默认 / 初始 | `uiSets[0]` 为默认套件（新游戏从它开始）；条件被忽略，不能删除、不能移动，slug 在 sanitize 时强制为 `default`（id 缺省为 `uiset-default`，名称默认「默认 UI」） |
| 游戏内生效顺序 | 新游戏 `label start` 写入 `stagelab_active_ui_set = <第一套 slug>`；之后每个 `ui_switch` 事件（时间轴「UI切换」坐标点）把活动套件改为目标 slug，并持续到下一个切换点。`stage_ui.rpy` / `stage_frontend.rpy` 的入口 screen 优先按活动 UI 选择套件；活动 UI 为空时才按备用条件回退 |
| 备用条件 | 非默认套件按数组顺序检查 `condition`；第一个为真者生效；都未命中时回退默认套件。留空不再报 warning；语法错误报 `ui-set-condition-syntax` 且该分支跳过。生成器只使用 `evaluateExpression(condition).ok` 的条件 |
| 条件作用域 | 使用 [条件表达式（expr）](#条件表达式expr)；校验时以变量初值为作用域，未声明变量按 falsy（不报语法错）；运行时写入 Ren'Py screen 的 `if` / `elif`，引用变量必须在目标项目中存在（在「变量」页声明） |
| 四类菜单 screen | 每套都生成 `stagelab_menu_<kind>_<setSlug>`；入口 `main_menu` / `stagelab_menu_settings` / `stagelab_menu_ingame` / `stagelab_menu_pause` 多套 UI 时优先按活动 UI `use`，活动 UI 为空才按备用条件 / 默认套件 `use`；单套 UI 保留旧的直接 / 条件逻辑 |
| 入口属性 | `main_menu` 带 `tag menu`（不绑定关闭键）；`stagelab_menu_settings` 为 `modal True` + `zorder 230` + `key "game_menu" action Hide("stagelab_menu_settings")`；`stagelab_menu_ingame` / `stagelab_menu_pause` 为 `modal True` + `zorder 220` + 各自的 `key "game_menu" action Hide("入口 screen")`。浮层显示时 Esc / 右键通过该 key 关闭浮层，而不是打开 Ren'Py 原生游戏菜单 |
| 默认菜单标题 | 开始：工程名 / 工程副标题（缺省 `MAIN MENU`）；设置：`设置` / `SETTINGS`；游戏进行中：`游戏菜单` / `IN-GAME MENU`；暂停：`暂停` / `PAUSED` |
| 默认画面字段 | 背景色 `#101522`、遮罩色 `#000000`；遮罩不透明度：开始 0.38、设置 0.45、游戏进行中 0.38、暂停 0.6；标题默认位置 / 字号：开始 (0.5, 0.26)/68、设置 (0.5, 0.12)/48、游戏进行中 (0.5, 0.13)/46、暂停 (0.5, 0.17)/56；副标题默认位置 / 字号：开始 (0.5, 0.35)/22、设置 (0.5, 0.20)/18、游戏进行中 (0.5, 0.21)/18、暂停 (0.5, 0.26)/20；标题色 `#fff6e9`、副标题色 `#e0b98a`。默认套件的 `backgroundAssetId` 在创建工程 / 导入旧工程时取工程首个背景（演示工程为「黄昏教室」，空白工程为 `null`）；之后新建 / 复制套件会继承默认套件 / 被复制套件的菜单（含背景） |
| 默认按钮（开始） | 开始游戏（`start`，420×88，y=0.56）、读取存档（`load`，420×74，y=0.67）、设置（`open_settings`，420×74，y=0.77）、退出游戏（`quit`，420×74，y=0.87）——4 个，x=0.5 |
| 默认按钮（设置） | 窗口模式（`pref_display_window`）、全屏模式（`pref_display_fullscreen`）、跳过：仅已读（`pref_skip_seen`）、跳过：全部（`pref_skip_all`）、转场：开启（`pref_transitions_all`）、转场：关闭（`pref_transitions_none`）、更多设置（原生）（`preferences`）、返回（`close_menu`）——8 个，默认 420×68（返回 420×72） |
| 默认按钮（游戏进行中） | 继续游戏（`close_menu`）、保存进度（`save`）、读取进度（`load`）、设置（`open_settings`）、返回开始菜单（`main_menu`）、退出游戏（`quit`）——6 个，420×68 |
| 默认按钮（暂停） | 继续游戏（`close_menu`）、保存进度（`save`）、读取进度（`load`）、设置（`open_settings`）、返回开始菜单（`main_menu`）、退出游戏（`quit`）——6 个，420×68 |
| 默认按钮样式 | 开始菜单偏暖（`#1b2438 / #2c3a56 / #f7f1e6 / #ff9d72`，字号 28）；设置偏青绿（`#122b30 / #1b3c43 / #eafff9 / #7fe0d0`，字号 26）；游戏进行中偏蓝（`#1d293c / #2e3f58 / #f4f7fb / #7fb6d9`，字号 24）；暂停偏红（`#2a1a22 / #3d2632 / #fff0f0 / #ffb7b7`，字号 24）；描边 2、圆角 14 |
| 新建 / 复制套件 | `addUiSet()` 克隆默认套件的四类菜单与菜单按钮（新 id）、名称去重后的「路线 / DLC UI」、slug `set_N`、备用条件为空、不复制舞台按钮；`duplicateUiSet()` 克隆指定套件（名称加「副本」、slug 重新分配、条件清空、新 id）；显示名可改，slug 在界面中只读（自动生成） |
| 删除 / 排序 | 默认套件拒绝删除与移动；删除非默认套件同时删除其菜单、菜单按钮与该套件的舞台按钮，并将指向它的全部 `ui_switch.uiSetId` 改为默认套件；`moveUiSet` 只改变备用条件与默认插入目标循环顺序 |
| 手动覆盖 | `stage_frontend.rpy` 被覆盖时导出尊重覆盖内容，但仍生成菜单按钮 SVG；需自行保证覆盖内容与 SVG 路径一致 |

动作与生成结果（`menuActionExpression`）：

| 动作 | 生成 | 组合规则 / 备注 |
|---|---|---|
| `start` | `Start()` | 仅开始菜单（编辑器动作列表）；开始菜单中直接输出，不包裹 `Hide` |
| `load` | `ShowMenu("load")` | 开始 / 游戏进行中 / 暂停菜单提供；依赖默认 `load` screen；浮层中包裹 `Hide` |
| `save` | `ShowMenu("save")` | 仅游戏进行中 / 暂停菜单提供；依赖默认 `save` screen；浮层中包裹 `Hide` |
| `preferences` | `ShowMenu("preferences")` | 四类菜单提供；依赖默认 `preferences` screen；浮层中包裹 `Hide` |
| `open_settings` | 开始菜单中 `Show("stagelab_menu_settings")`；游戏进行中 / 暂停菜单中 `[Hide("当前入口"), Show("stagelab_menu_settings")]` | 设置菜单中跳过；从浮层打开设置会先隐藏当前菜单，关闭设置后直接回到游戏；从开始菜单打开设置叠在主菜单上，关闭后回到开始菜单 |
| `close_menu` | `Hide("stagelab_menu_<kind>")` | 开始菜单中跳过；浮层中仅隐藏自身入口 |
| `main_menu` | `MainMenu(confirm=True)` | 仅游戏进行中 / 暂停菜单提供；浮层中包裹 `Hide` |
| `quit` | `Quit(confirm=True)` | 开始 / 游戏进行中 / 暂停菜单提供；开始菜单中直接输出，浮层中包裹 `Hide` |
| `pref_display_window` / `pref_display_fullscreen` | `Preference("display", "window" / "fullscreen")` | 设置菜单；不包裹 `Hide` |
| `pref_skip_seen` / `pref_skip_all` | `Preference("skip", "seen" / "all")` | 设置菜单；不包裹 `Hide` |
| `pref_transitions_all` / `pref_transitions_none` | `Preference("transitions", "all" / "none")` | 设置菜单；不包裹 `Hide` |
| `feature` | 绑定功能的动作 | 功能无效则跳过；浮层中包裹 `Hide`（功能动作会让当前浮层隐藏后再执行） |
| `custom_screen` | `Show("target")` | 目标必须是合法标识符；否则体检 error 且跳过；浮层中包裹 `Hide` |
| `custom_menu` | `ShowMenu("target")` | 同上 |
| `custom_jump` | `Jump("target")` | 同上；请自行设计返回路径 |

- 组合规则：开始菜单（`kind === 'main'`，Ren'Py 原生主菜单 screen）内的动作直接输出，不包裹 `Hide`；`close_menu` 与 6 个 `pref_*` 直接输出（`close_menu` 本身为 `Hide(当前入口)`；`pref_*` 保持设置浮层打开）；其余浮层动作（包括 `open_settings`）生成 `[Hide("入口 screen"), 动作]`。因此从游戏进行中 / 暂停菜单打开设置时，当前浮层会先隐藏，关闭设置后直接回到游戏，不会留下下层 StageLab 浮层，也避免在原生 save / load / preferences 界面上方叠两个 modal；从开始菜单打开设置只是 `Show("stagelab_menu_settings")`，叠在主菜单上。设置内的 `preferences`（原生设置）、`feature`、自定义动作、`quit` / `main_menu` 等离开设置的动作为先隐藏设置再执行。设置 `zorder 230`、进行中 / 暂停 `zorder 220` 用于区分层级。
- 浮层关闭键：三个入口 screen 生成 `key "game_menu" action Hide("入口 screen")`；浮层显示时 Esc / 鼠标右键（`game_menu` 键位）关闭当前浮层，不会打开原生游戏菜单；开始菜单不绑定该键。没有生成用来打开浮层的按键（由舞台按钮 / 菜单按钮的 `Show(...)` 触发）。
- 菜单按钮可见条件解析失败 → 体检 error（`menu-button-condition`）且导出跳过；尺寸 / 颜色 / 描边 / 圆角 / 字号规则与舞台按钮相同（越界夹紧 / 回退，体检 warning / error）。
- 菜单按钮 SVG：`ui/generated/stagelab_button_<按钮 id 净化字>_{idle,hover}.svg`，96×96 9-slice；`getGeneratedFrontendAssets(project)` 为每个有效菜单按钮生成，导出时写入 `game/ui/generated/`。
- 舞台按钮套件规则：单套 UI 时保持 `stagelab_ui_<舞台 label>`（旧命名）与生成结果；多套 UI（或存在 UI 切换点）时，`stage_ui.rpy` 生成 `default stagelab_active_ui_set = ""`，每个有按钮的舞台的每个有按钮套件生成 `stagelab_ui_<setSlug>_<舞台 label>`（无 zorder），舞台级 `stagelab_ui_<舞台 label>` 成为 `zorder 150` 分发 screen：`if stagelab_active_ui_set:` 内按活动套件 `use`，外层 `elif condition` / `else` 作备用；活动套件没有按钮时不显示按钮且不 fallback；没有任何按钮的舞台不生成 screen。
- 功能与菜单入口：`settings_menu` / `ingame_menu` / `pause_menu` 三种 `FeatureKind` 的 `featureActionExpression` 分别是 `Show("stagelab_menu_settings" / "stagelab_menu_ingame" / "stagelab_menu_pause")`；其它功能类型的动作见上文功能表。

兼容性与清洗：

- 缺 `uiSets` → `sanitizeUiSets` 返回默认套件（`id: uiset-default`、`slug: default`、`name: 默认 UI`、条件为空、四类默认菜单、4 / 8 / 6 / 6 个默认按钮）；缺 `opening` → 空 `logos`（不添加演示 Logo）。
- 现有套件的缺省字段用默认菜单补齐；默认套件 slug 强制 `default`、条件强制为空；非默认套件 slug 不合法时净化为 `set_N`，重复时追加 `_2` 等后缀；id 重复时重新生成；菜单按钮 id 与舞台按钮 id 同池查重，未知 / 非法动作回退为对应默认按钮的动作；菜单按钮 / 菜单画面的数值字段缺失时回退默认。
- 旧 `uiButtons` 缺 `uiSetId`（或指向不存在的套件）→ 归入默认套件；其余字段与既有 `features` / `uiButtons` 清洗相同。
- `sanitizeImportedProject` 只做清洗，不校验菜单条件语法、菜单按钮目标 / 动作是否合理；这些由体检和编译器处理。手工改 JSON 时请对照本节与 [menus-and-splash-guide.md](menus-and-splash-guide.md)。

生成示例（`stage_frontend.rpy` 节选；假设第 2 套 UI slug 为 `set_2`、备用条件为 `route_akari`）：

```renpy
screen stagelab_splash_logo_1():
    add Solid("#0b0a10")
    text "StageLab" xalign 0.5 yalign 0.72 size 56 color "#f5efe2" bold True
    text "PRESENTS" xalign 0.5 yalign 0.81 size 22 color "#f5efe2"
    text "点击继续" xalign 0.5 yalign 0.93 size 18 color "#ffffff99"

label splashscreen:
    show screen stagelab_splash_logo_1 with Dissolve(0.5)
    $ renpy.pause(2.4)
    hide screen stagelab_splash_logo_1 with Dissolve(0.5)
    return

screen main_menu():
    tag menu
    if stagelab_active_ui_set:
        if stagelab_active_ui_set == "default":
            use stagelab_menu_main_default
        elif stagelab_active_ui_set == "set_2":
            use stagelab_menu_main_set_2
    elif route_akari:
        use stagelab_menu_main_set_2
    else:
        use stagelab_menu_main_default

screen stagelab_menu_settings():
    modal True
    zorder 230
    key "game_menu" action Hide("stagelab_menu_settings")
    use stagelab_menu_settings_default

screen stagelab_menu_pause():
    modal True
    zorder 220
    key "game_menu" action Hide("stagelab_menu_pause")
    if stagelab_active_ui_set:
        if stagelab_active_ui_set == "default":
            use stagelab_menu_pause_default
        elif stagelab_active_ui_set == "set_2":
            use stagelab_menu_pause_set_2
    elif route_akari:
        use stagelab_menu_pause_set_2
    else:
        use stagelab_menu_pause_default
```

### 对话 / NVL 界面（DialogueUiDef / NvlUiDef）

数据位于每套 `UiSetDef.dialogue` / `.nvl`，工程开关为 `Project.dialogueUi.enabled`。编辑器入口是顶部「对话界面」页；操作说明见 [ui-editor-guide.md](ui-editor-guide.md#10-对话与-nvl-界面页)。

| 面板字段 | 生成到 Ren'Py | 说明 |
|---|---|---|
| `x` / `y` | ATL transform 的 `xpos panel.x*1920`、`ypos panel.y*1080`（中心锚点 0.5 / 0.5） | 归一化中心；变换名 `stagelab_dialogue_<mode>_<part>_<slug>`（mode 为 adv / nvl，part 为 window / namebox） |
| `width` / `height` | `xysize (width, height)` | 基础设计像素；缩放不改变基础尺寸 |
| `scale` | `zoom scale` | 0.25–3；作用于整个面板（含文字） |
| `padding` | `padding (p, p, p, p)` | 仅对话框 / NVL 窗口；名牌不导出 |
| 图片背景 | `background Frame("<asset.fileName>", imageBorder, imageBorder)` | 仅图片类型素材；不生成对应 SVG |
| 纯色背景 | `background Frame("ui/generated/stagelab_dialogue_<mode>_<slug>_<window 或 namebox>.svg", border, border)` | 背景色 / 不透明度 / 描边 / 圆角生成 96×96 SVG |
| `namebox.enabled` | 仅 true 生成 `window id "namebox" style "namebox"` + `text who id "who"` | ADV 专属；文字居中；不改变 `Character(color=...)` |
| NVL `lineSpacing` | `vbox` 的 `spacing` | 默认 12；0–80 |

默认值：

| 对象 | 默认中心 / 尺寸 / 缩放 | 背景 / 描边 / 圆角 |
|---|---|---|
| ADV `window` | (0.5, 0.82) / 1400×240 / 1 | `#101522` @ 0.92 / `#ff9d72` 2px / 18 |
| ADV `namebox` | (0.28, 0.705) / 280×60 / 1 | `#1b2438` @ 0.96 / `#ff9d72` 2px / 12，`enabled: true` |
| NVL `window` | (0.5, 0.52) / 1500×760 / 1 | `#101522` @ 0.88 / `#ff9d72` 2px / 20 |
| 快捷按钮 | ADV 6 个 y=0.69；NVL 6 个 y=0.945；默认 92×44 | `#1b2438` / hover `#2c3a56` / 文字 `#f7f1e6` / 描边 `#ff9d72` 1px / 圆角 10 / 字号 20 |

默认快捷按钮：历史（`history`）、跳过（`skip`）、自动（`auto`）、存档（`save`）、读档（`load`）、设置（`preferences`）。引擎映射：

| `DialogueQuickAction` | 生成表达式 |
|---|---|
| `rollback` | `Rollback()` |
| `history` | `ShowMenu("history")` |
| `skip` | `Skip()` |
| `auto` | `Preference("auto-forward", "toggle")` |
| `save` / `load` | `ShowMenu("save")` / `ShowMenu("load")` |
| `quick_save` / `quick_load` | `QuickSave()` / `QuickLoad()` |
| `preferences` | `ShowMenu("preferences")` |
| `hide` | `HideInterface()` |

生成规则（仅在 `dialogueUi.enabled === true` 时）：

- `stage_frontend.rpy` 追加每套 UI 的 `screen stagelab_say_<slug>(who, what)` / `screen stagelab_nvl_<slug>(dialogue, items=None)`；`say` 内保留 `style_prefix "say"`、`window id "window"`、`text what id "what"`（`yalign 0.5`）、可选 `window id "namebox" style "namebox"` 与 `text who id "who"`，并在非 small 变体添加 `add SideImage() xalign 0.0 yalign 1.0`；`nvl` 内为 `style_prefix "nvl"`、`window id "window"`、`vbox id "vbox"`、`for d in dialogue`（`d.window_id` / `d.who_id` / `d.what_id`）、`spacing` 与 `if items:` 的 `textbutton i.caption action i.action`。
- 快捷按钮生成在内容 screen 内：`button` + 设计像素 `xpos` / `ypos` / 中心锚点 / `xysize`、`background`（idle SVG）与 `hover_background`（hover SVG）、`action`、居中 `text`（字号 / 文字色）。
- 原生入口 `screen say(who, what)` / `screen nvl(dialogue, items=None)`：单套 UI 直接 `use` 内容 screen；多套 UI 按 `if / elif stagelab_active_ui_set == "<slug>"` 分发，默认套件为 `else`。同时生成空 `screen quick_menu(): pass`，抑制目标工程默认快捷菜单。
- 资源：面板 SVG `ui/generated/stagelab_dialogue_<mode>_<slug>_<window|namebox>.svg`；按钮 SVG `ui/generated/stagelab_dialogue_<mode>_<slug>_btn_<buttonId>_{idle,hover}.svg`。由 `getGeneratedFrontendAssets(project)` 返回并写入 ZIP。
- 未启用时上述 screen / transform / SVG 都不生成，`stage_frontend.rpy` 与既有资源集合不变。`Project.dialogueUi.enabled` 默认 `false`。

清洗与边界：

- `sanitizeDialoguePanel` 将宽 / 高 / 缩放 / 内边距 / 图片九宫格边距 / 不透明度 / 描边 / 圆角夹回范围；x/y 留在 0–1；`sanitizeDialogueButton` 复用 `clampButtonSize` / `clampButtonCenter`，字号 12–72，未知动作回退默认动作；缺失字段用默认按钮 / 面板补齐；快捷按钮 id 全局去重。
- `sanitizeImportedProject` 为旧工程及每套 UI 补齐 `dialogueUi` / `dialogue` / `nvl`；`makeUiSet` / `duplicateUiSet` 复制时重新生成对话 / NVL 快捷按钮 id。
- 复选框 / 滑块 / 数字输入在 Store 层再次夹紧；导出时编译器的 `dialogueQuickActionExpression` 只生成白名单动作。
- 真实 Ren'Py 中 `say` / `nvl` screen 覆盖、`use` 与 `window` / `what` / `who` / `namebox` id 查找、目标工程样式加载顺序、9-slice、空 `quick_menu` 与 NVL `items` 行为**未在交付环境验证**；`history` / `save` / `load` / `preferences` 仍依赖目标工程 screen。

## 写作 App 剧稿（`.stagewriter.json`）

「墨稿」写作 PWA 不在 StageLab 的 Project 数据模型内；它导出的文件由 [writerImport.ts](api-reference.md#315-writerimportts) 解析并转换成标准 `Project` 计划。用户说明见 [writer-app-guide.md](writer-app-guide.md)。独立 Android APK 已移除；`.stagewriter.json` 的 JSON 结构与浏览器 PWA 导出一致，数据保存在浏览器 `localStorage`。

```ts
interface WriterDraft {
  format: 'stagelab-writer';
  version: 1;
  exportedAt?: string;
  project: {
    name?: string;
    author?: string;
    createdAt?: string;
    updatedAt?: string;
    scripts: Array<{
      id?: string;
      title?: string;
      text: string;          // 简写剧本正文
      createdAt?: string;
      updatedAt?: string;
    }>;
    notes?: Array<{
      id?: string;
      text: string;
      createdAt?: string;
      updatedAt?: string;
    }>;
  };
}
```

写入器 App 另有全量备份文件：`{ format: 'stagelab-writer-backup', version: 1, exportedAt, data: { version: 1, currentProjectId, projects: [...] } }`；**StageLab 不导入备份文件**，只接受 `stagelab-writer` 剧稿；写作 App 可以导入两者。

### 简写剧本语法（`script.text`）

| 行 / 写法 | 解析结果 |
|---|---|
| `【场景】标题`、`【场景：标题】`、`[场景]标题` | 新场景；导入为舞台 |
| 行首 `//` | 注释，忽略 |
| `【选项】提示`、`【选项：提示】`、`[选项]提示` | 开始选择；后续以 `-` / `*` / `•` / `－` + 空格的选项行归入它；无选项则忽略并提示 |
| `- 选项文字 -> 目标场景标题`（`→` / `⇒` 亦可） | 选项；目标按场景标题解析 |
| 以 `旁白：` / `narrator：` 开头 | 旁白事件；`旁白` 与 `narrator` 均映射到 narrator 角色 |
| `角色名：台词`（中文或英文冒号；名字 1–16 字符，只含 Unicode 字母 / 数字 / 空格 / `_` / `·` / `.` / `-`） | 对白事件；角色按显示名复用或创建 |
| `注：` / `注释：` / `说明：` / `提示：` / `备注：` / `设定：` / `备忘：` | 作者说明，不导入并产生提示 |
| 其他非空行 | 旁白事件（整行） |
| 空行 | 分隔；不打断正在收集的选项 |

没有 `【场景】` 时，整篇以手稿标题（缺省为 `未命名场景`）创建 1 个场景；正文为空的场景被跳过并产生提示。

### 转换规则（`planWriterImport`）

| 输入 | 输出 / 行为 |
|---|---|
| 手稿 / 场景顺序 | 展平为场景列表；每个场景一个 `Stage`，`nextStageId` 串成链（跨手稿也连续） |
| 舞台 `name` / `label` | `name` 取场景标题并去重；`label` 为 `stage_<ASCII slug>`（无 ASCII 时为 `stage_writer`）并去重；`description` 记录来源 |
| `transition` | `fade`；`duration` = `max(8, ceil((末事件结束 + 1.5) × 10)/10)` |
| 旁白 / 对白 | `DialogueEvent`，起点从 1.0s 起累加（旁白 2.8s / 对白 2.4s）；不重叠 |
| 选择 | `ChoiceEvent`（`nvlMenu:false`，3.2s）；选项时长累加；选项 `actions: []`、无 `condition` |
| 选项目标 | ① 同手稿内同标题场景 → ② 所有导入场景中同标题（首个）→ ③ 追加模式下现有舞台的 `name` 或 `label`；找不到则留空 + 警告 |
| 自动目标 | 若选择是场景最后一段且存在下一场景：未写目标的选项自动指向下一场（`autoTargets` 计数）；非末尾选择不自动 |
| 角色 | 以显示名（忽略大小写、去首尾空格）匹配现有 ADV 非旁白角色；否则创建 `CharacterDef`（id 按 `char`、`char_2` … 顺序分配；颜色取调色板；`kind:'adv'`） |
| 旁白 | 确保存在 `narrator` ADV 角色（缺失则补）；不修改其它 NVL 角色 |
| 背景 | 每次导入新增一个 1920×1080 SVG 占位 `Asset`（`source:'upload'`、`fileName` 唯一 `bg/writer_placeholder*.svg`、`url` 为 data URL、标签含 `写作导入`/`占位背景`）；所有导入舞台引用它 |
| 灵感便签 | 默认保存为自定义 `.rpy`（`writer_notes.rpy` / 去重 `writer_notes_2.rpy`…），每行以 `#` 开头；`includeNotes:false` 时不生成 |
| 模式 `new` | 基于 `createBlankProject(项目名)`；清空默认舞台 / 素材 / 变量 / 覆盖 / 手写文件；保留默认角色；`startStageId` 为首个导入舞台；`subtitle = 'FROM STAGELAB WRITER'` |
| 模式 `append` | `structuredClone(current)`；追加舞台、角色、占位背景、可选注释文件；保留原 `startStageId` 与其它数据；新舞台接在既有舞台后的路线图位置 |

`planWriterImport(draft, current, mode, { includeNotes? })` 返回 `{ ok:true, plan } | { ok:false, error }`；`plan` 包含完整 `project`、`importedStages`、`summary` 与 `warnings`。Store 的 `applyWriterImport(plan)` 用计划替换工程、重置历史、选中首个导入舞台并写入日志。摘要字段：`scripts` / `skippedScripts` / `scenes` / `dialogues` / `narrations` / `choices` / `options` / `autoTargets` / `charactersAdded` / `placeholderAsset` / `notesImported` / `notesNotImported` / `notesFile`。

## 素材（Asset）

```ts
interface Asset {
  id: string;
  name: string;
  kind: 'background' | 'sprite' | 'ui' | 'bgm' | 'sfx' | 'voice' | 'font';
  fileName: string;       // 相对于 game/，如 bg/classroom_sunset.png
  mime: string;
  url: string;            // 演示素材：public 路径；上传素材：data URL
  width?: number;
  height?: number;
  duration?: number;      // 秒，音频时长
  size?: number;          // 字节
  tags: string[];
  description?: string;
  positionPreset?: 'left' | 'center' | 'right' | null; // 新插入 / 背景使用的 Ren'Py 内建 at 预设
  defaultX?: number;      // 立绘 / UI 自定义默认中心点（0–1）；只影响以后新插入的事件
  defaultY?: number;
  source: 'demo' | 'upload';
  createdAt: number;      // 毫秒时间戳
}
```

- 类型标签：背景 / 立绘 / 界面 / 叠加（UI）/ BGM / 音效 / 语音 / 字体；类型到导出目录的映射见下表。
- 上传格式：图片 `png / jpg / jpeg / webp / avif / svg`，音频 `wav / mp3 / ogg / opus / flac`，字体 `ttf / otf`；大小上限 25MB（图片）/ 30MB（音频）/ 20MB（字体）。
- 新建上传素材的 `fileName` = `<目录>/<slugAscii(文件名，去扩展名)>.<ext>`；重名时追加 `_2`、`_3`…；`name` = 原文件名去扩展名；`tags` 初始为 `[类型标签]`；`description` 默认「由用户上传的素材。」；`source: 'upload'`。
- 自动识别：`.ttf` / `.otf` → 字体。音频名含 `bgm/music/theme/ost/soundtrack` → BGM；含 `voice/vocal` → 语音；其余 → 音效。图片名（前有空白 / 下划线 / 连字符 / 开头）含 `bg/background/scene/backdrop` → 背景；含 `ui/button/card/tag/frame/panel/icon/overlay` → UI；其余 → 立绘。

| kind | 默认上传目录 | 标签 |
|---|---|---|
| background | `bg/` | 背景 |
| sprite | `sprites/` | 立绘 |
| ui | `ui/` | 界面 / 叠加 |
| bgm | `bgm/` | BGM |
| sfx | `sfx/` | 音效 |
| voice | `voice/` | 语音 |
| font | `fonts/` | 字体 |

- 演示素材为 `public/demo/` 下的文件，`source: 'demo'`；上传素材以 data URL 保存，随工程 JSON 一起保存。
- 删除素材会同时清理所有引用它的舞台背景与事件（立绘 / UI / 背景切换 / 音频 play）；删除字体素材还会清空 `Project.typography` 与角色上的字体引用；不会删除角色；可撤销。
- 素材 `fileName` 不得以 `/` 开头或包含 `..`；两个素材使用同一 `fileName` 时体检给 warning（后写覆盖前者）。
- 字体素材不会插入时间轴：在素材库 / 素材抽屉点击或双击字体素材会打开「字体与排版」弹窗；导出时字体文件原样写入 `game/fonts/`，浏览器预览通过 FontFace 使用同一 data URL。
- `positionPreset`：所有图片素材（背景 / 立绘 / UI）都可选择左 / 中 / 右。立绘 / UI 新事件继承该预设；背景写入 `scene / show ... as stage_bg at left|center|right`。`defaultX / defaultY` 是立绘 / UI 的自定义默认中心点；没有预设且有默认坐标时，新插入的立绘 / UI 使用它们；显式拖放到画布仍以释放点为准。`schemaVersion` 保持 1；导入时非法预设回退、坐标夹紧到 `[-0.2, 1.2]`。

## 角色（CharacterDef）

```ts
interface CharacterDef {
  id: string;               // 合法 Python 标识符，唯一
  displayName: string;
  color: string;            // 姓名 / 主题色 → Character(color=)（体检 info：非标准十六进制）
  textColor?: string;       // 可选：台词正文颜色 → Character(what_color=)
  fontId?: string | null;   // 可选：字体素材 id → Character(who_font=, what_font=)；留空跟随 ADV / NVL 全局字体
  kind: 'adv' | 'nvl';
  isNarrator?: boolean;
  description?: string;     // 仅编辑器显示
}
```

- `kind` 决定生成的 Character 是否带 `kind=nvl`；普通 `say` 与 NVL 行可以选用任意角色，但 NVL 行应使用 NVL 角色。
- 普通角色导出为 `Character("显示名", color=…, what_color=…?, kind=nvl?, who_font=…?, what_font=…)`；`fontId` 只在引用有效 TTF / OTF 字体素材时输出字体参数，否则回退到 ADV / NVL 全局 `style`。
- `color` 写入 `Character(color=…)`（说话者姓名 / NVL 行标）；`textColor` 写入 `Character(what_color=…)`，控制台词正文颜色（留空沿用目标工程默认文字色）。
- `isNarrator` 默认不使用 `Character(...)`：`narrator` 使用内置；其他 ADV 旁白导出为 `narrator`；NVL 旁白导出为 `nvl_narrator`。**若旁白设置了独立字体或台词颜色**，则为它生成 `Character(None, …)`（NVL 旁白带 `kind=nvl`，并写入 `what_color` / `who_font` / `what_font`），以便这些样式真正生效；仅设置 `color` 的旁白仍保持内置定义。
- **重命名角色 ID**（`renameCharacter`）会同步对白与 NVL 行引用；不会改写选项条件表达式或手写文件中的引用；不能改成非法标识符 / 关键字 / 已有 ID。
- **删除角色**：引用它的对白回退到 `narrator`，NVL 行回退到 `narrator_nvl`（若存在；否则空字符串，需修复）；可撤销。
- 新角色：`addCharacter('adv' | 'nvl')` 默认显示名「新角色」，ID 前缀 `character` / `character_nvl`（自动去重），颜色 `#ffbf85` / `#b9a4ff`，非旁白。
- 空白工程默认 3 个角色：`narrator`（ADV 旁白）、`narrator_nvl`（NVL 旁白）、`me`（ADV）。
- 演示工程 7 个角色：`narrator`、`narrator_nvl`、`me`、`akari`、`akari_nvl`、`shizuku`、`shizuku_nvl`。

## 字体与排版（TypographySettings）

```ts
interface TypographySettings {
  advFontId: string | null; // ADV（常规舞台）说话者 / 对白字体素材 id
  nvlFontId: string | null; // NVL（全屏文字页）说话者 / 对白 / 内心独白字体素材 id
}
```

- **素材**：字体素材 `kind: 'font'`，导出路径 `fonts/<slug>.<ttf|otf>`；`projectFontAssets(project)` 只返回有效 TTF / OTF 字体素材。浏览器用 FontFace API 按素材 id 派生稳定族名 `StageLabFont_<净化 id>_<hash>` 注册；字体缺失或未加载时预览沿用 CSS 默认字体。
- **生成（`stage_characters.rpy`）**：
  - `advFontId` 有效时生成 `style say_dialogue:` / `style say_label:` 的 `font "fonts/…"`；
  - `nvlFontId` 有效时生成 `style nvl_dialogue:` / `style nvl_label:` / `style nvl_thought:` 的 `font "fonts/…"`；
  - 任何角色（包括旁白）的 `fontId` 优先于全局字体，写入该角色 `Character(who_font=…, what_font=…)`；`textColor` 写入 `what_color=…`；
  - 无效 / 缺失的字体引用会被忽略，并分别产生 `character-font` / `typography-font-missing` 警告；`font-format` 提示字体素材路径不是 `.ttf` / `.otf`。
- **预览**：`typography` 分别作用于 ADV 对话框与 NVL 覆盖层的字体；角色 `fontId` 覆盖对应模式字体，`textColor` 作用于台词正文，`color` 作用于姓名 / NVL 行标。缺少字形的字符由浏览器回退字体显示。
- **导出**：字体素材随所有 `assets` 原样写入 ZIP（`game/fonts/…`），`RENPY_EXPORT_README.md` 的素材清单与映射表包含字体说明；Ren'Py 同步计划也会包含字体素材。NVL 页面标题等 screen 级外观仍由目标工程 GUI / `screens.rpy` 决定。
- **真实环境**：字体加载、CJK 字形覆盖与目标工程自定义 `say_*` / `nvl_*` 样式的优先级未在真实 Ren'Py 8.x 中验证（本环境无 SDK）。

## 变量（VariableDef）

```ts
interface VariableDef {
  id: string;
  name: string;             // 合法 Python 标识符，唯一
  type: 'int' | 'float' | 'bool' | 'str';
  initial: number | boolean | string;
  min?: number;
  max?: number;
  category: 'route' | 'affection' | 'flag' | 'resource';
  description?: string;
}
```

- 分类标签：路线 / 好感度 / 剧情标记 / 资源。
- 新变量默认：`name: new_variable`（去重）、`type: int`、`initial: 0`、`min: 0`、`max: 10`、`category: flag`。
- `min / max` 用于范围条与体检警告；不会限制运行时赋值，也不会自动 clamp。
- **重命名变量不会自动改写条件表达式 / 手写脚本**；删除变量会移除所有引用它的变量事件与选项变量操作。
- 演示工程变量：`route_akari`（bool，路线，False）、`route_shizuku`（bool，路线，False）、`affection_akari`（int，好感度，3）、`affection_shizuku`（int，好感度，4）、`courage`（int，剧情标记，1）、`remembered_rain`（bool，剧情标记，False）。

## 舞台（Stage）

```ts
interface Stage {
  id: string;
  name: string;
  label: string;             // Ren'Py label
  description?: string;
  backgroundAssetId: string | null;
  transition: TransitionName;
  duration: number;          // 时间轴最短长度（秒）；实际按事件伸展
  events: StageEvent[];
  nextStageId: string | null;
  graph: { x: number; y: number };
  createdAt: number;
  updatedAt: number;
}
```

- `label` 必须是合法 Python 标识符且工程内唯一（体检）；为空时编译会用 `stage.id` 或 `stage_unnamed` 作为回退（`labelOfStage`）；建议在检查器里明确设置。起始舞台仍按 `id` 关联，不按 label。
- `transition`：开场转场，可选值见转场表；`none` 不生成 `with`。
- `backgroundAssetId` 对应素材若设置 `positionPreset`，开场生成 `scene expression ... as stage_bg at left|center|right`；未设置时保持原全屏 `scene`。中途背景切换同理（`show ... at ... zorder -100`）。
- `duration`：最短时间轴长度；实际预览 / 导出的 `computeStageLength` 至少 8 秒并自动伸展。
- `nextStageId`：默认后继；舞台末尾生成 `jump`；为 null 时生成 `return`。**不会**自动核对可达性或环；自环会报错。
- `graph`：路线图节点坐标（画布世界坐标）。
- 新建舞台默认：名称「新舞台」、label `stage_new`（均去重）、首个背景素材或 null、`fade`、`duration: 20`、空事件、`nextStageId: null`、自动图坐标。
- 复制舞台（`duplicateStage`）会生成新的舞台 / 事件 ID 并保证 label 唯一；删除舞台会清空指向它的默认后继与选项目标，并删除舞台内事件（可撤销）。

### 转场（TransitionName）

`none`（不输出 with）、`dissolve`、`fade`、`pixellate`、`move`、`vpunch`、`hpunch`、`blinds`、`squares`、`wipeleft`、`wiperight`。  
编译器白名单与之一致；不在白名单的值回退为 `dissolve`。预览中的近似时长：`dissolve 0.5s`、`fade 1.0s`、`pixellate 1.0s`、`blinds 1.0s`、`squares 1.0s`、`wipeleft/wiperight 1.0s`、`move 0.5s`、其余 `0`（无转场动画）；`vpunch/hpunch` 在预览中无背景转场动画，但脚本正确输出。

<a id="事件类型与字段"></a>

## 事件（StageEvent）

所有事件 extends `BaseEvent`：

```ts
interface BaseEvent {
  id: string;
  start: number;     // 秒，时间轴起点（播放头）
  duration: number;  // 秒，导演时长 / 显示窗口
  note?: string;     // 导演备注，只写入生成脚本注释（开启注释时）
}
```

一共 10 种事件：`dialogue`、`nvl`、`sprite`、`hide`、`background`、`effect`、`audio`、`choice`、`variable`、`ui_switch`。时间轴插入入口另外提供 `ui`（生成 `layer: 'ui'` 的 sprite 事件）与 `bgm` / `sfx`（生成 audio 事件）等快捷方式。

### dialogue 对白

```ts
interface DialogueEvent extends BaseEvent {
  type: 'dialogue';
  characterId: string;
  text: string;
}
```

- 生成：`<characterId> "<转义文本>"`。角色选择器显示所有角色；选择 NVL 角色时仍是普通 say（体检 info）。
- 预览显示窗口：`start <= t < start + duration`；重叠时只显示起点更晚的一条（体检 `dialogue-overlap` 警告）；当 NVL 或 choice 处于活动状态时隐藏对白。
- 工具栏插入默认：`duration: 2.4`、角色为第一个非旁白 ADV 角色（否则第一个 ADV 角色）、文本「在这里输入新的对白。」。
- 文本转义：`\`、`"`、换行、`[`；不做 Ren'Py 文本标签转义（`{w}` 等保留）。

### nvl NVL 段落

```ts
interface NvlEvent extends BaseEvent {
  type: 'nvl';
  lines: Array<{ characterId: string; text: string }>;
  pageBreakBefore?: boolean;  // 保留字段，当前编译 / 预览未使用
  retro?: boolean;            // 仅预览皮肤与注释
  overlayTitle?: string;      // 预览页标题 / 注释标题
}
```

- 生成固定五段结构，见 [export-and-renpy-guide.md](export-and-renpy-guide.md#nvl-段落)。
- 新 NVL 段落默认：`duration: 6.0`、标题「NVL 段落」、`retro: project.nvlRetro`、2 行（旁白 + 第一个非旁白 NVL 角色，若不存在则都用可用 NVL 角色）。**若工程没有 NVL 角色会抛错并提示先添加**。
- 预览每行显现：第一行 `0.35s` 后，行间隔 `min(2.3, duration × 0.58 / 行数)`；窗口 `start <= t < start + duration`；NVL 显示时隐藏 ADV 对白。
- 行角色校验：缺失角色 → error、编译回退 `narrator_nvl`；ADV 角色 → error、编译仍用该 id 并注释警告。

### sprite 立绘 / UI 叠加

```ts
interface SpriteEvent extends BaseEvent {
  type: 'sprite';
  action: 'show';
  assetId: string;
  tag: string;
  layer: 'sprite' | 'ui';
  x: number; y: number;       // 归一化中心（0–1）
  positionPreset?: 'left' | 'center' | 'right' | null; // 此事件使用 Ren'Py 内建 at；null/缺省用 x/y
  scale: number;
  opacity: number;
  rotation: number;           // 度，-180..180
  flipX: boolean;
  zorder: number;
  entrance: EntranceType;
  entranceDuration: number;
  intensity: number;
}
```

- `tag`：显示 / 替换 / 隐藏的键；同图层同 tag 的后一次 show 覆盖前一次；合法规则 `[A-Za-z_][A-Za-z0-9_]*`。
- `layer: 'sprite'` 在 master 层；`'ui'` 带 `onlayer ui`，在自定义 `ui` 层。UI 不参与镜头特效，`scene` 不会清空。
- 位置：无 `positionPreset` 时 `xpos = x`、`ypos = y`，配合 `xanchor 0.5` / `yanchor 0.5`（以舞台中心为锚点）。`positionPreset` 为 `left/center/right` 时生成 `at left/center/right`：Ren'Py 内建的 xpos+xanchor 0 / 0.5 / 1、ypos+yanchor 1（底部对齐）；内联 ATL 只写缩放 / 透明度 / 旋转 / 滑入偏移，不覆盖位置。拖动或检查器改 X/Y 清除该事件的预设；只影响该事件，不改素材默认。位置范围检查：远在画面外（x 或 y < −0.5 或 > 1.5）给 info。
- 入场类型：`none / fade / slide_left / slide_right / slide_up / slide_down / zoom_in / zoom_out`；强度 `intensity` 对滑入是屏幕宽度比例，对缩放是额外比例；`entranceDuration` 至少 0.05s。
- 预览：取每个 `layer:tag` 在时间 t 之前最后一个 sprite / hide 决定当前元素；入场使用 `raw²` 近似 easein，`progress = clamp((t − start) / entranceDuration)`；`zorder` 升序渲染。预设事件按素材像素尺寸 / 事件缩放换算底部对齐中心，返回 `baseX/baseY` 供拖拽起点。
- 时间轴显示跨度：从 show 起点推导到下一次同图层同 tag 的 show、对应 hide、或舞台结束；`duration` 字段不用于此推导（只用于事件对象完整性 / 某些总长判断以外场景）。舞台实际总长中 sprite 使用 `start + entranceDuration + 0.4`。
- 工具栏「立绘」默认：第一个立绘素材；x 0.52，y 0.72，scale 0.86，zorder 20，fade 0.6s，强度 0.15；「UI」默认：第一个 UI 素材；x 0.5，y 0.28，scale 0.7，zorder 75。素材抽屉拖入 / 双击默认：立绘 y 0.70，UI y 0.26，UI scale 0.68，其余相同（以插入后检查器为准）。以上默认坐标只在素材没有 `positionPreset` / 默认坐标时回退；有默认坐标时使用默认中心点，有预设时使用 `at`。无合适素材时会提示先上传。
- 翻转：导出使用 `xzoom -scale` 与 `yzoom scale`；预览用 CSS scaleX(-1)。

### hide 隐藏图像

```ts
interface HideEvent extends BaseEvent {
  type: 'hide';
  tag: string;
  layer: 'sprite' | 'ui';
  transition: TransitionName;
}
```

- 生成：`hide <tag> [onlayer ui]`；`transition` 不是 `none` 时另起一行 `with <transition>`。
- 隐藏不删除素材或 sprite 事件；只让该 tag 在预览中从该时刻消失。
- 时间轴插入默认：当前播放头之前最近开始的一个 sprite / UI 的 tag 与图层；没有则报错提示；`transition: dissolve`。
- 体检：hide 之前没有对应 show 给 warning（`hide-unshown`）。

### background 背景切换

```ts
interface BackgroundEvent extends BaseEvent {
  type: 'background';
  assetId: string;
  transition: TransitionName;
}
```

- 生成：`show expression "<fileName>" as stage_bg zorder -100` + 可选 `with`；**保留已有立绘**（不 `scene`）。背景素材设了 `positionPreset` 时追加 `at left/center/right`，舞台主背景同样如此。
- 预览：当前背景取 t 之前最后一个 background 事件（否则为舞台主背景），与上一张背景按转场近似交叉淡入 / wipe（fade 用黑色遮罩近似）；`background.transitionDuration` 见转场表。
- 插入默认：第一个不是当前舞台背景的背景素材（否则第一个背景素材）；`duration: 0.5`、`transition: dissolve`；没有背景素材时报错。
- 时间轴：主背景是 `画面` 最底部轨道里 0s 至首次换背景的只读片段；每次 `background` 事件是从切换点至下一次切换 / 舞台结束的可编辑条（同一背景轨道），不再只是 0.25s 标记。点击主背景只读条打开舞台设置。

### effect 演出特效

```ts
interface EffectEvent extends BaseEvent {
  type: 'effect';
  effect: 'flash' | 'shake' | 'zoom' | 'blur' | 'letterbox';
  intensity: number;  // 0–1
}
```

- 工具栏插入默认：`effect: 'flash'`、`duration: 0.5`、`intensity: 0.4`；切换为 `letterbox` 且当前时长 < 0.8 时，检查器自动把时长改为 1.8。
- 编译时强度与时长换算见 [export-and-renpy-guide.md](export-and-renpy-guide.md#演出特效)；检查器的时长下限为 `letterbox 0.8s`、其余 `0.1s`；体检对 `<= 0` 报错，对 0–1 之外报 warning。
- 预览：`start <= t < start + duration` 期间生效，`phase = clamp((t − start) / duration)`。闪白、黑边、镜头震动 / 推拉 / 模糊都按相位近似叠加（多个 camera 效果在预览中可同时叠加，但 Ren'Py 中会互相覆盖，故有 `camera-overlap` 警告）。
- 时间轴可拖右缘改时长（letterbox 下限 0.8s，其余 0.15s）。

### audio 音频

```ts
interface AudioEvent extends BaseEvent {
  type: 'audio';
  channel: 'bgm' | 'sfx';
  action: 'play' | 'stop';
  assetId?: string;   // play 时必填（体检）；stop 不需要
  volume: number;     // 0–1
  fadeIn: number;     // 秒
  fadeOut: number;    // 秒
  loop: boolean;
}
```

- 生成规则见 [export-and-renpy-guide.md](export-and-renpy-guide.md#音频)：BGM → `music` 通道；SFX → `sound` 通道；BGM stop 带 `fadeout`，SFX stop 不带。
- 时间轴插入默认：
  - BGM：第一个 BGM 素材；`duration: 4`、`volume: 0.72`、`fadeIn: 1.2`、`fadeOut: 1.2`、`loop: true`；
  - 音效：第一个 SFX 素材；`duration: 素材时长 ?? 2.0`、`volume: 0.5`、`fadeIn: 0`、`fadeOut: 0`、`loop: false`。
- 检查器切换通道时会把素材换成该通道可用池中的素材（BGM 池：`bgm` 或 `voice`；SFX 素材下拉同时列出 `sfx`、`voice` 与 `bgm`，选 BGM 会由体检给出 `sfx-kind` 警告），不兼容时替换。
- 预览：BGM 取 t 之前最后一个 BGM play / stop 的生效者；SFX 在 `start <= t < start + duration` 内存在，播放头跨过起点时触发（不是从任意拖动位置重新发声）。音频播放为近似（不模拟淡入淡出音量包络、`sound` 通道重叠打断）。
- 体检：BGM 通道用了非 BGM / voice 素材 → warning；SFX 通道用了 BGM 素材 → warning；play 缺素材 / 不存在 → error；音量超出 0–1 → warning。

### choice 分支选择

```ts
interface ChoiceEvent extends BaseEvent {
  type: 'choice';
  prompt: string;
  nvlMenu: boolean;
  options: ChoiceOption[];
}
interface ChoiceOption {
  id: string;
  text: string;
  targetStageId: string | null;
  condition?: string;
  actions: VarAction[];
}
interface VarAction {
  variableId: string;
  op: 'set' | 'add' | 'sub' | 'toggle';
  value: string | number | boolean;
}
```

- 工具栏「分支」默认：`duration: 4.5`、提示语「你要怎么做？」、两个选项「选项一」「选项二」，目标分别是工程中前两个非当前舞台（没有则为 null），无动作。
- `prompt` 非空 → 编译为菜单提示语；`nvlMenu: true` → `menu (nvl=True):`；选项条件原样输出为 `if`。
- 选项文本重复 / 空 / 只有一个选项 → warning；目标舞台不存在 / 指向自身 → error；条件解析失败、变量操作引用缺失 → error。
- 时间轴可拖右缘改时长（下限 0.5s）。
- 预览：在 `start <= t < start + duration` 内显示选择面板；只列出条件为真的选项（空条件为真）。播放遇到下一个 choice 起点会自动暂停（即使该 choice 还在 `duration` 之外）；手动拖动时间轴不会暂停等待。点击选项：以当前播放头变量快照应用选项 `actions`，若目标舞台存在则跳到目标舞台、从 0s 播放、把结果变量作为基底带入；否则仅 Toast 提示不跳转。
- 条件使用当前变量快照；在选项面板出现前修改的变量事件生效；已选选项自身作为 `base` 跨舞台保留，直到切换舞台 / 重新开始 / 循环回到 0。

### variable 变量操作

```ts
interface VariableEvent extends BaseEvent {
  type: 'variable';
  variableId: string;
  op: VarOp;
  value: string | number | boolean;
}
```

- 生成：`$ name = value` / `+=` / `-=` / `= not name`。
- 默认：第一个变量；`bool` 用 `toggle: true`，其他类型用 `add: 1`；`duration: 0.4`。
- 预览重放：按 `start` 升序、`start <= t` 的事件依次应用；预览的当前变量以工程初值为底，或以上一舞台带入的变量为底。`set` 对 int 截断 / float 转数字 / bool 按 truthy 解析；`toggle` 取反；`add / sub` 转数字计算。
- 时间轴为标记片段；`start` 可拖动（拖动会同时改事件起点与变量生效时刻）。

### ui_switch UI 套件切换点

```ts
interface UiSwitchEvent extends BaseEvent {
  type: 'ui_switch';
  uiSetId: string;   // 目标 UI 套件 id（Project.uiSets[].id）；编译时取稳定 slug
}
```

- **时间轴**：在「UI 切换」轨道显示为标记片段（`is-ui-switch`），标题形如 `UI → 套件名`；点击选中后在检查器选择「切换为」，也可在右键菜单直接切换目标。时间轴顶部「UI切换」按钮在播放头处插入。默认目标从插入点之前当前活动 UI 按套件列表**循环取下一套**（如 默认 UI → set_2 → 默认 UI）。
- **生成**：`$ stagelab_active_ui_set = "<目标套件 slug>"`；同一时刻的 `ui_switch` 先于对白 / 画面等事件编译（`stageEventSort`），其余事件保持列表顺序。目标套件不存在时导出回退为第一套 UI（体检 `ui-switch-target` error）。
- **预览**：`getPreviewState(project, stage, time, varsBase?, uiSetBase?)` 返回 `activeUiSetId`（从第一套或基底开始，应用 `start <= time` 的切换点）；分支选项跳转时基底随变量一起带入下一舞台，重新开始 / 循环 / 手动切舞台时重置为第一套。默认值 `duration: 0.4`。
- **状态持久**：`default stagelab_active_ui_set = ""` 定义在 `stage_ui.rpy`（需要多套 UI 或存在切换点时）；`label start` 初始化为第一套 slug；之后的切换点赋值跨舞台保持，并随存档 / 回滚保存。空字符串代表“尚未开始游戏”，此时菜单 / 舞台按钮才按备用 `condition` 选择。

## 时间轴画面分层规则

`buildTimelineLanes()` 的「画面」轨道不再用单一 `pack()` 混排，而是由 `buildVisualLane()` 按**图层关系**展开：

1. 每个立绘 / UI 图像 `layer:tag` 一条轨道；同一 tag 的 show / hide / 替换事件留在同一轨道。
2. 整体从上到下：**UI 层**（`layer: 'ui'`）→ **master 层**（`layer: 'sprite'`）→ **舞台主背景**（最底层）。UI 层始终在 master 之上，不因 zorder 数值改变；同层内 zorder 越大越靠上。
3. 同 zorder 轨道按最近一次 show / hide 的起点降序、事件顺序降序破平（最近操作的轨道在上）。
4. 舞台主背景在 0s 到首次换背景（或舞台结束）显示为只读片段；它的合成 id 是 `__stage_background__:<stageId>`，`locked: true`，点击会打开舞台设置。带 `transition` 的 `background` 事件是从切换点到下一次切换 / 舞台结束的可编辑条；所有背景段在同一背景轨道。
5. 同一轨道内首尾相接的片段（背景段、hide 标记）共享行；真正重叠才增加子行。`TimelineLane.tracks` 暴露每层 `id / kind / label / zorder / row / rows`，`TimelineClip.trackId` 用于 UI 与 E2E 定位。
6. 这是**时间轴显示规则**，不改变事件数据或编译顺序；主背景只读条不是 `StageEvent`，不能拖动。`zorder` 修改会立即重排对应 master / UI 轨道；某个 tag 中途多次修改 zorder 时，轨道用最近一次 show 的 zorder 作为固定排序列（近似）。

## 事件插入默认值速查

| 插入入口 | 默认起点 | 默认时长 | 默认内容 / 素材 | 依赖 |
|---|---|---|---|---|
| 对白 | 播放头 | 2.4s | 第一个 ADV 非旁白角色 / 「在这里输入新的对白。」 | 角色可有可无（回退 `narrator`） |
| NVL | 播放头 | 6.0s | 2 行、标题「NVL 段落」、复古取 `project.nvlRetro` | 至少一个 NVL 角色 |
| 立绘 | 播放头 | 0.6s | 第一个立绘素材；素材预设 / 默认坐标优先，回退 0.52/0.72；scale 0.86；zorder 20；fade 0.6s；强度 0.15 | 有立绘素材 |
| UI | 播放头 | 0.6s | 第一个 UI 素材；素材预设 / 默认坐标优先，回退 0.5/0.28；scale 0.7；zorder 75 | 有 UI 素材 |
| 背景 | 播放头 | 0.5s | 首个非当前背景；dissolve | 有背景素材 |
| 特效 | 播放头 | 0.5s | flash，强度 0.4 | 无 |
| BGM | 播放头 | 4s | 第一个 BGM；音量 0.72；fadeIn 1.2；fadeOut 1.2；loop | 有 BGM 素材 |
| 音效 | 播放头 | 素材时长或 2.0s | 第一个 SFX；音量 0.5；loop false | 有 SFX 素材 |
| 分支 | 播放头 | 4.5s | 两个选项，指向第一个 / 第二个非当前舞台 | 无 |
| 变量 | 播放头 | 0.4s | 第一个变量；bool toggle true，否则 add 1 | 有变量 |
| UI切换 | 播放头 | 0.4s（仅标记宽度） | 从插入点之前活动套件循环取下一套；`uiSetId` 指向该套件 | 至少一套 UI（旧工程自动补默认套件） |
| 隐藏 | 播放头 | 0.4s | 之前最近显示的 sprite / UI tag；dissolve | 之前存在 sprite / UI |

起点统一取 `max(0, round(playhead × 10) / 10)`。素材抽屉拖放到画布的图片使用释放点坐标并把事件设为自定义（覆盖预设 / 默认）；双击 / 「插入当前舞台」/ 工具栏使用素材默认（自定义坐标或 `positionPreset`）。所有新插入事件都保留自己的 `x / y` / `positionPreset`；后续移动事件不会修改素材默认。

**右键快捷添加**（`insertPresetEffect` / `insertPresetSfx`）：以被右键片段 / 事件的 `start` 为起点（四舍五入到 0.1s）。预制演出效果来自 `QUICK_EFFECT_PRESETS`：闪白 0.45s / 45%、镜头震动 0.45s / 55%、镜头推近 1.4s / 35%、焦点模糊 0.8s / 40%、电影黑边 2.5s / 35%；以 `note` 标记来源。预制音效列出工程中 `kind: 'sfx'` 的素材，创建 `channel: 'sfx'`、`action: 'play'`、音量 0.6、时长取素材时长或 2.0s 的事件；无 SFX 素材时菜单入口改为前往素材库。两者都会选中新事件并写入撤销历史，可在检查器继续微调。

## 时间与预览语义

### 舞台长度

| 函数 | 规则 |
|---|---|
| `computeStageLength(stage)`（预览 / 播放头 / 导出语义） | `max(8, stage.duration, 各事件结束)`，sprite 结束 = `start + entranceDuration + 0.4`，其他 = `start + duration`；最后向上取整到 0.1s |
| `timelineDisplayLength(stage)`（时间轴视觉长度） | `max(12, ceil(max(stage.duration, 各 sprite start+entranceDuration+0.4, 各其他 start+duration)) + 2)` 秒 |

### 预览状态（`getPreviewState`）

- 事件过滤：`start <= t` 的事件才参与；按 `start` 升序，同起点按数组原顺序。
- 背景：取最后一个 background 作为当前背景，之前一个作为上一张背景；转场在起点后按近似时长推进。素材设了 `positionPreset` 时预览按原始像素尺寸与底部对齐近似定位（自定义 / 未设置时保持原全屏近似）。
- 叠加元素：对每个 `layer:tag` 取最后一个 show / hide，按 `zorder` 升序渲染；入场插值 `p = clamp((t-start)/entranceDuration, 0, 1)`，但实际进度用 `p²` 近似 easein；`progress` 用于调试 HUD。预设事件会返回 `baseX / baseY`（按素材宽高、事件缩放和内建 at 底对齐计算）及 `positionPreset`；拖动从该目标起算。
- 对白：`start <= t < start + duration`，若多条重叠取起点更晚的；choice 或 NVL 活动时隐藏对白。
- NVL：活动条件 `start <= t < start + duration`，多条取起点更晚的；行逐行显现规则见上。
- 分支：活动窗口同上；取起点更晚的一个；显示时隐藏对白。
- 特效：活动窗口 `start <= t < start + duration`；预览同时呈现多个。
- 音频：BGM 取 t 前最后一个 BGM play / stop；SFX 活动窗口内存在；详情见上。
- 变量：`computeVarsAt` 按起点重放变量事件；传入的 `varsBase` 优先于工程初值。
- UI 套件：`activeUiSetId` 以第一套 UI（或传入的 `uiSetBase`）为底，按起点升序应用 `start <= t` 的 `ui_switch`；启动 / 循环 / 重新选舞台回到默认第一套，分支选项跳转会携带当前活动套件到下一舞台。
- 窗口统一为**左闭右开** `[start, start + duration)`；舞台末尾不在窗口内。

### 播放规则

- `tick(dt)` 每次最多推进 80ms（后台恢复不会跳跃）；播放速度 0.5× / 1× / 1.5× / 2×。
- 到达下一个 choice 起点前会停在该起点（`nextChoiceAfter`），不自动选择。
- 到舞台末尾：循环开启则回到 0 并清空跨舞台变量与 UI 基底、继续播放；否则停在末尾并暂停。
- 选择分支后跳转目标舞台，目标舞台从 0s 开始播放；变量基底与当前活动 UI 基底一起保留；`activeTab` 设回 stage。
- 切换舞台、导入工程、新建工程、撤销 / 重做、重载演示都会重置播放头或播放状态（详见 Store 行为）。
- 默认后继 `nextStageId` 不参与预览跳转，只在导出脚本与路线图 / 体检中使用。

## 条件表达式（expr）

实现：`src/lib/expr.ts`，不使用 `eval` / `Function`。用于选项条件、舞台按钮 / 菜单按钮可见条件、成就解锁条件、UI 套件备用条件、体检与预览。注意：非默认 UI 套件的 `condition` 为空时由调用方跳过（不会作为备用条件选中），不适用「空条件为真」；活动 UI（默认 UI / 时间轴切换点）不依赖 `condition`。

支持语法：

- 数字：`42`、`3.14`、`1_000`；字符串：`"text"`、`'text'`（支持 `\n` 与 `\\` 转义）；`True`、`False`、`None`；
- 变量标识符（来自作用域）；算术：`+ - * / % //`（`+` 也可拼接字符串）；比较：`== != > < >= <=`；逻辑：`and or not`；成员：`in`、`not in`（右侧为字符串时子串，数组仅内部可用）；括号；
- 白名单函数：`abs(x)`、`min(...)`、`max(...)`、`len(str)`、`int(x)`、`float(x)`、`str(x)`、`bool(x)`。

不支持：属性访问（`a.b`）、下标（`a[0]`）、列表 / 字典 / 集合字面量、关键字参数、三元表达式、赋值、lambda、任意其它函数调用。解析失败返回 `{ ok: false, error }`；空表达式视为 `true`。对未定义标识符返回 `undefined`（falsy），不会报解析错误。

## 体检规则（validator）

`validateProject(project)` 返回 `LintIssue[]`，按 `error → warning → info` 排序。`code` 是 StageLab 内部代码（**不是** Ren'Py Lint 代码）。演示工程应为 0 error / 0 warning。

### 结构与命名

| code | 级别 | 触发条件 |
|---|---|---|
| `no-stages` | error | 工程没有舞台 |
| `start-stage` | error | 起始舞台未设置或指向不存在的舞台 |
| `stage-label` | error | 舞台 label 不是合法 Python 标识符 |
| `stage-label-duplicate` | error | 两个舞台使用同一 label |
| `stage-name` | warning | 舞台名为空 |
| `stage-background` | error | 舞台没有主背景 |
| `stage-background-missing` | error | 主背景引用的素材不存在 |
| `stage-background-kind` | warning | 主背景素材类型不是 background |
| `next-stage-missing` | error | 默认后继指向不存在的舞台 |
| `next-self` | error | 默认后继指向自身 |
| `stage-empty` | info | 舞台没有事件 |
| `event-negative` | warning | 事件起点为负 |
| `stage-length` | info | 实际事件长度超过舞台设定时长 0.6s 以上（导出不受影响） |
| `stage-unreachable` | warning | 从起始舞台按默认后继与选项跳转无法到达该舞台（多舞台时） |

### 素材 / 角色 / 变量 / 文件

| code | 级别 | 触发条件 |
|---|---|---|
| `asset-duplicate` | error | 素材 id 重复 |
| `asset-path` | error | 导出路径为空、以 `/` 开头或包含 `..` |
| `asset-file-duplicate` | warning | 两个素材导出路径相同 |
| `font-format` | warning | 字体素材的导出路径不是 `.ttf` / `.otf` |
| `character-id` | error | 角色 ID 不是合法标识符 / 是保留字 |
| `character-duplicate` | error | 角色 ID 重复 |
| `character-name` | warning | 非旁白角色显示名为空 |
| `character-color` | info | 颜色不是标准十六进制 |
| `character-text-color` | info | `textColor` 不是标准十六进制 |
| `character-font` | warning | 角色 `fontId` 引用的素材不存在或不是可用的 TTF / OTF 字体（导出回退全局字体） |
| `typography-font-missing` | warning | `typography.advFontId` / `nvlFontId` 引用的素材不存在或不是可用的 TTF / OTF 字体（导出沿用默认字体） |
| `narrator-missing` | info | 没有 id 为 `narrator` 的 ADV 旁白 |
| `nvl-narrator-missing` | info | 没有 NVL 旁白（`kind: nvl` + `isNarrator`） |
| `variable-name` | error | 变量名不是合法标识符 / 是保留字 |
| `variable-duplicate` | error | 变量名重复 |
| `variable-id` | error | 变量内部 id 重复 |
| `variable-initial` | warning | int / float 初值不是数字，或 bool 初值不是布尔 |
| `variable-range` | warning | 最小值大于最大值 |
| `script-name` | error | 手写脚本名不合法（须匹配相对 `.rpy` 路径且不含 `..`） |
| `script-collision` | error | 手写脚本与自动生成文件同名（会被忽略） |
| `script-duplicate` | error | 手写脚本重名 |

### 功能与 UI 按钮

| code | 级别 | 触发条件 |
|---|---|---|
| `feature-name` | warning | 功能名称为空 |
| `feature-name-duplicate` | warning | 两个功能名称相同（生成 screen 仍按内部 id 区分） |
| `feature-id` | error | 功能内部 id 缺失或重复 |
| `feature-empty-achievements` | warning | 成就功能没有任何成就 |
| `feature-action` | error | 自定义功能的动作类型不是 `show_screen` / `show_menu` / `jump` |
| `feature-target` | error | 自定义功能缺少 target 或不是合法标识符 |
| `achievement-id` | error | 成就内部 id 缺失或重复 |
| `achievement-title` | warning | 成就未命名 |
| `achievement-condition` | error | 成就解锁条件无法解析（留空表示始终解锁） |
| `achievement-empty-text` | info | 成就没有描述与提示 |
| `steam-app-id` | error | Steam App ID 非空但不是合法的 1–10 位数字 / uint32（空 App ID 允许） |
| `achievement-steam-name` | error | 有效 Steam API 名称（填写值或自动推导值）不合法：非字母开头 / 含非法字符 / 长度不在 4–128 |
| `achievement-steam-name-style` | warning | API 名称合法但不符合大写 `ACH_*` 约定（`^ACH_[A-Z0-9_]+$`） |
| `achievement-steam-name-duplicate` | error | 跨全部成就库的有效 API 名称重复（大小写不敏感；无效名称不参与） |
| `achievement-id-duplicate` | error | 不同成就库之间的内部成就 id 重复（本地成就名 / 持久化键冲突） |
| `achievement-icon` | warning | `iconAssetId` 指向不存在或非图片的素材（生成 screen / 清单回退无图标） |
| `achievement-icon-size` | warning / info | 图标规格：非正方形 / 最小边 <64 为 warning；推荐 256×256、尺寸不可确认等为 info（512×512 为 info） |
| `ui-button-name` | warning | UI 按钮未命名 |
| `ui-button-label` | warning | UI 按钮没有文案 |
| `ui-button-id` | error | UI 按钮内部 id 缺失或重复 |
| `ui-button-stage` | error | 按钮绑定的舞台不存在（导出跳过） |
| `ui-button-feature` | error | 按钮没有绑定有效功能（导出 / 舞台预览跳过） |
| `ui-button-ui-set` | error | 按钮的 `uiSetId` 指向不存在的 UI 套件（导出跳过） |
| `ui-button-color` | warning | 背景 / 悬停 / 文字 / 描边不是 6 位十六进制（导出回退默认色） |
| `ui-button-size` | error | 宽度不在 48–1600 或高度不在 32–600 |
| `ui-button-position` | warning | 归一化中心 x / y 超出 0–1（导出时夹回画面） |
| `ui-button-offscreen` | warning | 按钮部分超出 1920×1080 画面（导出尽量夹回，建议在编辑器中调整） |
| `ui-button-border` | warning | 描边宽度不在 0–6px |
| `ui-button-radius` | warning | 圆角不在 0–32px |
| `ui-button-font` | warning | 字号不在 12–72px |
| `ui-button-condition` | error | 按钮可见条件无法解析 |

### 开场 Logo、菜单与 UI 套件

（详细解释与处理见 [menus-and-splash-guide.md](menus-and-splash-guide.md) 的「校验与排错」。）

| code | 级别 | 触发条件 |
|---|---|---|
| `ui-set-missing` | error | 工程没有 UI 套件 |
| `ui-set-id` | error | UI 套件内部 id 缺失或重复 |
| `ui-set-name` | warning | 套件缺少名称 |
| `ui-set-slug` | error | slug 不是合法标识符（字母 / 数字 / 下划线，不能以数字开头） |
| `ui-set-slug-duplicate` | error | 两个 UI 套件 slug 重复 |
| `ui-set-condition-syntax` | error | 非默认套件备用条件无法解析（导出跳过该分支；时间轴切换仍可用该套件） |
| `ui-switch-target` | error | 时间轴 `ui_switch` 事件引用了不存在的 UI 套件（导出回退第一套） |
| `menu-missing` | error | 套件缺少某类菜单数据 |
| `menu-background` | warning | 菜单背景素材不存在（导出回退背景色） |
| `menu-background-kind` | warning | 菜单背景引用音频等非图片素材（导出回退背景色） |
| `menu-button-name` | warning | 菜单按钮未命名 |
| `menu-button-label` | warning | 菜单按钮没有文案 |
| `menu-button-id` | error | 菜单按钮内部 id 缺失或重复（与舞台按钮 id 同池） |
| `menu-button-action` | error | 动作类型无效 |
| `menu-button-action-kind` | warning | 动作不常用于当前菜单（除下两种外仍生成） |
| `menu-button-action-main` | warning | 开始菜单使用 `close_menu`（导出跳过该按钮） |
| `menu-button-action-settings` | warning | 设置菜单使用 `open_settings`（导出跳过该按钮） |
| `menu-button-feature` | error | `feature` 动作未绑定有效功能 |
| `menu-button-target` | error | 自定义动作缺少目标或目标不是合法标识符 |
| `menu-button-color` | warning | 颜色不是 6 位十六进制（导出回退默认色） |
| `menu-button-size` | error | 宽不在 48–1600 或高不在 32–600 |
| `menu-button-position` | warning | 归一化中心超出 0–1（导出夹回） |
| `menu-button-offscreen` | warning | 按钮部分超出 1920×1080（导出夹回） |
| `menu-button-border` | warning | 描边不在 0–6px |
| `menu-button-radius` | warning | 圆角不在 0–32px |
| `menu-button-font` | warning | 字号不在 12–72px |
| `menu-button-condition` | error | 可见条件无法解析 |
| `menu-title-empty` | info | 开始菜单没有标题 |
| `dialogue-panel-missing` | error | UI 套件缺少对话框 / NVL 窗口数据 |
| `dialogue-panel-background` | warning | 对话面板背景素材不存在（导出回退生成的纯色 9-slice） |
| `dialogue-panel-background-kind` | warning | 对话面板背景引用非图片素材（导出回退生成的纯色 9-slice） |
| `dialogue-panel-size` | error | 面板基础宽不在 80–1920 或高不在 48–1080 |
| `dialogue-panel-scale` | warning | 面板缩放不在 0.25–3 |
| `dialogue-panel-position` | warning | 面板归一化中心超出 0–1 |
| `dialogue-panel-offscreen` | warning | 面板按基础尺寸 × 缩放部分超出 1920×1080 |
| `dialogue-panel-style` | warning | 内边距 / 不透明度 / 描边 / 圆角超出建议范围 |
| `dialogue-button-label` | warning | 快捷按钮没有文案 |
| `dialogue-button-id` | error | 快捷按钮 id 缺失或重复 |
| `dialogue-button-action` | error | 快捷按钮动作不在白名单 |
| `dialogue-button-size` | error | 快捷按钮宽不在 48–1600 或高不在 32–600 |
| `dialogue-button-position` | warning | 快捷按钮归一化中心超出 0–1 |
| `dialogue-button-color` | warning | 快捷按钮颜色不是 6 位十六进制 |
| `dialogue-button-style` | warning | 快捷按钮描边 / 圆角 / 字号超出建议范围 |
| `dialogue-nvl-spacing` | warning | NVL 行距不在 0–80 |
| `logo-id` | error | 开场 Logo 内部 id 缺失或重复 |
| `logo-image` | warning | Logo 图片素材不存在（只显示文字） |
| `logo-image-kind` | warning | Logo 引用音频等非图片素材（只显示文字） |
| `logo-empty` | warning | Logo 没有图片 / 标题 / 副标题（只显示纯色背景） |
| `logo-duration` | warning | 展示时长不在 0.4–30 秒 |
| `logo-fade` | warning | 淡入淡出不在 0–5 秒 |
| `logo-color` | warning | 背景色 / 文字色不是 6 位十六进制（导出回退默认色） |

### 事件内容

| code | 级别 | 触发条件 |
|---|---|---|
| `dialogue-character` | error | 对白引用不存在的角色 |
| `dialogue-empty` | warning | 对白文本为空 |
| `dialogue-nvl-char` | info | ADV 对白用了 NVL 角色（导出仍是普通 say） |
| `dialogue-overlap` | warning | ADV 对白时间重叠（预览只显示较晚一条） |
| `nvl-empty` | error | NVL 段落没有行 |
| `nvl-character` | error | NVL 行引用不存在的角色 |
| `nvl-character-kind` | error | NVL 行使用非 NVL 角色 |
| `nvl-empty-line` | warning | NVL 行文本为空 |
| `nvl-no-char` | error | 存在 NVL 段落但工程没有任何 NVL 角色 |
| `sprite-asset` | error | 叠加图引用不存在的素材 |
| `sprite-kind` | warning | 立绘事件使用非立绘素材 |
| `ui-kind` | warning | UI 层使用背景素材 |
| `sprite-tag` | error | 图像 tag 不是合法标识符格式 |
| `sprite-offscreen` | info | 叠加图中心点远在画面外（x/y < −0.5 或 > 1.5） |
| `hide-unshown` | warning | 隐藏事件之前没有对应图层 / tag 的显示事件 |
| `background-asset` | error | 背景切换引用不存在的素材 |
| `effect-intensity` | warning | 特效强度不在 0–1 |
| `effect-duration` | error | 特效时长 ≤ 0 |
| `camera-overlap` | warning | 两个 camera 特效（shake / zoom / blur）时间重叠 |
| `audio-asset-missing` | error | 音频播放事件未选择素材 |
| `audio-asset` | error | 音频播放事件素材不存在 |
| `bgm-kind` | warning | BGM 通道使用非 BGM / voice 素材 |
| `sfx-kind` | warning | SFX 通道使用 BGM 素材 |
| `audio-volume` | warning | 音量不在 0–1 |
| `choice-empty` | error | 选择没有选项 |
| `choice-single` | warning | 选择只有一个选项 |
| `option-empty` | warning | 选项文本为空 |
| `option-duplicate` | warning | 选项文本重复 |
| `option-target` | error | 选项目标舞台不存在 |
| `option-self` | error | 选项跳回当前舞台自身 |
| `option-condition` | error | 选项条件表达式解析失败 |
| `option-action-var` | error | 选项变量操作引用不存在的变量 |
| `variable-event-var` | error | 变量事件引用不存在的变量 |
| `ui-switch-target` | error | UI 切换点引用的套件不存在（导出回退第一套） |

**体检不检查**：手写 / 覆盖 `.rpy` 的语法；Ren'Py GUI 兼容性；真实运行时分支逻辑；未定义变量的条件（求值为 falsy 而非报错）；`resolution`；`pageBreakBefore`；资源格式的平台兼容性；导出后 Lint 结果。

## 标签与常量

| 常量 | 值 |
|---|---|
| `KIND_LABEL` | background 背景、sprite 立绘、ui 界面 / 叠加、bgm BGM、sfx 音效、voice 语音、font 字体 |
| `CATEGORY_LABEL` | route 路线、affection 好感度、flag 剧情标记、resource 资源 |
| `EVENT_LABEL` | dialogue 对白、nvl NVL 段落、sprite 立绘 / 叠加图、hide 隐藏图像、background 背景切换、effect 演出特效、audio 音频、choice 分支选择、variable 变量操作、ui_switch UI 切换 |
| `EFFECT_LABEL` | flash 闪白、shake 镜头震动、zoom 镜头推拉、blur 模糊、letterbox 电影黑边 |
| `ENTRANCE_LABEL` | none 无动画（瞬间出现）、fade 淡入、slide_left 从左侧滑入、slide_right 从右侧滑入、slide_up 自下方升起、slide_down 自上方落下、zoom_in 放大入场、zoom_out 缩小入场 |
| `TRANSITION_LABEL` | none 无转场、dissolve 溶解、fade 淡入淡出、pixellate 像素化、move 移动、vpunch 垂直震动、hpunch 水平震动、blinds 百叶窗、squares 方块、wipeleft / wiperight 擦除 |

## 脚本文件模型

```ts
interface ScriptFile { id: string; name: string; content: string; createdAt: number; updatedAt: number; }
```

- 自动生成文件（7 个，固定顺序）：`script.rpy`、`stage_characters.rpy`、`stage_variables.rpy`、`stage_transforms.rpy`、`stage_effects.rpy`、`stage_ui.rpy`、`stage_frontend.rpy`。它们不出现在 `customFiles` 中，而是由编译器生成或由 `scriptOverrides` 覆盖。
- 手写文件在 `customFiles` 中；`name` 可带子目录（如 `extras/e2e_note.rpy`），不能与生成文件同名，不能重复。
- 代码视图 / 导出使用的最终集合由 `getEffectiveScriptFiles(project, { annotations })` 给出：7 个生成文件（覆盖优先）+ 手写文件（跳过与生成文件同名的项）。
- `stage_ui.rpy` 包含：多套 UI 或存在 `ui_switch` 时的 `default stagelab_active_ui_set = ""`；合法非空 Steam App ID 的 `define config.steam_appid = <数字>`；每个成就功能的 `init python` 数据（含 `steam / rare / icon`）、`*_rows()`（读取 `achievement.has`）/ `*_progress()` 函数与 `stagelab_feature_*()` screen（图标 56×56 / ★☆、`· 稀有`）；全局 `stagelab_achievement_entries`、`stagelab_achievements_check()`、`achievement.register(..., steam=...)` 与 `config.start_interact_callbacks`（仅当至少一个成就；位于成就 screen 之后、舞台按钮 screen 之前）；每个有效按钮所在舞台的 `stagelab_ui_*()` screen（按钮在 screens 层 `zorder 150`；单套 UI 保持旧命名；多套 UI 时每个有按钮套件生成 `stagelab_ui_<setSlug>_<舞台>`，舞台级 `stagelab_ui_<舞台>` 变为活动 UI / 备用条件分发 screen）。没有功能 / 按钮时仍含文件头与说明注释（但合法 App ID / 活动 UI 状态仍会生成）。
- `stage_characters.rpy` 包含全部角色定义；启用字体排版时追加 `style say_dialogue / say_label`（ADV）与 `style nvl_dialogue / nvl_label / nvl_thought`（NVL）字体覆盖；角色独立字体 / 台词颜色写入对应 `Character(...)` 的 `who_font / what_font / what_color` 参数（旁白需要自定义时生成 `Character(None, …)`）。关闭注释时仍保留这些语句。
- `script.rpy` 的 `label start` 在多套 UI / 有切换点时写入 `$ stagelab_active_ui_set = "<第一套 slug>"`，之后由各舞台的 `ui_switch` 赋值改变并持续生效。
- `stage_frontend.rpy` 包含：开场 `stagelab_splash_logo_*` screen 与 `label splashscreen`（仅当 `opening.logos` 非空）；每套 UI 的四类菜单内容 screen `stagelab_menu_<kind>_<setSlug>`；入口 `main_menu`（覆盖开始菜单）、`stagelab_menu_settings`、`stagelab_menu_ingame`、`stagelab_menu_pause`（后三者为 modal 浮层，带 `key "game_menu" action Hide("入口 screen")`；多套 UI 时优先按活动 UI、活动 UI 为空时按备用条件 / 默认套件分发；单套 UI 保持旧的直接 / 条件逻辑）。若 `dialogueUi.enabled` 为 true，还追加每套 UI 的 `stagelab_say_*` / `stagelab_nvl_*` 内容 screen、transform、快捷按钮、入口 `screen say` / `screen nvl`（活动 UI 分发 / 单套 `use`）与空 `screen quick_menu()`。没有默认 UI 套件时不会生成菜单 / 对话界面部分（体检报 `ui-set-missing`），开场部分仍按 `opening.logos` 生成。
- 额外生成资源（不进入脚本文件树）：每个有效舞台按钮与菜单按钮的 idle / hover 9-slice SVG，分别由 `getGeneratedUiAssets(project)` / `getGeneratedFrontendAssets(project)` 返回，路径 `ui/generated/stagelab_button_*_{idle,hover}.svg`；启用对话界面时 `getGeneratedFrontendAssets` 还会返回 `stagelab_dialogue_*` 面板 SVG（仅无图片背景的面板）与快捷按钮 SVG；导出 ZIP 时写入 `game/` 下。
- 输入规则：`scriptOverrides[name]` 一旦存在，自动生成内容被忽略，直到 `resetScriptOverride(name)`（代码视图「恢复自动生成」）；可撤销。
- 导入本地 `.rpy`：若名称与生成文件相同 → 写入 `scriptOverrides` 并提示已接管；若与手写文件同名 → 返回错误；否则新建手写文件。不会解析脚本内容。

## 生成器关键函数（查阅用）

| 函数 | 作用 |
|---|---|
| `compileProject(project, { annotations })` | 返回 7 个生成文件的内容与顺序（含 `stage_frontend.rpy`）；`annotations: false` 输出去注释版本 |
| `getGeneratedUiAssets(project)` | 返回有效按钮的 idle / hover SVG 资源 `{ path, content }[]`；导出 ZIP 与单元测试使用 |
| `getGeneratedFrontendAssets(project)` | 返回有效菜单按钮的 idle / hover SVG 资源 `{ path, content }[]`；启用对话界面时追加面板 / 名牌与快捷按钮 SVG（有图片背景的面板不生成）；导出 ZIP 与单元测试使用 |
| `compileSingleEvent(project, stage, event, options)` | 返回单个事件的脚本文本（检查器代码预览使用） |
| `getEffectiveScriptFiles(project, options)` | 返回生成 + 覆盖 + 手写文件的最终列表 |
| `computeStageLength(stage)` / `computeStageLength` 相关 | 见「时间与预览语义」 |
| `eventEnd(event)` | sprite 返回 `start + max(entranceDuration, 0.5)`；其他 `start + duration` |
| `labelOfStage(stage)` | `stage.label || stage.id || 'stage_unnamed'` |
| `escapeDialogue(text)` | 对白字符串转义（含 `[` → `[[`） |
| `validateProject(project)` | 体检（含 Steam App ID / API 名称 / 重复 / 图标等规则） |
| `collectAchievementEntries(project)` / `buildSteamAchievementManifest(project)` / `steamAchievementReadiness(project)`（`steamAchievements.ts`） | 收集全部成就（含 API 名称、稀有、图标）；构建 Steamworks 对照清单；页面就绪度统计（不直接作为校验器规则） |
| `achievementApiName(ach)` / `safeSteamApiName(ach)` / `deriveSteamApiName(id)` / `uniqueSteamApiName(project, preferred)` | 有效 / 安全 / 推导 / 唯一 Steam API 名称 |
| `isValidSteamAppId(value)` / `normalizedSteamAppId(project)` / `achievementIconIssues(asset)` | App ID 校验 / 规范化；图标规格提示 |
| `resolveAssetCreationPlacement(asset, fallback)` / `effectiveSpriteCenter(event, asset, frame)`（`placement.ts`） | 计算新插入立绘 / UI 的默认坐标 / 预设；按 Ren'Py 内建 at 预设计算事件预览中心 |
| `buildTimelineLanes(project, stage, stageEnd, pps)` / `buildVisualLane(...)`（`lanes.ts`） | 9 条轨道；画面按图层 / zorder / 背景轨道分层并生成 `tracks` 与只读背景条 |

完整函数签名与返回值见 [api-reference.md](api-reference.md)。
