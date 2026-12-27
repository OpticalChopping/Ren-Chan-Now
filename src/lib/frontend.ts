/* ------------------------------------------------------------------------------------------------
 * 开场 / 菜单 / 多套 UI 的共享常量与命名工具。
 * 生成物：
 *   - 开场：label splashscreen + stagelab_splash_logo_<n> screens（stage_frontend.rpy）
 *   - 菜单：每个界面屏幕 stagelab_menu_<kind>_<setSlug>，以及按活动 UI / 备用条件分发的 dispatcher
 *   - 舞台按钮：按 UI 套件分组；多套时用「舞台名」dispatcher 切换
 * 所有名字只依赖稳定 slug / 舞台 label，重命名显示名不会破坏引用。
 * ---------------------------------------------------------------------------------------------- */
import type { MenuActionType, MenuKind, Project, Stage, UiSetDef } from '../types';
import { sanitizeUiIdentifier } from './ui';

export const MENU_KIND_ORDER: MenuKind[] = ['main', 'settings', 'ingame', 'pause'];

export const MENU_KIND_LABEL: Record<MenuKind, string> = {
  main: '开始菜单',
  settings: '设置菜单',
  ingame: '游戏进行中菜单',
  pause: '暂停菜单',
};

export const MENU_KIND_EN: Record<MenuKind, string> = {
  main: 'MAIN MENU',
  settings: 'SETTINGS',
  ingame: 'IN-GAME MENU',
  pause: 'PAUSE MENU',
};

export const MENU_KIND_HINT: Record<MenuKind, string> = {
  main: '游戏启动时显示（覆盖 Ren\'Py 的 main_menu screen）；可用「开始游戏」「读取存档」「打开设置」等按钮。',
  settings: '自定义设置画面；可从开始菜单 / 进行中菜单 / 暂停菜单用「打开自定义设置菜单」按钮进入，或把「设置菜单入口」功能加到舞台按钮。从进行中 / 暂停菜单进入时会先关闭当前菜单，设置关闭后回到游戏。',
  ingame: '游戏进行中的弹出菜单；在「界面」页创建「游戏内菜单入口」功能并加入任意舞台按钮后，点击即可打开。',
  pause: '独立的暂停菜单；在「界面」页创建「暂停菜单入口」功能并加入任意舞台按钮后，点击即可打开。',
};

export const MENU_ACTION_LABEL: Record<MenuActionType, string> = {
  start: '开始游戏（Start）',
  load: '读取存档（ShowMenu("load")）',
  save: '保存进度（ShowMenu("save")）',
  preferences: '打开 Ren\'Py 原生设置（音量 / 文字速度等）',
  open_settings: '打开自定义设置菜单',
  close_menu: '关闭菜单 / 继续游戏',
  main_menu: '返回开始菜单（MainMenu）',
  quit: '退出游戏（Quit）',
  pref_display_window: '显示：窗口模式',
  pref_display_fullscreen: '显示：全屏模式',
  pref_skip_seen: '跳过：仅已读文本',
  pref_skip_all: '跳过：全部文本',
  pref_transitions_all: '转场：开启',
  pref_transitions_none: '转场：关闭',
  feature: '触发已有功能（成就 / 存档 / 自定义…）',
  custom_screen: '自定义：Show(screen)',
  custom_menu: '自定义：ShowMenu(menu)',
  custom_jump: '自定义：Jump(label)',
};

export const MENU_ACTIONS_BY_KIND: Record<MenuKind, MenuActionType[]> = {
  main: ['start', 'load', 'preferences', 'open_settings', 'quit', 'feature', 'custom_screen', 'custom_menu', 'custom_jump'],
  settings: [
    'close_menu',
    'pref_display_window',
    'pref_display_fullscreen',
    'pref_skip_seen',
    'pref_skip_all',
    'pref_transitions_all',
    'pref_transitions_none',
    'preferences',
    'feature',
    'custom_screen',
    'custom_menu',
    'custom_jump',
  ],
  ingame: ['close_menu', 'save', 'load', 'preferences', 'open_settings', 'main_menu', 'quit', 'feature', 'custom_screen', 'custom_menu', 'custom_jump'],
  pause: ['close_menu', 'save', 'load', 'preferences', 'open_settings', 'main_menu', 'quit', 'feature', 'custom_screen', 'custom_menu', 'custom_jump'],
};

export const MENU_PREF_ACTIONS: MenuActionType[] = [
  'pref_display_window',
  'pref_display_fullscreen',
  'pref_skip_seen',
  'pref_skip_all',
  'pref_transitions_all',
  'pref_transitions_none',
];

export function menuActionNeedsTarget(action: MenuActionType): boolean {
  return action === 'custom_screen' || action === 'custom_menu' || action === 'custom_jump';
}

export function menuActionUsesFeature(action: MenuActionType): boolean {
  return action === 'feature';
}

/** 每个 UI 套件对应的菜单内容 screen 名（所有 kind 统一规则）。 */
export function menuSetScreenName(slug: string, kind: MenuKind): string {
  return `stagelab_menu_${kind}_${sanitizeUiIdentifier(slug, 'set')}`;
}

/** 菜单的运行时入口：main 用 Ren'Py 内置 screen 名 main_menu；其余由 StageLab 生成。 */
export function menuDispatcherName(kind: MenuKind): string {
  return kind === 'main' ? 'main_menu' : `stagelab_menu_${kind}`;
}

export function isMenuOverlayKind(kind: MenuKind): boolean {
  return kind !== 'main';
}

export function stageUiSetScreenName(slug: string, stage: Pick<Stage, 'label' | 'id'>, stageSlug?: string): string {
  const s = stageSlug || sanitizeUiIdentifier(stage.label || stage.id, 'stage');
  return `stagelab_ui_${sanitizeUiIdentifier(slug, 'set')}_${s}`;
}

/** 默认套件 = uiSets[0]；必须是列表第一项。 */
export function defaultUiSet(project: Pick<Project, 'uiSets'>): UiSetDef | undefined {
  return project.uiSets[0];
}

export function defaultUiSetId(project: Pick<Project, 'uiSets'>): string {
  return project.uiSets[0]?.id || '';
}

export function findUiSet(project: Pick<Project, 'uiSets'>, id: string | null | undefined): UiSetDef | undefined {
  return id ? project.uiSets.find((s) => s.id === id) : undefined;
}

export function resolveUiSetForButton(project: Pick<Project, 'uiSets'>, uiSetId: string | null | undefined): UiSetDef | undefined {
  return (uiSetId ? project.uiSets.find((s) => s.id === uiSetId) : undefined) || project.uiSets[0];
}

/** 时间轴 UI 切换使用的运行时键：稳定 slug（经 screen 标识符净化）。 */
export function uiSetRuntimeKey(set: Pick<UiSetDef, 'slug'>): string {
  return sanitizeUiIdentifier(set.slug, 'set');
}

/** 工程是否包含任何时间轴 UI 切换点。 */
export function hasUiSwitchEvents(project: Pick<Project, 'stages'>): boolean {
  return project.stages.some((stage) => stage.events.some((e) => e.type === 'ui_switch'));
}

/** 是否需要生成并初始化 `stagelab_active_ui_set`（多套 UI 或存在切换点）。 */
export function usesUiSwitchingState(project: Pick<Project, 'uiSets' | 'stages'>): boolean {
  return project.uiSets.length > 1 || hasUiSwitchEvents(project);
}

/** 在给定舞台的时间点解析当前生效的 UI 套件 id。 */
export function uiSetAtTime(
  project: Pick<Project, 'uiSets'>,
  stage: Pick<Stage, 'events'>,
  time: number,
  baseUiSetId?: string | null,
): string {
  if (!project.uiSets.length) return '';
  const base = baseUiSetId && project.uiSets.some((s) => s.id === baseUiSetId) ? baseUiSetId : project.uiSets[0].id;
  let current = base;
  const switches = stage.events
    .map((e, idx) => ({ e, idx }))
    .filter(({ e }) => e.type === 'ui_switch' && e.start <= time + 1e-6)
    .sort((a, b) => (a.e.start !== b.e.start ? a.e.start - b.e.start : a.idx - b.idx));
  for (const { e } of switches) {
    if (e.type === 'ui_switch' && project.uiSets.some((s) => s.id === e.uiSetId)) current = e.uiSetId;
  }
  return current;
}

/** 按 UI 套件列表顺序，取当前套件之后的下一套（末尾回到第一套）；用于插入点默认目标。 */
export function nextUiSetId(project: Pick<Project, 'uiSets'>, currentId?: string | null): string {
  if (!project.uiSets.length) return '';
  const index = project.uiSets.findIndex((s) => s.id === currentId);
  if (index < 0) return project.uiSets[0].id;
  return project.uiSets[(index + 1) % project.uiSets.length].id;
}

/**
 * 多套 UI 的备用生效顺序：先按列表顺序检查非默认套件的 condition（空条件视为未启用），
 * 最后回退到默认套件（uiSets[0]）；第一套永远作为兜底。
 */
export function orderedConditionalUiSets(project: Pick<Project, 'uiSets'>): Array<{ set: UiSetDef; condition: string }> {
  const result: Array<{ set: UiSetDef; condition: string }> = [];
  for (let i = 1; i < project.uiSets.length; i += 1) {
    const set = project.uiSets[i];
    const condition = (set.condition || '').trim();
    if (condition) result.push({ set, condition });
  }
  return result;
}

export function menuTitleSize(value: number, fallback = 52): number {
  const n = Number(value);
  return Math.max(18, Math.min(120, Number.isFinite(n) ? Math.round(n) : fallback));
}

export function menuSubtitleSize(value: number, fallback = 22): number {
  const n = Number(value);
  return Math.max(12, Math.min(80, Number.isFinite(n) ? Math.round(n) : fallback));
}

export function logoDuration(value: number, fallback = 2.4): number {
  const n = Number(value);
  return Math.max(0.4, Math.min(30, Number.isFinite(n) ? Math.round(n * 10) / 10 : fallback));
}

export function logoFade(value: number, fallback = 0.5): number {
  const n = Number(value);
  return Math.max(0, Math.min(5, Number.isFinite(n) ? Math.round(n * 100) / 100 : fallback));
}
