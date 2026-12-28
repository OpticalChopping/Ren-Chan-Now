#!/usr/bin/env node
/* ------------------------------------------------------------------------------------------------
 * Generate vector topology diagrams from the local Git repository.
 *
 * Usage:
 *   npm run graph:versions
 *   node scripts/generate-version-graph.mjs [--repo <git-repo>] [--out <dir>]
 *
 * Outputs (default: docs/version-graphs/):
 *   - version-topology.svg: tags + branch tips, compressed to nearest release / branch ancestors
 *   - commit-topology.svg: every commit reachable from local branches / tags
 *
 * This is an explicit, manual visualization helper. It never creates tags, commits or pushes.
 * Remote-tracking refs are intentionally not drawn; the graph reflects the local clone.
 * ---------------------------------------------------------------------------------------------- */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO = path.resolve(SCRIPT_DIR, '..');
const argv = process.argv.slice(2);

if (argv.includes('--help') || argv.includes('-h')) {
  console.log(
    [
      'Usage: npm run graph:versions [-- --repo <path> --out <dir>]',
      '',
      'Generates docs/version-graphs/version-topology.svg and commit-topology.svg.',
      'Only local branches and tags are included; tags and branches must already exist.',
    ].join('\n'),
  );
  process.exit(0);
}

function option(name, fallback) {
  const index = argv.indexOf(name);
  return index >= 0 && argv[index + 1] ? argv[index + 1] : fallback;
}

const REPO = path.resolve(option('--repo', DEFAULT_REPO));
const OUT_ARG = option('--out', null);
const OUT_DIR = OUT_ARG ? path.resolve(process.cwd(), OUT_ARG) : path.join(REPO, 'docs', 'version-graphs');
const FONT = `"Segoe UI", "Microsoft YaHei", "Noto Sans SC", sans-serif`;
const MONO = `"Cascadia Mono", Consolas, "Courier New", monospace`;
const PALETTE = ['#d65f3f', '#1d7f9b', '#6a57b5', '#2e8a63', '#c14c70', '#aa741c', '#5c6bc0', '#00897b', '#ad5bc4', '#7c6f64'];

function git(args) {
  return execFileSync('git', ['-C', REPO, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  }).trimEnd();
}

function tryGit(args) {
  try {
    return git(args);
  } catch {
    return '';
  }
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function truncate(value, max) {
  const chars = Array.from(String(value));
  return chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : chars.join('');
}

function shortHash(hash) {
  return hash.slice(0, 7);
}

function naturalCompare(a, b) {
  return a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });
}

function listRefs(prefix) {
  return git(['for-each-ref', '--format=%(refname)', prefix])
    .split(/\r?\n/)
    .filter(Boolean);
}

function resolveCommit(ref) {
  const hash = tryGit(['rev-parse', '--verify', `${ref}^{commit}`]);
  return hash || null;
}

function labelsFor(labels, hash) {
  return labels.get(hash) ?? [];
}

function labelSummary(labels, headBranch, headHash, hash) {
  const branches = labels.filter((item) => item.kind === 'branch').map((item) => item.name).sort(naturalCompare);
  const tags = labels.filter((item) => item.kind === 'tag').map((item) => item.name).sort(naturalCompare);
  const detachedHead = labels.some((item) => item.kind === 'head') || (!headBranch && hash === headHash);
  return { branches, tags, detachedHead };
}

function addLabel(labels, hash, kind, name) {
  if (!labels.has(hash)) labels.set(hash, []);
  labels.get(hash).push({ kind, name });
}

function loadRepository() {
  const headHash = tryGit(['rev-parse', '--verify', 'HEAD']);
  if (!headHash) throw new Error('当前仓库还没有提交，无法生成版本拓扑。');
  const headBranch = tryGit(['symbolic-ref', '--quiet', '--short', 'HEAD']) || null;
  const labels = new Map();
  const refs = [];

  for (const fullRef of listRefs('refs/heads')) {
    const hash = resolveCommit(fullRef);
    if (!hash) continue;
    const name = fullRef.replace(/^refs\/heads\//, '');
    addLabel(labels, hash, 'branch', name);
    refs.push(hash);
  }
  for (const fullRef of listRefs('refs/tags')) {
    const hash = resolveCommit(fullRef);
    if (!hash) continue;
    const name = fullRef.replace(/^refs\/tags\//, '');
    addLabel(labels, hash, 'tag', name);
    refs.push(hash);
  }
  if (!headBranch) addLabel(labels, headHash, 'head', 'HEAD');
  refs.push(headHash);

  const revisions = [...new Set(refs)];
  const log = git([
    'log',
    '--topo-order',
    '--date=short',
    '--pretty=format:%H%x1f%P%x1f%ad%x1f%s',
    ...revisions,
  ]);
  const commits = log
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line, index) => {
      const [hash, parentsRaw, date, ...subjectParts] = line.split('\x1f');
      return {
        hash,
        parents: parentsRaw ? parentsRaw.split(' ').filter(Boolean) : [],
        date,
        subject: subjectParts.join('\x1f'),
        index,
        lane: 0,
      };
    });
  return { headHash, headBranch, labels, commits };
}

function assignLanes(commits) {
  const active = [];
  let maxLane = 0;

  function takeFree(start = 0) {
    let index = Math.max(0, start);
    while (index < active.length && active[index] != null) index += 1;
    return index;
  }

  for (const commit of commits) {
    let lane = active.indexOf(commit.hash);
    if (lane >= 0) {
      for (let i = 0; i < active.length; i += 1) {
        if (i !== lane && active[i] === commit.hash) active[i] = null;
      }
    } else {
      lane = takeFree(0);
    }
    commit.lane = lane;
    maxLane = Math.max(maxLane, lane);

    if (commit.parents.length === 0) {
      active[lane] = null;
    } else {
      active[lane] = commit.parents[0];
      for (let parentIndex = 1; parentIndex < commit.parents.length; parentIndex += 1) {
        const parent = commit.parents[parentIndex];
        if (active.includes(parent)) continue;
        const extraLane = takeFree(lane + 1);
        active[extraLane] = parent;
        maxLane = Math.max(maxLane, extraLane);
      }
    }
    while (active.length > 0 && active[active.length - 1] == null) active.pop();
  }
  return maxLane;
}

/**
 * Build the compressed release / branch topology.
 * A node is a commit that carries at least one local branch, tag or detached HEAD.
 * Edges point from a newer landmark to every nearest landmark ancestor.
 */
function buildVersionGraph(commits, labels, maxLane) {
  const byHash = new Map(commits.map((commit) => [commit.hash, commit]));
  const landmarkHashes = new Set();
  for (const commit of commits) {
    if (labels.has(commit.hash)) landmarkHashes.add(commit.hash);
  }
  if (landmarkHashes.size === 0) {
    landmarkHashes.add(commits[0].hash);
  }

  const landmarks = commits.filter((commit) => landmarkHashes.has(commit.hash));
  const originalLanes = [...new Set(landmarks.map((commit) => commit.lane))].sort((a, b) => a - b);
  const laneMap = new Map(originalLanes.map((lane, index) => [lane, index]));
  const nodes = landmarks.map((commit, index) => ({
    ...commit,
    index,
    lane: laneMap.get(commit.lane) ?? 0,
    labels: labelsFor(labels, commit.hash),
  }));
  const nodeByHash = new Map(nodes.map((node) => [node.hash, node]));

  const edges = [];
  for (const node of nodes) {
    const found = new Set();
    const queue = [...node.parents];
    const seen = new Set();
    while (queue.length > 0) {
      const hash = queue.shift();
      if (seen.has(hash)) continue;
      seen.add(hash);
      if (landmarkHashes.has(hash)) {
        found.add(hash);
        continue;
      }
      const parent = byHash.get(hash);
      if (parent) queue.push(...parent.parents);
    }
    for (const ancestorHash of found) {
      const ancestor = nodeByHash.get(ancestorHash);
      if (ancestor && ancestor.hash !== node.hash) edges.push({ from: node, to: ancestor });
    }
  }

  const usedLanes = nodes.map((node) => node.lane);
  const compactLaneCount = Math.max(0, Math.max(...usedLanes, 0));
  return { nodes, edges, maxLane: compactLaneCount };
}

function buildCommitGraph(commits, maxLane, labels) {
  const byHash = new Map(commits.map((commit) => [commit.hash, commit]));
  const edges = [];
  for (const commit of commits) {
    for (const parentHash of commit.parents) {
      const parent = byHash.get(parentHash);
      if (parent) edges.push({ from: commit, to: parent });
    }
  }
  return {
    nodes: commits.map((commit) => ({ ...commit, labels: labelsFor(labels, commit.hash) })),
    edges,
    maxLane,
  };
}

function refSpans(labels, headBranch, headHash, hash) {
  const summary = labelSummary(labels, headBranch, headHash, hash);
  const spans = [];
  for (const name of summary.branches) {
    const isHead = name === headBranch;
    spans.push(`<tspan class="ref branch">[${escapeXml(name)}]</tspan>${isHead ? '<tspan class="head"> (HEAD)</tspan>' : ''}`);
  }
  for (const name of summary.tags) {
    spans.push(`<tspan class="ref tag">[${escapeXml(name)}]</tspan>`);
  }
  if (summary.detachedHead) spans.push('<tspan class="ref head">[HEAD]</tspan>');
  return spans.join('<tspan class="sep"> </tspan>');
}

function renderGraph(options) {
  const { mode, title, subtitle, nodes, edges, maxLane, labels, headBranch, headHash } = options;
  const isVersion = mode === 'version';
  const rowHeight = isVersion ? 66 : 29;
  const headerHeight = 102;
  const footerHeight = 44;
  const graphLeft = 38;
  const laneWidth = isVersion ? 34 : 26;
  const nodeRadius = isVersion ? 8.5 : 4.8;
  const labelX = graphLeft + (maxLane + 1) * laneWidth + (isVersion ? 18 : 20);
  const width = Math.max(isVersion ? 1360 : 1440, Math.ceil(labelX + 860));
  const height = headerHeight + nodes.length * rowHeight + footerHeight;
  const yOf = (node) => headerHeight + node.index * rowHeight + rowHeight / 2;
  const xOf = (node) => graphLeft + node.lane * laneWidth;
  const palette = (lane) => PALETTE[((lane % PALETTE.length) + PALETTE.length) % PALETTE.length];

  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="graph-title graph-desc">`,
  );
  parts.push(`<title id="graph-title">${escapeXml(title)}</title>`);
  parts.push(`<desc id="graph-desc">${escapeXml(subtitle)}</desc>`);
  parts.push(`<style>
    text { font-family: ${FONT}; fill: #2b251e; }
    .title { font-size: 24px; font-weight: 700; letter-spacing: -0.02em; }
    .subtitle { fill: #7c7264; font-size: 12.5px; }
    .legend { font-size: 11px; fill: #4b4338; }
    .legend .muted { fill: #7c7264; }
    .col { fill: #9c9182; font-size: 10.5px; font-weight: 700; letter-spacing: 0.06em; }
    .row-label { font-size: 12px; }
    .version-refs { font-size: 15px; font-weight: 600; }
    .version-detail { font-size: 11.5px; }
    .ref { font-weight: 700; }
    .branch { fill: #1e6f9f; }
    .tag { fill: #a45a00; }
    .head { fill: #1f7a55; }
    .sep, .muted { fill: #8b8173; }
    .hash { font-family: ${MONO}; font-size: 10.5px; fill: #8b8173; }
    .subject { fill: #2b251e; }
    .footer { fill: #8b8173; font-size: 11px; }
    .count { fill: #7c7264; font-size: 11px; }
  </style>`);
  parts.push(`<rect width="${width}" height="${height}" fill="#fffdf8"/>`);
  parts.push(`<text class="title" x="28" y="36">${escapeXml(title)}</text>`);
  parts.push(`<text class="subtitle" x="28" y="59">${escapeXml(subtitle)}</text>`);
  parts.push(
    `<text class="legend" x="${width - 28}" y="35" text-anchor="end"><tspan fill="#1e6f9f">分支</tspan> · <tspan fill="#a45a00">版本标签</tspan> · <tspan fill="#1f7a55">HEAD 标记</tspan></text>`,
  );
  parts.push(`<text class="legend muted" x="${width - 28}" y="54" text-anchor="end">节点颜色按轨道区分 · 上 → 较新 · 下 → 较旧</text>`);
  parts.push(`<line x1="28" y1="78" x2="${width - 28}" y2="78" stroke="#e8e0d3"/>`);
  parts.push(`<text class="col" x="${graphLeft}" y="${headerHeight - 14}">拓扑</text>`);
  parts.push(`<text class="col" x="${labelX}" y="${headerHeight - 14}">${isVersion ? '版本 / 分支（最近版本节点）' : '提交 / 分支 / 标签'}</text>`);

  parts.push(`<defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#8b8173"/></marker></defs>`);

  for (const edge of edges) {
    const x1 = xOf(edge.from);
    const y1 = yOf(edge.from);
    const x2 = xOf(edge.to);
    const y2 = yOf(edge.to);
    const mid = (y1 + y2) / 2;
    parts.push(
      `<path d="M ${x1} ${y1} C ${x1} ${mid}, ${x2} ${mid}, ${x2} ${y2}" fill="none" stroke="${palette(edge.from.lane)}" stroke-width="${isVersion ? 2.2 : 1.7}" stroke-linecap="round" opacity="${isVersion ? 0.72 : 0.58}"${isVersion ? ' marker-end="url(#arrow)"' : ''}/>`,
    );
  }

  for (const node of nodes) {
    const x = xOf(node);
    const y = yOf(node);
    const tags = node.labels.filter((label) => label.kind === 'tag');
    if (tags.length > 0) {
      parts.push(`<circle cx="${x}" cy="${y}" r="${nodeRadius + 4.5}" fill="none" stroke="#c58a2c" stroke-width="1.5" opacity="0.85"/>`);
    }
    parts.push(`<circle cx="${x}" cy="${y}" r="${nodeRadius}" fill="${palette(node.lane)}" stroke="#fffdf8" stroke-width="2"/>`);
    const refs = refSpans(node.labels, headBranch, headHash, node.hash);
    if (isVersion) {
      parts.push(`<text class="version-refs" x="${labelX}" y="${y - 6}">${refs || '<tspan class="muted">（无标签）</tspan>'}</text>`);
      parts.push(
        `<text class="version-detail" x="${labelX}" y="${y + 14}"><tspan class="muted">${escapeXml(node.date)}</tspan><tspan class="muted"> · </tspan><tspan class="hash">${shortHash(node.hash)}</tspan><tspan class="muted"> · </tspan><tspan class="subject">${escapeXml(truncate(node.subject, 78))}</tspan></text>`,
      );
    } else {
      const refsPart = refs ? `${refs}<tspan class="sep">  </tspan>` : '';
      parts.push(
        `<text class="row-label" x="${labelX}" y="${y + 4}">${refsPart}<tspan class="muted">${escapeXml(node.date)}</tspan><tspan class="sep"> · </tspan><tspan class="hash">${shortHash(node.hash)}</tspan><tspan class="sep"> · </tspan><tspan class="subject">${escapeXml(truncate(node.subject, 92))}</tspan></text>`,
      );
    }
  }

  const footer = isVersion
    ? '节点 = 本地分支 / 标签或分离 HEAD；连线 = 最近的版本祖先（向下指向更旧版本）。完整历史见 commit-topology.svg。'
    : '节点 = 提交；连线 = 父提交（向下指向更旧提交）。仅包含本地分支与标签可达的提交，不绘制远程跟踪分支。';
  parts.push(`<text class="footer" x="28" y="${height - 17}">${escapeXml(footer)}</text>`);
  parts.push(`<text class="footer" x="${width - 28}" y="${height - 17}" text-anchor="end">npm run graph:versions · 本地 Git 历史</text>`);
  parts.push('</svg>');
  return `${parts.join('\n')}\n`;
}

function main() {
  try {
    git(['rev-parse', '--git-dir']);
  } catch {
    console.error(`[version-graph] 不是 Git 仓库：${REPO}`);
    process.exit(1);
  }

  let repository;
  try {
    repository = loadRepository();
  } catch (error) {
    console.error(`[version-graph] ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }

  const { commits, labels, headHash, headBranch } = repository;
  const maxLane = assignLanes(commits);
  const versionGraph = buildVersionGraph(commits, labels, maxLane);
  const commitGraph = buildCommitGraph(commits, maxLane, labels);
  const tagCount = [...labels.values()].reduce((sum, items) => sum + items.filter((item) => item.kind === 'tag').length, 0);
  const branchCount = [...labels.values()].reduce((sum, items) => sum + items.filter((item) => item.kind === 'branch').length, 0);
  const basis = `${shortHash(headHash)}${headBranch ? ` · ${headBranch}` : ''}`;
  const stats = `${commits.length} 个提交 · ${branchCount} 个本地分支 · ${tagCount} 个标签 · 生成基准 ${basis}`;

  const files = [
    {
      path: path.join(OUT_DIR, 'version-topology.svg'),
      content: renderGraph({
        mode: 'version',
        title: 'StageLab · 版本 / 分支拓扑',
        subtitle: `${stats}　|　仅显示本地标签、分支尖端与分离 HEAD；连线 = 最近版本祖先。`,
        nodes: versionGraph.nodes,
        edges: versionGraph.edges,
        maxLane: versionGraph.maxLane,
        labels,
        headBranch,
        headHash,
      }),
    },
    {
      path: path.join(OUT_DIR, 'commit-topology.svg'),
      content: renderGraph({
        mode: 'commit',
        title: 'StageLab · 完整提交拓扑',
        subtitle: `${stats}　|　本地分支与标签可达的全部提交；不包含远程跟踪分支。`,
        nodes: commitGraph.nodes,
        edges: commitGraph.edges,
        maxLane: commitGraph.maxLane,
        labels,
        headBranch,
        headHash,
      }),
    },
  ];

  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const file of files) {
    fs.writeFileSync(file.path, file.content, 'utf8');
  }
  console.log(`[version-graph] 已生成 ${commits.length} 个提交 / ${branchCount} 个分支 / ${tagCount} 个标签的拓扑图：`);
  for (const file of files) console.log(`  - ${path.relative(process.cwd(), file.path).split(path.sep).join('/') || file.path}`);
  console.log('[version-graph] 修改标签或分支后请重新运行 npm run graph:versions，并提交 docs/version-graphs/ 下的 SVG。');
}

main();
