import React, { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenText,
  Check,
  CircleHelp,
  Clapperboard,
  Code2,
  Download,
  ExternalLink,
  FileJson,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Info,
  Keyboard,
  LayoutGrid,
  Link2,
  Lightbulb,
  ListChecks,
  MonitorPlay,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  SquareTerminal,
  Sun,
  Trophy,
  Trash2,
  Type,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { useApp } from '../store';
import type { CharacterDef, LintIssue, Project } from '../types';
import { validateProject } from '../lib/validator';
import { getStage } from '../lib/compiler';
import { buildRenpyZip, downloadBlob, downloadText, serializeProject, safeFileName } from '../lib/exporter';
import { Segmented, Select, Switch, TextInput, Kbd } from './common';
import { ModalShell } from './ModalShell';
import { RenpyLinkDialog } from './RenpyLinkDialog';
import { TypographyModal } from './TypographyModal';
import { QuickEditDialog } from './QuickEditDialog';
import { projectFontAssets } from '../lib/fonts';

// ------------------------------------------------------------------------------------------------
// Help
// ------------------------------------------------------------------------------------------------

const HELP_TABS = [
  { id: 'quickstart', label: '快速上手', icon: <Lightbulb size={14} /> },
  { id: 'renpy', label: 'Ren\'Py 对照', icon: <BookOpenText size={14} /> },
  { id: 'shortcuts', label: '快捷键', icon: <Keyboard size={14} /> },
  { id: 'notes', label: '边界与说明', icon: <Info size={14} /> },
] as const;

type HelpTab = (typeof HELP_TABS)[number]['id'];

function HelpModal() {
  const closeModal = useApp((s) => s.closeModal);
  const [tab, setTab] = useState<HelpTab>('quickstart');

  return (
    <ModalShell
      title="StageLab 使用手册"
      eyebrow="HELP & REN'PY REFERENCE"
      icon={<CircleHelp size={18} />}
      onClose={closeModal}
      width={940}
      className="help-modal"
    >
      <div className="help-tabs">
        <Segmented value={tab} onChange={setTab} options={HELP_TABS.map((t) => ({ value: t.id, label: <>{t.icon} {t.label}</> }))} />
      </div>

      {tab === 'quickstart' && (
        <div className="help-content">
          <div className="help-hero">
            <div className="help-hero-kicker">DIRECTOR'S WORKFLOW</div>
            <h3>像剪辑一支片子那样，导演你的 Ren'Py 舞台</h3>
            <p>StageLab 把每一个 <b>舞台</b> 定义为一张背景之上的多轨演出：对白、NVL 全文页、立绘、UI 叠加、BGM、音效、镜头特效与分支选择共享同一条时间轴。</p>
          </div>
          <div className="help-steps">
            {[
              { icon: <Clapperboard size={17} />, title: '1 · 搭一个舞台', text: '在左侧「舞台」列表新建舞台，在右侧选择主背景与开场转场。左侧切到「素材」可把立绘、UI 拖到预览画布上——松开鼠标即落在当前播放头，随后可直接拖动位置、拖动选中框角上的圆点缩放（超出画面的角会自动让位给可见角）。' },
              { icon: <ListChecks size={17} />, title: '2 · 编排时间轴', text: '时间轴有 对白 / NVL 段落 / 画面 / 演出 / BGM / 音效 / 分支 / 变量 / UI 切换 九条轨道。用上方按钮在播放头处插入事件；拖动片段改起点，拖片段右缘改时长。立绘与 BGM 的显示跨度由后续 hide / 替换 / BGM 事件或舞台结束推导。右键对白片段可快速编辑、添加预制演出效果与音效，或复制 / 删除；右键舞台画布可打开舞台属性、字体排版或删除舞台。游戏开始默认使用第 1 套 UI；在「UI切换」轨道插入坐标点并选择套件后，之后的舞台、菜单与舞台按钮持续使用该套件，直到下一个切换点。' },
              { icon: <BookOpenText size={17} />, title: '3 · 把 NVL 段落插进普通对白', text: '点击时间轴「NVL」插入一个全文段落，填入多行台词。导出时自动生成 nvl show dissolve → nvl clear → 多行 NVL 对白 → nvl clear → nvl hide dissolve，随后自动回到 ADV 对话框。NVL 行必须使用 kind=nvl 的角色（项目默认已提供 shizuku_nvl、akari_nvl、narrator_nvl）。' },
              { icon: <Sparkles size={17} />, title: '4 · 把控演出', text: '在「演出」轨插入闪白、镜头震动、推拉、模糊或电影黑边，在右侧调整强度与时长；在立绘事件里设置淡入、滑入、缩放等入场动画，并拖动滑块调整位置、缩放、层级与入场强度。右键任意对白片段或预览中的对白，可一键添加预制演出效果与音效。' },
              { icon: <Film size={17} />, title: '5 · 单舞台预览与调试', text: '按空格或播放按钮，在预览中实时查看当前舞台。到选项起点会自动暂停：直接点击选项就能按分支跳转到目标舞台，并携带变量变化。打开「调试 HUD」可看到当前活动 Cue、接下来的 Cue 与变量快照；打开「安全框」检查字幕区域。' },
              { icon: <Workflow size={17} />, title: '6 · 统筹路线与选择', text: '在「路线图」中拖动节点右侧端口到另一个节点，修改默认后继；彩色虚线是每个 menu 选项的 jump 分支。右侧面板可以修改默认后继、选项目标、查看谁通向当前舞台，也可一键自动布局。「分支」事件里可设置选项条件（if）与变量操作。' },
              { icon: <SlidersHorizontal size={17} />, title: '7 · 管理变量', text: '在「变量」页创建路线 bool、好感度 int、剧情标记等变量，编辑初值、范围与说明。列表会显示播放头时刻的实时快照；展开详情可查看每个变量在时间轴与选项中的引用位置并一键跳转。' },
              { icon: <LayoutGrid size={17} />, title: '8 · 界面按钮与功能导入', text: '在「界面」页查看分辨率 / 比例 / 按钮尺寸参考，创建成就浏览库、存档、读档、设置或自定义功能；选中任意舞台后点击功能右侧的「＋ 按钮」，即可把功能作为按钮导入。预览中可拖动按钮移动、拖右下角手柄缩放，右侧可精调尺寸、位置、颜色、字号与可见条件。按钮是舞台级 UI，切到「舞台」页点击即可测试成就浏览等功能。' },
              { icon: <MonitorPlay size={17} />, title: '9 · 开场、菜单与多套 UI', text: '「开场菜单」页编辑游戏启动时的开场工作室 Logo（图片、标题、时长、淡入淡出、允许点击跳过），并分别编辑开始菜单、设置菜单、游戏进行中菜单、暂停菜单四套画面；每套画面可拖拽按钮、设置背景 / 标题 / 遮罩与按钮动作（开始、存读档、设置偏好、关闭菜单、自定义 screen 等）。新游戏默认持续使用第一套 UI 套件；在舞台时间轴插入「UI切换」坐标点并选择目标套件后，之后的舞台 / 菜单 / 舞台按钮持续使用该套件，直到下一个切换点（条件字段仅在活动 UI 尚未设置时备用）。四类菜单与舞台按钮都按套件分别保存。要打开进行中 / 暂停菜单，在「界面」页新建对应的「菜单入口」功能并导入为任意舞台按钮；设置菜单可用「打开自定义设置菜单」按钮进入。导出结果写入 stage_frontend.rpy。' },
              { icon: <Trophy size={17} />, title: '10 · Steam 成就与解锁条件', text: '「成就」页统一编辑成就名称、描述、小图标、稀有标记、解锁条件与 Steam API 名称，并在「Steam 对接」填写 App ID。达到条件时，生成的 stage_ui.rpy 会在每次 interaction 开始时求值并调用 achievement.grant + achievement.sync；条件留空视为始终解锁。可在「Steamworks 清单」对照后台字段并下载 JSON 清单。真实 Steam 同步需要在 Ren\'Py 中安装 Steam Support、由 Steam 客户端启动游戏，并在 Steamworks 后台创建同名 API 成就；Steam 的稀有展示由全球解锁率决定。' },
              { icon: <BookOpenText size={17} />, title: '11 · 用「墨稿」在手机上积累灵感', text: '「墨稿」是随项目附带的手机写作 App（/writer/，可安装为 PWA）。在「灵感」页随时记下片段；在「手稿」页用【场景】/ 角色名：台词 / 【选项】写简易剧本；写完后到「导出」页导出 .stagewriter.json，再在 StageLab 工程菜单里点「导入写作 App 剧稿」。或者直接在工程菜单打开写作 App。' },
              { icon: <Code2 size={17} />, title: '12 · 脚本、注释与导出', text: '「脚本」页可随时查看生成的 7 个 .rpy 原文件；进入文件直接输入即可接管为手动覆盖，自动生成不再覆盖它，可随时恢复。每条原生语句自动带中文类型注释，可一键关闭。最后点击「导出工程」下载含 game/ 脚本、素材、按钮 SVG 背景与接入说明的 Ren\'Py ZIP。' },
              { icon: <Type size={17} />, title: '13 · 字体与角色排版', text: '在工程菜单 / 顶部「字体与排版」上传 TTF / OTF 字体，为 ADV 常规舞台与 NVL 全屏文字页分别指定全局字体；在「角色管理」或字体弹窗中为每个说话角色设置独立字体、姓名颜色与台词颜色。导出时写入 stage_characters.rpy 的 style 与 Character(who_font / what_font / what_color)，字体素材复制到 game/fonts/。右键舞台也能直接打开字体与排版。' },
              { icon: <MessageSquare size={17} />, title: '14 · 对话与 NVL 界面套件', text: '顶部「对话界面」页按 UI 套件编辑游戏内对话框、名牌、NVL 窗口与快捷按钮：可拖动或输入默认 X/Y、基础尺寸与缩放比例，设置背景图片 / 纯色 / 圆角 / 描边 / 内边距，增删快捷按钮并选择 Ren\'Py 动作。启用「自定义界面」后，stage_frontend.rpy 会生成 screen say / screen nvl 与 quick_menu 覆盖，并按活动 UI 套件分发；未启用时沿用目标工程默认界面。' },
            ].map((s) => (
              <div key={s.title} className="help-step">
                <div className="help-step-icon">{s.icon}</div>
                <div>
                  <div className="help-step-title">{s.title}</div>
                  <p>{s.text}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="help-callout is-subtle">
            <Sun size={16} />
            <div>
              <b>界面外观与悬停提示：</b>顶部右侧的太阳 / 月亮开关可在<b>白天模式</b>（暖色纸张、适合长时间白天使用）与<b>黑夜模式</b>（深色沉浸）之间切换，选择会保存在浏览器 localStorage 中，刷新后保持。把鼠标悬停在任意按钮、图标或时间轴片段上，会弹出对应的功能说明与操作提示；键盘聚焦按钮时也会出现，按 Esc 或滚动即可收起。舞台预览内的 NVL / ADV / 立绘画面保持电影感，不随编辑器主题变色。
            </div>
          </div>
          <div className="help-callout is-subtle">
            <SquareTerminal size={16} />
            <div>
              <b>日志与终端：</b>顶部右侧的终端图标（错误数红色角标）或 <b>Ctrl + 反引号</b>（Esc 下方、数字 1 左侧）会打开底部「日志与终端」面板：可查看控制台 / 运行时错误与操作提示，输入 <b>help</b> 查看内置命令；通过 <b>StageLab.bat</b> 或 <b>npm run preview</b> 启动时还可以在项目根目录执行系统命令。右上角「导出日志」可下载包含前端日志、终端记录、工程摘要与后端日志的 .log 诊断报告。日志保存在页面内存中，刷新即清空。
            </div>
          </div>
          <div className="help-callout is-subtle">
            <LayoutGrid size={16} />
            <div>
              <b>UI 自定义编辑器：</b>「界面」页用 1920×1080 设计空间调整按钮；右侧列出适合 UI 元素的画面分辨率（1920×1080 基准 / 1280×720 … 4K、16:10 / 4:3 / 21:9）、元素比例（16:9 / 4:1 / 3:1 / 2:1 / 1:1）与按钮尺寸参考（主操作 420×96、标准 320×80、图标 88×88 等）。功能库中新建的「成就浏览库 / 存档 / 读档 / 设置 / 自定义功能 / 设置菜单入口 / 游戏内菜单入口 / 暂停菜单入口」可以在<b>任意舞台</b>点击「＋ 按钮」导入；按钮属于当前 UI 套件。按钮会生成到 <code>stage_ui.rpy</code> 与舞台脚本，导出时同时写出有圆角 / 描边 / 悬停色的 9-slice SVG 背景。成就解锁条件与按钮可见条件使用工程变量表达式。
            </div>
          </div>
          <div className="help-callout is-subtle">
            <BookOpenText size={16} />
            <div>
              <b>墨稿 · 手机写作 App：</b>项目自带一个轻量的手机友好写作 App，地址为 <a href="./writer/" target="_blank" rel="noopener">/writer/</a>；在工程菜单点「打开写作 App」也可进入。它把灵感便签与本机手稿保存在手机浏览器中，导出的 <code>.stagewriter.json</code> 可在工程菜单「导入写作 App 剧稿」中变为可编辑的舞台、对白与选项（新建工程或追加到当前工程；灵感可存为 <code>writer_notes.rpy</code> 注释文件）。局域网使用见「一键启动」文档；离线 PWA 安装需通过 HTTPS 或 localhost 访问。
            </div>
          </div>
          <div className="help-callout is-subtle">
            <Link2 size={16} />
            <div>
              <b>Ren&apos;Py 开发对接：</b>顶部工具栏的链接图标、工程菜单「Ren&apos;Py 对接与调试…」或导出弹窗里的「Ren&apos;Py 对接…」都能打开对接面板。配置本机 <b>Ren&apos;Py SDK 根目录</b>（Windows 含 <code>renpy.exe</code>，macOS / Linux 含 <code>renpy.sh</code>）与<b>目标工程根目录</b>（内含 <code>game/</code>）后，可把当前 StageLab 工程直接同步进目标工程、覆盖前自动备份，并调用 SDK 运行 <b>Lint</b> 或启动游戏。同步会跳过目标工程的 <code>screens.rpy</code> / <code>options.rpy</code> / <code>gui.rpy</code>，不会删除其它文件；<code>script.rpy</code> 等被覆盖文件默认备份到目标工程的 <code>.stagelab-backup/</code>。该功能只在本地启动器（StageLab.bat / npm run preview）下可用，局域网与静态托管模式不可用；配置保存在本机用户目录的 <code>~/.stagelab/renpy-link.json</code>，不会上传网络。详细说明与验收清单见 docs/renpy-sdk-integration-guide.md。
            </div>
          </div>
        </div>
      )}

      {tab === 'renpy' && (
        <div className="help-content">
          <div className="help-callout">
            <BookOpenText size={16} />
            <div>
              需求到原生能力的映射依据 <b>Ren'Py 8.6 官方文档</b>（Displaying Images、Transforms、Transitions、Audio、Menus、NVL-Mode Tutorial、Screens、Web 等章节）。中文社区文档站 <code>doc.renpy.cn</code> 在自动化访问时会进入 Security Verification，因此实现以官方英文文档为准并对照了中文术语。
            </div>
          </div>
          <div className="help-doc-table-wrap">
            <table className="help-table">
              <thead>
                <tr>
                  <th>编辑器功能</th>
                  <th>生成的 Ren'Py 原生写法</th>
                  <th>文档依据</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><b>舞台背景 / 中途换背景</b></td>
                  <td><code>scene expression "bg/…" as stage_bg</code> + <code>with fade</code>；换背景用 <code>show expression … as stage_bg zorder -100</code></td>
                  <td><a href="https://www.renpy.org/doc/html/displaying_images.html" target="_blank" rel="noreferrer">Displaying Images <ExternalLink size={10} /></a></td>
                </tr>
                <tr>
                  <td><b>立绘 / UI 叠加与图层</b></td>
                  <td><code>show expression "sprites/…" as sprite_x zorder 20:</code> + ATL 块；UI 用 <code>onlayer ui</code>，并在 <code>stage_effects.rpy</code> 里 <code>renpy.add_layer("ui", above="master")</code></td>
                  <td><a href="https://www.renpy.org/doc/html/displaying_images.html#layer" target="_blank" rel="noreferrer">Layers <ExternalLink size={10} /></a> · <a href="https://www.renpy.org/doc/html/transforms.html#atl" target="_blank" rel="noreferrer">ATL <ExternalLink size={10} /></a></td>
                </tr>
                <tr>
                  <td><b>入场动画</b></td>
                  <td>ATL 属性 + <code>easein 0.6 xpos … alpha …</code>；翻转用 <code>xzoom</code> / <code>yzoom</code></td>
                  <td><a href="https://www.renpy.org/doc/html/transforms.html" target="_blank" rel="noreferrer">Transforms <ExternalLink size={10} /></a></td>
                </tr>
                <tr>
                  <td><b>ADV 对白</b></td>
                  <td><code>define akari = Character("明里", color="#ffbf85")</code> → <code>akari "台词"</code>；旁白使用内置 <code>narrator</code></td>
                  <td><a href="https://www.renpy.org/doc/html/dialogue.html" target="_blank" rel="noreferrer">Dialogue <ExternalLink size={10} /></a></td>
                </tr>
                <tr>
                  <td><b>字体 / 角色排版</b></td>
                  <td><code>style say_dialogue: font "fonts/adv.ttf"</code>、<code>style nvl_dialogue: font "fonts/nvl.ttf"</code>；角色独立字体 / 颜色用 <code>Character(..., who_font=..., what_font=..., what_color=...)</code></td>
                  <td><a href="https://www.renpy.org/doc/html/dialogue.html" target="_blank" rel="noreferrer">Dialogue <ExternalLink size={10} /></a> · <a href="https://www.renpy.org/doc/html/style.html" target="_blank" rel="noreferrer">Styles <ExternalLink size={10} /></a></td>
                </tr>
                <tr>
                  <td><b>NVL 与 ADV 混排</b></td>
                  <td><code>define shizuku_nvl = Character("雫", kind=nvl, …)</code>；<code>nvl show dissolve</code> → <code>nvl clear</code> → <code>shizuku_nvl "…"</code> → <code>nvl clear</code> → <code>nvl hide dissolve</code>；NVL 菜单 <code>menu (nvl=True):</code></td>
                  <td><a href="https://www.renpy.org/doc/html/nvl_mode.html" target="_blank" rel="noreferrer">NVL-Mode Tutorial <ExternalLink size={10} /></a> · <a href="https://www.renpy.org/doc/html/menus.html#menu-arguments" target="_blank" rel="noreferrer">Menu Arguments <ExternalLink size={10} /></a></td>
                </tr>
                <tr>
                  <td><b>分支 / 条件 / 路线变量</b></td>
                  <td><code>menu:</code> / <code>menu (nvl=True):</code>、<code>"选项" if affection_shizuku &gt;= 3:</code>、<code>$ affection_shizuku += 2</code>、<code>jump stage_…</code>；变量用 <code>default</code></td>
                  <td><a href="https://www.renpy.org/doc/html/menus.html" target="_blank" rel="noreferrer">In-Game Menus <ExternalLink size={10} /></a> · <a href="https://www.renpy.org/doc/html/python.html" target="_blank" rel="noreferrer">Python Statements <ExternalLink size={10} /></a></td>
                </tr>
                <tr>
                  <td><b>BGM / 音效</b></td>
                  <td><code>play music "bgm/…" fadein 1.2 fadeout 1.5 loop volume 0.72</code>；<code>play sound "sfx/…" volume 0.5</code>；停止 <code>stop music fadeout 1.2</code></td>
                  <td><a href="https://www.renpy.org/doc/html/audio.html" target="_blank" rel="noreferrer">Audio <ExternalLink size={10} /></a></td>
                </tr>
                <tr>
                  <td><b>闪白 / 电影黑边</b></td>
                  <td><code>show screen fx_flash(duration=0.5, peak=0.4, color="#ffffff")</code>；<code>show screen fx_letterbox(duration=7.0, height=0.11)</code>；screen 内用 ATL + <code>timer … action Hide(…)</code></td>
                  <td><a href="https://www.renpy.org/doc/html/screens.html" target="_blank" rel="noreferrer">Screens and Screen Language <ExternalLink size={10} /></a> · <a href="https://www.renpy.org/doc/html/transitions.html" target="_blank" rel="noreferrer">Transitions <ExternalLink size={10} /></a></td>
                </tr>
                <tr>
                  <td><b>镜头震动 / 推拉 / 模糊</b></td>
                  <td><code>camera at fx_shake(duration, strength)</code>、<code>camera at fx_zoom(…, strength)</code>、<code>camera at fx_blur(…, strength)</code>；ATL 定义在 <code>stage_transforms.rpy</code></td>
                  <td><a href="https://www.renpy.org/doc/html/displaying_images.html#camera" target="_blank" rel="noreferrer">Camera Statement <ExternalLink size={10} /></a> · <a href="https://www.renpy.org/doc/html/transforms.html#atl" target="_blank" rel="noreferrer">ATL <ExternalLink size={10} /></a></td>
                </tr>
                <tr>
                  <td><b>背景转场 / 退场</b></td>
                  <td><code>with dissolve / fade / pixellate / blinds / squares / wipeleft …</code>（使用内置预定义转场）</td>
                  <td><a href="https://www.renpy.org/doc/html/transitions.html" target="_blank" rel="noreferrer">Transitions <ExternalLink size={10} /></a></td>
                </tr>
                <tr>
                  <td><b>Web 端使用</b></td>
                  <td>编辑器本身运行在浏览器中；导出的工程可用 Ren'Py Web 构建（Ren'Py 8.x 的 Web/HTML5 支持）发布到网页</td>
                  <td><a href="https://www.renpy.org/doc/html/web.html" target="_blank" rel="noreferrer">Web / HTML5 <ExternalLink size={10} /></a></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="help-callout is-subtle">
            <Info size={16} />
            <div>
              <b>关于中文文档：</b>需求中指定的 <a href="https://doc.renpy.cn/zh-CN" target="_blank" rel="noreferrer">doc.renpy.cn/zh-CN <ExternalLink size={10} /></a> 在程序访问时返回反爬/安全验证页面，因此实现直接对照了 Ren'Py 官方当前文档（8.6.3）与中文检索片段，生成脚本中的注释与界面术语均采用中文。
            </div>
          </div>
        </div>
      )}

      {tab === 'shortcuts' && (
        <div className="help-content">
          <div className="shortcut-grid">
            {[
              ['空格', '播放 / 暂停当前舞台预览'],
              ['← → ↑ ↓', '移动选中的立绘 / UI 叠加图（0.5% 屏幕）'],
              ['Shift + 方向键', '以 2% 屏幕步进移动选中叠加图'],
              ['Delete / Backspace', '删除选中的时间轴事件（可撤销）'],
              ['右键舞台 / 对白', '快捷菜单：舞台属性与删除、对白快速编辑、预制演出效果与音效'],
              ['Esc', '取消选中事件 / 关闭弹窗'],
              ['Ctrl + 反引号', '打开 / 关闭日志与终端面板（Esc 下方、数字 1 左侧的键）'],
              ['双击时间轴片段', '播放头跳到该片段起点'],
              ['双击路线图节点', '进入该舞台的编辑器'],
              ['拖动片段', '修改事件起点（0.1s 吸附，可在时间轴右上角关闭）'],
              ['拖动片段右缘', '修改对白 / NVL / 特效 / 分支 / 音效时长'],
              ['Shift + 画布拖动', '位置以 5% 画布为步进吸附'],
              ['Ctrl + Z', '撤销'],
              ['Ctrl + Shift + Z / Ctrl + Y', '重做'],
              ['代码编辑器内 Ctrl + F', '在当前 .rpy 文件中查找'],
            ].map(([keys, desc]) => (
              <div key={keys} className="shortcut-row">
                <div className="shortcut-keys">
                  {keys.split(' / ').map((k, i) => (
                    <React.Fragment key={k}>
                      {i > 0 && <span className="shortcut-or">/</span>}
                      <Kbd>{k}</Kbd>
                    </React.Fragment>
                  ))}
                </div>
                <div className="shortcut-desc">{desc}</div>
              </div>
            ))}
          </div>
          <div className="help-callout">
            <Lightbulb size={16} />
            <div>当焦点位于输入框、下拉框、按钮或代码编辑器中时，舞台快捷键会自动让位给文本输入，避免误触。</div>
          </div>
        </div>
      )}

      {tab === 'notes' && (
        <div className="help-content">
          <div className="help-notes-grid">
            <div className="help-note-card">
              <h4><Sparkles size={15} /> 这是一个“导演台”，不是 Ren'Py 运行时</h4>
              <p>浏览器里的预览由 StageLab 自己的确定性舞台引擎渲染（DOM + CSS 动画 + HTMLAudio），用来快速验证构图、时间与演出节拍；它不是嵌入的 Ren'Py 引擎。最终效果请以导出的脚本在 Ren'Py 8.x 中运行与 Lint 为准。</p>
            </div>
            <div className="help-note-card">
              <h4><Code2 size={15} /> 时间轴如何变成脚本</h4>
              <p>每个事件按 <code>start</code> 升序排列，同一时刻保持创建顺序，然后线性化为语句。对白在 Ren'Py 中会等待玩家点击，所以时间轴上的“对白时长”只用于预览节奏与排版。镜头特效与 screen 特效会在后续对白显示时并行播放。</p>
            </div>
            <div className="help-note-card">
              <h4><AlertTriangle size={15} /> 已知边界</h4>
              <ul>
                <li>暂不支持导入已有 .rpy 工程并反向解析为可视化事件；脚本页的“手动覆盖”与“手写脚本”是单向的。</li>
                <li>立绘/UI 支持位置、缩放、旋转、翻转、透明度与单段入场动画；更复杂的多段 ATL / 关键帧动画可直接在派生的脚本或手写脚本中实现。</li>
                <li>同一时间只应有一个 camera 类特效（震动/推拉/模糊），重叠会互相覆盖，体检会警告。</li>
                <li>音效使用 Ren'Py 的 sound 通道（单文件播放，后触发会打断前一个）；重叠音效建议错开或手写 audio 通道。</li>
                <li>NVL 的最终外观由 Ren'Py 项目的 <code>gui.rpy</code> / <code>screens.rpy</code> 中 <code>nvl</code> 界面决定；编辑器预览的“复古 NVL”是风格化示意。</li>
                <li>导出 ZIP 不包含 <code>options.rpy</code> / <code>gui.rpy</code> / <code>screens.rpy</code>，请复制到 Ren'Py 新建项目中使用（说明见包内 README）。</li>
                <li>工程数据与上传的素材保存在当前浏览器的 IndexedDB 中，不会上传到服务器；换浏览器请先导出工程 JSON。</li>
                <li>当前交付环境未安装 Ren'Py SDK，因此未能运行 Ren'Py 自带的 Lint 与实机渲染；生成脚本严格按官方 8.6 文档语法编写并通过了内部生成器 / 结构测试，导入 Ren'Py 后请先执行一次「检查脚本（Lint）」。</li>
              </ul>
            </div>
            <div className="help-note-card">
              <h4><ShieldCheck size={15} /> 推荐验收流程</h4>
              <ol>
                <li>在每个舞台按空格播放一遍，打开调试 HUD 检查 cue 是否按预期出现。</li>
                <li>在选项处点击各分支，确认跳转与变量变化。</li>
                <li>打开顶部「体检」，把错误清零，并阅读警告。</li>
                <li>导出 Ren'Py ZIP → 复制到 Ren'Py 8.x 新建项目 → 运行 Lint 与实机。</li>
              </ol>
            </div>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

// ------------------------------------------------------------------------------------------------
// Characters
// ------------------------------------------------------------------------------------------------

function CharacterRow({ project, character }: { project: Project; character: CharacterDef }) {
  const updateCharacter = useApp((s) => s.updateCharacter);
  const renameCharacter = useApp((s) => s.renameCharacter);
  const deleteCharacter = useApp((s) => s.deleteCharacter);
  const askConfirm = useApp((s) => s.askConfirm);
  const showToast = useApp((s) => s.showToast);
  const [idDraft, setIdDraft] = useState(character.id);
  const [idError, setIdError] = useState('');
  const fonts = projectFontAssets(project);

  useEffect(() => {
    setIdDraft(character.id);
  }, [character.id]);

  const commitId = () => {
    const next = idDraft.trim();
    if (next === character.id) {
      setIdError('');
      return;
    }
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(next)) {
      setIdError('标识符需以字母/下划线开头，仅含字母、数字、下划线');
      setIdDraft(character.id);
      return;
    }
    const r = renameCharacter(character.id, next);
    if (!r.ok) {
      setIdError(r.error || '重命名失败');
      setIdDraft(character.id);
    } else {
      setIdError('');
      showToast(`角色 ${character.displayName || character.id} 的标识符已改为 ${next}，引用已同步`, 'success');
    }
  };

  return (
    <div className={clsx('character-row', character.kind === 'nvl' && 'is-nvl')}>
      <div className="character-row-main">
        <div className="character-id-wrap">
          <input
            className={clsx('text-input is-mono', idError && 'is-invalid')}
            value={idDraft}
            onChange={(e) => {
              setIdDraft(e.target.value);
              setIdError('');
            }}
            onBlur={commitId}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              if (e.key === 'Escape') { setIdDraft(character.id); setIdError(''); (e.target as HTMLInputElement).blur(); }
            }}
            title="Ren'Py 变量标识符；修改后会同步所有对白与 NVL 行引用"
            aria-label="角色标识符"
          />
          {idError && <div className="inline-warning">{idError}</div>}
        </div>
        <input
          className="text-input"
          value={character.displayName}
          placeholder="显示名"
          onChange={(e) => updateCharacter(character.id, { displayName: e.target.value }, { mergeKey: `char:${character.id}:name` })}
          title="显示在对话框上的名字"
          aria-label="角色显示名"
        />
        <div className="character-color-wrap" title="角色主题色（对话框姓名、NVL 行标）">
          <input
            type="color"
            value={/^#[0-9a-fA-F]{6}$/.test(character.color) ? character.color : '#ffbf85'}
            onChange={(e) => updateCharacter(character.id, { color: e.target.value }, { mergeKey: `char:${character.id}:color` })}
            aria-label="角色颜色"
          />
        </div>
        <Segmented
          size="sm"
          value={character.kind}
          onChange={(v) => updateCharacter(character.id, { kind: v as CharacterDef['kind'] }, { mergeKey: `char:${character.id}:kind` })}
          options={[
            { value: 'adv', label: 'ADV' },
            { value: 'nvl', label: 'NVL' },
          ]}
        />
        <button
          type="button"
          className={clsx('char-narrator-toggle', character.isNarrator && 'is-on')}
          onClick={() => updateCharacter(character.id, { isNarrator: !character.isNarrator })}
          title="旁白角色：使用 Ren'Py 内置 narrator / nvl_narrator，不需要 Character() 声明"
        >
          {character.isNarrator ? '旁白 ✓' : '普通'}
        </button>
        <button
          type="button"
          className="icon-btn is-danger-hover"
          title="删除角色（引用会回退到旁白）"
          onClick={() =>
            askConfirm({
              title: `删除角色「${character.displayName || character.id}」？`,
              message: '引用该角色的对白与 NVL 行会回退到对应的旁白角色。可通过 Ctrl+Z 撤销。',
              confirmLabel: '删除角色',
              danger: true,
              onConfirm: () => deleteCharacter(character.id),
            })
          }
        >
          <Trash2 size={14} />
        </button>
      </div>
      <div className="character-row-typography">
        <div className="char-inline-field char-inline-color" title="台词正文颜色（Ren'Py what_color=）；未设置时沿用目标工程默认文字色">
          <span className="char-inline-label">台词色</span>
          <input
            type="color"
            value={character.textColor && /^#[0-9a-fA-F]{6}$/.test(character.textColor) ? character.textColor : '#f2f4fa'}
            aria-label="角色台词颜色"
            onChange={(e) => updateCharacter(character.id, { textColor: e.target.value }, { mergeKey: `char:${character.id}:textColor` })}
          />
          {character.textColor ? (
            <button
              type="button"
              className="link-btn"
              title="清除台词颜色，跟随目标工程默认文字色"
              onClick={() => updateCharacter(character.id, { textColor: undefined }, { mergeKey: `char:${character.id}:textColor` })}
            >
              跟随默认
            </button>
          ) : (
            <span className="char-inline-muted">跟随默认</span>
          )}
        </div>
        <div className="char-inline-field char-inline-font">
          <span className="char-inline-label">字体</span>
          <Select
            value={character.fontId ?? ''}
            onChange={(v) => updateCharacter(character.id, { fontId: v || null }, { mergeKey: `char:${character.id}:font` })}
            ariaLabel="角色字体"
            title="角色独立字体：导出为 Character(who_font=…, what_font=…)；留空跟随 ADV / NVL 全局字体"
          >
            <option value="">默认（跟随 {character.kind === 'nvl' ? 'NVL' : 'ADV'} 字体）</option>
            {fonts.map((f) => (
              <option key={f.id} value={f.id}>{f.name} · {f.fileName}</option>
            ))}
            {character.fontId && !fonts.some((f) => f.id === character.fontId) && (
              <option value={character.fontId}>（缺失字体）{character.fontId}</option>
            )}
          </Select>
        </div>
      </div>
      <div className="character-row-meta">
        <span className="character-kind-hint">
          {character.kind === 'nvl'
            ? 'NVL 角色：导出为 Character(…, kind=nvl)，只用于 NVL 段落与 NVL 菜单。'
            : character.isNarrator
              ? character.fontId || character.textColor
                ? 'ADV 旁白：已设置自定义字体 / 台词颜色，导出为 Character(None, …)。'
                : 'ADV 旁白：使用 Ren\'Py 内置 narrator；设置字体或台词颜色后会导出 Character(None, …)。'
              : 'ADV 角色：导出为普通 Character(…)，用于底部对话框对白。'}
        </span>
        <input
          className="character-desc-input"
          value={character.description ?? ''}
          onChange={(e) => updateCharacter(character.id, { description: e.target.value }, { mergeKey: `char:${character.id}:desc` })}
          placeholder="备注（仅编辑器显示）"
          aria-label="角色备注"
        />
      </div>
    </div>
  );
}

function CharactersModal() {
  const project = useApp((s) => s.project);
  const closeModal = useApp((s) => s.closeModal);
  const openModal = useApp((s) => s.openModal);
  const addCharacter = useApp((s) => s.addCharacter);
  const adv = project.characters.filter((c) => c.kind === 'adv');
  const nvl = project.characters.filter((c) => c.kind === 'nvl');
  void adv;
  void nvl;
  return (
    <ModalShell
      title="角色管理"
      eyebrow="CHARACTERS · ADV & NVL"
      icon={<Users size={18} />}
      onClose={closeModal}
      width={960}
      footer={
        <>
          <div className="modal-foot-note">角色标识符会作为导出脚本中的 Character 变量名，修改后引用自动同步。</div>
          <div className="modal-foot-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => openModal('typography')} title="打开字体与排版：为 ADV / NVL 及每个角色分配字体与台词颜色">
              <Type size={14} /> 字体与排版…
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => addCharacter('adv')} title="添加一个用于普通底部对话框的 ADV 角色（Character）"><Plus size={14} /> 添加 ADV 角色</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => addCharacter('nvl')} title="添加一个 kind=nvl 的角色，用于插入式 NVL 全屏文字页"><Plus size={14} /> 添加 NVL 角色</button>
          </div>
        </>
      }
    >
      <div className="character-modal-intro">
        <div className="help-callout is-subtle">
          <BookOpenText size={16} />
          <div>
            Ren'Py 的 NVL 模式需要 <code>Character(…, kind=nvl)</code> 角色。为了在普通 ADV 对白中随时插入 NVL 全文页，请为出场的角色各准备一个 <b>ADV 版</b> 与一个 <b>NVL 版</b>（例如 <code>shizuku</code> / <code>shizuku_nvl</code>）；旁白由内置 <code>narrator</code> 与 <code>nvl_narrator</code> 提供。修改标识符会自动同步时间轴里的对白引用。<br />
            每个角色可以在下方设置独立<b>字体</b>与<b>台词颜色</b>；ADV 与 NVL 的全局字体请到「字体与排版…」分配。
          </div>
        </div>
      </div>
      <div className="character-list">
        {project.characters.map((c) => (
          <CharacterRow key={c.id + ':' + c.kind} project={project} character={c} />
        ))}
      </div>
    </ModalShell>
  );
}

// ------------------------------------------------------------------------------------------------
// Export
// ------------------------------------------------------------------------------------------------

function ExportModal() {
  const project = useApp((s) => s.project);
  const closeModal = useApp((s) => s.closeModal);
  const openModal = useApp((s) => s.openModal);
  const showToast = useApp((s) => s.showToast);
  const [annotations, setAnnotations] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ fileName: string; files: string[] } | null>(null);
  const issues = useMemo(() => validateProject(project), [project]);
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warning').length;
    const overridden = Object.keys(project.scriptOverrides).filter((n) =>
      ['script.rpy', 'stage_characters.rpy', 'stage_variables.rpy', 'stage_transforms.rpy', 'stage_effects.rpy', 'stage_ui.rpy', 'stage_frontend.rpy'].includes(n),
    );

  const handleExport = async () => {
    setBusy(true);
    setError('');
    try {
      const { blob, fileName, files } = await buildRenpyZip(project, { annotations });
      downloadBlob(blob, fileName);
      setResult({ fileName, files });
      showToast('Ren\'Py 工程 ZIP 已生成，浏览器开始下载', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = () => {
    downloadText(serializeProject(project), `${safeFileName(project.name)}.stagelab.json`, 'application/json;charset=utf-8');
    showToast('已导出工程 JSON（可再次导入恢复）', 'success');
  };

  return (
    <ModalShell
      title="导出 Ren'Py 工程"
      eyebrow="EXPORT · REN'PY 8.x"
      icon={<Download size={18} />}
      onClose={closeModal}
      width={800}
      footer={
        <>
          <div className="modal-foot-note">
            {result
              ? `已生成 ${result.fileName} · 共 ${result.files.length} 个文件`
              : 'ZIP 内含 game/ 脚本、素材与 RENPY_EXPORT_README.md 接入说明'}
          </div>
          <div className="modal-foot-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => openModal('renpy-link')}
              disabled={busy}
              title="配置 Ren'Py SDK 与目标工程，直接同步文件、运行 Lint 或启动游戏"
            >
              <Link2 size={14} /> Ren'Py 对接…
            </button>
            <button type="button" className="btn btn-ghost" onClick={handleExportJson} disabled={busy}>
              <FileJson size={14} /> 导出工程 JSON
            </button>
            <button type="button" className="btn btn-ghost" onClick={closeModal} disabled={busy}>关闭</button>
            <button type="button" className="btn btn-primary" onClick={handleExport} disabled={busy} title="打包当前工程：game/ 脚本、素材与接入说明，生成并下载 ZIP">
              {busy ? <span className="btn-spinner" /> : <Download size={15} />}
              {busy ? '正在打包素材…' : '导出 Ren\'Py 工程 ZIP'}
            </button>
          </div>
        </>
      }
    >
      <div className="export-grid">
        <div className="export-summary">
          <div className="export-project-name">{project.name}</div>
          <div className="export-project-sub">{project.subtitle || 'STAGELAB PROJECT'} · 作者 {project.author || '未填写'}</div>
          <div className="export-stats">
            <div><b>{project.stages.length}</b><span>舞台</span></div>
            <div><b>{project.assets.length}</b><span>素材</span></div>
            <div><b>{project.characters.length}</b><span>角色</span></div>
            <div><b>{project.variables.length}</b><span>变量</span></div>
          </div>
          <div className="export-file-tree">
            <div className="export-tree-title">ZIP 结构</div>
            <pre>{`${safeFileName(project.name)}_renpy/
├─ RENPY_EXPORT_README.md
└─ game/
   ├─ script.rpy
   ├─ stage_characters.rpy
   ├─ stage_variables.rpy
   ├─ stage_transforms.rpy
   ├─ stage_effects.rpy
   ├─ stage_ui.rpy${project.customFiles.length ? `\n   ├─ ${project.customFiles.map((f) => f.name).slice(0, 3).join('\n   ├─ ')}${project.customFiles.length > 3 ? '\n   ├─ …' : ''}` : ''}
   ├─ stage_frontend.rpy
   ├─ bg/  sprites/  ui/
   ├─ ui/generated/（舞台 / 菜单按钮自动生成的 9-slice SVG）
   └─ bgm/ sfx/${project.assets.some((a) => a.kind === 'voice') ? ' voice/' : ''}`}</pre>
          </div>
        </div>
        <div className="export-options">
          <div className="export-option-card">
            <div className="export-option-head">
              <div>
                <div className="export-option-title">原生类型注释</div>
                <div className="export-option-desc">为每条 Ren'Py 原生语句附加中文类型注释（例如 <code># [Ren'Py原生功能 | show] …</code>）。</div>
              </div>
              <Switch checked={annotations} onChange={setAnnotations} />
            </div>
            <div className="export-option-note">
              关闭后自动生成文件会输出纯脚本；{overridden.length > 0 ? `当前有 ${overridden.length} 个手动覆盖文件将保持原样，不受开关影响。` : '手动覆盖与手写文件始终原样导出。'}
            </div>
          </div>

          {overridden.length > 0 && (
            <div className="export-banner is-info">
              <Info size={15} />
              <div>
                以下文件处于手动覆盖模式，导出时将使用你手写的内容：<b>{overridden.join('、')}</b>。
              </div>
            </div>
          )}

          {errorCount > 0 ? (
            <div className="export-banner is-error">
              <AlertTriangle size={16} />
              <div>
                <b>体检发现 {errorCount} 个错误{warnCount ? `、${warnCount} 个警告` : ''}。</b>仍可导出，但生成的脚本可能引用缺失舞台、缺失素材或非法命名；建议先修复。
                <button type="button" className="link-btn" onClick={() => openModal('lint')}>打开体检列表 →</button>
              </div>
            </div>
          ) : warnCount > 0 ? (
            <div className="export-banner is-warn">
              <AlertTriangle size={16} />
              <div>
                体检有 {warnCount} 个警告（不阻断导出）。<button type="button" className="link-btn" onClick={() => openModal('lint')}>查看警告 →</button>
              </div>
            </div>
          ) : (
            <div className="export-banner is-ok">
              <ShieldCheck size={16} />
              <div>体检全部通过，可以放心导出。</div>
            </div>
          )}

          <div className="export-howto">
            <div className="export-howto-title">导出后如何使用</div>
            <ol>
              <li>解压 ZIP，打开 <code>RENPY_EXPORT_README.md</code> 查看说明。</li>
              <li>启动 Ren'Py 8.x Launcher，新建 1920×1080 项目（或备份已有项目）。</li>
              <li>把 ZIP 中 <code>game/</code> 的全部内容复制进新项目 <code>game/</code>，覆盖默认 <code>script.rpy</code>。</li>
              <li>启动项目、运行「检查脚本（Lint）」，实机走一遍所有分支。</li>
            </ol>
          </div>

          {error && <div className="export-error"><AlertTriangle size={15} /> {error}</div>}
          {result && (
            <div className="export-success">
              <div className="export-success-title"><Check size={15} /> 打包完成：{result.fileName}</div>
              <div className="export-success-files">
                {result.files.slice(0, 14).map((f) => (
                  <code key={f}>{f}</code>
                ))}
                {result.files.length > 14 && <span>… 以及另外 {result.files.length - 14} 个文件</span>}
              </div>
              <div className="export-success-note">若浏览器没有自动下载，请检查是否拦截了本页面的下载。</div>
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

// ------------------------------------------------------------------------------------------------
// New project
// ------------------------------------------------------------------------------------------------

function NewProjectModal() {
  const closeModal = useApp((s) => s.closeModal);
  const askConfirm = useApp((s) => s.askConfirm);
  const closeConfirm = useApp((s) => s.closeConfirm);
  const newProject = useApp((s) => s.newProject);
  const [name, setName] = useState('未命名工程');

  const confirmCreate = (kind: 'demo' | 'blank') => {
    askConfirm({
      title: kind === 'demo' ? '载入演示工程《雨停之后》？' : `新建空白工程${name.trim() ? `「${name.trim()}」` : ''}？`,
      message: '当前工程会被替换，自动保存也会覆盖为新的工程。如果还需保留当前内容，请先通过工程菜单导出工程 JSON。',
      confirmLabel: kind === 'demo' ? '载入演示工程' : '新建空白工程',
      danger: true,
      onConfirm: () => {
        closeConfirm();
        newProject(kind, name.trim() || '未命名工程');
      },
    });
  };

  return (
    <ModalShell
      title="新建 / 切换工程"
      eyebrow="NEW PROJECT"
      icon={<FolderOpen size={18} />}
      onClose={closeModal}
      width={780}
      footer={
        <>
          <div className="modal-foot-note">切换前建议先在工程菜单导出 JSON 备份；工程自动保存在当前浏览器的 IndexedDB。</div>
          <div className="modal-foot-actions"><button type="button" className="btn btn-ghost" onClick={closeModal}>取消</button></div>
        </>
      }
    >
      <div className="newproj-grid">
        <div className="newproj-card">
          <div className="newproj-card-art blank"><Clapperboard size={28} /></div>
          <div className="newproj-card-title">空白工程</div>
          <p>从一张空舞台开始：预置旁白角色与一个舞台，素材库为空。适合从零搭建自己的视觉小说。</p>
          <label className="field-label" htmlFor="newproj-name">工程名称</label>
          <TextInput value={name} onChange={setName} placeholder="例如：我的第一幕" />
          <button type="button" className="btn btn-primary btn-block" onClick={() => confirmCreate('blank')} title="从一张空舞台开始，适合搭建自己的视觉小说">
            <Plus size={15} /> 新建空白工程
          </button>
        </div>
        <div className="newproj-card is-featured">
          <div className="newproj-card-art demo">
            <img src="demo/bg/classroom_sunset.svg" alt="" />
          </div>
          <div className="newproj-card-title">演示工程 ·《雨停之后》</div>
          <p>4 个舞台、2 条路线、3 段插入式 NVL、7 个角色版本、6 个变量与 20 个素材，覆盖全部 7 项刚需，适合直接体验与拆解。</p>
          <div className="newproj-tags">
            <span>ADV + NVL 混排</span><span>分支路线</span><span>时间轴演出</span><span>素材拖拽</span>
          </div>
          <button type="button" className="btn btn-primary btn-block" onClick={() => confirmCreate('demo')} title="载入包含全部功能演示的《雨停之后》，当前工程会被替换">
            <RefreshCw size={15} /> 载入演示工程
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

// ------------------------------------------------------------------------------------------------
// Lint
// ------------------------------------------------------------------------------------------------

function LintModal() {
  const project = useApp((s) => s.project);
  const closeModal = useApp((s) => s.closeModal);
  const selectStage = useApp((s) => s.selectStage);
  const selectEvent = useApp((s) => s.selectEvent);
  const seek = useApp((s) => s.seek);
  const setActiveTab = useApp((s) => s.setActiveTab);
  const issues = useMemo(() => validateProject(project), [project]);
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const infos = issues.filter((i) => i.severity === 'info');

  const jump = (i: LintIssue) => {
    if (!i.stageId) return;
    const stage = getStage(project, i.stageId);
    if (!stage) return;
    setActiveTab('stage');
    selectStage(stage.id);
    if (i.eventId) {
      const ev = stage.events.find((e) => e.id === i.eventId);
      if (ev) {
        selectEvent(ev.id);
        seek(ev.start, { pause: true });
      }
    }
    closeModal();
  };

  const Group = ({ title, icon, list, tone }: { title: string; icon: React.ReactNode; list: LintIssue[]; tone: string }) => {
    if (!list.length) return null;
    return (
      <div className="lint-group">
        <div className={clsx('lint-group-head', `tone-${tone}`)}>{icon}<span>{title}</span><span className="count-pill">{list.length}</span></div>
        <div className="lint-list">
          {list.map((i) => {
            const stage = i.stageId ? getStage(project, i.stageId) : undefined;
            return (
              <button
                key={i.id}
                type="button"
                className={clsx('lint-row', `sev-${i.severity}`, !i.stageId && 'is-static')}
                onClick={() => jump(i)}
                disabled={!i.stageId}
                title={i.stageId ? '点击跳转到对应舞台 / 事件' : undefined}
              >
                <span className="lint-row-dot" />
                <span className="lint-row-main">
                  <span className="lint-row-msg">{i.message}</span>
                  <span className="lint-row-meta">
                    {stage ? `${stage.name}${i.eventId ? ' · 事件 ' + i.eventId.slice(-8) : ''}` : i.file ?? '工程级'}
                    {i.stageId && <span className="lint-row-jump">跳转 <ArrowRight size={11} /></span>}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <ModalShell
      title="工程体检"
      eyebrow="LINT · NAMING · REFERENCES · ROUTES"
      icon={<ShieldCheck size={18} />}
      onClose={closeModal}
      width={840}
      footer={
        <>
          <div className="modal-foot-note">每次打开都会按当前工程实时检查；导出前建议将错误清零。</div>
          <div className="modal-foot-actions"><button type="button" className="btn btn-primary" onClick={closeModal}>完成</button></div>
        </>
      }
    >
      {issues.length === 0 ? (
        <div className="lint-all-ok">
          <div className="lint-all-ok-icon"><ShieldCheck size={36} /></div>
          <div className="lint-all-ok-title">全部通过</div>
          <p>舞台、角色、变量、素材引用、选项条件与路线连通性都没有发现问题。可以前往「导出工程」。</p>
        </div>
      ) : (
        <>
          <div className="lint-summary-row">
            <div className={clsx('lint-stat', errors.length > 0 && 'has-error')}><b>{errors.length}</b><span>错误</span></div>
            <div className={clsx('lint-stat', warnings.length > 0 && 'has-warning')}><b>{warnings.length}</b><span>警告</span></div>
            <div className="lint-stat"><b>{infos.length}</b><span>提示</span></div>
            <div className="lint-summary-text">
              {errors.length > 0
                ? '错误会导致生成的 Ren\'Py 脚本报错、引用缺失或逻辑不可达，建议全部修复。'
                : warnings.length > 0
                  ? '没有阻断性错误；警告多为可能导致演出异常或难以维护的情况。'
                  : '只有少量提示信息，不影响导出。'}
            </div>
          </div>
          <div className="lint-groups">
            <Group title="错误" icon={<AlertTriangle size={14} />} list={errors} tone="red" />
            <Group title="警告" icon={<AlertTriangle size={14} />} list={warnings} tone="amber" />
            <Group title="提示" icon={<Info size={14} />} list={infos} tone="cyan" />
          </div>
        </>
      )}
    </ModalShell>
  );
}

// ------------------------------------------------------------------------------------------------
// Confirm + Toast + Host
// ------------------------------------------------------------------------------------------------

function ConfirmDialog() {
  const confirm = useApp((s) => s.confirm);
  const closeConfirm = useApp((s) => s.closeConfirm);
  if (!confirm) return null;
  return (
    <div className="modal-overlay confirm-overlay" onPointerDown={(e) => { if (e.target === e.currentTarget) closeConfirm(); }}>
      <div className="confirm-card" role="alertdialog" aria-modal="true" aria-label={confirm.title}>
        <div className="confirm-title">{confirm.title}</div>
        <div className="confirm-message">{confirm.message}</div>
        <div className="confirm-actions">
          <button type="button" className="btn btn-ghost" onClick={closeConfirm}>{confirm.cancelLabel ?? '取消'}</button>
          <button
            type="button"
            className={clsx('btn', confirm.danger ? 'btn-danger' : 'btn-primary')}
            onClick={() => {
              const fn = confirm.onConfirm;
              closeConfirm();
              fn();
            }}
          >
            {confirm.confirmLabel ?? '确认'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Toast() {
  const toast = useApp((s) => s.toast);
  const dismissToast = useApp((s) => s.dismissToast);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => dismissToast(toast.id), 4200);
    return () => window.clearTimeout(t);
  }, [toast, dismissToast]);
  if (!toast) return null;
  return (
    <div className={`toast toast-${toast.kind}`} role="status">
      <span className="toast-icon">
        {toast.kind === 'error' ? <AlertTriangle size={15} /> : toast.kind === 'info' ? <Info size={15} /> : <Check size={15} />}
      </span>
      <span className="toast-msg">{toast.message}</span>
      <button type="button" className="toast-close" onClick={() => dismissToast(toast.id)} aria-label="关闭提示"><X size={13} /></button>
    </div>
  );
}

export function ModalHost() {
  const modal = useApp((s) => s.modal);
  const quickEditEventId = useApp((s) => s.quickEditEventId);
  return (
    <>
      {modal === 'help' && <HelpModal />}
      {modal === 'characters' && <CharactersModal />}
      {modal === 'typography' && <TypographyModal />}
      {modal === 'export' && <ExportModal />}
{modal === 'new-project' && <NewProjectModal />}
{modal === 'lint' && <LintModal />}
      {modal === 'renpy-link' && <RenpyLinkDialog />}
      {quickEditEventId && <QuickEditDialog key={quickEditEventId} eventId={quickEditEventId} />}
      <ConfirmDialog />
      <Toast />
    </>
  );
}

void ImageIcon;
void LayoutGrid;
void SlidersHorizontal;
