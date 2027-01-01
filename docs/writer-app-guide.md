# 墨稿 · 手机写作 PWA 与 StageLab 导入

> 「墨稿」是随项目附带的 **Android 手机友好写作 PWA**（`/writer/`）：在手机上随手积累灵感、用简写格式写剧本，再把保存好的手稿一键导入 StageLab 变成可继续编辑的舞台、对白与选项。**独立 Android APK 已停止构建 / 分发**；当前只支持 PWA 与局域网网页方式（旧 APK 仅留历史记录，见 [CHANGELOG.md](../CHANGELOG.md)）。
>
> 对应代码状态：2026-12-19（APK 移除后）。StageLab 编辑器本体见 [user-guide.md](user-guide.md)；UI 按钮见 [ui-editor-guide.md](ui-editor-guide.md)；开场 / 菜单与多套 UI 见 [menus-and-splash-guide.md](menus-and-splash-guide.md)。

![墨稿写作界面（手机视口）](../screenshots/19-writer-editor.png)

## 1. 它是什么

- 一个独立的前端 PWA 页面，位于 `/writer/`，由 StageLab 同一个本地启动器 / 静态构建托管；
- 针对手机竖屏设计（底部标签、大触控区域、安全区适配、自动保存），也支持桌面浏览器；
- **完全本地优先**：项目、手稿、灵感便签保存在当前浏览器的 `localStorage`（键 `stagelab-writer.v1`），不上传服务器；
- 支持 **PWA**：带 manifest、service worker 与 192 / 512 / maskable 图标，通过 HTTPS 或 localhost 打开时可以「安装应用 / 添加到主屏幕」，离线可打开；
- 输出两种 JSON：
  - **`.stagewriter.json`**：当前写作项目的剧稿（给 StageLab 导入）；
  - **写作 App 备份 `.json`**：这台设备上全部写作项目的备份（格式 `stagelab-writer-backup`；也可在写作 App 内恢复）。

StageLab 侧新增 **工程菜单 → 导入写作 App 剧稿…**，把 `.stagewriter.json` 转为真实的 StageLab 数据（新建工程或追加到当前工程）。

## 2. 在 Android 上使用（PWA / 局域网）

### 方式 A：同一 Wi-Fi 下使用网页版

在 Windows 电脑上双击项目根目录的 **[Writer.bat](../Writer.bat)**（或运行 `npm run writer`）。它会：

1. 复用 [StageLab.bat](../StageLab.bat) 的 Node / 构建检查；
2. 以 **`--lan` 局域网模式** 启动启动器（绑定 `0.0.0.0`），并在电脑浏览器打开 `/writer/`；
3. 控制台打印形如 `http://<电脑的局域网 IP>:4173/writer/` 的地址。

让手机与电脑连接**同一 Wi-Fi**，在 Android Chrome 中打开打印的 `/writer/` 地址即可使用。Windows 防火墙第一次弹出时请允许 Node.js 的专用网络访问。

> **安全说明**：`--lan` 模式只提供静态页面；所有 `/api/*`（终端执行、后端日志、session 令牌）在此模式下都会返回 403，StageLab 页面的日志 / 终端自动回退为不可用。请只在可信任的家庭 / 内网使用。
>
> HTTP 局域网访问不能注册 service worker，因此无法离线安装；浏览器内仍可正常写作，数据保存在该手机浏览器中。

也可以手动：`StageLab.bat --lan --no-open`、`node scripts/serve.mjs --lan`，再在手机打开控制台的 `/writer/` 地址。

### 方式 B：HTTPS 安装离线 PWA

PWA 的离线安装要求 **HTTPS**（或本机 localhost）。有两种做法：

1. **部署整个 `dist/`** 到任意 HTTPS 静态托管（GitHub Pages、Netlify、Cloudflare Pages、对象存储静态网站等）；手机打开 `https://<你的域名>/writer/`；
2. **只部署 `dist/writer/` 目录** 到 HTTPS 静态托管的某个子路径（如 `/writer/`），不会包含 StageLab 编辑器；
3. 在 Android Chrome 中打开后，浏览器菜单会提供 **「安装应用 / 添加到主屏幕」**（或页面里的「安装到主屏幕」按钮）；安装后为独立窗口、可离线打开。

页面是纯静态文件，不需要 Node 或任何后端。`dist/writer/` 中的相对路径（`./manifest.webmanifest`、`./sw.js` 等）使它可以部署在任意子路径。

### 方式 C：电脑 / localhost

直接访问 `http://127.0.0.1:4173/writer/`（StageLab 启动器默认已托管）。localhost 属于安全上下文，service worker 与安装提示也可用；可在电脑 Chrome 中安装后离线使用。

### 关于已移除的 APK

独立 APK 的源码（原 `android/`）、安装包（原 `release/`）、构建脚本、截图 23/24 与配套指南均已移除；**不再提供 APK 下载、安装、签名、升级或构建说明**，也不会重新构建 APK。`public/writer/app.js` 中仍保留检测 `window.StageWriter` 的旧原生桥接分支，仅作为未使用的历史兼容代码，不是当前受支持的产品功能；当前手机端只支持上述 PWA / 局域网方式，数据在浏览器 `localStorage` 中。

## 3. 写作 App 页面

### 3.1 手稿列表（首页）

- 展示本机所有写作项目：名称、最近内容摘要、手稿篇数、灵感条数、更新时间；
- 「＋ 新建手稿」创建新项目；卡片上的「重命名 / 删除」管理项目；
- 首次打开会带一个示例项目《雨夜便利店 · 示例》（含 1 篇示例剧本 + 2 条灵感），可以直接阅读 / 修改，也可以删除或新建；
- 顶部「安装到主屏幕」在支持安装的浏览器中出现；页脚有「打开 StageLab 编辑器」链接（仅当写作 App 与 StageLab 部署在同一站点时有效）。

### 3.2 手稿标签页

- 列表卡显示标题、摘要、字数、场景数、预计阅读时间；
- 「＋ 新建」创建空白手稿并进入编辑器；
- 卡片「继续写」进入编辑器，「删除」删除该篇手稿；
- 编辑器标题可随时修改；正文自动保存（`.save-state` 显示「已保存 / 保存中…」）。

编辑器提供：

- **格式工具条**：`【场景】`、`旁白：`、`【选项】`、`- 选项`、`// 备注`、格式说明；
- 大字号衬线正文 + 手机安全区适配；正文输入不会触发整页重绘，减少掉字与光标跳动；
- 顶部「?」打开**简写剧本格式**底部抽屉，含示例、规则与「插入示例模板」；
- 首次进入见下方格式规则；写完后回到「导出」。

### 3.3 灵感标签页

- 顶部是快速收集框：输入一句话 / 一个画面 / 一个名字，点「收进灵感箱」（或桌面 `Ctrl+Enter`）；
- 每条灵感便签都直接是可编辑文本框，失焦前自动保存（随输入防抖保存）；
- 「写成手稿 →」：把便签每一行转为旁白、以首行作为场景名，生成一篇新剧本并直接进入编辑器；
- 删除便签会确认；
- 灵感不会丢：导入 StageLab 时可选把全部灵感保存为手写注释文件 `writer_notes.rpy`。

### 3.4 导出标签页

- **导出给 StageLab**：下载当前项目 `<手稿名>.stagewriter.json`；没有手稿时会提示先写一篇；
- **分享文件**：浏览器支持 Web Share（文件分享）时显示，适合直接发到聊天 / 云盘；不支持时用下载；
- **备份全部数据**：下载包含所有写作项目的 `.json` 备份（`format: "stagelab-writer-backup"`）；
- **导入备份 / 草稿**：
  - 选择备份 → 确认后替换本机全部项目；
  - 选择 `.stagewriter.json` → 作为新项目导入到本机（可以继续写，也可以再次导出）；
- 步骤说明与安装提示。

![StageLab 中的写作 App 导入弹窗](../screenshots/20-writer-import-modal.png)

## 4. 简写剧本格式

写剧本只需要几种标记，像写备忘录一样：

```text
【场景】黄昏教室
旁白：放学后的教室，夕阳把黑板照得发亮。
明里：喂——发什么呆呢？
我：啊，没什么。

【选项】要怎么做？
- 和明里一起上天台 -> 天台的月光
- 去旧校舍找雫

【场景】天台的月光
明里：……你来了。
```

| 写法 | 含义 |
|---|---|
| `【场景】标题`（也支持 `【场景：标题】`、`[场景]标题`） | 开始一个新场景，StageLab 导入为一个舞台 |
| `旁白：文字` | 旁白事件 |
| 单独一行、没有 `角色名：` 前缀 | 也是旁白 |
| `角色名：台词`（中文 / 英文冒号） | 对白事件；角色名 1–16 个字符，只含中英文、数字、空格、`_`、`·`、`.`、`-`；以显示名复用已有角色，找不到则自动创建 ADV 角色 |
| `【选项】提示` + 后续 `- 选项` 行 | 一个选择事件（menu）；`【选项：提示】`、`[选项]提示` 也支持 |
| `- 选项文字 -> 场景标题` | 选项直接跳转到指定场景（也支持 `→`、`⇒`）；目标按场景标题匹配 |
| `//` 开头的行 | 写作备注，不导入 |
| `注：` / `注释：` / `说明：` / `提示：` / `备注：` / `设定：` / `备忘：` 开头的行 | 作者说明，不导入；导入弹窗会显示提示 |
| 空行 | 分隔用；选项内的空行不影响选项归属 |

### 4.1 场景与自动目标

- 没有 `【场景】` 的整篇手稿仍可导入：会以手稿标题作为一个场景，所有段落都放进去；
- 场景标题可以为空（生成「场景 N」）；完全空白的场景在导入时跳过并给出提示；
- 一篇手稿可以包含多个场景；导入时按「手稿顺序 → 场景顺序」排到路线图末尾，并自动把前一个场景的默认后继连到下一个场景；
- **选择事件的最后一段**如果没有下一场景，则选项保持未指定目标；如果后面还有场景，未指定目标的选项会**自动指向下一场**（方便线性剧本直接预览 / 运行）；如果有 `->` 则尊重显式目标；
- 选择事件不在场景末尾时不会自动指向下一场（因为后面还有内容）；未指定目标的选项会保持 null，导入提示会告诉你到 StageLab 路线图连接；
- 显式目标找不到任何场景时，选项目标留空并显示警告；
- 目标解析优先级：**同一篇手稿里同标题场景** → 所有导入场景中同标题（先出现者）→ 追加模式下当前工程中已有的舞台名称或 label；
- 场景名称重复时，StageLab 会为舞台名和 label 自动去重；选项解析按上述优先级找到第一个匹配。

### 4.2 角色

- 以显示名匹配当前工程中已有的 ADV 角色（优先非旁白角色）；匹配到「我」会复用空白工程自带的 `me`；
- 找不到则创建新 ADV 角色：内部 id 固定按 `char`、`char_2` … 顺序分配（与显示名解耦，不会和 Python 关键字 / 其它角色 id 冲突），显示名为你写的名字，颜色从调色板中选取；
- `旁白` / `narrator` 使用工程的 narrator 角色；若不存在会补一个；
- 不解析 NVL、变量操作、条件选项、立绘、音效等；它们可在导入后于 StageLab 中追加 / 手写。

### 4.3 局限

- 不支持 NVL 段落、镜头特效、变量指令、选项条件 / 选项变量操作、立绘 / UI / 音频；
- 一个场景的正文是一串顺序事件，不支持在场景内重新排序（导入后在时间轴拖动即可）；
- 选项目标按**标题**匹配；修改场景标题后请重新导出（或在 StageLab 路线图手动连接）；
- 台词时长采用估算值（旁白 2.8s、对白 2.4s、选择 3.2s），仅影响 StageLab 时间轴排布与预览；Ren'Py 里对白仍等待点击。

## 5. 导入 StageLab

### 5.1 入口

在 StageLab 顶部工程菜单 → **导入写作 App 剧稿…**，选择 `.stagewriter.json`。

- 文件最大 4MB；必须是写作 App「导出给 StageLab」生成、`format: "stagelab-writer"` 的 JSON；
- 失败时会用 Toast 显示清楚的原因（不是 JSON、format 不对、没有手稿等）；
- 导入前会弹出预览：手稿名、文件名、手稿数、灵感数、舞台 / 对白 / 旁白 / 选择 / 选项数量、新增角色数、将生成的舞台列表、解析提示和映射说明。

### 5.2 两种模式

| 模式 | 行为 |
|---|---|
| **新建工程**（默认） | 用导入内容创建新的 StageLab 工程（工程名 = 写作项目名；清空空白默认舞台 / 素材 / 变量 / 覆盖 / 手写文件；保留空白工程自带默认角色 `narrator` / `narrator_nvl` / `me` 以便角色复用）。当前编辑器里的工程会被替换，历史记录清空。建议先导出工程 JSON 备份。 |
| **追加到当前工程** | 保留当前工程名称、起始舞台、现有舞台与数据；把导入的舞台追加到路线图末尾并按默认后继串起来；新增角色 / 占位背景 / 灵感注释文件；历史记录也会清空。 |

> 两种模式都会替换「当前工程」并重置撤销历史；若要保留原工程，请先在工程菜单「导出工程 JSON」。写作 App 里的原稿不会被改动。

### 5.3 导入映射

| 写作 App | StageLab |
|---|---|
| 手稿（script） | 其内的每个场景成为舞台；`stage.description` 记录手稿 / 场景来源 |
| `【场景】标题` | 舞台名；`label` 自动生成 `stage_<ascii slug>`（中文标题得到 `stage_writer`、`stage_writer_2`…；与现有舞台 / 追加合并时自动去重）；默认后继指向下一个场景 |
| 旁白行 / 旁白： | `dialogue` 事件，角色为 narrator；起始时间自动累加（旁白 2.8s） |
| 角色名：台词 | `dialogue` 事件，角色自动匹配 / 新建（对白 2.4s） |
| 【选项】+ `- 选项` | `choice` 事件（`nvlMenu: false`；选项 3.2s）；选项 `targetStageId` 按 4.1 规则解析；不带变量操作与显示条件 |
| `writer_notes.rpy` | 可选：全部灵感便签导出为自定义手写文件（全部行都是 `#` 注释，Ren'Py 忽略，不影响导出） |
| 占位背景 | 每次导入生成 1 个 `background` 素材（`bg/writer_placeholder_*.svg`，SVG data URL，1920×1080，不含文字元素），所有导入舞台引用它；可在舞台设置里换成自己的背景 |
| 灵感便签 | 未勾选保存注释文件时不进入 StageLab（保留在写作 App 与备份文件中）；导入弹窗会显示数量 |

关键行为：

- 新工程：`startStageId` 指向第一个导入舞台，`activeTab` 切到舞台页并选中第一个舞台；追加模式选中第一个追加的舞台；
- 新工程作者取写作项目的 `author`（写作 App 里目前没有作者输入框，可在工程设置中修改 JSON 后导入）；`subtitle` 设为 `FROM STAGELAB WRITER`；
- 新工程会移除空白工程默认的「开场 · 新舞台」，避免留下空舞台；
- 导入后工程体检应显示 0 个错误（示例 E2E 导入后舞台 / 角色 / 目标均合法）；选项未指定目标等只是提示，不阻塞导入。

### 5.4 导入后

![导入后的舞台与时间轴](../screenshots/21-writer-imported-stage.png)

- 舞台页显示第一个场景的占位背景、对白与选择事件；可在时间轴继续拖动、复制、加立绘 / 主题背景；
- 路线图里可看到导入舞台的默认后继与选项目标；需要补连的选项会保持未连接，按提示处理；
- 跳转或续写下一场景：可修改各个舞台的「默认后继舞台」；
- 灵感文件在脚本页以手写文件出现（`writer_notes.rpy`），可编辑、下载、删除；不会自动覆盖；
- 导入的舞台与角色都是普通 StageLab 数据，可复制、重命名、导出 Ren'Py 工程。

## 6. 从写作 App 到 Ren'Py

导入完成后，StageLab 的导出流程不变：工程菜单 → 导出 Ren'Py 工程 ZIP → 在 Ren'Py 8.x 中验收。

- 导入的舞台在 `script.rpy` 中对应 `label stage_writer*`，其对话 / 选项正常编译；
- 占位背景作为 `bg/writer_placeholder*.svg` 导出；如已替换成真实背景，则导出真实素材；
- `writer_notes.rpy` 是注释文件，会进入 ZIP；它不影响 Ren'Py。

**仍未验证**：本环境没有 Ren'Py SDK，无法对「写作 App 导入 → 导出 → Ren'Py Lint / 实机」链路做官方验收；请在正式使用前至少运行一次 Ren'Py Lint 并走查一个导入工程。

## 7. 数据、备份与安全

| 数据 | 位置 | 说明 |
|---|---|---|
| 写作项目 / 手稿 / 灵感 | 手机或电脑浏览器的 `localStorage`，键 `stagelab-writer.v1` | 仅在当前浏览器、当前 origin 下；无账号、无云同步 |
| `.stagewriter.json` | 文件（下载 / 分享） | 可由 StageLab 导入；也可再导入写作 App 作为新项目 |
| 写作 App 备份 `.json`（`-backup.json`） | 文件（「备份全部数据」下载） | 包含所有写作项目；恢复时替换本机全部数据 |
| 离线缓存 | 浏览器 Cache Storage，`stagelab-writer-v1` | service worker 离线缓存 app shell；在线时自动更新主文件 |
| PWA manifest / 图标 | `dist/writer/manifest.webmanifest`、`icon-*.png` | 通过 HTTPS 或 localhost 安装时使用 |

注意事项：

- 清理浏览器站点数据会删除本机手稿；换设备前请「备份全部数据」；
- 局域网模式（`--lan` / `Writer.bat` / `npm run writer`）会暴露静态站点给局域网，但**强制关闭 `/api/*` 与系统终端**；不要在公共 Wi‑Fi 上启动；HTTP 局域网不能安装 PWA 离线功能；
- 写作 App 不需要任何登录或网络账号；`fetch` 只用于加载自身静态文件；
- 在 PWA 中写入的数据按 origin 隔离。若从 `http://<IP>:4173/writer/` 切到 `https://<域名>/writer/`，数据不会自动迁移，请先导出备份 / `.stagewriter.json`。
- 更换手机 / 浏览器、清除站点数据或卸载 PWA 前，请先导出「备份全部数据」和需要的 `.stagewriter.json`；旧 APK（已移除）的数据原本在 App 私有存储中，与浏览器 PWA 不共享。

## 8. 验证

- 单元测试：`tests/writerImport.test.ts`（6 项）覆盖格式校验、简写语法解析、新建 / 追加工程、角色 / 目标 / 自动目标 / 占位背景 / 灵感注释文件与错误提示；总计 14 个文件 / 119 项；
- E2E 第 30 步：在 430×900 手机视口打开 `/writer/` → 新建项目 → 写手稿（2 场、4 条事件）→ 格式帮助 → 灵感便签 → 导出 `.stagewriter.json` 并校验 JSON → 在 StageLab 工程菜单导入 → 切换追加 / 新建模式 → 新建工程并检查 2 个舞台、首个舞台 4 个事件 → 检查 `writer_notes.rpy`；截图 `19-writer-editor.png`、`20-writer-import-modal.png`、`21-writer-imported-stage.png`、`22-writer-notes-script.png`；E2E 共 30 步（第 23 步开场 / 菜单 / 多套 UI、第 24 步 Steam 成就编辑器、第 25 步右键快捷菜单、第 26 步时间轴 UI 切换、第 27 步对话界面、第 28 步字体与排版、第 29 步画面图层与素材摆放，写作导入为第 30 步且仍排最后）；
- PWA：service worker 安装成功、离线（`context.setOffline(true)`）刷新仍可打开首页；manifest 可读取、图标 192/512/maskable/Apple 存在；
- 局域网：`node scripts/serve.mjs --lan` 与 `Writer.bat --no-open --port 4191` 实测可启动，`/writer/` 返回 HTML、manifest 返回 `application/manifest+json`、`/api/session` 与 `/api/terminal/exec` 返回 403；
- 未执行：Android 真机上的 PWA 安装 / 离线启动 / 分享与文件选择器（本环境无 Android 设备）、Ren'Py SDK Lint / 实机验收、Firefox / Safari 兼容性；旧 `window.StageWriter` 原生桥接已不再作为产品验证，当前支持面仅为 PWA / 局域网。

## 9. 相关文件

| 路径 | 说明 |
|---|---|
| `public/writer/index.html` / `app.js` / `writer.css` | 写作 PWA 全部前端（无第三方依赖，随 `vite build` 原样复制到 `dist/writer/`） |
| `public/writer/manifest.webmanifest` / `sw.js` | PWA manifest 与离线 service worker |
| `public/writer/icon-*.png` / `apple-touch-icon.png` | 图标（由 `scripts/gen_writer_icons.py` 生成） |
| `src/lib/writerImport.ts` | `.stagewriter.json` 解析、简写剧本解析、StageLab 转换计划 |
| `src/components/WriterImportDialog.tsx` | 导入预览 / 模式选择 / 导入弹窗 |
| `src/store.ts` → `applyWriterImport(plan)` | 应用导入计划、重置历史、保存并选中导入舞台 |
| `samples/writer-demo.stagewriter.json` | 示例剧稿（由示例项目导出） |
| `Writer.bat` / `npm run writer` | Windows 一键启动 LAN 模式并打开写作 App |
| `scripts/serve.mjs` 的 `--lan` / `--open-writer` | 局域网静态服务（关闭 API / 终端）与自动打开 `/writer/` |
| `docs/writer-app-guide.md` | 本文 |

相关文档：[user-guide.md](user-guide.md)、[ui-editor-guide.md](ui-editor-guide.md)、[launcher-and-terminal.md](launcher-and-terminal.md)、[export-and-renpy-guide.md](export-and-renpy-guide.md)、[testing-and-acceptance.md](testing-and-acceptance.md)、[faq-troubleshooting.md](faq-troubleshooting.md)。
