/* ------------------------------------------------------------------------------------------------
 * 全局日志：内存环形缓冲 + 控制台 / 运行时错误捕获 + 诊断报告格式化。
 * 不依赖 React / DOM 才能运行纯函数（运行环境捕获只在浏览器里安装）。
 * 日志只保存在当前页面内存中，刷新即清空；需要留存请使用「导出日志」。
 * ---------------------------------------------------------------------------------------------- */

export type LogLevel = 'error' | 'warn' | 'info' | 'debug';
export type LogSource = 'app' | 'console' | 'runtime' | 'terminal' | 'system' | 'writer';
export type LogTag = 'command' | 'stdout' | 'stderr' | 'meta' | 'exit' | 'builtin' | 'server';

export interface LogEntry {
  id: string;
  time: number;
  level: LogLevel;
  source: LogSource;
  message: string;
  detail?: string;
  tag?: LogTag;
}

export interface ServerLogEntry {
  time: string;
  level: string;
  message: string;
}

export const LOG_LIMIT = 2000;
const MESSAGE_LIMIT = 4000;
const DETAIL_LIMIT = 14000;

let entries: LogEntry[] = [];
let stats: { total: number; errors: number; warnings: number } = { total: 0, errors: 0, warnings: 0 };
let seq = 0;
let installed = false;
const listeners = new Set<() => void>();

function truncateText(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}\n…（已截断，共 ${text.length} 字符）` : text;
}

function recomputeStats(): void {
  let errors = 0;
  let warnings = 0;
  for (const entry of entries) {
    if (entry.level === 'error') errors++;
    else if (entry.level === 'warn') warnings++;
  }
  stats = { total: entries.length, errors, warnings };
}

function emit(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // 一个订阅者出错不应影响其他订阅者 / 日志写入
    }
  }
}

/** 订阅日志变化（配合 React 的 useSyncExternalStore）。返回取消订阅函数。 */
export function subscribeLogs(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 返回最新日志数组快照；只有 addLog / clearLogs 会替换引用。 */
export function getLogs(): LogEntry[] {
  return entries;
}

/** 返回缓存的统计快照；只在数量变化时替换引用，适合只关心错误数的组件。 */
export function getLogStats(): { total: number; errors: number; warnings: number } {
  return stats;
}

/** 只关心错误数量的订阅快照：info / debug 日志增加时不会触发重渲染。 */
export function getLogErrorCount(): number {
  return stats.errors;
}

export function addLog(
  level: LogLevel,
  source: LogSource,
  message: string,
  detail?: string,
  tag?: LogTag,
): LogEntry {
  const entry: LogEntry = {
    id: `log-${Date.now().toString(36)}-${seq++}`,
    time: Date.now(),
    level,
    source,
    message: truncateText(String(message ?? ''), MESSAGE_LIMIT),
  };
  if (detail) entry.detail = truncateText(String(detail), DETAIL_LIMIT);
  if (tag) entry.tag = tag;
  entries = [...entries, entry].slice(-LOG_LIMIT);
  recomputeStats();
  emit();
  return entry;
}

export function clearLogs(): void {
  if (!entries.length) return;
  entries = [];
  recomputeStats();
  emit();
}

export function formatLogTime(time: number): string {
  const d = new Date(time);
  const pad = (n: number, width = 2) => String(n).padStart(width, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
}

export function formatLogClock(time: number): string {
  const d = new Date(time);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function stringifyValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Error) return value.stack || `${value.name}: ${value.message}`;
  if (typeof value === 'object' && value !== null) {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return Object.prototype.toString.call(value);
    }
  }
  return String(value);
}

/** 把 console.* 的参数整理为一条可展示 / 可导出的日志。 */
export function formatConsoleArgs(args: unknown[]): { message: string; detail?: string } {
  if (!args.length) return { message: '(无参数)' };
  const [first, ...rest] = args;
  let message: string;
  const details: string[] = [];
  if (first instanceof Error) {
    message = `${first.name}: ${first.message}`;
    details.push(first.stack || stringifyValue(first));
  } else {
    message = stringifyValue(first);
  }
  for (const value of rest) details.push(stringifyValue(value));
  return details.length ? { message, detail: details.join('\n') } : { message };
}

export interface LogReportOptions {
  entries?: LogEntry[];
  serverLogs?: ServerLogEntry[];
  /** 有序的元信息键值对，例如 [['页面', location.href], ['主题', 'dark']] */
  meta?: Array<[string, string]>;
  generatedAt?: Date;
}

const LEVEL_LABEL: Record<LogLevel, string> = { error: 'ERROR', warn: 'WARN', info: 'INFO', debug: 'DEBUG' };

/** 生成可下载的纯文本诊断报告（前端日志 + 后端日志 + 元信息）。 */
export function formatLogReport(options: LogReportOptions = {}): string {
  const clientEntries = options.entries ?? entries;
  const serverLogs = options.serverLogs ?? [];
  const generated = options.generatedAt ?? new Date();
  const lines: string[] = [];
  lines.push("Ren'Py StageLab 诊断日志");
  lines.push(`生成时间：${generated.toISOString()}`);
  for (const [label, value] of options.meta ?? []) lines.push(`${label}：${value}`);
  lines.push('');
  lines.push(`==== 前端日志（${clientEntries.length} 条）====`);
  if (!clientEntries.length) lines.push('（无日志）');
  for (const entry of clientEntries) {
    const tag = entry.tag ? ` (${entry.tag})` : '';
    lines.push(`${formatLogTime(entry.time)} [${LEVEL_LABEL[entry.level]}] [${entry.source}${tag}] ${entry.message}`);
    if (entry.detail) {
      for (const detailLine of entry.detail.split(/\r?\n/)) lines.push(`    ${detailLine}`);
    }
  }
  lines.push('');
  lines.push(`==== 后端日志（${serverLogs.length} 条）====`);
  if (!serverLogs.length) lines.push('（无后端日志，或当前页面没有连接本地启动器后端）');
  for (const log of serverLogs) {
    lines.push(`${log.time} [${log.level.toUpperCase()}] ${log.message}`);
  }
  lines.push('');
  lines.push('==== 日志结束 ====');
  lines.push('');
  return lines.join('\n');
}

/**
 * 安装控制台与运行时错误捕获。幂等；只在浏览器环境生效。
 * 捕获 console.error / warn / info（仍会调用原始方法，不影响开发者工具），
 * 以及 window error（含资源加载失败）与 unhandledrejection。
 */
export function installRuntimeLogging(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  const methods: Array<[LogLevel, 'error' | 'warn' | 'info']> = [
    ['error', 'error'],
    ['warn', 'warn'],
    ['info', 'info'],
  ];
  for (const [level, method] of methods) {
    const original = console[method].bind(console);
    (console as unknown as Record<string, (...args: unknown[]) => void>)[method] = (...args: unknown[]) => {
      try {
        original(...(args as []));
      } catch {
        // console 本身出错时不要影响页面
      }
      try {
        const formatted = formatConsoleArgs(args);
        addLog(level, 'console', formatted.message, formatted.detail);
      } catch {
        // 日志捕获失败不应影响页面
      }
    };
  }

  window.addEventListener(
    'error',
    (event) => {
      try {
        const target = event.target;
        if (target && target !== window) {
          const el = target as HTMLElement;
          const src = el.getAttribute?.('src') || el.getAttribute?.('href') || '';
          addLog('warn', 'runtime', `资源加载失败：<${el.tagName?.toLowerCase() ?? 'resource'}> ${src}`);
          return;
        }
        const err = event.error;
        const where = [event.filename, event.lineno, event.colno].filter((v) => v !== undefined && v !== '').join(':');
        const detail = [where, err?.stack || stringifyValue(err)].filter(Boolean).join('\n');
        addLog('error', 'runtime', event.message || err?.message || '未捕获的脚本错误', detail || undefined);
      } catch {
        // ignore logging failures
      }
    },
    true,
  );

  window.addEventListener('unhandledrejection', (event) => {
    try {
      const reason = event.reason;
      const detail = reason instanceof Error ? reason.stack || `${reason.name}: ${reason.message}` : stringifyValue(reason);
      addLog('error', 'runtime', '未处理的 Promise 拒绝', detail);
    } catch {
      // ignore logging failures
    }
  });

  addLog('info', 'system', '日志系统已启动', `页面：${location.href}\n浏览器：${navigator.userAgent}`);
}
