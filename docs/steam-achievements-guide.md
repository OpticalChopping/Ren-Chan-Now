# Steam 成就编辑器指南

> 本文说明第 6 个页面 **「成就」**（成就编辑器，`STEAM ACHIEVEMENTS`）：统一配置 Steam 成就的 **API 名称、名称、描述、未解锁提示、稀有标记、小图标、解锁条件与 App ID**，在「成就墙 / Steamworks 清单」中核对，并生成 Ren'Py 成就注册 / 自动解锁 / 同步代码与 **Steamworks 对照清单 JSON**。
>
> 对应代码状态：2026-12-18。本环境**没有真实 Ren'Py SDK、Steam 客户端与 Steamworks 后台**：生成代码与清单只经过单元测试、Chrome E2E、生成文本 / JSON 断言，**未在真实 Ren'Py / Steam 验证**。StageLab 不调用 Steamworks Web / Admin API、不保存 Steam 凭据、不自动创建成就或上传图标。

## 1. 这个功能是什么

StageLab 把成就分成两层：

- **本地成就**：Ren'Py 内置 `achievement` 模块的本地记录（`persistent`），无需 Steam 即可解锁并在「成就浏览库」查看；
- **Steam 成就**：安装 **Steam Support** 并由 **Steam 客户端启动** 后，Ren'Py 成就后端与 Steam 同步；但 **Steamworks 后台的成就定义（API 名称、名称、描述、图标等）仍须手动创建 / 维护**。

「成就」页生成对接所需的元数据与 Ren'Py 代码：配置 **Steam API 名称**（如 `ACH_FIRST_STEP`）、图标、稀有与条件；可选填 **App ID**（合法时生成 `define config.steam_appid`）；导出时在 `stage_ui.rpy` 生成 `achievement.register(..., steam=API名称)`、条件检查回调、`achievement.grant` 与 `achievement.sync`；并生成 **Steamworks 对照清单**（页面下载 / 复制 / ZIP 根目录 `STEAM_ACHIEVEMENTS.json`）供后台录入核对。

**它不会做什么**：

- 不联网、不调用 Steamworks Web / Admin API、不保存 Steam 凭据；不会创建 / 修改后台成就、上传图标或发布变更；
- 不强制设置 Steam 稀有：Steam 稀有展示由 Valve 按**全球解锁率**计算，`rare` 只是 StageLab / 清单标记；
- 不代替真实 Ren'Py / Steam 验收：本地测试、E2E 与生成文本断言不能证明真实解锁、Steam 同步或界面显示。

### 1.1 本地成就与 Steam 成就

| 场景 | Steam App ID | 生成内容 | 运行效果 |
|---|---|---|---|
| 只使用本地成就 | 留空 | 不生成 `config.steam_appid`；仍生成内部 id 的注册与解锁回调 | 解锁写入 Ren'Py 本地 `persistent`；游戏内「成就浏览库」可查看 |
| 安装了 Steam Support、由 Steam 启动、且 Steamworks 后台配置一致 | 填写合法 App ID | 额外生成 `define config.steam_appid = <数字>` | Ren'Py 的 Steam 后端按 `achievement.register(..., steam=...)` 的映射与 Steam 同步（**本环境未验证**） |
| App ID 无效（例如手工改 JSON 写入字母） | 非空但非法 | 不生成 `config.steam_appid`；体检报 `steam-app-id` | 本地成就仍可用；请修正 App ID |
| 工程没有成就、只填了 App ID | 填写 | `stage_ui.rpy` 只多出 `define config.steam_appid`；无注册 / 回调 | 适合只希望声明 App ID 的情况 |
| 空白工程且无成就、无 App ID | 留空 | 不生成 Steam 清单，也不生成 Steam README 段 | 与旧工程相同 |

### 1.2 前提与准备

- 目标项目使用 **Ren'Py 8.x**；在 Ren'Py Launcher 的 **preferences → Install libraries** 安装 **Steam Support**（需用 Steam 客户端启动才会同步）；
- 在 **Steamworks** 有对应应用 / App ID，并在后台创建成就：**API 名称必须与 StageLab 完全一致（区分大小写）**；名称、描述、图标先在后台准备好；图标 **推荐 256×256 方形 PNG / JPG（最小 64×64）**，Steamworks 可基于已达成图标自动生成未达成灰度图；StageLab 不强制图片格式，只给建议；
- App ID 为纯数字、1–10 位且不超过 `4294967295`；不填时仅使用本地成就。

## 2. 页面导览

### 2.1 入口与布局

顶部导航共 **9 页**：**舞台 / 路线图 / 界面 / 开场菜单 / 对话界面 / 成就 / 素材库 / 变量 / 脚本**。点击 **「成就」**（奖杯图标）进入 **「成就编辑器」**（`STEAM ACHIEVEMENTS`），三栏布局：

- **左栏**：**Steam 对接**（App ID、`已配置 / 未配置 / 无效`）、**成就库**（新建 / 多库选择器 / 名称）、**成就列表**（新建；图标或 ★、序号 `#`、API 名称、`稀有`、缺图标圆点）；下方提示 Steam 字段在本页设置；
- **中栏**：**下载 Steamworks 清单**、**新建成就**、参考条、**成就墙预览** / **Steamworks 清单** 分段切换；
- **右栏**：上移 / 下移 / 复制 / 删除；小图标、名称、描述、未解锁提示、Steam API 名称、稀有、App ID 读数、解锁条件、生成代码 / Steamworks 对照。

「界面」页的成就浏览库编辑保留且**与「成就」页共享同一份数据**；界面页新增说明与 **「前往『成就』页」** 按钮，Steam 字段到「成就」页配置。

### 2.2 两种视图

**成就墙预览**：当前成就库的卡片显示图标或 ★/☆、按**工程变量初始值**静态预览的已解锁 / 未解锁、`稀有`、选中 `编辑中`、标题、描述、提示 / 状态、API 名称、图标路径 /「无图标」、图标规格提醒；状态为 `无条件下始终解锁` / `初始变量下满足条件` / `尚未满足解锁条件`（显示提示）/ `⚠ 解锁条件无法解析`；顶部摘要显示总数 / 稀有 / 有图标数；空状态可「创建成就库」/「新建成就」；点击卡片或左栏条目编辑。

**Steamworks 清单**：说明（不调用管理 API / 不上传图标）、五张读数卡（App ID、API 名称、条件、小图标、描述）、重名提示、**Steamworks 后台核对清单**（第 8 节）、全部成就库的成就行（图标、API 名称、`稀有` / `API 名称无效`、库名、标题、描述、图标路径、条件；点击跳到对应库并选中）；**复制清单** 复制 JSON。

![成就编辑器（E2E 运行后的状态）](../screenshots/32-achievements-editor.png)

> 截图 32 / 33 是 **E2E 第 24 步后的状态**，不是纯种子：App ID `480`、「雨停之后」也设为稀有（加种子「没有忘记的雨」共 2 个）、上传 `public/writer/icon-512.png` 为第 21 个素材（`512×512`，显示推荐提示）；成就仍为 5 个。`480` 仅作数值示例，不代表拥有 / 接入该 Steam 应用。

![Steamworks 清单（同一 E2E 状态）](../screenshots/33-achievements-steamworks.png)

## 3. 快速上手

1. 打开 **「成就」** 页（演示工程有 5 个成就；空白工程点 **「新建成就库」**）；在左栏 **Steam App ID** 填数字（留空 = 仅本地成就）。**新建成就库**会创建第一个成就（默认 `ACH_NEW_ACHIEVEMENT`，占用时 `_2`…）；
2. 点选成就（或 **「新建成就」**），右栏填写 **名称 / 描述 / 未解锁提示**；**Steam API 名称** 留空用按内部 id 推导的名称，建议直接填与 Steamworks 一致的名称；新增默认 `ACH_NEW_ACHIEVEMENT`，复制默认 `<源>_COPY` 并自动唯一；
3. 按需开启 **稀有成就**（只写入 StageLab / 清单，不强制 Steam 稀有）；设置 **小图标**：「上传图标」新建 UI 素材并引用（如 `ui/icon-512.png` → 导出 `game/ui/icon-512.png`），也可选已有图片 / 清除；上传允许常见图片（包括 SVG），Steamworks 推荐 256×256 方形 PNG / JPG（最小 64×64）；
4. 填写 **解锁条件**（工程变量表达式，留空 = 始终解锁；如 `route_akari or route_shizuku`）；即时预览初始变量下：始终解锁 / 已满足 / 尚未满足 / 无法解析；
5. 在 **成就墙预览** 与 **Steamworks 清单** 核对；可 **下载 Steamworks 清单**（`<工程安全名>-steam-achievements.json`）或 **复制清单**；
6. 在「脚本」页或导出 ZIP 中检查 `stage_ui.rpy`：`config.steam_appid`（如填）、`achievement.register`、`achievement.grant`、`achievement.sync()` 与 `config.start_interact_callbacks` 已生成；
7. 按第 8 节 / 第 10 节在 Steamworks 与真实 Ren'Py / Steam 环境验收。

## 4. 字段语义

### 4.1 成就库与基础文本

- **成就库**是 `kind: 'achievements'` 的功能；`name` 是成就浏览 screen 标题与清单的「成就库」列。可有多个库，各有独立 `achievements`；
- **名称 / 描述 / 未解锁提示**：`title` / `description` / `hint`；空名称报 `achievement-title` warning；仅描述为空只是页面提示，描述与提示都为空才有既有 `achievement-empty-text` info；`hint` 只用于游戏内未解锁时替代描述，不用于 Steamworks 后台；
- **内部 id**：`achievement.register` 的本地名称与 `persistent` 键，跨库不能重复（`achievement-id-duplicate` error）；Steam 端只用 API 名称；
- **顺序与保存**：列表顺序决定成就墙 / 清单顺序（右栏上移 / 下移）；删除只移除 StageLab 工程中的成就，**不会删除 Steamworks 后台成就**；修改约 0.6s 防抖保存，可撤销 / 重做。

### 4.2 Steam API 名称

- 有效格式：**字母开头、只含字母 / 数字 / 下划线、长度 4–128**；建议**大写 `ACH_` 前缀**（不符为 warning）；留空时由内部 id 推导（如 `ach-first-step` → `ACH_FIRST_STEP`；无法推导则 `ACH_ACHIEVEMENT`）；
- **默认值**：成就页新建成就 / 新建成就库的第一个成就用 `ACH_NEW_ACHIEVEMENT`（占用时 `_2`…）；复制用 `<源>_COPY` 去重；旧工程缺失时按 id 推导；演示工程 5 个为显式 API 名称（见 4.7）；
- **唯一性**：跨全部成就库、**大小写不敏感**；重复报 `achievement-steam-name-duplicate` error，页面输入框下提示；生成代码用 `achievement.register(内部 id, steam=API名称)` 映射；
- **无效输入**：`achievement-steam-name` error；生成代码用 `safeSteamApiName` 回退推导名（避免坏注册代码），修正前勿依赖 Steamworks 映射；
- **发布后不要修改**：Steamworks API 名称区分大小写且发布后不可修改，改名会失配；后台名称 / 描述 / 图标不会被 StageLab 创建或更新，API 名称只用于 `steam=` 映射与对照清单。

### 4.3 稀有标记

- `rare: true` 写入 StageLab 成就墙（`稀有`、生成 screen 的 `· 稀有` 后缀）与清单 / README 的 `rare` 列；**不是 Steam API 字段**；
- Steam 的稀有展示由 **Valve 按全球解锁率**决定（后台可标记，最终由 Steam 决定），不能通过游戏 API 强制；
- 演示种子只有「没有忘记的雨」为稀有；E2E 又打开「雨停之后」，故截图 32 显示 2 个稀有。

### 4.4 小图标

- `iconAssetId` 可为任意**图片素材**（`ui` / `sprite` / `background` 或 MIME `image/*`）或空；
- **上传**：`createAssetFromFile(file, 'ui', project)` 新建 UI 素材并引用（E2E：`public/writer/icon-512.png` → 第 21 个素材，导出 `game/ui/icon-512.png`）；`accept="image/*,.svg"` 允许 SVG，但 Steamworks 推荐 PNG / JPG；也可从图片素材选择或「清除」；
- **规格提示**（非硬限制）：推荐 **256×256 方形，最小 64×64**；非正方形 / 最小边 <64 为 warning；其它方形（如 512×512）为推荐提示（info / 页面提醒）；宽高未知给提示；256×256 无提示；
- **失效 / 显示**：引用素材被删时保留 `iconAssetId`，页面提示「引用的图标素材已不存在」，体检 `achievement-icon` warning，生成 screen / 清单回退无图标；生成 screen 以 **56×56** 显示有效图标，否则 ★/☆；`PreviewStage` 成就预览也显示图标与 `稀有`；一个成就一个图标；**Steamworks 后台可基于已达成图标生成未达成灰度图**（StageLab 不上传 / 不生成）；上传图标计入素材与 ZIP，清除图标不删除素材。

### 4.5 解锁条件与解锁语义

- **表达式**：工程变量 + [条件表达式子集](data-and-script-reference.md#条件表达式expr)；留空 = **始终解锁**；解析错误报 `achievement-condition` error（页面「条件无法解析」；回调跳过、保持未解锁）；变量须已在「变量」页声明（未声明变量在预览 / 校验中 falsy，真实 store `eval` 可能报错）；
- **页面预览**：按**变量初始值**静态求值（始终解锁 / 已满足 / 尚未满足 / 无法解析），不模拟游戏过程；
- **运行时**：`stage_ui.rpy` 将 `stagelab_achievements_check()` 注册到 `config.start_interact_callbacks`，**每次 interaction 开始时** `eval` 当前 store 中的非空条件；空条件视为满足；
- **解锁与持久化**：`achievement.has(id)` 为假才 `achievement.grant(id)`；本次有变化才 `achievement.sync()`；之后 `achievement.has` 为真跳过，**变量回落不撤销**（本地 persistent）；Steam 未启用时仍写本地，安装 Steam Support 并由 Steam 启动后自动同步（**本环境未验证**）；
- **interaction 边界**：一次 interaction 内临时改变又恢复的变量可能观察不到；请在 interaction 开始时让变量已满足；
- **示例**：`route_akari`、`route_akari or route_shizuku`、`affection_akari >= 6`、`remembered_rain`；空条件适合「开始即解锁」或纯展示。`achievement.register` 在 `init python` 阶段把内部 id 映射到 API 名称。

### 4.6 Steam App ID 与 `config.steam_appid`

- **输入规则**：输入框只保留数字；合法值 1–10 位且 `1..4294967295`（拒绝 `0`、非数字、超长 / 超范围）；**留空合法**（仅本地成就）；状态 `已配置 / 未配置 / 无效`（无效来自旧 JSON / 手工修改）；非法非空值页面标红、体检 `steam-app-id` error；空不报错；
- **生成**：合法 App ID 在 `stage_ui.rpy` 顶部（文件头之后、screen 之前，去掉前导 `0`）生成 `define config.steam_appid = <数字>`；空 / 非法不生成；即使没有成就也会生成该 define（但无成就时不生成 register / 回调）；
- **冲突**：若目标 `options.rpy` 已定义 `config.steam_appid`，**只保留一处**（推荐以 StageLab 为唯一来源）；README 与页面清单都提示；
- **Steam Support**：Ren'Py Launcher → **preferences → Install libraries** 安装，之后由 **Steam 客户端**启动游戏（不是直接从资源管理器运行 exe / 脚本）；Steamworks 后台配置成就与 API 名称；App ID 只声明应用，**不会**自动创建 Steamworks 应用或成就。

### 4.7 数据模型、默认值、旧工程迁移

```ts
interface AchievementDef {
  id: string;             // 内部 id；本地 achievement 名称、持久化键；跨库不可重复
  title: string;
  description: string;
  hint: string;
  condition: string;      // 留空 = 始终解锁
  steamApiName?: string;  // Steamworks API 名称；留空时按内部 id 推导
  rare?: boolean;         // StageLab 墙 / 清单标记；不是 Steam API 字段
  iconAssetId?: string | null; // 小图标素材 id
}
interface SteamSettings { appId: string } // 纯数字字符串；空 = 本地成就
// Project.steam?: SteamSettings；schemaVersion 仍为 1
```

- `Project.steam?: { appId: string }`；演示 / 空白工程均为 `{ appId: '' }`；
- 演示 5 个成就显式 API 名称：**`ACH_FIRST_STEP`、`ACH_AFTER_RAIN`、`ACH_ROOFTOP_WIND`、`ACH_OLD_SCHOOL`、`ACH_REMEMBERED_RAIN`**；仅「没有忘记的雨」为 `rare: true`；初始图标均 `null`；
- 旧工程导入（`sanitizeImportedProject`）：缺失 / 空白 `steamApiName` 按内部 id 推导，`rare: false`，`iconAssetId: null`，`steam: { appId: '' }`；旧 JSON / IndexedDB 可继续导入；
- `makeAchievement()` 默认按 id 推导 API 名称、`rare: false`、`iconAssetId: null`；成就页 / 新建功能使用 `ACH_NEW_ACHIEVEMENT` 去重值；`schemaVersion` 仍为 `1`，无新增必填顶层字段；Steam 字段随工程保存，不属于本机 Ren'Py 对接配置。

## 5. 生成代码与运行时（`stage_ui.rpy`）

`stage_ui.rpy` 相关部分顺序（`generateUi()` 输出；关闭注释只去注释、代码仍生成）：

1. 文件头；合法 App ID 时在文件头之后、所有 screen / init python 之前生成 `define config.steam_appid = <数字>`；
2. 各成就库的 `stagelab_feature_<id>_data`（含 `id / steam / title / description / hint / condition / rare / icon`）、`_rows()`（改用 **`bool(achievement.has(item["id"]))`**，不在 screen 中重新求值条件）、`_progress()` 与 modal screen（`zorder 200`）；有图标时 `add (ach["icon"]) xysize (56, 56)`，否则 ★/☆，`rare` 时标题追加 `"  ·  稀有"`；
3. 全局 Steam / 本地注册与自动解锁（至少一个成就时）：`stagelab_achievement_entries`（所有成就库合并；`steam` 用 `safeSteamApiName`，本地名为内部 id）→ `stagelab_achievements_check()`（空条件通过；`eval` 异常 `continue` 保持未解锁；`achievement.has` 为真跳过；否则 `achievement.grant` 并记 changed；有变化才 `achievement.sync()`）→ 注册循环 `achievement.register(_ach["id"], steam=_ach["steam"])` → `config.start_interact_callbacks.append(stagelab_achievements_check)`；
4. 各舞台按钮 screen（多套 UI 分发，见 [ui-editor-guide.md](ui-editor-guide.md)）。

说明：无效 API 名称由校验器报 error，编译器在该条目用推导安全名注册（成就 screen 的 `steam` 仍显示填写值供对照；请修正错误而非依赖回退）；无成就时不生成注册表 / 回调，空成就库仍保留 screen（`feature-empty-achievements` warning）；关闭注释不影响上述代码；achievement screen 的已解锁 / 未解锁只读 `achievement.has`，解锁完全由 interaction 开始时的回调决定。以上 `achievement.*`、Steam Support 与 `config.start_interact_callbacks` 按 Ren'Py 8.x 约定生成，**未在真实 Ren'Py 中运行验证**（见第 10 节）。

## 6. Steamworks 清单与导出路径

`buildSteamAchievementManifest(project)` 生成用于对照的 JSON（页面下载 / 复制 / ZIP 根目录同名文件）；它不是游戏运行时文件：

```json
{
  "schemaVersion": 1,
  "generator": "RenPy StageLab",
  "projectName": "雨停之后",
  "appId": "",
  "generatedAt": "2026-12-18T10:59:55.069Z",
  "note": "Steamworks 对照清单：StageLab 不调用 Steamworks 管理接口。…",
  "achievements": [
    {
      "apiName": "ACH_AFTER_RAIN",
      "name": "雨停之后",
      "description": "完成明里线或雫线，迎来雨停后的清晨。",
      "rare": false,
      "icon": null,
      "hint": "提示：在序章选择任意一条路线并到达尾声。",
      "condition": "route_akari or route_shizuku",
      "localId": "ach-after-rain"
    }
  ]
}
```

- `icon` 是相对 `game/` 的路径（如 `ui/icon-512.png`）或 `null`；`condition` / `hint` 只用于 StageLab / 生成代码，Steamworks 后台无需填条件；`appId` 为原始配置字符串；`generatedAt` 为 ISO 时间；
- **页面下载**：`<safeFileName(projectName)>-steam-achievements.json`；「复制清单」只复制 JSON；无成就且无 App ID 时下载按钮禁用；
- **ZIP**：有 ≥1 个成就或 App ID 非空时，根目录包含 `STEAM_ACHIEVEMENTS.json`；无成就 / 无 App ID 不含；干净样本已包含（App ID 空、5 个成就、无图标）；`RENPY_EXPORT_README.md` 增加「Steam 成就对接」节（清单、App ID / define 冲突、运行时机制、Steam Support / Steam 启动、图标 / 稀有 / 条件、全成就表与映射表行、未验证声明）；
- **直接 Ren'Py 同步**（[renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md)）：只写目标工程 `game/` 脚本 / SVG / 素材（`stage_ui.rpy` 的 Steam define / 回调与 `ui/` 图标会同步），**不写 `STEAM_ACHIEVEMENTS.json` / README**；清单请从页面下载 / 复制或使用 ZIP；不要把「已同步」当作「Steamworks 后台已配置」；
- **不是 Steamworks 官方导入格式**：清单只供对照；Steamworks 的 Bulk Import 使用自己的 CSV + 图标格式（以官方版本为准）；StageLab 不调用管理 API，不会创建 / 上传成就。

## 7. 校验器与页面就绪度

**校验器（`validateProject`）** 新增 / 相关的 Steam 规则：

| code | 级别 | 触发条件 / 说明 |
|---|---|---|
| `steam-app-id` | error | Steam App ID 非空但不是合法的 1–10 位数字 / uint32（空 App ID 允许） |
| `achievement-steam-name` | error | 有效 Steam API 名称（填写值或自动推导值）不合法：非字母开头 / 含非法字符 / 长度不在 4–128 |
| `achievement-steam-name-style` | warning | API 名称合法但不符合大写 `ACH_*` 约定 |
| `achievement-steam-name-duplicate` | error | 跨所有成就库的**有效** API 名称重复（大小写不敏感） |
| `achievement-id-duplicate` | error | 不同成就库之间的内部成就 id 重复（本地成就名 / 持久化键冲突） |
| `achievement-icon` | warning | `iconAssetId` 指向不存在或非图片的素材（生成 screen / 清单回退为无图标） |
| `achievement-icon-size` | warning / info | 图标规格问题：非正方形 / 小于 64×64 为 **warning**；推荐 256×256、尺寸不可确认等为 **info**（512×512 为 info） |
| `achievement-id` | error（既有） | 同一成就库内内部 id 缺失或重复 |
| `achievement-condition` | error（既有） | 解锁条件无法按条件表达式子集解析 |
| `achievement-empty-text` | info（既有） | 成就**描述与提示都为空**时提示；只有描述空而提示非空时不报 |

**页面就绪度（`steamAchievementReadiness`）** 用于「Steamworks 清单」读数卡与提示，**不**全部进入校验器：未设置图标（`iconAssetId` 为空）、空 App ID、仅描述为空（描述与提示都空才有既有 info）、成就标题重名都只是页面提示；非法非空 App ID 才由 `steam-app-id` 报 error；图标引用失效 / 规格问题由 `achievement-icon` / `achievement-icon-size` 报告。演示工程初始状态（5 个成就、1 个稀有、无图标、无 App ID）**校验 0 error / 0 warning**，这是预期，不代表可以跳过 Steamworks 图标 / App ID 配置。

> 上述图标上传 / 规格 / manifest / 生成代码 / 校验 / ZIP 的自动化由 `tests/steamAchievements.test.ts`（14 项）覆盖；其中 80×40 的非正方形 / 过小图标警告在单元测试中验证，E2E 上传 512×512 验证推荐提示。

## 8. Steamworks 后台核对清单

1. 登录 **Steamworks**，在对应应用下创建成就；**API 名称必须与 StageLab / 清单中的 `apiName` 完全一致（区分大小写；发布后不可修改）**；
2. 录入成就**名称、描述与图标**；图标建议 256×256 方形 PNG / JPG（最小 64×64）；未达成图标可使用灰度版（可由 Steamworks 基于已达成图标自动生成）；可以在后台标记稀有，但 Steam 的稀有展示最终按全球解锁率决定；
3. 在 Ren'Py Launcher 的 **preferences → Install libraries** 安装 **Steam Support**；用 **Steam 客户端**启动游戏（并确保 App ID 正确：StageLab 填写的 `config.steam_appid` 或目标项目的 `options.rpy` 只保留一处）；
4. 导出后运行 Ren'Py **Lint** 并在真实游戏内验证解锁；检查 Steam 端是否同步（**本环境未验证**）；
5. 如果 Steamworks 后台的成就改动需要发布到对应分支，请按 Steamworks 流程发布后再验收；
6. 名称 / 描述 / 图标 / 稀有标记如需变更：先更新 StageLab，重新下载 / 导出清单，再到 Steamworks 同步；**改变 API 名称前确认尚未在 Steamworks 发布同名成就**；
7. 如使用 ZIP / 干净样本：确认 ZIP 根目录有 `STEAM_ACHIEVEMENTS.json` 且 README 的成就表与当前配置一致；如使用直接 Ren'Py 对接同步，请另行从「成就」页下载清单（同步不会写该文件）。

## 9. 排错

| 现象 | 处理 |
|---|---|
| 在游戏里成就没有解锁 | 检查条件变量是否已声明且值在 **interaction 开始时** 已满足；空条件才会首次检查即解锁；检查 `stage_ui.rpy` 是否有 `stagelab_achievements_check()` / `config.start_interact_callbacks`（覆盖或未重新导出会缺失）；查看 `achievement-condition`；解锁按实现写入本地 persistent，不因变量回落撤销（真实 Ren'Py 行为未验证） |
| Steam 未同步成就 | 确认安装 **Steam Support**、由 **Steam 客户端**启动、`config.steam_appid` 正确且只定义一次；Steamworks 后台 API 名称完全一致（区分大小写）、成就 / 图标已配置并发布到对应分支；本环境无法验证真实同步 |
| Steamworks 报 API 名称无效 / 找不到 / 重复 | 核对 `apiName` 与后台完全一致（区分大小写）；StageLab 的 4–128 字符规则只是本地预检；`achievement-steam-name-duplicate` 表示跨全部成就库（不只当前库）有效名称重复；内部 id 冲突是 `achievement-id-duplicate`；**发布后 API 名称不可修改**，改名会失配 |
| App ID 提示无效 / 与 `options.rpy` 冲突 | 输入框只保留数字；合法值 1–10 位且 ≤ 4294967295；旧 JSON 的非法字符串在页面清空 / 修正；`options.rpy` 已有 `config.steam_appid` 时只保留一处；空 App ID 合法（仅本地成就） |
| 上传图标后出现 512×512 提示 / 非正方形 / 过小警告 / 图标没显示 | 推荐 256×256 方形（最小 64×64）；512×512 只是推荐提示，非正方形 / <64 为体检 warning，缺失 / 非图片为 `achievement-icon` warning（screen 回退 ★/☆、清单 `icon: null`）；生成 screen 以 56×56 显示图标；Steamworks 图标仍需后台上传 |
| 稀有开关没让 Steam 显示稀有 | `rare` 只写入 StageLab / 清单；Steam 稀有展示由 Valve 按全球解锁率决定，不能通过 API 强制；后台可标记但最终以 Steam 展示为准 |
| 成就页和「界面」页的关系？ | 两处编辑同一份 `features[].achievements` 数据；界面页保留旧编辑与功能库按钮；Steam 字段（App ID、API 名称、图标、稀有、清单）在「成就」页设置，改完两边都更新 |
| 旧工程导入后 API 名称 / 稀有 / App ID 怎么样了？ | 自动补推导 API 名称、`rare: false`、`iconAssetId: null`、`steam.appId: ''`；旧工程可继续导入；请检查推导名称是否与 Steamworks 重名 / 风格不符（`achievement-steam-name*`） |
| 页面显示「N 个未设置图标 / 未配置 App ID」但体检 0 警告 | 页面就绪度提示 ≠ 校验器：无图标未设置、空 App ID、仅描述为空、标题重名都不进入校验器；无效 App ID / API 名称 / 重复 / 图标引用或规格问题才在体检报告 |
| 下载的清单能直接导入 Steamworks 吗？ | 不能，它是对照清单；Steamworks Bulk Import 使用自己的 CSV + 图标格式（以官方版本为准）；请手动录入或按官方流程导入 |
| 用 Ren'Py 对接同步后找不到清单 | 直接同步只写 `game/` 的脚本 / SVG / 素材，不写 `STEAM_ACHIEVEMENTS.json` / README；请从「成就」页下载 / 复制或使用 ZIP；`stage_ui.rpy` 与 `ui/` 图标会同步 |
| App ID 填 `480` 就代表接入了吗？ | 不是。`480` 是常见测试 / E2E 数值示例；需要你 Steamworks 应用的真实 App ID 与成就配置；填数字只生成本地 `define config.steam_appid`，不会创建 / 验证 Steamworks 应用 |

## 10. 限制与真实环境验收清单

**已知限制（诚实说明）**

- **真实 Ren'Py SDK、Steam 客户端与 Steamworks 后台均未安装 / 未验证**：`achievement.register / grant / has / sync`、`config.start_interact_callbacks`、`config.steam_appid`、Steam Support 自动同步、Steam 启动、56×56 图标 / `· 稀有` 显示均按 Ren'Py 8.x 约定生成，**未在真实 Ren'Py / Steam 运行**；自动化仅为单元测试 + Chrome E2E + 生成文本 / JSON 断言；
- **不调用 Steamworks Web / Admin API**：不联网、不保存凭据、不创建 / 修改 Steamworks 成就、不上传图标、不发布分支；清单不是官方导入格式；
- **稀有 / App ID / 回调**：`rare` 不能由游戏 API 强制（Steam 按全球解锁率展示）；`config.steam_appid` 与目标 `options.rpy` 只保留一处，空 App ID 不生成 define；条件只在 interaction 开始时求值，一次 interaction 内的临时变化可能错过；解锁后本地 persistent 不撤销（真实行为待验证）；
- **API 名称 / 图标**：API 名称发布后不可改，改名会失配；一个成就一个图标；上传不做格式 / 尺寸强制（512 为推荐提示，非正方形 / <64 为 warning）；Steamworks 图标需手动上传，未达成灰度图由 Steamworks 生成；
- **E2E 不验证真实 Steam**：App ID `480` 仅作数值示例，不表示拥有 / 接入；截图 32–33 是 E2E 状态（App ID 480、2 个稀有、21 个素材、512 提示），不是真实 Steamworks 界面；
- 之前功能的上游限制仍在：真实 Ren'Py SDK 未安装、Ren'Py 对接的 Lint / 启动仅用 fake SDK / fake 工程验证；Android APK 已移除（不再属于功能范围）。

**真实环境验收清单（本环境未执行）**

- [ ] 在 Ren'Py 8.x 项目安装 **Steam Support**、填真实 App ID；确认 `config.steam_appid` 只出现一次、与 `options.rpy` 不冲突；用 **Steam 客户端**启动并运行真实 **Lint** 无错误；
- [ ] Steamworks 后台按清单的 `apiName`（区分大小写）创建成就，名称 / 描述 / 图标 / 稀有与页面一致；上传 256×256 方形图标并设置未达成灰度图；更改发布到对应分支；
- [ ] 真实游戏中打开成就浏览 screen，确认 56×56 图标 / ★☆、`· 稀有`、`achievement.has` 与进度正确；触发 `route_akari` / `route_akari or route_shizuku` / 空条件等，验证 interaction 开始解锁、本地持久化、重启保持、Steam 端同步；
- [ ] 验证空条件 / 变量回落 / 临时变量变化：解锁后不撤销、interaction 中间变化可能不被观察；验证无 App ID（仅本地）、非法 App ID（error / 不生成 define）与 `options.rpy` define 冲突处理；
- [ ] 核对 ZIP 的 `STEAM_ACHIEVEMENTS.json`、README 成就表、页面下载清单与后台 / 图标路径一致；验证直接 Ren'Py 同步不写清单（需另下载）；验证 512×512 / 非正方形 / 过小 / 缺失图标的提示与 Steamworks 要求；
- [ ] 修改 API 名称 / 图标 / 稀有 / App ID 前确认 Steamworks 流程；完成真实验收后再更新 README / CHANGELOG 的「未验证」声明。

## 11. 相关文档

- [user-guide.md](user-guide.md)：第 6 个「成就」页操作流程；[ui-editor-guide.md](ui-editor-guide.md)：界面页成就按钮与共享数据
- [data-and-script-reference.md](data-and-script-reference.md)：`AchievementDef` / `SteamSettings` 字段、校验器、生成内容与清单；[api-reference.md](api-reference.md)：`steamAchievements.ts`、Store、组件与测试
- [export-and-renpy-guide.md](export-and-renpy-guide.md)：ZIP / 直接同步 / 页面下载、README 与清单、Lint 验收；[renpy-sdk-integration-guide.md](renpy-sdk-integration-guide.md)：本机对接与「清单不随同步写入」
- [architecture.md](architecture.md)：数据流 / 生成器 / 导出器 / 验证；[testing-and-acceptance.md](testing-and-acceptance.md)：14 文件 / 119 项单测、30 步 E2E、截图 32–33（以及右键 / UI 切换 / 对话界面 / 字体排版 / 画面图层与素材摆放的 34–38）与真实 Steam 验收
- [faq-troubleshooting.md](faq-troubleshooting.md)：常见问题；[renpy-doc-notes.md](renpy-doc-notes.md)：`achievement` 模块与 Steamworks 笔记
- Ren'Py 官方文档：<https://www.renpy.org/doc/html/>（查看 Achievements / Achievement 模块与 Steam Support 相关章节）；Steamworks 成就文档：<https://partner.steamgames.com/doc/features/achievements>
