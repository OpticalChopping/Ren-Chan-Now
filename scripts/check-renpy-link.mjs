#!/usr/bin/env node
/* Self-contained check for Ren'Py SDK integration (API + browser UI).
 *
 * Requirements:
 *   1) `npm run build` has produced dist/
 *   2) Chrome/Chromium is available (CHROME_PATH or auto-detected)
 *
 * It starts an isolated local launcher with a temporary config directory, a fake Ren'Py SDK
 * (renpy.exe wrapping this Node executable on Windows, or a shell script on POSIX) and a fake
 * Ren'Py project. It never touches ~/.stagelab or any real Ren'Py installation.
 *
 * Run: npm run check:renpy
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(ROOT, 'screenshots');
const FAKE_VERSION = '8.6.2.24010101';
fs.mkdirSync(SHOTS, { recursive: true });

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
const executablePath = chromeCandidates.find((p) => fs.existsSync(p));
assert.ok(executablePath, 'Chrome/Chromium not found. Set CHROME_PATH.');
assert.ok(fs.existsSync(path.join(ROOT, 'dist', 'index.html')), '缺少 dist/index.html，请先运行 npm run build');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getFreePort() {
  return await new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const address = srv.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

function killTree(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  } else {
    child.kill('SIGTERM');
  }
}

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'stagelab-renpy-link-'));
const configDir = path.join(tmpRoot, 'config');
const sdkDir = path.join(tmpRoot, 'sdk');
const projectDir = path.join(tmpRoot, 'project');
const gameDir = path.join(projectDir, 'game');
fs.mkdirSync(path.join(sdkDir, 'renpy'), { recursive: true });
fs.mkdirSync(gameDir, { recursive: true });
fs.mkdirSync(configDir, { recursive: true });

const SENTINEL_SCREENS = '# STAGELAB_TEST_SCREENS_SENTINEL\nscreen main_menu():\n    pass\n';
const SENTINEL_OPTIONS = '# STAGELAB_TEST_OPTIONS_SENTINEL\n';
const SENTINEL_GUI = '# STAGELAB_TEST_GUI_SENTINEL\n';
const SENTINEL_SCRIPT = '# STAGELAB_TEST_SCRIPT_SENTINEL\nlabel start:\n    return\n';
fs.writeFileSync(path.join(gameDir, 'screens.rpy'), SENTINEL_SCREENS, 'utf8');
fs.writeFileSync(path.join(gameDir, 'options.rpy'), SENTINEL_OPTIONS, 'utf8');
fs.writeFileSync(path.join(gameDir, 'gui.rpy'), SENTINEL_GUI, 'utf8');
fs.writeFileSync(path.join(gameDir, 'script.rpy'), SENTINEL_SCRIPT, 'utf8');
fs.writeFileSync(path.join(sdkDir, 'renpy', 'vc_version.py'), `version = '${FAKE_VERSION}'\nname = 'Fake RenPy Test'\n`, 'utf8');
fs.writeFileSync(path.join(sdkDir, 'renpy.py'), '# fake SDK marker\n', 'utf8');

if (process.platform === 'win32') {
  // A renamed node.exe resolves the project directory through package.json "main".
  fs.copyFileSync(process.execPath, path.join(sdkDir, 'renpy.exe'));
  fs.writeFileSync(path.join(projectDir, 'package.json'), JSON.stringify({ main: 'fake.js' }), 'utf8');
  fs.writeFileSync(
    path.join(projectDir, 'fake.js'),
    `const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
const here = __dirname;
fs.appendFileSync(path.join(here, 'fake-invocations.log'), args.join(' ') + '\\n');
if (args.includes('lint')) {
  if (fs.existsSync(path.join(here, 'lint-fail.txt'))) {
    console.log("Ren'Py 8.6.2 fake lint: 1 error found");
    console.log('game/script.rpy:1: fake lint error');
    process.exit(1);
  }
  console.log("Ren'Py 8.6.2 fake lint: no problems found");
  console.log('Lint is complete.');
  process.exit(0);
}
if (args.includes('run')) {
  fs.appendFileSync(path.join(here, 'run-marker.txt'), 'launched\\n');
  console.log('fake run');
  process.exit(0);
}
console.log('fake renpy args:', args.join(' '));
`,
    'utf8',
  );
} else {
  const script = `#!/bin/sh
BASEDIR="$1"
COMMAND="$2"
echo "$*" >> "$BASEDIR/fake-invocations.log"
if [ "$COMMAND" = "lint" ]; then
  if [ -f "$BASEDIR/lint-fail.txt" ]; then
    echo "Ren'Py 8.6.2 fake lint: 1 error found"
    echo "game/script.rpy:1: fake lint error"
    exit 1
  fi
  echo "Ren'Py 8.6.2 fake lint: no problems found"
  echo "Lint is complete."
  exit 0
fi
if [ "$COMMAND" = "run" ]; then
  echo launched >> "$BASEDIR/run-marker.txt"
  exit 0
fi
echo "fake renpy args: $*"
`;
  fs.writeFileSync(path.join(sdkDir, 'renpy.sh'), script, { mode: 0o755 });
}

let server = null;
let serverOut = '';
let serverErr = '';
let browser = null;
let failed = false;

function startServer(port) {
  server = spawn(process.execPath, [path.join(ROOT, 'scripts', 'serve.mjs'), '--port', String(port), '--no-open'], {
    cwd: ROOT,
    env: {
      ...process.env,
      STAGELAB_CONFIG_DIR: configDir,
      STAGELAB_QUIET: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  server.stdout.on('data', (chunk) => {
    serverOut += String(chunk);
  });
  server.stderr.on('data', (chunk) => {
    serverErr += String(chunk);
  });
  server.on('exit', (code) => {
    if (code !== null && !failed) serverErr += `\n[server exited ${code}]\n`;
  });
}

async function waitForServer(base) {
  const deadline = Date.now() + 20000;
  let lastError = '';
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`本地启动器提前退出：${serverOut}\n${serverErr}`);
    try {
      const res = await fetch(`${base}/api/session`, { signal: AbortSignal.timeout(1200) });
      if (res.ok) {
        const data = await res.json();
        if (data.app === 'renpy-stagelab' && data.cwd === ROOT) return data;
        lastError = `unexpected session: ${JSON.stringify(data).slice(0, 200)}`;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    await sleep(150);
  }
  throw new Error(`等待本地启动器超时：${lastError}\n${serverOut}\n${serverErr}`);
}

function apiClient(base, token) {
  return async (pathname, options = {}) => {
    const res = await fetch(`${base}${pathname}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'X-StageLab-Token': token,
        ...(options.headers || {}),
      },
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    return { status: res.status, data, text };
  };
}

async function run() {
  const port = await getFreePort();
  startServer(port);
  const base = `http://127.0.0.1:${port}`;
  const session = await waitForServer(base);
  const api = apiClient(base, session.token);
  console.log(`isolated server: ${base} · config ${configDir}`);

  // ---------------------------------------------------------------- API
  assert.equal((await fetch(`${base}/api/renpy/status`)).status, 401, 'renpy API requires token');
  let res = await api('/api/renpy/status');
  assert.equal(res.status, 200);
  assert.equal(res.data.linkEnabled, true);
  assert.equal(res.data.sdk.valid, false);
  assert.equal(res.data.project.valid, false);
  assert.equal(res.data.configFile, path.join(configDir, 'renpy-link.json'));

  // Quoted SDK path + <project>/game normalization.
  res = await api('/api/renpy/config', {
    method: 'POST',
    body: JSON.stringify({ sdkPath: `"${sdkDir}"`, projectPath: gameDir }),
  });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.data.sdk.valid, true, 'SDK detected');
  assert.equal(res.data.sdk.path, sdkDir);
  assert.match(res.data.sdk.version, /8\.6\.2/);
  assert.equal(res.data.project.valid, true, 'project detected');
  assert.equal(res.data.project.path, projectDir, 'project path normalized from game/');
  assert.equal(res.data.project.files.screens, true);
  assert.equal(res.data.project.files.options, true);
  assert.equal(res.data.project.files.gui, true);
  assert.ok(fs.existsSync(path.join(configDir, 'renpy-link.json')), 'config persisted');

  res = await api(`/api/renpy/browse?path=${encodeURIComponent(tmpRoot)}&for=sdk`);
  assert.equal(res.status, 200, res.text);
  const sdkEntry = res.data.entries.find((e) => e.name === 'sdk');
  const projectEntry = res.data.entries.find((e) => e.name === 'project');
  assert.ok(sdkEntry?.isSdk, 'browse marks SDK candidate');
  assert.ok(projectEntry?.isProject, 'browse marks project candidate');
  assert.ok(res.data.roots.length > 0, 'browse roots');

  const batch1 = 'api-test-batch-01';
  res = await api('/api/renpy/sync/begin', {
    method: 'POST',
    body: JSON.stringify({ batchId: batch1, backup: true }),
  });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.data.backupDir, `.stagelab-backup/${batch1}`);
  assert.ok(res.data.protectedCore.includes('game/screens.rpy'));

  res = await api('/api/renpy/sync/file', {
    method: 'POST',
    body: JSON.stringify({ batchId: batch1, path: 'game/api_sync_test.rpy', encoding: 'utf8', content: '# api sync\nlabel api_sync:\n    return\n', backup: true }),
  });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.data.existed, false);
  assert.equal(fs.readFileSync(path.join(gameDir, 'api_sync_test.rpy'), 'utf8'), '# api sync\nlabel api_sync:\n    return\n');

  // Overwrite script.rpy: old content must be backed up.
  res = await api('/api/renpy/sync/file', {
    method: 'POST',
    body: JSON.stringify({ batchId: batch1, path: 'game/script.rpy', encoding: 'utf8', content: '# API OVERWRITE\nlabel start:\n    return\n', backup: true }),
  });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.data.existed, true);
  assert.equal(res.data.backedUp, true);
  assert.equal(
    fs.readFileSync(path.join(projectDir, '.stagelab-backup', batch1, 'game', 'script.rpy'), 'utf8'),
    SENTINEL_SCRIPT,
    'overwritten file backed up',
  );

  // Protected core files are rejected and unchanged.
  res = await api('/api/renpy/sync/file', {
    method: 'POST',
    body: JSON.stringify({ batchId: batch1, path: 'game/screens.rpy', encoding: 'utf8', content: '# SHOULD NOT WRITE\n', backup: true }),
  });
  assert.equal(res.status, 403, res.text);
  assert.equal(fs.readFileSync(path.join(gameDir, 'screens.rpy'), 'utf8'), SENTINEL_SCREENS);

  // Traversal and unsupported extension are rejected.
  res = await api('/api/renpy/sync/file', {
    method: 'POST',
    body: JSON.stringify({ batchId: batch1, path: 'game/../escape.rpy', encoding: 'utf8', content: 'x', backup: true }),
  });
  assert.equal(res.status, 400, res.text);
  res = await api('/api/renpy/sync/file', {
    method: 'POST',
    body: JSON.stringify({ batchId: batch1, path: 'game/evil.txt', encoding: 'utf8', content: 'x', backup: true }),
  });
  assert.equal(res.status, 400, res.text);

  // Base64 binary/SVG payload.
  res = await api('/api/renpy/sync/file', {
    method: 'POST',
    body: JSON.stringify({ batchId: batch1, path: 'game/ui/generated/api_test.svg', encoding: 'base64', content: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64'), backup: true }),
  });
  assert.equal(res.status, 200, res.text);
  assert.equal(fs.readFileSync(path.join(gameDir, 'ui', 'generated', 'api_test.svg'), 'utf8'), '<svg xmlns="http://www.w3.org/2000/svg"/>');

  res = await api('/api/renpy/sync/finish', {
    method: 'POST',
    body: JSON.stringify({ batchId: batch1, filesWritten: 4, filesSkipped: 0, bytes: 100, backup: true, backupDir: `.stagelab-backup/${batch1}`, mode: 'full' }),
  });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.data.lastSync.filesWritten, 4);
  res = await api('/api/renpy/status');
  assert.equal(res.data.lastSync.batchId, batch1);

  // Lint pass + fail + launch.
  res = await api('/api/renpy/lint', { method: 'POST', body: '{}' });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.data.passed, true);
  assert.match(res.data.output, /fake lint: no problems found/);
  fs.writeFileSync(path.join(projectDir, 'lint-fail.txt'), 'fail', 'utf8');
  res = await api('/api/renpy/lint', { method: 'POST', body: '{}' });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.data.passed, false);
  assert.equal(res.data.exitCode, 1);
  assert.match(res.data.output, /fake lint: 1 error found/);
  fs.unlinkSync(path.join(projectDir, 'lint-fail.txt'));
  res = await api('/api/renpy/launch', { method: 'POST', body: '{}' });
  assert.equal(res.status, 200, res.text);
  await sleep(700);
  assert.ok(fs.existsSync(path.join(projectDir, 'run-marker.txt')), 'launch invoked the fake Ren\'Py executable');
  console.log('  ✓ API: config, browse, sync backup/protection, lint and launch');

  // ---------------------------------------------------------------- browser UI
  browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  await page.goto(`${base}/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.stage-workspace', { timeout: 15000 });
  await page.getByRole('button', { name: "Ren'Py 对接" }).click();
  await page.waitForSelector('.renpy-link-modal', { timeout: 8000 });
  await page.waitForFunction(
    () => document.querySelector('.renpy-link-modal')?.innerText.includes("Ren'Py 8.6.2"),
    null,
    { timeout: 10000 },
  );
  await page.waitForTimeout(700);
  const modalText = await page.locator('.renpy-link-modal').innerText();
  assert.ok(modalText.includes('目标 Ren\'Py 工程'));
  assert.ok(modalText.includes('已检测到 game/'));
  assert.ok(modalText.includes('本次将发送'));
  await page.screenshot({ path: path.join(SHOTS, '29-renpy-link-dialog.png') });

  // Picker: opened from an unsaved parent path, shows candidates, Esc only closes the picker.
  await page.locator('.renpy-field-sdk input').fill(tmpRoot);
  await page.locator('.renpy-field-sdk .renpy-browse-btn').click();
  await page.waitForSelector('.renpy-folder-modal', { timeout: 8000 });
  await page.waitForSelector('.renpy-folder-row', { timeout: 8000 });
  await page.waitForFunction(
    () => [...document.querySelectorAll('.renpy-folder-row')].some((el) => el.textContent?.includes('sdk')),
    null,
    { timeout: 8000 },
  );
  await page.waitForTimeout(500);
  const pickerText = await page.locator('.renpy-folder-modal').innerText();
  assert.ok(pickerText.includes('Ren\'Py SDK'));
  assert.ok(pickerText.includes('Ren\'Py 工程'));
  await page.screenshot({ path: path.join(SHOTS, '30-renpy-link-picker.png') });
  await page.keyboard.press('Escape');
  await page.waitForSelector('.renpy-folder-modal', { state: 'detached', timeout: 5000 });
  assert.equal(await page.locator('.renpy-link-modal').count(), 1, 'Esc in picker must keep the dialog open');
  await page.locator('.renpy-field-sdk .renpy-browse-btn').click();
  await page.waitForSelector('.renpy-folder-modal', { timeout: 8000 });
  await page.locator('.renpy-folder-row').filter({ hasText: 'sdk' }).click();
  await page.waitForSelector('.renpy-folder-choose:not([disabled])', { timeout: 8000 });
  await page.waitForTimeout(350);
  await page.locator('.renpy-folder-choose').click();
  await page.waitForSelector('.renpy-folder-modal', { state: 'detached', timeout: 5000 });
  await page.waitForFunction(
    (expected) => document.querySelector('.renpy-field-sdk input')?.value === expected,
    sdkDir,
    { timeout: 10000 },
  );
  if (await page.locator('.toast').count()) {
    await page.locator('.toast').first().waitFor({ state: 'detached', timeout: 8000 }).catch(() => {});
  }

  // Full sync + launch through the dialog.
  await page.locator('.renpy-sync-launch').click();
  await page.waitForFunction(
    () => {
      const text = document.querySelector('.renpy-log')?.innerText || '';
      return text.includes('同步完成') && text.includes("已启动 Ren'Py");
    },
    null,
    { timeout: 90000 },
  );
  assert.ok(fs.existsSync(path.join(gameDir, 'stage_frontend.rpy')), 'UI sync wrote stage_frontend.rpy');
  assert.ok(fs.statSync(path.join(gameDir, 'stage_frontend.rpy')).size > 1000);
  assert.ok(fs.readdirSync(path.join(gameDir, 'ui', 'generated')).some((name) => name.startsWith('stagelab_button_')), 'menu/stage SVG assets synced');
  assert.ok(fs.readFileSync(path.join(gameDir, 'script.rpy'), 'utf8').includes('label start:'));
  assert.equal(fs.readFileSync(path.join(gameDir, 'screens.rpy'), 'utf8'), SENTINEL_SCREENS, 'target screens.rpy kept');
  assert.equal(fs.readFileSync(path.join(gameDir, 'options.rpy'), 'utf8'), SENTINEL_OPTIONS, 'target options.rpy kept');
  const backupDirs = fs.readdirSync(path.join(projectDir, '.stagelab-backup'));
  assert.ok(backupDirs.length >= 2, 'API and UI sync each created a backup batch');
  assert.ok(backupDirs.some((dir) => fs.existsSync(path.join(projectDir, '.stagelab-backup', dir, 'game', 'script.rpy'))), 'UI sync backed up script.rpy');

  // Lint through the dialog; wait for the toast to clear before the screenshot.
  await page.locator('.renpy-lint-only').click();
  await page.waitForFunction(
    () => (document.querySelector('.renpy-log')?.innerText || '').includes('Lint 通过'),
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(900);
  if (await page.locator('.toast').count()) {
    await page.locator('.toast').first().waitFor({ state: 'detached', timeout: 8000 }).catch(() => {});
  }
  const logText = await page.locator('.renpy-log').innerText();
  assert.ok(logText.includes('同步完成'));
  assert.ok(logText.includes('fake lint: no problems found'));
  assert.ok(logText.includes("已启动 Ren'Py"));
  // Make the screenshot deterministic even if a compositor frame lagged behind the DOM assertion.
  await page.locator('.renpy-log').evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await page.waitForTimeout(300);
  const logScroll = await page.locator('.renpy-log').evaluate((el) => ({
    top: el.scrollTop,
    height: el.clientHeight,
    total: el.scrollHeight,
  }));
  assert.ok(logScroll.top + logScroll.height >= logScroll.total - 2, 'debug output auto-scrolls to the latest line');
  const outputInView = await page.locator('.renpy-output-section').evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= window.innerHeight + 1;
  });
  assert.ok(outputInView, 'debug output section is scrolled into view after an action');
  await page.screenshot({ path: path.join(SHOTS, '31-renpy-link-sync-log.png') });
  assert.deepEqual(pageErrors, [], 'no page errors');
  assert.deepEqual(consoleErrors, [], 'no console errors');
  console.log('  ✓ UI: dialog, folder picker/Esc, sync + backup, launch and lint');

  await context.close();
  console.log('Ren\'Py link check passed. Screenshots: 29-renpy-link-dialog.png, 30-renpy-link-picker.png, 31-renpy-link-sync-log.png');
}

try {
  await run();
} catch (err) {
  failed = true;
  console.error('Ren\'Py link check failed:', err);
  if (serverOut.trim()) console.error('--- server stdout ---\n' + serverOut.trim());
  if (serverErr.trim()) console.error('--- server stderr ---\n' + serverErr.trim());
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  killTree(server);
  await sleep(200);
  try {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  } catch {
    // best effort
  }
}
