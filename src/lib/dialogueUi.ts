/* ------------------------------------------------------------------------------------------------
 * 对话 / NVL 界面（ADV say / NVL screen）的共享常量、命名、几何约束与生成资源命名。
 * 这些配置属于 UiSetDef.dialogue / UiSetDef.nvl，编译到 stage_frontend.rpy。
 * ---------------------------------------------------------------------------------------------- */
import type {
  DialogueNameboxDef,
  DialogueQuickAction,
  DialogueUiButtonDef,
  DialogueUiMode,
  DialogueUiPanelDef,
  UiSetDef,
} from '../types';
import { buttonSvg, buttonSvgFrameBorder, normalizeHexColor, sanitizeUiIdentifier } from './ui';

export const DIALOGUE_QUICK_ACTIONS: DialogueQuickAction[] = [
  'rollback',
  'history',
  'skip',
  'auto',
  'save',
  'load',
  'quick_save',
  'quick_load',
  'preferences',
  'hide',
];

export const DIALOGUE_QUICK_ACTION_LABEL: Record<DialogueQuickAction, string> = {
  rollback: '回退上一步',
  history: '对话历史',
  skip: '跳过',
  auto: '自动播放',
  save: '存档',
  load: '读档',
  quick_save: '快速存档',
  quick_load: '快速读档',
  preferences: '设置',
  hide: '隐藏界面',
};

export const DIALOGUE_MODE_LABEL: Record<DialogueUiMode, string> = {
  adv: '对话界面',
  nvl: 'NVL 界面',
};

export const DIALOGUE_MODE_EYEBROW: Record<DialogueUiMode, string> = {
  adv: 'ADV · SAY SCREEN',
  nvl: 'NVL · FULL-SCREEN',
};

export const DIALOGUE_MODE_HINT: Record<DialogueUiMode, string> = {
  adv: '自定义游戏内对话框、说话人名牌与快捷按钮；对应 Ren\'Py 的 say screen。',
  nvl: '自定义 NVL 全屏文字页的窗口、内边距、行距与快捷按钮；对应 Ren\'Py 的 nvl screen。',
};

export const DIALOGUE_PANEL_LIMITS = {
  width: { min: 80, max: 1920 },
  height: { min: 48, max: 1080 },
  scale: { min: 0.25, max: 3 },
  padding: { min: 0, max: 200 },
  imageBorder: { min: 0, max: 96 },
  opacity: { min: 0, max: 1 },
  radius: { min: 0, max: 32 },
  borderWidth: { min: 0, max: 6 },
  lineSpacing: { min: 0, max: 80 },
} as const;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function clampDialogueWidth(value: number): number {
  return clamp(Number.isFinite(value) ? value : 1400, DIALOGUE_PANEL_LIMITS.width.min, DIALOGUE_PANEL_LIMITS.width.max);
}

export function clampDialogueHeight(value: number): number {
  return clamp(Number.isFinite(value) ? value : 240, DIALOGUE_PANEL_LIMITS.height.min, DIALOGUE_PANEL_LIMITS.height.max);
}

export function clampDialogueScale(value: number): number {
  return clamp(Number.isFinite(value) ? value : 1, DIALOGUE_PANEL_LIMITS.scale.min, DIALOGUE_PANEL_LIMITS.scale.max);
}

export function clampDialoguePadding(value: number): number {
  return clamp(Number.isFinite(value) ? value : 48, DIALOGUE_PANEL_LIMITS.padding.min, DIALOGUE_PANEL_LIMITS.padding.max);
}

export function clampDialogueImageBorder(value: number): number {
  return clamp(Number.isFinite(value) ? value : 24, DIALOGUE_PANEL_LIMITS.imageBorder.min, DIALOGUE_PANEL_LIMITS.imageBorder.max);
}

export function clampDialogueOpacity(value: number): number {
  return clamp(Number.isFinite(value) ? value : 0.92, DIALOGUE_PANEL_LIMITS.opacity.min, DIALOGUE_PANEL_LIMITS.opacity.max);
}

export function clampDialogueRadius(value: number): number {
  return clamp(Number.isFinite(value) ? value : 18, DIALOGUE_PANEL_LIMITS.radius.min, DIALOGUE_PANEL_LIMITS.radius.max);
}

export function clampDialogueBorderWidth(value: number): number {
  return clamp(Number.isFinite(value) ? value : 2, DIALOGUE_PANEL_LIMITS.borderWidth.min, DIALOGUE_PANEL_LIMITS.borderWidth.max);
}

export function clampDialogueLineSpacing(value: number): number {
  return clamp(Number.isFinite(value) ? value : 12, DIALOGUE_PANEL_LIMITS.lineSpacing.min, DIALOGUE_PANEL_LIMITS.lineSpacing.max);
}

export function clampDialogueCenterX(value: number): number {
  return clamp(Number.isFinite(value) ? value : 0.5, 0, 1);
}

export function clampDialogueCenterY(value: number): number {
  return clamp(Number.isFinite(value) ? value : 0.82, 0, 1);
}

/** 归一化中心换算为 Ren'Py / 预览像素坐标（1920×1080 设计空间）。 */
export function dialoguePanelPixels(panel: Pick<DialogueUiPanelDef, 'x' | 'y'>): { x: number; y: number } {
  return { x: Math.round(panel.x * 1920 * 100) / 100, y: Math.round(panel.y * 1080 * 100) / 100 };
}

/** 面板在画布上的有效范围（含缩放）；用于溢出提示与预览命中框。 */
export function dialoguePanelRect(panel: Pick<DialogueUiPanelDef, 'x' | 'y' | 'width' | 'height' | 'scale'>): {
  left: number;
  top: number;
  width: number;
  height: number;
  overflow: boolean;
} {
  const width = panel.width * panel.scale;
  const height = panel.height * panel.scale;
  const left = panel.x * 1920 - width / 2;
  const top = panel.y * 1080 - height / 2;
  const overflow = left < -0.5 || top < -0.5 || left + width > 1920.5 || top + height > 1080.5;
  return { left, top, width, height, overflow };
}

export function dialogueQuickActionExpression(action: DialogueQuickAction): string {
  switch (action) {
    case 'rollback':
      return 'Rollback()';
    case 'history':
      return 'ShowMenu("history")';
    case 'skip':
      return 'Skip()';
    case 'auto':
      return 'Preference("auto-forward", "toggle")';
    case 'save':
      return 'ShowMenu("save")';
    case 'load':
      return 'ShowMenu("load")';
    case 'quick_save':
      return 'QuickSave()';
    case 'quick_load':
      return 'QuickLoad()';
    case 'preferences':
      return 'ShowMenu("preferences")';
    case 'hide':
      return 'HideInterface()';
    default:
      return 'Rollback()';
  }
}

/** 每套 UI 的内容 screen 名称：stagelab_say_<slug> / stagelab_nvl_<slug>。 */
export function dialogueScreenName(mode: DialogueUiMode, slug: string): string {
  return `stagelab_${mode === 'adv' ? 'say' : 'nvl'}_${sanitizeUiIdentifier(slug, 'set')}`;
}

/** Ren'Py 原生入口 screen：say / nvl。 */
export function dialogueDispatcherName(mode: DialogueUiMode): 'say' | 'nvl' {
  return mode === 'adv' ? 'say' : 'nvl';
}

/** 窗体 / 名牌的 ATL transform 名（放置与缩放）。 */
export function dialogueTransformName(mode: DialogueUiMode, slug: string, part: 'window' | 'namebox'): string {
  return `stagelab_dialogue_${mode}_${part}_${sanitizeUiIdentifier(slug, 'set')}`;
}

export function dialoguePanelSvgAssetPath(mode: DialogueUiMode, slug: string, part: 'window' | 'namebox'): string {
  return `ui/generated/stagelab_dialogue_${mode}_${sanitizeUiIdentifier(slug, 'set')}_${part}.svg`;
}

export function dialogueButtonSvgAssetPath(
  mode: DialogueUiMode,
  slug: string,
  buttonId: string,
  variant: 'idle' | 'hover',
): string {
  return `ui/generated/stagelab_dialogue_${mode}_${sanitizeUiIdentifier(slug, 'set')}_btn_${sanitizeUiIdentifier(buttonId, 'button')}_${variant}.svg`;
}

/** 生成 96×96 9-slice 对话窗 / 名牌背景（填色 + 圆角 + 描边 + 不透明度）。 */
export function dialoguePanelSvg(panel: Pick<
  DialogueUiPanelDef,
  'backgroundColor' | 'borderColor' | 'borderWidth' | 'radius' | 'backgroundOpacity'
>): string {
  const size = 96;
  const fill = normalizeHexColor(panel.backgroundColor, '#101522');
  const stroke = normalizeHexColor(panel.borderColor, '#ff9d72');
  const borderWidth = clampDialogueBorderWidth(panel.borderWidth);
  const radius = clampDialogueRadius(panel.radius);
  const opacity = clampDialogueOpacity(panel.backgroundOpacity);
  const inset = borderWidth / 2;
  const rect = `<rect x="${inset}" y="${inset}" width="${size - borderWidth}" height="${size - borderWidth}" rx="${radius}" ry="${radius}" fill="${fill}" fill-opacity="${opacity}"${borderWidth > 0 ? ` stroke="${stroke}" stroke-width="${borderWidth}" stroke-opacity="${opacity}"` : ''}/>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`,
    `  ${rect}`,
    '</svg>',
    '',
  ].join('\n');
}

/** 为现有 SVG 按钮生成函数生成快速按钮资源。 */
export function dialogueButtonSvg(
  button: Pick<DialogueUiButtonDef, 'backgroundColor' | 'hoverColor' | 'borderColor' | 'borderWidth' | 'radius'>,
  variant: 'idle' | 'hover',
): string {
  return buttonSvg(
    {
      id: 'dialogue',
      backgroundColor: button.backgroundColor,
      hoverColor: button.hoverColor,
      borderColor: button.borderColor,
      borderWidth: button.borderWidth,
      radius: button.radius,
    },
    variant,
  );
}

/** Frame() 的九宫格边距：不超过源图 96 / 2 与元素自身宽高的一半。 */
export function cappedFrameBorder(border: number, width?: number, height?: number): number {
  const cap = 42;
  const base = clamp(border, 0, cap);
  if (!width || !height) return base;
  return Math.min(base, Math.max(2, Math.floor(Math.min(width, height) / 2)));
}

export function dialoguePanelFrameBorder(panel: DialogueUiPanelDef): number {
  if (panel.backgroundAssetId) {
    return Math.min(clampDialogueImageBorder(panel.imageBorder), Math.max(0, Math.floor(Math.min(panel.width, panel.height) / 2)));
  }
  const generated = buttonSvgFrameBorder({ radius: panel.radius, borderWidth: panel.borderWidth });
  return cappedFrameBorder(generated, panel.width, panel.height);
}

export function dialogueButtonFrameBorder(button: DialogueUiButtonDef, width = button.width, height = button.height): number {
  return cappedFrameBorder(buttonSvgFrameBorder(button), width, height);
}

export function dialogueUiHasPanels(set: Pick<UiSetDef, 'dialogue' | 'nvl'>): boolean {
  return !!set.dialogue.window && !!set.nvl.window;
}

/** 名称框 / 窗体的背景图片是否可用：供编辑器和编译器共用（生成的 SVG / 图片路径二选一）。 */
export function dialoguePanelBackgroundImage(
  panel: DialogueUiPanelDef,
  asset: { kind: string; fileName: string } | undefined,
): { kind: 'image'; fileName: string; slice: number } | { kind: 'svg' } {
  if (panel.backgroundAssetId && asset && asset.kind !== 'bgm' && asset.kind !== 'sfx' && asset.kind !== 'voice' && asset.kind !== 'font') {
    return { kind: 'image', fileName: asset.fileName, slice: Math.min(clampDialogueImageBorder(panel.imageBorder), Math.max(0, Math.floor(Math.min(panel.width, panel.height) / 2))) };
  }
  return { kind: 'svg' };
}

/** 背景颜色 + 不透明度转成 CSS rgba（预览用）。 */
export function hexToRgba(color: string, opacity: number): string {
  const hex = normalizeHexColor(color, '#101522').slice(1);
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${clampDialogueOpacity(opacity)})`;
}

export function nameboxEnabled(namebox: DialogueNameboxDef): boolean {
  return namebox.enabled !== false;
}
