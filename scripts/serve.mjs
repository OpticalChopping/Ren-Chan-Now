#!/usr/bin/env node
/* ------------------------------------------------------------------------------------------------
 * Ren'Py StageLab local launcher server.
 *
 *   node scripts/serve.mjs [--open] [--no-open] [--port 4173] [--open-writer] [--lan]
 *
 * - Serves dist/ on 127.0.0.1 by default. --lan binds 0.0.0.0 so a phone on the
 *   same Wi-Fi can open the static site and the 墨稿 writer PWA at /writer/. In LAN mode all
 *   /api/* endpoints (terminal, logs, session token) are disabled.
 * - Provides the same-origin API used by the in-app Log & Terminal dock:
 *     GET  /api/session          { app, token, cwd, platform, node, port, ... }
 *     GET  /api/server-logs      server-side log ring (requires X-StageLab-Token)
 *     POST /api/terminal/exec    run one shell command in the project root, NDJSON stream
 *     POST /api/terminal/stop    stop the running command tree
 * - Ren'Py SDK integration (same auth, local only; disable with STAGELAB_DISABLE_RENPY=1):
 *     GET  /api/renpy/status                 saved config + detected SDK / project
 *     POST /api/renpy/config                 save normalized sdkPath / projectPath
 *     GET  /api/renpy/browse?path=&for=      directory picker listing
 *     POST /api/renpy/sync/begin|file|finish sync StageLab files into the project's game/
 *     POST /api/renpy/lint                   run <sdk> <project> lint --error-code
 *     POST /api/renpy/launch                 launch <sdk> <project> run (detached)
 *     POST /api/renpy/open-folder            open SDK or project folder in the OS file manager
 * - No external dependencies. Only Node.js built-ins.
 * ---------------------------------------------------------------------------------------------- */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const LOCAL_HOST = '127.0.0.1';
const argv = process.argv.slice(2);
const hasFlag = (flag) => argv.includes(flag);
const argValue = (flag) => {
  const idx = argv.indexOf(flag);
  return idx >= 0 && argv[idx + 1] && !argv[idx + 1].startsWith('--') ? argv[idx + 1] : undefined;
};

const parsedBasePort = Number(argValue('--port') ?? process.env.PORT ?? 4173);
const BASE_PORT = Number.isInteger(parsedBasePort) && parsedBasePort > 0 && parsedBasePort < 65536 ? parsedBasePort : 4173;
const MAX_PORT_ATTEMPTS = 20;
const OPEN_BROWSER = !hasFlag('--no-open') && (hasFlag('--open') || process.env.STAGELAB_OPEN === '1');
const LAN_MODE = hasFlag('--lan');
const OPEN_WRITER = hasFlag('--open-writer');
const HOST = LAN_MODE ? '0.0.0.0' : LOCAL_HOST;
const TERMINAL_ENABLED = process.env.STAGELAB_DISABLE_TERMINAL !== '1' && !LAN_MODE;
const TIMEOUT_MS = Math.max(1000, Number(process.env.STAGELAB_TERMINAL_TIMEOUT_MS || 120000) || 120000);
const MAX_OUTPUT_CHARS = 400 * 1024;
const TOKEN = crypto.randomBytes(32).toString('hex');
const LOGS_DIR = path.join(ROOT, 'logs');
const LOGS_FILE = path.join(LOGS_DIR, 'server.log');
const LOG_LIMIT = 500;
const serverLogs = [];
// Ren'Py SDK integration is a local-only developer capability. It can be disabled together
// with the terminal via STAGELAB_DISABLE_TERMINAL=1, or on its own via STAGELAB_DISABLE_RENPY=1.
const RENPY_LINK_ENABLED = process.env.STAGELAB_DISABLE_RENPY !== '1' && TERMINAL_ENABLED;
const RENPY_CONFIG_DIR = process.env.STAGELAB_CONFIG_DIR
  ? path.resolve(process.env.STAGELAB_CONFIG_DIR)
  : path.join(os.homedir(), '.stagelab');
const RENPY_CONFIG_FILE = path.join(RENPY_CONFIG_DIR, 'renpy-link.json');
const RENPY_LINT_TIMEOUT_MS = Math.max(5000, Number(process.env.STAGELAB_RENPY_LINT_TIMEOUT_MS || 120000) || 120000);
const RENPY_SYNC_MAX_FILE_BYTES = 32 * 1024 * 1024;
const RENPY_SYNC_REQUEST_LIMIT = 48 * 1024 * 1024;
const RENPY_PROTECTED_CORE = ['game/screens.rpy', 'game/options.rpy', 'game/gui.rpy'];
const RENPY_SYNC_EXTENSIONS = new Set(['.rpy', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.wav', '.mp3', '.ogg', '.opus', '.flac']);
let renpyLintRunning = null;

function lanAddresses() {
  const result = [];
  for (const infos of Object.values(os.networkInterfaces())) {
    for (const info of infos ?? []) {
      if (info && info.family === 'IPv4' && !info.internal) result.push(info.address);
    }
  }
  return [...new Set(result)];
}

let activePort = BASE_PORT;
let httpServer = null;
let runningSession = null;

// ------------------------------------------------------------------------------------------------ logging
function serverLog(level, message) {
  const entry = { time: new Date().toISOString(), level, message };
  serverLogs.push(entry);
  if (serverLogs.length > LOG_LIMIT) serverLogs.shift();
  try {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
    fs.appendFileSync(LOGS_FILE, `${entry.time} [${String(level).toUpperCase()}] ${message}\n`, 'utf8');
  } catch {
    // Logging to disk must never break the server.
  }
  const line = `[StageLab] ${message}`;
  if (level === 'error') console.error(line);
  else console.log(line);
}

// ------------------------------------------------------------------------------------------------ helpers
function sendJson(res, status, payload) {
  if (res.headersSent) {
    try {
      res.end();
    } catch {
      // ignore
    }
    return;
  }
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function isCrossSite(req) {
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return true;
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    const u = new URL(origin);
    return !(
      u.protocol === 'http:' &&
      (u.hostname === '127.0.0.1' || u.hostname === 'localhost') &&
      Number(u.port || 80) === activePort
    );
  } catch {
    return true;
  }
}

function readJsonBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('请求体过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('请求体不是合法 JSON'));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function requireApiAuth(req, res) {
  if (isCrossSite(req)) {
    sendJson(res, 403, { ok: false, error: '跨站请求被拒绝' });
    return false;
  }
  const provided = req.headers['x-stagelab-token'];
  if (typeof provided !== 'string' || provided !== TOKEN) {
    sendJson(res, 401, { ok: false, error: '缺少或无效的 X-StageLab-Token' });
    return false;
  }
  return true;
}

function openBrowser(url) {
  try {
    if (process.platform === 'win32') {
      const child = spawn(process.env.ComSpec || 'cmd.exe', ['/c', 'start', '', url], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      });
      child.on('error', () => {});
      child.unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
    }
  } catch {
    // Browser opening is best-effort; the URL is printed to the console.
  }
}

// ------------------------------------------------------------------------------------------------ static files
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.flac': 'audio/flac',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function serveStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }
  if (pathname === '/' || pathname === '') pathname = '/index.html';
  else if (pathname.endsWith('/')) pathname += 'index.html';
  const target = path.resolve(DIST, `.${pathname}`);
  if (target !== DIST && !target.startsWith(DIST + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }
  fs.stat(target, (err, stat) => {
    if (err || !stat.isFile()) {
      // /writer → /writer/ so relative PWA assets resolve correctly.
      if (!err && stat.isDirectory() && !url.pathname.endsWith('/')) {
        res.writeHead(302, { Location: `${encodeURI(url.pathname)}/${url.search || ''}` });
        res.end();
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('Not Found');
      return;
    }
    const headers = {
      'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    };
    res.writeHead(200, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(target);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  });
}

// ------------------------------------------------------------------------------------------------ terminal
function killTree(child) {
  if (!child || !child.pid) return;
  if (process.platform === 'win32') {
    try {
      const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
      killer.on('error', () => {
        try {
          child.kill();
        } catch {
          // ignore
        }
      });
    } catch {
      try {
        child.kill();
      } catch {
        // ignore
      }
    }
  } else {
    try {
      child.kill('SIGTERM');
    } catch {
      // ignore
    }
    setTimeout(() => {
      try {
        if (!runningSession || runningSession.child !== child) child.kill('SIGKILL');
      } catch {
        // ignore
      }
    }, 1500).unref();
  }
}

function startTerminalCommand(req, res, command) {
  if (!TERMINAL_ENABLED) {
    sendJson(res, 403, { ok: false, error: '本地终端执行已被禁用（STAGELAB_DISABLE_TERMINAL=1）' });
    return;
  }
  if (runningSession) {
    sendJson(res, 409, { ok: false, error: '已有命令在运行。请等待完成，或点击「停止」后重试。' });
    return;
  }

  res.writeHead(200, {
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();

  const shellName = process.platform === 'win32' ? 'cmd.exe' : process.platform === 'darwin' ? 'shell (macOS)' : 'sh';
  const send = (event) => {
    if (res.writableEnded || res.destroyed) return;
    try {
      res.write(`${JSON.stringify(event)}\n`);
    } catch {
      // ignore broken client connections
    }
  };

  let child;
  try {
    child = spawn(command, {
      cwd: ROOT,
      shell: true,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        NO_COLOR: '1',
        FORCE_COLOR: '0',
        STAGELAB_TERMINAL: '1',
      },
    });
  } catch (err) {
    send({ type: 'error', message: `无法启动命令：${err instanceof Error ? err.message : String(err)}` });
    res.end();
    return;
  }

  const session = {
    child,
    res,
    command,
    startedAt: Date.now(),
    chars: 0,
    timedOut: false,
    killed: false,
    finished: false,
    timer: null,
  };
  runningSession = session;
  serverLog('info', `终端命令开始：${command.replace(/\s+/g, ' ').slice(0, 240)}（pid ${child.pid ?? '未知'}）`);

  const finish = (exitCode, exitSignal) => {
    if (session.finished) return;
    session.finished = true;
    if (session.timer) clearTimeout(session.timer);
    if (runningSession === session) runningSession = null;
    send({
      type: 'exit',
      code: typeof exitCode === 'number' ? exitCode : null,
      signal: exitSignal ?? null,
      durationMs: Date.now() - session.startedAt,
      timedOut: session.timedOut,
      killed: session.killed,
    });
    if (!res.writableEnded) {
      try {
        res.end();
      } catch {
        // ignore
      }
    }
    serverLog(
      session.timedOut ? 'warn' : exitCode === 0 ? 'info' : 'error',
      `终端命令结束：${session.timedOut ? '超时' : session.killed ? '已停止' : `退出码 ${exitCode ?? '无'}`} · ${Date.now() - session.startedAt}ms · ${command.replace(/\s+/g, ' ').slice(0, 240)}`,
    );
  };

  send({ type: 'start', command, cwd: ROOT, shell: shellName, pid: child.pid });

  const bindOutput = (stream, type) => {
    if (!stream) return;
    stream.setEncoding('utf8');
    stream.on('data', (data) => {
      if (session.finished) return;
      const text = String(data);
      if (session.chars + text.length > MAX_OUTPUT_CHARS) {
        const remaining = Math.max(0, MAX_OUTPUT_CHARS - session.chars);
        if (remaining > 0) send({ type, data: text.slice(0, remaining) });
        session.chars = MAX_OUTPUT_CHARS;
        send({ type: 'stderr', data: '\n[输出超过上限（约 400KB），命令已被终止。]\n' });
        session.killed = true;
        killTree(child);
        return;
      }
      session.chars += text.length;
      send({ type, data: text });
    });
  };
  bindOutput(child.stdout, 'stdout');
  bindOutput(child.stderr, 'stderr');

  child.on('error', (err) => {
    if (session.finished) return;
    send({ type: 'error', message: `命令启动失败：${err.message}` });
    session.finished = true;
    if (session.timer) clearTimeout(session.timer);
    if (runningSession === session) runningSession = null;
    if (!res.writableEnded) {
      try {
        res.end();
      } catch {
        // ignore
      }
    }
    serverLog('error', `终端命令启动失败：${err.message}（${command.slice(0, 240)}）`);
  });

  child.on('close', (code, signal) => {
    finish(code, signal);
  });

  session.timer = setTimeout(() => {
    if (session.finished) return;
    session.timedOut = true;
    send({ type: 'stderr', data: `\n[命令运行超过 ${Math.round(TIMEOUT_MS / 1000)} 秒，已终止。可用环境变量 STAGELAB_TERMINAL_TIMEOUT_MS 调整上限。]\n` });
    killTree(child);
  }, TIMEOUT_MS);

  res.on('close', () => {
    if (session.finished) return;
    session.killed = true;
    killTree(child);
  });
}

// ------------------------------------------------------------------------------------------------ Ren'Py SDK integration
const RENPY_PROTECTED_CORE_LOWER = new Set(RENPY_PROTECTED_CORE.map((p) => p.toLowerCase()));
const RENPY_ANSI_RE = /\u001b(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007]*(?:\u0007|\u001b\\)|[@-_])/g;

function stripAnsiOutput(text) {
  return String(text ?? '').replace(RENPY_ANSI_RE, '');
}

function cleanLocalPath(input) {
  let raw = typeof input === 'string' ? input.trim() : '';
  if (!raw) return '';
  if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
    raw = raw.slice(1, -1).trim();
  }
  if (!raw) return '';
  if (raw === '~') raw = os.homedir();
  else if (raw.startsWith('~/') || raw.startsWith('~\\')) raw = path.join(os.homedir(), raw.slice(2));
  try {
    return raw.includes('\0') ? '' : path.resolve(raw);
  } catch {
    return '';
  }
}

function atomicWriteFileSync(target, data) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = `${target}.stagelab-tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, data);
  try {
    fs.renameSync(tmp, target);
  } catch {
    try {
      if (fs.existsSync(target)) fs.unlinkSync(target);
    } catch {
      // best effort
    }
    fs.renameSync(tmp, target);
  }
}

function readRenpyConfig() {
  const empty = { sdkPath: '', projectPath: '', lastSync: null };
  try {
    const data = JSON.parse(fs.readFileSync(RENPY_CONFIG_FILE, 'utf8'));
    return {
      sdkPath: typeof data?.sdkPath === 'string' ? data.sdkPath : '',
      projectPath: typeof data?.projectPath === 'string' ? data.projectPath : '',
      lastSync: data?.lastSync && typeof data.lastSync === 'object' ? data.lastSync : null,
    };
  } catch {
    return empty;
  }
}

function writeRenpyConfig(config) {
  fs.mkdirSync(RENPY_CONFIG_DIR, { recursive: true });
  atomicWriteFileSync(RENPY_CONFIG_FILE, `${JSON.stringify(config, null, 2)}\n`);
}

function statOrNull(target) {
  try {
    return fs.statSync(target);
  } catch {
    return null;
  }
}

function isDirectory(target) {
  const stat = statOrNull(target);
  return !!stat && stat.isDirectory();
}

function isExecutableFile(target) {
  const stat = statOrNull(target);
  if (!stat || !stat.isFile()) return false;
  if (process.platform === 'win32') return true;
  try {
    fs.accessSync(target, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function renpyExecutableNames() {
  return process.platform === 'win32' ? ['renpy.exe'] : ['renpy.sh'];
}

function hasRenpyLayout(root) {
  return isDirectory(path.join(root, 'renpy')) || statOrNull(path.join(root, 'renpy.py')) !== null;
}

function looksLikeRenpySdk(root) {
  return renpyExecutableNames().some((name) => statOrNull(path.join(root, name))?.isFile()) && hasRenpyLayout(root);
}

function looksLikeRenpyProject(root) {
  return isDirectory(path.join(root, 'game'));
}

function readSdkVersionFromFiles(root) {
  try {
    const text = fs.readFileSync(path.join(root, 'renpy', 'vc_version.py'), 'utf8');
    const version = /^\s*version\s*=\s*(['"])([^'"]+)\1/m.exec(text);
    if (version) return `Ren'Py ${version[2]}`;
    const vc = /^\s*vc_version\s*=\s*(['"]?)([^'"\s#]+)\1/m.exec(text);
    if (vc) return `Ren'Py ${vc[2]}`;
  } catch {
    // vc_version.py is optional; fall back to `--version` below.
  }
  return '';
}

const sdkVersionCache = new Map();

async function readSdkVersionByCli(executable, cwd) {
  let key = executable;
  try {
    const stat = fs.statSync(executable);
    key = `${executable}:${stat.mtimeMs}:${stat.size}`;
  } catch {
    // ignore
  }
  const cached = sdkVersionCache.get(key);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.version;
  if (!isExecutableFile(executable)) return '';
  const result = await runCapture(executable, ['--version'], { cwd, timeoutMs: 8000, maxChars: 4000 });
  const firstLine = stripAnsiOutput(result.output).split(/\r?\n/).map((l) => l.trim()).find(Boolean) || '';
  const version = result.exitCode === 0 && firstLine ? firstLine.slice(0, 120) : '';
  if (version) sdkVersionCache.set(key, { at: Date.now(), version });
  return version;
}

async function inspectRenpySdk(inputPath) {
  let root = cleanLocalPath(inputPath);
  if (!root) {
    return { path: '', valid: false, exists: false, error: '尚未配置 Ren\'Py SDK 目录', warnings: [] };
  }
  const initial = statOrNull(root);
  if (!initial) {
    return { path: root, valid: false, exists: false, error: 'SDK 目录或文件不存在，请检查路径', warnings: [] };
  }
  if (initial.isFile()) {
    const base = path.basename(root).toLowerCase();
    if (base === 'renpy.exe' || base === 'renpy.sh' || base === 'renpy.py') root = path.dirname(root);
    else return { path: root, valid: false, exists: true, error: '请选择 Ren\'Py SDK 根目录（包含 renpy.exe / renpy.sh 的文件夹），而不是单个文件', warnings: [] };
  }
  if (!isDirectory(root)) {
    return { path: root, valid: false, exists: true, error: 'SDK 路径不是文件夹', warnings: [] };
  }
  if (!renpyExecutableNames().some((name) => statOrNull(path.join(root, name))?.isFile()) && path.basename(root).toLowerCase() === 'renpy') {
    const parent = path.dirname(root);
    if (renpyExecutableNames().some((name) => statOrNull(path.join(parent, name))?.isFile()) && hasRenpyLayout(parent)) root = parent;
  }
  const executableName = renpyExecutableNames().find((name) => statOrNull(path.join(root, name))?.isFile()) || '';
  const executable = executableName ? path.join(root, executableName) : '';
  const naming = process.platform === 'win32' ? 'renpy.exe' : 'renpy.sh';
  if (!executable) {
    return {
      path: root,
      valid: false,
      exists: true,
      error: statOrNull(path.join(root, 'renpy.py'))
        ? `未找到 ${naming}；请选择完整的 Ren'Py SDK 根目录（不是 renpy 库目录）`
        : `未找到 ${naming}；请选择解压后的 Ren'Py SDK 根目录`,
      warnings: [],
    };
  }
  if (!hasRenpyLayout(root)) {
    return { path: root, valid: false, exists: true, executable, executableName, error: '目录中缺少 renpy/ 或 renpy.py，可能不是完整的 Ren\'Py SDK', warnings: [] };
  }
  const warnings = [];
  if (process.platform !== 'win32' && !isExecutableFile(executable)) {
    warnings.push(`${executableName} 没有可执行权限，请运行 chmod +x ${executableName}`);
  }
  let version = readSdkVersionFromFiles(root);
  let versionSource = version ? 'renpy/vc_version.py' : '';
  if (!version) {
    version = await readSdkVersionByCli(executable, root);
    if (version) versionSource = '--version';
  }
  return {
    path: root,
    valid: true,
    exists: true,
    executable,
    executableName,
    version: version || '',
    versionSource,
    platform: process.platform,
    warnings,
    error: '',
  };
}

function countRpyFiles(gameDir) {
  let count = 0;
  let truncated = false;
  const stack = [gameDir];
  const skip = new Set(['cache', 'saves', '__pycache__']);
  let visited = 0;
  while (stack.length) {
    const dir = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      visited += 1;
      if (visited > 5000) {
        truncated = true;
        break;
      }
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!skip.has(entry.name)) stack.push(full);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.rpy')) {
        count += 1;
      }
    }
    if (truncated) break;
  }
  return { count, truncated };
}

function inspectRenpyProject(inputPath) {
  let root = cleanLocalPath(inputPath);
  const invalidBase = { path: root, valid: false, exists: false, error: '', warnings: [] };
  if (!root) return { ...invalidBase, error: '尚未配置 Ren\'Py 工程目录' };
  const initial = statOrNull(root);
  if (!initial) return { ...invalidBase, error: '工程目录不存在，请检查路径' };
  if (!initial.isDirectory()) return { ...invalidBase, exists: true, error: '工程路径不是文件夹' };
  // Allow picking <project>/game directly; normalize to the project root.
  if (path.basename(root).toLowerCase() === 'game' && !isDirectory(path.join(root, 'game')) && isDirectory(path.dirname(root))) {
    root = path.dirname(root);
  }
  const gameDir = path.join(root, 'game');
  const hasGameDir = isDirectory(gameDir);
  if (!hasGameDir) {
    return {
      path: root,
      valid: false,
      exists: true,
      gameDir,
      error: '未找到 game/ 子目录；请选择 Ren\'Py 工程根目录（通过 Ren\'Py Launcher 新建的工程）',
      warnings: [],
    };
  }
  const files = {
    screens: statOrNull(path.join(gameDir, 'screens.rpy'))?.isFile() === true,
    options: statOrNull(path.join(gameDir, 'options.rpy'))?.isFile() === true,
    gui: statOrNull(path.join(gameDir, 'gui.rpy'))?.isFile() === true,
    script: statOrNull(path.join(gameDir, 'script.rpy'))?.isFile() === true,
  };
  const { count: rpyCount, truncated: rpyTruncated } = countRpyFiles(gameDir);
  let writable = false;
  try {
    fs.accessSync(root, fs.constants.W_OK);
    fs.accessSync(gameDir, fs.constants.W_OK);
    writable = true;
  } catch {
    writable = false;
  }
  const warnings = [];
  const missingCore = [
    files.screens ? '' : 'screens.rpy',
    files.options ? '' : 'options.rpy',
    files.gui ? '' : 'gui.rpy',
  ].filter(Boolean);
  if (missingCore.length === 3) warnings.push('未找到 screens.rpy / options.rpy / gui.rpy；建议先用 Ren\'Py Launcher 新建工程');
  else if (missingCore.length) warnings.push(`未找到 ${missingCore.join(' / ')}；模板可能不完整，Lint / 启动可能失败`);
  if (!writable) warnings.push('工程目录不可写，同步会失败；请检查文件夹权限');
  return {
    path: root,
    valid: true,
    exists: true,
    gameDir,
    rpyCount,
    rpyCountTruncated: rpyTruncated,
    files,
    writable,
    warnings,
    error: '',
  };
}

async function buildRenpyStatus() {
  const config = readRenpyConfig();
  const [sdk, project] = await Promise.all([
    inspectRenpySdk(config.sdkPath),
    Promise.resolve(inspectRenpyProject(config.projectPath)),
  ]);
  const lastSync =
    config.lastSync && typeof config.lastSync === 'object' && config.lastSync.projectPath === config.projectPath
      ? config.lastSync
      : null;
  return {
    ok: true,
    apiVersion: 1,
    backend: { available: true, platform: process.platform, cwd: ROOT },
    linkEnabled: RENPY_LINK_ENABLED,
    configFile: RENPY_CONFIG_FILE,
    limits: { maxFileBytes: RENPY_SYNC_MAX_FILE_BYTES, lintTimeoutMs: RENPY_LINT_TIMEOUT_MS },
    config: { sdkPath: config.sdkPath, projectPath: config.projectPath },
    sdk,
    project,
    lastSync,
  };
}

function renpyBackendDisabledMessage() {
  if (process.env.STAGELAB_DISABLE_RENPY === '1') return 'Ren\'Py 对接已被 STAGELAB_DISABLE_RENPY=1 禁用';
  if (process.env.STAGELAB_DISABLE_TERMINAL === '1') return '本地终端与 Ren\'Py 对接已被 STAGELAB_DISABLE_TERMINAL=1 禁用';
  return 'Ren\'Py 对接仅在本地启动器下可用';
}

function pathIsInside(parent, child) {
  const norm = (p) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));
  const p = norm(parent);
  const c = norm(child);
  return c === p || c.startsWith(p.endsWith(path.sep) ? p : p + path.sep);
}

function validateSyncRelPath(input) {
  if (typeof input !== 'string') return { error: '缺少文件路径' };
  const rel = input.trim();
  if (!rel || rel.length > 400) return { error: '文件路径为空或过长' };
  if (/[\\\0]/.test(rel) || rel.startsWith('/') || /^[A-Za-z]:/.test(rel)) return { error: '文件路径必须是 game/ 下的相对路径（使用 / 分隔）' };
  const parts = rel.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) return { error: '文件路径包含非法片段' };
  if (parts.length < 2 || parts[0] !== 'game') return { error: '只能写入目标工程的 game/ 目录' };
  const ext = path.extname(rel).toLowerCase();
  if (!RENPY_SYNC_EXTENSIONS.has(ext)) return { error: `不支持同步 ${ext || '无扩展名'} 文件（仅允许脚本、图片、音频与 SVG）` };
  if (RENPY_PROTECTED_CORE_LOWER.has(rel.toLowerCase())) {
    return { error: `${rel} 是受保护的 Ren'Py 核心文件，StageLab 同步不会覆盖它；如需覆盖请用 ZIP 导出手动复制`, protected: true };
  }
  return { relPath: rel, parts };
}

function validateBatchId(input) {
  const value = typeof input === 'string' ? input.trim() : '';
  return /^[A-Za-z0-9_-]{6,80}$/.test(value) ? value : '';
}

function makeBackupDir(projectRoot, batchId) {
  return path.join(projectRoot, '.stagelab-backup', batchId);
}

function listRenpyPickerRoots() {
  const roots = [];
  if (process.platform === 'win32') {
    // Start at C: to avoid probing A:/B: (which can stall on machines with empty floppy drives).
    for (let code = 67; code <= 90; code += 1) {
      const drive = `${String.fromCharCode(code)}:\\`;
      if (statOrNull(drive)?.isDirectory()) roots.push({ label: drive, path: drive, kind: 'drive' });
    }
  } else {
    roots.push({ label: '/', path: '/', kind: 'root' });
  }
  roots.push({ label: '主目录', path: os.homedir(), kind: 'home' });
  return roots;
}

function browseRenpyDirectories(inputPath, purpose) {
  let dir = cleanLocalPath(inputPath) || os.homedir();
  const initial = statOrNull(dir);
  if (!initial) throw new Error(`目录不存在：${dir}`);
  if (initial.isFile()) dir = path.dirname(dir);
  if (!isDirectory(dir)) throw new Error(`不是文件夹：${dir}`);
  const entries = [];
  let truncated = false;
  let rawEntries;
  try {
    rawEntries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (err) {
    throw new Error(`无法读取目录：${err instanceof Error ? err.message : String(err)}`);
  }
  const skipNames = new Set(['$Recycle.Bin', 'System Volume Information', 'Config.Msi', 'Recovery']);
  for (const entry of rawEntries) {
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith('.') || skipNames.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    let isSdk = false;
    let isProject = false;
    try {
      isSdk = looksLikeRenpySdk(full);
      isProject = looksLikeRenpyProject(full);
    } catch {
      // Skip unreadable entries.
    }
    entries.push({ name: entry.name, path: full, isSdk, isProject });
    if (entries.length >= 500) {
      truncated = true;
      break;
    }
  }
  entries.sort((a, b) => {
    const aSuggested = purpose === 'project' ? a.isProject : a.isSdk;
    const bSuggested = purpose === 'project' ? b.isProject : b.isSdk;
    if (aSuggested !== bSuggested) return aSuggested ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
  });
  const parent = path.dirname(dir);
  return {
    ok: true,
    path: dir,
    parent: parent === dir ? null : parent,
    home: os.homedir(),
    roots: listRenpyPickerRoots(),
    purpose,
    current: { isSdk: looksLikeRenpySdk(dir), isProject: looksLikeRenpyProject(dir) },
    entries,
    truncated,
  };
}

function runCapture(command, args, options = {}) {
  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 30000;
  const maxChars = Number(options.maxChars) > 0 ? Number(options.maxChars) : MAX_OUTPUT_CHARS;
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(command, args, { cwd: options.cwd || ROOT, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (err) {
      resolve({ exitCode: null, timedOut: false, error: err instanceof Error ? err.message : String(err), output: '' });
      return;
    }
    let output = '';
    let truncated = false;
    let settled = false;
    let timedOut = false;
    let spawnError = '';
    const append = (chunk) => {
      const text = stripAnsiOutput(String(chunk ?? '')).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      if (output.length >= maxChars) {
        truncated = true;
        return;
      }
      const remaining = maxChars - output.length;
      if (text.length > remaining) {
        output += text.slice(0, remaining);
        truncated = true;
      } else {
        output += text;
      }
    };
    const timer = setTimeout(() => {
      if (settled) return;
      timedOut = true;
      killTree(child);
    }, timeoutMs);
    child.stdout?.on('data', append);
    child.stderr?.on('data', append);
    child.once('error', (err) => {
      spawnError = err instanceof Error ? err.message : String(err);
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        exitCode: null,
        timedOut,
        error: spawnError,
        output: output.replace(/\s+$/, '') + (truncated ? `\n…（输出超过 ${Math.round(maxChars / 1024)} KB，已截断）` : ''),
      });
    });
    child.once('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        exitCode: spawnError ? null : typeof code === 'number' ? code : null,
        timedOut,
        error: spawnError,
        output: output.replace(/\s+$/, '') + (truncated ? `\n…（输出超过 ${Math.round(maxChars / 1024)} KB，已截断）` : ''),
      });
    });
  });
}

function spawnDetachedProcess(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(command, args, {
        cwd: options.cwd || ROOT,
        detached: true,
        stdio: 'ignore',
        windowsHide: options.windowsHide === true,
      });
    } catch (err) {
      reject(err);
      return;
    }
    let settled = false;
    child.once('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
    child.once('spawn', () => {
      if (settled) return;
      settled = true;
      try {
        child.unref();
      } catch {
        // ignore
      }
      resolve({ pid: child.pid ?? null });
    });
  });
}

function openPathInOs(target) {
  const targetPath = cleanLocalPath(target);
  if (!targetPath || !statOrNull(targetPath)) throw new Error('要打开的目录不存在');
  if (process.platform === 'win32') {
    const child = spawn('explorer.exe', [targetPath], { detached: true, stdio: 'ignore', windowsHide: false });
    child.on('error', () => {});
    child.unref();
  } else if (process.platform === 'darwin') {
    const child = spawn('open', [targetPath], { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
  } else {
    const child = spawn('xdg-open', [targetPath], { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
  }
}

async function renpyStatusForClient() {
  return buildRenpyStatus();
}

// ------------------------------------------------------------------------------------------------ API router
async function handleApi(req, res, url) {
  if (url.pathname === '/api/session') {
    if (req.method !== 'GET') {
      sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
      return;
    }
    if (isCrossSite(req)) {
      sendJson(res, 403, { ok: false, error: '跨站请求被拒绝' });
      return;
    }
    sendJson(res, 200, {
      app: 'renpy-stagelab',
      token: TOKEN,
      cwd: ROOT,
      platform: process.platform,
      node: process.version,
      port: activePort,
      logsFile: 'logs/server.log',
      serverTime: new Date().toISOString(),
      terminal: { enabled: TERMINAL_ENABLED, timeoutMs: TIMEOUT_MS, maxOutputChars: MAX_OUTPUT_CHARS },
    });
    return;
  }

  if (!requireApiAuth(req, res)) return;

  if (url.pathname === '/api/server-logs') {
    if (req.method !== 'GET') {
      sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
      return;
    }
    sendJson(res, 200, { entries: serverLogs.slice(-300), logsFile: 'logs/server.log' });
    return;
  }

  if (url.pathname === '/api/terminal/exec') {
    if (req.method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '请求体错误' });
      return;
    }
    const command = typeof body?.command === 'string' ? body.command.trim() : '';
    if (!command) {
      sendJson(res, 400, { ok: false, error: '命令不能为空' });
      return;
    }
    if (command.length > 4000) {
      sendJson(res, 400, { ok: false, error: '命令过长（上限 4000 字符）' });
      return;
    }
    startTerminalCommand(req, res, command);
    return;
  }

  if (url.pathname === '/api/terminal/stop') {
    if (req.method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
      return;
    }
    // Consume the request body so the connection can be reused cleanly.
    await readJsonBody(req).catch(() => ({}));
    const session = runningSession;
    if (!session) {
      sendJson(res, 200, { ok: true, stopped: false });
      return;
    }
    session.killed = true;
    sendJson(res, 200, { ok: true, stopped: true, pid: session.child.pid ?? null });
    killTree(session.child);
    serverLog('warn', `收到停止请求：${session.command.replace(/\s+/g, ' ').slice(0, 240)}`);
    return;
  }

  if (url.pathname.startsWith('/api/renpy/')) {
    if (!RENPY_LINK_ENABLED) {
      sendJson(res, 403, { ok: false, error: renpyBackendDisabledMessage() });
      return;
    }

    if (url.pathname === '/api/renpy/status') {
      if (req.method !== 'GET') {
        sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
        return;
      }
      try {
        sendJson(res, 200, await renpyStatusForClient());
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
      }
      return;
    }

    if (url.pathname === '/api/renpy/config') {
      if (req.method !== 'POST') {
        sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
        return;
      }
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '请求体错误' });
        return;
      }
      const prev = readRenpyConfig();
      try {
        let sdkPath = body && typeof body.sdkPath === 'string' ? cleanLocalPath(body.sdkPath) : prev.sdkPath;
        let projectPath = body && typeof body.projectPath === 'string' ? cleanLocalPath(body.projectPath) : prev.projectPath;
        const sdkInfo = await inspectRenpySdk(sdkPath);
        if (sdkInfo.path) sdkPath = sdkInfo.path;
        const projectInfo = inspectRenpyProject(projectPath);
        if (projectInfo.path) projectPath = projectInfo.path;
        const next = {
          sdkPath,
          projectPath,
          lastSync: prev.projectPath === projectPath ? prev.lastSync : null,
        };
        writeRenpyConfig(next);
        serverLog('info', `Ren'Py 对接配置已保存：SDK=${sdkPath || '未设置'}，工程=${projectPath || '未设置'}`);
        sendJson(res, 200, await renpyStatusForClient());
      } catch (err) {
        sendJson(res, 500, { ok: false, error: `保存 Ren'Py 配置失败：${err instanceof Error ? err.message : String(err)}` });
      }
      return;
    }

    if (url.pathname === '/api/renpy/browse') {
      if (req.method !== 'GET') {
        sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
        return;
      }
      const purpose = url.searchParams.get('for') === 'project' ? 'project' : 'sdk';
      try {
        const result = browseRenpyDirectories(url.searchParams.get('path') || '', purpose);
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : String(err) });
      }
      return;
    }

    if (url.pathname === '/api/renpy/sync/begin') {
      if (req.method !== 'POST') {
        sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
        return;
      }
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '请求体错误' });
        return;
      }
      const batchId = validateBatchId(body?.batchId);
      if (!batchId) {
        sendJson(res, 400, { ok: false, error: 'batchId 必须是 6–80 位字母、数字、下划线或连字符' });
        return;
      }
      const backup = body?.backup === true;
      const config = readRenpyConfig();
      const project = inspectRenpyProject(config.projectPath);
      if (!project.valid) {
        sendJson(res, 409, { ok: false, error: project.error || '尚未配置有效的 Ren\'Py 工程目录' });
        return;
      }
      try {
        if (backup) fs.mkdirSync(makeBackupDir(project.path, batchId), { recursive: true });
      } catch (err) {
        sendJson(res, 500, { ok: false, error: `无法创建备份目录：${err instanceof Error ? err.message : String(err)}` });
        return;
      }
      sendJson(res, 200, {
        ok: true,
        batchId,
        projectPath: project.path,
        gameDir: project.gameDir,
        backup,
        backupDir: backup ? `.stagelab-backup/${batchId}` : null,
        protectedCore: RENPY_PROTECTED_CORE,
        maxFileBytes: RENPY_SYNC_MAX_FILE_BYTES,
      });
      return;
    }

    if (url.pathname === '/api/renpy/sync/file') {
      if (req.method !== 'POST') {
        sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
        return;
      }
      let body;
      try {
        body = await readJsonBody(req, RENPY_SYNC_REQUEST_LIMIT);
      } catch (err) {
        sendJson(res, err instanceof Error && /过大/.test(err.message) ? 413 : 400, {
          ok: false,
          error: err instanceof Error ? err.message : '请求体错误',
        });
        return;
      }
      const batchId = validateBatchId(body?.batchId);
      const backup = body?.backup === true;
      if (!batchId) {
        sendJson(res, 400, { ok: false, error: 'batchId 无效' });
        return;
      }
      const config = readRenpyConfig();
      const project = inspectRenpyProject(config.projectPath);
      if (!project.valid) {
        sendJson(res, 409, { ok: false, error: project.error || '尚未配置有效的 Ren\'Py 工程目录' });
        return;
      }
      if (!project.writable) {
        sendJson(res, 409, { ok: false, error: '目标 Ren\'Py 工程目录不可写' });
        return;
      }
      const rel = validateSyncRelPath(body?.path);
      if (rel.error) {
        sendJson(res, rel.protected ? 403 : 400, { ok: false, error: rel.error });
        return;
      }
      if (typeof body?.content !== 'string') {
        sendJson(res, 400, { ok: false, error: '缺少文件内容' });
        return;
      }
      const encoding = body.encoding === 'base64' ? 'base64' : 'utf8';
      let buffer;
      if (encoding === 'base64') {
        const compact = body.content.replace(/\s+/g, '');
        if (!/^[A-Za-z0-9+/]*={0,2}$/.test(compact) || compact.length % 4 !== 0) {
          sendJson(res, 400, { ok: false, error: 'base64 内容格式无效' });
          return;
        }
        buffer = Buffer.from(compact, 'base64');
      } else {
        buffer = Buffer.from(body.content, 'utf8');
      }
      if (buffer.length > RENPY_SYNC_MAX_FILE_BYTES) {
        sendJson(res, 413, { ok: false, error: `单个文件超过 ${Math.round(RENPY_SYNC_MAX_FILE_BYTES / 1024 / 1024)} MB 上限` });
        return;
      }
      const target = path.resolve(project.path, ...rel.parts);
      if (!pathIsInside(project.gameDir, target)) {
        sendJson(res, 400, { ok: false, error: '目标文件路径越界' });
        return;
      }
      try {
        fs.mkdirSync(path.dirname(target), { recursive: true });
        const existed = fs.existsSync(target);
        let backedUp = false;
        let backupPath = null;
        if (existed && backup) {
          const backupTarget = path.join(makeBackupDir(project.path, batchId), ...rel.parts);
          fs.mkdirSync(path.dirname(backupTarget), { recursive: true });
          if (!fs.existsSync(backupTarget)) fs.copyFileSync(target, backupTarget);
          backedUp = true;
          backupPath = `.stagelab-backup/${batchId}/${rel.relPath}`;
        }
        atomicWriteFileSync(target, buffer);
        sendJson(res, 200, {
          ok: true,
          path: rel.relPath,
          bytes: buffer.length,
          existed,
          backedUp,
          backupPath,
        });
      } catch (err) {
        sendJson(res, 500, { ok: false, error: `写入 ${rel.relPath} 失败：${err instanceof Error ? err.message : String(err)}` });
      }
      return;
    }

    if (url.pathname === '/api/renpy/sync/finish') {
      if (req.method !== 'POST') {
        sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
        return;
      }
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '请求体错误' });
        return;
      }
      const batchId = validateBatchId(body?.batchId);
      if (!batchId) {
        sendJson(res, 400, { ok: false, error: 'batchId 无效' });
        return;
      }
      const config = readRenpyConfig();
      const number = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
      const lastSync = {
        at: new Date().toISOString(),
        projectPath: config.projectPath,
        batchId,
        filesWritten: number(body?.filesWritten),
        filesSkipped: number(body?.filesSkipped),
        bytes: number(body?.bytes),
        backup: body?.backup === true,
        backupDir: typeof body?.backupDir === 'string' ? body.backupDir : null,
        mode: body?.mode === 'scripts' ? 'scripts' : 'full',
      };
      try {
        writeRenpyConfig({ ...config, lastSync });
      } catch (err) {
        sendJson(res, 500, { ok: false, error: `写入同步记录失败：${err instanceof Error ? err.message : String(err)}` });
        return;
      }
      serverLog(
        'info',
        `Ren'Py 同步完成：${config.projectPath} · ${lastSync.filesWritten} 个文件 / ${(lastSync.bytes / 1024).toFixed(1)} KB · 跳过 ${lastSync.filesSkipped} · 备份 ${lastSync.backup ? '开' : '关'} · batch ${batchId}`,
      );
      sendJson(res, 200, { ok: true, lastSync });
      return;
    }

    if (url.pathname === '/api/renpy/lint') {
      if (req.method !== 'POST') {
        sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
        return;
      }
      await readJsonBody(req).catch(() => ({}));
      if (renpyLintRunning) {
        sendJson(res, 409, { ok: false, error: '已有 Ren\'Py Lint 正在运行，请等待完成' });
        return;
      }
      const config = readRenpyConfig();
      const sdk = await inspectRenpySdk(config.sdkPath);
      const project = inspectRenpyProject(config.projectPath);
      const errors = [];
      if (!sdk.valid) errors.push(`Ren'Py SDK：${sdk.error || '未配置'}`);
      if (!project.valid) errors.push(`Ren'Py 工程：${project.error || '未配置'}`);
      if (errors.length) {
        sendJson(res, 409, { ok: false, error: errors.join('；') });
        return;
      }
      renpyLintRunning = { startedAt: Date.now(), projectPath: project.path };
      serverLog('info', `Ren'Py Lint 开始：${project.path}`);
      try {
        const started = Date.now();
        // Write the report to a file as well as capturing stdout/stderr. On Windows a GUI-subsystem
        // renpy.exe may not attach console output to our pipes, but the report file is reliable.
        let reportFile = '';
        try {
          fs.mkdirSync(RENPY_CONFIG_DIR, { recursive: true });
          reportFile = path.join(RENPY_CONFIG_DIR, 'last-lint.txt');
          if (fs.existsSync(reportFile)) fs.unlinkSync(reportFile);
        } catch {
          reportFile = '';
        }
        const lintArgs = reportFile ? [project.path, 'lint', reportFile, '--error-code'] : [project.path, 'lint', '--error-code'];
        const result = await runCapture(sdk.executable, lintArgs, {
          cwd: sdk.path,
          timeoutMs: RENPY_LINT_TIMEOUT_MS,
          maxChars: MAX_OUTPUT_CHARS,
        });
        const durationMs = Date.now() - started;
        if (result.error) {
          serverLog('error', `Ren'Py Lint 启动失败：${result.error}`);
          sendJson(res, 500, {
            ok: false,
            error: `无法启动 Ren'Py：${result.error}`,
            exitCode: result.exitCode,
            output: result.output,
            durationMs,
          });
          return;
        }
        let reportText = '';
        if (reportFile) {
          try {
            reportText = fs.readFileSync(reportFile, 'utf8').replace(/\r\n/g, '\n').trim();
          } catch {
            reportText = '';
          }
        }
        const output = (reportText || result.output || '（Ren\'Py Lint 没有输出文本；请确认 SDK 版本或直接在终端运行 lint）').slice(0, MAX_OUTPUT_CHARS);
        const passed = result.exitCode === 0 && !result.timedOut;
        serverLog(
          passed ? 'info' : 'warn',
          `Ren'Py Lint ${result.timedOut ? '超时' : passed ? '通过' : `未通过（exit ${result.exitCode}）`} · ${project.path} · ${durationMs}ms`,
        );
        sendJson(res, 200, {
          ok: true,
          passed,
          exitCode: result.exitCode,
          timedOut: result.timedOut,
          output,
          durationMs,
          command: `${path.basename(sdk.executable)} "${project.path}" lint --error-code`,
          executable: sdk.executable,
          sdkVersion: sdk.version || null,
          reportFile: reportFile || null,
        });
      } catch (err) {
        serverLog('error', `Ren'Py Lint 异常：${err instanceof Error ? err.message : String(err)}`);
        sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
      } finally {
        renpyLintRunning = null;
      }
      return;
    }

    if (url.pathname === '/api/renpy/launch') {
      if (req.method !== 'POST') {
        sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
        return;
      }
      await readJsonBody(req).catch(() => ({}));
      const config = readRenpyConfig();
      const sdk = await inspectRenpySdk(config.sdkPath);
      const project = inspectRenpyProject(config.projectPath);
      const errors = [];
      if (!sdk.valid) errors.push(`Ren'Py SDK：${sdk.error || '未配置'}`);
      if (!project.valid) errors.push(`Ren'Py 工程：${project.error || '未配置'}`);
      if (errors.length) {
        sendJson(res, 409, { ok: false, error: errors.join('；') });
        return;
      }
      try {
        const { pid } = await spawnDetachedProcess(sdk.executable, [project.path, 'run'], {
          cwd: sdk.path,
          windowsHide: false,
        });
        serverLog('info', `启动 Ren'Py 游戏：${project.path} · pid ${pid ?? '未知'}`);
        sendJson(res, 200, {
          ok: true,
          pid,
          projectPath: project.path,
          executable: path.basename(sdk.executable),
          command: `${path.basename(sdk.executable)} "${project.path}" run`,
        });
      } catch (err) {
        serverLog('error', `启动 Ren'Py 失败：${err instanceof Error ? err.message : String(err)}`);
        sendJson(res, 500, { ok: false, error: `无法启动 Ren'Py：${err instanceof Error ? err.message : String(err)}` });
      }
      return;
    }

    if (url.pathname === '/api/renpy/open-folder') {
      if (req.method !== 'POST') {
        sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
        return;
      }
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '请求体错误' });
        return;
      }
      const target = body?.target === 'sdk' ? 'sdk' : 'project';
      const config = readRenpyConfig();
      const info = target === 'sdk' ? await inspectRenpySdk(config.sdkPath) : inspectRenpyProject(config.projectPath);
      if (!info.path || !statOrNull(info.path)) {
        sendJson(res, 409, { ok: false, error: target === 'sdk' ? '尚未配置有效的 SDK 目录' : '尚未配置有效的 Ren\'Py 工程目录' });
        return;
      }
      try {
        openPathInOs(info.path);
        sendJson(res, 200, { ok: true, target, path: info.path });
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
      }
      return;
    }
  }

  sendJson(res, 404, { ok: false, error: '未知 API' });
}

async function handleRequest(req, res) {
  try {
    const url = new URL(req.url || '/', `http://${HOST}:${activePort}`);
    if (url.pathname.startsWith('/api/')) {
      if (LAN_MODE) {
        sendJson(res, 403, { ok: false, error: '通过局域网访问时，终端与日志 API 已禁用。请在本机使用 127.0.0.1 打开 StageLab。' });
        return;
      }
      await handleApi(req, res, url);
      return;
    }
    serveStatic(req, res, url);
  } catch (err) {
    serverLog('error', `请求处理异常：${err instanceof Error ? err.message : String(err)}`);
    if (!res.headersSent) sendJson(res, 500, { ok: false, error: '服务器内部错误' });
    else if (!res.writableEnded) res.end();
  }
}

// ------------------------------------------------------------------------------------------------ startup
async function probeExistingStageLab(port) {
  try {
    const res = await fetch(`http://${LOCAL_HOST}:${port}/api/session`, { signal: AbortSignal.timeout(900) });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.app === 'renpy-stagelab' && data?.cwd === ROOT) return data;
    return null;
  } catch {
    return null;
  }
}

function listen(port, attemptsLeft) {
  const server = http.createServer((req, res) => {
    void handleRequest(req, res);
  });
  server.on('error', async (err) => {
    if (err.code === 'EADDRINUSE') {
      // In LAN mode an existing loopback-only instance must not block a LAN bind.
      const existing = LAN_MODE ? null : await probeExistingStageLab(port);
      if (existing) {
        const url = `http://${LOCAL_HOST}:${port}/`;
        console.log(`[StageLab] 本项目已在 ${url} 运行。${OPEN_BROWSER ? '正在打开浏览器…' : '直接访问该地址即可。'}`);
        if (OPEN_BROWSER) openBrowser(url);
        process.exit(0);
      }
      if (attemptsLeft <= 1) {
        console.error(`[StageLab] 端口 ${port} 被占用，且尝试范围已用完。请关闭占用端口的程序，或用 --port 指定其它端口。`);
        process.exit(1);
      }
      console.log(`[StageLab] 端口 ${port} 被占用，尝试 ${port + 1} …`);
      listen(port + 1, attemptsLeft - 1);
    } else {
      console.error(`[StageLab] 无法启动本地服务：${err.message}`);
      process.exit(1);
    }
  });
  server.on('listening', () => {
    httpServer = server;
    activePort = port;
    const url = `http://${LOCAL_HOST}:${port}/`;
    serverLog('info', `本地服务已启动：${url}${LAN_MODE ? ' · 局域网模式（/api 与终端已禁用）' : ''} · Node ${process.version} · 工作目录 ${ROOT}`);
    process.stdout.write(`\n  Ren'Py StageLab 已启动\n  ➜  ${url}\n  按 Ctrl+C 或关闭此窗口停止服务。\n`);
    if (LAN_MODE) {
      const addresses = lanAddresses();
      process.stdout.write(`\n  局域网访问（仅静态页面，终端 API 已禁用）\n`);
      if (addresses.length) {
        for (const address of addresses) {
          process.stdout.write(`  ➜  http://${address}:${port}/writer/   （墨稿 · 写作 App）\n`);
          process.stdout.write(`     http://${address}:${port}/           （StageLab 编辑器）\n`);
        }
      } else {
        process.stdout.write('  未发现可用的局域网 IPv4 地址；请检查网络连接。\n');
      }
      process.stdout.write(`\n  请确保手机与电脑连接同一 Wi-Fi；Windows 防火墙弹出时允许 Node.js。\n`);
      process.stdout.write(`  提示：浏览器 PWA 的离线安装仍需通过 HTTPS 静态托管 dist/writer/。\n\n`);
    } else {
      process.stdout.write(`\n  写作 App「墨稿」：http://${LOCAL_HOST}:${port}/writer/\n`);
    }
    if (OPEN_BROWSER) {
      console.log('[StageLab] 正在打开默认浏览器…');
      openBrowser(OPEN_WRITER ? `${url}writer/` : url);
    } else if (!process.env.STAGELAB_QUIET) {
      console.log('[StageLab] 提示：双击 StageLab.bat 会自动打开浏览器；npm run preview 仅启动服务。');
    }
  });
  server.listen(port, HOST);
}

function shutdown() {
  serverLog('info', '收到退出信号，正在关闭本地服务…');
  if (runningSession) {
    runningSession.killed = true;
    killTree(runningSession.child);
  }
  try {
    httpServer?.close();
  } catch {
    // ignore
  }
  setTimeout(() => process.exit(0), 120).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('exit', () => {
  if (runningSession) killTree(runningSession.child);
});

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('[StageLab] 找不到 dist/index.html。请先在项目根目录运行：npm run build');
  console.error('          或直接双击 StageLab.bat（首次运行会自动构建）。');
  process.exit(1);
}

serverLog('info', `启动器准备就绪（版本 1.0.0 · 终端执行 ${TERMINAL_ENABLED ? '启用' : '禁用'} · 命令超时 ${TIMEOUT_MS}ms）`);
listen(BASE_PORT, MAX_PORT_ATTEMPTS);
