import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = [
  'README.md', 'CHANGELOG.md',
  ...fs.readdirSync(path.join(root, 'docs')).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`),
];

function anchorsOf(md) {
  const out = new Set();
  const lines = md.split(/\r?\n/);
  let inCode = false;
  for (const line of lines) {
    if (/^```/.test(line.trim())) { inCode = !inCode; continue; }
    if (inCode) continue;
    const htmlAnchor = /<a\s+id="([^"]+)"/.exec(line);
    if (htmlAnchor) out.add(decodeURIComponent(htmlAnchor[1]).toLowerCase());
    const m = /^(#{1,6})\s+(.*)$/.exec(line);
    if (!m) continue;
    let title = m[2].trim()
      .replace(/`([^`]*)`/g, '$1')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[：:。，、；！？…（）()《》〈〉「」『』“”‘’"'!?.,;]/g, '')
      .replace(/\s+/g, '-')
      .toLowerCase();
    out.add(title);
  }
  return out;
}

let bad = 0;
for (const rel of files) {
  const full = path.join(root, rel);
  const md = fs.readFileSync(full, 'utf8');
  if (md.includes('*** End Patch')) { console.log(`${rel}: stray End Patch marker`); bad++; }
  if (/^\+/m.test(md)) { console.log(`${rel}: line starts with +`); bad++; }
  const linkRe = /\[[^\]]*\]\((<[^>]+>|[^)]+)\)/g;
  let m;
  while ((m = linkRe.exec(md))) {
    let target = m[1].trim();
    if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1);
    if (/^(https?:|mailto:|data:)/.test(target)) continue;
    if (!target || target === '#') continue;
    const [p, anchorRaw] = target.split('#');
    const anchor = anchorRaw ? decodeURIComponent(anchorRaw) : '';
    const base = rel.startsWith('docs/') ? path.join(root, 'docs') : root;
    const targetPath = p ? path.resolve(base, p) : full;
    if (!fs.existsSync(targetPath)) {
      console.log(`${rel}: missing link target ${target}`);
      bad++;
      continue;
    }
    if (anchor && targetPath.endsWith('.md')) {
      const anchors = anchorsOf(fs.readFileSync(targetPath, 'utf8'));
      const decoded = anchor.toLowerCase();
      if (!anchors.has(decoded)) {
        console.log(`${rel}: missing anchor #${anchor} in ${path.relative(root, targetPath)}`);
        bad++;
      }
    }
  }
}
console.log(`doc check: ${bad} problem(s) across ${files.length} files`);
