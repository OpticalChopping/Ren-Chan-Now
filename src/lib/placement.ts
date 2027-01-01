/* 图片素材的摆放：Ren'Py 内建 left / center / right 位置，以及素材级别的默认位置。 */
import type { Asset, PositionPreset, SpriteEvent } from '../types';

export const POSITION_PRESETS: PositionPreset[] = ['left', 'center', 'right'];

export const POSITION_PRESET_LABEL: Record<PositionPreset, string> = {
  left: '左',
  center: '中',
  right: '右',
};

export const POSITION_PRESET_SHORT: Record<PositionPreset, string> = {
  left: '左',
  center: '中',
  right: '右',
};

export const POSITION_PRESET_AT: Record<PositionPreset, string> = {
  left: 'at left',
  center: 'at center',
  right: 'at right',
};

export const ASSET_PLACEMENT_OPTIONS: Array<{
  value: 'custom' | PositionPreset;
  label: string;
  title: string;
}> = [
  { value: 'custom', label: '自定义', title: '使用素材的默认 X / Y 中心点（或类型默认坐标）' },
  { value: 'left', label: '左', title: "Ren'Py 内建 at left：左侧、底部对齐" },
  { value: 'center', label: '中', title: "Ren'Py 内建 at center：水平居中、底部对齐" },
  { value: 'right', label: '右', title: "Ren'Py 内建 at right：右侧、底部对齐" },
];

export const DEFAULT_STAGE_FRAME = { width: 1920, height: 1080 };
export const SPRITE_PLACEMENT_FALLBACK = { x: 0.52, y: 0.72 };
export const SPRITE_ASSET_FALLBACK = { x: 0.52, y: 0.70 };
export const UI_PLACEMENT_FALLBACK = { x: 0.5, y: 0.28 };
export const UI_ASSET_FALLBACK = { x: 0.5, y: 0.26 };

const POSITION_MIN = -0.2;
const POSITION_MAX = 1.2;

export function isPositionPreset(value: unknown): value is PositionPreset {
  return value === 'left' || value === 'center' || value === 'right';
}

export function normalizePositionPreset(value: unknown): PositionPreset | null {
  return isPositionPreset(value) ? value : null;
}

export function isImageAsset(asset: Pick<Asset, 'kind'> | undefined): boolean {
  return asset?.kind === 'background' || asset?.kind === 'sprite' || asset?.kind === 'ui';
}

/** 只有立绘 / UI 会被作为可拖动的叠加事件插入；背景走舞台背景通道。 */
export function supportsCustomAssetDefault(asset: Pick<Asset, 'kind'> | undefined): boolean {
  return asset?.kind === 'sprite' || asset?.kind === 'ui';
}

function clampAssetCoordinate(value: number): number {
  return Math.max(POSITION_MIN, Math.min(POSITION_MAX, Math.round(value * 1000) / 1000));
}

export function hasCustomAssetDefault(asset: Pick<Asset, 'defaultX' | 'defaultY'> | undefined): boolean {
  return !!asset && Number.isFinite(asset.defaultX) && Number.isFinite(asset.defaultY);
}

/**
 * 计算新插入事件的位置。自定义默认坐标优先于旧的类型默认；素材预设存在时作为事件预设。
 * 返回的位置在预设模式下仍会写入 x / y，供用户以后切回「自定义」时使用。
 */
export function resolveAssetCreationPlacement(
  asset: Pick<Asset, 'positionPreset' | 'defaultX' | 'defaultY'> | undefined,
  fallback: { x: number; y: number },
): { x: number; y: number; positionPreset: PositionPreset | null } {
  const preset = normalizePositionPreset(asset?.positionPreset);
  const x = hasCustomAssetDefault(asset) ? clampAssetCoordinate(asset!.defaultX as number) : fallback.x;
  const y = hasCustomAssetDefault(asset) ? clampAssetCoordinate(asset!.defaultY as number) : fallback.y;
  return { x, y, positionPreset: preset };
}

/**
 * 屏幕上 Ren'Py 内建 left / center / right 的事件中心点（供 StageLab 预览近似）。
 * Ren'Py 这三个变换使用 xpos/xanchor = 0 / 0.5 / 1、ypos/yanchor = 1.0（底部对齐）。
 */
export function effectiveSpriteCenter(
  event: Pick<SpriteEvent, 'x' | 'y' | 'scale' | 'positionPreset'>,
  asset: Pick<Asset, 'width' | 'height'> | undefined,
  frame = DEFAULT_STAGE_FRAME,
): { x: number; y: number; positionPreset: PositionPreset | null } {
  const preset = normalizePositionPreset(event.positionPreset);
  if (!preset) return { x: event.x, y: event.y, positionPreset: null };
  const assetWidth = Number.isFinite(asset?.width) && (asset?.width ?? 0) > 0 ? (asset!.width as number) : 800;
  const assetHeight = Number.isFinite(asset?.height) && (asset?.height ?? 0) > 0 ? (asset!.height as number) : 1200;
  const scale = Math.max(0.01, Number(event.scale) || 1);
  const width = assetWidth * scale;
  const height = assetHeight * scale;
  const x =
    preset === 'left'
      ? width / (2 * frame.width)
      : preset === 'center'
        ? 0.5
        : 1 - width / (2 * frame.width);
  const y = 1 - height / (2 * frame.height);
  return { x, y, positionPreset: preset };
}

export function assetDefaultPlacementSummary(asset: Asset | undefined): string {
  if (!asset) return '素材缺失';
  const preset = normalizePositionPreset(asset.positionPreset);
  if (preset) return `Ren'Py 引擎预设：${POSITION_PRESET_LABEL[preset]}（${POSITION_PRESET_AT[preset]}）`;
  if (asset.kind === 'background') return '自定义：舞台背景默认全屏显示';
  if (hasCustomAssetDefault(asset)) {
    return `自定义中心点：X ${Math.round((asset.defaultX as number) * 1000) / 10}% / Y ${Math.round((asset.defaultY as number) * 1000) / 10}%`;
  }
  return '未设置（新插入沿用立绘 / UI 的默认坐标）';
}

export function positionPresetAtClause(value: unknown): string {
  const preset = normalizePositionPreset(value);
  return preset ? ` at ${preset}` : '';
}
