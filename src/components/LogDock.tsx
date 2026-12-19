import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import clsx from 'clsx';
import { CircleAlert, Download, Eraser, LoaderCircle, Play, Square, SquareTerminal, X } from 'lucide-react';
import { useApp } from '../store';
import {
  addLog,
  clearLogs,
  formatLogClock,
  formatLogReport,
  getLogs,
  getLogStats,
  subscribeLogs,
  type LogEntry,
  type LogLevel,
} from '../lib/logger';
import {
  detectTerminalBackend,
  executeSystemCommand,
  fetchServerLogs,
  stopSystemCommand,
  type TerminalBackendInfo,
} from '../lib/terminal';
import { validateProject } from '../lib/validator';
import { downloadText, safeFileName } from '../lib/exporter';

type DockTab = 'output' | 'terminal';
type LevelFilter = 'all' | 'error' | 'warn';

const APP_VERSION = '1.0.0';
const EMPTY_LOGS: LogEntry[] = [];
const EMPTY_STATS = { total: 0, errors: 0, warnings: 0 };

const LEVEL_LABEL: Record<LogLevel, string> = { error: 'ERROR', warn: 'WARN', info: 'INFO', debug: 'DEBUG' };
const SOURCE_LABEL: Record<string, string> = {
  app: '应用',
  console: '控制台',
  runtime: '运行时',
  terminal: '终端',
  system: '系统',
  server: '后端',
};

const HELP_LINES = [
  '可用内置命令（在输入框中回车执行）：',
  '  help                   显示这份帮助',
  '  info                   显示工程 / 页面 / 运行环境摘要',
  '  lint                   运行工程体检并输出问题（错误 / 警告 / 提示）',
  '  theme [light|dark]     切换白天 / 黑夜模式（不带参数则切换）',
  '  open <舞台名|label|id> 切换到指定舞台',
  '  logs                   显示当前日志数量与导出提示',
  '  logs export            导出诊断日志（等同于右上角「导出日志」）',
  '  clear / cls            清空当前日志（不可恢复）',
  '',
  '其它命令：',
  '  · 使用 StageLab.bat 或 npm run preview（本地启动器）访问时，',
  '    未知命令会交给系统 shell 在项目根目录执行（cmd.exe / sh）。',
  '  · 使用静态托管（例如 vite preview 或普通静态服务器）时，仅支持以上内置命令。',
  '  · 命令最长运行 120 秒（可用环境变量 STAGELAB_TERMINAL_TIMEOUT_MS 调整），',
  '    输出上限约 400KB；运行中可点击「停止」终止。命令以当前用户权限执行，请确认后再运行。',
  '  · 快捷键：Ctrl + ` 打开 / 关闭日志与终端；Esc 关闭面板。',
];

function cleanCommand(raw: string): string {
  return raw.trim();
}

export function LogDock() {
  const open = useApp((s) => s.logPanelOpen);
  const setLogPanelOpen = useApp((s) => s.setLogPanelOpen);
  // 面板关闭时不订阅日志，避免终端 / 控制台高输出期间在隐藏状态下反复渲染。
  const subscribeVisible = useCallback(
    (listener: () => void) => (open ? subscribeLogs(listener) : () => {}),
    [open],
  );
  const getVisibleLogs = useCallback(() => (open ? getLogs() : EMPTY_LOGS), [open]);
  const getVisibleStats = useCallback(() => (open ? getLogStats() : EMPTY_STATS), [open]);
  const logs = useSyncExternalStore(subscribeVisible, getVisibleLogs, getVisibleLogs);
  const stats = useSyncExternalStore(subscribeVisible, getVisibleStats, getVisibleStats);

  const [tab, setTab] = useState<DockTab>('output');
  const [filter, setFilter] = useState<LevelFilter>('all');
  const [backend, setBackend] = useState<TerminalBackendInfo>({ available: false });
  const [backendChecked, setBackendChecked] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const outputRef = useRef<HTMLDivElement | null>(null);
  const terminalRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    let alive = true;
    void detectTerminalBackend().then((info) => {
      if (!alive) return;
      setBackend(info);
      setBackendChecked(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const outputLogs = useMemo(
    () =>
      logs.filter((entry) => {
        if (entry.source === 'terminal') return false;
        if (filter === 'error') return entry.level === 'error';
        if (filter === 'warn') return entry.level === 'error' || entry.level === 'warn';
        return true;
      }),
    [logs, filter],
  );
  const terminalLogs = useMemo(() => logs.filter((entry) => entry.source === 'terminal'), [logs]);

  // 自动滚动到底部（只有用户本来就在底部附近时才滚动，避免打断阅读旧日志）
  useEffect(() => {
    if (!open || tab !== 'output') return;
    const el = outputRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
    if (nearBottom || el.scrollTop === 0) el.scrollTop = el.scrollHeight;
  }, [logs, open, tab, filter]);

  useEffect(() => {
    if (!open || tab !== 'terminal') return;
    const el = terminalRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
    if (nearBottom || el.scrollTop === 0) el.scrollTop = el.scrollHeight;
  }, [logs, open, tab]);

  useEffect(() => {
    if (open && tab === 'terminal') {
      // 面板打开或切到终端时把焦点放到命令输入框，方便直接输入
      const id = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [open, tab]);

  const exportLogs = useCallback(async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const info = await detectTerminalBackend();
      setBackend(info);
      setBackendChecked(true);
      const serverLogs = info.available ? await fetchServerLogs() : [];
      const st = useApp.getState();
      const stage = st.project.stages.find((s) => s.id === st.selectedStageId);
      const allLogs = getLogs();
      const meta: Array<[string, string]> = [
        ['应用', "Ren'Py StageLab"],
        ['版本', APP_VERSION],
        ['页面', window.location.href],
        ['浏览器', navigator.userAgent],
        ['主题', st.theme],
        ['当前页面', st.activeTab],
        ['选中舞台', stage ? `${stage.name}（${stage.label}）` : '（无）'],
        [
          '工程',
          `${st.project.name} · 舞台 ${st.project.stages.length} · 素材 ${st.project.assets.length} · 角色 ${st.project.characters.length} · 变量 ${st.project.variables.length} · 手写脚本 ${st.project.customFiles.length} · 覆盖文件 ${Object.keys(st.project.scriptOverrides).length}`,
        ],
        ['自动保存状态', st.saveStatus],
        [
          '本地终端',
          info.available
            ? `已连接 · 平台 ${info.platform ?? '未知'} · Node ${info.node ?? '未知'} · 工作目录 ${info.cwd ?? '未知'}`
            : '未连接（仅内置命令）',
        ],
        ['日志条数', String(allLogs.length)],
      ];
      const text = formatLogReport({ entries: allLogs, serverLogs, meta, generatedAt: new Date() });
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
      const fileName = `${safeFileName(st.project.name)}_stagelab-log_${stamp}.log`;
      downloadText(text, fileName, 'text/plain;charset=utf-8');
      addLog('info', 'app', `已导出诊断日志：${fileName}`, `包含前端日志 ${allLogs.length} 条、后端日志 ${serverLogs.length} 条`);
      st.showToast(`已导出诊断日志 ${fileName}`, 'success');
    } catch (err) {
      useApp.getState().showToast(`导出日志失败：${err instanceof Error ? err.message : String(err)}`, 'error');
    } finally {
      setExporting(false);
    }
  }, [exporting]);

  const appendTerminalLines = useCallback((level: LogLevel, tag: LogEntry['tag'], lines: string[]) => {
    for (const line of lines) addLog(level, 'terminal', line, undefined, tag);
  }, []);

  const logTerminal = useCallback((level: LogLevel, message: string, tag: LogEntry['tag'] = 'builtin') => {
    addLog(level, 'terminal', message, undefined, tag);
  }, []);

  const runBuiltin = useCallback(
    async (raw: string): Promise<boolean> => {
      const parts = raw.split(/\s+/).filter(Boolean);
      const cmd = (parts[0] || '').toLowerCase();
      const arg = parts.slice(1).join(' ');
      const st = useApp.getState();

      if (cmd === 'help' || cmd === '?') {
        appendTerminalLines('info', 'builtin', HELP_LINES);
        return true;
      }
      if (cmd === 'clear' || cmd === 'cls') {
        clearLogs();
        return true;
      }
      if (cmd === 'info') {
        const info = await detectTerminalBackend();
        setBackend(info);
        setBackendChecked(true);
        const stage = st.project.stages.find((s) => s.id === st.selectedStageId);
        appendTerminalLines('info', 'builtin', [
          `Ren'Py StageLab ${APP_VERSION} · 工程「${st.project.name}」`,
          `舞台 ${st.project.stages.length} · 素材 ${st.project.assets.length} · 角色 ${st.project.characters.length} · 变量 ${st.project.variables.length} · 手写脚本 ${st.project.customFiles.length} · 覆盖文件 ${Object.keys(st.project.scriptOverrides).length}`,
          `当前页面 ${st.activeTab} · 选中舞台 ${stage ? `${stage.name}（${stage.label}）` : '（无）'} · 播放头 ${st.playhead.toFixed(1)}s · 主题 ${st.theme} · 保存 ${st.saveStatus}`,
          info.available
            ? `本地终端已连接 · ${info.platform ?? '未知平台'} · Node ${info.node ?? '未知'} · 工作目录 ${info.cwd ?? '未知'}`
            : '本地终端未连接（静态托管）：仅内置命令可用；使用 StageLab.bat 或 npm run preview 可启用系统命令',
          `页面地址：${window.location.href}`,
        ]);
        return true;
      }
      if (cmd === 'lint') {
        const issues = validateProject(st.project);
        const errors = issues.filter((i) => i.severity === 'error').length;
        const warnings = issues.filter((i) => i.severity === 'warning').length;
        const infos = issues.filter((i) => i.severity === 'info').length;
        logTerminal(errors ? 'error' : warnings ? 'warn' : 'info', `工程体检：${errors} 个错误 / ${warnings} 个警告 / ${infos} 个提示`);
        for (const issue of issues) {
          logTerminal(issue.severity === 'error' ? 'error' : issue.severity === 'warning' ? 'warn' : 'info', `[${issue.code}] ${issue.message}`);
        }
        if (!issues.length) logTerminal('info', '体检通过：没有发现错误、警告或提示。');
        return true;
      }
      if (cmd === 'theme') {
        const target = arg.toLowerCase();
        if (target && target !== 'light' && target !== 'dark') {
          logTerminal('error', '用法：theme [light|dark]（不带参数则切换当前主题）');
          return true;
        }
        const next = target || (st.theme === 'dark' ? 'light' : 'dark');
        st.setTheme(next as 'light' | 'dark');
        logTerminal('info', `已切换到${next === 'light' ? '白天' : '黑夜'}模式。`);
        return true;
      }
      if (cmd === 'open') {
        if (!arg) {
          logTerminal('error', '用法：open <舞台名 | label | id>');
          return true;
        }
        const needle = arg.toLowerCase();
        const matches = st.project.stages.filter(
          (s) =>
            s.label.toLowerCase() === needle ||
            s.id.toLowerCase() === needle ||
            s.name.toLowerCase() === needle ||
            s.name.toLowerCase().includes(needle) ||
            s.label.toLowerCase().includes(needle),
        );
        if (!matches.length) {
          logTerminal('error', `没有找到舞台「${arg}」。可用舞台：${st.project.stages.map((s) => `${s.name} (${s.label})`).join('、')}`);
          return true;
        }
        const stage = matches[0];
        st.selectStage(stage.id);
        st.setActiveTab('stage');
        logTerminal('info', `已打开舞台「${stage.name}」（${stage.label}，${stage.events.length} 个事件）。`);
        return true;
      }
      if (cmd === 'logs') {
        if (arg.toLowerCase() === 'export') {
          await exportLogs();
          return true;
        }
        logTerminal('info', `当前日志 ${getLogs().length} 条（错误 ${stats.errors} / 警告 ${stats.warnings}）。点击右上角「导出日志」或输入 logs export 下载诊断报告。`);
        return true;
      }
      return false;
    },
    [appendTerminalLines, exportLogs, logTerminal, stats.errors, stats.warnings],
  );

  const runCommand = useCallback(
    async (raw: string) => {
      const command = cleanCommand(raw);
      if (!command || busyRef.current) return;
      addLog('info', 'terminal', `› ${command}`, undefined, 'command');
      setHistory((prev) => [command, ...prev.filter((item) => item !== command)].slice(0, 80));
      setHistoryIndex(-1);
      try {
        if (await runBuiltin(command)) return;
        const info = await detectTerminalBackend();
        setBackend(info);
        setBackendChecked(true);
        if (!info.available) {
          addLog(
            'error',
            'terminal',
            '当前页面没有连接本地终端后端（静态托管）。请使用 StageLab.bat 或 npm run preview 启动以执行系统命令；内置命令可输入 help 查看。',
            undefined,
            'builtin',
          );
          return;
        }
        busyRef.current = true;
        setBusy(true);
        await executeSystemCommand(command, {
          onStdoutLine: (line) => addLog('info', 'terminal', line, undefined, 'stdout'),
          onStderrLine: (line) => addLog('warn', 'terminal', line, undefined, 'stderr'),
          onExit: (exit) => {
            const level: LogLevel = exit.timedOut || exit.killed || (exit.code !== null && exit.code !== 0) || (exit.code === null && exit.signal) ? 'error' : 'info';
            const reason = exit.timedOut ? '命令超时，已终止' : exit.killed ? '命令已被停止' : `退出码 ${exit.code === null ? '无' : exit.code}`;
            addLog(level, 'terminal', `［${reason} · ${(exit.durationMs / 1000).toFixed(2)}s］`, undefined, 'exit');
          },
          onError: (message) => addLog('error', 'terminal', `命令执行失败：${message}`, undefined, 'builtin'),
        });
      } catch (err) {
        addLog('error', 'terminal', `命令执行失败：${err instanceof Error ? err.message : String(err)}`, undefined, 'builtin');
      } finally {
        busyRef.current = false;
        setBusy(false);
        if (open) inputRef.current?.focus();
      }
    },
    [open, runBuiltin],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const command = cleanCommand(input);
    if (!command) return;
    setInput('');
    void runCommand(command);
  };

  const handleStop = async () => {
    addLog('info', 'terminal', '正在请求停止当前命令…', undefined, 'meta');
    const ok = await stopSystemCommand();
    if (!ok) addLog('warn', 'terminal', '停止失败：没有正在运行的本地命令，或后端不可用。', undefined, 'builtin');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      if (!history.length) return;
      e.preventDefault();
      const next = historyIndex < 0 ? 0 : Math.min(history.length - 1, historyIndex + 1);
      setHistoryIndex(next);
      setInput(history[next]);
    } else if (e.key === 'ArrowDown') {
      if (!history.length || historyIndex < 0) return;
      e.preventDefault();
      if (historyIndex <= 0) {
        setHistoryIndex(-1);
        setInput('');
      } else {
        const next = historyIndex - 1;
        setHistoryIndex(next);
        setInput(history[next]);
      }
    }
  };

  const backendText = !backendChecked
    ? '正在检测本地终端…'
    : backend.available
      ? '本地终端已连接'
      : '仅内置命令（静态托管）';
  const backendTitle = !backendChecked
    ? '正在检测本地启动器后端'
    : backend.available
      ? `本地终端后端已连接\n平台：${backend.platform ?? '未知'} · Node ${backend.node ?? '未知'}\n工作目录：${backend.cwd ?? '未知'}\n命令在项目根目录以你的用户权限执行。`
      : '未检测到本地启动器后端（/api/session）。使用 StageLab.bat 或 npm run preview 启动后可执行系统命令；当前只支持内置命令。';

  return (
    <section className={clsx('log-dock', open && 'is-open')} aria-label="日志与终端" aria-hidden={!open}>
      <header className="log-head">
        <div className="log-head-left">
          <span className="log-head-icon"><SquareTerminal size={15} /></span>
          <span className="log-title">日志与终端</span>
          <span className={clsx('log-backend', backend.available && 'is-on', !backendChecked && 'is-checking')} title={backendTitle}>
            <span className="log-backend-dot" />
            {backendText}
          </span>
          <span className="log-stats" title="当前日志统计（错误会影响顶部按钮的红色角标）">
            <span className={clsx(stats.errors > 0 && 'is-error')}>错误 {stats.errors}</span>
            <span className={clsx(stats.warnings > 0 && 'is-warn')}>警告 {stats.warnings}</span>
            <span>共 {stats.total}</span>
          </span>
        </div>
        <div className="log-actions">
          <button
            type="button"
            className="btn btn-mini log-export"
            onClick={() => void exportLogs()}
            disabled={exporting}
            title="导出诊断日志：包含前端日志、终端输出、工程摘要与后端日志"
          >
            {exporting ? <LoaderCircle size={13} className="spin" /> : <Download size={13} />}
            <span>{exporting ? '导出中…' : '导出日志'}</span>
          </button>
          <button
            type="button"
            className="btn btn-mini log-clear"
            onClick={() => clearLogs()}
            title="清空当前日志（不可恢复；建议先导出日志）"
          >
            <Eraser size={13} />
            <span>清空</span>
          </button>
          <button
            type="button"
            className="icon-btn log-close"
            onClick={() => setLogPanelOpen(false)}
            title="关闭日志与终端 (Esc)"
            aria-label="关闭日志与终端"
          >
            <X size={15} />
          </button>
        </div>
      </header>

      <div className="log-tabs">
        <button
          type="button"
          className={clsx('log-tab', tab === 'output' && 'is-active')}
          onClick={() => setTab('output')}
          title="查看应用操作的提示、console 输出与运行时错误"
        >
          输出 <span className="log-tab-count">{logs.length - terminalLogs.length}</span>
        </button>
        <button
          type="button"
          className={clsx('log-tab', tab === 'terminal' && 'is-active')}
          onClick={() => setTab('terminal')}
          title="在内置终端中运行内置命令或本地系统命令（需本地启动器）"
        >
          终端 <span className="log-tab-count">{terminalLogs.length}</span>
        </button>
        {tab === 'output' ? (
          <div className="log-filters" aria-label="日志级别筛选">
            {(
              [
                ['all', '全部'],
                ['error', '错误'],
                ['warn', '警告'],
              ] as Array<[LevelFilter, string]>
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={clsx('log-filter', filter === value && 'is-active')}
                onClick={() => setFilter(value)}
                title={value === 'all' ? '显示全部输出' : value === 'error' ? '只显示错误' : '显示警告与错误'}
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          <div className="log-terminal-hint">
            Ctrl + ` 切换面板 · ↑ / ↓ 历史命令 · {backend.available ? '未知命令在项目目录中执行' : '仅内置命令可用'}
          </div>
        )}
      </div>

      {tab === 'output' ? (
        <div className="log-output" ref={outputRef} role="log" aria-label="日志输出">
          {outputLogs.length === 0 ? (
            <div className="log-empty">
              <CircleAlert size={16} />
              <span>{logs.length ? '当前筛选条件下没有日志。' : '还没有日志。页面错误、控制台输出与操作提示会自动出现在这里。'}</span>
            </div>
          ) : (
            outputLogs.map((entry) => (
              <div key={entry.id} className={clsx('log-row', `is-${entry.level}`)} data-source={entry.source}>
                <span className="log-time">{formatLogClock(entry.time)}</span>
                <span className={clsx('log-level', `is-${entry.level}`)}>{LEVEL_LABEL[entry.level]}</span>
                <span className="log-source">{SOURCE_LABEL[entry.source] ?? entry.source}</span>
                <div className="log-message-wrap">
                  <div className="log-message">{entry.message}</div>
                  {entry.detail && (
                    <details className="log-detail" open={entry.level === 'error'}>
                      <summary>详细信息</summary>
                      <pre>{entry.detail}</pre>
                    </details>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="terminal-pane">
          <div className="terminal-meta" title={backendTitle}>
            {backend.available
              ? `本地终端 · ${backend.platform === 'win32' ? 'cmd.exe' : backend.platform === 'darwin' ? 'shell (macOS)' : 'sh'} · 工作目录：${backend.cwd ?? '项目根目录'}`
              : backendChecked
                ? '未连接本地终端 · 内置命令有限可用。使用 StageLab.bat 或 npm run preview 启动以启用系统命令。'
                : '正在检测本地终端后端…'}
          </div>
          <div className="terminal-screen" ref={terminalRef} role="log" aria-label="终端输出">
            {terminalLogs.length === 0 ? (
              <div className="term-empty">
                输入 <code>help</code> 查看内置命令。{backend.available ? '也可以直接输入系统命令（在项目根目录执行）。' : '在本地启动器下可直接运行系统命令。'}
              </div>
            ) : (
              terminalLogs.map((entry) => (
                <div key={entry.id} className={clsx('term-line', `is-${entry.level}`, entry.tag && `tag-${entry.tag}`)}>
                  {entry.message}
                </div>
              ))
            )}
          </div>
          <form className="terminal-form" onSubmit={handleSubmit}>
            <span className="terminal-prompt" aria-hidden="true">›</span>
            <input
              ref={inputRef}
              className="terminal-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={busy ? '命令运行中…' : '输入命令并回车；help 查看内置命令。本地启动器下可执行系统命令'}
              aria-label="终端命令输入"
              spellCheck={false}
              autoComplete="off"
              disabled={busy}
            />
            {busy ? (
              <button type="button" className="btn btn-mini terminal-stop" onClick={() => void handleStop()} title="终止正在运行的命令（进程树）">
                <Square size={12} /> 停止
              </button>
            ) : (
              <button type="submit" className="btn btn-mini terminal-run" disabled={!input.trim()} title="运行输入的命令（Enter）">
                <Play size={12} /> 运行
              </button>
            )}
          </form>
          <div className="terminal-foot">
            <span>命令在项目根目录以当前用户权限执行；最长 120 秒，输出上限约 400KB。日志只保存在当前页面，刷新前请先「导出日志」。</span>
          </div>
        </div>
      )}
    </section>
  );
}
