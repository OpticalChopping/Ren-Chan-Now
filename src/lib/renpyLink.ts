/* ------------------------------------------------------------------------------------------------
 * Ren'Py 开发对接客户端：
 * - 通过本地启动器 API 读取 / 保存 SDK 与工程路径、浏览文件夹；
 * - 把当前工程的有效脚本、生成 SVG 与素材直接同步进目标 Ren'Py 工程的 game/；
 * - 调用 Ren'Py CLI 运行 Lint 或启动游戏。
 * 静态托管 / 局域网模式下没有这些 API；所有函数会给出清晰错误。
 * ---------------------------------------------------------------------------------------------- */
import type { Asset, Project } from '../types';
import {
  getEffectiveScriptFiles,
  getGeneratedFrontendAssets,
  getGeneratedUiAssets,
} from './compiler';
import { fetchAssetBlob } from './exporter';
import { detectTerminalBackend, getStageLabSessionToken } from './terminal';

export interface RenpySdkInfo {
  path: string;
  valid: boolean;
  exists: boolean;
  executable?: string;
  executableName?: string;
  version?: string;
  versionSource?: string;
  platform?: string;
  warnings?: string[];
  error?: string;
}

export interface RenpyProjectInfo {
  path: string;
  valid: boolean;
  exists: boolean;
  gameDir?: string;
  rpyCount?: number;
  rpyCountTruncated?: boolean;
  files?: { screens: boolean; options: boolean; gui: boolean; script: boolean };
  writable?: boolean;
  warnings?: string[];
  error?: string;
}

export interface RenpyLastSync {
  at: string;
  projectPath: string;
  batchId: string;
  filesWritten: number;
  filesSkipped: number;
  bytes: number;
  backup: boolean;
  backupDir: string | null;
  mode: 'scripts' | 'full';
}

export interface RenpyLinkStatus {
  ok: true;
  apiVersion: number;
  backend: { available: boolean; platform: string; cwd: string };
  linkEnabled: boolean;
  configFile: string;
  limits: { maxFileBytes: number; lintTimeoutMs: number };
  config: { sdkPath: string; projectPath: string };
  sdk: RenpySdkInfo;
  project: RenpyProjectInfo;
  lastSync: RenpyLastSync | null;
}

export interface RenpyBrowseEntry {
  name: string;
  path: string;
  isSdk: boolean;
  isProject: boolean;
}

export interface RenpyBrowseResult {
  ok: true;
  path: string;
  parent: string | null;
  home: string;
  roots: Array<{ label: string; path: string; kind: string }>;
  purpose: 'sdk' | 'project';
  current: { isSdk: boolean; isProject: boolean };
  entries: RenpyBrowseEntry[];
  truncated: boolean;
}

export interface RenpySyncBegin {
  ok: true;
  batchId: string;
  projectPath: string;
  gameDir: string;
  backup: boolean;
  backupDir: string | null;
  protectedCore: string[];
  maxFileBytes: number;
}

export interface RenpySyncFileResult {
  ok: true;
  path: string;
  bytes: number;
  existed: boolean;
  backedUp: boolean;
  backupPath: string | null;
}

export interface RenpyLintResult {
  ok: true;
  passed: boolean;
  exitCode: number | null;
  timedOut: boolean;
  output: string;
  durationMs: number;
  command: string;
  executable: string;
  sdkVersion: string | null;
  reportFile?: string | null;
}

export interface RenpyLaunchResult {
  ok: true;
  pid: number | null;
  projectPath: string;
  executable: string;
  command: string;
}

export interface RenpySyncTextFile {
  path: string;
  kind: 'script' | 'generated-svg';
  encoding: 'utf8';
  content: string;
}

export interface RenpySyncAssetFile {
  path: string;
  kind: 'asset';
  encoding: 'base64';
  asset: Asset;
}

export type RenpySyncFile = RenpySyncTextFile | RenpySyncAssetFile;

export interface RenpySyncPlan {
  files: RenpySyncFile[];
  scripts: number;
  generatedSvgs: number;
  assets: number;
  skippedCore: string[];
  skippedUnsafe: string[];
}

export interface RenpySyncProgress {
  index: number;
  total: number;
  path: string;
  kind: RenpySyncFile['kind'];
}

export interface RenpySyncSummary {
  batchId: string;
  filesWritten: number;
  filesSkipped: number;
  bytes: number;
  backups: number;
  backupDir: string | null;
  lastSync: RenpyLastSync | null;
}

export interface RenpySyncOptions {
  annotations?: boolean;
  includeAssets?: boolean;
  backup?: boolean;
  onProgress?: (progress: RenpySyncProgress) => void;
}

const PROTECTED_CORE = ['screens.rpy', 'options.rpy', 'gui.rpy'];
const SYNC_EXTENSIONS = new Set(['.rpy', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.wav', '.mp3', '.ogg', '.opus', '.flac']);

/** 把浏览器 / Node 都有的底层错误统一成中文提示。 */
function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function waitForBackend(force = false) {
  const info = await detectTerminalBackend(force);
  if (!info.available) {
    throw new Error('没有连接 StageLab 本地启动器。请双击 StageLab.bat，或用 npm run preview 启动本地服务后，再刷新本页面。');
  }
  return info;
}

async function renpyRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  await waitForBackend();
  let token = getStageLabSessionToken();
  const doFetch = async () =>
    await fetch(path, {
      ...init,
      cache: 'no-store',
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers || {}),
        'X-StageLab-Token': token,
      },
    });
  let res = await doFetch();
  if (res.status === 401) {
    await waitForBackend(true);
    token = getStageLabSessionToken();
    if (!token) throw new Error('本地启动器会话已失效，请刷新页面后重试。');
    res = await doFetch();
  }
  const contentType = res.headers.get('content-type') || '';
  let data: Record<string, unknown> | null = null;
  if (contentType.includes('application/json')) {
    try {
      data = (await res.json()) as Record<string, unknown>;
    } catch {
      data = null;
    }
  }
  if (!res.ok || data?.ok === false) {
    const message =
      (typeof data?.error === 'string' && data.error) ||
      (!contentType.includes('application/json') ? '本地启动器 API 不可用（当前可能通过静态托管 / 局域网访问）' : '') ||
      `请求失败（HTTP ${res.status}）`;
    throw new Error(message);
  }
  if (!data) throw new Error('本地启动器返回了无法解析的响应。');
  return data as unknown as T;
}

export async function getRenpyLinkStatus(): Promise<RenpyLinkStatus> {
  return await renpyRequest<RenpyLinkStatus>('/api/renpy/status');
}

export async function saveRenpyLinkConfig(input: { sdkPath: string; projectPath: string }): Promise<RenpyLinkStatus> {
  return await renpyRequest<RenpyLinkStatus>('/api/renpy/config', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function browseRenpyFolders(path: string, purpose: 'sdk' | 'project'): Promise<RenpyBrowseResult> {
  const query = `?path=${encodeURIComponent(path || '')}&for=${purpose === 'project' ? 'project' : 'sdk'}`;
  return await renpyRequest<RenpyBrowseResult>(`/api/renpy/browse${query}`);
}

export async function openRenpyFolder(target: 'sdk' | 'project'): Promise<{ ok: true; target: string; path: string }> {
  return await renpyRequest('/api/renpy/open-folder', {
    method: 'POST',
    body: JSON.stringify({ target }),
  });
}

export async function runRenpyLint(): Promise<RenpyLintResult> {
  return await renpyRequest<RenpyLintResult>('/api/renpy/lint', { method: 'POST', body: '{}' });
}

export async function launchRenpyGame(): Promise<RenpyLaunchResult> {
  return await renpyRequest<RenpyLaunchResult>('/api/renpy/launch', { method: 'POST', body: '{}' });
}

export function makeSyncBatchId(): string {
  return `sl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function formatBytes(bytes: number): string {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function safeSyncPath(relPath: string): boolean {
  if (!relPath || relPath.length > 400 || /[\\\0]/.test(relPath) || relPath.startsWith('/') || /^[A-Za-z]:/.test(relPath)) return false;
  const parts = relPath.split('/');
  if (parts.some((p) => !p || p === '.' || p === '..')) return false;
  if (parts.length < 2 || parts[0] !== 'game') return false;
  return SYNC_EXTENSIONS.has(relPath.slice(relPath.lastIndexOf('.')).toLowerCase());
}

function isProtectedCore(relPath: string): boolean {
  const lower = relPath.toLowerCase();
  return PROTECTED_CORE.some((name) => lower === `game/${name}`);
}

/**
 * 生成同步计划（不读取素材二进制，素材在上传阶段逐个读取）：
 * - 脚本：getEffectiveScriptFiles 的全部有效脚本（自动生成 / 手动覆盖 / 手写文件）；
 * - 生成 SVG：舞台按钮与菜单按钮的 9-slice 背景；
 * - 素材：完整模式下加入 project.assets（按 fileName 映射到 game/）。
 * screens.rpy / options.rpy / gui.rpy 属于目标 Ren'Py 工程的核心文件，同步永远不覆盖。
 */
export function buildRenpySyncPlan(
  project: Project,
  options: { annotations?: boolean; includeAssets?: boolean } = {},
): RenpySyncPlan {
  const annotations = options.annotations !== false;
  const includeAssets = options.includeAssets !== false;
  const files = new Map<string, RenpySyncFile>();
  const skippedCore = new Set<string>();
  const skippedUnsafe = new Set<string>();

  for (const script of getEffectiveScriptFiles(project, { annotations })) {
    const rel = `game/${script.name}`;
    if (isProtectedCore(rel)) {
      skippedCore.add(rel);
      continue;
    }
    if (!safeSyncPath(rel)) {
      skippedUnsafe.add(rel);
      continue;
    }
    files.set(rel, { path: rel, kind: 'script', encoding: 'utf8', content: script.content });
  }

  for (const generated of [...getGeneratedUiAssets(project), ...getGeneratedFrontendAssets(project)]) {
    const rel = `game/${generated.path}`;
    if (!safeSyncPath(rel)) {
      skippedUnsafe.add(rel);
      continue;
    }
    files.set(rel, { path: rel, kind: 'generated-svg', encoding: 'utf8', content: generated.content });
  }

  let assets = 0;
  if (includeAssets) {
    for (const asset of project.assets) {
      const rel = `game/${asset.fileName || ''}`;
      if (!safeSyncPath(rel)) {
        if (asset.fileName) skippedUnsafe.add(rel);
        continue;
      }
      if (files.has(rel)) continue;
      files.set(rel, { path: rel, kind: 'asset', encoding: 'base64', asset });
      assets += 1;
    }
  }

  const list = [...files.values()];
  return {
    files: list,
    scripts: list.filter((f) => f.kind === 'script').length,
    generatedSvgs: list.filter((f) => f.kind === 'generated-svg').length,
    assets,
    skippedCore: [...skippedCore],
    skippedUnsafe: [...skippedUnsafe],
  };
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** 先 begin，再逐个上传，最后 finish 写入 lastSync；中途失败不会调用 finish。 */
export async function uploadRenpySyncPlan(plan: RenpySyncPlan, options: RenpySyncOptions = {}): Promise<RenpySyncSummary> {
  const backup = options.backup !== false;
  const batchId = makeSyncBatchId();
  const begin = await renpyRequest<RenpySyncBegin>('/api/renpy/sync/begin', {
    method: 'POST',
    body: JSON.stringify({ batchId, backup }),
  });
  let bytes = 0;
  let backups = 0;
  let filesWritten = 0;
  for (let i = 0; i < plan.files.length; i += 1) {
    const file = plan.files[i];
    options.onProgress?.({ index: i + 1, total: plan.files.length, path: file.path, kind: file.kind });
    let content: string;
    if (file.kind === 'asset') {
      let blob: Blob;
      try {
        blob = await fetchAssetBlob(file.asset);
      } catch (err) {
        throw new Error(`读取素材「${file.asset.name || file.path}」失败：${errorMessage(err)}`);
      }
      if (blob.size > begin.maxFileBytes) {
        throw new Error(`素材「${file.asset.name || file.path}」有 ${formatBytes(blob.size)}，超过单文件 ${formatBytes(begin.maxFileBytes)} 上限，已停止同步。`);
      }
      content = await blobToBase64(blob);
    } else {
      content = file.content;
    }
    try {
      const result = await renpyRequest<RenpySyncFileResult>('/api/renpy/sync/file', {
        method: 'POST',
        body: JSON.stringify({
          batchId,
          path: file.path,
          encoding: file.kind === 'asset' ? 'base64' : 'utf8',
          content,
          backup,
        }),
      });
      bytes += result.bytes;
      filesWritten += 1;
      if (result.backedUp) backups += 1;
    } catch (err) {
      throw new Error(`写入 ${file.path} 失败：${errorMessage(err)}`);
    }
  }
  const filesSkipped = plan.skippedCore.length + plan.skippedUnsafe.length;
  const finish = await renpyRequest<{ ok: true; lastSync: RenpyLastSync }>('/api/renpy/sync/finish', {
    method: 'POST',
    body: JSON.stringify({
      batchId,
      filesWritten,
      filesSkipped,
      bytes,
      backup,
      backupDir: begin.backupDir,
      mode: options.includeAssets === false ? 'scripts' : 'full',
    }),
  });
  return {
    batchId,
    filesWritten,
    filesSkipped,
    bytes,
    backups,
    backupDir: begin.backupDir,
    lastSync: finish.lastSync,
  };
}
