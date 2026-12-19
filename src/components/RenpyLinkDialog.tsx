import React, { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowUp,
  CheckCircle2,
  Copy,
  FolderOpen,
  Info,
  Link2,
  LoaderCircle,
  Play,
  RefreshCw,
  Save,
  ShieldCheck,
  SquareTerminal,
  X,
} from 'lucide-react';
import { useApp } from '../store';
import type { RenpyLinkStatus, RenpySyncPlan, RenpySyncProgress } from '../lib/renpyLink';
import {
  browseRenpyFolders,
  buildRenpySyncPlan,
  formatBytes,
  getRenpyLinkStatus,
  launchRenpyGame,
  openRenpyFolder,
  runRenpyLint,
  saveRenpyLinkConfig,
  uploadRenpySyncPlan,
  type RenpyBrowseResult,
} from '../lib/renpyLink';
import { Field, Switch, TextInput } from './common';
import { ModalShell } from './ModalShell';

type LinkBusy = 'sync' | 'lint' | 'launch' | null;
type LogTone = 'info' | 'ok' | 'warn' | 'error' | 'stdout' | 'stderr';

interface LogLine {
  tone: LogTone;
  text: string;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function formatTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('zh-CN', { hour12: false });
}

function Badge({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span className={clsx('renpy-badge', ok ? 'is-ok' : 'is-bad')}>
      {ok ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
      {children}
    </span>
  );
}

function RenpyFolderPicker({
  kind,
  initialPath,
  onPick,
  onClose,
}: {
  kind: 'sdk' | 'project';
  initialPath: string;
  onPick: (path: string) => void;
  onClose: () => void;
}) {
  const [data, setData] = useState<RenpyBrowseResult | null>(null);
  const [pathInput, setPathInput] = useState(initialPath);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async (target: string, allowFallback = false) => {
    setLoading(true);
    setError('');
    try {
      const result = await browseRenpyFolders(target, kind);
      setData(result);
      setPathInput(result.path);
    } catch (err) {
      if (allowFallback) {
        try {
          const home = await browseRenpyFolders('', kind);
          setData(home);
          setPathInput(home.path);
          setError(`无法打开「${target || '起始路径'}」，已定位到主目录。`);
          return;
        } catch {
          // fall through to the original error
        }
      }
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(initialPath, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const title = kind === 'sdk' ? '选择 Ren\'Py SDK 目录' : '选择 Ren\'Py 工程根目录';

  return (
    <div
      className="modal-overlay renpy-folder-overlay"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal renpy-folder-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div className="modal-head-left">
            <div className="modal-head-icon">
              <FolderOpen size={18} />
            </div>
            <div>
              <div className="modal-eyebrow">SELECT FOLDER · LOCAL</div>
              <div className="modal-title">{title}</div>
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭" title="关闭（Esc）">
            <X size={17} />
          </button>
        </div>
        <div className="renpy-folder-body">
          <div className="renpy-folder-bar">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={!data?.parent || loading}
              onClick={() => data?.parent && void load(data.parent)}
              title="上一级"
            >
              <ArrowUp size={13} /> 上一级
            </button>
            <form
              className="renpy-folder-goto"
              onSubmit={(e) => {
                e.preventDefault();
                void load(pathInput.trim(), false);
              }}
            >
              <TextInput
                mono
                value={pathInput}
                onChange={setPathInput}
                placeholder="输入文件夹路径，或从下方列表进入"
                title="文件夹路径"
              />
              <button type="submit" className="btn btn-outline btn-sm" disabled={loading}>
                转到
              </button>
            </form>
          </div>
          {data && data.roots.length > 0 && (
            <div className="renpy-folder-roots">
              {data.roots.map((root) => (
                <button
                  key={`${root.kind}:${root.path}`}
                  type="button"
                  className={clsx('renpy-root-btn', data.path === root.path && 'is-active')}
                  onClick={() => void load(root.path)}
                  disabled={loading}
                  title={root.path}
                >
                  {root.label}
                </button>
              ))}
            </div>
          )}
          {error && (
            <div className="renpy-callout is-warn">
              <AlertTriangle size={14} />
              <span>{error}</span>
            </div>
          )}
          <div className="renpy-folder-list" aria-busy={loading}>
            {loading && !data && (
              <div className="renpy-folder-state">
                <LoaderCircle size={18} className="spin" /> 正在读取文件夹…
              </div>
            )}
            {data && !loading && data.entries.length === 0 && (
              <div className="renpy-folder-state">这个文件夹里没有子文件夹。可以直接选择它。</div>
            )}
            {data?.entries.map((entry) => (
              <button
                key={entry.path}
                type="button"
                className="renpy-folder-row"
                onClick={() => void load(entry.path)}
                disabled={loading}
                title={entry.path}
              >
                <FolderOpen size={16} />
                <span className="renpy-folder-name">{entry.name}</span>
                {entry.isSdk && <span className="renpy-badge is-sdk">Ren&apos;Py SDK</span>}
                {entry.isProject && <span className="renpy-badge is-project">Ren&apos;Py 工程</span>}
              </button>
            ))}
            {data && loading && (
              <div className="renpy-folder-loading">
                <LoaderCircle size={14} className="spin" /> 正在读取…
              </div>
            )}
          </div>
          {data?.truncated && <div className="renpy-folder-note">文件夹数量较多，仅显示前 500 个；可输入路径直接前往。</div>}
        </div>
        <div className="modal-foot">
          <div className="modal-foot-note renpy-folder-current">
            {kind === 'sdk' ? (
              data?.current.isSdk ? (
                <span className="renpy-current-ok"><ShieldCheck size={13} /> 当前文件夹看起来是 Ren&apos;Py SDK（包含 renpy 可执行文件与 renpy 库）</span>
              ) : (
                <span>选择 SDK 根目录（包含 renpy.exe / renpy.sh 的文件夹）</span>
              )
            ) : data?.current.isProject ? (
              <span className="renpy-current-ok"><ShieldCheck size={13} /> 当前文件夹包含 game/，看起来是 Ren&apos;Py 工程</span>
            ) : (
              <span>选择 Ren&apos;Py 工程根目录（内含 game/）；也可以进入 game/ 后再选，会自动归一化</span>
            )}
          </div>
          <div className="modal-foot-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary renpy-folder-choose"
              disabled={!data || loading}
              onClick={() => data && onPick(data.path)}
            >
              <CheckCircle2 size={14} /> 选择此文件夹
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function RenpyLinkDialog() {
  const project = useApp((s) => s.project);
  const closeModal = useApp((s) => s.closeModal);
  const showToast = useApp((s) => s.showToast);
  const defaultAnnotations = useApp((s) => s.scriptAnnotations);

  const [status, setStatus] = useState<RenpyLinkStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [sdkInput, setSdkInput] = useState('');
  const [projectInput, setProjectInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<LinkBusy>(null);
  const [progress, setProgress] = useState<RenpySyncProgress | null>(null);
  const [log, setLog] = useState<LogLine[]>([]);
  const [annotations, setAnnotations] = useState(defaultAnnotations);
  const [includeAssets, setIncludeAssets] = useState(true);
  const [backup, setBackup] = useState(true);
  const [picker, setPicker] = useState<'sdk' | 'project' | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const outputRef = useRef<HTMLDivElement | null>(null);

  const appendLog = (...lines: Array<[LogTone, string] | LogLine>) => {
    if (!lines.length) return;
    setLog((prev) => {
      const next = [...prev];
      for (const line of lines) {
        if (Array.isArray(line)) {
          for (const part of line[1].split(/\r?\n/)) next.push({ tone: line[0], text: part });
        } else {
          next.push(line);
        }
      }
      return next.slice(-800);
    });
  };

  const loadStatus = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const next = await getRenpyLinkStatus();
      setStatus(next);
      setSdkInput(next.config.sdkPath);
      setProjectInput(next.config.projectPath);
    } catch (err) {
      setLoadError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log, busy, progress]);

  // Bring the debug output into view when an action starts, so progress/lint results are visible
  // without manually scrolling the long dialog.
  useEffect(() => {
    if (busy) outputRef.current?.scrollIntoView({ block: 'end', inline: 'nearest' });
  }, [busy]);

  const saved = status?.config;
  const dirty = !!status && (sdkInput.trim() !== (saved?.sdkPath || '') || projectInput.trim() !== (saved?.projectPath || ''));
  const sdkValid = !!status?.sdk.valid;
  const projectValid = !!status?.project.valid;
  const projectWritable = status?.project.writable !== false;
  const plan: RenpySyncPlan = useMemo(
    () => buildRenpySyncPlan(project, { annotations, includeAssets }),
    [project, annotations, includeAssets],
  );
  const idle = !saving && !busy;
  const canSync = !!status && projectValid && projectWritable && !dirty && idle;
  const canRun = canSync && sdkValid;
  const canLaunch = !!status && sdkValid && projectValid && !dirty && idle;

  const saveConfig = async (overrides?: { sdkPath?: string; projectPath?: string }): Promise<RenpyLinkStatus | null> => {
    if (saving || busy) return null;
    setSaving(true);
    try {
      const next = await saveRenpyLinkConfig({
        sdkPath: overrides?.sdkPath ?? sdkInput,
        projectPath: overrides?.projectPath ?? projectInput,
      });
      setStatus(next);
      setSdkInput(next.config.sdkPath);
      setProjectInput(next.config.projectPath);
      setLoadError('');
      if (!overrides) showToast('Ren\'Py 对接配置已保存并检测', 'success');
      return next;
    } catch (err) {
      appendLog(['error', `保存配置失败：${errorMessage(err)}`]);
      showToast(`保存配置失败：${errorMessage(err)}`, 'error');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handlePick = async (kind: 'sdk' | 'project', path: string) => {
    setPicker(null);
    if (kind === 'sdk') setSdkInput(path);
    else setProjectInput(path);
    const next = await saveConfig({ sdkPath: kind === 'sdk' ? path : sdkInput, projectPath: kind === 'project' ? path : projectInput });
    if (next) showToast('Ren\'Py 对接配置已保存并检测', 'success');
  };

  const handleOpenFolder = async (target: 'sdk' | 'project') => {
    try {
      await openRenpyFolder(target);
    } catch (err) {
      appendLog(['error', errorMessage(err)]);
      showToast(errorMessage(err), 'error');
    }
  };

  /** Refresh detection cards after sync (rpy count / lastSync) without disturbing path inputs. */
  const refreshDetectedStatus = async () => {
    try {
      const next = await getRenpyLinkStatus();
      setStatus((prev) =>
        prev ? { ...prev, sdk: next.sdk, project: next.project, lastSync: next.lastSync ?? prev.lastSync } : prev,
      );
    } catch {
      // Keep the last known status; a later retry can refresh it.
    }
  };

  const doSync = async (): Promise<boolean> => {
    if (!canSync || !status) {
      if (dirty) appendLog(['warn', '路径已修改，请先点击「保存并检测」后再同步。']);
      return false;
    }
    setBusy('sync');
    setProgress(null);
    appendLog(['info', `开始同步 → ${status.project.path}`]);
    if (plan.skippedCore.length) appendLog(['warn', `跳过受保护的 Ren'Py 核心文件：${plan.skippedCore.join('、')}`]);
    if (plan.skippedUnsafe.length) appendLog(['warn', `跳过不支持的同步路径：${plan.skippedUnsafe.join('、')}`]);
    if (!plan.files.length) {
      appendLog(['error', '没有可同步的文件。']);
      setBusy(null);
      return false;
    }
    try {
      const summary = await uploadRenpySyncPlan(plan, {
        annotations,
        includeAssets,
        backup,
        onProgress: (p) => {
          setProgress(p);
          appendLog(['info', `写入 ${p.index}/${p.total} · ${p.path}`]);
        },
      });
      appendLog(
        ['ok', `同步完成：写入 ${summary.filesWritten} 个文件（${formatBytes(summary.bytes)}），跳过 ${summary.filesSkipped} 个，备份 ${summary.backups} 个${summary.backupDir ? ` → ${summary.backupDir}` : ''}。`],
      );
      if (summary.lastSync) setStatus((prev) => (prev ? { ...prev, lastSync: summary.lastSync } : prev));
      await refreshDetectedStatus();
      showToast(`已同步到 Ren'Py 工程：${summary.filesWritten} 个文件`, 'success');
      return true;
    } catch (err) {
      appendLog(['error', `同步失败：${errorMessage(err)}`]);
      showToast('同步失败，请查看调试输出', 'error');
      return false;
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  const doLint = async (): Promise<boolean> => {
    if (!canLaunch || !status) return false;
    setBusy('lint');
    appendLog(['info', `运行 Ren'Py Lint：${status.sdk.executableName || 'renpy'} "${status.project.path}" lint --error-code`]);
    try {
      const res = await runRenpyLint();
      if (res.output.trim()) appendLog(['stdout', res.output]);
      appendLog(
        [
          res.passed ? 'ok' : 'error',
          `Lint ${res.timedOut ? '超时' : res.passed ? '通过' : '未通过'}（exit ${res.exitCode ?? '—'}，${res.durationMs} ms）`,
        ],
      );
      showToast(
        res.timedOut ? 'Ren\'Py Lint 超时，请查看输出' : res.passed ? 'Ren\'Py Lint 通过' : 'Ren\'Py Lint 发现问题，请查看输出',
        res.passed ? 'success' : 'info',
      );
      return res.passed;
    } catch (err) {
      appendLog(['error', `Lint 失败：${errorMessage(err)}`]);
      showToast('Ren\'Py Lint 无法运行', 'error');
      return false;
    } finally {
      setBusy(null);
    }
  };

  const doLaunch = async (): Promise<boolean> => {
    if (!canLaunch || !status) return false;
    setBusy('launch');
    appendLog(['info', `启动 Ren'Py 游戏：${status.sdk.executableName || 'renpy'} "${status.project.path}" run`]);
    try {
      const res = await launchRenpyGame();
      appendLog(['ok', `已启动 Ren'Py${res.pid ? `（pid ${res.pid}）` : ''}；游戏窗口由 Ren'Py 打开，关闭即可结束。`]);
      showToast('已启动 Ren\'Py 游戏', 'success');
      return true;
    } catch (err) {
      appendLog(['error', `启动失败：${errorMessage(err)}`]);
      showToast('Ren\'Py 启动失败', 'error');
      return false;
    } finally {
      setBusy(null);
    }
  };

  const syncOnly = async () => {
    await doSync();
  };

  const syncAndLint = async () => {
    if (await doSync()) await doLint();
  };

  const syncAndLaunch = async () => {
    if (await doSync()) await doLaunch();
  };

  const copyLog = async () => {
    const text = log.map((line) => line.text).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast('已复制调试输出', 'success');
    } catch {
      showToast('复制失败：浏览器拒绝访问剪贴板', 'error');
    }
  };

  const sdkCard = status ? (
    <div className={clsx('renpy-status-card', sdkValid ? 'is-ok' : 'is-bad')}>
      <div className="renpy-status-head">
        <strong>Ren&apos;Py SDK</strong>
        {sdkValid ? (
          <Badge ok>{status.sdk.version || '已检测到 SDK'}</Badge>
        ) : (
          <Badge ok={false}>{status.config.sdkPath ? '未通过检测' : '尚未配置'}</Badge>
        )}
      </div>
      {sdkValid ? (
        <>
          <div className="renpy-status-detail">
            <code>{status.sdk.executable}</code>
          </div>
          <div className="renpy-status-meta">
            {status.sdk.versionSource === 'renpy/vc_version.py' ? '版本来自 renpy/vc_version.py' : '版本来自 --version'}
            {status.sdk.platform ? ` · ${status.sdk.platform}` : ''}
          </div>
        </>
      ) : (
        <div className="renpy-status-error">{status.sdk.error || '请选择 Ren\'Py SDK 根目录'}</div>
      )}
      {status.sdk.warnings?.map((warning) => (
        <div key={warning} className="renpy-status-warn">
          <AlertTriangle size={12} /> {warning}
        </div>
      ))}
    </div>
  ) : null;

  const projectCard = status ? (
    <div className={clsx('renpy-status-card', projectValid ? 'is-ok' : 'is-bad')}>
      <div className="renpy-status-head">
        <strong>目标 Ren&apos;Py 工程</strong>
        {projectValid ? (
          <Badge ok>{status.project.writable === false ? '可检测但不可写' : '已检测到 game/'}</Badge>
        ) : (
          <Badge ok={false}>{status.config.projectPath ? '未通过检测' : '尚未配置'}</Badge>
        )}
      </div>
      {projectValid ? (
        <>
          <div className="renpy-status-detail">
            <code>{status.project.gameDir}</code>
          </div>
          <div className="renpy-status-meta">
            {status.project.rpyCount ?? 0} 个 .rpy{status.project.rpyCountTruncated ? '+' : ''} ·{' '}
            {status.project.files?.screens ? 'screens.rpy ✓' : 'screens.rpy ✗'} ·{' '}
            {status.project.files?.options ? 'options.rpy ✓' : 'options.rpy ✗'} ·{' '}
            {status.project.files?.gui ? 'gui.rpy ✓' : 'gui.rpy ✗'}
          </div>
        </>
      ) : (
        <div className="renpy-status-error">{status.project.error || '请选择 Ren\'Py 工程根目录'}</div>
      )}
      {status.project.warnings?.map((warning) => (
        <div key={warning} className="renpy-status-warn">
          <AlertTriangle size={12} /> {warning}
        </div>
      ))}
    </div>
  ) : null;

  const modalBody = loading && !status ? (
    <div className="renpy-loading-state">
      <LoaderCircle size={22} className="spin" />
      <strong>正在连接本地启动器并检测 Ren&apos;Py 配置…</strong>
      <span>仅本机通过 127.0.0.1 / localhost 使用本地启动器时，才可访问 SDK 与目标工程。</span>
    </div>
  ) : loadError && !status ? (
    <div className="renpy-unavailable">
      <div className="renpy-callout is-warn">
        <AlertTriangle size={16} />
        <div>
          <b>无法连接 StageLab 本地启动器</b>
          <p>{loadError}</p>
          <p>
            请双击项目根目录的 <code>StageLab.bat</code>，或在项目根目录运行 <code>npm run preview</code> 后刷新页面。通过局域网 / 静态托管访问时，Ren&apos;Py 对接与终端 API 会被禁用。
          </p>
        </div>
      </div>
      <button type="button" className="btn btn-outline renpy-retry" onClick={() => void loadStatus()}>
        <RefreshCw size={14} /> 重新连接
      </button>
    </div>
  ) : status ? (
    <>
      <div className="renpy-intro">
        <div>
          <b>把当前 StageLab 工程直接同步到真正的 Ren&apos;Py 工程，并调用 SDK 运行 Lint / 启动游戏。</b>
          <p>
            适合本机反复调试：先配置一次 SDK 与目标工程，之后修改完 StageLab 内容即可「同步并启动」；同步只写入目标工程的{' '}
            <code>game/</code> 与备份目录，不会删除其中其它文件。
          </p>
        </div>
        <span className="renpy-local-pill">
          <Link2 size={13} /> 本地启动器已连接 · {status.backend.platform}
        </span>
      </div>

      <div className="renpy-config-section">
        <div className="renpy-section-title">
          <span>1 · 配置路径</span>
          <button type="button" className="btn btn-ghost btn-sm renpy-retry-inline" onClick={() => void loadStatus()} disabled={saving || !!busy}>
            <RefreshCw size={13} /> 重新检测
          </button>
        </div>
        <div className="renpy-config-grid">
          <div className="renpy-config-card">
            <Field
              label="Ren'Py SDK 目录"
              className="renpy-field-sdk"
              hint="SDK 根目录，包含 renpy.exe（Windows）或 renpy.sh（macOS / Linux）与 renpy 文件夹；可粘贴带引号的路径。"
            >
              <div className="renpy-path-row">
                <TextInput
                  mono
                  value={sdkInput}
                  onChange={setSdkInput}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void saveConfig();
                  }}
                  placeholder="例如 C:\renpy-8.6.2-sdk"
                  invalid={!!status.config.sdkPath && !sdkValid && !dirty}
                />
                <button type="button" className="btn btn-outline btn-sm renpy-browse-btn" onClick={() => setPicker('sdk')} disabled={saving || !!busy}>
                  <FolderOpen size={13} /> 浏览…
                </button>
              </div>
            </Field>
            {sdkCard}
            <div className="renpy-card-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => void handleOpenFolder('sdk')}
                disabled={!status.config.sdkPath || saving || !!busy}
              >
                <FolderOpen size={13} /> 打开 SDK 文件夹
              </button>
            </div>
          </div>

          <div className="renpy-config-card">
            <Field
              label="目标 Ren'Py 工程根目录"
              className="renpy-field-project"
              hint="通过 Ren'Py Launcher 新建的工程文件夹，内含 game/；也可以直接选 game/，保存时会归一化为工程根目录。"
            >
              <div className="renpy-path-row">
                <TextInput
                  mono
                  value={projectInput}
                  onChange={setProjectInput}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void saveConfig();
                  }}
                  placeholder="例如 D:\RenpyProjects\rain-letter"
                  invalid={!!status.config.projectPath && !projectValid && !dirty}
                />
                <button type="button" className="btn btn-outline btn-sm renpy-browse-btn" onClick={() => setPicker('project')} disabled={saving || !!busy}>
                  <FolderOpen size={13} /> 浏览…
                </button>
              </div>
            </Field>
            {projectCard}
            <div className="renpy-card-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => void handleOpenFolder('project')}
                disabled={!status.config.projectPath || saving || !!busy}
              >
                <FolderOpen size={13} /> 打开工程文件夹
              </button>
            </div>
          </div>
        </div>
        <div className="renpy-config-save-row">
          <button type="button" className="btn btn-primary renpy-save-config" onClick={() => void saveConfig()} disabled={saving || !!busy}>
            {saving ? <LoaderCircle size={14} className="spin" /> : <Save size={14} />}
            {saving ? '正在保存并检测…' : '保存并检测'}
          </button>
          {dirty && (
            <span className="renpy-dirty-hint">
              <AlertTriangle size={13} /> 路径已修改但尚未保存；保存并检测后才能同步 / 运行。
            </span>
          )}
          {!dirty && (
            <span className="renpy-config-note">
              配置保存在本机 <code>{status.configFile}</code>，不会上传网络。
            </span>
          )}
        </div>
      </div>

      <div className="renpy-sync-section">
        <div className="renpy-section-title">
          <span>2 · 同步与调试</span>
          {status.lastSync && (
            <span className="renpy-last-sync">
              上次同步：{formatTime(status.lastSync.at)} · 写入 {status.lastSync.filesWritten} 个文件
            </span>
          )}
        </div>
        <div className="renpy-sync-options">
          <div className="renpy-sync-plan">
            <div className="renpy-sync-plan-title">本次将发送</div>
            <div className="renpy-sync-counts">
              <span><b>{plan.scripts}</b> 脚本 .rpy</span>
              <span><b>{plan.generatedSvgs}</b> 生成 SVG</span>
              <span><b>{plan.assets}</b> 素材{includeAssets ? '' : '（未包含）'}</span>
            </div>
            {plan.skippedCore.length > 0 && (
              <div className="renpy-plan-warn">
                <AlertTriangle size={12} /> 跳过受保护核心文件：{plan.skippedCore.join('、')}（这些文件保留目标工程原有内容）
              </div>
            )}
            {plan.skippedUnsafe.length > 0 && (
              <div className="renpy-plan-warn">
                <AlertTriangle size={12} /> 跳过不支持的路径：{plan.skippedUnsafe.slice(0, 3).join('、')}
                {plan.skippedUnsafe.length > 3 ? ` 等 ${plan.skippedUnsafe.length} 个` : ''}
              </div>
            )}
          </div>
          <div className="renpy-sync-switches">
            <Switch checked={includeAssets} onChange={setIncludeAssets} label="同步素材（图片 / 音频）" />
            <Switch checked={backup} onChange={setBackup} label="覆盖前备份到 .stagelab-backup/" />
            <Switch checked={annotations} onChange={setAnnotations} label="脚本包含中文类型注释" />
          </div>
        </div>
        <div className="renpy-action-row">
          <button
            type="button"
            className="btn btn-primary renpy-sync-launch"
            onClick={() => void syncAndLaunch()}
            disabled={!canRun || !!busy}
            title={
              !projectValid
                ? '请先配置并检测目标 Ren\'Py 工程'
                : !sdkValid
                  ? '请先配置并检测 Ren\'Py SDK'
                  : dirty
                    ? '请先保存并检测路径'
                    : '同步到目标工程并调用 Ren\'Py 启动游戏'
            }
          >
            {busy === 'sync' || busy === 'launch' ? <LoaderCircle size={14} className="spin" /> : <Play size={14} />}
            同步并启动游戏
          </button>
          <button
            type="button"
            className="btn btn-outline renpy-sync-lint"
            onClick={() => void syncAndLint()}
            disabled={!canRun || !!busy}
            title={!sdkValid || !projectValid ? '需要先配置并检测 SDK 与工程' : '同步后调用 Ren\'Py lint --error-code'}
          >
            <ShieldCheck size={14} /> 同步并 Lint
          </button>
          <button
            type="button"
            className="btn btn-outline renpy-sync-only"
            onClick={() => void syncOnly()}
            disabled={!canSync || !!busy}
            title={!projectValid ? '请先配置并检测目标 Ren\'Py 工程' : dirty ? '请先保存并检测路径' : '只同步文件，不运行 Ren\'Py'}
          >
            <Save size={14} /> 仅同步
          </button>
          <div className="renpy-action-spacer" />
          <button
            type="button"
            className="btn btn-ghost btn-sm renpy-launch-only"
            onClick={() => void doLaunch()}
            disabled={!canLaunch || !!busy}
            title="不重新同步，直接用 Ren'Py 打开当前目标工程"
          >
            <Play size={13} /> 启动游戏
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm renpy-lint-only"
            onClick={() => void doLint()}
            disabled={!canLaunch || !!busy}
            title="不重新同步，直接运行 Ren'Py Lint"
          >
            <SquareTerminal size={13} /> 运行 Lint
          </button>
        </div>
        <div className="renpy-hint-line">
          <Info size={12} />
          <span>
            同步会写入 <code>game/</code> 中的 StageLab 脚本、生成 SVG 与素材；<code>script.rpy</code> 会被覆盖（默认已备份）。{' '}
            <code>screens.rpy</code> / <code>options.rpy</code> / <code>gui.rpy</code> 永远跳过，目标工程中其它文件不会删除。同步后请在 Ren&apos;Py 中确认实际效果。
          </span>
        </div>
        {busy && (
          <div className="renpy-busy-line">
            <LoaderCircle size={14} className="spin" />
            {busy === 'sync'
              ? progress
                ? `正在同步 ${progress.index}/${progress.total} · ${progress.path}`
                : '正在准备同步…'
              : busy === 'lint'
                ? '正在运行 Ren\'Py Lint…'
                : '正在启动 Ren\'Py 游戏…'}
          </div>
        )}
      </div>

      <div className="renpy-output-section" ref={outputRef}>
        <div className="renpy-section-head">
          <div className="renpy-section-title">
            <span>3 · 调试输出</span>
            <span className="renpy-output-sub">同步 / Lint / 启动日志</span>
          </div>
          <div className="renpy-output-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copyLog()} disabled={!log.length}>
              <Copy size={13} /> 复制
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLog([])} disabled={!log.length || !!busy}>
              清空
            </button>
          </div>
        </div>
        <div className="renpy-log" ref={logRef} role="log" aria-live="polite">
          {log.length === 0 ? (
            <div className="renpy-log-empty">
              还没有输出。先点击「仅同步」或直接「同步并启动游戏」；Lint 的完整报告也会显示在这里。
            </div>
          ) : (
            log.map((line, index) => (
              <div key={`${index}-${line.text.slice(0, 24)}`} className={clsx('renpy-log-line', `is-${line.tone}`)}>
                {line.text || ' '}
              </div>
            ))
          )}
        </div>
      </div>
    </>
  ) : null;

  return (
    <>
      <ModalShell
        title="Ren'Py 开发对接"
        eyebrow="REN'PY SDK LINK · LOCAL DEV"
        icon={<Link2 size={18} />}
        onClose={closeModal}
        width={960}
        className="renpy-link-modal"
        footer={
          <>
            <div className="modal-foot-note">
              仅通过本机启动器（StageLab.bat / npm run preview）可用；配置与同步记录保存在本机用户目录，不会上传网络。
            </div>
            <div className="modal-foot-actions">
              <button type="button" className="btn btn-outline" onClick={closeModal}>
                <X size={14} /> 关闭
              </button>
            </div>
          </>
        }
      >
        {modalBody}
      </ModalShell>
      {picker && (
        <RenpyFolderPicker
          kind={picker}
          initialPath={picker === 'sdk' ? sdkInput : projectInput}
          onPick={(path) => void handlePick(picker, path)}
          onClose={() => setPicker(null)}
        />
      )}
    </>
  );
}
