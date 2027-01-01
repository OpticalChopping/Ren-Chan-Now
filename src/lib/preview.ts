/* 预览引擎：根据「舞台 + 时间」纯粹地还原画面状态，供实时预览 / 拖动时间轴 / 导出前自检使用。 */
import type {
  Asset,
  AudioEvent,
  ChoiceEvent,
  DialogueEvent,
  EffectEvent,
  NvlEvent,
  Project,
  Stage,
  StageEvent,
  SpriteEvent,
  PositionPreset,
  TransitionName,
  VarOp,
} from '../types';
import { getAsset, getVariable, getCharacter } from './compiler';
import type { ExprValue } from './expr';
import { uiSetAtTime } from './frontend';
import { effectiveSpriteCenter, normalizePositionPreset } from './placement';

export type VarState = Record<string, string | number | boolean>;

export interface PreviewElement {
  event: SpriteEvent;
  asset?: Asset;
  x: number;
  y: number;
  /** 入场动画的目标中心；素材引擎预设 / 自定义 x、y 的最终位置 */
  baseX: number;
  baseY: number;
  positionPreset: PositionPreset | null;
  scale: number;
  opacity: number;
  rotation: number;
  flipX: boolean;
  layer: 'sprite' | 'ui';
  zorder: number;
  progress: number;
}

export interface PreviewBackground {
  assetId: string | null;
  previousAssetId: string | null;
  transition: TransitionName;
  progress: number;
  transitioning: boolean;
}

export interface PreviewEffect {
  event: EffectEvent;
  elapsed: number;
  phase: number;
}

export interface PreviewNvl {
  event: NvlEvent;
  elapsed: number;
}

export interface PreviewDialogue {
  event: DialogueEvent;
  elapsed: number;
}

export interface PreviewChoice {
  event: ChoiceEvent;
  elapsed: number;
}

export interface PreviewBgm {
  event: AudioEvent;
  asset?: Asset;
  elapsed: number;
}

export interface PreviewSfx {
  event: AudioEvent;
  asset?: Asset;
  elapsed: number;
}

export interface PreviewState {
  stageId: string;
  time: number;
  /** 当前生效的 UI 套件 id：从默认套件开始，时间轴 UI 切换点改变，之后一直持续 */
  activeUiSetId: string;
  background: PreviewBackground;
  elements: PreviewElement[];
  dialogue?: PreviewDialogue;
  nvl?: PreviewNvl;
  choice?: PreviewChoice;
  effects: PreviewEffect[];
  bgm?: PreviewBgm;
  sfx: PreviewSfx[];
  variables: VarState;
}

export function initialVars(project: Project): VarState {
  const vars: VarState = {};
  for (const v of project.variables) {
    vars[v.name] = v.initial;
  }
  return vars;
}

export function applyVarOp(current: string | number | boolean | undefined, op: VarOp, value: string | number | boolean, currentType?: string): string | number | boolean {
  if (op === 'set') {
    if (currentType === 'int') return Math.trunc(Number(value) || 0);
    if (currentType === 'float') return Number(value) || 0;
    if (currentType === 'bool') return value === true || value === 'true' || value === 1;
    return value;
  }
  if (op === 'toggle') return !current;
  const n = Number(current ?? 0);
  const delta = Number(value ?? 0);
  if (op === 'add') return currentType === 'float' ? n + delta : n + delta;
  if (op === 'sub') return currentType === 'float' ? n - delta : n - delta;
  return current ?? value;
}

export function applyVarAction(project: Project, vars: VarState, variableId: string, op: VarOp, value: string | number | boolean): VarState {
  const def = getVariable(project, variableId);
  const name = def?.name ?? variableId;
  const next = { ...vars };
  next[name] = applyVarOp(vars[name] ?? def?.initial, op, value, def?.type);
  return next;
}

export function computeVarsAt(project: Project, stage: Stage, time: number, base?: VarState | null): VarState {
  let vars: VarState = base ? { ...base } : initialVars(project);
  const events = [...stage.events].sort((a, b) => a.start - b.start);
  for (const e of events) {
    if (e.type !== 'variable') continue;
    if (e.start > time + 1e-6) break;
    vars = applyVarAction(project, vars, e.variableId, e.op, e.value);
  }
  return vars;
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function transitionDuration(name: TransitionName): number {
  switch (name) {
    case 'dissolve':
      return 0.5;
    case 'fade':
      return 1.0;
    case 'pixellate':
      return 1.0;
    case 'blinds':
      return 1.0;
    case 'squares':
      return 1.0;
    case 'wipeleft':
    case 'wiperight':
      return 1.0;
    case 'move':
      return 0.5;
    default:
      return 0;
  }
}

export function nvlLineTiming(event: NvlEvent, elapsed: number): { visibleCount: number; starts: number[]; gap: number } {
  const count = Math.max(1, event.lines.length);
  const gap = Math.min(2.3, (event.duration * 0.58) / count);
  const starts = event.lines.map((_, i) => 0.35 + i * gap);
  const visibleCount = starts.filter((s) => elapsed >= s).length;
  return { visibleCount, starts, gap };
}

export function getPreviewState(
  project: Project,
  stage: Stage,
  time: number,
  varsBase?: VarState | null,
  uiSetBase?: string | null,
): PreviewState {
  const t = Math.max(0, time);
  const w = project.resolution.width || 1920;
  const h = project.resolution.height || 1080;
  const aspect = w / h;
  const events = stage.events
    .map((e, idx) => ({ e, idx }))
    .sort((a, b) => (a.e.start !== b.e.start ? a.e.start - b.e.start : a.idx - b.idx))
    .filter(({ e }) => e.start <= t + 1e-6);

  // --- backgrounds ---
  let bgCurrent: string | null = stage.backgroundAssetId;
  let bgPrevious: string | null = bgCurrent;
  let bgTransition: TransitionName = 'none';
  let bgLastStart = -999;
  let bgLastTransition: TransitionName = 'none';
  for (const { e } of events) {
    if (e.type === 'background') {
      bgPrevious = bgCurrent;
      bgCurrent = e.assetId;
      bgTransition = e.transition;
      bgLastStart = e.start;
      bgLastTransition = e.transition;
    }
  }
  let bgProgress = 1;
  let transitioning = false;
  if (bgLastTransition !== 'none' && transitionDuration(bgLastTransition) > 0) {
    const dur = transitionDuration(bgLastTransition);
    const p = clamp01((t - bgLastStart) / dur);
    if (p < 1) {
      transitioning = true;
      bgProgress = p;
    }
  }
  const background: PreviewBackground = {
    assetId: bgCurrent,
    previousAssetId: bgPrevious,
    transition: transitioning ? bgLastTransition : 'none',
    progress: bgProgress,
    transitioning,
  };

  // --- sprites / ui ---
  const activeMap = new Map<string, SpriteEvent>();
  for (const { e } of events) {
    if (e.type === 'sprite') {
      activeMap.set(`${e.layer}:${e.tag}`, e);
    } else if (e.type === 'hide') {
      activeMap.delete(`${e.layer}:${e.tag}`);
    }
  }
  const elements: PreviewElement[] = [];
  for (const e of activeMap.values()) {
    const asset = getAsset(project, e.assetId);
    const center = effectiveSpriteCenter(e, asset, { width: w, height: h });
    const baseX = center.x;
    const baseY = center.y;
    const entrance = e.entrance ?? 'none';
    let progress = 1;
    let x = baseX;
    let y = baseY;
    let scale = e.scale;
    let opacity = e.opacity;
    if (entrance !== 'none') {
      const ed = Math.max(0.05, e.entranceDuration || 0.5);
      const raw = clamp01((t - e.start) / ed);
      progress = raw;
      const p = raw * raw; // easein 近似
      const intensity = Math.max(0, e.intensity || 0);
      if (entrance === 'fade') {
        opacity = lerp(0, e.opacity, p);
      } else if (entrance === 'slide_left') {
        x = lerp(baseX - intensity, baseX, p);
        opacity = lerp(0, e.opacity, p);
      } else if (entrance === 'slide_right') {
        x = lerp(baseX + intensity, baseX, p);
        opacity = lerp(0, e.opacity, p);
      } else if (entrance === 'slide_up') {
        y = lerp(baseY + intensity * aspect, baseY, p);
        opacity = lerp(0, e.opacity, p);
      } else if (entrance === 'slide_down') {
        y = lerp(baseY - intensity * aspect, baseY, p);
        opacity = lerp(0, e.opacity, p);
      } else if (entrance === 'zoom_in') {
        scale = lerp(e.scale * (1 - intensity * 0.6), e.scale, p);
        opacity = lerp(0, e.opacity, p);
      } else if (entrance === 'zoom_out') {
        scale = lerp(e.scale * (1 + intensity * 0.5), e.scale, p);
        opacity = lerp(0, e.opacity, p);
      }
    }
    elements.push({
      event: e,
      asset,
      x,
      y,
      baseX,
      baseY,
      positionPreset: normalizePositionPreset(e.positionPreset),
      scale,
      opacity,
      rotation: e.rotation,
      flipX: e.flipX,
      layer: e.layer,
      zorder: e.zorder,
      progress,
    });
  }
  elements.sort((a, b) => a.zorder - b.zorder);

  // --- nvl / dialogue / choice ---
  let nvl: PreviewNvl | undefined;
  let dialogue: PreviewDialogue | undefined;
  let choice: PreviewChoice | undefined;
  let activeNvlEvent: NvlEvent | undefined;
  let activeChoice: ChoiceEvent | undefined;
  for (const { e } of events) {
    if (e.type === 'nvl' && t < e.start + e.duration - 1e-9) {
      if (!activeNvlEvent || e.start >= activeNvlEvent.start) activeNvlEvent = e;
    }
    if (e.type === 'choice' && t < e.start + e.duration - 1e-9) {
      if (!activeChoice || e.start >= activeChoice.start) activeChoice = e;
    }
    if (e.type === 'dialogue' && t < e.start + e.duration - 1e-9) {
      if (!dialogue || e.start >= dialogue.event.start) dialogue = { event: e, elapsed: t - e.start };
    }
  }
  if (activeNvlEvent) nvl = { event: activeNvlEvent, elapsed: t - activeNvlEvent.start };
  if (activeChoice) choice = { event: activeChoice, elapsed: t - activeChoice.start };
  // 选项与 NVL 出现时隐藏底层 ADV 对白；NVL 优先
  if (nvl || choice) dialogue = undefined;

  // --- effects ---
  const effects: PreviewEffect[] = [];
  for (const { e } of events) {
    if (e.type === 'effect' && t < e.start + e.duration - 1e-9) {
      const elapsed = t - e.start;
      effects.push({ event: e, elapsed, phase: clamp01(elapsed / Math.max(0.01, e.duration)) });
    }
  }

  // --- audio ---
  let bgm: PreviewBgm | undefined;
  const sfx: PreviewSfx[] = [];
  for (const { e } of events) {
    if (e.type !== 'audio') continue;
    if (e.channel === 'bgm') {
      if (e.action === 'play') {
        bgm = { event: e, asset: getAsset(project, e.assetId), elapsed: t - e.start };
      } else if (e.action === 'stop') {
        bgm = undefined;
      }
    } else if (e.channel === 'sfx' && e.action === 'play' && t < e.start + e.duration - 1e-9) {
      sfx.push({ event: e, asset: getAsset(project, e.assetId), elapsed: t - e.start });
    }
  }

  // --- variables ---
  const variables = computeVarsAt(project, stage, t, varsBase);
  const activeUiSetId = uiSetAtTime(project, stage, t, uiSetBase);

  return { stageId: stage.id, time: t, activeUiSetId, background, elements, dialogue, nvl, choice, effects, bgm, sfx, variables };
}

/** 从当前时间出发，找到下一个选项事件的起点（用于「播放遇到分支自动暂停」） */
export function nextChoiceAfter(stage: Stage, time: number): ChoiceEvent | null {
  let best: ChoiceEvent | null = null;
  for (const e of stage.events) {
    if (e.type === 'choice' && e.start > time + 1e-4) {
      if (!best || e.start < best.start) best = e;
    }
  }
  return best;
}

/** 调试 HUD 用的活动 cue 摘要 */
export function activeCueSummary(state: PreviewState): string[] {
  const out: string[] = [];
  for (const el of state.elements) {
    if (el.progress < 1) {
      const c = getCharacterForHud(el.event);
      out.push(`入场中 ${c}${el.event.tag} (${Math.round(el.progress * 100)}%)`);
    }
  }
  for (const fx of state.effects) {
    out.push(`特效 ${fx.event.effect} @ ${Math.round(fx.phase * 100)}%`);
  }
  if (state.nvl) out.push(`NVL 页：${state.nvl.event.lines.length} 行`);
  if (state.choice) out.push('等待分支选择');
  if (state.bgm) out.push(`BGM：${state.bgm.asset?.name ?? state.bgm.event.assetId ?? ''}`);
  for (const s of state.sfx) out.push(`SFX：${s.asset?.name ?? s.event.assetId ?? ''}`);
  return out;
}

function getCharacterForHud(e: SpriteEvent): string {
  return e.layer === 'ui' ? 'UI ' : '立绘 ';
}

/** 计算选项条件作用域 */
export function conditionScope(vars: VarState): Record<string, ExprValue> {
  return { ...vars };
}
