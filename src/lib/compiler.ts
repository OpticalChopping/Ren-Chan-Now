/* ------------------------------------------------------------------------------------------------
 * Ren'Py StageLab — 脚本编译器
 * 将结构化舞台 / 事件线性化为合法的 Ren'Py 8.x 脚本，并在每条原生语句旁生成中文类型注释。
 * 依据：Ren'Py 8.6 官方文档（Displaying Images / Audio / Menus / NVL-Mode / Transforms / Transitions）。
 * ---------------------------------------------------------------------------------------------- */
import type {
  Asset,
  AudioEvent,
  CharacterDef,
  ChoiceEvent,
  DialogueUiButtonDef,
  DialogueUiMode,
  DialogueUiPanelDef,
  DialogueEvent,
  EffectEvent,
  FeatureDef,
  MenuButtonDef,
  MenuKind,
  MenuScreenDef,
  NvlEvent,
  Project,
  Stage,
  StageEvent,
  SpriteEvent,
  StudioLogoDef,
  UiButtonDef,
  UiSetDef,
  VariableDef,
  VarAction,
  VarOp,
} from '../types';
import {
  buttonSvg,
  buttonSvgAssetPath,
  buttonSvgFrameBorder,
  clampButtonCenter,
  clampButtonSize,
  featureScreenName,
  normalizeHexColor,
  sanitizeUiIdentifier,
  stageUiScreenName,
  UI_BUTTON_STYLE_DEFAULTS,
} from './ui';
import { evaluateExpression } from './expr';
import {
  achievementApiName,
  collectAchievementEntries,
  normalizedSteamAppId,
  safeSteamApiName,
  steamIconAsset,
} from './steamAchievements';
import {
  logoDuration,
  logoFade,
  menuDispatcherName,
  menuSetScreenName,
  menuSubtitleSize,
  menuTitleSize,
  orderedConditionalUiSets,
  stageUiSetScreenName,
  usesUiSwitchingState,
  uiSetRuntimeKey,
} from './frontend';
import { getFontAsset, getTypography, isSupportedFontAsset } from './fonts';
import {
  dialogueButtonFrameBorder,
  dialogueButtonSvg,
  dialogueButtonSvgAssetPath,
  dialogueDispatcherName,
  dialoguePanelBackgroundImage,
  dialoguePanelFrameBorder,
  dialoguePanelSvg,
  dialoguePanelSvgAssetPath,
  dialogueQuickActionExpression,
  dialogueScreenName,
  dialogueTransformName,
} from './dialogueUi';
import { normalizePositionPreset, positionPresetAtClause } from './placement';

export interface CompileOptions {
  /** 是否输出中文 Ren'Py 原生功能注释（默认 true） */
  annotations?: boolean;
}

export interface CompiledFile {
  name: string;
  content: string;
  generated: boolean;
  overridden?: boolean;
}

export interface CompiledProject {
  files: Record<string, string>;
  order: string[];
}

const HEADER_RULE = '# =============================================================================';
export const RENPY_NOTE_TAG = '[Ren\'Py原生功能';

export function markAnnotation(text: string): string {
  return `# ${RENPY_NOTE_TAG} | ${text}]`;
}

function inlineAnnotation(text: string): string {
  return `  # ${RENPY_NOTE_TAG} | ${text}]`;
}

export function fmt(n: number, digits = 3): string {
  if (!Number.isFinite(n)) return '0';
  const fixed = Number(n).toFixed(digits);
  return fixed.replace(/\.?0+$/, '') || '0';
}

export function fmtFixed(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '0.0';
  let s = Number(n).toFixed(digits);
  if (!s.includes('.')) s += '.0';
  return s;
}

export function pyBool(v: boolean): string {
  return v ? 'True' : 'False';
}

export function pyString(value: string): string {
  const escaped = String(value)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, '\\n')
    .replace(/\t/g, '\\t');
  return `"${escaped}"`;
}

export function pyValue(value: string | number | boolean, type?: VariableDef['type']): string {
  if (typeof value === 'boolean') return pyBool(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '0';
    return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3)));
  }
  if (type === 'int') {
    const n = Number(value);
    return Number.isFinite(n) ? String(Math.trunc(n)) : '0';
  }
  if (type === 'float') {
    const n = Number(value);
    return Number.isFinite(n) ? fmtFixed(n, 3) : '0.0';
  }
  return pyString(String(value));
}

export function pyInitial(variable: VariableDef): string {
  return pyValue(variable.initial, variable.type);
}

export function escapeDialogue(text: string): string {
  // 防止方括号被误当作 Ren'Py 字符串插值；用户仍可在文本里写 {{w}} 等文本标签。
  return String(text ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, '\\n')
    .replace(/\[/g, '[[');
}

export function labelOfStage(stage: Pick<Stage, 'label' | 'id'>): string {
  return (stage.label || stage.id || 'stage_unnamed').trim();
}

export function eventEnd(e: StageEvent): number {
  if (e.type === 'sprite') {
    return e.start + Math.max(e.entranceDuration || 0, 0.5);
  }
  return e.start + Math.max(e.duration || 0, 0);
}

export function computeStageLength(stage: Stage): number {
  let end = Math.max(8, stage.duration || 0);
  for (const e of stage.events) {
    if (e.type === 'sprite') {
      end = Math.max(end, e.start + e.entranceDuration + 0.4);
    } else {
      end = Math.max(end, e.start + e.duration);
    }
  }
  return Math.ceil(end * 10) / 10;
}

export function getAsset(project: Project, id: string | null | undefined): Asset | undefined {
  if (!id) return undefined;
  return project.assets.find((a) => a.id === id);
}

export function getCharacter(project: Project, id: string): CharacterDef | undefined {
  return project.characters.find((c) => c.id === id);
}

export function getVariable(project: Project, id: string): VariableDef | undefined {
  return project.variables.find((v) => v.id === id);
}

export function getStage(project: Project, id: string | null | undefined): Stage | undefined {
  if (!id) return undefined;
  return project.stages.find((s) => s.id === id);
}

const TRANSITIONS = new Set([
  'dissolve', 'fade', 'pixellate', 'move', 'vpunch', 'hpunch', 'blinds', 'squares', 'wipeleft', 'wiperight',
]);

function transitionExpr(name: string): string {
  return TRANSITIONS.has(name) ? name : 'dissolve';
}

/** 转义要在注释里展示的文本 */
function commentText(text: string): string {
  return String(text ?? '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
}

function assetPath(asset: Asset | undefined): string {
  if (!asset) return 'images/__missing__.png';
  return asset.fileName;
}

function charKind(project: Project, characterId: string): CharacterDef['kind'] {
  return getCharacter(project, characterId)?.kind ?? 'adv';
}

function choiceActionsToLines(actions: VarAction[], project: Project): string[] {
  const out: string[] = [];
  for (const action of actions) {
    const v = getVariable(project, action.variableId);
    const name = v?.name ?? action.variableId;
    if (!name) continue;
    if (action.op === 'set') {
      out.push(`$ ${name} = ${pyValue(action.value, v?.type)}`);
    } else if (action.op === 'add') {
      out.push(`$ ${name} += ${pyValue(action.value, v?.type)}`);
    } else if (action.op === 'sub') {
      out.push(`$ ${name} -= ${pyValue(action.value, v?.type)}`);
    } else if (action.op === 'toggle') {
      out.push(`$ ${name} = not ${name}`);
    }
  }
  return out;
}

function variableOpLine(variableId: string, op: VarOp, value: string | number | boolean, project: Project): string {
  const v = getVariable(project, variableId);
  const name = v?.name ?? variableId;
  switch (op) {
    case 'set':
      return `$ ${name} = ${pyValue(value, v?.type)}`;
    case 'add':
      return `$ ${name} += ${pyValue(value, v?.type)}`;
    case 'sub':
      return `$ ${name} -= ${pyValue(value, v?.type)}`;
    case 'toggle':
      return `$ ${name} = not ${name}`;
    default:
      return `$ ${name} = ${pyValue(value, v?.type)}`;
  }
}

function entranceATL(
  e: SpriteEvent,
  project: Project,
  lines: string[],
  annotations: boolean,
): void {
  const w = project.resolution.width || 1920;
  const h = project.resolution.height || 1080;
  const aspect = w / h;
  const preset = normalizePositionPreset(e.positionPreset);
  const targetX = e.x;
  const targetY = e.y;
  const scale = Math.max(0.01, e.scale);
  const opacity = Math.max(0, Math.min(1, e.opacity));
  const intensity = Math.max(0, e.intensity);
  const rot = e.rotation || 0;
  const entrance = e.entrance || 'none';
  const dur = Math.max(0.05, e.entranceDuration || 0.5);
  const flip = !!e.flipX;

  const addProps = (x: number, y: number, zoom: number, alpha: number) => {
    lines.push(`    xanchor 0.5`);
    lines.push(`    yanchor 0.5`);
    lines.push(`    xpos ${fmt(x)}`);
    lines.push(`    ypos ${fmt(y)}`);
    if (flip) {
      lines.push(`    xzoom ${fmt(-zoom)}`);
      lines.push(`    yzoom ${fmt(zoom)}`);
    } else {
      lines.push(`    zoom ${fmt(zoom)}`);
    }
    lines.push(`    alpha ${fmt(alpha)}`);
    if (Math.abs(rot) > 0.001) lines.push(`    rotate ${fmt(rot)}`);
  };

  const addPresetProps = (zoom: number, alpha: number, offsets?: { x?: number; y?: number }) => {
    if (offsets?.x !== undefined) lines.push(`    xoffset ${fmt(offsets.x)}`);
    if (offsets?.y !== undefined) lines.push(`    yoffset ${fmt(offsets.y)}`);
    if (flip) {
      lines.push(`    xzoom ${fmt(-zoom)}`);
      lines.push(`    yzoom ${fmt(zoom)}`);
    } else {
      lines.push(`    zoom ${fmt(zoom)}`);
    }
    lines.push(`    alpha ${fmt(alpha)}`);
    if (Math.abs(rot) > 0.001) lines.push(`    rotate ${fmt(rot)}`);
  };

  if (preset) {
    if (entrance === 'none') {
      addPresetProps(scale, opacity);
      if (annotations) {
        lines.push(`    ${markAnnotation(`transform 属性：缩放 / 透明度 / 旋转；位置沿用 Ren'Py 内建 ${preset}（x / y 自定义坐标仅在切回自定义时使用）`)}`);
      }
      return;
    }
    if (annotations) {
      const desc: Record<string, string> = {
        fade: '淡入',
        slide_left: '自左侧滑入',
        slide_right: '自右侧滑入',
        slide_up: '自下方升起',
        slide_down: '自上方落下',
        zoom_in: '缩放放大入场',
        zoom_out: '缩放缩小入场',
      };
      lines.push(`    ${markAnnotation(`ATL 入场动画：${desc[entrance] ?? entrance}，时长 ${fmt(dur)}s，强度 ${fmt(intensity)}；位置沿用 Ren'Py 内建 at ${preset}`)}`);
    }
    if (entrance === 'fade') {
      addPresetProps(scale, 0);
      lines.push(`    easein ${fmt(dur)} alpha ${fmt(opacity)}`);
    } else if (entrance === 'slide_left' || entrance === 'slide_right' || entrance === 'slide_up' || entrance === 'slide_down') {
      const dx = entrance === 'slide_left' ? -intensity : entrance === 'slide_right' ? intensity : 0;
      const dy = entrance === 'slide_up' ? intensity * aspect : entrance === 'slide_down' ? -intensity * aspect : 0;
      addPresetProps(scale, 0, { x: dx * w, y: dy * h });
      lines.push(`    easein ${fmt(dur)} xoffset 0 yoffset 0 alpha ${fmt(opacity)}`);
    } else if (entrance === 'zoom_in') {
      const start = Math.max(0.02, scale * (1 - intensity * 0.6));
      addPresetProps(start, 0);
      if (flip) {
        lines.push(`    easein ${fmt(dur)} xzoom ${fmt(-scale)} yzoom ${fmt(scale)} alpha ${fmt(opacity)}`);
      } else {
        lines.push(`    easein ${fmt(dur)} zoom ${fmt(scale)} alpha ${fmt(opacity)}`);
      }
    } else if (entrance === 'zoom_out') {
      const start = scale * (1 + intensity * 0.5);
      addPresetProps(start, 0);
      if (flip) {
        lines.push(`    easein ${fmt(dur)} xzoom ${fmt(-scale)} yzoom ${fmt(scale)} alpha ${fmt(opacity)}`);
      } else {
        lines.push(`    easein ${fmt(dur)} zoom ${fmt(scale)} alpha ${fmt(opacity)}`);
      }
    } else {
      addPresetProps(scale, opacity);
    }
    return;
  }

  if (entrance === 'none') {
    addProps(targetX, targetY, scale, opacity);
    if (annotations) {
      lines.push(`    ${markAnnotation('transform 属性：中心锚点 + 归一化坐标；可拖动预览调整')}`);
    }
    return;
  }

  if (annotations) {
    const desc: Record<string, string> = {
      fade: '淡入',
      slide_left: '自左侧滑入',
      slide_right: '自右侧滑入',
      slide_up: '自下方升起',
      slide_down: '自上方落下',
      zoom_in: '缩放放大入场',
      zoom_out: '缩放缩小入场',
    };
    lines.push(`    ${markAnnotation(`ATL 入场动画：${desc[entrance] ?? entrance}，时长 ${fmt(dur)}s，强度 ${fmt(intensity)}`)}`);
  }

  if (entrance === 'fade') {
    addProps(targetX, targetY, scale, 0);
    lines.push(`    easein ${fmt(dur)} alpha ${fmt(opacity)}`);
  } else if (entrance === 'slide_left' || entrance === 'slide_right' || entrance === 'slide_up' || entrance === 'slide_down') {
    const dx = entrance === 'slide_left' ? -intensity : entrance === 'slide_right' ? intensity : 0;
    const dyNorm =
      entrance === 'slide_up' ? intensity * aspect : entrance === 'slide_down' ? -intensity * aspect : 0;
    addProps(targetX + dx, targetY + dyNorm, scale, 0);
    lines.push(`    easein ${fmt(dur)} xpos ${fmt(targetX)} ypos ${fmt(targetY)} alpha ${fmt(opacity)}`);
  } else if (entrance === 'zoom_in') {
    const start = Math.max(0.02, scale * (1 - intensity * 0.6));
    addProps(targetX, targetY, start, 0);
    if (flip) {
      lines.push(`    easein ${fmt(dur)} xzoom ${fmt(-scale)} yzoom ${fmt(scale)} alpha ${fmt(opacity)}`);
    } else {
      lines.push(`    easein ${fmt(dur)} zoom ${fmt(scale)} alpha ${fmt(opacity)}`);
    }
  } else if (entrance === 'zoom_out') {
    const start = scale * (1 + intensity * 0.5);
    addProps(targetX, targetY, start, 0);
    if (flip) {
      lines.push(`    easein ${fmt(dur)} xzoom ${fmt(-scale)} yzoom ${fmt(scale)} alpha ${fmt(opacity)}`);
    } else {
      lines.push(`    easein ${fmt(dur)} zoom ${fmt(scale)} alpha ${fmt(opacity)}`);
    }
  } else {
    addProps(targetX, targetY, scale, opacity);
  }
}

function characterSayName(characterId: string, project: Project): string {
  const c = getCharacter(project, characterId);
  return c ? c.id : characterId || 'narrator';
}

function compileDialogue(e: DialogueEvent, project: Project, annotations: boolean): string[] {
  const c = getCharacter(project, e.characterId);
  const who = characterSayName(e.characterId, project);
  const line = `${who} "${escapeDialogue(e.text)}"`;
  const kind = c?.kind === 'nvl' ? 'NVL' : 'ADV';
  const comment = annotations
    ? inlineAnnotation(`say · ${kind} 对白 · 角色 ${c?.displayName ?? e.characterId}（${who}）`)
    : '';
  const out: string[] = [];
  if (annotations) out.push(markAnnotation(`对白：${c?.displayName ?? '未知角色'} · ${kind} 模式`));
  if (e.note && annotations) out.push(`# 备注：${commentText(e.note)}`);
  out.push(line + comment);
  return out;
}

function compileNvl(e: NvlEvent, project: Project, annotations: boolean): string[] {
  const out: string[] = [];
  if (annotations) {
    out.push(markAnnotation(`NVL 段落：${e.overlayTitle || 'NVL 页面'} · 行数 ${e.lines.length} · 预计停留 ${fmt(e.duration)}s`));
    out.push('# 通过「NVL 角色 + nvl show/hide + nvl clear」将整页文本插入普通 ADV 流程，结束后恢复 ADV 对话框。');
    if (e.note) out.push(`# 备注：${commentText(e.note)}`);
  }
  out.push('nvl show dissolve');
  out.push('nvl clear');
  if (e.retro && annotations) {
    out.push('# 复古 NVL（类似 90 年代 PC-98 / Windows 98 全屏文字页）由 NVL 角色和 nvl 界面共同实现；可在 gui.rpy 的 nvl 部分继续调整外观。');
  }
  for (const ln of e.lines) {
    const c = getCharacter(project, ln.characterId);
    const who = c ? c.id : ln.characterId || 'narrator_nvl';
    const isNvl = c?.kind === 'nvl';
    let line = `${who} "${escapeDialogue(ln.text)}"`;
    if (!c) {
      line = `narrator_nvl "${escapeDialogue(ln.text)}"`;
      if (annotations) out.push(markAnnotation(`NVL 对白（原角色 ${who} 不存在，已回退为 narrator_nvl）`));
    } else if (!isNvl && annotations) {
      out.push(markAnnotation(`警告：角色 ${who} 未声明为 kind=nvl，请改用 NVL 角色，否则不会按 NVL 方式排版`));
    }
    if (annotations) {
      out.push(`${line}${inlineAnnotation('say · NVL 行 · 会累积显示在同一页')}`);
    } else {
      out.push(line);
    }
  }
  out.push('nvl clear');
  out.push('nvl hide dissolve');
  if (annotations) out.push(markAnnotation('NVL 页结束：清空并隐藏 NVL 窗口，后续对白自动回到 ADV 对话框'));
  return out;
}

function compileSprite(e: SpriteEvent, project: Project, annotations: boolean): string[] {
  const asset = getAsset(project, e.assetId);
  const path = assetPath(asset);
  const layerClause = e.layer === 'ui' ? ' onlayer ui' : '';
  const preset = normalizePositionPreset(e.positionPreset);
  const atClause = preset ? ` at ${preset}` : '';
  const out: string[] = [];
  if (annotations) {
    const layerLabel = e.layer === 'ui' ? '自定义 ui 图层（位于 master 之上，scene 不会清空它）' : 'master 图层（立绘层）';
    out.push(
      markAnnotation(
        `show · 显示/替换 ${e.layer === 'ui' ? 'UI 叠加图' : '立绘'}「${asset?.name ?? e.assetId}」→ ${layerLabel}${preset ? `；摆放使用 Ren'Py 内建变换 at ${preset}（水平对齐 + 底部对齐）` : ''}`,
      ),
    );
    out.push(`# 关键词：show expression ... as ${e.tag}${atClause}${e.layer === 'ui' ? ' onlayer ui' : ''} zorder ${e.zorder}`);
    if (e.note) out.push(`# 备注：${commentText(e.note)}`);
  }
  out.push(`show expression ${pyString(path)} as ${e.tag}${atClause} zorder ${Math.round(e.zorder)}${layerClause}:`);
  entranceATL(e, project, out, annotations);
  return out;
}

function compileHide(e: Extract<StageEvent, { type: 'hide' }>, annotations: boolean): string[] {
  const layerClause = e.layer === 'ui' ? ' onlayer ui' : '';
  const out: string[] = [];
  if (annotations) {
    out.push(markAnnotation(`hide · 隐藏 tag=${e.tag}${e.layer === 'ui' ? '（ui 图层）' : '（master 图层）'}`));
  }
  if (e.transition && e.transition !== 'none') {
    out.push(`hide ${e.tag}${layerClause}`);
    out.push(`with ${transitionExpr(e.transition)}${annotations ? inlineAnnotation(`转场 ${e.transition}`) : ''}`);
  } else {
    out.push(`hide ${e.tag}${layerClause}${annotations ? inlineAnnotation('hide 原生语句') : ''}`);
  }
  return out;
}

function compileBackground(e: Extract<StageEvent, { type: 'background' }>, project: Project, annotations: boolean): string[] {
  const asset = getAsset(project, e.assetId);
  const presetClause = positionPresetAtClause(asset?.positionPreset);
  const out: string[] = [];
  if (annotations) {
    out.push(markAnnotation(`show · 切换舞台背景「${asset?.name ?? e.assetId}」→ 作为 stage_bg 放在 master 最底层（zorder -100），不会清除已有立绘${presetClause ? `；素材使用 Ren'Py 内建位置预设${presetClause}` : ''}`));
  }
  const line = `show expression ${pyString(assetPath(asset))} as stage_bg${presetClause} zorder -100`;
  out.push(line + (annotations ? inlineAnnotation('show 原生功能：替换背景图像') : ''));
  if (e.transition && e.transition !== 'none') {
    out.push(`with ${transitionExpr(e.transition)}${annotations ? inlineAnnotation(`转场 ${e.transition}`) : ''}`);
  }
  return out;
}

function compileAudio(e: AudioEvent, project: Project, annotations: boolean): string[] {
  const asset = getAsset(project, e.assetId);
  const path = assetPath(asset);
  const out: string[] = [];
  const ch = e.channel === 'bgm' ? 'music' : 'sound';
  const chLabel = e.channel === 'bgm' ? 'BGM / music 通道' : 'SFX / sound 通道';
  if (annotations) {
    out.push(markAnnotation(`${e.action === 'play' ? 'play' : 'stop'} · ${chLabel} · ${e.action === 'play' ? `「${asset?.name ?? e.assetId}」` : ''}`));
    if (e.note) out.push(`# 备注：${commentText(e.note)}`);
  }
  if (e.action === 'stop') {
    const fade = e.channel === 'bgm' ? ` fadeout ${fmt(Math.max(0, e.fadeOut || 0.5))}` : '';
    out.push(`stop ${ch}${fade}${annotations ? inlineAnnotation(`stop 原生语句，停止 ${ch} 通道`) : ''}`);
    return out;
  }
  if (!asset) {
    out.push(`# 警告：音频资产 ${e.assetId || '(未选择)'} 不存在，已跳过`);
    return out;
  }
  if (e.channel === 'bgm') {
    const parts = [`play music ${pyString(path)}`];
    parts.push(`fadeout ${fmt(Math.max(0, e.fadeOut || 0))}`);
    parts.push(`fadein ${fmt(Math.max(0, e.fadeIn || 0))}`);
    parts.push(e.loop ? 'loop' : 'noloop');
    parts.push(`volume ${fmt(Math.max(0, Math.min(1, e.volume)), 2)}`);
    out.push(parts.join(' ') + (annotations ? inlineAnnotation(`play 原生语句 · 切换 BGM，音量 ${Math.round(e.volume * 100)}%`) : ''));
  } else {
    const parts = [`play sound ${pyString(path)}`];
    if (e.loop) parts.push('loop');
    parts.push(`volume ${fmt(Math.max(0, Math.min(1, e.volume)), 2)}`);
    if (e.fadeIn > 0) parts.push(`fadein ${fmt(e.fadeIn)}`);
    out.push(parts.join(' ') + (annotations ? inlineAnnotation(`play 原生语句 · SFX，音量 ${Math.round(e.volume * 100)}%`) : ''));
  }
  return out;
}

function compileEffect(e: EffectEvent, annotations: boolean): string[] {
  const out: string[] = [];
  const minD = (x: number) => Math.max(0.1, x);
  if (e.effect === 'flash') {
    const peak = Math.max(0.05, Math.min(1, e.intensity));
    const dur = minD(e.duration);
    if (annotations) out.push(markAnnotation(`演出特效 · 闪白 · 峰值透明度 ${fmt(peak)} · 时长 ${fmt(dur)}s（screen + ATL 实现，不打断对白）`));
    out.push(`show screen fx_flash(duration=${fmt(dur)}, peak=${fmt(peak)}, color="#ffffff")${annotations ? inlineAnnotation('show screen 原生语句 · 触发闪白') : ''}`);
  } else if (e.effect === 'shake') {
    const strength = Math.max(1, e.intensity * 32);
    const dur = Math.max(0.2, e.duration || 0.45);
    if (annotations) out.push(markAnnotation(`演出特效 · 镜头震动 · 强度 ${fmt(strength, 1)} px · 时长 ${fmt(dur)}s（camera + ATL 实现）`));
    out.push(`camera at fx_shake(${fmt(dur)}, ${fmt(strength, 1)})${annotations ? inlineAnnotation('camera 原生语句 · 对 master 层施加震动') : ''}`);
  } else if (e.effect === 'zoom') {
    const strength = Math.max(0.005, e.intensity * 0.14);
    const dur = Math.max(0.2, e.duration || 1.0);
    if (annotations) out.push(markAnnotation(`演出特效 · 镜头推拉 · 推近 ${fmt(strength * 100, 1)}% 后回落 · 时长 ${fmt(dur)}s（camera + ATL 实现，作用于 master 层）`));
    out.push(`camera at fx_zoom(${fmt(dur)}, ${fmt(strength, 4)})${annotations ? inlineAnnotation('camera 原生语句 · 镜头推拉') : ''}`);
  } else if (e.effect === 'blur') {
    const strength = Math.max(0.5, e.intensity * 14);
    const dur = Math.max(0.2, e.duration || 0.7);
    if (annotations) out.push(markAnnotation(`演出特效 · 模糊 · 强度 ${fmt(strength, 1)} · 时长 ${fmt(dur)}s（camera + blur 属性）`));
    out.push(`camera at fx_blur(${fmt(dur)}, ${fmt(strength, 1)})${annotations ? inlineAnnotation('camera 原生语句 · blur 属性作用于 master 层') : ''}`);
  } else if (e.effect === 'letterbox') {
    const dur = Math.max(0.8, e.duration || 2.0);
    const height = Math.max(0.02, Math.min(0.3, 0.04 + e.intensity * 0.1));
    if (annotations) out.push(markAnnotation(`演出特效 · 电影黑边 · 高度 ${fmt(height * 100, 1)}% · 时长 ${fmt(dur)}s（screen + ATL 实现）`));
    out.push(`show screen fx_letterbox(duration=${fmt(dur)}, height=${fmt(height, 3)})${annotations ? inlineAnnotation('show screen 原生语句 · 上下黑边自动淡入淡出') : ''}`);
  }
  return out;
}

function compileChoice(e: ChoiceEvent, project: Project, annotations: boolean): string[] {
  const out: string[] = [];
  if (annotations) {
    out.push(markAnnotation(`menu · 分支选择${e.nvlMenu ? ' · NVL 菜单' : ''} · 选项 ${e.options.length} 个`));
    if (e.note) out.push(`# 备注：${commentText(e.note)}`);
  }
  out.push(e.nvlMenu ? 'menu (nvl=True):' : 'menu:');
  if (e.prompt?.trim()) {
    out.push(`    "${escapeDialogue(e.prompt.trim())}"${annotations ? inlineAnnotation('menu 提示语：作为 say 语句显示在选项上方') : ''}`);
  }
  for (const opt of e.options) {
    const cond = opt.condition?.trim();
    const condSuffix = cond ? ` if ${cond}` : '';
    out.push(`    "${escapeDialogue(opt.text)}"${condSuffix}:${annotations ? inlineAnnotation(`选项${cond ? '（条件显示）' : ''}`) : ''}`);
    if (cond && annotations) out.push(`        # 仅当 ${cond} 为真时显示该选项`);
    for (const al of choiceActionsToLines(opt.actions || [], project)) {
      out.push(`        ${al}${annotations ? inlineAnnotation('变量操作：route / 好感度') : ''}`);
    }
    const target = getStage(project, opt.targetStageId);
    if (target) {
      out.push(`        jump ${labelOfStage(target)}${annotations ? inlineAnnotation(`跳转到舞台「${target.name}」` ) : ''}`);
    } else if (annotations) {
      out.push('        # 未指定目标舞台：选择后继续执行菜单之后的语句');
    }
  }
  return out;
}

function compileVariableEvent(e: Extract<StageEvent, { type: 'variable' }>, project: Project, annotations: boolean): string[] {
  const v = getVariable(project, e.variableId);
  const out: string[] = [];
  if (annotations) {
    out.push(markAnnotation(`变量操作 · ${v?.name ?? e.variableId}（${e.op} ${String(e.value)}）`));
  }
  out.push(variableOpLine(e.variableId, e.op, e.value, project) + (annotations ? inlineAnnotation('单行 Python：修改路线 / 好感度变量') : ''));
  return out;
}

function compileUiSwitch(e: Extract<StageEvent, { type: 'ui_switch' }>, project: Project, annotations: boolean): string[] {
  const target = project.uiSets.find((s) => s.id === e.uiSetId) || project.uiSets[0];
  if (!target) {
    return annotations ? [markAnnotation('UI 切换点 · 工程还没有 UI 套件，忽略此切换点')] : [];
  }
  const key = uiSetRuntimeKey(target);
  const out: string[] = [];
  if (annotations) {
    out.push(markAnnotation(`UI 切换点 · 之后持续使用「${target.name}」（${key}），直到下一个 UI 切换点；新游戏开始恢复默认 UI`));
  }
  out.push(
    `$ stagelab_active_ui_set = ${pyString(key)}` +
      (annotations ? inlineAnnotation(`当前 UI 套件 → 「${target.name}」（更改后持续生效，并随存档 / 回滚保存）`) : ''),
  );
  return out;
}

function compileEvent(e: StageEvent, project: Project, annotations: boolean): string[] {
  switch (e.type) {
    case 'dialogue':
      return compileDialogue(e, project, annotations);
    case 'nvl':
      return compileNvl(e, project, annotations);
    case 'sprite':
      return compileSprite(e, project, annotations);
    case 'hide':
      return compileHide(e, annotations);
    case 'background':
      return compileBackground(e, project, annotations);
    case 'audio':
      return compileAudio(e, project, annotations);
    case 'effect':
      return compileEffect(e, annotations);
    case 'choice':
      return compileChoice(e, project, annotations);
    case 'variable':
      return compileVariableEvent(e, project, annotations);
    case 'ui_switch':
      return compileUiSwitch(e, project, annotations);
    default:
      return [];
  }
}

export function stageEventSort(a: StageEvent, b: StageEvent): number {
  if (a.start !== b.start) return a.start - b.start;
  // 同一时刻的 UI 切换点先于对白 / 画面等事件执行，保证该时刻出现的 UI 已经切换。
  if (a.type === 'ui_switch' && b.type !== 'ui_switch') return -1;
  if (a.type !== 'ui_switch' && b.type === 'ui_switch') return 1;
  return 0;
}

function sortedEvents(stage: Stage): StageEvent[] {
  // 保持同一时间点的原始顺序（Array.sort 在现代 V8 中稳定）
  return stage.events.slice().sort(stageEventSort);
}

const RENPY_IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** 用于 screen 的 text / textbutton 字面量：引号转义 + [[ / {{ 文本转义。 */
function screenText(value: string): string {
  return pyString(String(value ?? '').replace(/\[/g, '[[').replace(/\{/g, '{{'));
}

function featureTargetValid(feature: FeatureDef): boolean {
  if (feature.kind !== 'custom') return true;
  return RENPY_IDENT_RE.test((feature.target || '').trim());
}

function buttonConditionValid(button: UiButtonDef): boolean {
  const condition = (button.visibleCondition || '').trim();
  if (!condition) return true;
  return evaluateExpression(condition).ok;
}

function featureActionExpression(feature: FeatureDef): string {
  switch (feature.kind) {
    case 'achievements':
      return `Show(${pyString(featureScreenName(feature))})`;
    case 'save':
      return 'ShowMenu("save")';
    case 'load':
      return 'ShowMenu("load")';
    case 'preferences':
      return 'ShowMenu("preferences")';
    case 'settings_menu':
      return 'Show("stagelab_menu_settings")';
    case 'ingame_menu':
      return 'Show("stagelab_menu_ingame")';
    case 'pause_menu':
      return 'Show("stagelab_menu_pause")';
    case 'custom': {
      const target = (feature.target || '').trim();
      if (!RENPY_IDENT_RE.test(target)) return 'NullAction()';
      if (feature.actionType === 'show_menu') return `ShowMenu(${pyString(target)})`;
      if (feature.actionType === 'jump') return `Jump(${pyString(target)})`;
      return `Show(${pyString(target)})`;
    }
    default:
      return 'NullAction()';
  }
}

/** 可编译的 UI 按钮：舞台与功能存在、功能目标有效、可见条件语法合法。 */
function validUiButtons(project: Project): UiButtonDef[] {
  const stageIds = new Set(project.stages.map((s) => s.id));
  const featureMap = new Map(project.features.map((f) => [f.id, f]));
  const setIds = new Set(project.uiSets.map((s) => s.id));
  const defaultSetId = project.uiSets[0]?.id;
  return project.uiButtons.filter((b) => {
    if (!stageIds.has(b.stageId)) return false;
    if (!defaultSetId) return false;
    if (b.uiSetId && !setIds.has(b.uiSetId)) return false;
    const feature = b.featureId ? featureMap.get(b.featureId) : undefined;
    if (!feature || !featureTargetValid(feature)) return false;
    return buttonConditionValid(b);
  });
}

interface StageUiSetScreen {
  set: UiSetDef;
  screenName: string;
  buttons: UiButtonDef[];
}

interface StageUiBranch {
  condition: string;
  screenName: string;
}

interface StageUiPlanEntry {
  stage: Stage;
  screenName: string;
  multi: boolean;
  branches: StageUiBranch[];
  fallbackScreenName: string | null;
  screens: StageUiSetScreen[];
}

interface StageUiPlan {
  multi: boolean;
  entries: StageUiPlanEntry[];
}

function uniqueScreenName(base: string, used: Set<string>): string {
  let name = base;
  let suffix = 2;
  while (used.has(name)) name = `${base}_${suffix++}`;
  used.add(name);
  return name;
}

/**
 * 舞台按钮的 UI 套件计划：
 * - 工程只有一套 UI：保持旧的 screen stagelab_ui_<stage> 命名与行为；
 * - 存在多套 UI：每个有按钮的套件生成自己的按钮 screen，再用 stageUiScreenName(stage)
 *   作为 zorder 150 的分发 screen：优先按活动 UI（stagelab_active_ui_set）选择，
 *   活动 UI 尚未设置（游戏开始前）时回退到旧的条件分支 / 默认套件。
 */
function buildStageUiPlan(project: Project): StageUiPlan {
  const defaultSet = project.uiSets[0];
  if (!defaultSet) return { multi: false, entries: [] };
  const buttons = validUiButtons(project);
  const multiUi = project.uiSets.length > 1;
  const conditional = new Map<string, string>();
  for (const { set, condition } of orderedConditionalUiSets(project)) {
    if (evaluateExpression(condition).ok) conditional.set(set.id, condition);
  }
  const byStage = new Map<string, Map<string, UiButtonDef[]>>();
  for (const button of buttons) {
    const setId = button.uiSetId || defaultSet.id;
    const setMap = byStage.get(button.stageId) ?? new Map<string, UiButtonDef[]>();
    const list = setMap.get(setId) ?? [];
    list.push(button);
    setMap.set(setId, list);
    byStage.set(button.stageId, setMap);
  }
  const stageSets = project.stages
    .map((stage) => ({ stage, setMap: byStage.get(stage.id) }))
    .filter((x): x is { stage: Stage; setMap: Map<string, UiButtonDef[]> } => !!x.setMap && x.setMap.size > 0);
  const used = new Set<string>();

  if (!multiUi) {
    const entries: StageUiPlanEntry[] = [];
    for (const { stage, setMap } of stageSets) {
      const setButtons = setMap.get(defaultSet.id);
      if (!setButtons || !setButtons.length) continue;
      const screenName = uniqueScreenName(stageUiScreenName(stage), used);
      entries.push({
        stage,
        screenName,
        multi: false,
        branches: [],
        fallbackScreenName: null,
        screens: [{ set: defaultSet, screenName, buttons: setButtons }],
      });
    }
    return { multi: false, entries };
  }

  // Reserve dispatcher names first so set-specific screens cannot steal them.
  const dispatchers = new Map<string, string>();
  for (const { stage } of stageSets) dispatchers.set(stage.id, uniqueScreenName(stageUiScreenName(stage), used));

  const entries: StageUiPlanEntry[] = [];
  for (const { stage, setMap } of stageSets) {
    const screens: StageUiSetScreen[] = [];
    for (const set of project.uiSets) {
      const setButtons = setMap.get(set.id);
      if (!setButtons || !setButtons.length) continue;
      const name = uniqueScreenName(stageUiSetScreenName(set.slug, stage), used);
      screens.push({ set, screenName: name, buttons: setButtons });
    }
    const fallbackScreen = screens.find((s) => s.set.id === defaultSet.id);
    const branches: StageUiBranch[] = [];
    for (const screen of screens) {
      if (screen.set.id === defaultSet.id) continue;
      const condition = conditional.get(screen.set.id);
      if (condition) branches.push({ condition, screenName: screen.screenName });
    }
    entries.push({
      stage,
      screenName: dispatchers.get(stage.id)!,
      multi: true,
      branches,
      fallbackScreenName: fallbackScreen?.screenName ?? null,
      screens,
    });
  }
  return { multi: true, entries };
}

function generatedStageUiScreens(project: Project): Array<{ stage: Stage; screenName: string; buttons: UiButtonDef[] }> {
  const plan = buildStageUiPlan(project);
  return plan.entries.map((entry) => ({
    stage: entry.stage,
    screenName: entry.screenName,
    buttons: entry.multi
      ? entry.screens.find((s) => s.set.id === project.uiSets[0]?.id)?.buttons ?? []
      : entry.screens[0]?.buttons ?? [],
  }));
}

function buttonBlockLines(button: UiButtonDef, feature: FeatureDef, annotations: boolean): string[] {
  const { width, height } = clampButtonSize(button.width, button.height);
  const center = clampButtonCenter({ x: button.x, y: button.y, width, height });
  const stateFrames = buttonSvgFrameBorder(button);
  const colorDefaults = UI_BUTTON_STYLE_DEFAULTS;
  const textColor = pyString(normalizeHexColor(button.textColor, colorDefaults.textColor));
  const label = screenText(button.label || button.name || '按钮');
  const inner: string[] = [];
  if (annotations) {
    inner.push(`    ${markAnnotation(`UI 按钮「${button.label || button.name}」· 功能：${feature.name} · 设计位置 (${Math.round(center.x * 1920)}, ${Math.round(center.y * 1080)}) · ${width}×${height}`)}`);
  }
  inner.push('    button:');
  inner.push(`        xpos ${fmt(center.x * 1920, 2)}`);
  inner.push(`        ypos ${fmt(center.y * 1080, 2)}`);
  inner.push('        xanchor 0.5');
  inner.push('        yanchor 0.5');
  inner.push(`        xysize (${width}, ${height})`);
  inner.push(`        background Frame(${pyString(buttonSvgAssetPath(button, 'idle'))}, ${stateFrames}, ${stateFrames})`);
  inner.push(`        hover_background Frame(${pyString(buttonSvgAssetPath(button, 'hover'))}, ${stateFrames}, ${stateFrames})`);
  inner.push('        padding (0, 0)');
  inner.push(`        action ${featureActionExpression(feature)}`);
  inner.push(`        text ${label}:`);
  inner.push('            xalign 0.5');
  inner.push('            yalign 0.5');
  inner.push(`            size ${Math.max(12, Math.min(72, Math.round(Number(button.fontSize) || colorDefaults.fontSize)))}`);
  inner.push(`            color ${textColor}`);
  inner.push('            bold True');
  if (!(button.visibleCondition || '').trim()) return inner;
  return [`    if ${button.visibleCondition!.trim()}:`, ...inner.map((line) => (line ? `    ${line}` : line))];
}

/** 生成 stage_ui.rpy：成就浏览库的数据 / 函数 / screen + 每个舞台的 UI 按钮 screen。 */
function generateUi(project: Project, annotations: boolean): string {
  const out: string[] = [];
  out.push(...fileHeader('stage_ui.rpy（功能与 UI 按钮）', project, annotations,
    '由「界面」页与功能库生成：成就浏览库 screen、成就数据 / 辅助函数，以及每个舞台的 UI 按钮 screen（screens 层）。'));
  out.push('');

  if (usesUiSwitchingState(project)) {
    if (annotations) {
      out.push(markAnnotation('活动 UI 套件 · 时间轴上的「UI 切换」点会修改 stagelab_active_ui_set；空字符串表示游戏尚未开始，回退到条件 / 默认 UI'));
      out.push('# 游戏开始（label start）时设为默认 UI；之后一直沿用当前套件，直到下一个 UI 切换点。随存档 / 回滚保存。');
    }
    out.push('default stagelab_active_ui_set = ""');
    out.push('');
  }

  const steamAppId = normalizedSteamAppId(project);
  if (steamAppId) {
    if (annotations) {
      out.push(markAnnotation('Steam 集成 · 由「成就」页的 Steam App ID 生成；需在 Ren\'Py 中安装 Steam Support 库并在 Steam 客户端内启动游戏'));
      out.push('# config.steam_appid 必须在 define 阶段设置；若目标工程 options.rpy 已定义同名项，请只保留一处，避免重复定义。');
    }
    out.push(`define config.steam_appid = ${steamAppId}`);
    out.push('');
  }

  const achievementsFeatures = project.features.filter((f) => f.kind === 'achievements');
  const uiButtons = validUiButtons(project);
  if (!achievementsFeatures.length && !uiButtons.length) {
    if (annotations) {
      out.push('# 还没有功能或 UI 按钮。在「界面」页添加功能（例如成就浏览库），再把它作为按钮导入到任意舞台后，这里会自动补全对应的 screen 与数据。');
    }
    out.push('');
    return out.join('\n');
  }

  for (const feature of achievementsFeatures) {
    const prefix = `stagelab_feature_${sanitizeUiIdentifier(feature.id, 'feature')}`;
    const rowsFn = `${prefix}_rows`;
    const progressFn = `${prefix}_progress`;
    const screenName = featureScreenName(feature);
    if (annotations) {
      out.push(markAnnotation(`功能「${feature.name}」· 成就浏览库：数据 / 解锁状态 / 进度函数 + screen ${screenName}`));
      out.push('# 解锁状态读取 Ren\'Py 内置 achievement.has(...)（本地 persistent + 已启用的 Steam 后端）；满足条件的成就会由下方注册的自动检查回调 grant + sync。');
      out.push('# 留空条件视为始终解锁；条件无法求值时保持未解锁。数据里的 steam 字段用于对照 Steamworks API 名称。');
      out.push('# 按钮通过 Show("' + screenName + '") 打开；关闭按钮调用 Hide("' + screenName + '")。');
    }
    out.push('init python:');
    out.push(`    ${prefix}_data = [`);
    for (const ach of feature.achievements) {
      const iconPath = steamIconAsset(project, ach)?.fileName || '';
      out.push(
        `        {"id": ${pyString(ach.id)}, "steam": ${pyString(achievementApiName(ach))}, "title": ${screenText(ach.title)}, "description": ${screenText(ach.description)}, "hint": ${screenText(ach.hint)}, "condition": ${pyString(ach.condition)}, "rare": ${ach.rare === true ? 'True' : 'False'}, "icon": ${pyString(iconPath)}},`,
      );
    }
    out.push('    ]');
    out.push('');
    out.push(`    def ${rowsFn}():`);
    out.push('        rows = []');
    out.push(`        for item in ${prefix}_data:`);
    out.push('            row = dict(item)');
    out.push('            try:');
    out.push('                unlocked = bool(achievement.has(item["id"]))');
    out.push('            except Exception:');
    out.push('                unlocked = False');
    out.push('            row["unlocked"] = unlocked');
    out.push('            rows.append(row)');
    out.push('        return rows');
    out.push('');
    out.push(`    def ${progressFn}():`);
    out.push(`        rows = ${rowsFn}()`);
    out.push('        unlocked_count = sum(1 for row in rows if row["unlocked"])');
    out.push('        return "已解锁 %d / %d" % (unlocked_count, len(rows))');
    out.push('');
    if (annotations) {
      out.push(markAnnotation(`screen ${screenName} · 成就浏览库（modal，zorder 200）；数据来自 ${prefix}_data`));
    }
    out.push(`screen ${screenName}():`);
    out.push('    modal True');
    out.push('    zorder 200');
    out.push('    add Solid("#000000b4")');
    out.push('    frame:');
    out.push('        xalign 0.5');
    out.push('        yalign 0.5');
    out.push('        xysize (1180, 720)');
    out.push('        background Solid("#101522f2")');
    out.push('        padding (36, 28)');
    out.push('        vbox:');
    out.push('            spacing 14');
    out.push(`            text ${screenText(feature.name)} size 36 color "#ffd6a3"`);
    out.push(`            text ${progressFn}() size 19 color "#a8b6d0"`);
    out.push('            viewport:');
    out.push('                xysize (1108, 480)');
    out.push('                scrollbars "vertical"');
    out.push('                mousewheel True');
    out.push('                draggable True');
    out.push('                vbox:');
    out.push('                    spacing 10');
    out.push(`                    for ach in ${rowsFn}():`);
    out.push('                        frame:');
    out.push('                            xfill True');
    out.push('                            background Solid("#1b2436")');
    out.push('                            padding (16, 12)');
    out.push('                            hbox:');
    out.push('                                spacing 14');
    out.push('                                if ach["icon"]:');
    out.push('                                    add (ach["icon"]) xysize (56, 56)');
    out.push('                                else:');
    out.push('                                    text ("★" if ach["unlocked"] else "☆") size 26 color ("#ffd27d" if ach["unlocked"] else "#5e6a82")');
    out.push('                                vbox:');
    out.push('                                    spacing 4');
    out.push('                                    xsize 980');
    out.push('                                    text (ach["title"] + ("  ·  稀有" if ach["rare"] else "")) size 22 color ("#fff1dc" if ach["unlocked"] else "#c8d2e4")');
    out.push('                                    text (ach["description"]) size 16 color "#93a1bb"');
    out.push('                                    text ("已解锁" if ach["unlocked"] else ach["hint"]) size 14 color ("#8fe3b8" if ach["unlocked"] else "#7d8aa3")');
    out.push(`            textbutton "关闭" action Hide(${pyString(screenName)}) xalign 1.0 text_size 22 text_color "#ffd6a3"`);
    out.push('');
  }

  // Steam 成就注册与自动解锁：所有成就库共用一个注册表 / 检查回调。
  // 放在成就浏览 screen 之后，保持 stage_ui.rpy 顶部仍是原来的成就数据 / screen 结构。
  const achievementEntries = collectAchievementEntries(project);
  if (achievementEntries.length) {
    if (annotations) {
      out.push(markAnnotation('Steam / 本地成就注册与自动解锁 · 成就解锁条件在每次 interaction 开始时求值，首次满足时调用 achievement.grant + achievement.sync'));
      out.push('# 内部 id 作为本地成就名；Steamworks 的 API 名称通过 achievement.register(..., steam=...) 映射。');
      out.push('# 留空条件视为始终解锁；条件无法求值时保持未解锁。Steam 未启用时仍写入本地 persistent，并可在安装 Steam Support 后自动同步。');
      out.push('# 名称 / 描述 / 图标 / 稀有度仍需在 Steamworks 后台维护；StageLab 不调用 Steamworks 管理 API。');
    }
    out.push('init python:');
    out.push('    stagelab_achievement_entries = [');
    for (const entry of achievementEntries) {
      out.push(
        `        {"id": ${pyString(entry.achievement.id)}, "steam": ${pyString(safeSteamApiName(entry.achievement))}, "condition": ${pyString(entry.achievement.condition)}, "rare": ${entry.rare ? 'True' : 'False'}, "icon": ${pyString(entry.iconPath)}},`,
      );
    }
    out.push('    ]');
    out.push('');
    out.push('    def stagelab_achievements_check():');
    out.push('        changed = False');
    out.push('        for _ach in stagelab_achievement_entries:');
    out.push('            _condition = _ach.get("condition", "")');
    out.push('            try:');
    out.push('                if _condition.strip() and not bool(eval(_condition)):');
    out.push('                    continue');
    out.push('            except Exception:');
    out.push('                continue');
    out.push('            if achievement.has(_ach["id"]):');
    out.push('                continue');
    out.push('            achievement.grant(_ach["id"])');
    out.push('            changed = True');
    out.push('        if changed:');
    out.push('            achievement.sync()');
    out.push('');
    out.push('    for _ach in stagelab_achievement_entries:');
    out.push('        achievement.register(_ach["id"], steam=_ach["steam"])');
    out.push('    config.start_interact_callbacks.append(stagelab_achievements_check)');
    out.push('');
  }

  const stagePlan = buildStageUiPlan(project);
  if (stagePlan.entries.length) {
    if (annotations) {
      out.push(markAnnotation('舞台 UI 按钮 screens · 使用 screens 层（zorder 150），按钮动作由功能决定；script.rpy 在每个舞台开头 hide / show'));
      out.push('# script.rpy 会在每个舞台开头 hide 所有 stagelab_ui_* screen，再 show 当前舞台的 screen；因此按钮只属于所在舞台。');
      if (stagePlan.multi) {
        out.push('# 多套 UI：优先按活动 UI（stagelab_active_ui_set：第一套默认 + 时间轴 UI 切换点）分发；活动 UI 为空时才按 condition（工程变量的表达式子集）备用；每个套件有独立按钮 screen，由舞台级分发 screen use。');
      }
    }
    const features = new Map(project.features.map((f) => [f.id, f]));
    const emitButtons = (buttons: UiButtonDef[]) => {
      for (const button of buttons) {
        const feature = features.get(button.featureId || '');
        if (!feature) continue;
        out.push(...buttonBlockLines(button, feature, annotations));
      }
    };
    for (const entry of stagePlan.entries) {
      if (!entry.multi) {
        const buttons = entry.screens[0]?.buttons ?? [];
        if (annotations) {
          out.push(markAnnotation(`screen ${entry.screenName} · 舞台「${entry.stage.name}」的 UI 按钮（${buttons.length} 个）`));
        }
        out.push(`screen ${entry.screenName}():`);
        out.push('    zorder 150');
        emitButtons(buttons);
        out.push('');
        continue;
      }
      for (const screen of entry.screens) {
        if (annotations) {
          out.push(markAnnotation(`screen ${screen.screenName} · 套件「${screen.set.name}」在舞台「${entry.stage.name}」的按钮（${screen.buttons.length} 个；由分发 screen 按条件 use）`));
        }
        out.push(`screen ${screen.screenName}():`);
        emitButtons(screen.buttons);
        out.push('');
      }
      if (annotations) {
        out.push(markAnnotation(`screen ${entry.screenName} · 舞台「${entry.stage.name}」的 UI 套件分发器（zorder 150）`));
        out.push('# 活动 UI（stagelab_active_ui_set）非空时只使用对应套件的按钮；活动套件没有按钮时该舞台不显示按钮。');
        out.push('# 活动 UI 尚未设置（游戏开始前）时回退到旧的条件分支：按 condition 依次匹配，最后回退默认套件。');
      }
      out.push(`screen ${entry.screenName}():`);
      out.push('    zorder 150');
      out.push('    if stagelab_active_ui_set:');
      entry.screens.forEach((screen, index) => {
        out.push(`        ${index === 0 ? 'if' : 'elif'} stagelab_active_ui_set == ${pyString(uiSetRuntimeKey(screen.set))}:`);
        out.push(`            use ${screen.screenName}`);
      });
      entry.branches.forEach((branch) => {
        out.push(`    elif ${branch.condition}:`);
        out.push(`        use ${branch.screenName}`);
      });
      if (entry.fallbackScreenName) {
        out.push('    else:');
        out.push(`        use ${entry.fallbackScreenName}`);
      }
      out.push('');
    }
  }

  return out.join('\n');
}

// ------------------------------------------------------------------------------------------------ 开场 / 菜单 / 多套 UI

function clampCoord(value: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

function hexWithAlpha(hex: string, opacity: number): string {
  const base = normalizeHexColor(hex, '#000000');
  const alpha = Math.round(Math.max(0, Math.min(1, Number(opacity) || 0)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${base}${alpha}`;
}

function isImageAsset(asset: Asset | undefined): asset is Asset {
  return !!asset && asset.kind !== 'bgm' && asset.kind !== 'sfx' && asset.kind !== 'voice';
}

function menuActionExpression(
  project: Project,
  kind: MenuKind,
  button: MenuButtonDef,
  featureMap: Map<string, FeatureDef>,
): string | null {
  let raw: string | null = null;
  switch (button.action) {
    case 'start':
      raw = 'Start()';
      break;
    case 'load':
      raw = 'ShowMenu("load")';
      break;
    case 'save':
      raw = 'ShowMenu("save")';
      break;
    case 'preferences':
      raw = 'ShowMenu("preferences")';
      break;
    case 'open_settings':
      if (kind === 'settings') return null;
      raw = 'Show("stagelab_menu_settings")';
      break;
    case 'close_menu':
      if (kind === 'main') return null;
      raw = `Hide(${pyString(menuDispatcherName(kind))})`;
      break;
    case 'main_menu':
      raw = 'MainMenu(confirm=True)';
      break;
    case 'quit':
      raw = 'Quit(confirm=True)';
      break;
    case 'pref_display_window':
      raw = 'Preference("display", "window")';
      break;
    case 'pref_display_fullscreen':
      raw = 'Preference("display", "fullscreen")';
      break;
    case 'pref_skip_seen':
      raw = 'Preference("skip", "seen")';
      break;
    case 'pref_skip_all':
      raw = 'Preference("skip", "all")';
      break;
    case 'pref_transitions_all':
      raw = 'Preference("transitions", "all")';
      break;
    case 'pref_transitions_none':
      raw = 'Preference("transitions", "none")';
      break;
    case 'feature': {
      const feature = featureMap.get(button.featureId || '');
      if (!feature || !featureTargetValid(feature)) return null;
      raw = featureActionExpression(feature);
      break;
    }
    case 'custom_screen':
    case 'custom_menu':
    case 'custom_jump': {
      const target = (button.target || '').trim();
      if (!RENPY_IDENT_RE.test(target)) return null;
      if (button.action === 'custom_menu') raw = `ShowMenu(${pyString(target)})`;
      else if (button.action === 'custom_jump') raw = `Jump(${pyString(target)})`;
      else raw = `Show(${pyString(target)})`;
      break;
    }
    default:
      return null;
  }
  if (!raw) return null;
  // main_menu is a native screen rather than a StageLab overlay, so don't hide it.
  // Settings/preference toggles keep the settings overlay open; everything that leaves the
  // overlay — including opening settings from the in-game/pause menu, which avoids stacking
  // two modal overlays above Ren'Py's native save/load/preferences screens — hides it first.
  const keepOpen = kind === 'main' || button.action === 'close_menu' || button.action.startsWith('pref_');
  if (keepOpen) return raw;
  return `[Hide(${pyString(menuDispatcherName(kind))}), ${raw}]`;
}

function menuButtonsWithActions(
  project: Project,
  set: UiSetDef,
  kind: MenuKind,
): Array<{ button: MenuButtonDef; action: string }> {
  const featureMap = new Map(project.features.map((f) => [f.id, f]));
  const screen = set.menus[kind];
  if (!screen) return [];
  const result: Array<{ button: MenuButtonDef; action: string }> = [];
  for (const button of screen.buttons) {
    const condition = (button.visibleCondition || '').trim();
    if (condition && !evaluateExpression(condition).ok) continue;
    const action = menuActionExpression(project, kind, button, featureMap);
    if (!action) continue;
    result.push({ button, action });
  }
  return result;
}

function menuButtonBlockLines(kind: MenuKind, button: MenuButtonDef, action: string, annotations: boolean): string[] {
  const { width, height } = clampButtonSize(button.width, button.height);
  const center = clampButtonCenter({ x: button.x, y: button.y, width, height });
  const stateFrames = buttonSvgFrameBorder(button);
  const defaults = UI_BUTTON_STYLE_DEFAULTS;
  const textColor = pyString(normalizeHexColor(button.textColor, defaults.textColor));
  const label = screenText(button.label || button.name || '按钮');
  const inner: string[] = [];
  if (annotations) {
    inner.push(`    ${markAnnotation(`菜单按钮「${button.label || button.name}」· ${kind} · 动作：${button.action} · 位置 (${Math.round(center.x * 1920)}, ${Math.round(center.y * 1080)}) · ${width}×${height}`)}`);
  }
  inner.push('    button:');
  inner.push(`        xpos ${fmt(center.x * 1920, 2)}`);
  inner.push(`        ypos ${fmt(center.y * 1080, 2)}`);
  inner.push('        xanchor 0.5');
  inner.push('        yanchor 0.5');
  inner.push(`        xysize (${width}, ${height})`);
  inner.push(`        background Frame(${pyString(buttonSvgAssetPath(button, 'idle'))}, ${stateFrames}, ${stateFrames})`);
  inner.push(`        hover_background Frame(${pyString(buttonSvgAssetPath(button, 'hover'))}, ${stateFrames}, ${stateFrames})`);
  inner.push('        padding (0, 0)');
  inner.push(`        action ${action}`);
  inner.push(`        text ${label}:`);
  inner.push('            xalign 0.5');
  inner.push('            yalign 0.5');
  inner.push(`            size ${Math.max(12, Math.min(72, Math.round(Number(button.fontSize) || defaults.fontSize)))}`);
  inner.push(`            color ${textColor}`);
  inner.push('            bold True');
  if (!(button.visibleCondition || '').trim()) return inner;
  return [`    if ${button.visibleCondition!.trim()}:`, ...inner.map((line) => (line ? `    ${line}` : line))];
}

function splashScreenName(index: number): string {
  return `stagelab_splash_logo_${index + 1}`;
}

function generateSplash(project: Project, annotations: boolean): string[] {
  const logos = project.opening.logos;
  if (!logos.length) {
    if (annotations) {
      return [
        '',
        '# 还没有开场工作室 Logo。在「开场与菜单」页添加 Logo 后，这里会生成 label splashscreen 与依次播放的 screen。',
        '# 未启用开场时不会改动目标工程原有的 splashscreen。',
        '',
      ];
    }
    return [];
  }
  const out: string[] = [];
  if (annotations) {
    out.push(markAnnotation('开场工作室 Logo · 生成 screen 与 label splashscreen（Ren\'Py 会在进入主菜单前自动调用 splashscreen）'));
    out.push('# 注意：如果目标工程已经定义 label splashscreen，请先删除或改名旧的 splashscreen，避免同名 label 冲突。');
  }
  logos.forEach((logo, index) => {
    const screenName = splashScreenName(index);
    const image = getAsset(project, logo.imageAssetId);
    const bg = normalizeHexColor(logo.backgroundColor, '#0b0a10');
    const textColor = normalizeHexColor(logo.textColor, '#f5efe2');
    if (annotations) {
      out.push(markAnnotation(`screen ${screenName} · 开场 Logo「${logo.name || `#${index + 1}`}」；展示 ${logoDuration(logo.duration)}s，可跳过：${logo.allowSkip ? '是' : '否'}`));
    }
    out.push(`screen ${screenName}():`);
    out.push(`    add Solid(${pyString(bg)})`);
    if (isImageAsset(image)) {
      out.push(`    add ${pyString(image.fileName)} xalign 0.5 yalign 0.38`);
    }
    if (logo.title.trim()) {
      out.push(`    text ${screenText(logo.title)} xalign 0.5 yalign 0.72 size 56 color ${pyString(textColor)} bold True`);
    }
    if (logo.subtitle.trim()) {
      out.push(`    text ${screenText(logo.subtitle)} xalign 0.5 yalign 0.81 size 22 color ${pyString(textColor)}`);
    }
    if (logo.allowSkip && logo.hintText.trim()) {
      out.push(`    text ${screenText(logo.hintText)} xalign 0.5 yalign 0.93 size 18 color "#ffffff99"`);
    }
    out.push('');
  });
  if (annotations) {
    out.push(markAnnotation(`label splashscreen · 依次播放 ${logos.length} 个开场 Logo；全部结束后返回 Ren'Py 主菜单流程（main_menu）`));
  }
  out.push('label splashscreen:');
  logos.forEach((logo, index) => {
    const screenName = splashScreenName(index);
    const fade = logoFade(logo.fade);
    const transition = fade > 0 ? ` with Dissolve(${fmt(fade, 2)})` : '';
    if (annotations) {
      out.push(`    ${markAnnotation(`第 ${index + 1} / ${logos.length} 个 Logo（${logo.name || ''}）；${logo.allowSkip ? '可点击跳过' : '不可跳过'}，${logoDuration(logo.duration)} 秒后自动继续`)}`);
    }
    out.push(`    show screen ${screenName}${transition}`);
    out.push(`    $ renpy.pause(${fmt(logoDuration(logo.duration), 2)}${logo.allowSkip ? '' : ', hard=True'})`);
    out.push(`    hide screen ${screenName}${transition}`);
    out.push('');
  });
  out.push('    return');
  out.push('');
  return out;
}

function generateMenus(project: Project, annotations: boolean): string[] {
  const out: string[] = [];
  const defaultSet = project.uiSets[0];
  if (!defaultSet) return out;
  const multiUi = project.uiSets.length > 1;
  const branches = orderedConditionalUiSets(project).filter(({ condition }) => evaluateExpression(condition).ok);
  if (annotations) {
    out.push(
      markAnnotation(
        multiUi
          ? '菜单界面 · 每个 UI 套件各有 4 个 screen；入口优先使用活动 UI（默认 / 时间轴切换点），未设置时按 condition 选择（默认套件兜底）'
          : '菜单界面 · 每个 UI 套件各有 4 个 screen；由同名入口 screen 按 condition 依次选择（默认套件兜底）',
      ),
    );
    out.push('# 入口：main_menu 覆盖 Ren\'Py 开始菜单；stagelab_menu_settings / ingame / pause 通过 Show("...") 打开。');
    out.push('# 浮层菜单为 modal True（进行中 / 暂停 zorder 220，设置 zorder 230）；close_menu 为 Hide("入口 screen")；从进行中 / 暂停菜单打开设置会先隐藏当前菜单。');
  }
  for (const set of project.uiSets) {
    for (const kind of ['main', 'settings', 'ingame', 'pause'] as MenuKind[]) {
      const menu = set.menus[kind];
      if (!menu) continue;
      const screenName = menuSetScreenName(set.slug, kind);
      const bg = normalizeHexColor(menu.backgroundColor, '#101522');
      const bgAsset = getAsset(project, menu.backgroundAssetId);
      const titleSize = menuTitleSize(menu.titleSize, kind === 'main' ? 68 : 48);
      const subtitleSize = menuSubtitleSize(menu.subtitleSize, kind === 'main' ? 22 : 18);
      if (annotations) {
        out.push(markAnnotation(`screen ${screenName} · 套件「${set.name}」· ${kind} 菜单（${menu.buttons.length} 个按钮）`));
      }
      out.push(`screen ${screenName}():`);
      out.push(`    add Solid(${pyString(bg)})`);
      if (isImageAsset(bgAsset)) {
        out.push(`    add ${pyString(bgAsset.fileName)} xalign 0.5 yalign 0.5`);
      }
      const overlayOpacity = Math.max(0, Math.min(1, Number(menu.overlayOpacity) || 0));
      if (overlayOpacity > 0.005) {
        out.push(`    add Solid(${pyString(hexWithAlpha(menu.overlayColor, overlayOpacity))})`);
      }
      if (menu.title.trim()) {
        out.push(`    text ${screenText(menu.title)} xpos ${fmt(clampCoord(menu.titleX, 0.5) * 1920, 2)} ypos ${fmt(clampCoord(menu.titleY, 0.2) * 1080, 2)} xanchor 0.5 yanchor 0.5 size ${titleSize} color ${pyString(normalizeHexColor(menu.titleColor, '#fff6e9'))} bold True`);
      }
      if (menu.subtitle.trim()) {
        out.push(`    text ${screenText(menu.subtitle)} xpos ${fmt(clampCoord(menu.subtitleX, 0.5) * 1920, 2)} ypos ${fmt(clampCoord(menu.subtitleY, 0.3) * 1080, 2)} xanchor 0.5 yanchor 0.5 size ${subtitleSize} color ${pyString(normalizeHexColor(menu.subtitleColor, '#e0b98a'))}`);
      }
      for (const { button, action } of menuButtonsWithActions(project, set, kind)) {
        out.push(...menuButtonBlockLines(kind, button, action, annotations));
      }
      out.push('');
    }
  }
  for (const kind of ['main', 'settings', 'ingame', 'pause'] as MenuKind[]) {
    const dispatcher = menuDispatcherName(kind);
    if (annotations) {
      out.push(
        markAnnotation(
          multiUi
            ? `screen ${dispatcher} · ${kind} 菜单入口；优先使用活动 UI（默认 / 时间轴切换点），未设置活动 UI 时按 condition 选择（默认套件「${defaultSet.name}」兜底）`
            : `screen ${dispatcher} · ${kind} 菜单入口；按 UI 套件 condition 依次选择（默认套件「${defaultSet.name}」兜底）`,
        ),
      );
    }
    out.push(`screen ${dispatcher}():`);
    if (kind === 'main') {
      out.push('    tag menu');
    } else {
      out.push('    modal True');
      // Settings keeps a slightly higher zorder so it is easy to distinguish from the other overlays.
      out.push(`    zorder ${kind === 'settings' ? '230' : '220'}`);
      // Escape / right-click closes this StageLab overlay instead of opening Ren'Py's native game menu.
      out.push(`    key "game_menu" action Hide(${pyString(dispatcher)})`);
    }
    if (multiUi) {
      out.push('    if stagelab_active_ui_set:');
      project.uiSets.forEach((set, index) => {
        out.push(`        ${index === 0 ? 'if' : 'elif'} stagelab_active_ui_set == ${pyString(uiSetRuntimeKey(set))}:`);
        out.push(`            use ${menuSetScreenName(set.slug, kind)}`);
      });
      branches.forEach(({ set, condition }) => {
        out.push(`    elif ${condition}:`);
        out.push(`        use ${menuSetScreenName(set.slug, kind)}`);
      });
      out.push('    else:');
      out.push(`        use ${menuSetScreenName(defaultSet.slug, kind)}`);
    } else if (branches.length) {
      branches.forEach(({ set, condition }, index) => {
        out.push(`    ${index === 0 ? 'if' : 'elif'} ${condition}:`);
        out.push(`        use ${menuSetScreenName(set.slug, kind)}`);
      });
      out.push('    else:');
      out.push(`        use ${menuSetScreenName(defaultSet.slug, kind)}`);
    } else {
      out.push(`    use ${menuSetScreenName(defaultSet.slug, kind)}`);
    }
    out.push('');
  }
  return out;
}

// ------------------------------------------------------------------------------------------------
// 对话 / NVL 界面：按 UI 套件生成 say / nvl 内容 screen、ATL 放置与缩放、快捷按钮
// ------------------------------------------------------------------------------------------------

function dialoguePanelBackgroundExpression(
  project: Project,
  set: UiSetDef,
  mode: DialogueUiMode,
  part: 'window' | 'namebox',
  panel: DialogueUiPanelDef,
): string {
  const image = dialoguePanelBackgroundImage(panel, getAsset(project, panel.backgroundAssetId));
  if (image.kind === 'image') {
    return `Frame(${pyString(image.fileName)}, ${image.slice}, ${image.slice})`;
  }
  const border = dialoguePanelFrameBorder(panel);
  return `Frame(${pyString(dialoguePanelSvgAssetPath(mode, set.slug, part))}, ${border}, ${border})`;
}

function dialoguePanelTransformLines(
  mode: DialogueUiMode,
  set: UiSetDef,
  part: 'window' | 'namebox',
  panel: DialogueUiPanelDef,
  annotations: boolean,
): string[] {
  const out: string[] = [];
  if (annotations) {
    out.push(markAnnotation(`transform ${dialogueTransformName(mode, set.slug, part)} · 套件「${set.name}」${part === 'namebox' ? '名牌' : mode === 'adv' ? '对话框' : 'NVL 窗口'}的默认放置与缩放`));
  }
  out.push(`transform ${dialogueTransformName(mode, set.slug, part)}:`);
  out.push(`    xpos ${fmt(panel.x * 1920, 2)}`);
  out.push(`    ypos ${fmt(panel.y * 1080, 2)}`);
  out.push('    xanchor 0.5');
  out.push('    yanchor 0.5');
  out.push(`    zoom ${fmt(panel.scale, 3)}`);
  return out;
}

function dialogueQuickButtonLines(
  mode: DialogueUiMode,
  set: UiSetDef,
  button: DialogueUiButtonDef,
  annotations: boolean,
): string[] {
  const out: string[] = [];
  const width = Math.round(button.width);
  const height = Math.round(button.height);
  const border = dialogueButtonFrameBorder(button, width, height);
  const x = fmt(button.x * 1920, 2);
  const y = fmt(button.y * 1080, 2);
  const label = button.label.trim() || '按钮';
  if (annotations) {
    out.push(`    ${markAnnotation(`快捷按钮「${commentText(label)}」· 动作 ${dialogueQuickActionExpression(button.action)} · 位置 (${Math.round(button.x * 100)}%, ${Math.round(button.y * 100)}%) · ${width}×${height}`)}`);
  }
  out.push('    button:');
  out.push(`        xpos ${x}`);
  out.push(`        ypos ${y}`);
  out.push('        xanchor 0.5');
  out.push('        yanchor 0.5');
  out.push(`        xysize (${width}, ${height})`);
  out.push(`        background Frame(${pyString(dialogueButtonSvgAssetPath(mode, set.slug, button.id, 'idle'))}, ${border}, ${border})`);
  out.push(`        hover_background Frame(${pyString(dialogueButtonSvgAssetPath(mode, set.slug, button.id, 'hover'))}, ${border}, ${border})`);
  out.push(`        action ${dialogueQuickActionExpression(button.action)}`);
  out.push(`        text ${screenText(label)}:`);
  out.push('            xalign 0.5');
  out.push('            yalign 0.5');
  out.push(`            size ${Math.round(Math.max(8, Math.min(72, button.fontSize)))}`);
  out.push(`            color ${pyString(normalizeHexColor(button.textColor, '#f7f1e6'))}`);
  return out;
}

function dialogueWindowBlockLines(
  project: Project,
  set: UiSetDef,
  mode: DialogueUiMode,
  panel: DialogueUiPanelDef,
  annotations: boolean,
): string[] {
  const border = dialoguePanelFrameBorder(panel);
  const xysize = `(${Math.round(panel.width)}, ${Math.round(panel.height)})`;
  return [
    `    window:`,
    '        id "window"',
    `        at ${dialogueTransformName(mode, set.slug, 'window')}`,
    `        xysize ${xysize}`,
    `        background ${dialoguePanelBackgroundExpression(project, set, mode, 'window', panel)}`,
    `        padding (${Math.round(panel.padding)}, ${Math.round(panel.padding)}, ${Math.round(panel.padding)}, ${Math.round(panel.padding)})`,
    mode === 'adv' ? '        text what id "what":\n            yalign 0.5' : '',
  ].filter((line) => line !== '');
}

function generateDialogueSetScreens(
  project: Project,
  set: UiSetDef,
  mode: DialogueUiMode,
  annotations: boolean,
): string[] {
  const out: string[] = [];
  const config = mode === 'adv' ? set.dialogue : set.nvl;
  const screenName = dialogueScreenName(mode, set.slug);
  out.push(...dialoguePanelTransformLines(mode, set, 'window', config.window, annotations));
  if (mode === 'adv' && set.dialogue.namebox.enabled) {
    out.push(...dialoguePanelTransformLines(mode, set, 'namebox', set.dialogue.namebox, annotations));
  }
  out.push('');
  if (annotations) out.push(markAnnotation(`screen ${screenName} · UI 套件「${set.name}」${mode === 'adv' ? 'ADV 对话框' : 'NVL 文字页'}`));
  if (mode === 'adv') {
    out.push(`screen ${screenName}(who, what):`);
    out.push('    style_prefix "say"');
    out.push(...dialogueWindowBlockLines(project, set, 'adv', config.window, annotations));
    if (set.dialogue.namebox.enabled) {
      const namebox = set.dialogue.namebox;
      out.push('    if who is not None:');
      out.push('        window:');
      out.push('            id "namebox"');
      out.push('            style "namebox"');
      out.push(`            at ${dialogueTransformName('adv', set.slug, 'namebox')}`);
      out.push(`            xysize (${Math.round(namebox.width)}, ${Math.round(namebox.height)})`);
      out.push(`            background ${dialoguePanelBackgroundExpression(project, set, 'adv', 'namebox', namebox)}`);
      out.push('            padding (0, 0, 0, 0)');
      out.push('            text who id "who":');
      out.push('                xalign 0.5');
      out.push('                yalign 0.5');
    }
    out.push('    if not renpy.variant("small"):');
    out.push('        add SideImage() xalign 0.0 yalign 1.0');
    for (const button of set.dialogue.buttons) {
      out.push(...dialogueQuickButtonLines('adv', set, button, annotations));
    }
  } else {
    out.push(`screen ${screenName}(dialogue, items=None):`);
    out.push('    style_prefix "nvl"');
    out.push(...dialogueWindowBlockLines(project, set, 'nvl', config.window, annotations));
    out.push('        vbox:');
    out.push('            id "vbox"');
    out.push(`            spacing ${Math.round(set.nvl.lineSpacing)}`);
    out.push('            for d in dialogue:');
    out.push('                window:');
    out.push('                    id d.window_id');
    out.push('                    style "default"');
    out.push('                    background None');
    out.push('                    padding (0, 0, 0, 0)');
    out.push('                    xfill True');
    out.push('                    fixed:');
    out.push('                        yfit True');
    out.push('                        if d.who is not None:');
    out.push('                            text d.who:');
    out.push('                                id d.who_id');
    out.push('                        text d.what:');
    out.push('                            id d.what_id');
    out.push('            if items:');
    out.push('                vbox:');
    out.push('                    id "nvl_items"');
    out.push('                    for i in items:');
    out.push('                        textbutton i.caption action i.action');
    for (const button of set.nvl.buttons) {
      out.push(...dialogueQuickButtonLines('nvl', set, button, annotations));
    }
  }
  out.push('');
  return out;
}

function generateDialogueUi(project: Project, annotations: boolean): string[] {
  if (!project.dialogueUi?.enabled || !project.uiSets.length) return [];
  const out: string[] = [];
  out.push('');
  out.push(HEADER_RULE);
  if (annotations) out.push(markAnnotation('对话 / NVL 界面 · UI 套件专属的自定义 say / nvl screen'));
  out.push('# 启用「对话界面」后，本段会覆盖 Ren\'Py 默认的 say / nvl screen，并按活动 UI 套件选择对应版式。');
  out.push('# 快捷按钮嵌入 say / nvl screen；空 quick_menu 覆盖目标工程默认快捷菜单，避免与自定义按钮重复。');
  for (const set of project.uiSets) {
    out.push(...generateDialogueSetScreens(project, set, 'adv', annotations));
    out.push(...generateDialogueSetScreens(project, set, 'nvl', annotations));
  }
  const first = project.uiSets[0];
  const multi = project.uiSets.length > 1;
  for (const mode of ['adv', 'nvl'] as DialogueUiMode[]) {
    const dispatcher = dialogueDispatcherName(mode);
    const args = mode === 'adv' ? 'who, what' : 'dialogue, items';
    if (annotations) out.push(markAnnotation(`screen ${dispatcher} · Ren'Py 原生${mode === 'adv' ? ' ADV 对话' : ' NVL 文字页'}入口；按活动 UI 套件选择`));
    out.push(`screen ${dispatcher}(${mode === 'adv' ? 'who, what' : 'dialogue, items=None'}):`);
    if (!multi) {
      out.push(`    use ${dialogueScreenName(mode, first.slug)}(${args})`);
    } else {
      const nonDefault = project.uiSets.slice(1);
      nonDefault.forEach((set, index) => {
        out.push(`    ${index === 0 ? 'if' : 'elif'} stagelab_active_ui_set == ${pyString(uiSetRuntimeKey(set))}:`);
        out.push(`        use ${dialogueScreenName(mode, set.slug)}(${args})`);
      });
      out.push('    else:');
      out.push(`        use ${dialogueScreenName(mode, first.slug)}(${args})`);
    }
    out.push('');
  }
  if (annotations) out.push(markAnnotation('screen quick_menu · 自定义快捷按钮已包含在 say / nvl 中，此空 screen 用于抑制目标工程默认快捷菜单'));
  out.push('screen quick_menu():');
  out.push('    pass');
  out.push('');
  return out;
}

/**
 * 生成 stage_frontend.rpy：开场工作室 Logo、四类菜单 screen（按 UI 套件分套 + 活动 UI / 备用条件分发）。
 * 台词侧不需要改动；舞台按钮的套件分发仍在 stage_ui.rpy。
 */
function generateFrontend(project: Project, annotations: boolean): string {
  const out: string[] = [];
  const extra =
    project.uiSets.length > 1
      ? '开场 Logo 使用 label splashscreen；四类菜单各自生成 screen，main_menu 覆盖开始菜单；UI 套件优先使用活动 UI（stagelab_active_ui_set），未设置时回退到 condition（工程变量表达式）与默认套件；启用对话界面时另生成按套件分发的 say / nvl screen。'
      : '开场 Logo 使用 label splashscreen；四类菜单各自生成 screen，main_menu 覆盖开始菜单；UI 套件按 condition（工程变量表达式）依次选择，默认套件兜底；启用对话界面时另生成按套件分发的 say / nvl screen。';
  out.push(...fileHeader('stage_frontend.rpy（开场 · 菜单 · 多套 UI）', project, annotations, extra));
  out.push('');
  out.push(...generateSplash(project, annotations));
  out.push(...generateMenus(project, annotations));
  out.push(...generateDialogueUi(project, annotations));
  return out.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}

/** 导出时需要写入的菜单 / 对话界面 SVG 背景，路径相对于 game/。 */
export function getGeneratedFrontendAssets(project: Project): Array<{ path: string; content: string }> {
  const assets: Array<{ path: string; content: string }> = [];
  for (const set of project.uiSets) {
    for (const kind of ['main', 'settings', 'ingame', 'pause'] as MenuKind[]) {
      for (const { button } of menuButtonsWithActions(project, set, kind)) {
        assets.push({ path: buttonSvgAssetPath(button, 'idle'), content: buttonSvg(button, 'idle') });
        assets.push({ path: buttonSvgAssetPath(button, 'hover'), content: buttonSvg(button, 'hover') });
      }
    }
    if (project.dialogueUi?.enabled) {
      for (const mode of ['adv', 'nvl'] as DialogueUiMode[]) {
        const config = mode === 'adv' ? set.dialogue : set.nvl;
        const windowBackground = dialoguePanelBackgroundImage(
          config.window,
          getAsset(project, config.window.backgroundAssetId),
        );
        if (windowBackground.kind === 'svg') {
          assets.push({
            path: dialoguePanelSvgAssetPath(mode, set.slug, 'window'),
            content: dialoguePanelSvg(config.window),
          });
        }
        if (mode === 'adv' && set.dialogue.namebox.enabled) {
          const nameboxBackground = dialoguePanelBackgroundImage(
            set.dialogue.namebox,
            getAsset(project, set.dialogue.namebox.backgroundAssetId),
          );
          if (nameboxBackground.kind === 'svg') {
            assets.push({
              path: dialoguePanelSvgAssetPath(mode, set.slug, 'namebox'),
              content: dialoguePanelSvg(set.dialogue.namebox),
            });
          }
        }
        for (const button of config.buttons) {
          assets.push({
            path: dialogueButtonSvgAssetPath(mode, set.slug, button.id, 'idle'),
            content: dialogueButtonSvg(button, 'idle'),
          });
          assets.push({
            path: dialogueButtonSvgAssetPath(mode, set.slug, button.id, 'hover'),
            content: dialogueButtonSvg(button, 'hover'),
          });
        }
      }
    }
  }
  return assets;
}

/** 导出时需要写入的生成按钮背景（idle / hover SVG），路径相对于 game/。 */
export function getGeneratedUiAssets(project: Project): Array<{ path: string; content: string }> {
  const assets: Array<{ path: string; content: string }> = [];
  for (const button of validUiButtons(project)) {
    assets.push({ path: buttonSvgAssetPath(button, 'idle'), content: buttonSvg(button, 'idle') });
    assets.push({ path: buttonSvgAssetPath(button, 'hover'), content: buttonSvg(button, 'hover') });
  }
  return assets;
}

function compileStage(stage: Stage, project: Project, isStart: boolean, annotations: boolean): string[] {
  const out: string[] = [];
  const label = labelOfStage(stage);
  const uiScreens = generatedStageUiScreens(project);
  const currentUiScreen = uiScreens.find((s) => s.stage.id === stage.id);
  out.push('');
  out.push(HEADER_RULE);
  out.push(`# 舞台：${stage.name}  ·  Ren'Py label: ${label}`);
  if (stage.description) out.push(`# 说明：${commentText(stage.description)}`);
  out.push(HEADER_RULE);
  out.push(`label ${label}:`);
  if (isStart && annotations) out.push('    # 起始舞台入口。');
  const bg = getAsset(project, stage.backgroundAssetId);
  const hasUiOverlays = project.stages.some((s) => s.events.some((e) => e.type === 'sprite' && e.layer === 'ui'));
  if (hasUiOverlays) {
    if (annotations) {
      out.push(`    ${markAnnotation('Python 等价语句 · 清空自定义 ui 图层：舞台切换时移除上一舞台可能残留的 UI 叠加图')}`);
      out.push('    # 因为 scene 只清空 master 图层，所以 UI 图层用 renpy.scene("ui") 单独清理，避免地点标签 / 章节卡串场。');
    }
    out.push(`    $ renpy.scene("ui")${annotations ? inlineAnnotation('renpy.scene 的 Python 等价用法 · 清空 ui 图层') : ''}`);
  }
  if (bg) {
    const backgroundPresetClause = positionPresetAtClause(bg.positionPreset);
    if (annotations) {
      out.push(`    ${markAnnotation(`scene · 清空 master 图层并显示舞台主背景「${bg.name}」${backgroundPresetClause ? `（素材使用 Ren'Py 内建位置预设${backgroundPresetClause}）` : ''}`)}`);
      out.push('    # 关键词：scene expression ... as stage_bg —— 背景置于 master 图层最底层，之后的立绘以 show 叠加。');
    }
    out.push(`    scene expression ${pyString(bg.fileName)} as stage_bg${backgroundPresetClause}${annotations ? inlineAnnotation(`scene 原生功能：${bg.fileName} 作为舞台背景显示在 master 图层` ) : ''}`);
    if (stage.transition && stage.transition !== 'none') {
      out.push(`    with ${transitionExpr(stage.transition)}${annotations ? inlineAnnotation(`开场转场 ${stage.transition}`) : ''}`);
    }
  } else {
    if (annotations) {
      out.push(`    ${markAnnotation('scene · 该舞台尚未设置背景，scene 会清空 master 图层')}`);
    }
    out.push(`    scene${annotations ? inlineAnnotation('scene 原生功能：清空 master 图层') : ''}`);
  }

  if (uiScreens.length) {
    if (annotations) {
      out.push(`    ${markAnnotation('screens 层 UI 按钮 · 先隐藏所有 StageLab UI 按钮 screen，再显示当前舞台的按钮 screen（按钮只在所属舞台显示）')}`);
    }
    for (const s of uiScreens) {
      out.push(`    hide screen ${s.screenName}${annotations ? inlineAnnotation('隐藏上一舞台可能显示的按钮 screen（未显示时为空操作）') : ''}`);
    }
    if (currentUiScreen) {
      out.push(`    show screen ${currentUiScreen.screenName}${annotations ? inlineAnnotation(`显示舞台「${stage.name}」的 UI 按钮（screens 层 zorder 150，点击由绑定功能决定）`) : ''}`);
    }
  }

  const events = sortedEvents(stage);
  let lastType = '';
  for (const e of events) {
    // 在文本事件之间留出空行，便于阅读
    if (lastType && ['dialogue', 'nvl', 'choice'].includes(e.type) && !['sprite', 'hide', 'background'].includes(lastType)) {
      out.push('');
    }
    const block = compileEvent(e, project, annotations);
    for (const ln of block) out.push(ln ? `    ${ln}` : '');
    lastType = e.type;
  }

  if (events.length === 0 && annotations) {
    out.push('    # 这个舞台还没有事件。在编辑器中加入对白、立绘或音效后，这里会自动补全对应语句。');
  }

  out.push('');
  const next = getStage(project, stage.nextStageId);
  if (next) {
    if (annotations) out.push(`    ${markAnnotation(`jump · 舞台结束，进入下一舞台「${next.name}」`)}`);
    out.push(`    jump ${labelOfStage(next)}${annotations ? inlineAnnotation(`jump 原生语句 → ${labelOfStage(next)}`) : ''}`);
  } else {
    if (currentUiScreen) {
      out.push(`    hide screen ${currentUiScreen.screenName}${annotations ? inlineAnnotation('结束本舞台前隐藏舞台 UI 按钮 screen') : ''}`);
    }
    if (annotations) out.push(`    ${markAnnotation('return · 本舞台没有默认后继舞台，结束并返回主菜单（分支由 menu 内的 jump 负责）')}`);
    out.push(`    return${annotations ? inlineAnnotation('return 原生语句 · 结束当前流程') : ''}`);
  }
  return out;
}

function fileHeader(title: string, project: Project, annotations: boolean, extra?: string): string[] {
  if (!annotations) return [];
  return [
    HEADER_RULE,
    `# Ren'Py StageLab · 自动生成文件：${title}`,
    `# 工程：${project.name}${project.subtitle ? ' / ' + project.subtitle : ''}`,
    `# 注释规范：${RENPY_NOTE_TAG} | 语句类型] 作用说明`,
    '# 示例：show expression "123.jpg" as img_123   # [Ren\'Py原生功能 | show] 123.jpg 将显示在图层上层',
    ...(extra ? [`# ${extra}`] : []),
    HEADER_RULE,
  ];
}

function generateScript(project: Project, annotations: boolean): string {
  const out: string[] = [];
  out.push(...fileHeader('script.rpy（舞台主脚本）', project, annotations,
    '时间轴按 start 升序线性化为 Ren\'Py 语句。NVL 段落通过 NVL 角色与 nvl show/hide/clear 原生功能与 ADV 混排。'));
  out.push('');
  if (annotations) {
    out.push(markAnnotation('label start · 游戏入口，前往工程设定的起始舞台；若嵌入已有工程，请把 jump 合并到你的 start 中'));
  }
  out.push('label start:');
  const startUiSet = project.uiSets[0];
  if (usesUiSwitchingState(project) && startUiSet) {
    if (annotations) {
      out.push(`    ${markAnnotation(`默认 UI 套件 · 新游戏开始时使用「${startUiSet.name}」；之后由时间轴上的 UI 切换点改变并持续生效`)}`);
    }
    out.push(
      `    $ stagelab_active_ui_set = ${pyString(uiSetRuntimeKey(startUiSet))}` +
        (annotations ? inlineAnnotation('默认 UI：第一套 UI 套件；时间轴切换点会改写此变量') : ''),
    );
  }
  const startStage = getStage(project, project.startStageId) || project.stages[0];
  if (startStage) {
    out.push(`    jump ${labelOfStage(startStage)}${annotations ? inlineAnnotation(`起始舞台 → ${labelOfStage(startStage)}（${startStage.name}）`) : ''}`);
  } else {
    out.push('    return' + (annotations ? inlineAnnotation('没有舞台时直接返回') : ''));
  }
  for (const stage of project.stages) {
    out.push(...compileStage(stage, project, stage.id === startStage?.id, annotations));
  }
  out.push('');
  return out.join('\n');
}

function generateCharacters(project: Project, annotations: boolean): string {
  const out: string[] = [];
  out.push(...fileHeader('stage_characters.rpy（角色声明）', project, annotations,
    'ADV 与 NVL 角色分别声明；NVL 角色使用 Ren\'Py 原生 Character(kind=nvl)。'));
  out.push('');
  if (annotations) {
    out.push('# 用法：普通对白使用 akari / me / shizuku 等 ADV 角色；NVL 段落使用带 _nvl 后缀的角色。');
    out.push('# 示例：define shizuku_nvl = Character("雫", kind=nvl, color="#8ed8ff")');
    out.push('#       然后 script.rpy 中：nvl show dissolve → shizuku_nvl "……" → nvl clear → nvl hide dissolve');
    out.push('# 字体：在「字体与排版」中为 ADV / NVL 分配 TTF / OTF 字体素材；角色独立字体以 who_font / what_font 覆盖。');
    out.push('');
  }
  const fontPathOf = (fontId: string | null | undefined): string | undefined => {
    const asset = getFontAsset(project, fontId);
    return isSupportedFontAsset(asset) ? asset.fileName : undefined;
  };
  const seen = new Set<string>();
  for (const c of project.characters) {
    if (!c.id || seen.has(c.id)) continue;
    seen.add(c.id);
    const name = c.displayName?.trim() || c.id;
    const ownFont = fontPathOf(c.fontId);
    if (c.isNarrator) {
      const customNarrator = !!c.textColor || !!ownFont;
      if (customNarrator) {
        const parts: string[] = [];
        if (c.textColor) parts.push(`what_color=${pyString(c.textColor)}`);
        if (c.kind === 'nvl') parts.push('kind=nvl');
        if (ownFont) {
          parts.push(`who_font=${pyString(ownFont)}`);
          parts.push(`what_font=${pyString(ownFont)}`);
        }
        out.push(
          `define ${c.id} = Character(None, ${parts.join(', ')})` +
            (annotations ? inlineAnnotation(`旁白角色（${c.kind === 'nvl' ? 'NVL' : 'ADV'}）自定义字体 / 文本颜色`) : ''),
        );
        continue;
      }
      if (c.kind === 'nvl') {
        out.push(`define ${c.id} = nvl_narrator${annotations ? inlineAnnotation('Ren\'Py 内置 nvl_narrator：NVL 旁白') : ''}`);
      } else if (c.id !== 'narrator') {
        out.push(`define ${c.id} = narrator${annotations ? inlineAnnotation('使用 Ren\'Py 原生 narrator 作为 ADV 旁白') : ''}`);
      } else if (annotations) {
        out.push('# narrator 由 Ren\'Py 内置提供，无需重复定义；这里保持原生 ADV 旁白。');
      }
      continue;
    }
    const parts = [pyString(name)];
    if (c.color) parts.push(`color=${pyString(c.color)}`);
    if (c.textColor) parts.push(`what_color=${pyString(c.textColor)}`);
    if (c.kind === 'nvl') parts.push('kind=nvl');
    if (ownFont) {
      parts.push(`who_font=${pyString(ownFont)}`);
      parts.push(`what_font=${pyString(ownFont)}`);
    }
    out.push(`define ${c.id} = Character(${parts.join(', ')})${annotations ? inlineAnnotation(`Character 原生声明 · ${c.kind === 'nvl' ? 'NVL 角色' : 'ADV 角色'} · ${name}`) : ''}`);
  }

  const typography = getTypography(project);
  const advFont = fontPathOf(typography.advFontId);
  const nvlFont = fontPathOf(typography.nvlFontId);
  if (advFont || nvlFont) {
    if (annotations) {
      out.push('');
      out.push(markAnnotation('全局对话字体：ADV（常规舞台）与 NVL（全屏文字页）可分别使用不同字体素材'));
    }
    if (advFont) {
      if (annotations) out.push('# ADV（常规舞台）：说话者姓名 style say_label，对白正文 style say_dialogue');
      out.push('style say_dialogue:');
      out.push(`    font ${pyString(advFont)}`);
      out.push('style say_label:');
      out.push(`    font ${pyString(advFont)}`);
    }
    if (nvlFont) {
      if (annotations) out.push('# NVL（全屏文字页）：说话者 / 正文 / 内心独白使用 nvl_* 样式');
      out.push('style nvl_dialogue:');
      out.push(`    font ${pyString(nvlFont)}`);
      out.push('style nvl_label:');
      out.push(`    font ${pyString(nvlFont)}`);
      out.push('style nvl_thought:');
      out.push(`    font ${pyString(nvlFont)}`);
    }
  }
  out.push('');
  return out.join('\n');
}

function generateVariables(project: Project, annotations: boolean): string {
  const out: string[] = [];
  out.push(...fileHeader('stage_variables.rpy（变量）', project, annotations,
    '使用 default 语句声明变量，会自动参与存档与 rollback；变量管理器中的初值写入这里。'));
  out.push('');
  for (const v of project.variables) {
    const range = typeof v.min === 'number' || typeof v.max === 'number'
      ? ` · 范围 ${v.min ?? '-∞'}..${v.max ?? '+∞'}`
      : '';
    if (annotations) {
      const label = v.category === 'route' ? '路线' : v.category === 'affection' ? '好感度' : v.category === 'flag' ? '标记' : '资源';
      out.push(`# [${label}] ${commentText(v.description || v.name)}${range}`);
    }
    out.push(`default ${v.name} = ${pyInitial(v)}${annotations ? inlineAnnotation(`default 原生语句 · ${v.type} 类型`) : ''}`);
  }
  if (project.variables.length === 0 && annotations) {
    out.push('# 还没有变量。在「变量」页添加路线、好感度或剧情标记后，这里会自动生成。');
  }
  out.push('');
  return out.join('\n');
}

function generateTransforms(project: Project, annotations: boolean): string {
  const out: string[] = [];
  out.push(...fileHeader('stage_transforms.rpy（演出变换）', project, annotations,
    'ATL 变换函数：配合 camera 语句完成镜头震动、推拉与模糊；由 stage_effects.rpy 中的 screen 配合实现闪白与黑边。'));
  out.push('');
  if (annotations) {
    out.push(markAnnotation('transform fx_shake(duration, strength) · 镜头震动：camera at fx_shake(...) 调用'));
  }
  out.push('transform fx_shake(duration=0.45, strength=16.0):');
  out.push('    xoffset 0 yoffset 0');
  out.push('    linear (duration * 0.12) xoffset strength yoffset (-strength * 0.35)');
  out.push('    linear (duration * 0.24) xoffset (-strength) yoffset (strength * 0.3)');
  out.push('    linear (duration * 0.28) xoffset (strength * 0.65) yoffset (-strength * 0.22)');
  out.push('    linear (duration * 0.24) xoffset (-strength * 0.35) yoffset (strength * 0.12)');
  out.push('    linear (duration * 0.12) xoffset 0 yoffset 0');
  out.push('');
  if (annotations) {
    out.push(markAnnotation('transform fx_zoom(duration, strength) · 镜头推近后回落：strength 为缩放增量（如 0.05 表示 105%）'));
  }
  out.push('transform fx_zoom(duration=1.0, strength=0.05):');
  out.push('    xalign 0.5 yalign 0.5');
  out.push('    zoom 1.0');
  out.push('    linear (duration * 0.45) zoom (1.0 + strength)');
  out.push('    linear (duration * 0.55) zoom 1.0');
  out.push('');
  if (annotations) {
    out.push(markAnnotation('transform fx_blur(duration, strength) · 镜头模糊（单位：像素）'));
  }
  out.push('transform fx_blur(duration=0.7, strength=8.0):');
  out.push('    blur 0.0');
  out.push('    linear (duration * 0.35) blur strength');
  out.push('    linear (duration * 0.65) blur 0.0');
  out.push('');
  if (annotations) {
    out.push('# 常用法：');
    out.push('#   camera at fx_zoom(1.2, 0.06)');
    out.push('#   camera at fx_shake(0.45, 14.0)');
    out.push('#   camera at fx_blur(0.8, 10.0)');
  }
  out.push('');
  return out.join('\n');
}

function generateEffects(project: Project, annotations: boolean): string {
  const out: string[] = [];
  out.push(...fileHeader('stage_effects.rpy（舞台特效与图层）', project, annotations,
    '注册 UI 图层并定义闪白 / 电影黑边 screen。依赖 stage_transforms.rpy 中的 ATL 变换。'));
  out.push('');
  out.push('init python:');
  if (annotations) {
    out.push(`    ${markAnnotation('renpy.add_layer("ui", above="master") · 为 UI 叠加图注册专用图层，位于 master 之上')}`);
    out.push('    # 舞台的立绘在 master 图层（show）；UI 叠加图在 ui 图层（onlayer ui），因此 scene 清空 master 时 UI 不会被顺带清除。');
  }
  out.push('    renpy.add_layer("ui", above="master")');
  out.push('');
  if (annotations) {
    out.push(markAnnotation('transform fx_flash_alpha · 闪白透明度动画：从 peak 线性淡出到 0'));
  }
  out.push('transform fx_flash_alpha(duration=0.4, peak=0.8):');
  out.push('    alpha peak');
  out.push('    linear duration alpha 0.0');
  out.push('');
  if (annotations) {
    out.push(markAnnotation('screen fx_flash · 全屏闪白；timer 到点后自动 Hide("fx_flash")'));
  }
  out.push('screen fx_flash(duration=0.4, peak=0.8, color="#ffffff"):');
  out.push('    add Solid(color) at fx_flash_alpha(duration, peak)');
  out.push('    timer duration action Hide("fx_flash")');
  out.push('');
  if (annotations) {
    out.push(markAnnotation('transform fx_bar_fade · 电影黑边淡入、停留、淡出（总时长 = duration）'));
  }
  out.push('transform fx_bar_fade(duration=2.0):');
  out.push('    alpha 0.0');
  out.push('    linear 0.25 alpha 1.0');
  out.push('    linear (duration - 0.7) alpha 1.0');
  out.push('    linear 0.45 alpha 0.0');
  out.push('');
  if (annotations) {
    out.push(markAnnotation('screen fx_letterbox · 上下黑边，height 为单侧高度占屏幕高度的比例；timer 到点隐藏'));
  }
  out.push('screen fx_letterbox(duration=2.0, height=0.1):');
  out.push('    add Solid("#000000") at fx_bar_fade(duration) xysize (config.screen_width, int(config.screen_height * height)) xpos 0 ypos 0');
  out.push('    add Solid("#000000") at fx_bar_fade(duration) xysize (config.screen_width, int(config.screen_height * height)) xpos 0 yalign 1.0');
  out.push('    timer duration action Hide("fx_letterbox")');
  out.push('');
  if (annotations) {
    out.push('# 提示：镜头类特效（shake / zoom / blur）作用于 master 图层；UI 图层（ui）与 screens 层不受影响。');
    out.push('#       同一时间只应存在一个 camera 特效，避免两个特效互相覆盖 camera 状态。');
  }
  out.push('');
  return out.join('\n');
}

function stripAnnotations(project: Project, files: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, content] of Object.entries(files)) {
    const lines = content.split('\n');
    const filtered: string[] = [];
    for (const line of lines) {
      if (/^\s*#/.test(line)) continue;
      filtered.push(line.replace(/\s{2}# \[Ren'Py原生功能.*$/, ''));
    }
    // collapse 3+ blank lines
    out[name] = filtered.join('\n').replace(/\n{3,}/g, '\n\n\n').trimStart();
  }
  return out;
}

export function compileProject(project: Project, options: CompileOptions = {}): CompiledProject {
  const annotations = options.annotations !== false;
  const files: Record<string, string> = {
    'script.rpy': generateScript(project, annotations),
    'stage_characters.rpy': generateCharacters(project, annotations),
    'stage_variables.rpy': generateVariables(project, annotations),
    'stage_transforms.rpy': generateTransforms(project, annotations),
    'stage_effects.rpy': generateEffects(project, annotations),
    'stage_ui.rpy': generateUi(project, annotations),
    'stage_frontend.rpy': generateFrontend(project, annotations),
  };
  const finalFiles = annotations ? files : stripAnnotations(project, files);
  const order = ['script.rpy', 'stage_characters.rpy', 'stage_variables.rpy', 'stage_transforms.rpy', 'stage_effects.rpy', 'stage_ui.rpy', 'stage_frontend.rpy'];
  return { files: finalFiles, order };
}

export const GENERATED_FILE_NAMES = [
  'script.rpy',
  'stage_characters.rpy',
  'stage_variables.rpy',
  'stage_transforms.rpy',
  'stage_effects.rpy',
  'stage_ui.rpy',
  'stage_frontend.rpy',
] as const;

/** 代码视图 / 导出使用的最终文件集合：生成文件、手动覆盖、自定义文件 */
export function getEffectiveScriptFiles(project: Project, options: CompileOptions = {}): CompiledFile[] {
  const compiled = compileProject(project, options);
  const files: CompiledFile[] = [];
  for (const name of compiled.order) {
    const overridden = Object.prototype.hasOwnProperty.call(project.scriptOverrides, name);
    files.push({
      name,
      content: overridden ? project.scriptOverrides[name] : compiled.files[name],
      generated: true,
      overridden,
    });
  }
  for (const f of project.customFiles) {
    if (GENERATED_FILE_NAMES.includes(f.name as (typeof GENERATED_FILE_NAMES)[number])) continue;
    files.push({ name: f.name, content: f.content, generated: false });
  }
  return files;
}

/** 生成单个事件的脚本片段（用于时间轴 / 检查器里的快速查看） */
export function compileSingleEvent(project: Project, stage: Stage, event: StageEvent, options: CompileOptions = {}): string {
  const annotations = options.annotations !== false;
  return compileEvent(event, project, annotations).map((l) => l).join('\n');
}
