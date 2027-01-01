import { create } from 'zustand';
import type {
  AchievementDef,
  AppTab,
  Asset,
  AssetKind,
  CharacterDef,
  DialogueNameboxDef,
  DialogueQuickAction,
  DialogueUiButtonDef,
  DialogueUiDef,
  DialogueUiMode,
  DialogueUiPanelDef,
  NvlUiDef,
  EffectType,
  FeatureDef,
  FeatureKind,
  MenuActionType,
  MenuButtonDef,
  MenuKind,
  MenuScreenDef,
  OpeningConfig,
  Project,
  ScriptFile,
  Stage,
  StageEvent,
  StudioLogoDef,
  TypographySettings,
  UiButtonDef,
  UiSetDef,
  VariableDef,
} from './types';
import { CATEGORY_LABEL, EFFECT_LABEL } from './types';
import { createBlankProject, createSeedProject } from './seed';
import { loadStoredProject, saveStoredProject } from './lib/storage';
import { addLog } from './lib/logger';
import { deriveSteamApiName } from './lib/steamAchievements';
import type { WriterImportPlan } from './lib/writerImport';
import {
  computeStageLength,
  getStage,
  getVariable,
  labelOfStage,
} from './lib/compiler';
import {
  computeVarsAt,
  initialVars,
  applyVarAction,
  nextChoiceAfter,
  type VarState,
} from './lib/preview';
import {
  createEventForAsset,
  createEventOfType,
  createPresetEffectEvent,
  createPresetSfxEvent,
  cloneUiButton,
  defaultMenuButtonStyle,
  makeDialogueUiButton,
  makeDefaultOpening,
  makeDefaultUiSet,
  makeFeature,
  makeMenuButton,
  makeStage,
  makeStudioLogo,
  makeUiSet,
  makeUiButton,
  nextGraphPosition,
  pythonTag,
  uniqueAssetFileName,
  uniqueStageLabel,
  uniqueValue,
  uniqueVariableName,
  uid,
  uniqueUiSetName,
  uniqueUiSetSlug,
  type InsertKind,
} from './lib/factories';
import { normalizeTypography } from './lib/fonts';
import { normalizePositionPreset } from './lib/placement';
import {
  DIALOGUE_QUICK_ACTIONS,
  clampDialogueBorderWidth,
  clampDialogueCenterX,
  clampDialogueCenterY,
  clampDialogueHeight,
  clampDialogueImageBorder,
  clampDialogueLineSpacing,
  clampDialogueOpacity,
  clampDialoguePadding,
  clampDialogueRadius,
  clampDialogueScale,
  clampDialogueWidth,
} from './lib/dialogueUi';
import {
  MENU_ACTIONS_BY_KIND,
  MENU_KIND_ORDER,
  logoDuration,
  logoFade,
  menuActionNeedsTarget,
  menuActionUsesFeature,
  uiSetAtTime,
} from './lib/frontend';
import { UI_BUTTON_STYLE_DEFAULTS, clampButtonCenter, clampButtonSize, sanitizeUiIdentifier } from './lib/ui';

export type ModalType = 'help' | 'export' | 'new-project' | 'characters' | 'typography' | 'shortcuts' | 'lint' | 'renpy-link';
export type ThemeMode = 'dark' | 'light';

export interface ToastState {
  id: string;
  kind: 'success' | 'error' | 'info';
  message: string;
}

export interface ConfirmState {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}

interface MutateOptions {
  history?: boolean;
  mergeKey?: string;
}

interface AppState {
  project: Project;
  hydrated: boolean;
  saveStatus: 'saved' | 'saving' | 'error';
  past: Project[];
  future: Project[];
  lastMergeKey?: string;
  lastMergeAt: number;

  activeTab: AppTab;
  selectedStageId: string;
  selectedEventId: string | null;
  selectedFeatureId: string | null;
  selectedUiButtonId: string | null;
  /** 当前在界面 / 开场与菜单页选中的 UI 套件 */
  selectedUiSetId: string;
  stageSidebarTab: 'stages' | 'assets';

  playhead: number;
  playing: boolean;
  loop: boolean;
  playbackRate: number;
  previewVolume: number;
  muted: boolean;
  debugMode: boolean;
  showGuides: boolean;
  timelineZoom: number;
  snap: boolean;
  snapStep: number;
  previewVarsBase: VarState | null;
  previewVarsStageId: string | null;
  /** 预览中从选项跳转时带入的当前 UI 套件 id；与 previewVarsStageId 一起判断 */
  previewUiSetBase: string | null;

  selectedAssetId: string | null;
  assetFilter: AssetKind | 'all';
  assetSearch: string;

  selectedVariableId: string | null;

  selectedScriptFile: string;
  scriptAnnotations: boolean;
  theme: ThemeMode;
  logPanelOpen: boolean;

  modal: ModalType | null;
  confirm: ConfirmState | null;
  toast: ToastState | null;
  /** 快速编辑弹窗当前编辑的事件 id（由右键菜单或快捷入口打开） */
  quickEditEventId: string | null;

  // lifecycle
  hydrate: () => Promise<void>;
  mutate: (fn: (draft: Project) => void, opts?: MutateOptions) => void;
  checkpoint: () => void;
  commitTransient: () => void;
  patchEventTransient: (eventId: string, patch: Partial<StageEvent>) => void;
  patchStageTransient: (id: string, patch: Partial<Stage>) => void;
  insertAssetAt: (assetId: string, opts?: { start?: number; x?: number; y?: number }) => void;
  undo: () => void;
  redo: () => void;
  setProjectMeta: (patch: Partial<Pick<Project, 'name' | 'subtitle' | 'author' | 'nvlRetro'>>) => void;
  /** 修改 Steam App ID（成就页用）；不会联网验证，也不保存任何 Steam 凭据。 */
  setSteamAppId: (appId: string) => void;
  /** 修改 ADV / NVL 全局字体引用（字体素材 id 或 null）。 */
  setTypography: (patch: Partial<TypographySettings>) => void;
  importProjectObject: (raw: unknown) => { ok: boolean; error?: string };
  /** 应用由写作 App 草稿生成的导入计划（见 src/lib/writerImport.ts）；重置历史并保存。 */
  applyWriterImport: (plan: WriterImportPlan) => void;
  newProject: (kind: 'demo' | 'blank', name?: string) => void;

  // navigation
  setActiveTab: (tab: AppTab) => void;
  selectStage: (id: string, opts?: { keepVars?: boolean }) => void;
  openStageFromGraph: (id: string) => void;
  selectEvent: (id: string | null) => void;
  selectFeature: (id: string | null) => void;
  selectUiButton: (id: string | null) => void;
  setStageSidebarTab: (tab: 'stages' | 'assets') => void;

  // features / UI buttons
  addFeature: (kind: FeatureKind) => string;
  updateFeature: (id: string, patch: Partial<FeatureDef>, opts?: MutateOptions) => void;
  deleteFeature: (id: string) => void;
  addUiButton: (featureId: string, stageId?: string) => string | null;
  updateUiButton: (id: string, patch: Partial<UiButtonDef>, opts?: MutateOptions) => void;
  deleteUiButton: (id: string) => void;

  // opening / menus / UI sets
  selectUiSet: (id: string) => void;
  addUiSet: () => string;
  duplicateUiSet: (id: string) => string;
  updateUiSet: (id: string, patch: Partial<Pick<UiSetDef, 'name' | 'description' | 'condition'>>) => void;
  deleteUiSet: (id: string) => void;
  moveUiSet: (id: string, dir: -1 | 1) => void;
  addStudioLogo: () => string;
  updateStudioLogo: (id: string, patch: Partial<StudioLogoDef>) => void;
  deleteStudioLogo: (id: string) => void;
  moveStudioLogo: (id: string, dir: -1 | 1) => void;
  updateMenuScreen: (setId: string, kind: MenuKind, patch: Partial<Omit<MenuScreenDef, 'id' | 'kind' | 'buttons'>>) => void;
  addMenuButton: (setId: string, kind: MenuKind) => string | null;
  duplicateMenuButton: (setId: string, kind: MenuKind, buttonId: string) => string | null;
  updateMenuButton: (setId: string, kind: MenuKind, buttonId: string, patch: Partial<MenuButtonDef>, opts?: MutateOptions) => void;
  deleteMenuButton: (setId: string, kind: MenuKind, buttonId: string) => void;
  setDialogueUiEnabled: (enabled: boolean) => void;
  updateDialoguePanel: (
    setId: string,
    mode: DialogueUiMode,
    part: 'window' | 'namebox',
    patch: Partial<DialogueUiPanelDef> & { enabled?: boolean },
    opts?: MutateOptions,
  ) => void;
  updateDialogueNvlSettings: (setId: string, patch: Partial<Pick<NvlUiDef, 'lineSpacing'>>, opts?: MutateOptions) => void;
  addDialogueButton: (setId: string, mode: DialogueUiMode) => string | null;
  duplicateDialogueButton: (setId: string, mode: DialogueUiMode, buttonId: string) => string | null;
  updateDialogueButton: (
    setId: string,
    mode: DialogueUiMode,
    buttonId: string,
    patch: Partial<DialogueUiButtonDef>,
    opts?: MutateOptions,
  ) => void;
  deleteDialogueButton: (setId: string, mode: DialogueUiMode, buttonId: string) => void;

  // playback
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  tick: (deltaSeconds: number) => void;
  seek: (t: number, opts?: { pause?: boolean }) => void;
  restartPreview: () => void;
  setPlaybackRate: (rate: number) => void;
  setLoop: (loop: boolean) => void;
  setPreviewVolume: (volume: number) => void;
  setMuted: (muted: boolean) => void;
  toggleDebug: () => void;
  toggleGuides: () => void;
  setTimelineZoom: (zoom: number) => void;
  setSnap: (snap: boolean) => void;
  setSnapStep: (step: number) => void;
  chooseOption: (choiceEventId: string, optionId: string) => void;

  // stages
  addStage: (opts?: { name?: string; backgroundAssetId?: string | null; graph?: { x: number; y: number }; open?: boolean }) => string;
  duplicateStage: (id: string) => void;
  deleteStage: (id: string) => void;
  updateStage: (id: string, patch: Partial<Stage>, opts?: MutateOptions) => void;
  setStartStage: (id: string) => void;
  connectStages: (fromId: string, toId: string | null) => void;
  updateStageGraph: (id: string, pos: { x: number; y: number }) => void;

  // events
  insertEvent: (kind: InsertKind, start?: number) => void;
  updateEvent: (eventId: string, patch: Partial<StageEvent>, opts?: MutateOptions) => void;
  removeEvent: (eventId: string) => void;
  duplicateEvent: (eventId: string) => void;
  /** 在指定时间插入一个右键快捷预设演出特效；返回新事件 id。 */
  insertPresetEffect: (effect: EffectType, start: number, preset?: { duration?: number; intensity?: number }) => string | null;
  /** 在指定时间插入一个右键快捷音效；返回新事件 id。 */
  insertPresetSfx: (assetId: string, start: number) => string | null;
  openQuickEdit: (eventId: string) => void;
  closeQuickEdit: () => void;

  // assets
  addAsset: (asset: Asset) => void;
  addAssets: (assets: Asset[], warnings?: string[]) => void;
  updateAsset: (id: string, patch: Partial<Asset>, opts?: MutateOptions) => void;
  deleteAsset: (id: string) => void;
  setAssetFilter: (kind: AssetKind | 'all') => void;
  setAssetSearch: (search: string) => void;
  selectAsset: (id: string | null) => void;

  // variables
  addVariable: () => void;
  updateVariable: (id: string, patch: Partial<VariableDef>, opts?: MutateOptions) => void;
  deleteVariable: (id: string) => void;
  selectVariable: (id: string | null) => void;

  // characters
  addCharacter: (kind: CharacterDef['kind']) => void;
  updateCharacter: (id: string, patch: Partial<CharacterDef>, opts?: MutateOptions) => void;
  renameCharacter: (oldId: string, newId: string) => { ok: boolean; error?: string };
  deleteCharacter: (id: string) => void;

  // scripts
  setSelectedScriptFile: (name: string) => void;
  setScriptAnnotations: (value: boolean) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setLogPanelOpen: (open: boolean) => void;
  toggleLogPanel: () => void;
  setScriptOverride: (name: string, content: string) => void;
  resetScriptOverride: (name: string) => void;
  addCustomFile: (name: string, content?: string) => { ok: boolean; error?: string };
  importScriptFile: (fileName: string, content: string) => { ok: boolean; error?: string };
  updateCustomFile: (id: string, content: string) => void;
  deleteCustomFile: (id: string) => void;

  // ui
  openModal: (modal: ModalType) => void;
  closeModal: () => void;
  askConfirm: (confirm: ConfirmState) => void;
  closeConfirm: () => void;
  showToast: (message: string, kind?: ToastState['kind']) => void;
  dismissToast: (id: string) => void;
}

const GENERATED_NAMES = ['script.rpy', 'stage_characters.rpy', 'stage_variables.rpy', 'stage_transforms.rpy', 'stage_effects.rpy', 'stage_ui.rpy'];
const SCRIPT_NAME_RE = /^[A-Za-z0-9_\-./]+\.rpy$/;

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    return window.localStorage.getItem('stagelab.theme') === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f3efe6' : '#0c0e14');
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleSave(project: Project, set: (partial: Partial<AppState>) => void, get: () => AppState): void {
  set({ saveStatus: 'saving' });
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const snapshot = get().project;
    try {
      await saveStoredProject(snapshot);
      if (get().project === snapshot) set({ saveStatus: 'saved' });
    } catch {
      addLog('error', 'app', '自动保存失败：无法写入浏览器 IndexedDB。请导出工程 JSON 备份并检查浏览器存储配额 / 隐私模式限制。');
      if (get().project === snapshot) set({ saveStatus: 'error' });
    }
  }, 600);
}

function sortStageEvents(stage: Stage): void {
  stage.events = stage.events.slice().sort((a, b) => a.start - b.start);
}

function clampPlayheadForProject(project: Project, stageId: string, t: number): number {
  const stage = project.stages.find((s) => s.id === stageId);
  if (!stage) return 0;
  return Math.max(0, Math.min(t, computeStageLength(stage)));
}

function sanitizeMenuButton(raw: unknown, kind: MenuKind, fallback: MenuButtonDef, usedIds: Set<string>): MenuButtonDef {
  const r = raw && typeof raw === 'object' ? (raw as Partial<MenuButtonDef>) : {};
  const allowed = Array.from(new Set(MENU_KIND_ORDER.flatMap((k) => MENU_ACTIONS_BY_KIND[k]))) as string[];
  let id = typeof r.id === 'string' && r.id && !usedIds.has(r.id) ? r.id : uid('mibtn');
  usedIds.add(id);
  const size = clampButtonSize(
    typeof r.width === 'number' && Number.isFinite(r.width) ? r.width : fallback.width,
    typeof r.height === 'number' && Number.isFinite(r.height) ? r.height : fallback.height,
  );
  const center = clampButtonCenter({
    x: typeof r.x === 'number' && Number.isFinite(r.x) ? r.x : fallback.x,
    y: typeof r.y === 'number' && Number.isFinite(r.y) ? r.y : fallback.y,
    width: size.width,
    height: size.height,
  });
  const style = defaultMenuButtonStyle(kind);
  return {
    id,
    name: typeof r.name === 'string' ? r.name : fallback.name,
    label: typeof r.label === 'string' ? r.label : fallback.label,
    action: (typeof r.action === 'string' && allowed.includes(r.action) ? r.action : fallback.action) as MenuActionType,
    featureId: typeof r.featureId === 'string' ? r.featureId : fallback.featureId ?? null,
    target: typeof r.target === 'string' ? r.target : fallback.target ?? '',
    x: center.x,
    y: center.y,
    width: size.width,
    height: size.height,
    backgroundColor: typeof r.backgroundColor === 'string' ? r.backgroundColor : fallback.backgroundColor || style.backgroundColor,
    hoverColor: typeof r.hoverColor === 'string' ? r.hoverColor : fallback.hoverColor || style.hoverColor,
    textColor: typeof r.textColor === 'string' ? r.textColor : fallback.textColor || style.textColor,
    borderColor: typeof r.borderColor === 'string' ? r.borderColor : fallback.borderColor || style.borderColor,
    borderWidth: typeof r.borderWidth === 'number' ? r.borderWidth : fallback.borderWidth,
    radius: typeof r.radius === 'number' ? r.radius : fallback.radius,
    fontSize: typeof r.fontSize === 'number' ? r.fontSize : fallback.fontSize,
    visibleCondition: typeof r.visibleCondition === 'string' ? r.visibleCondition : fallback.visibleCondition || '',
    note: typeof r.note === 'string' ? r.note : fallback.note || '',
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
  };
}

function sanitizeMenuScreen(
  raw: unknown,
  kind: MenuKind,
  fallback: MenuScreenDef,
  usedButtonIds: Set<string>,
): MenuScreenDef {
  const r = raw && typeof raw === 'object' ? (raw as Partial<MenuScreenDef>) : {};
  const rawButtons = Array.isArray(r.buttons) ? r.buttons : fallback.buttons;
  const fallbackButton = fallback.buttons[0] ?? makeMenuButton(kind);
  const buttons = rawButtons.map((b, index) => sanitizeMenuButton(b, kind, fallback.buttons[index] ?? fallbackButton, usedButtonIds));
  const num = (value: unknown, fb: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fb);
  const str = (value: unknown, fb: string) => (typeof value === 'string' ? value : fb);
  return {
    id: str(r.id, fallback.id),
    kind,
    title: str(r.title, fallback.title),
    subtitle: str(r.subtitle, fallback.subtitle),
    backgroundAssetId: typeof r.backgroundAssetId === 'string' ? r.backgroundAssetId : r.backgroundAssetId === null ? null : fallback.backgroundAssetId,
    backgroundColor: str(r.backgroundColor, fallback.backgroundColor),
    overlayColor: str(r.overlayColor, fallback.overlayColor),
    overlayOpacity: num(r.overlayOpacity, fallback.overlayOpacity),
    titleX: num(r.titleX, fallback.titleX),
    titleY: num(r.titleY, fallback.titleY),
    titleSize: num(r.titleSize, fallback.titleSize),
    titleColor: str(r.titleColor, fallback.titleColor),
    subtitleX: num(r.subtitleX, fallback.subtitleX),
    subtitleY: num(r.subtitleY, fallback.subtitleY),
    subtitleSize: num(r.subtitleSize, fallback.subtitleSize),
    subtitleColor: str(r.subtitleColor, fallback.subtitleColor),
    buttons,
    createdAt: num(r.createdAt, fallback.createdAt),
    updatedAt: num(r.updatedAt, fallback.updatedAt),
  };
}

function sanitizeDialoguePanel(raw: unknown, fallback: DialogueUiPanelDef): DialogueUiPanelDef {
  const r = raw && typeof raw === 'object' ? (raw as Partial<DialogueUiPanelDef>) : {};
  const num = (value: unknown, fb: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fb);
  const str = (value: unknown, fb: string) => (typeof value === 'string' ? value : fb);
  return {
    backgroundAssetId:
      typeof r.backgroundAssetId === 'string'
        ? r.backgroundAssetId
        : r.backgroundAssetId === null
          ? null
          : fallback.backgroundAssetId,
    backgroundColor: str(r.backgroundColor, fallback.backgroundColor),
    borderColor: str(r.borderColor, fallback.borderColor),
    borderWidth: clampDialogueBorderWidth(num(r.borderWidth, fallback.borderWidth)),
    radius: clampDialogueRadius(num(r.radius, fallback.radius)),
    backgroundOpacity: clampDialogueOpacity(num(r.backgroundOpacity, fallback.backgroundOpacity)),
    padding: clampDialoguePadding(num(r.padding, fallback.padding)),
    imageBorder: clampDialogueImageBorder(num(r.imageBorder, fallback.imageBorder)),
    x: clampDialogueCenterX(num(r.x, fallback.x)),
    y: clampDialogueCenterY(num(r.y, fallback.y)),
    width: clampDialogueWidth(num(r.width, fallback.width)),
    height: clampDialogueHeight(num(r.height, fallback.height)),
    scale: clampDialogueScale(num(r.scale, fallback.scale)),
  };
}

function sanitizeDialogueNamebox(raw: unknown, fallback: DialogueNameboxDef): DialogueNameboxDef {
  const r = raw && typeof raw === 'object' ? (raw as Partial<DialogueNameboxDef>) : {};
  return {
    ...sanitizeDialoguePanel(r, fallback),
    enabled: typeof r.enabled === 'boolean' ? r.enabled : fallback.enabled,
  };
}

function sanitizeDialogueButton(
  raw: unknown,
  fallback: DialogueUiButtonDef,
  usedIds: Set<string>,
): DialogueUiButtonDef {
  const r = raw && typeof raw === 'object' ? (raw as Partial<DialogueUiButtonDef>) : {};
  let id = typeof r.id === 'string' && r.id && !usedIds.has(r.id) ? r.id : uid('duibtn');
  if (usedIds.has(id)) id = uid('duibtn');
  usedIds.add(id);
  const num = (value: unknown, fb: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fb);
  const str = (value: unknown, fb: string) => (typeof value === 'string' ? value : fb);
  const size = clampButtonSize(num(r.width, fallback.width), num(r.height, fallback.height));
  const center = clampButtonCenter({
    x: num(r.x, fallback.x),
    y: num(r.y, fallback.y),
    width: size.width,
    height: size.height,
  });
  const action: DialogueQuickAction =
    typeof r.action === 'string' && (DIALOGUE_QUICK_ACTIONS as string[]).includes(r.action)
      ? (r.action as DialogueQuickAction)
      : fallback.action;
  return {
    id,
    label: str(r.label, fallback.label),
    action,
    x: center.x,
    y: center.y,
    width: size.width,
    height: size.height,
    backgroundColor: str(r.backgroundColor, fallback.backgroundColor),
    hoverColor: str(r.hoverColor, fallback.hoverColor),
    textColor: str(r.textColor, fallback.textColor),
    borderColor: str(r.borderColor, fallback.borderColor),
    borderWidth: Math.max(0, Math.min(6, num(r.borderWidth, fallback.borderWidth))),
    radius: Math.max(0, Math.min(32, num(r.radius, fallback.radius))),
    fontSize: Math.max(12, Math.min(72, num(r.fontSize, fallback.fontSize))),
    note: str(r.note, fallback.note ?? ''),
    createdAt: num(r.createdAt, fallback.createdAt),
    updatedAt: num(r.updatedAt, fallback.updatedAt),
  };
}

function sanitizeDialogueButtons(
  raw: unknown,
  fallback: DialogueUiButtonDef[],
  usedIds: Set<string>,
  mode: DialogueUiMode,
): DialogueUiButtonDef[] {
  const fallbackButton = fallback[0] ?? makeDialogueUiButton(mode, []);
  const items = Array.isArray(raw) ? raw.filter((x) => x && typeof x === 'object') : fallback.map(() => ({}));
  return items.map((item, index) => sanitizeDialogueButton(item, fallback[index] ?? fallbackButton, usedIds));
}

function sanitizeDialogueUi(raw: unknown, fallback: DialogueUiDef, usedIds: Set<string>): DialogueUiDef {
  const r = raw && typeof raw === 'object' ? (raw as Partial<DialogueUiDef>) : {};
  return {
    window: sanitizeDialoguePanel(r.window, fallback.window),
    namebox: sanitizeDialogueNamebox(r.namebox, fallback.namebox),
    buttons: sanitizeDialogueButtons(r.buttons, fallback.buttons, usedIds, 'adv'),
  };
}

function sanitizeNvlUi(raw: unknown, fallback: NvlUiDef, usedIds: Set<string>): NvlUiDef {
  const r = raw && typeof raw === 'object' ? (raw as Partial<NvlUiDef>) : {};
  return {
    window: sanitizeDialoguePanel(r.window, fallback.window),
    buttons: sanitizeDialogueButtons(r.buttons, fallback.buttons, usedIds, 'nvl'),
    lineSpacing: clampDialogueLineSpacing(
      typeof r.lineSpacing === 'number' && Number.isFinite(r.lineSpacing) ? r.lineSpacing : fallback.lineSpacing,
    ),
  };
}

function sanitizeDialogueUiSettings(raw: unknown): Project['dialogueUi'] {
  const r = raw && typeof raw === 'object' ? (raw as { enabled?: unknown }) : {};
  return { enabled: r.enabled === true };
}

function clampDialoguePanelPatch(
  patch: Partial<DialogueUiPanelDef> & { enabled?: boolean },
): Partial<DialogueUiPanelDef> & { enabled?: boolean } {
  const out = { ...patch };
  if (out.x !== undefined) out.x = clampDialogueCenterX(out.x);
  if (out.y !== undefined) out.y = clampDialogueCenterY(out.y) as number;
  if (out.width !== undefined) out.width = clampDialogueWidth(out.width);
  if (out.height !== undefined) out.height = clampDialogueHeight(out.height);
  if (out.scale !== undefined) out.scale = clampDialogueScale(out.scale);
  if (out.padding !== undefined) out.padding = clampDialoguePadding(out.padding);
  if (out.imageBorder !== undefined) out.imageBorder = clampDialogueImageBorder(out.imageBorder);
  if (out.backgroundOpacity !== undefined) out.backgroundOpacity = clampDialogueOpacity(out.backgroundOpacity);
  if (out.borderWidth !== undefined) out.borderWidth = clampDialogueBorderWidth(out.borderWidth);
  if (out.radius !== undefined) out.radius = clampDialogueRadius(out.radius);
  return out;
}

function sanitizeUiSets(raw: unknown, fallback: UiSetDef): UiSetDef[] {
  const items = Array.isArray(raw) ? raw.filter((x) => x && typeof x === 'object') : [];
  if (!items.length) return [structuredClone(fallback)];
  const usedIds = new Set<string>();
  const usedSlugs = new Set<string>();
  const usedButtonIds = new Set<string>();
  const usedDialogueButtonIds = new Set<string>();
  const result: UiSetDef[] = [];
  items.forEach((item, index) => {
    const r = item as Partial<UiSetDef>;
    let id = typeof r.id === 'string' && r.id && !usedIds.has(r.id) ? r.id : index === 0 ? fallback.id : uid('uiset');
    if (usedIds.has(id)) id = uid('uiset');
    usedIds.add(id);
    let slug = index === 0 ? 'default' : sanitizeUiIdentifier(typeof r.slug === 'string' ? r.slug : '', `set_${index + 1}`);
    if (!slug) slug = index === 0 ? 'default' : `set_${index + 1}`;
    if (usedSlugs.has(slug)) {
      let n = 2;
      while (usedSlugs.has(`${slug}_${n}`)) n += 1;
      slug = `${slug}_${n}`;
    }
    usedSlugs.add(slug);
    const rawMenus = r.menus && typeof r.menus === 'object' ? (r.menus as Partial<Record<MenuKind, unknown>>) : {};
    const menus = {} as Record<MenuKind, MenuScreenDef>;
    for (const kind of MENU_KIND_ORDER) {
      menus[kind] = sanitizeMenuScreen(rawMenus[kind], kind, fallback.menus[kind], usedButtonIds);
    }
    const dialogue = sanitizeDialogueUi((r as Partial<UiSetDef>).dialogue, fallback.dialogue, usedDialogueButtonIds);
    const nvl = sanitizeNvlUi((r as Partial<UiSetDef>).nvl, fallback.nvl, usedDialogueButtonIds);
    result.push({
      id,
      slug,
      name: typeof r.name === 'string' && r.name.trim() ? r.name : index === 0 ? fallback.name : `UI 套件 ${index + 1}`,
      description: typeof r.description === 'string' ? r.description : '',
      condition: index === 0 ? '' : typeof r.condition === 'string' ? r.condition : '',
      menus,
      dialogue,
      nvl,
      createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
      updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
    });
  });
  return result;
}

function sanitizeOpening(raw: unknown): OpeningConfig {
  const now = Date.now();
  const base = makeDefaultOpening(false, now);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<OpeningConfig>;
  const items = Array.isArray(r.logos) ? r.logos.filter((x) => x && typeof x === 'object') : [];
  const usedIds = new Set<string>();
  const logos: StudioLogoDef[] = items.map((item, index) => {
    const l = item as Partial<StudioLogoDef>;
    const fb = makeStudioLogo(now);
    let id = typeof l.id === 'string' && l.id && !usedIds.has(l.id) ? l.id : index === 0 && !usedIds.has('logo-stagelab-demo') ? 'logo-stagelab-demo' : uid('logo');
    if (usedIds.has(id)) id = uid('logo');
    usedIds.add(id);
    return {
      id,
      name: typeof l.name === 'string' ? l.name : fb.name,
      imageAssetId: typeof l.imageAssetId === 'string' ? l.imageAssetId : null,
      title: typeof l.title === 'string' ? l.title : fb.title,
      subtitle: typeof l.subtitle === 'string' ? l.subtitle : fb.subtitle,
      backgroundColor: typeof l.backgroundColor === 'string' ? l.backgroundColor : fb.backgroundColor,
      textColor: typeof l.textColor === 'string' ? l.textColor : fb.textColor,
      hintText: typeof l.hintText === 'string' ? l.hintText : fb.hintText,
      duration: logoDuration(typeof l.duration === 'number' ? l.duration : fb.duration, fb.duration),
      fade: logoFade(typeof l.fade === 'number' ? l.fade : fb.fade, fb.fade),
      allowSkip: typeof l.allowSkip === 'boolean' ? l.allowSkip : fb.allowSkip,
      note: typeof l.note === 'string' ? l.note : '',
      createdAt: typeof l.createdAt === 'number' ? l.createdAt : now,
      updatedAt: typeof l.updatedAt === 'number' ? l.updatedAt : now,
    };
  });
  return {
    logos,
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : now,
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : now,
  };
}

export function sanitizeImportedProject(raw: unknown): Project {
  if (!raw || typeof raw !== 'object') throw new Error('JSON 根节点不是对象');
  const r = raw as Partial<Project> & Record<string, unknown>;
  if (r.schemaVersion !== 1) throw new Error('不是 StageLab v1 工程文件（schemaVersion 必须为 1）');
  if (!Array.isArray(r.stages)) throw new Error('工程缺少 stages 数组');
  if (!Array.isArray(r.assets)) throw new Error('工程缺少 assets 数组');
  if (!Array.isArray(r.characters)) throw new Error('工程缺少 characters 数组');
  if (!Array.isArray(r.variables)) throw new Error('工程缺少 variables 数组');
  if (r.stages.length === 0) throw new Error('工程至少需要一个舞台');
  for (const s of r.stages as Stage[]) {
    if (!s || typeof s !== 'object' || typeof s.id !== 'string' || !Array.isArray(s.events)) throw new Error('舞台数据结构不完整');
  }
  const projectName = typeof r.name === 'string' && r.name.trim() ? r.name : '导入的工程';
  const projectSubtitle = typeof r.subtitle === 'string' ? r.subtitle : '';
  const rawAssets = Array.isArray(r.assets) ? (r.assets as Asset[]) : [];
  const assets = rawAssets.map((asset) => {
    const next: Asset = { ...asset };
    const preset = normalizePositionPreset(asset.positionPreset);
    if (preset) next.positionPreset = preset;
    else if ('positionPreset' in next) next.positionPreset = null;
    if (Number.isFinite(asset.defaultX)) {
      next.defaultX = Math.max(-0.2, Math.min(1.2, Math.round((asset.defaultX as number) * 1000) / 1000));
    } else {
      delete next.defaultX;
    }
    if (Number.isFinite(asset.defaultY)) {
      next.defaultY = Math.max(-0.2, Math.min(1.2, Math.round((asset.defaultY as number) * 1000) / 1000));
    } else {
      delete next.defaultY;
    }
    return next;
  });
  const fallbackBackground = rawAssets.find((a) => a && a.kind === 'background')?.id ?? null;
  const base = createBlankProject(projectName);
  const fallbackSet = makeDefaultUiSet(projectName, projectSubtitle, fallbackBackground, Date.now());
  const uiSets = sanitizeUiSets(r.uiSets, fallbackSet);
  const opening = sanitizeOpening(r.opening);
  const defaultSetId = uiSets[0]?.id || '';
  const rawButtons = Array.isArray(r.uiButtons) ? (r.uiButtons as UiButtonDef[]) : [];
  const uiButtons = rawButtons.map((b) => ({
    ...b,
    uiSetId: b && typeof b.uiSetId === 'string' && uiSets.some((s) => s.id === b.uiSetId) ? b.uiSetId : defaultSetId,
  }));
  return {
    ...base,
    ...r,
    schemaVersion: 1,
    id: typeof r.id === 'string' ? r.id : base.id,
    name: projectName,
    subtitle: projectSubtitle,
    author: typeof r.author === 'string' ? r.author : '',
    resolution: r.resolution && typeof r.resolution.width === 'number' && typeof r.resolution.height === 'number'
      ? r.resolution
      : { width: 1920, height: 1080 },
    startStageId: typeof r.startStageId === 'string' ? r.startStageId : (r.stages[0] as Stage).id,
    assets,
    characters: (r.characters as CharacterDef[]).map((c) => ({
      ...c,
      textColor: typeof c.textColor === 'string' && c.textColor.trim() ? c.textColor.trim() : undefined,
      fontId: typeof c.fontId === 'string' && c.fontId.trim() ? c.fontId.trim() : null,
    })),
    variables: r.variables as VariableDef[],
    stages: (r.stages as Stage[]).map((s) => ({
      ...s,
      graph: s.graph && typeof s.graph.x === 'number' ? s.graph : { x: 80, y: 80 },
      nextStageId: s.nextStageId ?? null,
      transition: s.transition ?? 'fade',
      duration: typeof s.duration === 'number' ? s.duration : 20,
      events: Array.isArray(s.events)
        ? s.events.map((event) => {
            if (!event || (event as StageEvent).type !== 'sprite') return event;
            const sprite = event as Extract<StageEvent, { type: 'sprite' }>;
            const preset = normalizePositionPreset(sprite.positionPreset);
            if (preset) return { ...sprite, positionPreset: preset };
            if ('positionPreset' in sprite) return { ...sprite, positionPreset: null };
            return sprite;
          })
        : [],
    })),
    customFiles: Array.isArray(r.customFiles) ? (r.customFiles as ScriptFile[]) : [],
    scriptOverrides: r.scriptOverrides && typeof r.scriptOverrides === 'object' ? (r.scriptOverrides as Record<string, string>) : {},
    features: Array.isArray(r.features)
      ? (r.features as FeatureDef[]).map((f) => ({
          ...f,
          achievements: Array.isArray(f.achievements)
            ? (f.achievements as AchievementDef[]).map((ach) => ({
                ...ach,
                steamApiName:
                  typeof ach.steamApiName === 'string' && ach.steamApiName.trim()
                    ? ach.steamApiName
                    : deriveSteamApiName(ach.id || 'ACHIEVEMENT'),
                rare: ach.rare === true,
                iconAssetId: typeof ach.iconAssetId === 'string' ? ach.iconAssetId : null,
              }))
            : [],
        }))
      : [],
    uiButtons,
    uiSets,
    dialogueUi: sanitizeDialogueUiSettings(r.dialogueUi),
    opening,
    steam: {
      appId:
        r.steam && typeof r.steam === 'object' && typeof (r.steam as { appId?: unknown }).appId === 'string'
          ? (r.steam as { appId: string }).appId
          : '',
    },
    typography: normalizeTypography(r.typography),
    nvlRetro: typeof r.nvlRetro === 'boolean' ? r.nvlRetro : true,
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : nowIso(),
    updatedAt: nowIso(),
  };
}

function nowIso(): string {
  return new Date().toISOString();
}

export const useApp = create<AppState>((set, get) => ({
  project: createSeedProject(),
  hydrated: false,
  saveStatus: 'saved',
  past: [],
  future: [],
  lastMergeKey: undefined,
  lastMergeAt: 0,

  activeTab: 'stage',
  selectedStageId: 'stage-classroom',
  selectedEventId: null,
  selectedFeatureId: null,
  selectedUiButtonId: null,
  selectedUiSetId: 'uiset-default',
  stageSidebarTab: 'stages',

  playhead: 0,
  playing: false,
  loop: false,
  playbackRate: 1,
  previewVolume: 0.85,
  muted: false,
  debugMode: false,
  showGuides: false,
  timelineZoom: 24,
  snap: true,
  snapStep: 0.1,
  previewVarsBase: null,
  previewVarsStageId: null,
  previewUiSetBase: null,

  selectedAssetId: null,
  assetFilter: 'all',
  assetSearch: '',

  selectedVariableId: null,

  selectedScriptFile: 'script.rpy',
  scriptAnnotations: true,
  theme: readInitialTheme(),
  logPanelOpen: false,

  modal: null,
  confirm: null,
  toast: null,
  quickEditEventId: null,

  // ---------------------------------------------------------------------------------------- lifecycle
  hydrate: async () => {
    const storedRaw = await loadStoredProject();
    let stored: Project | null = null;
    if (storedRaw) {
      try {
        stored = sanitizeImportedProject(storedRaw);
      } catch {
        stored = null;
      }
    }
    const project = stored ?? createSeedProject();
    const firstStage = project.stages.find((s) => s.id === project.startStageId) ?? project.stages[0];
    set({
      project,
      hydrated: true,
      past: [],
      future: [],
      selectedStageId: firstStage?.id ?? '',
      selectedEventId: null,
      quickEditEventId: null,
      selectedFeatureId: null,
      selectedUiButtonId: null,
      selectedUiSetId: project.uiSets[0]?.id ?? '',
      playhead: 0,
      playing: false,
      previewVarsBase: null,
      previewVarsStageId: null,
      previewUiSetBase: null,
      selectedScriptFile: getEffectiveDefaultFile(project),
      selectedVariableId: project.variables[0]?.id ?? null,
      activeTab: 'stage',
      saveStatus: 'saved',
    });
    if (!stored) scheduleSave(project, set, get);
    addLog(
      'info',
      'app',
      stored ? '已从 IndexedDB 恢复工程' : '已载入演示工程《雨停之后》（首次启动）',
      `工程：${project.name} · 舞台 ${project.stages.length} · 素材 ${project.assets.length} · 变量 ${project.variables.length}`,
    );
  },

  mutate: (fn, opts) => {
    const state = get();
    const draft = structuredClone(state.project);
    fn(draft);
    draft.updatedAt = nowIso();
    if (opts?.history === false) {
      set({ project: draft });
    } else {
      const now = Date.now();
      const merge = !!opts?.mergeKey && state.lastMergeKey === opts.mergeKey && now - state.lastMergeAt < 1000;
      const past = merge ? state.past : [...state.past, state.project].slice(-25);
      set({ project: draft, past, future: [], lastMergeKey: opts?.mergeKey, lastMergeAt: now });
    }
    scheduleSave(get().project, set, get);
  },

  checkpoint: () => {
    const state = get();
    set({ past: [...state.past, state.project].slice(-25), future: [], lastMergeKey: undefined, lastMergeAt: 0 });
  },

  commitTransient: () => {
    scheduleSave(get().project, set, get);
  },

  patchEventTransient: (eventId, patch) => {
    const state = get();
    let changed = false;
    const stages = state.project.stages.map((s) => {
      const idx = s.events.findIndex((e) => e.id === eventId);
      if (idx < 0) return s;
      const events = s.events.slice();
      events[idx] = { ...events[idx], ...patch } as StageEvent;
      changed = true;
      return { ...s, events };
    });
    if (!changed) return;
    set({ project: { ...state.project, stages, updatedAt: nowIso() } });
  },

  patchStageTransient: (id, patch) => {
    const state = get();
    let changed = false;
    const stages = state.project.stages.map((s) => {
      if (s.id !== id) return s;
      changed = true;
      return { ...s, ...patch };
    });
    if (!changed) return;
    set({ project: { ...state.project, stages, updatedAt: nowIso() } });
  },

  insertAssetAt: (assetId, opts) => {
    const state = get();
    const asset = state.project.assets.find((a) => a.id === assetId);
    const stage = getStage(state.project, state.selectedStageId);
    if (!asset || !stage) return;
    const start = opts?.start ?? state.playhead;
    if (asset.kind === 'font') {
      get().openModal('typography');
      get().showToast('字体素材不会插入时间轴；请在「字体与排版」中分配给 ADV / NVL 或角色。', 'info');
      return;
    }
    if (asset.kind === 'background') {
      state.mutate((d) => {
        const s = d.stages.find((x) => x.id === stage.id);
        if (s) {
          s.backgroundAssetId = asset.id;
          s.updatedAt = Date.now();
        }
      });
      get().showToast(`已将「${asset.name}」设为舞台「${stage.name}」的背景`, 'success');
      return;
    }
    try {
      const { event, message } = createEventForAsset(state.project, stage, asset, start, { x: opts?.x, y: opts?.y });
      state.mutate((d) => {
        const s = d.stages.find((x) => x.id === stage.id);
        if (!s) return;
        s.events.push(event);
        sortStageEvents(s);
      });
      set({ selectedEventId: event.id, activeTab: 'stage', selectedStageId: stage.id });
      if (message) get().showToast(message, 'success');
    } catch (err) {
      get().showToast(err instanceof Error ? err.message : String(err), 'error');
    }
  },

  undo: () => {
    const state = get();
    if (!state.past.length) return;
    const prev = state.past[state.past.length - 1];
    const stage = prev.stages.find((s) => s.id === (getStage(prev, state.selectedStageId)?.id ?? '')) ?? prev.stages.find((s) => s.id === state.selectedStageId) ?? prev.stages[0];
    const stageId = stage?.id ?? '';
    const eventStillThere = state.selectedEventId && stage?.events.some((e) => e.id === state.selectedEventId);
    set({
      project: prev,
      past: state.past.slice(0, -1),
      future: [state.project, ...state.future].slice(0, 25),
      selectedStageId: stageId,
      selectedEventId: eventStillThere ? state.selectedEventId : null,
      playhead: clampPlayheadForProject(prev, stageId, state.playhead),
      playing: false,
      lastMergeKey: undefined,
      lastMergeAt: 0,
    });
    scheduleSave(prev, set, get);
  },

  redo: () => {
    const state = get();
    if (!state.future.length) return;
    const next = state.future[0];
    const stage = next.stages.find((s) => s.id === state.selectedStageId) ?? next.stages[0];
    const stageId = stage?.id ?? '';
    const eventStillThere = state.selectedEventId && stage?.events.some((e) => e.id === state.selectedEventId);
    set({
      project: next,
      past: [...state.past, state.project].slice(-25),
      future: state.future.slice(1),
      selectedStageId: stageId,
      selectedEventId: eventStillThere ? state.selectedEventId : null,
      playhead: clampPlayheadForProject(next, stageId, state.playhead),
      playing: false,
      lastMergeKey: undefined,
      lastMergeAt: 0,
    });
    scheduleSave(next, set, get);
  },

  setProjectMeta: (patch) => {
    get().mutate((d) => {
      Object.assign(d, patch);
    }, { mergeKey: 'project-meta' });
  },

  setSteamAppId: (appId) => {
    get().mutate((d) => {
      d.steam = { appId: appId.trim() };
    }, { mergeKey: 'steam-app-id' });
  },

  setTypography: (patch) => {
    get().mutate((d) => {
      d.typography = { ...normalizeTypography(d.typography), ...patch };
    }, { mergeKey: 'typography' });
  },

  importProjectObject: (raw) => {
    try {
      const project = sanitizeImportedProject(raw);
      const stage = project.stages.find((s) => s.id === project.startStageId) ?? project.stages[0];
      set({
        project,
        past: [],
        future: [],
        activeTab: 'stage',
        selectedStageId: stage?.id ?? '',
        selectedEventId: null,
        quickEditEventId: null,
        selectedFeatureId: null,
        selectedUiButtonId: null,
        selectedUiSetId: project.uiSets[0]?.id ?? '',
        playhead: 0,
        playing: false,
        previewVarsBase: null,
        previewVarsStageId: null,
        previewUiSetBase: null,
        selectedVariableId: project.variables[0]?.id ?? null,
        selectedScriptFile: getEffectiveDefaultFile(project),
        selectedAssetId: null,
        lastMergeKey: undefined,
      });
      scheduleSave(project, set, get);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },

  applyWriterImport: (plan) => {
    const first = plan.importedStages[0];
    const project = plan.project;
    const stage = (first ? project.stages.find((s) => s.id === first.id) : undefined)
      ?? project.stages.find((s) => s.id === project.startStageId)
      ?? project.stages[0];
    set({
      project,
      past: [],
      future: [],
      activeTab: 'stage',
      selectedStageId: stage?.id ?? '',
      selectedEventId: null,
      quickEditEventId: null,
      selectedFeatureId: null,
      selectedUiButtonId: null,
      selectedUiSetId: project.uiSets[0]?.id ?? '',
      playhead: 0,
      playing: false,
      previewVarsBase: null,
      previewVarsStageId: null,
      previewUiSetBase: null,
      selectedVariableId: project.variables[0]?.id ?? null,
      selectedScriptFile: getEffectiveDefaultFile(project),
      selectedAssetId: null,
      lastMergeKey: undefined,
      lastMergeAt: 0,
    });
    scheduleSave(project, set, get);
    addLog(
      'info',
      'writer',
      `已从写作 App 导入剧稿：${plan.projectName}`,
      `模式：${plan.mode === 'new' ? '新建工程' : '追加到当前工程'} · 舞台 ${plan.summary.scenes} · 对白 ${plan.summary.dialogues} · 旁白 ${plan.summary.narrations} · 选择 ${plan.summary.choices} · 新角色 ${plan.summary.charactersAdded}`,
    );
  },

  newProject: (kind, name) => {
    const project = kind === 'demo' ? createSeedProject() : createBlankProject(name || '未命名工程');
    const stage = project.stages.find((s) => s.id === project.startStageId) ?? project.stages[0];
    set({
      project,
      past: [],
      future: [],
      activeTab: 'stage',
      selectedStageId: stage?.id ?? '',
      selectedEventId: null,
      selectedFeatureId: null,
      selectedUiButtonId: null,
      selectedUiSetId: project.uiSets[0]?.id ?? '',
      playhead: 0,
      playing: false,
      previewVarsBase: null,
      previewVarsStageId: null,
      previewUiSetBase: null,
      selectedVariableId: project.variables[0]?.id ?? null,
      selectedScriptFile: 'script.rpy',
      selectedAssetId: null,
      modal: null,
      lastMergeKey: undefined,
    });
    scheduleSave(project, set, get);
    get().showToast(kind === 'demo' ? '已载入演示工程《雨停之后》' : '已创建空白工程', 'success');
  },

  // ---------------------------------------------------------------------------------------- navigation
  setActiveTab: (tab) => {
    set({ activeTab: tab, playing: false, ...(tab !== 'stage' ? {} : {}) });
  },

  selectStage: (id, opts) => {
    const state = get();
    if (!state.project.stages.some((s) => s.id === id)) return;
    set({
      selectedStageId: id,
      selectedEventId: null,
      quickEditEventId: null,
      selectedUiButtonId: null,
      playhead: 0,
      playing: false,
      previewVarsBase: opts?.keepVars ? state.previewVarsBase : null,
      previewVarsStageId: opts?.keepVars ? state.previewVarsStageId ?? id : null,
      previewUiSetBase: opts?.keepVars ? state.previewUiSetBase : null,
    });
  },

  openStageFromGraph: (id) => {
    get().selectStage(id);
    set({ activeTab: 'stage' });
  },

  selectEvent: (id) => set({ selectedEventId: id }),
  selectFeature: (id) => set({ selectedFeatureId: id, selectedUiButtonId: null }),
  selectUiButton: (id) => set({ selectedUiButtonId: id, selectedFeatureId: null }),
  setStageSidebarTab: (tab) => set({ stageSidebarTab: tab }),

  // ---------------------------------------------------------------------------------------- features / UI buttons
  addFeature: (kind) => {
    const state = get();
    const feature = makeFeature(state.project, kind);
    state.mutate((d) => {
      d.features.push(feature);
    });
    set({ selectedFeatureId: feature.id, selectedUiButtonId: null });
    state.showToast(`已添加功能「${feature.name}」· 可在右侧编辑，并在任意舞台中点击「＋ 按钮」导入`, 'success');
    return feature.id;
  },

  updateFeature: (id, patch, opts) => {
    get().mutate(
      (d) => {
        const f = d.features.find((x) => x.id === id);
        if (!f) return;
        Object.assign(f, patch);
        f.updatedAt = Date.now();
      },
      { ...opts, mergeKey: opts?.mergeKey ?? `feature:${id}:${Object.keys(patch).join(',')}` },
    );
  },

  deleteFeature: (id) => {
    const state = get();
    const feature = state.project.features.find((f) => f.id === id);
    if (!feature) return;
    const affected = state.project.uiButtons.filter((b) => b.featureId === id).map((b) => b.id);
    let affectedMenuButtons = 0;
    for (const set of state.project.uiSets) {
      for (const kind of MENU_KIND_ORDER) {
        affectedMenuButtons += set.menus[kind].buttons.filter((b) => b.action === 'feature' && b.featureId === id).length;
      }
    }
    state.mutate((d) => {
      d.features = d.features.filter((f) => f.id !== id);
      d.uiButtons = d.uiButtons.filter((b) => b.featureId !== id);
      for (const set of d.uiSets) {
        for (const kind of MENU_KIND_ORDER) {
          set.menus[kind].buttons = set.menus[kind].buttons.filter((b) => !(b.action === 'feature' && b.featureId === id));
        }
      }
    });
    set({
      ...(state.selectedFeatureId === id ? { selectedFeatureId: null } : {}),
      ...(state.selectedUiButtonId && affected.includes(state.selectedUiButtonId) ? { selectedUiButtonId: null } : {}),
    });
    state.showToast(
      affected.length + affectedMenuButtons
        ? `已删除功能「${feature.name}」，并移除 ${affected.length + affectedMenuButtons} 个引用它的按钮（可撤销）`
        : `已删除功能「${feature.name}」（可撤销）`,
      'info',
    );
  },

  addUiButton: (featureId, stageId) => {
    const state = get();
    const feature = state.project.features.find((f) => f.id === featureId);
    const targetStageId = stageId ?? state.selectedStageId;
    if (!feature) {
      state.showToast('目标功能不存在；请先在功能库中创建功能。', 'error');
      return null;
    }
    if (!state.project.stages.some((s) => s.id === targetStageId)) {
      state.showToast('目标舞台不存在；请先选择一个舞台。', 'error');
      return null;
    }
    const selectedSet = state.project.uiSets.some((s) => s.id === state.selectedUiSetId)
      ? state.selectedUiSetId
      : state.project.uiSets[0]?.id;
    const button = makeUiButton(state.project, feature, targetStageId, selectedSet);
    state.mutate((d) => {
      d.uiButtons.push(button);
    });
    set({ selectedUiButtonId: button.id, selectedFeatureId: null });
    state.showToast(`已将「${feature.name}」作为按钮添加到舞台（可在预览中拖动 / 缩放）`, 'success');
    return button.id;
  },

  updateUiButton: (id, patch, opts) => {
    get().mutate(
      (d) => {
        const b = d.uiButtons.find((x) => x.id === id);
        if (!b) return;
        Object.assign(b, patch);
        b.updatedAt = Date.now();
      },
      { ...opts, mergeKey: opts?.mergeKey ?? `uibtn:${id}:${Object.keys(patch).join(',')}` },
    );
  },

  deleteUiButton: (id) => {
    const state = get();
    const button = state.project.uiButtons.find((b) => b.id === id);
    if (!button) return;
    state.mutate((d) => {
      d.uiButtons = d.uiButtons.filter((b) => b.id !== id);
    });
    if (state.selectedUiButtonId === id) set({ selectedUiButtonId: null });
    state.showToast(`已删除按钮「${button.label || button.name}」（可撤销）`, 'info');
  },

  // ---------------------------------------------------------------------------------------- opening / menus / UI sets
  selectUiSet: (id) => {
    const state = get();
    if (!state.project.uiSets.some((s) => s.id === id)) return;
    set({ selectedUiSetId: id, selectedUiButtonId: null });
  },

  addUiSet: () => {
    const state = get();
    const newSet = makeUiSet(state.project);
    state.mutate((d) => {
      d.uiSets.push(newSet);
    });
    set({ selectedUiSetId: newSet.id, selectedUiButtonId: null });
    state.showToast(`已新增 UI 套件「${newSet.name}」；在时间轴插入「UI切换」点并选择它，之后即可持续使用。`, 'success');
    return newSet.id;
  },

  duplicateUiSet: (id) => {
    const state = get();
    const source = state.project.uiSets.find((s) => s.id === id);
    if (!source) return '';
    const now = Date.now();
    const copy: UiSetDef = structuredClone(source);
    copy.id = uid('uiset');
    copy.slug = uniqueUiSetSlug(state.project);
    copy.name = uniqueUiSetName(state.project, `${source.name} 副本`);
    copy.condition = '';
    copy.createdAt = now;
    copy.updatedAt = now;
    for (const kind of MENU_KIND_ORDER) {
      copy.menus[kind].id = uid('menu');
      copy.menus[kind].buttons = copy.menus[kind].buttons.map((b) => ({ ...b, id: uid('mibtn'), createdAt: now, updatedAt: now }));
      copy.menus[kind].createdAt = now;
      copy.menus[kind].updatedAt = now;
    }
    copy.dialogue.buttons = copy.dialogue.buttons.map((b) => ({ ...b, id: uid('duibtn'), createdAt: now, updatedAt: now }));
    copy.nvl.buttons = copy.nvl.buttons.map((b) => ({ ...b, id: uid('duibtn'), createdAt: now, updatedAt: now }));
    state.mutate((d) => {
      d.uiSets.push(copy);
    });
    set({ selectedUiSetId: copy.id, selectedUiButtonId: null });
    state.showToast(`已复制 UI 套件「${copy.name}」；可在时间轴插入「UI切换」点并选择它。`, 'success');
    return copy.id;
  },

  updateUiSet: (id, patch) => {
    get().mutate(
      (d) => {
        const set = d.uiSets.find((s) => s.id === id);
        if (!set) return;
        if (patch.name !== undefined) set.name = patch.name;
        if (patch.description !== undefined) set.description = patch.description;
        if (patch.condition !== undefined && d.uiSets[0]?.id !== id) set.condition = patch.condition;
        set.updatedAt = Date.now();
      },
      { mergeKey: `uiset:${id}:${Object.keys(patch).join(',')}` },
    );
  },

  deleteUiSet: (id) => {
    const state = get();
    const target = state.project.uiSets.find((s) => s.id === id);
    if (!target) return;
    if (state.project.uiSets[0]?.id === id) {
      state.showToast('默认 UI 套件是新游戏起始与兜底界面，不能删除；可以新建 / 复制其它套件，再在时间轴插入「UI切换」点使用它们。', 'error');
      return;
    }
    const setButtons = state.project.uiButtons.filter((b) => b.uiSetId === id).length;
    const fallbackId = state.project.uiSets[0]?.id ?? '';
    let retargeted = 0;
    state.mutate((d) => {
      d.uiSets = d.uiSets.filter((s) => s.id !== id);
      d.uiButtons = d.uiButtons.filter((b) => b.uiSetId !== id);
      for (const stage of d.stages) {
        for (const event of stage.events) {
          if (event.type === 'ui_switch' && event.uiSetId === id) {
            event.uiSetId = fallbackId;
            retargeted += 1;
          }
        }
      }
    });
    const fallback = get().project.uiSets[0]?.id ?? '';
    set({ selectedUiSetId: fallback, selectedUiButtonId: null });
    state.showToast(
      `已删除 UI 套件「${target.name}」${setButtons ? `及 ${setButtons} 个舞台按钮` : ''}${retargeted ? `；${retargeted} 个 UI 切换点已改为默认 UI` : ''}（可撤销）`,
      'info',
    );
  },

  moveUiSet: (id, dir) => {
    const state = get();
    const list = state.project.uiSets;
    const index = list.findIndex((s) => s.id === id);
    if (index <= 0) return; // default set stays first
    const targetIndex = index + dir;
    if (targetIndex < 1 || targetIndex >= list.length) return;
    state.mutate((d) => {
      const [item] = d.uiSets.splice(index, 1);
      d.uiSets.splice(targetIndex, 0, item);
    });
  },

  addStudioLogo: () => {
    const state = get();
    const logo = makeStudioLogo();
    state.mutate((d) => {
      d.opening.logos.push(logo);
      d.opening.updatedAt = Date.now();
    });
    state.showToast('已添加开场 Logo；可在右侧替换图片与文案', 'success');
    return logo.id;
  },

  updateStudioLogo: (id, patch) => {
    get().mutate(
      (d) => {
        const logo = d.opening.logos.find((l) => l.id === id);
        if (!logo) return;
        Object.assign(logo, patch);
        if (patch.duration !== undefined) logo.duration = logoDuration(logo.duration);
        if (patch.fade !== undefined) logo.fade = logoFade(logo.fade);
        logo.updatedAt = Date.now();
        d.opening.updatedAt = Date.now();
      },
      { mergeKey: `logo:${id}:${Object.keys(patch).join(',')}` },
    );
  },

  deleteStudioLogo: (id) => {
    get().mutate((d) => {
      d.opening.logos = d.opening.logos.filter((l) => l.id !== id);
      d.opening.updatedAt = Date.now();
    });
    get().showToast('已删除开场 Logo（可撤销）', 'info');
  },

  moveStudioLogo: (id, dir) => {
    get().mutate((d) => {
      const index = d.opening.logos.findIndex((l) => l.id === id);
      const target = index + dir;
      if (index < 0 || target < 0 || target >= d.opening.logos.length) return;
      const [item] = d.opening.logos.splice(index, 1);
      d.opening.logos.splice(target, 0, item);
      d.opening.updatedAt = Date.now();
    });
  },

  updateMenuScreen: (setId, kind, patch) => {
    get().mutate(
      (d) => {
        const set = d.uiSets.find((s) => s.id === setId);
        const menu = set?.menus[kind];
        if (!set || !menu) return;
        Object.assign(menu, patch);
        menu.updatedAt = Date.now();
        set.updatedAt = Date.now();
      },
      { mergeKey: `menu:${setId}:${kind}:${Object.keys(patch).join(',')}` },
    );
  },

  addMenuButton: (setId, kind) => {
    const state = get();
    const set = state.project.uiSets.find((s) => s.id === setId);
    if (!set) return null;
    const button = makeMenuButton(kind, state.project, set.menus[kind]);
    state.mutate((d) => {
      const targetSet = d.uiSets.find((s) => s.id === setId);
      const menu = targetSet?.menus[kind];
      if (!targetSet || !menu) return;
      menu.buttons.push(button);
      menu.updatedAt = Date.now();
      targetSet.updatedAt = Date.now();
    });
    state.showToast('已添加菜单按钮；在右侧设置标签、动作与样式', 'success');
    return button.id;
  },

  duplicateMenuButton: (setId, kind, buttonId) => {
    const state = get();
    const set = state.project.uiSets.find((s) => s.id === setId);
    const menu = set?.menus[kind];
    const source = menu?.buttons.find((b) => b.id === buttonId);
    if (!set || !menu || !source) return null;
    const now = Date.now();
    const size = clampButtonSize(source.width, source.height);
    const taken = new Set(menu.buttons.map((b) => b.name));
    let name = `${source.name} 副本`;
    let n = 2;
    while (taken.has(name)) name = `${source.name} 副本 ${n++}`;
    const center = clampButtonCenter({ x: source.x + 0.03, y: source.y + 0.04, width: size.width, height: size.height });
    const copy: MenuButtonDef = {
      ...structuredClone(source),
      id: uid('mibtn'),
      name,
      x: center.x,
      y: center.y,
      createdAt: now,
      updatedAt: now,
    };
    state.mutate((d) => {
      const targetSet = d.uiSets.find((s) => s.id === setId);
      const targetMenu = targetSet?.menus[kind];
      if (!targetSet || !targetMenu) return;
      targetMenu.buttons.push(copy);
      targetMenu.updatedAt = now;
      targetSet.updatedAt = now;
    });
    return copy.id;
  },

  updateMenuButton: (setId, kind, buttonId, patch, opts) => {
    get().mutate(
      (d) => {
        const set = d.uiSets.find((s) => s.id === setId);
        const menu = set?.menus[kind];
        const button = menu?.buttons.find((b) => b.id === buttonId);
        if (!set || !menu || !button) return;
        Object.assign(button, patch);
        button.updatedAt = Date.now();
        menu.updatedAt = Date.now();
        set.updatedAt = Date.now();
      },
      { ...opts, mergeKey: opts?.mergeKey ?? `menubtn:${buttonId}:${Object.keys(patch).join(',')}` },
    );
  },

  deleteMenuButton: (setId, kind, buttonId) => {
    const state = get();
    state.mutate((d) => {
      const set = d.uiSets.find((s) => s.id === setId);
      const menu = set?.menus[kind];
      if (!set || !menu) return;
      menu.buttons = menu.buttons.filter((b) => b.id !== buttonId);
      menu.updatedAt = Date.now();
      set.updatedAt = Date.now();
    });
    state.showToast('已删除菜单按钮（可撤销）', 'info');
  },

  setDialogueUiEnabled: (enabled) => {
    const state = get();
    state.mutate((d) => {
      d.dialogueUi = { ...(d.dialogueUi ?? { enabled: false }), enabled };
    });
    state.showToast(
      enabled
        ? '已启用自定义对话 / NVL 界面；导出会用生成的 say / nvl screen 覆盖目标工程默认界面。'
        : '已关闭自定义对话 / NVL 界面；导出沿用目标工程默认的 say / nvl screen。',
      enabled ? 'success' : 'info',
    );
  },

  updateDialoguePanel: (setId, mode, part, patch, opts) => {
    const clean = clampDialoguePanelPatch(patch);
    get().mutate(
      (d) => {
        const set = d.uiSets.find((s) => s.id === setId);
        if (!set) return;
        if (mode === 'adv') {
          if (part === 'namebox') Object.assign(set.dialogue.namebox, clean);
          else Object.assign(set.dialogue.window, clean);
        } else {
          Object.assign(set.nvl.window, clean);
        }
        set.updatedAt = Date.now();
      },
      {
        ...opts,
        mergeKey: opts?.mergeKey ?? `dialogue-panel:${setId}:${mode}:${part}:${Object.keys(patch).join(',')}`,
      },
    );
  },

  updateDialogueNvlSettings: (setId, patch, opts) => {
    const clean = { ...patch };
    if (clean.lineSpacing !== undefined) clean.lineSpacing = clampDialogueLineSpacing(clean.lineSpacing);
    get().mutate(
      (d) => {
        const set = d.uiSets.find((s) => s.id === setId);
        if (!set) return;
        Object.assign(set.nvl, clean);
        set.updatedAt = Date.now();
      },
      {
        ...opts,
        mergeKey: opts?.mergeKey ?? `dialogue-nvl:${setId}:${Object.keys(patch).join(',')}`,
      },
    );
  },

  addDialogueButton: (setId, mode) => {
    const state = get();
    const set = state.project.uiSets.find((s) => s.id === setId);
    const target = set ? (mode === 'adv' ? set.dialogue : set.nvl) : null;
    if (!set || !target) return null;
    const button = makeDialogueUiButton(mode, target.buttons);
    state.mutate((d) => {
      const targetSet = d.uiSets.find((s) => s.id === setId);
      const config = targetSet ? (mode === 'adv' ? targetSet.dialogue : targetSet.nvl) : null;
      if (!targetSet || !config) return;
      config.buttons.push(button);
      targetSet.updatedAt = Date.now();
    });
    state.showToast('已添加快捷按钮；在右侧设置文案、动作、位置与尺寸', 'success');
    return button.id;
  },

  duplicateDialogueButton: (setId, mode, buttonId) => {
    const state = get();
    const set = state.project.uiSets.find((s) => s.id === setId);
    const config = set ? (mode === 'adv' ? set.dialogue : set.nvl) : null;
    const source = config?.buttons.find((b) => b.id === buttonId);
    if (!set || !config || !source) return null;
    const now = Date.now();
    const size = clampButtonSize(source.width, source.height);
    const center = clampButtonCenter({
      x: source.x + 0.03,
      y: source.y + 0.04,
      width: size.width,
      height: size.height,
    });
    const copy: DialogueUiButtonDef = {
      ...structuredClone(source),
      id: uid('duibtn'),
      label: `${source.label} 副本`,
      x: center.x,
      y: center.y,
      createdAt: now,
      updatedAt: now,
    };
    state.mutate((d) => {
      const targetSet = d.uiSets.find((s) => s.id === setId);
      const target = targetSet ? (mode === 'adv' ? targetSet.dialogue : targetSet.nvl) : null;
      if (!targetSet || !target) return;
      target.buttons.push(copy);
      targetSet.updatedAt = now;
    });
    return copy.id;
  },

  updateDialogueButton: (setId, mode, buttonId, patch, opts) => {
    get().mutate(
      (d) => {
        const set = d.uiSets.find((s) => s.id === setId);
        const config = set ? (mode === 'adv' ? set.dialogue : set.nvl) : null;
        const button = config?.buttons.find((b) => b.id === buttonId);
        if (!set || !config || !button) return;
        Object.assign(button, patch);
        button.updatedAt = Date.now();
        set.updatedAt = Date.now();
      },
      {
        ...opts,
        mergeKey: opts?.mergeKey ?? `dialogue-button:${setId}:${mode}:${buttonId}:${Object.keys(patch).join(',')}`,
      },
    );
  },

  deleteDialogueButton: (setId, mode, buttonId) => {
    const state = get();
    state.mutate((d) => {
      const set = d.uiSets.find((s) => s.id === setId);
      const config = set ? (mode === 'adv' ? set.dialogue : set.nvl) : null;
      if (!set || !config) return;
      config.buttons = config.buttons.filter((b) => b.id !== buttonId);
      set.updatedAt = Date.now();
    });
    state.showToast('已删除快捷按钮（可撤销）', 'info');
  },

  // ---------------------------------------------------------------------------------------- playback
  play: () => {
    const state = get();
    const stage = getStage(state.project, state.selectedStageId);
    if (!stage) return;
    const len = computeStageLength(stage);
    if (state.playhead >= len - 0.02) set({ playhead: 0, previewVarsBase: null, previewVarsStageId: null, previewUiSetBase: null });
    set({ playing: true });
  },

  pause: () => set({ playing: false }),

  togglePlay: () => {
    if (get().playing) get().pause();
    else get().play();
  },

  tick: (deltaSeconds) => {
    const state = get();
    if (!state.playing) return;
    const stage = getStage(state.project, state.selectedStageId);
    if (!stage) {
      set({ playing: false });
      return;
    }
    const len = computeStageLength(stage);
    let next = state.playhead + deltaSeconds * state.playbackRate;
    // 到达下一个选项时暂停，等待导演选择演示分支
    const nextChoice = nextChoiceAfter(stage, state.playhead);
    if (nextChoice && nextChoice.start <= next && nextChoice.start > state.playhead + 0.0005) {
      set({ playhead: nextChoice.start, playing: false });
      return;
    }
    if (next >= len) {
      if (state.loop) {
        next = 0 % len;
        set({ playhead: next, previewVarsBase: null, previewVarsStageId: null, previewUiSetBase: null });
        return;
      }
      set({ playhead: len, playing: false });
      return;
    }
    set({ playhead: Math.max(0, next) });
  },

  seek: (t, opts) => {
    const state = get();
    const stage = getStage(state.project, state.selectedStageId);
    const len = stage ? computeStageLength(stage) : 20;
    set({ playhead: Math.max(0, Math.min(t, len)), ...(opts?.pause === false ? {} : { playing: false }) });
  },

  restartPreview: () => {
    set({ playhead: 0, previewVarsBase: null, previewVarsStageId: null, previewUiSetBase: null, playing: true });
  },

  setPlaybackRate: (rate) => set({ playbackRate: rate }),
  setLoop: (loop) => set({ loop }),
  setPreviewVolume: (previewVolume) => set({ previewVolume, muted: previewVolume <= 0 }),
  setMuted: (muted) => set({ muted }),
  toggleDebug: () => set({ debugMode: !get().debugMode }),
  toggleGuides: () => set({ showGuides: !get().showGuides }),
  setTimelineZoom: (timelineZoom) => set({ timelineZoom: Math.max(8, Math.min(80, timelineZoom)) }),
  setSnap: (snap) => set({ snap }),
  setSnapStep: (snapStep) => set({ snapStep }),

  chooseOption: (choiceEventId, optionId) => {
    const state = get();
    const stage = getStage(state.project, state.selectedStageId);
    if (!stage) return;
    const choice = stage.events.find((e) => e.id === choiceEventId);
    if (!choice || choice.type !== 'choice') return;
    const option = choice.options.find((o) => o.id === optionId);
    if (!option) return;
    const base = state.previewVarsStageId === stage.id ? state.previewVarsBase : null;
    let vars = computeVarsAt(state.project, stage, state.playhead, base);
    for (const a of option.actions || []) vars = applyVarAction(state.project, vars, a.variableId, a.op, a.value);
    const uiBase = state.previewVarsStageId === stage.id ? state.previewUiSetBase : null;
    const activeUiSetId = uiSetAtTime(state.project, stage, state.playhead, uiBase);
    const target = getStage(state.project, option.targetStageId);
    if (target) {
      set({
        selectedStageId: target.id,
        selectedEventId: null,
        playhead: 0,
        playing: true,
        previewVarsBase: vars,
        previewVarsStageId: target.id,
        previewUiSetBase: activeUiSetId,
        activeTab: 'stage',
      });
      get().showToast(`已选择「${option.text}」→ 进入舞台「${target.name}」（变量已更新）`, 'success');
    } else {
      get().showToast('该选项还没有连接目标舞台；可在检查器或路线图中为它设置 target。', 'info');
    }
  },

  // ---------------------------------------------------------------------------------------- stages
  addStage: (opts) => {
    const state = get();
    const stage = makeStage(state.project, {
      name: opts?.name,
      backgroundAssetId: opts?.backgroundAssetId,
      graph: opts?.graph ?? nextGraphPosition(state.project),
    });
    stage.label = uniqueStageLabel(state.project, stage.label || 'stage_new');
    state.mutate((d) => {
      d.stages.push(stage);
    });
    if (opts?.open !== false) {
      get().selectStage(stage.id);
      set({ activeTab: 'stage' });
    }
    return stage.id;
  },

  duplicateStage: (id) => {
    const state = get();
    const source = getStage(state.project, id);
    if (!source) return;
    const now = Date.now();
    const newId = uid('stage');
    const copy: Stage = {
      ...structuredClone(source),
      id: newId,
      name: uniqueValue(`${source.name} · 副本`, new Set(state.project.stages.map((s) => s.name))),
      label: uniqueStageLabel(state.project, `${source.label}_copy`),
      nextStageId: null,
      graph: { x: source.graph.x + 40, y: source.graph.y + 34 },
      createdAt: now,
      updatedAt: now,
    };
    copy.events = copy.events.map((e) => ({ ...e, id: uid('evt') }));
    const clonedButtons = state.project.uiButtons
      .filter((b) => b.stageId === id)
      .map((b) => cloneUiButton(state.project, b, newId));
    state.mutate((d) => {
      d.stages.push(copy);
      if (clonedButtons.length) d.uiButtons.push(...clonedButtons);
    });
    get().selectStage(newId);
    get().showToast(`已复制舞台「${source.name}」`, 'success');
  },

  deleteStage: (id) => {
    const state = get();
    const stage = getStage(state.project, id);
    if (!stage) return;
    state.mutate((d) => {
      d.stages = d.stages.filter((s) => s.id !== id);
      d.uiButtons = d.uiButtons.filter((b) => b.stageId !== id);
      for (const s of d.stages) {
        if (s.nextStageId === id) s.nextStageId = null;
        for (const e of s.events) {
          if (e.type === 'choice') {
            for (const o of e.options) if (o.targetStageId === id) o.targetStageId = null;
          }
        }
      }
      if (d.startStageId === id) d.startStageId = d.stages[0]?.id ?? null;
    });
    const nextStage = get().project.stages.find((s) => s.id === get().project.startStageId) ?? get().project.stages[0];
    if (nextStage) get().selectStage(nextStage.id);
    if (get().selectedUiButtonId && !get().project.uiButtons.some((b) => b.id === get().selectedUiButtonId)) {
      set({ selectedUiButtonId: null });
    }
    get().showToast(`已删除舞台「${stage.name}」，相关连线与选项目标已清空`, 'info');
  },

  updateStage: (id, patch, opts) => {
    get().mutate((d) => {
      const s = d.stages.find((x) => x.id === id);
      if (s) {
        Object.assign(s, patch);
        s.updatedAt = Date.now();
        if (patch.events) sortStageEvents(s);
      }
    }, { ...opts, mergeKey: opts?.mergeKey ?? `stage:${id}:${Object.keys(patch).join(',')}` });
  },

  setStartStage: (id) => {
    if (!get().project.stages.some((s) => s.id === id)) return;
    get().mutate((d) => {
      d.startStageId = id;
    });
    get().showToast('已设为起始舞台', 'success');
  },

  connectStages: (fromId, toId) => {
    if (fromId === toId) {
      get().showToast('舞台不能把默认后继指向自身', 'error');
      return;
    }
    get().mutate((d) => {
      const s = d.stages.find((x) => x.id === fromId);
      if (s) s.nextStageId = toId;
    });
    if (toId) {
      const target = getStage(get().project, toId);
      get().showToast(`已连接：${getStage(get().project, fromId)?.name} → ${target?.name}`, 'success');
    } else {
      get().showToast('已移除默认连线', 'info');
    }
  },

  updateStageGraph: (id, pos) => {
    get().mutate((d) => {
      const s = d.stages.find((x) => x.id === id);
      if (s) s.graph = { x: Math.round(pos.x), y: Math.round(pos.y) };
    }, { history: false });
  },

  // ---------------------------------------------------------------------------------------- events
  insertEvent: (kind, start) => {
    const state = get();
    const stage = getStage(state.project, state.selectedStageId);
    if (!stage) return;
    try {
      const t = start ?? state.playhead;
      const { event, message } = createEventOfType(state.project, stage, kind, t);
      state.mutate((d) => {
        const s = d.stages.find((x) => x.id === stage.id);
        if (!s) return;
        s.events.push(event);
        sortStageEvents(s);
      });
      set({ selectedEventId: event.id, activeTab: 'stage' });
      if (message) get().showToast(message, 'info');
    } catch (err) {
      get().showToast(err instanceof Error ? err.message : String(err), 'error');
    }
  },

  updateEvent: (eventId, patch, opts) => {
    get().mutate((d) => {
      for (const s of d.stages) {
        const idx = s.events.findIndex((e) => e.id === eventId);
        if (idx >= 0) {
          const merged = { ...s.events[idx], ...patch } as StageEvent;
          s.events[idx] = merged;
          sortStageEvents(s);
          break;
        }
      }
    }, { ...opts, mergeKey: opts?.mergeKey ?? `event:${eventId}:${Object.keys(patch).join(',')}` });
  },

  removeEvent: (eventId) => {
    const state = get();
    const stage = getStage(state.project, state.selectedStageId);
    if (!stage) return;
    state.mutate((d) => {
      for (const s of d.stages) {
        const before = s.events.length;
        s.events = s.events.filter((e) => e.id !== eventId);
        if (s.events.length !== before) break;
      }
    });
    if (state.selectedEventId === eventId) set({ selectedEventId: null });
  },

  duplicateEvent: (eventId) => {
    const state = get();
    const stage = getStage(state.project, state.selectedStageId);
    if (!stage) return;
    const source = stage.events.find((e) => e.id === eventId);
    if (!source) return;
    const copy = structuredClone(source);
    copy.id = uid('evt');
    copy.start = Math.round((source.start + 0.5) * 10) / 10;
    if (copy.type === 'choice') {
      copy.options = copy.options.map((o) => ({ ...o, id: uid('opt') }));
    }
    state.mutate((d) => {
      const s = d.stages.find((x) => x.id === stage.id);
      if (!s) return;
      s.events.push(copy);
      sortStageEvents(s);
    });
    set({ selectedEventId: copy.id });
  },

  insertPresetEffect: (effect, start, preset) => {
    const state = get();
    const stage = getStage(state.project, state.selectedStageId);
    if (!stage) return null;
    const event = createPresetEffectEvent(effect, start, preset);
    state.mutate((d) => {
      const s = d.stages.find((x) => x.id === stage.id);
      if (!s) return;
      s.events.push(event);
      sortStageEvents(s);
    });
    set({ selectedEventId: event.id, activeTab: 'stage' });
    get().showToast(`已在 ${event.start.toFixed(1)}s 添加演出「${EFFECT_LABEL[effect]}」`, 'success');
    return event.id;
  },

  insertPresetSfx: (assetId, start) => {
    const state = get();
    const stage = getStage(state.project, state.selectedStageId);
    if (!stage) return null;
    const event = createPresetSfxEvent(state.project, assetId, start);
    if (!event) {
      get().showToast('未找到可用的音效素材，请先在素材库上传音效。', 'error');
      return null;
    }
    const asset = state.project.assets.find((a) => a.id === assetId);
    state.mutate((d) => {
      const s = d.stages.find((x) => x.id === stage.id);
      if (!s) return;
      s.events.push(event);
      sortStageEvents(s);
    });
    set({ selectedEventId: event.id, activeTab: 'stage' });
    get().showToast(`已在 ${event.start.toFixed(1)}s 添加音效「${asset?.name ?? '音效'}」`, 'success');
    return event.id;
  },

  openQuickEdit: (eventId) => set({ quickEditEventId: eventId, selectedEventId: eventId }),
  closeQuickEdit: () => set({ quickEditEventId: null }),

  // ---------------------------------------------------------------------------------------- assets
  addAsset: (asset) => {
    get().addAssets([asset]);
  },

  addAssets: (assets, warnings) => {
    get().mutate((d) => {
      d.assets.push(...assets);
    });
    set({ selectedAssetId: assets[0]?.id ?? get().selectedAssetId });
    const count = assets.length;
    if (count > 0) {
      get().showToast(
        warnings?.length ? `已导入 ${count} 个素材；${warnings[0]}` : `已导入 ${count} 个素材`,
        warnings?.length ? 'info' : 'success',
      );
    }
  },

  updateAsset: (id, patch, opts) => {
    get().mutate((d) => {
      const a = d.assets.find((x) => x.id === id);
      if (a) {
        const oldFile = a.fileName;
        Object.assign(a, patch);
        // 若修改了导出路径，同步更新脚本中的路径字符串（只同步当前自动生成逻辑相关的引用）
        if (patch.fileName && patch.fileName !== oldFile) {
          for (const s of d.stages) {
            if (s.backgroundAssetId === id) { /* 引用按 id，无需改 */ }
            for (const e of s.events) {
              if (e.type === 'choice') continue;
            }
          }
        }
      }
    }, { ...opts, mergeKey: opts?.mergeKey ?? `asset:${id}:${Object.keys(patch).join(',')}` });
  },

  deleteAsset: (id) => {
    const state = get();
    const asset = state.project.assets.find((a) => a.id === id);
    if (!asset) return;
    const deletingFont = asset.kind === 'font';
    state.mutate((d) => {
      d.assets = d.assets.filter((a) => a.id !== id);
      for (const s of d.stages) {
        if (s.backgroundAssetId === id) s.backgroundAssetId = null;
        s.events = s.events.filter((e) => {
          if (e.type === 'sprite' || e.type === 'background') return e.assetId !== id;
          if (e.type === 'audio') return e.assetId !== id;
          return true;
        });
      }
      if (deletingFont) {
        for (const c of d.characters) if (c.fontId === id) c.fontId = null;
        d.typography = normalizeTypography(d.typography);
        if (d.typography.advFontId === id) d.typography.advFontId = null;
        if (d.typography.nvlFontId === id) d.typography.nvlFontId = null;
      }
    });
    if (state.selectedAssetId === id) set({ selectedAssetId: null });
    get().showToast(
      deletingFont
        ? `已删除字体「${asset.name}」，ADV / NVL 与角色上的字体引用已重置为默认`
        : `已删除素材「${asset.name}」，引用它的背景、立绘与音频事件已一并移除`,
      'info',
    );
  },

  setAssetFilter: (assetFilter) => set({ assetFilter }),
  setAssetSearch: (assetSearch) => set({ assetSearch }),
  selectAsset: (selectedAssetId) => set({ selectedAssetId }),

  // ---------------------------------------------------------------------------------------- variables
  addVariable: () => {
    const state = get();
    const name = uniqueVariableName(state.project, 'new_variable');
    const id = uid('var');
    state.mutate((d) => {
      d.variables.push({
        id,
        name,
        type: 'int',
        initial: 0,
        min: 0,
        max: 10,
        category: 'flag',
        description: '',
      });
    });
    set({ selectedVariableId: id });
    get().showToast(`已添加变量 ${name}`, 'success');
  },

  updateVariable: (id, patch, opts) => {
    get().mutate((d) => {
      const v = d.variables.find((x) => x.id === id);
      if (!v) return;
      const oldName = v.name;
      Object.assign(v, patch);
      if (patch.name && patch.name !== oldName) {
        // 条件表达式 / 备注中的旧变量名不做自动替换（条件为自由文本）；提示用户。
      }
      if (v.type === 'int' || v.type === 'float') {
        if (typeof v.initial !== 'number') v.initial = Number(v.initial) || 0;
        if (v.type === 'int') v.initial = Math.trunc(v.initial as number);
      }
      if (v.type === 'bool' && typeof v.initial !== 'boolean') v.initial = Boolean(v.initial);
      if (v.type === 'str' && typeof v.initial !== 'string') v.initial = String(v.initial);
      if (v.type === 'int' || v.type === 'float') {
        const n = v.initial as number;
        v.initial = v.type === 'int' ? Math.trunc(n) : n;
      }
    }, { ...opts, mergeKey: opts?.mergeKey ?? `var:${id}:${Object.keys(patch).join(',')}` });
  },

  deleteVariable: (id) => {
    const state = get();
    const v = state.project.variables.find((x) => x.id === id);
    if (!v) return;
    state.mutate((d) => {
      d.variables = d.variables.filter((x) => x.id !== id);
      for (const s of d.stages) {
        s.events = s.events.filter((e) => !(e.type === 'variable' && e.variableId === id));
        for (const e of s.events) {
          if (e.type === 'choice') {
            for (const o of e.options) o.actions = (o.actions || []).filter((a) => a.variableId !== id);
          }
        }
      }
    });
    set({ selectedVariableId: get().project.variables[0]?.id ?? null });
    get().showToast(`已删除变量 ${v.name} 及其引用`, 'info');
  },

  selectVariable: (selectedVariableId) => set({ selectedVariableId }),

  // ---------------------------------------------------------------------------------------- characters
  addCharacter: (kind) => {
    const state = get();
    const id = uniqueValue(pythonTag(kind === 'nvl' ? 'character_nvl' : 'character', 'char'), new Set(state.project.characters.map((c) => c.id)));
    state.mutate((d) => {
      d.characters.push({
        id,
        displayName: '新角色',
        color: kind === 'nvl' ? '#b9a4ff' : '#ffbf85',
        kind,
        isNarrator: false,
        description: '',
      });
    });
    get().showToast(`已添加 ${kind === 'nvl' ? 'NVL' : 'ADV'} 角色 ${id}`, 'success');
  },

  updateCharacter: (id, patch, opts) => {
    get().mutate((d) => {
      const c = d.characters.find((x) => x.id === id);
      if (c) Object.assign(c, patch);
    }, { ...opts, mergeKey: opts?.mergeKey ?? `char:${id}:${Object.keys(patch).join(',')}` });
  },

  renameCharacter: (oldId, newId) => {
    const state = get();
    if (oldId === newId) return { ok: true };
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(newId)) return { ok: false, error: '角色标识符必须以字母或下划线开头，仅包含字母、数字、下划线。' };
    if (state.project.characters.some((c) => c.id === newId)) return { ok: false, error: `角色标识符 ${newId} 已存在。` };
    state.mutate((d) => {
      const c = d.characters.find((x) => x.id === oldId);
      if (!c) return;
      c.id = newId;
      for (const s of d.stages) {
        for (const e of s.events) {
          if (e.type === 'dialogue' && e.characterId === oldId) e.characterId = newId;
          if (e.type === 'nvl') {
            for (const ln of e.lines) if (ln.characterId === oldId) ln.characterId = newId;
          }
        }
      }
    });
    return { ok: true };
  },

  deleteCharacter: (id) => {
    const state = get();
    const c = state.project.characters.find((x) => x.id === id);
    if (!c) return;
    if (state.project.characters.length <= 1) {
      get().showToast('至少保留一个角色', 'error');
      return;
    }
    state.mutate((d) => {
      d.characters = d.characters.filter((x) => x.id !== id);
      const fallbackAdv = d.characters.find((x) => x.kind === 'adv' && x.isNarrator) ?? d.characters.find((x) => x.kind === 'adv') ?? d.characters[0];
      const fallbackNvl = d.characters.find((x) => x.kind === 'nvl' && x.isNarrator) ?? d.characters.find((x) => x.kind === 'nvl') ?? fallbackAdv;
      for (const s of d.stages) {
        for (const e of s.events) {
          if (e.type === 'dialogue' && e.characterId === id) e.characterId = fallbackAdv?.id ?? 'narrator';
          if (e.type === 'nvl') {
            for (const ln of e.lines) if (ln.characterId === id) ln.characterId = fallbackNvl?.id ?? 'narrator_nvl';
          }
        }
      }
    });
    get().showToast(`已删除角色 ${c.displayName || c.id}；引用它的对白已回退到旁白`, 'info');
  },

  // ---------------------------------------------------------------------------------------- scripts
  setSelectedScriptFile: (selectedScriptFile) => set({ selectedScriptFile }),
  setScriptAnnotations: (scriptAnnotations) => set({ scriptAnnotations }),

  setTheme: (theme) => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem('stagelab.theme', theme);
    } catch {
      // localStorage may be unavailable (private mode); theme still applies for this session
    }
    set({ theme });
  },

  toggleTheme: () => {
    const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
    get().setTheme(next);
  },

  setLogPanelOpen: (logPanelOpen) => set({ logPanelOpen }),
  toggleLogPanel: () => set({ logPanelOpen: !get().logPanelOpen }),

  setScriptOverride: (name, content) => {
    get().mutate((d) => {
      d.scriptOverrides[name] = content;
    }, { mergeKey: `script-override:${name}` });
  },

  resetScriptOverride: (name) => {
    get().mutate((d) => {
      delete d.scriptOverrides[name];
    });
    get().showToast(`已重新启用 ${name} 的自动生成内容`, 'success');
  },

  addCustomFile: (name, content) => {
    const trimmed = name.trim();
    if (!SCRIPT_NAME_RE.test(trimmed) || trimmed.includes('..')) return { ok: false, error: '文件名需为英文/数字/下划线/连字符组成的相对路径，并以 .rpy 结尾（如 extras/epilogue.rpy）。' };
    if (GENERATED_NAMES.includes(trimmed)) return { ok: false, error: `${trimmed} 是自动生成文件，请直接在代码视图中覆盖编辑它。` };
    if (get().project.customFiles.some((f) => f.name === trimmed)) return { ok: false, error: `自定义脚本 ${trimmed} 已存在。` };
    const now = Date.now();
    const file: ScriptFile = {
      id: uid('file'),
      name: trimmed,
      content: content ?? `# ${trimmed}\n# 手写脚本：不会被 StageLab 自动覆盖。\n\n`,
      createdAt: now,
      updatedAt: now,
    };
    get().mutate((d) => {
      d.customFiles.push(file);
    });
    set({ selectedScriptFile: trimmed });
    get().showToast(`已新建脚本 ${trimmed}`, 'success');
    return { ok: true };
  },

  importScriptFile: (fileName, content) => {
    const name = (fileName || '').replace(/\\/g, '/').split('/').pop()?.trim() ?? '';
    if (!name.endsWith('.rpy')) return { ok: false, error: '只支持导入 .rpy 脚本文件。' };
    if (GENERATED_NAMES.includes(name)) {
      get().mutate((d) => {
        d.scriptOverrides[name] = content;
      });
      set({ selectedScriptFile: name });
      get().showToast(`已导入 ${name} 并接管为手动覆盖；自动生成暂停写入此文件`, 'success');
      return { ok: true };
    }
    if (get().project.customFiles.some((f) => f.name === name)) {
      return { ok: false, error: `手写脚本 ${name} 已存在；请先删除或重命名后再导入。` };
    }
    if (!SCRIPT_NAME_RE.test(name)) {
      return { ok: false, error: '文件名仅支持字母 / 数字 / 下划线 / 连字符，并以 .rpy 结尾。' };
    }
    const now = Date.now();
    const file: ScriptFile = { id: uid('file'), name, content, createdAt: now, updatedAt: now };
    get().mutate((d) => {
      d.customFiles.push(file);
    });
    set({ selectedScriptFile: name });
    get().showToast(`已导入手写脚本 ${name}`, 'success');
    return { ok: true };
  },

  updateCustomFile: (id, content) => {
    get().mutate((d) => {
      const f = d.customFiles.find((x) => x.id === id);
      if (f) {
        f.content = content;
        f.updatedAt = Date.now();
      }
    }, { mergeKey: `custom-file:${id}` });
  },

  deleteCustomFile: (id) => {
    const state = get();
    const file = state.project.customFiles.find((f) => f.id === id);
    if (!file) return;
    state.mutate((d) => {
      d.customFiles = d.customFiles.filter((f) => f.id !== id);
    });
    if (state.selectedScriptFile === file.name) set({ selectedScriptFile: 'script.rpy' });
    get().showToast(`已删除脚本 ${file.name}`, 'info');
  },

  // ---------------------------------------------------------------------------------------- ui
  openModal: (modal) => set({ modal }),
  closeModal: () => set({ modal: null }),
  askConfirm: (confirm) => set({ confirm }),
  closeConfirm: () => set({ confirm: null }),
  showToast: (message, kind = 'success') => {
    if (kind === 'error') addLog('error', 'app', `操作失败：${message}`);
    else if (kind === 'info') addLog('info', 'app', message);
    else addLog('debug', 'app', message);
    set({ toast: { id: uid('toast'), kind, message } });
  },
  dismissToast: (id) => {
    if (get().toast?.id === id) set({ toast: null });
  },
}));

function getEffectiveDefaultFile(project: Project): string {
  if (GENERATED_NAMES.includes('script.rpy')) return 'script.rpy';
  return project.customFiles[0]?.name ?? 'script.rpy';
}

// Helpful derived helpers (not hooks)
export function getSelectedStage(state: AppState): Stage | undefined {
  return state.project.stages.find((s) => s.id === state.selectedStageId);
}

export function getSelectedEvent(state: AppState): StageEvent | null {
  const stage = getSelectedStage(state);
  if (!stage || !state.selectedEventId) return null;
  return stage.events.find((e) => e.id === state.selectedEventId) ?? null;
}

export function getPreviewBase(state: AppState): VarState | null {
  return state.previewVarsStageId === state.selectedStageId ? state.previewVarsBase : null;
}

export function categoryLabel(v: VariableDef): string {
  return CATEGORY_LABEL[v.category] ?? v.category;
}

export { uniqueAssetFileName };
