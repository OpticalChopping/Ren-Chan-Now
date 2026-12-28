#!/usr/bin/env node
/* ------------------------------------------------------------------------------------------------
 * Local preview for an older tag / branch / commit in an isolated Git worktree and port.
 *
 * Usage:
 *   npm run preview:version -- <tag-or-branch> [--port 4174] [--rebuild] [--open]
 *
 * Example:
 *   npm run preview:version -- v1.0.1 --port 4174
 *   (in another terminal, from the current root: npm run preview -- --port 4173)
 *
 * This is NOT a release script: it never changes the current checkout, creates tags, commits,
 * pushes or deploys. The target ref is checked out detached in .versions/<safe-ref>; the browser
 * origin differs by port, so IndexedDB and localStorage are isolated from the current version.
 * ---------------------------------------------------------------------------------------------- */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);

function usage() {
  return [
    '用法：npm run preview:version -- <标签|分支|提交> [--port 4174] [--rebuild] [--open]',
    '',
    '示例（旧版本 4174，新版本另开终端在 4173）：',
    '  npm run preview:version -- v1.0.1 --port 4174',
    '  npm run preview -- --port 4173',
    '',
    '说明：',
    '  - 只用于本地预览，不会创建标签、提交、推送或发布。',
    '  - 目标版本会检出到 .versions/<安全名称>（独立 Git worktree，当前工作区不变）。',
    '  - 首次运行会在该 worktree 执行 npm ci 与 npm run build；之后复用缓存。',
    '  - 清理：git worktree remove --force .versions/<安全名称>',
  ].join('\n');
}

function fail(message) {
  console.error(`[preview:version] ${message}`);
  process.exit(1);
}

let ref = '';
let port = 4174;
let rebuild = false;
let open = false;

for (let index = 0; index < argv.length; index += 1) {
  const arg = argv[index];
  if (arg === '--help' || arg === '-h') {
    console.log(usage());
    process.exit(0);
  }
  if (arg === '--rebuild') {
    rebuild = true;
    continue;
  }
  if (arg === '--open') {
    open = true;
    continue;
  }
  if (arg === '--port') {
    const value = argv[index + 1];
    index += 1;
    port = Number(value);
    if (!Number.isInteger(port) || port < 1 || port > 65535) fail(`无效端口：${value ?? '(缺少值)'}`);
    continue;
  }
  if (arg.startsWith('--')) fail(`不支持的参数：${arg}\n\n${usage()}`);
  if (ref) fail(`只能指定一个标签 / 分支 / 提交，收到额外参数：${arg}`);
  ref = arg;
}

if (!ref) fail(`请指定要预览的标签 / 分支 / 提交。\n\n${usage()}`);

function git(args, options = {}) {
  return execFileSync('git', ['-C', ROOT, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    ...options,
  }).trimEnd();
}

function tryGit(args) {
  try {
    return git(args);
  } catch {
    return '';
  }
}

function availableRefs() {
  const branches = tryGit(['for-each-ref', '--format=%(refname:short)', 'refs/heads']).split(/\r?\n/).filter(Boolean);
  const tags = tryGit(['for-each-ref', '--format=%(refname:short)', 'refs/tags']).split(/\r?\n/).filter(Boolean);
  return [
    branches.length ? `本地分支：${branches.join('、')}` : '',
    tags.length ? `版本标签：${tags.join('、')}` : '',
    '提交：任意提交哈希（可用 git log --oneline 查看）',
  ]
    .filter(Boolean)
    .join('\n');
}

const targetHash = tryGit(['rev-parse', '--verify', `${ref}^{commit}`]);
if (!targetHash) {
  fail(`找不到版本引用「${ref}」。\n${availableRefs()}`);
}

const safeName =
  ref
    .replace(/^refs\/(heads|tags)\//, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'version';
const worktreePath = path.join(ROOT, '.versions', safeName);
const relativeWorktree = path.relative(ROOT, worktreePath).split(path.sep).join('/');

function isPortFree(candidate) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.listen(candidate, '127.0.0.1', () => server.close(() => resolve(true)));
  });
}

if (fs.existsSync(worktreePath)) {
  const existingHead = tryGit(['-C', worktreePath, 'rev-parse', 'HEAD']);
  if (!existingHead) {
    fail(`${relativeWorktree} 已存在但不是可用的 Git worktree。请先检查 / 删除这个目录后重试。`);
  }
  if (existingHead !== targetHash) {
    fail(
      [
        `${relativeWorktree} 已存在，但指向 ${existingHead.slice(0, 7)}，不是目标 ${targetHash.slice(0, 7)}。`,
        '预览工作区不会被自动重置；确认没有需要保留的修改后，可执行：',
        `  git worktree remove --force ${relativeWorktree}`,
        '然后重新运行本命令（也可以使用另一个标签或端口来保留旧预览）。',
      ].join('\n'),
    );
  }
  console.log(`[preview:version] 复用已有预览工作区：${relativeWorktree}（${targetHash.slice(0, 7)}）`);
} else {
  console.log(`[preview:version] 创建独立预览工作区：${relativeWorktree}（${ref} → ${targetHash.slice(0, 7)}）`);
  const result = spawnSync('git', ['-C', ROOT, 'worktree', 'add', '--detach', worktreePath, targetHash], {
    stdio: 'inherit',
  });
  if (result.status !== 0) fail('git worktree add 失败，请检查上面的错误信息。');
}

const free = await isPortFree(port);
if (!free) {
  fail(
    [
      `端口 ${port} 已被占用。`,
      '请换一个端口，例如 --port 4175；当前版本可以继续使用 npm run preview -- --port 4173。',
    ].join('\n'),
  );
}

function runNpm(args, cwd) {
  const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const result = spawnSync(npmCommand, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, npm_config_audit: 'false', npm_config_fund: 'false' },
  });
  if (result.error) fail(`执行 npm ${args.join(' ')} 失败：${result.error.message}`);
  if (result.status !== 0) fail(`npm ${args.join(' ')} 失败（退出码 ${result.status ?? '未知'}）。`);
}

if (!fs.existsSync(path.join(worktreePath, 'node_modules'))) {
  console.log('[preview:version] 该版本还没有依赖，正在执行 npm ci（首次可能需要联网）…');
  runNpm(['ci', '--no-audit', '--no-fund'], worktreePath);
}
const distIndex = path.join(worktreePath, 'dist', 'index.html');
if (rebuild || !fs.existsSync(distIndex)) {
  console.log(`[preview:version] 正在构建 ${ref}…`);
  runNpm(['run', 'build'], worktreePath);
} else {
  console.log('[preview:version] 复用已有构建（需要强制重建时加 --rebuild）。');
}
if (!fs.existsSync(distIndex)) fail('构建完成后仍找不到 dist/index.html，请检查该版本的构建脚本。');

console.log('');
console.log(`  旧版本预览：http://127.0.0.1:${port}/  （${ref}）`);
console.log('  新版本预览：在仓库根目录另开终端运行 npm run preview -- --port 4173');
console.log('  两个地址端口不同，属于不同 origin；IndexedDB / localStorage 相互隔离。');
console.log('  当前工作区和 main 分支不会被这个命令修改。按 Ctrl+C 停止服务。');
console.log('');

const serveScript = path.join(worktreePath, 'scripts', 'serve.mjs');
if (!fs.existsSync(serveScript)) fail('该版本没有 scripts/serve.mjs，无法启动本地预览。');
const serveArgs = ['--port', String(port), open ? '--open' : '--no-open'];
const result = spawnSync(process.execPath, [serveScript, ...serveArgs], {
  cwd: worktreePath,
  stdio: 'inherit',
  env: { ...process.env },
});
process.exit(result.status ?? 0);
