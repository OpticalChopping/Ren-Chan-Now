/* ------------------------------------------------------------------------------------------------
 * 浏览器端「本地终端」客户端：
 * - detectTerminalBackend()：探测同源的 StageLab 本地启动器后端（/api/session）；
 * - executeSystemCommand()：流式执行系统命令（NDJSON 输出）；
 * - stopSystemCommand()、fetchServerLogs()。
 * 只有通过 scripts/serve.mjs（StageLab.bat / npm run preview）访问时才有后端；
 * 在静态托管 / Vite 开发服务器下会优雅回退为「仅内置命令」。
 * ---------------------------------------------------------------------------------------------- */
import type { ServerLogEntry } from './logger';

export interface TerminalBackendInfo {
  available: boolean;
  cwd?: string;
  platform?: string;
  node?: string;
  port?: number;
  logsFile?: string;
}

export interface TerminalExitInfo {
  code: number | null;
  signal: string | null;
  durationMs: number;
  timedOut?: boolean;
  killed?: boolean;
}

export interface SystemCommandHandlers {
  onStart?: (info: { cwd: string; shell: string }) => void;
  onStdoutLine?: (line: string) => void;
  onStderrLine?: (line: string) => void;
  onExit?: (info: TerminalExitInfo) => void;
  onError?: (message: string) => void;
}

let backend: TerminalBackendInfo = { available: false };
let sessionToken = '';
let detection: Promise<TerminalBackendInfo> | null = null;

export function getTerminalBackend(): TerminalBackendInfo {
  return backend;
}

/** 同源本地启动器 API 的会话令牌（/api/session 获取）；未连接时为空字符串。 */
export function getStageLabSessionToken(): string {
  return sessionToken;
}

/**
 * 探测本地启动器后端。结果会被缓存；传入 force=true 可重新探测。
 * 静态服务器（Vite preview / 任意静态托管 / Python http.server）返回的 HTML 或 404 会让它回退为不可用。
 */
export async function detectTerminalBackend(force = false): Promise<TerminalBackendInfo> {
  if (!force && detection) return detection;
  detection = (async () => {
    try {
      const res = await fetch('/api/session', { cache: 'no-store' });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) throw new Error('not-json');
      const data = (await res.json()) as Record<string, unknown>;
      if (data.app !== 'renpy-stagelab' || typeof data.token !== 'string' || !data.token) throw new Error('not-stagelab');
      sessionToken = data.token;
      backend = {
        available: true,
        cwd: typeof data.cwd === 'string' ? data.cwd : undefined,
        platform: typeof data.platform === 'string' ? data.platform : undefined,
        node: typeof data.node === 'string' ? data.node : undefined,
        port: typeof data.port === 'number' ? data.port : undefined,
        logsFile: typeof data.logsFile === 'string' ? data.logsFile : undefined,
      };
    } catch {
      sessionToken = '';
      backend = { available: false };
    }
    return backend;
  })();
  return detection;
}

const ANSI_RE = /\u001b(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007]*(?:\u0007|\u001b\\)|[@-_])/g;

/** 移除终端 ANSI 控制序列，便于在页面与导出日志中查看。 */
export function stripAnsi(text: string): string {
  return String(text ?? '').replace(ANSI_RE, '');
}

/**
 * 把流式输出按行切分：处理跨 chunk、CRLF、单独的 CR、空行与超长行。
 * 返回 push(chunk) 与 flush()；flush 会把未换行的结尾部分输出。
 */
export function createLineSplitter(onLine: (line: string) => void): { push: (chunk: string) => void; flush: () => void } {
  let pending = '';
  const emitLine = (raw: string) => {
    const line = raw.replace(/\s+$/, '');
    if (line.length) onLine(line);
  };
  return {
    push(chunk: string) {
      pending += stripAnsi(String(chunk ?? '')).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      let idx = pending.indexOf('\n');
      while (idx >= 0) {
        emitLine(pending.slice(0, idx));
        pending = pending.slice(idx + 1);
        idx = pending.indexOf('\n');
      }
      if (pending.length > 12000) {
        emitLine(pending);
        pending = '';
      }
    },
    flush() {
      emitLine(pending);
      pending = '';
    },
  };
}

/**
 * 执行一条系统命令并流式接收输出。整个过程只使用一次 fetch；服务端以 NDJSON 返回。
 * 需要先通过 detectTerminalBackend() 取得会话令牌（不存在时自动尝试）。
 */
export async function executeSystemCommand(command: string, handlers: SystemCommandHandlers = {}): Promise<void> {
  const info = await detectTerminalBackend();
  if (!info.available || !sessionToken) {
    throw new Error('没有连接本地终端后端。请使用 StageLab.bat 启动，或运行 npm run preview（本地启动服务器）。');
  }
  const res = await fetch('/api/terminal/exec', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-StageLab-Token': sessionToken },
    body: JSON.stringify({ command }),
  });
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.includes('ndjson')) {
    let message = `终端请求失败（HTTP ${res.status}）`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) message = data.error;
    } catch {
      try {
        const text = await res.text();
        if (text.trim()) message = text.trim().slice(0, 500);
      } catch {
        // ignore
      }
    }
    throw new Error(message);
  }
  if (!res.body) throw new Error('当前浏览器不支持流式读取终端输出。');

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const stdout = createLineSplitter((line) => handlers.onStdoutLine?.(line));
  const stderr = createLineSplitter((line) => handlers.onStderrLine?.(line));
  let buffer = '';
  let sawExit = false;
  let sawError = false;

  const handleEvent = (event: Record<string, unknown>) => {
    switch (event.type) {
      case 'start':
        handlers.onStart?.({
          cwd: typeof event.cwd === 'string' ? event.cwd : '',
          shell: typeof event.shell === 'string' ? event.shell : '',
        });
        break;
      case 'stdout':
        stdout.push(String(event.data ?? ''));
        break;
      case 'stderr':
        stderr.push(String(event.data ?? ''));
        break;
      case 'exit':
        stdout.flush();
        stderr.flush();
        sawExit = true;
        handlers.onExit?.({
          code: typeof event.code === 'number' ? event.code : null,
          signal: typeof event.signal === 'string' ? event.signal : null,
          durationMs: typeof event.durationMs === 'number' ? event.durationMs : 0,
          timedOut: event.timedOut === true,
          killed: event.killed === true,
        });
        break;
      case 'error':
        sawError = true;
        handlers.onError?.(String(event.message ?? '终端执行失败'));
        break;
      default:
        break;
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx = buffer.indexOf('\n');
      while (idx >= 0) {
        const line = buffer.slice(0, idx).trim();
        buffer = buffer.slice(idx + 1);
        if (line) {
          try {
            handleEvent(JSON.parse(line) as Record<string, unknown>);
          } catch {
            // 忽略无法解析的行，避免流式读取中断
          }
        }
        idx = buffer.indexOf('\n');
      }
    }
    buffer += decoder.decode();
    const tail = buffer.trim();
    if (tail) {
      try {
        handleEvent(JSON.parse(tail) as Record<string, unknown>);
      } catch {
        // ignore
      }
    }
  } finally {
    stdout.flush();
    stderr.flush();
  }
  if (!sawExit && !sawError) handlers.onError?.('终端输出流意外结束（服务端未返回退出状态）。');
}

export async function stopSystemCommand(): Promise<boolean> {
  const info = await detectTerminalBackend();
  if (!info.available || !sessionToken) return false;
  try {
    const res = await fetch('/api/terminal/stop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-StageLab-Token': sessionToken },
      body: '{}',
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { stopped?: boolean };
    return data?.stopped === true;
  } catch {
    return false;
  }
}

export async function fetchServerLogs(): Promise<ServerLogEntry[]> {
  const info = await detectTerminalBackend();
  if (!info.available || !sessionToken) return [];
  try {
    const res = await fetch('/api/server-logs', { headers: { 'X-StageLab-Token': sessionToken }, cache: 'no-store' });
    if (!res.ok) return [];
    const data = (await res.json()) as { entries?: ServerLogEntry[] };
    return Array.isArray(data?.entries) ? data.entries : [];
  } catch {
    return [];
  }
}
