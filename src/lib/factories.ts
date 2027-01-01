import type {
  AchievementDef,
  Asset,
  AudioEvent,
  CharacterDef,
  ChoiceEvent,
  DialogueNameboxDef,
  DialogueQuickAction,
  DialogueUiButtonDef,
  DialogueUiDef,
  DialogueUiMode,
  DialogueUiPanelDef,
  DialogueUiSettings,
  DialogueEvent,
  EffectType,
  EffectEvent,
  FeatureDef,
  FeatureKind,
  HideEvent,
  MenuActionType,
  MenuButtonDef,
  MenuKind,
  MenuScreenDef,
  NvlEvent,
  NvlUiDef,
  OpeningConfig,
  Project,
  Stage,
  StageEvent,
  SpriteEvent,
  StudioLogoDef,
  UiButtonDef,
  UiSetDef,
  UiSwitchEvent,
  VariableDef,
  VariableEvent,
} from '../types';
import { deriveSteamApiName, uniqueSteamApiName } from './steamAchievements';
import { FEATURE_KIND_LABEL } from '../types';
import { labelOfStage, getCharacter } from './compiler';
import { UI_BUTTON_STYLE_DEFAULTS, clampButtonCenter, clampButtonSize } from './ui';
import { defaultUiSetId, logoDuration, logoFade, nextUiSetId, uiSetAtTime } from './frontend';
import { DIALOGUE_QUICK_ACTIONS, DIALOGUE_QUICK_ACTION_LABEL } from './dialogueUi';
import {
  resolveAssetCreationPlacement,
  SPRITE_ASSET_FALLBACK,
  SPRITE_PLACEMENT_FALLBACK,
  UI_ASSET_FALLBACK,
  UI_PLACEMENT_FALLBACK,
} from './placement';

export function uid(prefix = 'id'): string {
  const rnd =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rnd}`;
}

export function slugAscii(input: string, fallback = 'asset'): string {
  const s = (input || '')
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return s || fallback;
}

export function pythonTag(input: string, fallback = 'image'): string {
  let s = (input || '')
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!s || /^[0-9]/.test(s)) s = `${fallback}_${s}`;
  return s.slice(0, 42);
}

export function uniqueValue(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}_${i}`)) i++;
  return `${base}_${i}`;
}

export function uniqueStageLabel(project: Project, base = 'stage_new'): string {
  const taken = new Set(project.stages.map((s) => labelOfStage(s)));
  return uniqueValue(pythonTag(base, 'stage'), taken);
}

export function uniqueStageName(project: Project, base = '新舞台'): string {
  const taken = new Set(project.stages.map((s) => s.name));
  return uniqueValue(base, taken);
}

export function uniqueVariableName(project: Project, base = 'new_variable'): string {
  const taken = new Set(project.variables.map((v) => v.name));
  return uniqueValue(pythonTag(base, 'var'), taken);
}

export function uniqueCharacterId(project: Project, base = 'character'): string {
  const taken = new Set(project.characters.map((c) => c.id));
  return uniqueValue(pythonTag(base, 'char'), taken);
}

export function uniqueFeatureName(project: Project, base = '新功能'): string {
  const taken = new Set(project.features.map((f) => f.name));
  return uniqueValue(base, taken);
}

export function uniqueUiButtonName(project: Project, base = '按钮'): string {
  const taken = new Set(project.uiButtons.map((b) => b.name));
  return uniqueValue(base, taken);
}

export function uniqueAssetFileName(project: Project, folder: string, base: string, ext: string): string {
  const taken = new Set(project.assets.map((a) => a.fileName));
  const cleanExt = ext.replace(/^\./, '').toLowerCase() || 'png';
  const stem = slugAscii(base, 'asset');
  let name = `${folder}/${stem}.${cleanExt}`;
  let i = 2;
  while (taken.has(name)) {
    name = `${folder}/${stem}_${i}.${cleanExt}`;
    i++;
  }
  return name;
}

export type InsertKind =
  | 'dialogue'
  | 'nvl'
  | 'sprite'
  | 'ui'
  | 'effect'
  | 'bgm'
  | 'sfx'
  | 'choice'
  | 'variable'
  | 'hide'
  | 'background'
  | 'ui-switch';

export interface InsertResult {
  event: StageEvent;
  message?: string;
}

export interface EffectPresetDef {
  effect: EffectType;
  label: string;
  detail: string;
  duration: number;
  intensity: number;
}

/** 右键快捷菜单里的「预制演出效果」；数值可由检查器继续微调。 */
export const QUICK_EFFECT_PRESETS: EffectPresetDef[] = [
  { effect: 'flash', label: '闪白', detail: '0.45s · 45%', duration: 0.45, intensity: 0.45 },
  { effect: 'shake', label: '镜头震动', detail: '0.45s · 55%', duration: 0.45, intensity: 0.55 },
  { effect: 'zoom', label: '镜头推近', detail: '1.4s · 35%', duration: 1.4, intensity: 0.35 },
  { effect: 'blur', label: '焦点模糊', detail: '0.8s · 40%', duration: 0.8, intensity: 0.4 },
  { effect: 'letterbox', label: '电影黑边', detail: '2.5s · 35%', duration: 2.5, intensity: 0.35 },
];

export function createPresetEffectEvent(
  effect: EffectType,
  startRaw: number,
  preset?: { duration?: number; intensity?: number },
): EffectEvent {
  const presetFromList = QUICK_EFFECT_PRESETS.find((p) => p.effect === effect);
  return {
    id: uid('evt'),
    type: 'effect',
    start: Math.max(0, Math.round(startRaw * 10) / 10),
    duration: Math.max(0.1, preset?.duration ?? presetFromList?.duration ?? 0.5),
    intensity: Math.max(0, Math.min(1, preset?.intensity ?? presetFromList?.intensity ?? 0.4)),
    effect,
    note: '右键快捷添加的预制演出效果；可在检查器中继续微调。',
  };
}

/** 用已有音效素材创建一个快捷音效事件；素材缺失或不是音效 / 语音时返回 null。 */
export function createPresetSfxEvent(project: Project, assetId: string, startRaw: number): AudioEvent | null {
  const asset = project.assets.find((a) => a.id === assetId);
  if (!asset || (asset.kind !== 'sfx' && asset.kind !== 'voice')) return null;
  return {
    id: uid('evt'),
    type: 'audio',
    start: Math.max(0, Math.round(startRaw * 10) / 10),
    duration: asset.duration ?? 2.0,
    channel: 'sfx',
    action: 'play',
    assetId: asset.id,
    volume: 0.6,
    fadeIn: 0,
    fadeOut: 0,
    loop: false,
    note: `右键快捷添加的音效：${asset.name}`,
  };
}

function pickNvlCharacter(project: Project): CharacterDef | undefined {
  return (
    project.characters.find((c) => c.kind === 'nvl' && !c.isNarrator) ||
    project.characters.find((c) => c.kind === 'nvl')
  );
}

function pickAdvCharacter(project: Project): CharacterDef | undefined {
  return (
    project.characters.find((c) => c.kind === 'adv' && !c.isNarrator) ||
    project.characters.find((c) => c.kind === 'adv')
  );
}

function tagTaken(stage: Stage, layer: 'sprite' | 'ui', base: string): string {
  const taken = new Set<string>();
  for (const e of stage.events) {
    if (e.type === 'sprite' && e.layer === layer) taken.add(e.tag);
    if (e.type === 'hide' && e.layer === layer) taken.add(e.tag);
  }
  return uniqueValue(pythonTag(base, layer === 'ui' ? 'ui' : 'sprite'), taken);
}

function tagFromAsset(asset: Asset | undefined, layer: 'sprite' | 'ui'): string {
  if (!asset) return layer === 'ui' ? 'ui_overlay' : 'sprite_character';
  const stem = asset.fileName.split('/').pop()?.replace(/\.[^.]+$/, '') || asset.name;
  return `${layer === 'ui' ? 'ui' : 'sprite'}_${slugAscii(stem, 'image')}`;
}

export function createEventOfType(project: Project, stage: Stage, kind: InsertKind, startRaw: number): InsertResult {
  const start = Math.max(0, Math.round(startRaw * 10) / 10);
  const id = uid('evt');

  switch (kind) {
    case 'dialogue': {
      const c = pickAdvCharacter(project);
      const event: DialogueEvent = {
        id,
        type: 'dialogue',
        start,
        duration: 2.4,
        characterId: c?.id ?? 'narrator',
        text: '在这里输入新的对白。',
      };
      return { event };
    }
    case 'nvl': {
      const nvlChar = pickNvlCharacter(project);
      const nvlNarrator = project.characters.find((c) => c.kind === 'nvl' && c.isNarrator);
      if (!nvlChar && !nvlNarrator) throw new Error('还没有 NVL 角色。请先在「角色管理」中为角色创建 kind=nvl 版本。');
      const speaker = nvlNarrator?.id ?? nvlChar!.id;
      const event: NvlEvent = {
        id,
        type: 'nvl',
        start,
        duration: 6.0,
        overlayTitle: 'NVL 段落',
        retro: project.nvlRetro,
        lines: [
          { characterId: nvlNarrator?.id ?? speaker, text: '全屏文字页的第一行。NVL 会像《雫》一样把多行文字累积在同一页上。' },
          { characterId: nvlChar?.id ?? speaker, text: '……这是第二行独白。' },
        ],
      };
      return { event, message: '已插入 NVL 段落；它会以 nvl show / nvl clear / nvl hide 与普通对白混排。' };
    }
    case 'sprite':
    case 'ui': {
      const layer = kind === 'ui' ? 'ui' : 'sprite';
      const pool = project.assets.filter((a) => (layer === 'ui' ? a.kind === 'ui' : a.kind === 'sprite'));
      if (!pool.length) throw new Error(layer === 'ui' ? '素材库中还没有 UI 叠加图，请先上传。' : '素材库中还没有立绘，请先上传。');
      const asset = pool[0];
      const tag = tagTaken(stage, layer, tagFromAsset(asset, layer));
      const placement = resolveAssetCreationPlacement(
        asset,
        layer === 'ui' ? UI_PLACEMENT_FALLBACK : SPRITE_PLACEMENT_FALLBACK,
      );
      const event: SpriteEvent = {
        id,
        type: 'sprite',
        action: 'show',
        start,
        duration: 0.6,
        assetId: asset.id,
        tag,
        layer,
        positionPreset: placement.positionPreset,
        x: placement.x,
        y: placement.y,
        scale: layer === 'ui' ? 0.7 : 0.86,
        opacity: 1,
        rotation: 0,
        flipX: false,
        zorder: layer === 'ui' ? 75 : 20,
        entrance: 'fade',
        entranceDuration: 0.6,
        intensity: 0.15,
      };
      return { event };
    }
    case 'effect': {
      const event: EffectEvent = { id, type: 'effect', start, duration: 0.5, effect: 'flash', intensity: 0.4 };
      return { event };
    }
    case 'bgm': {
      const asset = project.assets.find((a) => a.kind === 'bgm');
      if (!asset) throw new Error('素材库中还没有 BGM 音频。请先上传一首背景音乐。');
      return {
        event: {
          id, type: 'audio', start, duration: 4, channel: 'bgm', action: 'play', assetId: asset.id,
          volume: 0.72, fadeIn: 1.2, fadeOut: 1.2, loop: true,
        },
      };
    }
    case 'sfx': {
      const asset = project.assets.find((a) => a.kind === 'sfx');
      if (!asset) throw new Error('素材库中还没有音效。请先上传一个音效素材。');
      return {
        event: {
          id, type: 'audio', start, duration: asset.duration ?? 2.0, channel: 'sfx', action: 'play', assetId: asset.id,
          volume: 0.5, fadeIn: 0, fadeOut: 0, loop: false,
        },
      };
    }
    case 'choice': {
      const targets = project.stages.filter((s) => s.id !== stage.id);
      const event: ChoiceEvent = {
        id, type: 'choice', start, duration: 4.5, prompt: '你要怎么做？', nvlMenu: false,
        options: [
          { id: uid('opt'), text: '选项一', targetStageId: targets[0]?.id ?? null, actions: [] },
          { id: uid('opt'), text: '选项二', targetStageId: targets[1]?.id ?? null, actions: [] },
        ],
      };
      return { event, message: '已插入分支选择；在右侧为每个选项连接目标舞台。' };
    }
    case 'variable': {
      const v = project.variables[0];
      if (!v) throw new Error('还没有变量。请先在「变量」页新建路线或好感度变量。');
      const event: VariableEvent = {
        id, type: 'variable', start, duration: 0.4, variableId: v.id,
        op: v.type === 'bool' ? 'toggle' : 'add', value: v.type === 'bool' ? true : 1,
      };
      return { event };
    }
    case 'ui-switch': {
      if (!project.uiSets.length) throw new Error('还没有 UI 套件。请先在「开场菜单」页创建默认 UI 与其它套件。');
      const currentId = uiSetAtTime(project, stage, Math.max(0, start - 0.0001));
      const nextId = nextUiSetId(project, currentId);
      const target = project.uiSets.find((s) => s.id === nextId) || project.uiSets[0];
      const event: UiSwitchEvent = {
        id,
        type: 'ui_switch',
        start,
        duration: 0.4,
        uiSetId: target.id,
      };
      return { event, message: `已插入 UI 切换点 →「${target.name}」；之后将持续使用该 UI，直到下一个切换点。` };
    }
    case 'hide': {
      let candidate: SpriteEvent | undefined;
      for (const e of [...stage.events].sort((a, b) => a.start - b.start)) {
        if (e.type === 'sprite' && e.start <= start) candidate = e;
      }
      if (!candidate) throw new Error('当前时间点之前没有可隐藏的立绘或 UI 叠加图。');
      const event: HideEvent = {
        id, type: 'hide', start, duration: 0.4, tag: candidate.tag, layer: candidate.layer, transition: 'dissolve',
      };
      return { event };
    }
    case 'background': {
      const pool = project.assets.filter((a) => a.kind === 'background' && a.id !== stage.backgroundAssetId);
      const asset = pool[0] ?? project.assets.find((a) => a.kind === 'background');
      if (!asset) throw new Error('素材库中还没有背景图片，请先上传。');
      return { event: { id, type: 'background', start, duration: 0.5, assetId: asset.id, transition: 'dissolve' } };
    }
    default:
      throw new Error('不支持的事件类型');
  }
}

export function makeStage(project: Project, opts: { name?: string; label?: string; backgroundAssetId?: string | null; graph?: { x: number; y: number } } = {}): Stage {
  const now = Date.now();
  const selected = project.stages.find((s) => s.id === project.startStageId);
  const index = project.stages.length;
  return {
    id: uid('stage'),
    name: opts.name ?? uniqueStageName(project, '新舞台'),
    label: opts.label ?? uniqueStageLabel(project, 'stage_new'),
    description: '',
    backgroundAssetId: opts.backgroundAssetId ?? project.assets.find((a) => a.kind === 'background')?.id ?? null,
    transition: 'fade',
    duration: 20,
    events: [],
    nextStageId: null,
    graph: opts.graph ?? {
      x: 80 + (index % 3) * 310 + (selected ? 40 : 0),
      y: 80 + Math.floor(index / 3) * 170 + (selected ? 30 : 0),
    },
    createdAt: now,
    updatedAt: now,
  };
}

/** 由素材库拖入 / 快速插入时，依据素材类型创建事件；背景素材由 store 直接设为舞台背景。 */
export function createEventForAsset(
  project: Project,
  stage: Stage,
  asset: Asset,
  startRaw: number,
  pos?: { x?: number; y?: number },
): InsertResult {
  const start = Math.max(0, Math.round(startRaw * 10) / 10);
  const id = uid('evt');
  if (asset.kind === 'sprite' || asset.kind === 'ui') {
    const layer: 'sprite' | 'ui' = asset.kind === 'ui' ? 'ui' : 'sprite';
    const tag = tagTaken(stage, layer, tagFromAsset(asset, layer));
    const fallback = layer === 'ui' ? UI_ASSET_FALLBACK : SPRITE_ASSET_FALLBACK;
    const basePlacement = resolveAssetCreationPlacement(asset, fallback);
    const explicitPosition = typeof pos?.x === 'number' || typeof pos?.y === 'number';
    const placement = explicitPosition
      ? { x: pos?.x ?? basePlacement.x, y: pos?.y ?? basePlacement.y, positionPreset: null }
      : basePlacement;
    const event: SpriteEvent = {
      id,
      type: 'sprite',
      action: 'show',
      start,
      duration: 0.6,
      assetId: asset.id,
      tag,
      layer,
      positionPreset: placement.positionPreset,
      x: placement.x,
      y: placement.y,
      scale: layer === 'ui' ? 0.68 : 0.86,
      opacity: 1,
      rotation: 0,
      flipX: false,
      zorder: layer === 'ui' ? 75 : 20,
      entrance: 'fade',
      entranceDuration: 0.6,
      intensity: 0.15,
    };
    return { event, message: `已在 ${start.toFixed(1)}s 处插入${layer === 'ui' ? ' UI 叠加图' : '立绘'}「${asset.name}」，可在画布上拖动位置。` };
  }
  if (asset.kind === 'bgm') {
    return {
      event: {
        id, type: 'audio', start, duration: 4, channel: 'bgm', action: 'play', assetId: asset.id,
        volume: 0.72, fadeIn: 1.2, fadeOut: 1.2, loop: true,
      },
      message: `已插入 BGM「${asset.name}」`,
    };
  }
  if (asset.kind === 'sfx' || asset.kind === 'voice') {
    return {
      event: {
        id, type: 'audio', start, duration: asset.duration ?? 2.0, channel: 'sfx', action: 'play', assetId: asset.id,
        volume: 0.5, fadeIn: 0, fadeOut: 0, loop: false,
      },
      message: `已插入音效「${asset.name}」`,
    };
  }
  throw new Error('背景素材不能作为事件插入；请将它设为舞台背景。');
}

export function makeChoiceOption(text = '新选项'): ChoiceEvent['options'][number] {
  return { id: uid('opt'), text, targetStageId: null, actions: [] };
}

export function makeVariable(project: Project): VariableDef {
  return {
    id: uid('var'),
    name: uniqueVariableName(project, 'new_variable'),
    type: 'int',
    initial: 0,
    min: 0,
    max: 10,
    category: 'flag',
    description: '',
  };
}

export function makeCharacter(project: Project, kind: CharacterDef['kind'] = 'adv', baseId = 'character'): CharacterDef {
  return {
    id: uniqueCharacterId(project, baseId),
    displayName: '新角色',
    color: kind === 'nvl' ? '#b9a4ff' : '#ffbf85',
    kind,
    isNarrator: false,
    description: '',
  };
}

export function makeAchievement(overrides: Partial<AchievementDef> = {}): AchievementDef {
  const id = overrides.id ?? uid('ach');
  return {
    id,
    title: '新成就',
    description: '在这里写下这个成就的达成条件或纪念文字。',
    hint: '提示：写清解锁方式。',
    condition: '',
    steamApiName: deriveSteamApiName(id),
    rare: false,
    iconAssetId: null,
    ...overrides,
  };
}

/** 新建一个可复用功能（成就浏览库 / 存档 / 读档 / 设置 / 自定义）。 */
export function makeFeature(project: Project, kind: FeatureKind): FeatureDef {
  const now = Date.now();
  const name = uniqueFeatureName(project, FEATURE_KIND_LABEL[kind]);
  const feature: FeatureDef = {
    id: uid('feature'),
    name,
    kind,
    achievements: [],
    createdAt: now,
    updatedAt: now,
  };
  if (kind === 'achievements') {
    feature.description = '展示游戏成就与解锁进度；解锁条件使用工程变量表达式。';
    feature.achievements = [makeAchievement({ steamApiName: uniqueSteamApiName(project, 'ACH_NEW_ACHIEVEMENT') })];
  } else if (kind === 'save') {
    feature.description = '打开 Ren\'Py 原生存档界面（ShowMenu("save")）。';
  } else if (kind === 'load') {
    feature.description = '打开 Ren\'Py 原生读档界面（ShowMenu("load")）。';
  } else if (kind === 'preferences') {
    feature.description = '打开 Ren\'Py 原生设置界面（ShowMenu("preferences")）。';
  } else if (kind === 'settings_menu') {
    feature.description = '打开「开场与菜单」页设计的自定义设置菜单（Show("stagelab_menu_settings")）。';
  } else if (kind === 'ingame_menu') {
    feature.description = '打开「开场与菜单」页设计的游戏进行中菜单（Show("stagelab_menu_ingame")）。';
  } else if (kind === 'pause_menu') {
    feature.description = '打开「开场与菜单」页设计的暂停菜单（Show("stagelab_menu_pause")）。';
  } else {
    feature.description = '在自定义脚本中提供 screen / 菜单 / label，然后由按钮触发。';
    feature.actionType = 'show_screen';
    feature.target = 'my_screen';
  }
  return feature;
}

/** 新建一个舞台级 UI 按钮的默认值（绑定已有功能）。 */
export function makeUiButton(project: Project, feature: FeatureDef, stageId: string, uiSetId?: string): UiButtonDef {
  const now = Date.now();
  const existing = project.uiButtons.filter((b) => b.stageId === stageId).length;
  const resolvedSetId = uiSetId && project.uiSets.some((s) => s.id === uiSetId)
    ? uiSetId
    : defaultUiSetId(project) || undefined;
  const width = 320;
  const height = 80;
  const center = clampButtonCenter({
    x: 0.84,
    y: Math.min(0.88, 0.1 + existing * 0.09),
    width,
    height,
  });
  const labelBase = feature.kind === 'achievements' ? '成就浏览' : FEATURE_KIND_LABEL[feature.kind];
  return {
    id: uid('uibtn'),
    name: uniqueUiButtonName(project, `${feature.name} 按钮`),
    stageId,
    uiSetId: resolvedSetId,
    featureId: feature.id,
    label: feature.name || labelBase,
    x: center.x,
    y: center.y,
    width,
    height,
    ...UI_BUTTON_STYLE_DEFAULTS,
    ...defaultFeatureButtonColors(feature.kind),
    visibleCondition: '',
    note: '',
    createdAt: now,
    updatedAt: now,
  };
}

function defaultFeatureButtonColors(kind: FeatureKind): Partial<UiButtonDef> {
  if (kind === 'save' || kind === 'load' || kind === 'preferences') {
    return { backgroundColor: '#1d293c', hoverColor: '#2e3f58', borderColor: '#7fb6d9', textColor: '#f4f7fb' };
  }
  if (kind === 'custom') {
    return { backgroundColor: '#2a2138', hoverColor: '#3d3054', borderColor: '#c2a2ff', textColor: '#f8f2ff' };
  }
  return {};
}

/** 复制一个按钮到指定舞台（生成新 id / 名称去重）。 */
export function cloneUiButton(project: Project, source: UiButtonDef, stageId: string): UiButtonDef {
  const now = Date.now();
  const { width, height } = clampButtonSize(source.width, source.height);
  const center = clampButtonCenter({ x: source.x, y: source.y, width, height });
  return {
    ...structuredClone(source),
    id: uid('uibtn'),
    name: uniqueUiButtonName(project, source.name),
    stageId,
    x: center.x,
    y: center.y,
    width,
    height,
    createdAt: now,
    updatedAt: now,
  };
}

// ------------------------------------------------------------------------------------------------ 开场 / 菜单 / UI 套件

export function defaultMenuButtonStyle(kind: MenuKind): Pick<
  MenuButtonDef,
  'backgroundColor' | 'hoverColor' | 'textColor' | 'borderColor' | 'borderWidth' | 'radius' | 'fontSize'
> {
  if (kind === 'settings') {
    return { backgroundColor: '#122b30', hoverColor: '#1b3c43', textColor: '#eafff9', borderColor: '#7fe0d0', borderWidth: 2, radius: 14, fontSize: 26 };
  }
  if (kind === 'pause') {
    return { backgroundColor: '#2a1a22', hoverColor: '#3d2632', textColor: '#fff0f0', borderColor: '#ffb7b7', borderWidth: 2, radius: 14, fontSize: 24 };
  }
  if (kind === 'ingame') {
    return { backgroundColor: '#1d293c', hoverColor: '#2e3f58', textColor: '#f4f7fb', borderColor: '#7fb6d9', borderWidth: 2, radius: 14, fontSize: 24 };
  }
  return { ...UI_BUTTON_STYLE_DEFAULTS, fontSize: 28 };
}

function makeMenuButtonRaw(
  kind: MenuKind,
  label: string,
  action: MenuActionType,
  x: number,
  y: number,
  width: number,
  height: number,
  now: number,
): MenuButtonDef {
  const size = clampButtonSize(width, height);
  const center = clampButtonCenter({ x, y, width: size.width, height: size.height });
  return {
    id: uid('mibtn'),
    name: `${label} 按钮`,
    label,
    action,
    featureId: null,
    target: '',
    x: center.x,
    y: center.y,
    width: size.width,
    height: size.height,
    ...defaultMenuButtonStyle(kind),
    visibleCondition: '',
    note: '',
    createdAt: now,
    updatedAt: now,
  };
}

/** 给某个菜单新加一个按钮（默认动作：浮层用「关闭 / 继续」，开始菜单用「开始游戏」）。 */
export function makeMenuButton(kind: MenuKind, project?: Project, menu?: MenuScreenDef): MenuButtonDef {
  const now = Date.now();
  const existing = menu?.buttons.length ?? 0;
  const label = existing === 0 ? (kind === 'main' ? '开始游戏' : kind === 'settings' ? '返回' : '继续游戏') : `新按钮 ${existing + 1}`;
  const action: MenuActionType = kind === 'main' ? 'start' : 'close_menu';
  return makeMenuButtonRaw(kind, label, action, 0.5, Math.min(0.86, 0.42 + (existing % 5) * 0.09), 420, kind === 'main' ? 80 : 68, now);
}

export function makeDefaultDialogueWindow(): DialogueUiPanelDef {
  return {
    backgroundAssetId: null,
    backgroundColor: '#101522',
    borderColor: '#ff9d72',
    borderWidth: 2,
    radius: 18,
    backgroundOpacity: 0.92,
    padding: 48,
    imageBorder: 24,
    x: 0.5,
    y: 0.82,
    width: 1400,
    height: 240,
    scale: 1,
  };
}

export function makeDefaultNamebox(): DialogueNameboxDef {
  return {
    ...makeDefaultDialogueWindow(),
    enabled: true,
    backgroundColor: '#1b2438',
    backgroundOpacity: 0.96,
    radius: 12,
    padding: 0,
    x: 0.28,
    y: 0.705,
    width: 280,
    height: 60,
  };
}

export function makeDefaultNvlWindow(): DialogueUiPanelDef {
  return {
    ...makeDefaultDialogueWindow(),
    backgroundColor: '#101522',
    backgroundOpacity: 0.88,
    padding: 64,
    radius: 20,
    x: 0.5,
    y: 0.52,
    width: 1500,
    height: 760,
  };
}

const DEFAULT_DIALOGUE_BUTTONS: Array<{ label: string; action: DialogueQuickAction }> = [
  { label: '历史', action: 'history' },
  { label: '跳过', action: 'skip' },
  { label: '自动', action: 'auto' },
  { label: '存档', action: 'save' },
  { label: '读档', action: 'load' },
  { label: '设置', action: 'preferences' },
];

const DEFAULT_DIALOGUE_BUTTON_X = [0.674, 0.728, 0.782, 0.837, 0.891, 0.945];

function makeDialogueButtonRaw(
  mode: DialogueUiMode,
  label: string,
  action: DialogueQuickAction,
  x: number,
  y: number,
  width: number,
  height: number,
  now: number,
): DialogueUiButtonDef {
  const size = clampButtonSize(width, height);
  const center = clampButtonCenter({ x, y, width: size.width, height: size.height });
  return {
    id: uid('duibtn'),
    label,
    action,
    x: center.x,
    y: center.y,
    width: size.width,
    height: size.height,
    backgroundColor: '#1b2438',
    hoverColor: '#2c3a56',
    textColor: '#f7f1e6',
    borderColor: '#ff9d72',
    borderWidth: 1,
    radius: 10,
    fontSize: 20,
    note: '',
    createdAt: now,
    updatedAt: now,
  };
}

export function makeDefaultDialogueButtons(mode: DialogueUiMode, now = Date.now()): DialogueUiButtonDef[] {
  const y = mode === 'adv' ? 0.69 : 0.945;
  return DEFAULT_DIALOGUE_BUTTONS.map((item, index) =>
    makeDialogueButtonRaw(mode, item.label, item.action, DEFAULT_DIALOGUE_BUTTON_X[index], y, 92, 44, now),
  );
}

export function makeDefaultDialogueUi(now = Date.now()): DialogueUiDef {
  return {
    window: makeDefaultDialogueWindow(),
    namebox: makeDefaultNamebox(),
    buttons: makeDefaultDialogueButtons('adv', now),
  };
}

export function makeDefaultNvlUi(now = Date.now()): NvlUiDef {
  return {
    window: makeDefaultNvlWindow(),
    buttons: makeDefaultDialogueButtons('nvl', now),
    lineSpacing: 12,
  };
}

export function makeDefaultDialogueUiSettings(): DialogueUiSettings {
  return { enabled: false };
}

/** 给快速按钮生成一个新的默认按钮（优先使用还没有出现的动作）。 */
export function makeDialogueUiButton(mode: DialogueUiMode, buttons: DialogueUiButtonDef[]): DialogueUiButtonDef {
  const now = Date.now();
  const usedActions = new Set(buttons.map((b) => b.action));
  const action = DIALOGUE_QUICK_ACTIONS.find((a) => !usedActions.has(a)) ?? 'history';
  const label = DIALOGUE_QUICK_ACTION_LABEL[action];
  const x = 0.5;
  const y = mode === 'adv' ? 0.64 : 0.91;
  return makeDialogueButtonRaw(mode, label, action, x, y, 92, 44, now);
}

export function cloneDialogueUi(source: DialogueUiDef | undefined, now = Date.now()): DialogueUiDef {
  const base: DialogueUiDef = source ? structuredClone(source) : makeDefaultDialogueUi(now);
  base.buttons = base.buttons.map((b) => ({ ...b, id: uid('duibtn'), createdAt: now, updatedAt: now }));
  return base;
}

export function cloneNvlUi(source: NvlUiDef | undefined, now = Date.now()): NvlUiDef {
  const base: NvlUiDef = source ? structuredClone(source) : makeDefaultNvlUi(now);
  base.buttons = base.buttons.map((b) => ({ ...b, id: uid('duibtn'), createdAt: now, updatedAt: now }));
  return base;
}

/** 一个菜单的默认画面与按钮（用于新建 UI 套件 / 旧工程升级）。 */
export function makeDefaultMenuScreen(
  kind: MenuKind,
  projectName = '未命名工程',
  subtitle = '',
  backgroundAssetId: string | null = null,
  now = Date.now(),
): MenuScreenDef {
  const base = {
    id: uid('menu'),
    kind,
    backgroundAssetId,
    backgroundColor: '#101522',
    overlayColor: '#000000',
    overlayOpacity: kind === 'settings' ? 0.45 : kind === 'pause' ? 0.6 : 0.38,
    titleColor: '#fff6e9',
    subtitleColor: '#e0b98a',
    createdAt: now,
    updatedAt: now,
  };
  if (kind === 'main') {
    return {
      ...base,
      title: projectName,
      subtitle: subtitle || 'MAIN MENU',
      titleX: 0.5,
      titleY: 0.26,
      titleSize: 68,
      subtitleX: 0.5,
      subtitleY: 0.35,
      subtitleSize: 22,
      buttons: [
        makeMenuButtonRaw('main', '开始游戏', 'start', 0.5, 0.56, 420, 88, now),
        makeMenuButtonRaw('main', '读取存档', 'load', 0.5, 0.67, 420, 74, now),
        makeMenuButtonRaw('main', '设置', 'open_settings', 0.5, 0.77, 420, 74, now),
        makeMenuButtonRaw('main', '退出游戏', 'quit', 0.5, 0.87, 420, 74, now),
      ],
    };
  }
  if (kind === 'settings') {
    return {
      ...base,
      title: '设置',
      subtitle: 'SETTINGS',
      titleX: 0.5,
      titleY: 0.12,
      titleSize: 48,
      subtitleX: 0.5,
      subtitleY: 0.2,
      subtitleSize: 18,
      buttons: [
        makeMenuButtonRaw('settings', '窗口模式', 'pref_display_window', 0.31, 0.34, 420, 68, now),
        makeMenuButtonRaw('settings', '全屏模式', 'pref_display_fullscreen', 0.69, 0.34, 420, 68, now),
        makeMenuButtonRaw('settings', '跳过：仅已读', 'pref_skip_seen', 0.31, 0.46, 420, 68, now),
        makeMenuButtonRaw('settings', '跳过：全部', 'pref_skip_all', 0.69, 0.46, 420, 68, now),
        makeMenuButtonRaw('settings', '转场：开启', 'pref_transitions_all', 0.31, 0.58, 420, 68, now),
        makeMenuButtonRaw('settings', '转场：关闭', 'pref_transitions_none', 0.69, 0.58, 420, 68, now),
        makeMenuButtonRaw('settings', '更多设置（原生）', 'preferences', 0.31, 0.7, 420, 68, now),
        makeMenuButtonRaw('settings', '返回', 'close_menu', 0.5, 0.86, 420, 72, now),
      ],
    };
  }
  if (kind === 'ingame') {
    return {
      ...base,
      title: '游戏菜单',
      subtitle: 'IN-GAME MENU',
      titleX: 0.5,
      titleY: 0.13,
      titleSize: 46,
      subtitleX: 0.5,
      subtitleY: 0.21,
      subtitleSize: 18,
      buttons: [
        makeMenuButtonRaw('ingame', '继续游戏', 'close_menu', 0.5, 0.35, 420, 68, now),
        makeMenuButtonRaw('ingame', '保存进度', 'save', 0.5, 0.45, 420, 68, now),
        makeMenuButtonRaw('ingame', '读取进度', 'load', 0.5, 0.55, 420, 68, now),
        makeMenuButtonRaw('ingame', '设置', 'open_settings', 0.5, 0.65, 420, 68, now),
        makeMenuButtonRaw('ingame', '返回开始菜单', 'main_menu', 0.5, 0.75, 420, 68, now),
        makeMenuButtonRaw('ingame', '退出游戏', 'quit', 0.5, 0.85, 420, 68, now),
      ],
    };
  }
  return {
    ...base,
    title: '暂停',
    subtitle: 'PAUSED',
    titleX: 0.5,
    titleY: 0.17,
    titleSize: 56,
    subtitleX: 0.5,
    subtitleY: 0.26,
    subtitleSize: 20,
    buttons: [
      makeMenuButtonRaw('pause', '继续游戏', 'close_menu', 0.5, 0.38, 420, 68, now),
      makeMenuButtonRaw('pause', '保存进度', 'save', 0.5, 0.48, 420, 68, now),
      makeMenuButtonRaw('pause', '读取进度', 'load', 0.5, 0.58, 420, 68, now),
      makeMenuButtonRaw('pause', '设置', 'open_settings', 0.5, 0.68, 420, 68, now),
      makeMenuButtonRaw('pause', '返回开始菜单', 'main_menu', 0.5, 0.78, 420, 68, now),
      makeMenuButtonRaw('pause', '退出游戏', 'quit', 0.5, 0.88, 420, 68, now),
    ],
  };
}

export function makeDefaultUiSet(
  projectName = '未命名工程',
  subtitle = '',
  backgroundAssetId: string | null = null,
  now = Date.now(),
): UiSetDef {
  return {
    id: 'uiset-default',
    slug: 'default',
    name: '默认 UI',
    description: '新游戏默认使用的第一套界面，也是活动 UI 未设置时备用条件未命中后的兜底界面。',
    condition: '',
    menus: {
      main: makeDefaultMenuScreen('main', projectName, subtitle, backgroundAssetId, now),
      settings: makeDefaultMenuScreen('settings', projectName, subtitle, backgroundAssetId, now),
      ingame: makeDefaultMenuScreen('ingame', projectName, subtitle, backgroundAssetId, now),
      pause: makeDefaultMenuScreen('pause', projectName, subtitle, backgroundAssetId, now),
    },
    dialogue: makeDefaultDialogueUi(now),
    nvl: makeDefaultNvlUi(now),
    createdAt: now,
    updatedAt: now,
  };
}

export function uniqueUiSetName(project: Project, base = '新 UI 套件'): string {
  const taken = new Set(project.uiSets.map((s) => s.name));
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base} ${i}`)) i += 1;
  return `${base} ${i}`;
}

export function uniqueUiSetSlug(project: Project, base = 'set'): string {
  const taken = new Set(project.uiSets.map((s) => s.slug));
  let i = 2;
  let candidate = `${base}_${i}`;
  while (taken.has(candidate)) {
    i += 1;
    candidate = `${base}_${i}`;
  }
  return candidate;
}

/** 新建一套额外的 UI：继承默认套件的当前菜单按钮（带新 id），condition 留空待填。 */
export function makeUiSet(project: Project, name = '路线 / DLC UI'): UiSetDef {
  const now = Date.now();
  const defaultSet = project.uiSets[0];
  const base = defaultSet
    ? structuredClone(defaultSet.menus)
    : {
        main: makeDefaultMenuScreen('main', project.name, project.subtitle),
        settings: makeDefaultMenuScreen('settings'),
        ingame: makeDefaultMenuScreen('ingame'),
        pause: makeDefaultMenuScreen('pause'),
      };
  for (const kind of ['main', 'settings', 'ingame', 'pause'] as MenuKind[]) {
    base[kind].id = uid('menu');
    base[kind].kind = kind;
    base[kind].buttons = base[kind].buttons.map((b) => ({
      ...b,
      id: uid('mibtn'),
      createdAt: now,
      updatedAt: now,
    }));
    base[kind].createdAt = now;
    base[kind].updatedAt = now;
  }
  return {
    id: uid('uiset'),
    slug: uniqueUiSetSlug(project),
    name: uniqueUiSetName(project, name),
    description: '',
    condition: '',
    menus: base,
    dialogue: cloneDialogueUi(defaultSet?.dialogue, now),
    nvl: cloneNvlUi(defaultSet?.nvl, now),
    createdAt: now,
    updatedAt: now,
  };
}

export function makeStudioLogo(now = Date.now()): StudioLogoDef {
  return {
    id: uid('logo'),
    name: '工作室 Logo',
    imageAssetId: null,
    title: 'Studio',
    subtitle: 'PRESENTS',
    backgroundColor: '#0b0a10',
    textColor: '#f5efe2',
    hintText: '点击继续',
    duration: 2.4,
    fade: logoFade(0.5),
    allowSkip: true,
    note: '',
    createdAt: now,
    updatedAt: now,
  };
}

export function makeDefaultOpening(withDemoLogo = false, now = Date.now()): OpeningConfig {
  if (!withDemoLogo) return { logos: [], createdAt: now, updatedAt: now };
  return {
    logos: [
      {
        id: 'logo-stagelab-demo',
        name: 'StageLab 示例开场',
        imageAssetId: null,
        title: 'StageLab',
        subtitle: 'PRESENTS',
        backgroundColor: '#0b0a10',
        textColor: '#f5efe2',
        hintText: '点击继续',
        duration: logoDuration(2.4),
        fade: 0.5,
        allowSkip: true,
        note: '演示开场；可在「开场与菜单」页替换为工作室 Logo 图片，或删除整个开场。',
        createdAt: now,
        updatedAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

export function nextGraphPosition(project: Project): { x: number; y: number } {
  const count = project.stages.length;
  return { x: 70 + (count % 3) * 320, y: 70 + Math.floor(count / 3) * 180 };
}

export function makeDefaultDraftFromCharacter(project: Project, characterId: string): { character: CharacterDef | undefined } {
  return { character: getCharacter(project, characterId) };
}
