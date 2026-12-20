/* 字体与排版：字体素材引用、浏览器 FontFace 预览与 Ren'Py 字体路径解析。 */
import type { Asset, CharacterDef, Project, TypographySettings } from '../types';

export const DEFAULT_TYPOGRAPHY: TypographySettings = {
  advFontId: null,
  nvlFontId: null,
};

/** 旧工程 / 手写工程可能缺少 typography 字段；统一归一化为安全默认值。 */
export function normalizeTypography(raw: unknown): TypographySettings {
  const r = raw && typeof raw === 'object' ? (raw as Partial<TypographySettings>) : {};
  return {
    advFontId: typeof r.advFontId === 'string' && r.advFontId ? r.advFontId : null,
    nvlFontId: typeof r.nvlFontId === 'string' && r.nvlFontId ? r.nvlFontId : null,
  };
}

export function getTypography(project: Project): TypographySettings {
  return normalizeTypography(project.typography);
}

export function getFontAsset(project: Project, id: string | null | undefined): Asset | undefined {
  if (!id) return undefined;
  return project.assets.find((a) => a.id === id && a.kind === 'font');
}

/** Ren'Py 8.x 可直接加载的字体素材：必须是 TTF / OTF 扩展名。 */
export function isSupportedFontAsset(asset: Asset | undefined): asset is Asset {
  return !!asset && asset.kind === 'font' && /\.(ttf|otf)$/i.test(asset.fileName || '');
}

export function projectFontAssets(project: Project): Asset[] {
  return project.assets.filter((a) => isSupportedFontAsset(a));
}

/**
 * 浏览器预览使用的字体族名称。仅由素材 id 派生，稳定、不会与编辑器 UI 字体冲突。
 * Ren'Py 导出使用真实路径（如 fonts/xxx.ttf），两者互不影响。
 */
export function fontFamilyForId(id: string): string {
  const clean = id.replace(/[^A-Za-z0-9_]/g, '_');
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return `StageLabFont_${clean}_${hash.toString(36)}`;
}

function cssStack(asset: Asset): string {
  return `"${fontFamilyForId(asset.id)}", var(--font-display), "Noto Serif SC", "Songti SC", serif`;
}

/** 取指定字体素材的 CSS font-family 栈；未配置或素材缺失时返回 undefined（沿用 CSS 默认字体）。 */
export function cssFontFamily(project: Project, fontId: string | null | undefined): string | undefined {
  const asset = getFontAsset(project, fontId);
  return isSupportedFontAsset(asset) ? cssStack(asset) : undefined;
}

export type DialogueMode = 'adv' | 'nvl';

/** 模式默认字体（ADV 或 NVL）的 CSS 字体栈。 */
export function modeFontFamily(project: Project, mode: DialogueMode): string | undefined {
  const typography = getTypography(project);
  return cssFontFamily(project, mode === 'nvl' ? typography.nvlFontId : typography.advFontId);
}

/** 角色字体优先，其次回退到当前模式（ADV / NVL）的全局字体。 */
export function characterFontFamily(
  project: Project,
  character: CharacterDef | undefined,
  mode: DialogueMode,
): string | undefined {
  const own = character?.fontId ? cssFontFamily(project, character.fontId) : undefined;
  return own ?? modeFontFamily(project, mode);
}

const loadedFonts = new Set<string>();
const loadingFonts = new Map<string, Promise<void>>();

/**
 * 把工程中的字体素材注册到浏览器（FontFace API），供预览使用。
 * 在非浏览器环境（单测 / SSR）下安全地跳过；加载失败不会阻断编辑器。
 */
export function ensureFontAssetLoaded(asset: Asset): Promise<void> {
  if (typeof document === 'undefined' || typeof FontFace === 'undefined' || !asset.url) return Promise.resolve();
  const key = `${asset.id}:${asset.url.length}:${asset.url.slice(-32)}`;
  if (loadedFonts.has(key)) return Promise.resolve();
  const pending = loadingFonts.get(key);
  if (pending) return pending;
  const family = fontFamilyForId(asset.id);
  const task = new FontFace(family, `url(${JSON.stringify(asset.url)})`, { display: 'swap' })
    .load()
    .then((face) => {
      if (!loadedFonts.has(key)) {
        document.fonts.add(face);
        loadedFonts.add(key);
      }
    })
    .catch(() => {
      // 浏览器无法解析的字体仍会原样导出到 Ren'Py；预览回退到默认字体即可，不干扰编辑。
    })
    .finally(() => {
      loadingFonts.delete(key);
    });
  loadingFonts.set(key, task);
  return task;
}

export async function ensureProjectFontsLoaded(project: Project): Promise<void> {
  const fonts = projectFontAssets(project);
  if (!fonts.length) return;
  await Promise.all(fonts.map((asset) => ensureFontAssetLoaded(asset)));
}
