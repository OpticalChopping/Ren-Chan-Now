/* ================================================================================================
 * 墨稿 · StageLab Writer
 * A tiny mobile-first manuscript app. Data stays in this browser's localStorage, or in the
 * Android APK's private SharedPreferences via window.StageWriter; the only network operation is
 * loading the app shell itself. Export .stagewriter.json to import into
 * Ren'Py StageLab.
 * ============================================================================================== */

const STORAGE_KEY = 'stagelab-writer.v1';
const APP_VERSION = '1.0.1';
const SAVE_DELAY = 360;

const SAMPLE_SCRIPT_TEXT = `// 示例：点击右上角「?」可查看简写剧本格式
【场景】雨夜便利店
旁白：雨声密密地落在玻璃上，便利店的灯是整条街上唯一亮着的东西。
店员：欢迎光临……啊，是你啊。
我：伞落在教室了，借我躲一会儿雨。
【选项】要怎么做？
- 先买一杯热咖啡 -> 收银台前
- 把湿透的围巾递给她
【场景】收银台前
店员：热咖啡……小心烫。
我：谢谢。今天的雨，好像没有要停的意思。`;

const SAMPLE_NOTES = [
  '雨夜 + 便利店 + 一把忘在教室的伞。这个画面很适合当作开场。',
  '店员的名字还没想好，先叫「店员」；也许可以让她和主角在以前的雨天见过。',
];

const HELP_EXAMPLE = `【场景】黄昏教室
旁白：放学后的教室，夕阳把黑板照得发亮。
明里：喂——发什么呆呢？
我：啊，没什么。

【选项】要怎么做？
- 和明里一起上天台 -> 天台的月光
- 去旧校舍找雫

【场景】天台的月光
明里：……你来了。`;

const ICONS = {
  scripts:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>',
  notes:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2Z"/></svg>',
  export:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>',
};

const app = document.getElementById('app');
const toastEl = document.getElementById('toast');
// Present only inside the bundled Android APK (see android/src/.../WriterBridge.java).
const nativeBridge = window.StageWriter || null;

let state = loadState();
let deferredPrompt = null;
let installed =
  !!nativeBridge ||
  (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
  window.navigator.standalone === true;
let saveTimer = null;
let currentSaveStatus = 'saved';
let bootNotice = '';
let helpKeyHandler = null;
let toastTimer = null;

// ------------------------------------------------------------------------------------------------ utilities
function uid(prefix = 'id') {
  const random =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

function nowIso() {
  return new Date().toISOString();
}

function asText(value) {
  return typeof value === 'string' ? value : '';
}

function asIso(value) {
  if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) return value;
  return nowIso();
}

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeFileName(name) {
  return (
    String(name || 'writer')
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '_')
      .replace(/\s+/g, '_')
      .slice(0, 50) || 'writer'
  );
}

function stripFormatting(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/【[^】]*】/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function wordCount(text) {
  return String(text || '').replace(/\s/g, '').length;
}

function sceneCount(text) {
  const raw = String(text || '');
  const matches = raw.match(/^\s*(?:【场景】|【场景[:：]|\[场景\])/gm);
  if (matches && matches.length) return matches.length;
  return raw.trim() ? 1 : 0;
}

function readingMinutes(text) {
  const count = wordCount(text);
  return Math.max(1, Math.ceil(count / 320));
}

function fmtRelative(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayDiff = Math.round((startOfToday - startOfDate) / 86400000);
  const hm = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  if (dayDiff <= 0) return `今天 ${hm}`;
  if (dayDiff === 1) return `昨天 ${hm}`;
  if (dayDiff < 7) return `${dayDiff} 天前`;
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

function excerptOf(text, length = 90) {
  const clean = stripFormatting(text);
  if (!clean) return '还没有正文，写下第一句吧。';
  return clean.length > length ? `${clean.slice(0, length)}…` : clean;
}

// ------------------------------------------------------------------------------------------------ data
function createScript(project, title = '未命名手稿', text = '') {
  const now = nowIso();
  return {
    id: uid('s'),
    title: uniqueScriptTitle(project, title),
    text,
    createdAt: now,
    updatedAt: now,
  };
}

function uniqueScriptTitle(project, base) {
  const wanted = String(base || '未命名手稿').trim() || '未命名手稿';
  const taken = new Set(project.scripts.map((s) => s.title));
  if (!taken.has(wanted)) return wanted;
  let index = 2;
  while (taken.has(`${wanted} ${index}`)) index += 1;
  return `${wanted} ${index}`;
}

function createProject(name = '未命名手稿', withTemplate = false) {
  const now = nowIso();
  const project = {
    id: uid('p'),
    name: String(name || '未命名手稿').trim() || '未命名手稿',
    author: '',
    createdAt: now,
    updatedAt: now,
    scripts: [],
    notes: [],
  };
  if (withTemplate) {
    project.scripts.push({
      id: uid('s'),
      title: '雨夜便利店',
      text: SAMPLE_SCRIPT_TEXT,
      createdAt: now,
      updatedAt: now,
    });
  }
  return project;
}

function createSampleProject() {
  const now = nowIso();
  const project = createProject('雨夜便利店 · 示例');
  project.scripts.push({
    id: uid('s'),
    title: '雨夜便利店',
    text: SAMPLE_SCRIPT_TEXT,
    createdAt: now,
    updatedAt: now,
  });
  project.notes = SAMPLE_NOTES.map((text, index) => ({
    id: uid('n'),
    text,
    createdAt: new Date(Date.now() - (index + 1) * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - (index + 1) * 3600 * 1000).toISOString(),
  }));
  return project;
}

function seedState() {
  const project = createSampleProject();
  return { version: 1, currentProjectId: project.id, projects: [project] };
}

function normalizeProject(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const scripts = Array.isArray(raw.scripts)
    ? raw.scripts
        .filter((s) => s && typeof s === 'object')
        .map((s, index) => ({
          id: asText(s.id) || uid('s'),
          title: asText(s.title).trim() || `手稿 ${index + 1}`,
          text: asText(s.text),
          createdAt: asIso(s.createdAt),
          updatedAt: asIso(s.updatedAt),
        }))
    : [];
  const notes = Array.isArray(raw.notes)
    ? raw.notes
        .filter((n) => n && typeof n === 'object' && asText(n.text).trim())
        .map((n) => ({
          id: asText(n.id) || uid('n'),
          text: asText(n.text),
          createdAt: asIso(n.createdAt),
          updatedAt: asIso(n.updatedAt),
        }))
    : [];
  return {
    id: asText(raw.id) || uid('p'),
    name: asText(raw.name).trim() || '未命名手稿',
    author: asText(raw.author),
    createdAt: asIso(raw.createdAt),
    updatedAt: asIso(raw.updatedAt),
    scripts,
    notes,
  };
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.projects)) return null;
  const projects = raw.projects.map(normalizeProject).filter(Boolean);
  const ids = new Set();
  for (const p of projects) {
    while (ids.has(p.id)) p.id = uid('p');
    ids.add(p.id);
    for (const s of p.scripts) {
      // keep ids unique within script list; not strictly required
      void s;
    }
  }
  const currentProjectId = asText(raw.currentProjectId);
  return {
    version: 1,
    currentProjectId: projects.some((p) => p.id === currentProjectId) ? currentProjectId : (projects[0] && projects[0].id) || null,
    projects,
  };
}

function loadState() {
  try {
    let raw = null;
    let migratedFromWeb = false;
    if (nativeBridge && typeof nativeBridge.loadData === 'function') {
      raw = nativeBridge.loadData();
      if (!raw) {
        // Migration path for data written by an earlier APK build into WebView localStorage.
        try {
          raw = window.localStorage.getItem(STORAGE_KEY);
          migratedFromWeb = !!raw;
        } catch (err) {
          raw = null;
        }
      }
    } else {
      raw = window.localStorage.getItem(STORAGE_KEY);
    }
    if (!raw) return seedState();
    const parsed = JSON.parse(raw);
    const normalized = normalizeState(parsed);
    if (!normalized) throw new Error('invalid state');
    if (migratedFromWeb && typeof nativeBridge.saveData === 'function') {
      try {
        nativeBridge.saveData(JSON.stringify(normalized));
      } catch (err) {
        /* keep using the migrated data; next save will retry writing native storage */
      }
    }
    return normalized;
  } catch {
    bootNotice = '无法读取本机手稿，已载入示例手稿；请检查设备存储设置。';
    return seedState();
  }
}

function persistNow(options = {}) {
  if (saveTimer) {
    window.clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    const serialized = JSON.stringify(state);
    if (nativeBridge && typeof nativeBridge.saveData === 'function') {
      // APK: app-private SharedPreferences, independent of WebView origin / localStorage behavior.
      const saved = nativeBridge.saveData(serialized);
      if (saved === false) throw new Error('native save failed');
    } else {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    }
    currentSaveStatus = 'saved';
    setSaveStatus('saved');
    return true;
  } catch {
    currentSaveStatus = 'error';
    setSaveStatus('error');
    if (!options.silent) {
      showToast('保存失败：本机存储不可用或空间不足。请先导出备份，再清理存储。', 'error');
    }
    return false;
  }
}

function scheduleSave() {
  currentSaveStatus = 'saving';
  setSaveStatus('saving');
  if (saveTimer) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveTimer = null;
    persistNow();
  }, SAVE_DELAY);
}

function setSaveStatus(status) {
  currentSaveStatus = status;
  if (status === 'saved' && saveTimer) return;
  for (const el of document.querySelectorAll('[data-save-state]')) {
    el.textContent = status === 'saving' ? '保存中…' : status === 'error' ? '保存失败' : '已保存';
    el.classList.toggle('is-saving', status === 'saving');
    el.classList.toggle('is-error', status === 'error');
  }
}

// ------------------------------------------------------------------------------------------------ routes
function parseRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash) return { view: 'home' };
  const parts = hash
    .split('/')
    .filter(Boolean)
    .map((p) => {
      try {
        return decodeURIComponent(p);
      } catch {
        return p;
      }
    });
  if (parts[0] === 'p' && parts[1]) {
    if (parts[2] === 'script' && parts[3]) {
      return { view: 'editor', projectId: parts[1], scriptId: parts[3], tab: 'scripts' };
    }
    const tab = ['scripts', 'notes', 'export'].includes(parts[2]) ? parts[2] : 'scripts';
    return { view: 'project', projectId: parts[1], tab };
  }
  return { view: 'home' };
}

function projectHash(projectId, tab = 'scripts') {
  return `#/p/${encodeURIComponent(projectId)}/${tab}`;
}

function scriptHash(projectId, scriptId) {
  return `#/p/${encodeURIComponent(projectId)}/script/${encodeURIComponent(scriptId)}`;
}

function routeTo(hash, options = {}) {
  if (window.location.hash === hash) {
    render({ keepScroll: options.keepScroll });
  } else {
    window.location.hash = hash;
  }
}

function replaceRoute(hash) {
  window.history.replaceState(null, '', hash);
}

function currentProject() {
  const route = parseRoute();
  if (route.view === 'home') return null;
  return state.projects.find((p) => p.id === route.projectId) || null;
}

function touchProject(project) {
  project.updatedAt = nowIso();
}

// ------------------------------------------------------------------------------------------------ toast & install
function showToast(message, tone = '') {
  if (!toastEl) return;
  if (toastTimer) window.clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.className = `toast${tone ? ` is-${tone}` : ''}`;
  toastEl.hidden = false;
  toastTimer = window.setTimeout(() => {
    toastEl.hidden = true;
    toastTimer = null;
  }, 3400);
}

async function promptInstall() {
  if (nativeBridge) {
    showToast('你正在使用 Android 独立版「墨稿」。');
    return;
  }
  if (installed) {
    showToast('墨稿已经在独立窗口中运行。');
    return;
  }
  if (deferredPrompt) {
    try {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      deferredPrompt = null;
      if (choice && choice.outcome === 'accepted') showToast('已添加到主屏幕，下次可以从桌面直接打开。', 'success');
      else showToast('已取消安装；可随时再点「安装到主屏幕」。');
    } catch {
      showToast('安装提示不可用。请用浏览器菜单 → 添加到主屏幕。');
    }
    return;
  }
  showToast('用 Chrome 菜单 →「添加到主屏幕 / 安装应用」。离线安装需要通过 HTTPS 或 localhost 打开。');
}

// ------------------------------------------------------------------------------------------------ downloads / import
function downloadText(fileName, content, mime = 'application/json;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function utf8ToBase64(text) {
  const bytes = new TextEncoder().encode(String(text));
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

// Inside the Android APK, file output goes through the native bridge instead of <a download>.
// The bridge writes into Downloads or opens the system share sheet.
function saveNativeFile(fileName, content, mime) {
  if (!nativeBridge || typeof nativeBridge.saveFile !== 'function') return null;
  try {
    const message = nativeBridge.saveFile(fileName, mime, utf8ToBase64(content));
    if (typeof message === 'string' && message.indexOf('ERROR:') === 0) {
      return { ok: false, error: message.slice(6) };
    }
    return { ok: true, message: typeof message === 'string' && message ? message : '已保存' };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

function showNativeSaveResult(result) {
  if (result.ok) showToast(result.message || '已保存', 'success');
  else showToast(`保存失败：${result.error}`, 'error');
}

function buildStagewriterDraft(project) {
  return {
    format: 'stagelab-writer',
    version: 1,
    exportedAt: nowIso(),
    project: {
      name: project.name || '未命名手稿',
      author: project.author || undefined,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      scripts: project.scripts.map((s) => ({
        id: s.id,
        title: s.title || '未命名手稿',
        text: s.text,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
      })),
      notes: project.notes.map((n) => ({
        id: n.id,
        text: n.text,
        createdAt: n.createdAt,
        updatedAt: n.updatedAt,
      })),
    },
  };
}

function buildBackup() {
  return { format: 'stagelab-writer-backup', version: 1, exportedAt: nowIso(), data: state };
}

function exportDraft() {
  const project = currentProject();
  if (!project) return;
  if (!project.scripts.length) {
    showToast('这个手稿还没有剧本；先写一篇手稿，再导出给 StageLab。');
    return;
  }
  const draft = buildStagewriterDraft(project);
  const fileName = `${safeFileName(project.name)}.stagewriter.json`;
  const content = `${JSON.stringify(draft, null, 2)}\n`;
  const nativeResult = saveNativeFile(fileName, content, 'application/json');
  if (nativeResult) {
    showNativeSaveResult(nativeResult);
    return;
  }
  downloadText(fileName, content);
  showToast('已导出 .stagewriter.json；到 StageLab 的工程菜单里「导入写作 App 剧稿」。', 'success');
}

async function shareDraft() {
  const project = currentProject();
  if (!project) return;
  if (!project.scripts.length) {
    showToast('这个手稿还没有剧本可以分享。');
    return;
  }
  const draft = buildStagewriterDraft(project);
  const fileName = `${safeFileName(project.name)}.stagewriter.json`;
  if (nativeBridge && typeof nativeBridge.shareFile === 'function') {
    try {
      const result = nativeBridge.shareFile(fileName, 'application/json', utf8ToBase64(JSON.stringify(draft, null, 2)));
      if (typeof result === 'string' && result.indexOf('ERROR:') === 0) throw new Error(result.slice(6));
      showToast(typeof result === 'string' && result ? result : '已打开系统分享面板', 'success');
    } catch (err) {
      showToast(`分享失败：${err && err.message ? err.message : String(err)}`, 'error');
    }
    return;
  }
  try {
    const file = new File([JSON.stringify(draft, null, 2)], fileName, { type: 'application/json' });
    const canShareFiles = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
    if (canShareFiles && typeof navigator.share === 'function') {
      await navigator.share({ files: [file], title: `${project.name} · 墨稿`, text: '在 StageLab 的工程菜单里导入这份剧稿。' });
      showToast('已交给系统分享。');
      return;
    }
    if (typeof navigator.share === 'function') {
      await navigator.share({ title: `${project.name} · 墨稿`, text: `${project.name}\n\n请用「导出给 StageLab」下载 .stagewriter.json 文件。` });
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  showToast('当前浏览器不能分享文件；请用「导出给 StageLab」下载后再发送。');
}

async function handleRestoreFile(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const raw = JSON.parse(text);
    if (raw && raw.format === 'stagelab-writer-backup') {
      const normalized = normalizeState(raw.data);
      if (!normalized) throw new Error('备份文件内容不完整。');
      if (!window.confirm('导入备份会替换此设备上现有的全部手稿。继续吗？')) return;
      state = normalized;
      persistNow({ silent: true });
      routeTo('#/');
      showToast(`已恢复 ${state.projects.length} 个手稿。`, 'success');
      return;
    }
    if (raw && raw.format === 'stagelab-writer' && raw.project && Array.isArray(raw.project.scripts)) {
      const scripts = raw.project.scripts
        .filter((s) => s && typeof s === 'object' && typeof s.text === 'string')
        .map((s, index) => ({
          id: asText(s.id) || uid('s'),
          title: asText(s.title).trim() || `手稿 ${index + 1}`,
          text: asText(s.text),
          createdAt: asIso(s.createdAt),
          updatedAt: asIso(s.updatedAt),
        }));
      if (!scripts.length) throw new Error('这份文件里没有手稿。');
      const notes = Array.isArray(raw.project.notes)
        ? raw.project.notes
            .filter((n) => n && typeof n === 'object' && typeof n.text === 'string' && n.text.trim())
            .map((n) => ({
              id: asText(n.id) || uid('n'),
              text: asText(n.text),
              createdAt: asIso(n.createdAt),
              updatedAt: asIso(n.updatedAt),
            }))
        : [];
      const imported = normalizeProject({
        id: uid('p'),
        name: asText(raw.project.name).trim() || file.name.replace(/\.stagewriter\.json$|\.json$/i, '') || '导入的手稿',
        author: asText(raw.project.author),
        createdAt: nowIso(),
        updatedAt: nowIso(),
        scripts,
        notes,
      });
      state.projects.unshift(imported);
      state.currentProjectId = imported.id;
      persistNow({ silent: true });
      routeTo(projectHash(imported.id, 'scripts'));
      showToast(`已把「${imported.name}」导入本机。`, 'success');
      return;
    }
    throw new Error('无法识别的文件格式；请选择写作 App 导出的 .stagewriter.json 或备份 .json。');
  } catch (err) {
    showToast(`导入失败：${err instanceof Error ? err.message : String(err)}`, 'error');
  }
}

// ------------------------------------------------------------------------------------------------ actions
function getProjectAndRoute() {
  const route = parseRoute();
  const project = route.view === 'home' ? null : state.projects.find((p) => p.id === route.projectId) || null;
  return { route, project };
}

function openProject(projectId) {
  const project = state.projects.find((p) => p.id === projectId);
  if (!project) return;
  state.currentProjectId = project.id;
  persistNow({ silent: true });
  routeTo(projectHash(project.id, 'scripts'));
}

function addProject() {
  const project = createProject('未命名手稿');
  state.projects.unshift(project);
  state.currentProjectId = project.id;
  persistNow({ silent: true });
  routeTo(projectHash(project.id, 'scripts'));
}

function renameProject(projectId) {
  const project = state.projects.find((p) => p.id === projectId);
  if (!project) return;
  const next = window.prompt('手稿名称', project.name);
  if (next === null) return;
  const name = next.trim() || '未命名手稿';
  if (name === project.name) return;
  project.name = name.slice(0, 40);
  touchProject(project);
  persistNow({ silent: true });
  routeTo(window.location.hash, { keepScroll: true });
}

function deleteProject(projectId) {
  const project = state.projects.find((p) => p.id === projectId);
  if (!project) return;
  if (!window.confirm(`删除手稿「${project.name}」？其中的剧本与灵感也会一起删除，此操作不会进入回收站。`)) return;
  state.projects = state.projects.filter((p) => p.id !== projectId);
  if (state.currentProjectId === projectId) state.currentProjectId = (state.projects[0] && state.projects[0].id) || null;
  persistNow({ silent: true });
  const route = parseRoute();
  if (route.view !== 'home' && route.projectId === projectId) {
    routeTo('#/');
  } else {
    render({ keepScroll: true });
  }
  showToast('已删除手稿。');
}

function addScript(project) {
  const script = createScript(project);
  project.scripts.unshift(script);
  touchProject(project);
  persistNow({ silent: true });
  routeTo(scriptHash(project.id, script.id));
}

function deleteScript(project, scriptId) {
  const script = project.scripts.find((s) => s.id === scriptId);
  if (!script) return;
  if (!window.confirm(`删除手稿「${script.title || '未命名手稿'}」？`)) return;
  project.scripts = project.scripts.filter((s) => s.id !== scriptId);
  touchProject(project);
  persistNow({ silent: true });
  render({ keepScroll: true });
  showToast('已删除手稿。');
}

function addNote(project) {
  const input = document.getElementById('note-input');
  if (!input) return;
  const text = input.value.trim();
  if (!text) {
    showToast('先写点什么，再收进灵感箱。');
    input.focus();
    return;
  }
  const now = nowIso();
  project.notes.unshift({ id: uid('n'), text, createdAt: now, updatedAt: now });
  touchProject(project);
  input.value = '';
  persistNow({ silent: true });
  render({ keepScroll: true });
  const again = document.getElementById('note-input');
  if (again) again.focus();
  showToast('灵感已收好。', 'success');
}

function deleteNote(project, noteId) {
  if (!window.confirm('删除这条灵感便签？')) return;
  project.notes = project.notes.filter((n) => n.id !== noteId);
  touchProject(project);
  persistNow({ silent: true });
  render({ keepScroll: true });
}

function noteToScript(project, noteId) {
  const note = project.notes.find((n) => n.id === noteId);
  if (!note) return;
  const lines = note.text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const first = (lines[0] || '灵感手稿').replace(/^[#\s]+/, '').slice(0, 18) || '灵感手稿';
  const body = lines.map((line) => `旁白：${line}`).join('\n');
  const script = createScript(project, first, `【场景】${first}\n${body}\n`);
  project.scripts.unshift(script);
  touchProject(project);
  persistNow({ silent: true });
  routeTo(scriptHash(project.id, script.id));
  showToast('已把灵感写成新的一篇手稿。', 'success');
}

function updateProjectTitle(project, value) {
  const next = value.slice(0, 40);
  if (project.name === next) return;
  project.name = next;
  touchProject(project);
  scheduleSave();
}

function updateScriptTitle(project, script, value) {
  const next = value.slice(0, 60);
  if (script.title === next) return;
  script.title = next;
  script.updatedAt = nowIso();
  touchProject(project);
  scheduleSave();
}

function finalizeScriptTitle(project, script) {
  if (!script.title.trim()) {
    script.title = uniqueScriptTitle(project, '未命名手稿');
    const input = document.getElementById('script-title');
    if (input) input.value = script.title;
  }
  script.updatedAt = nowIso();
  touchProject(project);
  scheduleSave();
}

function finalizeProjectTitle(project) {
  if (!project.name.trim()) {
    project.name = '未命名手稿';
    const input = document.getElementById('project-title-input');
    if (input) input.value = project.name;
  }
  touchProject(project);
  scheduleSave();
}

function updateScriptBody(project, script, value) {
  if (script.text === value) return;
  script.text = value;
  script.updatedAt = nowIso();
  touchProject(project);
  scheduleSave();
  updateEditorStats(script);
}

function updateNoteBody(project, note, value) {
  if (note.text === value) return;
  note.text = value;
  note.updatedAt = nowIso();
  touchProject(project);
  scheduleSave();
}

// ------------------------------------------------------------------------------------------------ rendering
function render(options = {}) {
  const keepScroll = !!options.keepScroll;
  const scrollY = window.scrollY;
  let route = parseRoute();
  let project = route.view === 'home' ? null : state.projects.find((p) => p.id === route.projectId) || null;
  if (route.view !== 'home' && !project) {
    replaceRoute('#/');
    route = { view: 'home' };
  }
  let script = null;
  if (route.view === 'editor' && project) {
    script = project.scripts.find((s) => s.id === route.scriptId) || null;
    if (!script) {
      replaceRoute(projectHash(project.id, 'scripts'));
      route = { view: 'project', projectId: project.id, tab: 'scripts' };
    }
  }
  closeHelp();
  app.dataset.route = route.view;
  if (route.view === 'home') {
    app.innerHTML = renderHome();
    bindHome();
  } else if (route.view === 'project' && project) {
    app.innerHTML = renderProject(project, route.tab);
    bindProject(project, route.tab);
  } else if (route.view === 'editor' && project && script) {
    app.innerHTML = renderEditor(project, script);
    bindEditor(project, script);
  }
  setSaveStatus(currentSaveStatus === 'error' ? 'error' : saveTimer ? 'saving' : 'saved');
  if (keepScroll) window.scrollTo(0, scrollY);
  if (bootNotice) {
    const notice = bootNotice;
    bootNotice = '';
    showToast(notice, 'error');
  }
}

function renderHome() {
  const projectCount = state.projects.length;
  const cards = state.projects
    .map((project, index) => {
      const latest = project.scripts[0];
      const latestNote = project.notes[0];
      const summary = latest ? excerptOf(latest.text, 82) : latestNote ? latestNote.text.slice(0, 82) : '还没有手稿，写下第一句吧。';
      return `
      <article class="project-card">
        <button type="button" class="project-card-main" data-action="open-project" data-project-id="${esc(project.id)}" aria-label="打开手稿「${esc(project.name)}」">
          <span class="project-card-index">${String(index + 1).padStart(2, '0')}</span>
          <div class="project-card-body">
            <h3>${esc(project.name)}</h3>
            <p class="project-card-summary">${esc(summary)}</p>
            <div class="project-card-meta">
              <span>${project.scripts.length} 篇手稿</span>
              <span>${project.notes.length} 条灵感</span>
              <span>更新于 ${esc(fmtRelative(project.updatedAt))}</span>
            </div>
          </div>
          <span class="project-card-arrow" aria-hidden="true">→</span>
        </button>
        <div class="project-card-actions">
          <button type="button" class="mini-link" data-action="rename-project" data-project-id="${esc(project.id)}">重命名</button>
          <button type="button" class="mini-link is-danger" data-action="delete-project" data-project-id="${esc(project.id)}">删除</button>
        </div>
      </article>`;
    })
    .join('');
  return `
    <div class="app-shell home-shell">
      <header class="app-header">
        <div class="brand">
          <div class="brand-seal" aria-hidden="true">墨</div>
          <div>
            <div class="brand-name">墨稿<span>.</span></div>
            <div class="brand-sub">STAGELAB WRITER</div>
          </div>
        </div>
        <div class="header-actions">
          <button type="button" class="chip-btn" data-install ${installed ? 'hidden' : ''}>安装到主屏幕</button>
        </div>
      </header>
      <main class="home">
        <section class="home-hero">
          <div class="hero-stamp" aria-hidden="true"><b>灵感</b><span>即时落笔</span></div>
          <div class="eyebrow">INSPIRATION, KEPT.</div>
          <h1>把灵感留下来，<br /><em>再让它成为故事。</em></h1>
          <p>随手收下一句话、一个画面、一个名字；写成的简易剧本，可以一键导出到 Ren&apos;Py StageLab 编辑器，变成可继续编辑的舞台、对白与选项。</p>
          <div class="hero-actions">
            <button type="button" class="btn btn-primary" id="new-project-btn" data-action="new-project">＋ 新建手稿</button>
            <span class="hero-local">只保存在这台设备 · 离线可用</span>
          </div>
        </section>
        <section class="shelf" aria-label="我的手稿">
          <div class="section-head">
            <h2>我的手稿</h2>
            <span class="section-sub">${projectCount ? `${projectCount} 个写作项目` : '还没有写作项目'}</span>
          </div>
          ${projectCount ? `<div class="project-grid">${cards}</div>` : `
            <div class="empty-state">
              <div class="empty-glyph" aria-hidden="true">稿</div>
              <strong>还没有手稿</strong>
              <p>新建一个写作项目，先记下第一句灵感，或者直接开始写第一场戏。</p>
              <button type="button" class="btn btn-primary btn-sm" data-action="new-project">新建手稿</button>
              <button type="button" class="btn btn-soft btn-sm" data-action="load-sample">载入示例手稿</button>
            </div>`}
        </section>
        <footer class="home-foot">
          <div><strong>${nativeBridge ? '你的文字只保存在这台手机里。' : '你的文字只保存在本机浏览器里。'}</strong> 换手机 / 清理${nativeBridge ? '应用数据' : '浏览器数据'}前，请到「导出」页备份全部数据。</div>
          <div class="foot-links">
            ${nativeBridge ? '' : '<a class="text-link" href="../" target="_blank" rel="noopener">打开 StageLab 编辑器 ↗</a>'}
            <span>墨稿 ${APP_VERSION} · ${nativeBridge ? 'Android 独立版' : 'StageLab Writer'}</span>
          </div>
        </footer>
      </main>
    </div>`;
}

function renderProject(project, tab) {
  const tabs = [
    { id: 'scripts', label: '手稿', icon: ICONS.scripts },
    { id: 'notes', label: '灵感', icon: ICONS.notes },
    { id: 'export', label: '导出', icon: ICONS.export },
  ];
  return `
    <div class="app-shell project-shell">
      <header class="app-header project-header">
        <button type="button" class="icon-btn" data-action="go-home" aria-label="返回手稿列表" title="返回手稿列表">←</button>
        <input id="project-title-input" class="project-title-input" value="${esc(project.name)}" maxlength="40" aria-label="手稿名称" autocomplete="off" />
        <span class="save-state" data-save-state>已保存</span>
      </header>
      <main class="project-main">
        ${tab === 'scripts' ? renderScriptsTab(project) : tab === 'notes' ? renderNotesTab(project) : renderExportTab(project)}
      </main>
      <nav class="tabbar" aria-label="写作项目导航">
        <div class="tabbar-inner">
          ${tabs
            .map(
              (t) => `<button type="button" class="tab ${tab === t.id ? 'is-active' : ''}" data-tab="${t.id}" aria-current="${tab === t.id ? 'page' : 'false'}">${t.icon}<span>${t.label}</span></button>`,
            )
            .join('')}
        </div>
      </nav>
    </div>`;
}

function renderScriptsTab(project) {
  const cards = project.scripts
    .map((script) => {
      const words = wordCount(script.text);
      const scenes = sceneCount(script.text);
      return `
      <article class="script-card">
        <button type="button" class="script-card-main" data-action="open-script" data-script-id="${esc(script.id)}">
          <div class="script-card-top">
            <span class="pill">手稿</span>
            <span class="meta">${esc(fmtRelative(script.updatedAt))}</span>
          </div>
          <h3>${esc(script.title || '未命名手稿')}</h3>
          <p class="script-excerpt">${esc(excerptOf(script.text, 96))}</p>
          <div class="script-stats">
            <span>${words} 字</span>
            <span>${scenes} 场</span>
            <span>约 ${readingMinutes(script.text)} 分钟阅读</span>
          </div>
        </button>
        <div class="script-card-foot">
          <button type="button" class="mini-link" data-action="open-script" data-script-id="${esc(script.id)}">继续写</button>
          <button type="button" class="mini-link is-danger" data-action="delete-script" data-script-id="${esc(script.id)}">删除</button>
        </div>
      </article>`;
    })
    .join('');
  return `
    <section class="view" aria-label="剧本">
      <div class="view-head">
        <div>
          <div class="eyebrow">SCRIPTS</div>
          <h2>手稿</h2>
          <p>用简写剧本格式写对白与选项；导入 StageLab 时会变成舞台、时间轴事件与选择。</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="new-script-btn" data-action="new-script">＋ 新建</button>
      </div>
      ${
        project.scripts.length
          ? `<div class="script-list">${cards}</div>`
          : `<div class="empty-state">
              <div class="empty-glyph" aria-hidden="true">写</div>
              <strong>还没有手稿</strong>
              <p>新建一篇手稿，从一个场景、一句对白开始。不知道格式？编辑器右上角的「?」里有示例。</p>
              <button type="button" class="btn btn-primary btn-sm" data-action="new-script">＋ 新建第一篇</button>
            </div>`
      }
    </section>`;
}

function renderNotesTab(project) {
  const cards = project.notes
    .map(
      (note) => `
      <article class="note-card" data-note-id="${esc(note.id)}">
        <textarea class="note-text auto-grow" data-note-id="${esc(note.id)}" rows="1" aria-label="灵感便签" placeholder="灵感便签">${esc(note.text)}</textarea>
        <div class="note-foot">
          <span class="meta">${esc(fmtRelative(note.updatedAt || note.createdAt))}</span>
          <div>
            <button type="button" class="mini-link" data-action="note-to-script" data-note-id="${esc(note.id)}">写成手稿 →</button>
            <button type="button" class="mini-link is-danger" data-action="delete-note" data-note-id="${esc(note.id)}">删除</button>
          </div>
        </div>
      </article>`,
    )
    .join('');
  return `
    <section class="view" aria-label="灵感">
      <div class="view-head">
        <div>
          <div class="eyebrow">INSPIRATION INBOX</div>
          <h2>灵感</h2>
          <p>不必完整，先留住。灵感可以直接改，也可以一键变成一篇新手稿。</p>
        </div>
        <span class="note-count">${project.notes.length} 条</span>
      </div>
      <div class="capture-card">
        <label class="capture-label" for="note-input">想到什么，就先记下来</label>
        <textarea id="note-input" class="auto-grow" rows="3" placeholder="一句话、一个画面、一个名字、一段没说出口的对白…" aria-label="新灵感"></textarea>
        <div class="capture-foot">
          <span>会自动保存到本机</span>
          <button type="button" class="btn btn-primary btn-sm" id="note-add-btn" data-action="add-note">收进灵感箱</button>
        </div>
      </div>
      ${
        project.notes.length
          ? `<div class="note-list">${cards}</div>`
          : `<div class="empty-state">
              <div class="empty-glyph" aria-hidden="true">✦</div>
              <strong>灵感箱还是空的</strong>
              <p>下一次灵光一闪时，不用打开电脑——摸出手机，记在这里。</p>
            </div>`
      }
    </section>`;
}

function renderExportTab(project) {
  const scriptCount = project.scripts.length;
  const noteCount = project.notes.length;
  const canShareFiles = !!nativeBridge || (typeof navigator.canShare === 'function' && typeof navigator.share === 'function');
  return `
    <section class="view export-view" aria-label="导出">
      <div class="export-hero">
        <div class="eyebrow">TO THE DIRECTOR'S DESK</div>
        <h2>把它交给 StageLab</h2>
        <p>导出「${esc(project.name)}」的 .stagewriter.json。StageLab 会把每个【场景】变成舞台，把「角色名：台词」变成对白 / 旁白事件，把【选项】变成分支选择，并自动补上占位背景与角色。</p>
        <div class="export-actions">
          <button type="button" class="btn btn-paper" id="export-stagewriter-btn" data-action="export-stagewriter">导出给 StageLab</button>
          <button type="button" class="btn btn-ghost-paper" id="share-stagewriter-btn" data-action="share-stagewriter" ${canShareFiles ? '' : 'hidden'}>分享文件</button>
        </div>
      </div>

      <ol class="steps" aria-label="导入 StageLab 的步骤">
        <li><span class="step-num">1</span><div class="step-body"><strong>在手机上写完手稿</strong><p>当前项目有 ${scriptCount} 篇手稿、${noteCount} 条灵感。写完后在下方导出 .stagewriter.json。</p></div></li>
        <li><span class="step-num">2</span><div class="step-body"><strong>把文件传到电脑（或同一设备）</strong><p>可以用聊天、邮件、云盘或 USB；${nativeBridge ? '也可以直接点「分享文件」交给其他 App' : '如果浏览器支持，直接点「分享文件」'}。</p></div></li>
        <li><span class="step-num">3</span><div class="step-body"><strong>在 StageLab 工程菜单 → 导入写作 App 剧稿</strong><p>选择 <code>.stagewriter.json</code>，预览后选「新建工程」或「追加到当前工程」。</p></div></li>
        <li><span class="step-num">4</span><div class="step-body"><strong>继续导演</strong><p>替换占位背景、调整时间轴、在路线图里连接选项目标，再导出 Ren&apos;Py 工程。灵感便签可同时保存为 <code>writer_notes.rpy</code> 手写注释。</p></div></li>
      </ol>

      <div class="info-card">
        <h3>备份与迁移</h3>
        <p>备份文件包含这台设备上的<strong>全部写作项目</strong>；也可以把 StageLab 导出的 .stagewriter.json 导回这里继续写。</p>
        <div class="btn-row">
          <button type="button" class="btn btn-soft btn-sm" id="backup-btn" data-action="backup-data">备份全部数据</button>
          <button type="button" class="btn btn-soft btn-sm" data-action="restore-file">导入备份 / 草稿</button>
          <input id="restore-file" class="file-input-hidden" type="file" accept=".json,.stagewriter.json,application/json" aria-label="选择备份或草稿文件" />
        </div>
      </div>

      <div class="info-card is-soft">
        <h3>${nativeBridge ? 'Android 独立版 · 离线可用' : '安装到手机，离线也能写'}</h3>
        <p>${nativeBridge ? '你正在使用 Android 独立版「墨稿」：手稿、灵感与页面都在这台手机里，无需电脑或网络。导出文件会保存到系统「下载」（Android 10+），也可以直接分享给其他应用。' : installed ? '你已经在独立窗口中运行「墨稿」。' : '安卓 Chrome 打开本页后，可通过浏览器菜单「安装应用 / 添加到主屏幕」；离线安装需要 HTTPS 或 localhost。'}</p>
        <div class="btn-row">
          <button type="button" class="btn btn-soft btn-sm" data-install ${installed ? 'hidden' : ''}>安装到主屏幕</button>
          ${nativeBridge ? '' : '<a class="btn btn-soft btn-sm" href="../" target="_blank" rel="noopener">打开同一站点的 StageLab ↗</a>'}
        </div>
        <div class="note-line"><span>◌</span><span>${nativeBridge ? '数据保存在本机应用私有存储（SharedPreferences）。卸载 App 或清除应用数据会删除手稿，请定期备份。' : '数据保存在当前浏览器（localStorage，键 <code>stagelab-writer.v1</code>）。换设备或清理站点数据前，请先备份。'}</span></div>
      </div>

      <div class="export-foot-links">
        <span>墨稿 ${APP_VERSION}</span>
        <span>${nativeBridge ? 'Android 独立版' : 'StageLab Writer'}</span>
        <span>${nativeBridge ? '导出到「下载」或系统分享' : canShareFiles ? '支持系统分享文件' : '可用下载 / 云盘传输文件'}</span>
      </div>
    </section>`;
}

function renderEditor(project, script) {
  return `
    <div class="editor-shell">
      <header class="editor-topbar">
        <button type="button" class="icon-btn" data-action="back-to-scripts" aria-label="返回手稿列表" title="返回手稿列表">←</button>
        <input id="script-title" class="script-title-input" value="${esc(script.title)}" maxlength="60" aria-label="手稿标题" placeholder="手稿标题" autocomplete="off" />
        <span class="save-state" data-save-state>已保存</span>
        <button type="button" class="icon-btn" data-action="open-format-help" aria-label="写作格式说明" title="写作格式说明">?</button>
      </header>
      <div class="editor-meta">
        <span data-editor-stats>${editorStatsHtml(script)}</span>
        <span>${esc(project.name)}</span>
      </div>
      <div class="syntax-toolbar" role="toolbar" aria-label="插入剧本格式">
        <button type="button" class="syntax-chip" data-insert="scene" title="开始一个新场景">【场景】</button>
        <button type="button" class="syntax-chip" data-insert="narration" title="旁白">旁白：</button>
        <button type="button" class="syntax-chip" data-insert="choice" title="选择提示">【选项】</button>
        <button type="button" class="syntax-chip" data-insert="option" title="选项行">- 选项</button>
        <button type="button" class="syntax-chip" data-insert="note" title="不导入的写作备注">// 备注</button>
        <button type="button" class="syntax-chip" data-action="open-format-help" title="查看完整格式">格式说明</button>
      </div>
      <textarea id="script-text" class="script-textarea" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="剧本正文" placeholder="从第一场开始写…&#10;&#10;【场景】场景名&#10;旁白：一句话。&#10;明里：一句对白。"></textarea>
      <div class="editor-foot">
        <span><b>格式</b>：【场景】· 角色：台词 · 【选项】</span>
        <span>导出 → StageLab</span>
      </div>
    </div>`;
}

function editorStatsHtml(script) {
  return `<b>${wordCount(script.text)}</b> 字 · <b>${sceneCount(script.text)}</b> 场 · 约 <b>${readingMinutes(script.text)}</b> 分钟`;
}

function updateEditorStats(script) {
  for (const el of document.querySelectorAll('[data-editor-stats]')) {
    el.innerHTML = editorStatsHtml(script);
  }
}

// ------------------------------------------------------------------------------------------------ bindings
function autoGrow(el) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.max(el.scrollHeight, 30)}px`;
}

function autoGrowAll() {
  for (const el of document.querySelectorAll('textarea.auto-grow')) autoGrow(el);
}

function bindHome() {
  // actions handled by delegation
}

function bindProject(project, tab) {
  const titleInput = document.getElementById('project-title-input');
  if (titleInput) {
    titleInput.addEventListener('input', () => updateProjectTitle(project, titleInput.value));
    titleInput.addEventListener('blur', () => finalizeProjectTitle(project));
  }
  if (tab === 'notes') {
    const input = document.getElementById('note-input');
    if (input) {
      input.addEventListener('input', () => autoGrow(input));
      input.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          addNote(project);
        }
      });
    }
    for (const el of document.querySelectorAll('.note-text')) {
      const note = project.notes.find((n) => n.id === el.dataset.noteId);
      if (!note) continue;
      el.addEventListener('input', () => {
        updateNoteBody(project, note, el.value);
        autoGrow(el);
      });
      autoGrow(el);
    }
  }
  if (tab === 'export') {
    const restore = document.getElementById('restore-file');
    if (restore) {
      restore.addEventListener('change', async () => {
        const file = restore.files && restore.files[0];
        restore.value = '';
        await handleRestoreFile(file);
      });
    }
  }
  autoGrowAll();
}

function bindEditor(project, script) {
  const title = document.getElementById('script-title');
  const body = document.getElementById('script-text');
  if (title) {
    title.addEventListener('input', () => updateScriptTitle(project, script, title.value));
    title.addEventListener('blur', () => finalizeScriptTitle(project, script));
  }
  if (body) {
    body.value = script.text;
    body.addEventListener('input', () => {
      updateScriptBody(project, script, body.value);
    });
  }
}

// ------------------------------------------------------------------------------------------------ help sheet
function closeHelp() {
  if (helpKeyHandler) {
    window.removeEventListener('keydown', helpKeyHandler, true);
    helpKeyHandler = null;
  }
  for (const el of document.querySelectorAll('.sheet-overlay, .help-sheet')) el.remove();
}

function openHelp() {
  if (document.querySelector('.help-sheet')) return;
  const route = parseRoute();
  const inEditor = route.view === 'editor';
  const overlay = document.createElement('div');
  overlay.className = 'sheet-overlay';
  const sheet = document.createElement('section');
  sheet.className = 'help-sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', '简写剧本格式');
  sheet.innerHTML = `
    <div class="sheet-handle" aria-hidden="true"></div>
    <div class="sheet-head">
      <h2>简写剧本格式</h2>
      <button type="button" class="sheet-close" data-help-close>完成</button>
    </div>
    <p class="sheet-intro">不用记复杂语法；像写备忘录一样就行。StageLab 导入时会按下面的规则解析，并在导入弹窗里列出提示。</p>
    <pre class="format-example">${esc(HELP_EXAMPLE)}</pre>
    <dl class="format-list">
      <div><dt><code>【场景】标题</code></dt><dd>开始一个新场景，导入后成为一个舞台。也支持 <code>【场景：标题】</code>、<code>[场景]标题</code>。没有场景标记的整篇剧本会以手稿标题作为场景名。</dd></div>
      <div><dt><code>旁白：文字</code> 或直接写一行</dt><dd>没有冒号的普通行会变成旁白。场景、旁白交错排列都可以。</dd></div>
      <div><dt><code>角色名：台词</code></dt><dd>中英文冒号都行。角色名最长 16 个字符，不要包含标点。StageLab 会按显示名复用已有角色，找不到就自动创建。</dd></div>
      <div><dt><code>【选项】提示</code> + 下一行开始 <code>- 选项</code></dt><dd>组成一个选择事件。选项写完后遇到场景 / 对白 / 旁白即结束。</dd></div>
      <div><dt><code>- 选项文字 -&gt; 场景标题</code></dt><dd>可直接把选项连到另一个场景。省略目标时：如果这是场景最后一段、且后面还有场景，会自动接到下一场；否则导入后可在 StageLab 路线图连接。</dd></div>
      <div><dt><code>// 备注</code></dt><dd>以 // 开头的行只给自己看，不导入。也可以用「导出」页的灵感箱来记。</dd></div>
      <div><dt><code>注：</code> <code>说明：</code> <code>提示：</code> <code>备注：</code></dt><dd>这类说明行不会变成对白（导入时会提示已忽略）。</dd></div>
    </dl>
    <p class="sheet-tip">StageLab 导入时会生成占位背景（可在舞台设置里替换）。选项场景标题重复时，优先匹配同一篇手稿里的场景；也可以匹配当前工程里已有的舞台名称。</p>
    <div class="btn-row" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
      ${inEditor ? '<button type="button" class="btn btn-soft btn-sm" data-help-template>插入示例模板</button>' : ''}
    </div>`;
  document.body.append(overlay, sheet);
  overlay.addEventListener('click', closeHelp);
  const closeBtn = sheet.querySelector('[data-help-close]');
  if (closeBtn) closeBtn.addEventListener('click', closeHelp);
  const templateBtn = sheet.querySelector('[data-help-template]');
  if (templateBtn) {
    templateBtn.addEventListener('click', () => {
      insertSnippet('template');
      closeHelp();
    });
  }
  helpKeyHandler = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeHelp();
    }
  };
  window.addEventListener('keydown', helpKeyHandler, true);
  if (closeBtn) closeBtn.focus();
}

// ------------------------------------------------------------------------------------------------ syntax toolbar
function insertSnippet(kind) {
  const route = parseRoute();
  if (route.view !== 'editor') return;
  const project = state.projects.find((p) => p.id === route.projectId);
  const script = project && project.scripts.find((s) => s.id === route.scriptId);
  const textarea = document.getElementById('script-text');
  if (!project || !script || !textarea) return;
  const snippetMap = {
    scene: '【场景】',
    narration: '旁白：',
    choice: '【选项】',
    option: '- ',
    note: '// ',
  };
  let snippet;
  if (kind === 'template') {
    const before = textarea.value;
    const prefix = before.trim() ? (before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n') : '';
    snippet = `${prefix}${HELP_EXAMPLE}\n`;
    textarea.value = before + snippet;
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  } else {
    const raw = snippetMap[kind];
    if (raw === undefined) return;
    const start = typeof textarea.selectionStart === 'number' ? textarea.selectionStart : textarea.value.length;
    const end = typeof textarea.selectionEnd === 'number' ? textarea.selectionEnd : start;
    const before = textarea.value.slice(0, start);
    const after = textarea.value.slice(end);
    let prefix = '';
    if (before && !before.endsWith('\n')) prefix = '\n';
    snippet = `${prefix}${raw}`;
    textarea.value = before + snippet + after;
    const pos = before.length + snippet.length;
    textarea.setSelectionRange(pos, pos);
  }
  script.text = textarea.value;
  script.updatedAt = nowIso();
  touchProject(project);
  scheduleSave();
  updateEditorStats(script);
  textarea.focus();
}

// ------------------------------------------------------------------------------------------------ event handling
function handleAction(action, el) {
  const { route, project } = getProjectAndRoute();
  switch (action) {
    case 'new-project':
      addProject();
      break;
    case 'load-sample':
      state.projects.unshift(createSampleProject());
      state.currentProjectId = state.projects[0].id;
      persistNow({ silent: true });
      render({ keepScroll: true });
      showToast('已载入示例手稿。', 'success');
      break;
    case 'open-project':
      openProject(el.dataset.projectId);
      break;
    case 'rename-project':
      renameProject(el.dataset.projectId);
      break;
    case 'delete-project':
      deleteProject(el.dataset.projectId);
      break;
    case 'go-home':
      persistNow({ silent: true });
      routeTo('#/');
      break;
    case 'new-script':
      if (project) addScript(project);
      break;
    case 'open-script':
      if (project) routeTo(scriptHash(project.id, el.dataset.scriptId));
      break;
    case 'delete-script':
      if (project) deleteScript(project, el.dataset.scriptId);
      break;
    case 'back-to-scripts':
      persistNow({ silent: true });
      if (project) routeTo(projectHash(project.id, 'scripts'));
      else routeTo('#/');
      break;
    case 'add-note':
      if (project) addNote(project);
      break;
    case 'delete-note':
      if (project) deleteNote(project, el.dataset.noteId);
      break;
    case 'note-to-script':
      if (project) noteToScript(project, el.dataset.noteId);
      break;
    case 'export-stagewriter':
      exportDraft();
      break;
    case 'share-stagewriter':
      shareDraft();
      break;
    case 'backup-data': {
      if (!state.projects.length) {
        showToast('还没有可备份的手稿。');
        break;
      }
      const active = currentProject();
      const backupName = `${safeFileName((active && active.name) || 'writer')}-backup.json`;
      const backupContent = `${JSON.stringify(buildBackup(), null, 2)}\n`;
      const nativeResult = saveNativeFile(backupName, backupContent, 'application/json');
      if (nativeResult) {
        showNativeSaveResult(nativeResult);
        break;
      }
      downloadText(backupName, backupContent);
      showToast('已导出全部项目备份。', 'success');
      break;
    }
    case 'restore-file': {
      const restoreInput = document.getElementById('restore-file');
      if (restoreInput) restoreInput.click();
      break;
    }
    case 'open-format-help':
      openHelp();
      break;
    case 'close-help':
      closeHelp();
      break;
    default:
      break;
  }
  void route;
}

app.addEventListener('click', (e) => {
  const target = e.target.closest('[data-action], [data-tab], [data-install], [data-insert]');
  if (!target || !app.contains(target)) return;
  if (target.matches('[data-install]')) {
    promptInstall();
    return;
  }
  if (target.dataset.insert) {
    insertSnippet(target.dataset.insert);
    return;
  }
  if (target.dataset.tab) {
    const route = parseRoute();
    if ((route.view === 'project' || route.view === 'editor') && route.projectId) {
      persistNow({ silent: true });
      routeTo(projectHash(route.projectId, target.dataset.tab));
    }
    return;
  }
  const action = target.dataset.action;
  if (action) handleAction(action, target);
});

window.addEventListener('hashchange', () => {
  persistNow({ silent: true });
  closeHelp();
  render();
  window.scrollTo(0, 0);
});

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') {
    e.preventDefault();
    if (persistNow()) showToast('已保存到本机。');
  }
});

window.addEventListener('beforeunload', () => {
  if (saveTimer) persistNow({ silent: true });
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && saveTimer) persistNow({ silent: true });
});

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
});
window.addEventListener('appinstalled', () => {
  installed = true;
  deferredPrompt = null;
  showToast('墨稿已安装到主屏幕。', 'success');
  render({ keepScroll: true });
});

if (!nativeBridge && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* HTTP LAN preview or unsupported context: the app still works online. */
    });
  });
}

render();
