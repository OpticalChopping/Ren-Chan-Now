/**
 * Steam 成就对接的纯函数工具：
 * - Steamworks API 名称（api_name）推导 / 校验
 * - 成就条目（含稀有标记、图标、条件）收集
 * - Steamworks 清单（JSON）与页面就绪度统计
 *
 * 说明：StageLab 不直接调用 Steamworks Web API，也不保存 Steam 凭据。
 * 导出的 Ren'Py 代码通过内置 achievement 模块注册 / 解锁成就，
 * 由 Ren'Py 的 Steam 支持自动与 Steam 同步；主数据（名称 / 描述 / 图标 / 稀有度）
 * 仍须在 Steamworks 后台配置并保持一致。
 */
import type { AchievementDef, Asset, FeatureDef, Project } from '../types';
import { evaluateExpression } from './expr';

export const STEAM_ACHIEVEMENT_API_NAME_RE = /^[A-Za-z][A-Za-z0-9_]{3,127}$/;
/** Steamworks 推荐的 API 命名风格（大写 + ACH_ 前缀）；仅作提示，不作为硬性错误。 */
export const STEAM_ACHIEVEMENT_API_NAME_STYLE_RE = /^ACH_[A-Z0-9_]+$/;
export const STEAM_ICON_RECOMMENDED_SIZE = 256;
export const STEAM_ICON_MIN_SIZE = 64;

export interface AchievementEntry {
  feature: FeatureDef;
  achievement: AchievementDef;
  /** 用于 Steamworks / achievement.register(..., steam=...) 的 API 名称（未填时自动推导）。 */
  apiName: string;
  rare: boolean;
  /** 有效的图片素材；无效或未设置时为 null。 */
  icon: Asset | null;
  /** 相对 game/ 的图标路径；没有有效图标时为空字符串。 */
  iconPath: string;
}

export interface SteamAchievementReadiness {
  total: number;
  rareCount: number;
  missingIconCount: number;
  iconWarningCount: number;
  missingDescriptionCount: number;
  invalidApiNameCount: number;
  styleWarningCount: number;
  invalidConditionCount: number;
  duplicateApiNames: string[];
  duplicateIds: string[];
  duplicateTitles: string[];
  appId: string;
  appIdValid: boolean;
  appIdConfigured: boolean;
}

export interface SteamAchievementManifestEntry {
  apiName: string;
  name: string;
  description: string;
  rare: boolean;
  icon: string | null;
  hint: string;
  condition: string;
  localId: string;
}

export interface SteamAchievementManifest {
  schemaVersion: 1;
  generator: 'RenPy StageLab';
  projectName: string;
  appId: string;
  generatedAt: string;
  note: string;
  achievements: SteamAchievementManifestEntry[];
}

export function isImageAsset(asset: Asset | null | undefined): asset is Asset {
  if (!asset) return false;
  if (asset.kind === 'ui' || asset.kind === 'sprite' || asset.kind === 'background') return true;
  return /^image\//i.test(asset.mime || '');
}

function cleanApiBase(raw: string): string {
  return String(raw || '')
    .normalize('NFKD')
    .replace(/^ach[-_]+/i, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase();
}

/** 从内部 id / 任意名称推导一个合法的 Steamworks API 名称。 */
export function deriveSteamApiName(id: string, fallback = 'ACHIEVEMENT'): string {
  let base = cleanApiBase(id);
  if (!base) base = cleanApiBase(fallback) || 'ACHIEVEMENT';
  let api = base.startsWith('ACH_') ? base : `ACH_${base}`;
  if (!/^[A-Za-z]/.test(api)) api = `ACH_${api}`;
  api = api.slice(0, 128);
  if (!STEAM_ACHIEVEMENT_API_NAME_RE.test(api)) api = 'ACH_ACHIEVEMENT';
  return api;
}

/** 页面上展示 / 输出的 API 名称：优先用户填写，留空时回退到自动推导值。 */
export function achievementApiName(ach: AchievementDef): string {
  const raw = String(ach.steamApiName ?? '').trim();
  return raw || deriveSteamApiName(ach.id || ach.title || 'ACHIEVEMENT');
}

export function isValidSteamApiName(value: string): boolean {
  return STEAM_ACHIEVEMENT_API_NAME_RE.test(String(value || '').trim());
}

export function hasSteamApiNameStyle(value: string): boolean {
  return STEAM_ACHIEVEMENT_API_NAME_STYLE_RE.test(String(value || '').trim());
}

/** 编译器 / 运行时使用的安全名称：用户值非法时回退到推导值，避免生成坏掉的注册代码。 */
export function safeSteamApiName(ach: AchievementDef): string {
  const raw = String(ach.steamApiName ?? '').trim();
  if (isValidSteamApiName(raw)) return raw;
  return deriveSteamApiName(ach.id || ach.title || 'ACHIEVEMENT');
}

export function steamIconAsset(project: Project, ach: AchievementDef): Asset | null {
  if (!ach.iconAssetId) return null;
  const asset = project.assets.find((a) => a.id === ach.iconAssetId);
  return isImageAsset(asset) ? asset : null;
}

/** 页面 / 校验器使用的图标建议（不包含「尚未设置」的判断）。 */
export function achievementIconIssues(asset: Asset | null | undefined): string[] {
  if (!asset) return [];
  if (!isImageAsset(asset)) return ['所选图标不是图片素材。'];
  const issues: string[] = [];
  const w = asset.width || 0;
  const h = asset.height || 0;
  if (!w || !h) {
    issues.push('无法确认图标像素尺寸；Steamworks 推荐 256×256 方形 PNG/JPG（最小 64×64）。');
    return issues;
  }
  if (w !== h) issues.push(`图标不是正方形（当前 ${w}×${h}）；Steamworks 要求方形图标。`);
  if (Math.min(w, h) < STEAM_ICON_MIN_SIZE) {
    issues.push(`图标小于 ${STEAM_ICON_MIN_SIZE}×${STEAM_ICON_MIN_SIZE}（当前 ${w}×${h}）；Steamworks 最小支持 ${STEAM_ICON_MIN_SIZE}×${STEAM_ICON_MIN_SIZE}。`);
  } else if (w !== STEAM_ICON_RECOMMENDED_SIZE || h !== STEAM_ICON_RECOMMENDED_SIZE) {
    issues.push(`Steamworks 推荐 ${STEAM_ICON_RECOMMENDED_SIZE}×${STEAM_ICON_RECOMMENDED_SIZE}，当前 ${w}×${h}（更大的方形图标会被缩小）。`);
  }
  return issues;
}

export function collectAchievementEntries(project: Project): AchievementEntry[] {
  const entries: AchievementEntry[] = [];
  for (const feature of project.features) {
    if (feature.kind !== 'achievements') continue;
    for (const ach of feature.achievements) {
      const icon = steamIconAsset(project, ach);
      entries.push({
        feature,
        achievement: ach,
        apiName: achievementApiName(ach),
        rare: ach.rare === true,
        icon,
        iconPath: icon?.fileName || '',
      });
    }
  }
  return entries;
}

export function steamAppIdOf(project: Project): string {
  return String(project.steam?.appId ?? '').trim();
}

export function isValidSteamAppId(value: string): boolean {
  const v = String(value ?? '').trim();
  if (!/^\d{1,10}$/.test(v)) return false;
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 && n <= 0xffffffff;
}

/** 返回可安全写入 config.steam_appid 的数字字符串；无效 / 留空时返回空字符串。 */
export function normalizedSteamAppId(project: Project): string {
  const appId = steamAppIdOf(project);
  return isValidSteamAppId(appId) ? appId.replace(/^0+(?=\d)/, '') : '';
}

export function scopeOfProject(project: Project): Record<string, string | number | boolean> {
  const scope: Record<string, string | number | boolean> = {};
  for (const v of project.variables) scope[v.name] = v.initial;
  return scope;
}

/** 保证新 API 名称在当前工程内唯一（大小写不敏感）。 */
export function uniqueSteamApiName(project: Project, preferred: string, excludeAchievementId?: string): string {
  const raw = String(preferred ?? '').trim();
  let root = isValidSteamApiName(raw) ? raw : deriveSteamApiName(raw);
  const used = new Set(
    collectAchievementEntries(project)
      .filter((entry) => entry.achievement.id !== excludeAchievementId)
      .map((entry) => entry.apiName.toLowerCase()),
  );
  if (!used.has(root.toLowerCase())) return root;
  for (let n = 2; n < 1000; n++) {
    const suffix = `_${n}`;
    const candidate = `${root.slice(0, 128 - suffix.length)}${suffix}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
  return deriveSteamApiName(`${root}_${Date.now()}`);
}

/** 页面就绪度统计；不影响工程校验器（校验器另有独立规则，避免重复报同一问题）。 */
export function steamAchievementReadiness(project: Project): SteamAchievementReadiness {
  const entries = collectAchievementEntries(project);
  const scope = scopeOfProject(project);
  const apiNames = new Map<string, number>();
  const ids = new Map<string, number>();
  const titles = new Map<string, number>();
  let missingIconCount = 0;
  let iconWarningCount = 0;
  let missingDescriptionCount = 0;
  let invalidApiNameCount = 0;
  let styleWarningCount = 0;
  let invalidConditionCount = 0;
  let rareCount = 0;

  for (const entry of entries) {
    const ach = entry.achievement;
    const apiKey = entry.apiName.toLowerCase();
    apiNames.set(apiKey, (apiNames.get(apiKey) || 0) + 1);
    ids.set(ach.id, (ids.get(ach.id) || 0) + 1);
    const titleKey = (ach.title || '').trim().toLowerCase();
    if (titleKey) titles.set(titleKey, (titles.get(titleKey) || 0) + 1);

    if (!isValidSteamApiName(entry.apiName)) invalidApiNameCount++;
    if (isValidSteamApiName(entry.apiName) && !hasSteamApiNameStyle(entry.apiName)) styleWarningCount++;
    if (!entry.icon) missingIconCount++;
    else if (achievementIconIssues(entry.icon).length) iconWarningCount++;
    if (!(ach.description || '').trim()) missingDescriptionCount++;
    const condition = (ach.condition || '').trim();
    if (condition) {
      const res = evaluateExpression(condition, scope);
      if (!res.ok) invalidConditionCount++;
    }
    if (entry.rare) rareCount++;
  }

  const appId = steamAppIdOf(project);
  return {
    total: entries.length,
    rareCount,
    missingIconCount,
    iconWarningCount,
    missingDescriptionCount,
    invalidApiNameCount,
    styleWarningCount,
    invalidConditionCount,
    duplicateApiNames: [...apiNames.entries()].filter(([, n]) => n > 1).map(([name]) => name),
    duplicateIds: [...ids.entries()].filter(([, n]) => n > 1).map(([id]) => id),
    duplicateTitles: [...titles.entries()].filter(([, n]) => n > 1).map(([title]) => title),
    appId,
    appIdValid: !appId || isValidSteamAppId(appId),
    appIdConfigured: Boolean(appId),
  };
}

export function buildSteamAchievementManifest(project: Project): SteamAchievementManifest {
  const entries = collectAchievementEntries(project);
  return {
    schemaVersion: 1,
    generator: 'RenPy StageLab',
    projectName: project.name,
    appId: steamAppIdOf(project),
    generatedAt: new Date().toISOString(),
    note:
      'Steamworks 对照清单：StageLab 不调用 Steamworks 管理接口。请按 apiName 在 Steamworks 后台创建成就，' +
      '保持名称 / 描述 / 图标 / 稀有标记一致；图标建议 256×256 方形 PNG/JPG。' +
      'rare 为 StageLab 标记，Steam 的稀有展示由 Valve 按全球解锁率判定。',
    achievements: entries.map((entry) => ({
      apiName: entry.apiName,
      name: entry.achievement.title,
      description: entry.achievement.description,
      rare: entry.rare,
      icon: entry.iconPath || null,
      hint: entry.achievement.hint,
      condition: entry.achievement.condition,
      localId: entry.achievement.id,
    })),
  };
}
