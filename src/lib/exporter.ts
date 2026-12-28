/* Ren'Py 工程导出：ZIP 内含 game/ 脚本、素材与接入说明。 */
import JSZip from 'jszip';
import type { Asset, Project } from '../types';
import { getEffectiveScriptFiles, getGeneratedFrontendAssets, getGeneratedUiAssets, compileProject } from './compiler';
import {
  buildSteamAchievementManifest,
  collectAchievementEntries,
  normalizedSteamAppId,
} from './steamAchievements';

export type AssetBlobLoader = (asset: Asset) => Promise<Blob>;

export function safeFileName(name: string): string {
  return (name || 'project')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 60) || 'project';
}

export function resolveAssetUrl(url: string): string {
  if (/^(data:|blob:|https?:)/i.test(url)) return url;
  if (typeof window === 'undefined') return url;
  return new URL(url, window.location.href).toString();
}

function escapeMarkdownCell(value: string): string {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export async function fetchAssetBlob(asset: Asset): Promise<Blob> {
  const res = await fetch(resolveAssetUrl(asset.url));
  if (!res.ok) throw new Error(`素材「${asset.name}」读取失败：HTTP ${res.status}`);
  return await res.blob();
}

export function buildExportReadme(project: Project): string {
  const lines: string[] = [];
  lines.push(`# ${project.name} · Ren'Py StageLab 导出工程`);
  lines.push('');
  lines.push(`> ${project.subtitle || 'A STAGE LAB PROJECT'}  ·  作者：${project.author || '未填写'}`);
  lines.push('');
  lines.push('本压缩包由 **Ren\'Py StageLab** 自动生成，面向 Ren\'Py 8.x（已在 8.6 文档语义下设计）。');
  lines.push('');
  lines.push('## 目录结构');
  lines.push('');
  lines.push('```');
  lines.push('game/');
  lines.push('  script.rpy              # 舞台主脚本：label start 与全部舞台 label');
  lines.push('  stage_characters.rpy    # ADV / NVL 角色声明');
  lines.push('  stage_variables.rpy     # default 变量（路线、好感度、标记）');
  lines.push('  stage_transforms.rpy    # fx_shake / fx_zoom / fx_blur（ATL）');
  lines.push('  stage_effects.rpy       # ui 图层 + fx_flash / fx_letterbox screen');
  lines.push('  stage_ui.rpy            # 功能与 UI 按钮：成就浏览库 screen / 数据、Steam 成就注册与自动解锁回调 + 各舞台按钮 screen');
  lines.push('  stage_frontend.rpy      # 开场工作室 Logo（label splashscreen）+ 开始 / 设置 / 游戏进行中 / 暂停菜单 screen（按 UI 套件分发）');
  lines.push('  ...                     # 你在「脚本」页手写的 .rpy 文件');
  lines.push('  bg/ sprites/ ui/ bgm/ sfx/   # 导出路径与脚本中字符串一一对应');
  lines.push('  fonts/                       # 可选：你在「字体与排版」中使用的 TTF / OTF 字体素材');
  lines.push('  ui/generated/           # 舞台按钮与菜单按钮自动生成的 9-slice SVG 背景（idle / hover）');
  lines.push('```');
  lines.push('');
  lines.push('## 快速开始');
  lines.push('');
  lines.push('1. 安装 Ren\'Py 8.x SDK，启动 Ren\'Py Launcher。');
  lines.push('2. 新建一个 1920×1080 的新项目（或使用已有项目；建议先备份）。');
  lines.push('3. 将本压缩包中 `game/` 下的所有文件和文件夹复制到新项目的 `game/` 中，覆盖默认 `script.rpy`。');
  lines.push('4. 在 Ren\'Py Launcher 中点击「启动项目」。');
  lines.push('5. 如果 Ren\'Py 提示 lint / 语法问题，运行「检查脚本（Lint）」查看具体行号。');
  lines.push('');
  lines.push('> 如果想并入已有项目而不是覆盖：把生成脚本中的 `label start:` 改为你自己的入口，并将各个 `label stage_*` 与 `stage_*.rpy` 一起复制进去；确认没有同名的角色变量、`fx_*` 变换与 `ui` 图层冲突。');
  lines.push('');
  const achievementEntries = collectAchievementEntries(project);
  const exportAppId = normalizedSteamAppId(project);
  if (achievementEntries.length || exportAppId) {
    lines.push('## Steam 成就对接');
    lines.push('');
    lines.push('- `STEAM_ACHIEVEMENTS.json` 是 Steamworks 对照清单（不参与游戏运行时）。StageLab 不调用 Steamworks 管理 API，也不会自动上传图标或创建成就；请按 `apiName` 在 Steamworks 后台录入名称、描述、图标与稀有标记。');
    const appIdNote = exportAppId
      ? '`' + exportAppId + '`，已生成 `define config.steam_appid = ' + exportAppId + '`（位于 `game/stage_ui.rpy`）。'
      : '未填写，未生成 `config.steam_appid`；本地成就仍可使用。';
    lines.push(`- Steam App ID：${appIdNote} 若目标工程 \`options.rpy\` 已定义同名项，请只保留一处，避免重复定义。`);
    lines.push('- 运行时通过 Ren\'Py 内置 `achievement` 模块注册（`achievement.register(id, steam=API_NAME)`），每次 interaction 开始时检查条件，首次满足时调用 `achievement.grant(...)` 与 `achievement.sync()`；本地 persistent 始终记录，安装并启用 Steam 支持后会自动同步到 Steam。');
    lines.push('- 在 Ren\'Py Launcher 的 preferences → Install libraries 中安装 Steam Support，并通过 Steam 客户端启动游戏；Steamworks 后台的成就 API 名称必须与本清单的 `apiName` 完全一致（区分大小写）。');
    lines.push('- 图标建议 256×256 方形 PNG/JPG（最小 64×64）；Steamworks 后台可基于已达成图标生成未达成（灰度）图标。`rare` 是 StageLab / 清单标记：Steam 是否将成就显示为稀有由 Valve 按全球解锁率判定，不能由游戏 API 强制设置。');
    lines.push('- 条件字段仅用于 StageLab 与本地生成代码，Steamworks 后台无需填写；修改 API 名称前请确认 Steamworks 尚未发布同名成就。');
    lines.push('');
    if (achievementEntries.length) {
      lines.push('| API 名称 | 名称 | 描述 | 稀有 | 图标文件 | 解锁条件 |');
      lines.push('| --- | --- | --- | --- | --- | --- |');
      for (const entry of achievementEntries) {
        const icon = entry.iconPath ? `\`game/${entry.iconPath}\`` : '—';
        const condition = entry.achievement.condition?.trim() ? `\`${entry.achievement.condition.trim().replace(/\|/g, '\\|')}\`` : '始终解锁';
        lines.push(
          `| \`${entry.apiName}\` | ${escapeMarkdownCell(entry.achievement.title)} | ${escapeMarkdownCell(entry.achievement.description)} | ${entry.rare ? '是' : '否'} | ${icon} | ${condition} |`,
        );
      }
      lines.push('');
    }
  }
  lines.push('## 生成脚本如何对应 Ren\'Py 原生能力');
  lines.push('');
  lines.push('| 编辑器功能 | Ren\'Py 原生语句 | 说明 |');
  lines.push('| --- | --- | --- |');
  lines.push('| 舞台背景 | `scene expression "bg/xxx" as stage_bg` + `with fade` | 清空 master 并显示舞台主背景 |');
  lines.push('| 立绘 / UI 叠加 | `show expression "sprites/xxx" as sprite_xxx zorder 20` + ATL 块 | 立绘在 master 层；UI 在 `onlayer ui` 图层（`renpy.add_layer("ui", above="master")`）；每个舞台开头用 `$ renpy.scene("ui")` 清空 UI 图层，避免上一舞台的章节卡/地点标签串场 |');
  lines.push('| ADV 对白 | `akari "台词"` | 使用 `define akari = Character(...)` |');
  lines.push('| 字体与排版 | `style say_dialogue` / `style say_label`、`style nvl_dialogue` / `style nvl_label` / `style nvl_thought`、`Character(..., what_color=..., who_font=..., what_font=...)` | 在「字体与排版」或角色管理中分配字体素材；ADV 与 NVL 可分别使用不同字体，角色可覆盖字体与台词颜色。字体文件随 ZIP 写入 `game/fonts/`。完整效果仍受目标工程 `gui.rpy` / `screens.rpy` 影响 |');
  lines.push('| NVL 混排 | `nvl show dissolve` → `nvl clear` → `角色_nvl "台词"` → `nvl clear` → `nvl hide dissolve` | 使用 `kind=nvl` 角色，结束后自动回到 ADV |');
  lines.push('| 分支选择 | `menu:` / `menu (nvl=True):`、`"选项" if 条件:`、`jump stage_*` | 选项条件使用 Python 表达式 |');
  lines.push('| BGM / 音效 | `play music "bgm/xxx" fadein ... fadeout ... loop volume ...` / `play sound "sfx/xxx" volume ...` | 停止使用 `stop music/sound fadeout` |');
  lines.push('| 闪白 / 黑边 | `show screen fx_flash(...)` / `show screen fx_letterbox(...)` | 由 `stage_effects.rpy` 中的 screen 与 ATL 实现，自动计时隐藏 |');
  lines.push('| 镜头震动 / 推拉 / 模糊 | `camera at fx_shake(...)` / `fx_zoom(...)` / `fx_blur(...)` | 作用于 master 图层，UI 图层与 screens 层不受影响 |');
  lines.push('| 功能按钮 / 成就浏览库 | `show screen stagelab_ui_<stage>` / `hide screen`、`button ... action Show("stagelab_feature_...")`、`ShowMenu("save")`、`Jump("label")` | 按钮 screen 位于 screens 层 zorder 150；背景使用 `Frame("ui/generated/...svg", n, n)`；成就数据与 screen 由 `stage_ui.rpy` 自动生成。舞台按钮不占时间轴事件，整个舞台期间有效 |');
  lines.push('| 开场工作室 Logo | `label splashscreen` + `show screen stagelab_splash_logo_<n>` + `with Dissolve(fade)` + `$ renpy.pause(duration[, hard=True])` | 进入主菜单前按顺序播放；allowSkip=false 时使用 hard pause（不可点击跳过）。若目标工程已有 `label splashscreen`，请先删除或改名旧 label |');
  lines.push('| 菜单界面（开始 / 设置 / 游戏进行中 / 暂停） | `screen main_menu()` / `screen stagelab_menu_<kind>()`、菜单按钮 `button ... action ...`、`ShowMenu("save" / "load" / "preferences")`、`Preference(...)`、`Start()`、`MainMenu(confirm=True)`、`Quit(confirm=True)` | `stage_frontend.rpy` 为每个 UI 套件生成 4 个 screen；多套 UI 时入口 screen 优先按活动 UI（默认第一套 + 时间轴 UI 切换点）`use`，活动 UI 为空时才按 condition 备用，默认套件兜底。浮层菜单为 modal True（进行中 / 暂停 zorder 220，设置 zorder 230）；`close_menu` 生成 `Hide`。`main_menu` 会覆盖 Ren\'Py 自带同名 screen；按钮样式使用与舞台按钮相同的 9-slice SVG |');
  lines.push('| 多套 UI（时间轴切换 / 备用条件） | 入口 screen 与舞台按钮分发器的活动 UI / 备用条件分支；`default stagelab_active_ui_set`；舞台按钮 `screen stagelab_ui_<set>_<stage>` | 新游戏从第一套 UI 开始，时间轴「UI切换」点（`$ stagelab_active_ui_set = "<slug>"`）改变活动套件并持续到下一个切换点；变量随存档 / 回滚保存。活动 UI 为空（进入新游戏前）时才按 condition 依次匹配，默认套件兜底。舞台按钮按套件分组，`script.rpy` 仍只 hide / show 舞台级分发器 |');
  lines.push('| 对话 / NVL 界面（可选） | 覆盖 `screen say(who, what)` / `screen nvl(dialogue, items=None)`；`stagelab_say_<set>` / `stagelab_nvl_<set>` 内容 screen、ATL transform 放置与缩放、9-slice SVG、空 `quick_menu` | 只有顶部「对话界面」页启用「自定义界面」后才生成；每套 UI 分别保存对话框、名牌、NVL 窗口与快捷按钮。未启用时不会覆盖目标工程界面。快捷按钮采用 `ShowMenu` / `Skip` / `Preference` / `HideInterface` 等 Ren\'Py 内置动作；`history` / `save` / `load` / `preferences` 依赖目标工程存在对应 screen（默认 GUI 具备） |');
  lines.push('| Steam 成就 | `define config.steam_appid`、`achievement.register(id, steam=API_NAME)`、`achievement.grant`、`achievement.sync()`、`config.start_interact_callbacks` | 由「成就」页配置的 Steam API 名称 / App ID、解锁条件、稀有标记与图标生成到 `stage_ui.rpy`；运行时在每个 interaction 开始时求值条件并解锁；Steamworks 后台仍需维护名称、描述与图标。详见上方「Steam 成就对接」与 `STEAM_ACHIEVEMENTS.json` |');
  lines.push('| 路线变量 | `default route_akari = False`、`$ affection_akari += 2` | `default` 会自动参与存档与回滚 |');
  lines.push('');
  lines.push('## NVL 混排设置');
  lines.push('');
  lines.push('- `stage_characters.rpy` 已经定义 `define narrator_nvl = nvl_narrator` 与若干 `kind=nvl` 角色；');
  lines.push('- 若希望 NVL 菜单在整页文本之后出现，可在「分支选择」属性中勾选「NVL 菜单」（生成 `menu (nvl=True):`）；');
  lines.push('- 若想微调 NVL 外观，可以启用顶部「对话界面」页按 UI 套件编辑 `screen nvl`；未启用时请编辑项目 `game/gui.rpy` 的 `gui.nvl_*` 变量与 `screens.rpy` 中的 `screen nvl`；');
  lines.push('- 分页回滚可在 `options.rpy` 中添加：`define config.nvl_paged_rollback = True`；');
  lines.push('- 需要让 NVL 窗口在转场期间保持可见时，文档建议设置 `config.empty_window = nvl_show_core`。');
  lines.push('');
  lines.push('## 素材清单');
  lines.push('');
  if (project.assets.length) {
    lines.push('| 名称 | 类型 | 导出路径 | 尺寸 / 时长 |');
    lines.push('| --- | --- | --- | --- |');
    for (const a of project.assets) {
      const meta = a.width && a.height ? `${a.width}×${a.height}` : a.duration ? `${a.duration.toFixed(2)}s` : '—';
      lines.push(`| ${a.name} | ${a.kind} | \`game/${a.fileName}\` | ${meta} |`);
    }
  } else {
    lines.push('（工程未包含素材，可在 Ren\'Py 项目中放入自己的背景和立绘后，在脚本中替换路径。）');
  }
  lines.push('');
  lines.push('## 注意');
  lines.push('');
  lines.push('- 时间轴是「导演时间」：导出时事件按 start 升序线性化为 Ren\'Py 语句；对白在 Ren\'Py 中始终等待玩家点击，因此对白时长仅用于预览和排布。');
  lines.push('- 同一时间只建议存在一个 camera 特效（shake/zoom/blur）；两个重叠的 camera 变换会互相覆盖。可运行 StageLab 的体检（Lint）检查。');
  lines.push('- 对话文本中的 `[` 已转义为 `[[`，避免被 Ren\'Py 当作变量插值；如需文本标签（如 `{w}`），可直接在台词中输入。');
  lines.push('- 字体素材需为 TTF / OTF。`stage_characters.rpy` 通过 `style` 语句调整 ADV / NVL 的说话者与对白字体；角色独立字体写入 `who_font` / `what_font`，文本颜色写入 `what_color`。本环境未安装真实 Ren\'Py SDK，字体加载与界面叠加效果需在目标工程中运行 Lint / 实机确认；如目标项目已有同名 `style` 或自定义 `say_*` / `nvl_*` 样式，请核对优先级与继承关系。');
  lines.push('- UI 叠加图位于自定义 `ui` 图层，不受 `scene` 清空 master 图层影响；镜头特效不会缩放/震动 UI 图层。');
  lines.push('- 导出未包含 `options.rpy` / `gui.rpy` / `screens.rpy`，请沿用 Ren\'Py 新建项目自带文件；若你的项目改过分辨率，请确保为 1920×1080 或在 StageLab 中按实际分辨率新建工程。');
  lines.push('- 舞台 UI 按钮不占时间轴事件：`stage_ui.rpy` 由「界面」页的按钮与功能库生成；切换舞台时 `script.rpy` 会先 hide 所有 `stagelab_ui_*` screen 再 show 当前舞台的 screen。多套 UI 时，舞台按钮按套件生成各自的 screen，分发器优先按 `stagelab_active_ui_set`（第一套默认 + 时间轴 UI 切换点）use，活动 UI 为空时才按 condition 备用 / 默认套件兜底；活动套件没有按钮时该舞台不显示按钮。保存 / 读档 / 设置按钮依赖 Ren\'Py 自带 GUI 的 `ShowMenu("save" / "load" / "preferences")`；自定义功能需要你在目标项目中提供对应 screen / menu / label。');
  lines.push('- 开场与菜单由「开场与菜单」页生成到 `stage_frontend.rpy`：`main_menu` 会覆盖目标工程的同名 screen（只要工程里有默认 UI 套件就会生成，没有单独的开关）；`stagelab_menu_settings` / `stagelab_menu_ingame` / `stagelab_menu_pause` 是由「设置菜单入口 / 游戏内菜单入口 / 暂停菜单入口」功能打开的 modal 浮层。若目标工程已定义 `label splashscreen`，请先删除或改名旧 label。如想完全保留目标工程原有菜单，请在导入时不要复制 `stage_frontend.rpy`，或删除其中你不需要的 `screen main_menu()` / 菜单入口 screen。');
  lines.push('- 启用「对话界面」后，`stage_frontend.rpy` 会追加 `screen say` / `screen nvl` 及空的 `quick_menu` 覆盖；它们会覆盖目标工程 `screens.rpy` 中的同名 screen，快捷按钮嵌入自定义 say / nvl 中。若目标项目已有自己的 say / nvl 扩展或修改过 quick_menu 行为，请先对照合并或关闭该开关；真实 screen 重绘、快捷按钮与 NVL items 行为需在 Ren\'Py 中 Lint / 实机确认。');
  lines.push('- 浮层关闭后回到游戏：`close_menu` 生成 `Hide("入口 screen")`；从进行中 / 暂停菜单点击「打开自定义设置菜单」会先隐藏当前菜单再打开设置（`[Hide("stagelab_menu_ingame"), Show("stagelab_menu_settings")]` 等），避免与 Ren\'Py 原生存读档 / 设置界面叠层；设置内的偏好开关保持设置打开。');
  lines.push('- 浮层菜单支持 Esc / 鼠标右键关闭：入口 screen 内生成 `key "game_menu" action Hide("...")`，因此右键或 Esc 会先关闭 StageLab 菜单，而不是打开 Ren\'Py 原生游戏菜单；开始菜单本身不绑定该键。');
  lines.push('- 设置菜单中的「显示 / 跳过 / 转场」按钮使用 Ren\'Py 的 `Preference("display" / "skip" / "transitions", ...)` 原生动作；音量、文字速度等完整偏好可通过「更多设置（原生）」进入 Ren\'Py 自带 preferences 界面。UI 套件条件（如 `route_akari` 或 `dlc_night == True`）仅作为活动 UI 尚未设置时的备用；时间轴「UI切换」点决定游戏中的活动套件。变量需在「变量」页定义且初值可参与条件求值。');
  lines.push('- `ui/generated/stagelab_button_*.svg` 是按钮的 9-slice 背景（由 UI 编辑器样式生成）；如要修改按钮外观，建议在 StageLab 中调整后重新导出。成就条件使用工程变量在当前 store 中求值；自定义 label / screen 目标需要手动确认存在。');
  lines.push('- 成就的真实 Steam 同步需要 Steam Support 库、正确的 App ID、Steamworks 后台成就与图标；本导出已在 StageLab 校验器与单测中检查生成结构，但本交付环境未安装真实 Ren\'Py SDK / Steam 客户端进行联调。');
  lines.push('- 本工程为编辑器初始导出，建议在 Ren\'Py 中通过 Lint 与实机运行做最终验收。');
  lines.push('');
  lines.push('---');
  lines.push('生成工具：Ren\'Py StageLab。脚本内注释规范：`# [Ren\'Py原生功能 | 语句] 作用说明`。');
  lines.push('');
  return lines.join('\n');
}

export interface ExportOptions {
  annotations?: boolean;
  fileName?: string;
  loader?: AssetBlobLoader;
}

export async function buildRenpyZip(project: Project, options: ExportOptions = {}): Promise<{ blob: Blob; fileName: string; files: string[] }> {
  const annotations = options.annotations !== false;
  const loader = options.loader ?? fetchAssetBlob;
  const zip = new JSZip();
  const rootName = `${safeFileName(project.name)}_renpy`;
  const root = zip.folder(rootName)!;
  const gameDir = root.folder('game')!;
  const files: string[] = [];

  // 将自动生成 / 手动覆盖 / 自定义文件统一写入 game/
  if (annotations) {
    const effective = getEffectiveScriptFiles(project, { annotations: true });
    for (const file of effective) {
      gameDir.file(file.name, file.content);
      files.push(`game/${file.name}`);
    }
  } else {
    // 关闭注释时：生成文件用无注释版；被手动覆盖的文件原样保留（尊重手写内容）
    const compiled = compileProject(project, { annotations: false });
    const names = new Set<string>([...compiled.order, ...Object.keys(project.scriptOverrides).filter((n) => !compiled.order.includes(n))]);
    for (const name of names) {
      const content = Object.prototype.hasOwnProperty.call(project.scriptOverrides, name)
        ? project.scriptOverrides[name]
        : compiled.files[name];
      if (content === undefined) continue;
      gameDir.file(name, content);
      files.push(`game/${name}`);
    }
    for (const f of project.customFiles) {
      if (names.has(f.name)) continue;
      gameDir.file(f.name, f.content);
      files.push(`game/${f.name}`);
    }
  }

  // 素材按 fileName 放到 game/ 下，路径与脚本字符串完全一致
  for (const asset of project.assets) {
    const path = asset.fileName.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!path || path.split('/').includes('..')) throw new Error(`素材「${asset.name}」的导出路径不安全：${asset.fileName}`);
    let blob: Blob;
    try {
      blob = await loader(asset);
    } catch (err) {
      throw new Error(`素材「${asset.name}」导出失败：${err instanceof Error ? err.message : String(err)}`);
    }
    gameDir.file(path, blob);
    files.push(`game/${path}`);
  }

  // UI 按钮的 9-slice SVG 背景（由 stage_ui.rpy 的 Frame(...) 引用）
  for (const generated of getGeneratedUiAssets(project)) {
    gameDir.file(generated.path, generated.content);
    files.push(`game/${generated.path}`);
  }
  // 菜单按钮的 9-slice SVG 背景（由 stage_frontend.rpy 的 Frame(...) 引用）
  for (const generated of getGeneratedFrontendAssets(project)) {
    gameDir.file(generated.path, generated.content);
    files.push(`game/${generated.path}`);
  }

  root.file('RENPY_EXPORT_README.md', buildExportReadme(project));
  files.push('RENPY_EXPORT_README.md');
  const steamManifest = buildSteamAchievementManifest(project);
  if (steamManifest.achievements.length || steamManifest.appId) {
    root.file('STEAM_ACHIEVEMENTS.json', `${JSON.stringify(steamManifest, null, 2)}\n`);
    files.push('STEAM_ACHIEVEMENTS.json');
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  const fileName = options.fileName ?? `${safeFileName(project.name)}_renpy_${new Date().toISOString().slice(0, 10)}.zip`;
  return { blob, fileName, files };
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadText(text: string, fileName: string, mime = 'text/plain;charset=utf-8'): void {
  downloadBlob(new Blob([text], { type: mime }), fileName);
}

export function serializeProject(project: Project): string {
  return JSON.stringify(project, null, 2);
}
