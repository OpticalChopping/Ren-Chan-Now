/* ------------------------------------------------------------------------------------------------
 * UI 自定义编辑器辅助：分辨率 / 比例 / 按钮尺寸参考，几何与样式规范化，生成的 Ren'Py 标识与 SVG 背景。
 * 设计空间固定为 1920×1080（与 Ren'Py 项目分辨率、StageLab 预览一致）。
 * ---------------------------------------------------------------------------------------------- */
import type { CSSProperties } from 'react';
import type { FeatureDef, Stage, UiButtonDef } from '../types';

export const UI_CANVAS = { width: 1920, height: 1080 } as const;
export const UI_SAFE_MARGIN = 0.05;
export const UI_GRID = 8;
export const UI_MIN_BUTTON = { width: 48, height: 32 } as const;
export const UI_MAX_BUTTON = { width: 1600, height: 600 } as const;
export const UI_MAX_RADIUS = 32;
export const UI_MAX_BORDER = 6;
export const UI_FONT_SIZES = [22, 24, 28, 32, 36, 40] as const;
export const UI_TEXT_SIZES = [24, 28, 32, 36, 40] as const;

export interface UiResolutionStandard {
  id: string;
  label: string;
  width: number;
  height: number;
  ratio: string;
  badge?: string;
  note: string;
}

export const UI_RESOLUTION_STANDARDS: UiResolutionStandard[] = [
  {
    id: '1920x1080',
    label: '1920 × 1080',
    width: 1920,
    height: 1080,
    ratio: '16:9',
    badge: '基准',
    note: 'StageLab 的设计空间与 Ren\'Py 8.x 项目推荐分辨率（Full HD）。所有按钮坐标、字号都以它为基准。',
  },
  {
    id: '1280x720',
    label: '1280 × 720',
    width: 1280,
    height: 720,
    ratio: '16:9',
    note: '同比例的低配窗口 / 小屏参考：UI 等比缩小到 66.7%；建议在 1920×1080 下设计再整体缩放。',
  },
  {
    id: '1600x900',
    label: '1600 × 900',
    width: 1600,
    height: 900,
    ratio: '16:9',
    note: '16:9 的常见笔记本分辨率；设计时保持安全区，避免元素贴边。',
  },
  {
    id: '2560x1440',
    label: '2560 × 1440',
    width: 2560,
    height: 1440,
    ratio: '16:9',
    badge: '2K',
    note: '2K 屏幕参考。Ren\'Py 矢量 / 文字会按窗口缩放；SVG 按钮背景也能保持清晰。',
  },
  {
    id: '3840x2160',
    label: '3840 × 2160',
    width: 3840,
    height: 2160,
    ratio: '16:9',
    badge: '4K',
    note: '4K 参考：与 1920×1080 同比例，不需要改变布局；图片素材需足够清晰。',
  },
  {
    id: '1920x1200',
    label: '1920 × 1200',
    width: 1920,
    height: 1200,
    ratio: '16:10',
    note: '16:10 屏幕的参考比例；上下空间更多、左右不变。核心入口建议放在中心安全区。',
  },
  {
    id: '1440x1080',
    label: '1440 × 1080',
    width: 1440,
    height: 1080,
    ratio: '4:3',
    note: '4:3 兼容参考：横向更窄；横向排列的按钮组需相应收窄或换行。',
  },
  {
    id: '2560x1080',
    label: '2560 × 1080',
    width: 2560,
    height: 1080,
    ratio: '21:9',
    note: '超宽屏参考：两侧可能留黑或被裁切；按钮用归一化中心定位并避开边缘。',
  },
];

export interface UiRatioStandard {
  ratio: string;
  label: string;
  note: string;
}

export const UI_RATIO_STANDARDS: UiRatioStandard[] = [
  { ratio: '16:9', label: '画面 / 弹窗', note: '基准画面比例；全屏面板、插图与过场使用。' },
  { ratio: '4:1', label: '标准横向按钮', note: '如 320×80，适合「存档 / 读档 / 设置 / 成就」等功能按钮。' },
  { ratio: '3:1', label: '紧凑横向按钮', note: '如 240×80，适合次级操作或角落入口。' },
  { ratio: '2:1', label: '卡片式按钮', note: '较宽、可放一行主文字 + 副标题的入口。' },
  { ratio: '1:1', label: '图标按钮', note: '如 88×88 / 96×96，适合齿轮、返回、菜单等图标。' },
  { ratio: '16:10', label: '屏幕参考', note: '16:10 屏幕的画面比例；UI 尽量放在中心安全区。' },
  { ratio: '4:3', label: '屏幕参考', note: '4:3 屏幕的画面比例；横向按钮组需收窄。' },
  { ratio: '21:9', label: '屏幕参考', note: '超宽屏画面比例；主内容居中，角落元素避免贴边。' },
];

export interface UiButtonSizePreset {
  id: string;
  name: string;
  width: number;
  height: number;
  use: string;
}

export const UI_BUTTON_PRESETS: UiButtonSizePreset[] = [
  { id: 'primary', name: '主操作按钮', width: 420, height: 96, use: '开始游戏 / 继续游戏' },
  { id: 'standard', name: '标准功能按钮', width: 320, height: 80, use: '存档 / 读档 / 设置 / 成就' },
  { id: 'small', name: '紧凑按钮', width: 240, height: 64, use: '角落入口 / 次级操作' },
  { id: 'icon', name: '图标按钮', width: 88, height: 88, use: '设置齿轮 / 返回 / 菜单' },
  { id: 'wide', name: '长条按钮', width: 560, height: 88, use: '标题界面的大入口' },
  { id: 'card', name: '卡片式按钮', width: 560, height: 120, use: '主文字 + 副标题的功能卡片' },
];

/** 设计规范参考（用于 UI 编辑器右侧参考区） */
export const UI_DESIGN_NOTES = {
  grid: UI_GRID,
  safeMarginPx: { x: Math.round(UI_CANVAS.width * UI_SAFE_MARGIN), y: Math.round(UI_CANVAS.height * UI_SAFE_MARGIN) },
  safeMarginPercent: Math.round(UI_SAFE_MARGIN * 100),
  spacing: [8, 16, 24, 32],
  textSizes: UI_TEXT_SIZES,
  minTapTarget: 48,
  note: '按钮建议保持「文字大小 × 1.5 以上高度」，成组按钮间距 ≥ 16px；重要入口不要贴边，放在 5% 安全区内。',
} as const;

export interface UiButtonColorDefaults {
  backgroundColor: string;
  hoverColor: string;
  textColor: string;
  borderColor: string;
  borderWidth: number;
  radius: number;
  fontSize: number;
}

export const UI_BUTTON_STYLE_DEFAULTS: UiButtonColorDefaults = {
  backgroundColor: '#1b2438',
  hoverColor: '#2c3a56',
  textColor: '#f7f1e6',
  borderColor: '#ff9d72',
  borderWidth: 2,
  radius: 14,
  fontSize: 26,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    [x, y] = [y, x % y];
  }
  return x || 1;
}

/**
 * 把宽高写成更易读的「比例」：
 * 能约成小整数比（宽高约数后的两项都 ≤ 20）时返回 4:1、1:1；
 * 否则返回小数比，如 4.38 : 1。宽高必须在 1 以上（否则按 1 处理）。
 */
export function aspectLabel(width: number, height: number): string {
  const w = Math.max(1, Math.round(Number(width) || 0));
  const h = Math.max(1, Math.round(Number(height) || 0));
  const g = gcd(w, h);
  const rw = w / g;
  const rh = h / g;
  if (rw <= 20 && rh <= 20) return `${rw}:${rh}`;
  return `${(w / h).toFixed(2)} : 1`;
}

export function normalizeHexColor(value: string | undefined, fallback: string): string {
  const raw = String(value || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw
      .slice(1)
      .split('')
      .map((c) => c + c)
      .join('')}`.toLowerCase();
  }
  return fallback;
}

export function clampButtonSize(width: number, height: number): { width: number; height: number } {
  const w = clamp(Number.isFinite(width) ? width : 320, UI_MIN_BUTTON.width, UI_MAX_BUTTON.width);
  const h = clamp(Number.isFinite(height) ? height : 80, UI_MIN_BUTTON.height, UI_MAX_BUTTON.height);
  return { width: Math.round(w), height: Math.round(h) };
}

/**
 * 让按钮完整留在 1920×1080 画布内：输入按钮尺寸与中心坐标（归一化），
 * 返回夹紧后的中心坐标。中心坐标保留 4 位小数。
 */
export function clampButtonCenter(
  button: Pick<UiButtonDef, 'x' | 'y' | 'width' | 'height'>,
): { x: number; y: number } {
  const { width, height } = clampButtonSize(button.width, button.height);
  const halfW = width / 2 / UI_CANVAS.width;
  const halfH = height / 2 / UI_CANVAS.height;
  const nx = clamp(Number.isFinite(button.x) ? button.x : 0.5, halfW, 1 - halfW);
  const ny = clamp(Number.isFinite(button.y) ? button.y : 0.5, halfH, 1 - halfH);
  return { x: round4(nx), y: round4(ny) };
}

export interface UiButtonRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/** 返回设计空间中的像素矩形（按钮中心 + 宽高）。 */
export function buttonRect(button: Pick<UiButtonDef, 'x' | 'y' | 'width' | 'height'>): UiButtonRect {
  const { width, height } = clampButtonSize(button.width, button.height);
  const cx = button.x * UI_CANVAS.width;
  const cy = button.y * UI_CANVAS.height;
  return {
    left: Math.round((cx - width / 2) * 100) / 100,
    top: Math.round((cy - height / 2) * 100) / 100,
    right: Math.round((cx + width / 2) * 100) / 100,
    bottom: Math.round((cy + height / 2) * 100) / 100,
    width,
    height,
  };
}

/** 生成按钮在预览中的 CSS 样式（不含定位与宽高）。 */
export function buttonCssStyle(button: Pick<
  UiButtonDef,
  'backgroundColor' | 'hoverColor' | 'textColor' | 'borderColor' | 'borderWidth' | 'radius' | 'fontSize'
>): CSSProperties {
  const background = normalizeHexColor(button.backgroundColor, UI_BUTTON_STYLE_DEFAULTS.backgroundColor);
  const hover = normalizeHexColor(button.hoverColor, UI_BUTTON_STYLE_DEFAULTS.hoverColor);
  const text = normalizeHexColor(button.textColor, UI_BUTTON_STYLE_DEFAULTS.textColor);
  const border = normalizeHexColor(button.borderColor, UI_BUTTON_STYLE_DEFAULTS.borderColor);
  const borderWidth = clamp(Number(button.borderWidth) || 0, 0, UI_MAX_BORDER);
  const radius = clamp(Number(button.radius) || 0, 0, UI_MAX_RADIUS);
  const fontSize = clamp(Number(button.fontSize) || UI_BUTTON_STYLE_DEFAULTS.fontSize, 12, 72);
  return {
    backgroundColor: background,
    color: text,
    border: `${borderWidth}px solid ${border}`,
    borderRadius: `${radius}px`,
    fontSize: `${fontSize}px`,
    ['--ui-btn-hover-bg' as string]: hover,
  };
}

export function sanitizeUiIdentifier(value: string, fallback = 'item'): string {
  const s = String(value || '')
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return s || fallback;
}

/** 一个成就功能生成的 screen 名称（唯一、合法标识符）。 */
export function featureScreenName(feature: Pick<FeatureDef, 'id'>): string {
  return `stagelab_feature_${sanitizeUiIdentifier(feature.id, 'feature')}`;
}

/** 某个舞台生成的按钮 screen 名称。 */
export function stageUiScreenName(stage: Pick<Stage, 'label' | 'id'>): string {
  return `stagelab_ui_${sanitizeUiIdentifier(stage.label || stage.id, 'stage')}`;
}

/** 生成按钮需要的 9-slice SVG 背景（idle / hover）。 */
export function buttonSvgAssetPath(button: Pick<UiButtonDef, 'id'>, variant: 'idle' | 'hover'): string {
  return `ui/generated/stagelab_button_${sanitizeUiIdentifier(button.id, 'button')}_${variant}.svg`;
}

/** Frame() 的九宫格边框宽度：至少覆盖圆角 + 边框线，并在 96×96 源图范围内。 */
export function buttonSvgFrameBorder(button: Pick<UiButtonDef, 'radius' | 'borderWidth'>): number {
  const radius = clamp(Number(button.radius) || 0, 0, UI_MAX_RADIUS);
  const border = clamp(Number(button.borderWidth) || 0, 0, UI_MAX_BORDER);
  return Math.min(42, Math.max(4, Math.round(radius + border + 2)));
}

export function buttonSvg(button: Pick<
  UiButtonDef,
  'id' | 'backgroundColor' | 'hoverColor' | 'borderColor' | 'borderWidth' | 'radius'
>, variant: 'idle' | 'hover'): string {
  const borderWidth = clamp(Number(button.borderWidth) || 0, 0, UI_MAX_BORDER);
  const radius = clamp(Number(button.radius) || 0, 0, UI_MAX_RADIUS);
  const fill = variant === 'idle'
    ? normalizeHexColor(button.backgroundColor, UI_BUTTON_STYLE_DEFAULTS.backgroundColor)
    : normalizeHexColor(button.hoverColor, UI_BUTTON_STYLE_DEFAULTS.hoverColor);
  const stroke = normalizeHexColor(button.borderColor, UI_BUTTON_STYLE_DEFAULTS.borderColor);
  const size = 96;
  const inset = borderWidth / 2;
  const rect = `<rect x="${inset}" y="${inset}" width="${size - borderWidth}" height="${size - borderWidth}" rx="${radius}" ry="${radius}" fill="${fill}"${borderWidth > 0 ? ` stroke="${stroke}" stroke-width="${borderWidth}"` : ''}/>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`,
    `  ${rect}`,
    '</svg>',
    '',
  ].join('\n');
}

/** 功能在按钮中触发的动作摘要（仅编辑器显示）。 */
export function featureActionSummary(feature: FeatureDef | undefined): string {
  if (!feature) return '（功能缺失）';
  switch (feature.kind) {
    case 'achievements':
      return `Show("${featureScreenName(feature)}")`;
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
      const target = feature.target || '（未填写目标）';
      if (feature.actionType === 'show_menu') return `ShowMenu("${target}")`;
      if (feature.actionType === 'jump') return `Jump("${target}")`;
      return `Show("${target}")`;
    }
    default:
      return '（未知）';
  }
}
