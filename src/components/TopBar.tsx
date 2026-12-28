import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  AlertTriangle,
  BookOpenText,
  Check,
  ChevronDown,
  CircleHelp,
  Clapperboard,
  Download,
  ExternalLink,
  FileCode2,
  FileJson,
  FilePlus2,
  Images,
  LoaderCircle,
  Link2,
  MonitorPlay,
  MessageSquare,
  Moon,
  PanelsTopLeft,
  Redo2,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  SquareTerminal,
  Sun,
  Trophy,
  Type,
  Undo2,
  Upload,
  Users,
  Workflow,
} from 'lucide-react';
import { useApp } from '../store';
import type { AppTab } from '../types';
import { validateProject } from '../lib/validator';
import { downloadText, safeFileName, serializeProject } from '../lib/exporter';
import { getLogErrorCount, subscribeLogs } from '../lib/logger';
import { IconButton, Kbd } from './common';
import { WriterImportDialog } from './WriterImportDialog';
import { parseWriterDraft, type WriterDraft } from '../lib/writerImport';

const TABS: Array<{ id: AppTab; label: string; icon: React.ReactNode; tip: string }> = [
  { id: 'stage', label: '舞台', icon: <Clapperboard size={15} />, tip: '舞台 · 编排背景、立绘、对白、NVL、时间轴与演出特效' },
  { id: 'routes', label: '路线图', icon: <Workflow size={15} />, tip: '路线图 · 用节点与连线统筹多个路线、默认后继和选项分支' },
  { id: 'ui', label: '界面', icon: <PanelsTopLeft size={15} />, tip: '界面 · UI 自定义编辑器：参考标准、按钮位置 / 尺寸预览与功能库' },
  { id: 'frontend', label: '开场菜单', icon: <MonitorPlay size={15} />, tip: '开场与菜单 · 工作室 Logo 开场、开始 / 设置 / 游戏进行中 / 暂停菜单与多套 UI 套件' },
  { id: 'dialogue', label: '对话界面', icon: <MessageSquare size={15} />, tip: '对话界面 · 按 UI 套件自定义对话框、名牌、NVL 文字页与快捷按钮的位置、尺寸、放置和缩放' },
  { id: 'achievements', label: '成就', icon: <Trophy size={15} />, tip: '成就 · Steam 成就配置：名称、描述、小图标、稀有标记、解锁条件与 Steam API 名称' },
  { id: 'assets', label: '素材库', icon: <Images size={15} />, tip: '素材库 · 管理背景、立绘、UI、BGM 与音效，上传并插入舞台' },
  { id: 'variables', label: '变量', icon: <SlidersHorizontal size={15} />, tip: '变量 · 可视化管理路线标记、好感度、剧情标记与资源' },
  { id: 'scripts', label: '脚本', icon: <FileCode2 size={15} />, tip: '脚本 · 查看和编辑 Ren\'Py 原文件，带原生类型注释与手动覆盖' },
];

export function TopBar() {
  const project = useApp((s) => s.project);
  const activeTab = useApp((s) => s.activeTab);
  const setActiveTab = useApp((s) => s.setActiveTab);
  const saveStatus = useApp((s) => s.saveStatus);
  const pastLen = useApp((s) => s.past.length);
  const futureLen = useApp((s) => s.future.length);
  const undo = useApp((s) => s.undo);
  const redo = useApp((s) => s.redo);
  const openModal = useApp((s) => s.openModal);
  const askConfirm = useApp((s) => s.askConfirm);
  const importProjectObject = useApp((s) => s.importProjectObject);
  const newProject = useApp((s) => s.newProject);
  const showToast = useApp((s) => s.showToast);
  const theme = useApp((s) => s.theme);
  const toggleTheme = useApp((s) => s.toggleTheme);
  const logPanelOpen = useApp((s) => s.logPanelOpen);
  const toggleLogPanel = useApp((s) => s.toggleLogPanel);
  const logErrorCount = useSyncExternalStore(subscribeLogs, getLogErrorCount, getLogErrorCount);
  const [menuOpen, setMenuOpen] = useState(false);
  const [writerDialog, setWriterDialog] = useState<{ fileName: string; draft: WriterDraft } | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const writerFileRef = useRef<HTMLInputElement | null>(null);

  const issues = useMemo(() => validateProject(project), [project]);
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warning').length;

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    window.addEventListener('pointerdown', handler);
    return () => window.removeEventListener('pointerdown', handler);
  }, [menuOpen]);

  const handleImportClick = () => {
    setMenuOpen(false);
    fileRef.current?.click();
  };

  const handleFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const raw = JSON.parse(text);
      const r = importProjectObject(raw);
      if (r.ok) showToast(`已导入工程：${file.name}`, 'success');
      else showToast(`导入失败：${r.error}`, 'error');
    } catch (err) {
      showToast(`导入失败：不是有效的工程 JSON（${err instanceof Error ? err.message : String(err)}）`, 'error');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleWriterFile = async (file: File | null) => {
    if (!file) return;
    try {
      if (file.size > 4 * 1024 * 1024) throw new Error('文件超过 4MB；写作 App 剧稿通常只有几十 KB。');
      const text = await file.text();
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        throw new Error('文件不是合法 JSON；请使用写作 App 的「导出 → 导出给 StageLab」。');
      }
      const parsed = parseWriterDraft(raw);
      if (!parsed.ok) throw new Error(parsed.error);
      setMenuOpen(false);
      setWriterDialog({ fileName: file.name, draft: parsed.draft });
    } catch (err) {
      showToast(`导入写作 App 剧稿失败：${err instanceof Error ? err.message : String(err)}`, 'error');
    } finally {
      if (writerFileRef.current) writerFileRef.current.value = '';
    }
  };

  const handleExportJson = () => {
    setMenuOpen(false);
    downloadText(serializeProject(project), `${safeFileName(project.name)}.stagelab.json`, 'application/json;charset=utf-8');
    showToast('已导出工程 JSON，可在其他浏览器或设备导入', 'success');
  };

  const handleReloadDemo = () => {
    setMenuOpen(false);
    askConfirm({
      title: '重新载入演示工程？',
      message: '当前工程的所有未导出修改都会被《雨停之后》演示工程替换，此操作无法撤销。',
      confirmLabel: '载入演示工程',
      danger: true,
      onConfirm: () => newProject('demo'),
    });
  };

  const saveLabel =
    saveStatus === 'saved' ? '已自动保存' : saveStatus === 'saving' ? '保存中…' : '保存失败';

  return (
    <header className="topbar">
      <div className="brand" title="Ren'Py StageLab">
        <div className="brand-mark">
          <Clapperboard size={19} strokeWidth={2.2} />
        </div>
        <div className="brand-text">
          <div className="brand-name">
            StageLab<span className="brand-dot">.</span>
          </div>
          <div className="brand-sub">REN'PY VISUAL STUDIO</div>
        </div>
      </div>

      <div className="topbar-sep" />

      <div className="project-chip-wrap" ref={menuRef}>
        <button
          type="button"
          className={`project-chip ${menuOpen ? 'is-open' : ''}`}
          onClick={() => setMenuOpen((v) => !v)}
          title="工程菜单"
        >
          <div className="project-chip-text">
            <span className="project-chip-name">{project.name}</span>
            <span className="project-chip-sub">{project.subtitle || 'STAGELAB PROJECT'}</span>
          </div>
          <ChevronDown size={14} />
        </button>
        {menuOpen && (
          <div className="project-menu" role="menu">
            <div className="project-menu-label">工程</div>
            <button type="button" onClick={() => { setMenuOpen(false); openModal('new-project'); }}>
              <FilePlus2 size={15} /> 新建 / 切换工程…
              <span className="menu-shortcut">DEMO / BLANK</span>
            </button>
            <button type="button" onClick={handleImportClick}>
              <Upload size={15} /> 导入工程 JSON…
            </button>
            <button type="button" onClick={handleExportJson}>
              <FileJson size={15} /> 导出工程 JSON
            </button>
            <div className="project-menu-sep" />
            <div className="project-menu-label">写作 App · 墨稿</div>
            <button type="button" onClick={() => { setMenuOpen(false); writerFileRef.current?.click(); }}>
              <BookOpenText size={15} /> 导入写作 App 剧稿…
              <span className="menu-shortcut">.stagewriter</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                window.open(new URL('./writer/', window.location.href).toString(), '_blank', 'noopener,noreferrer');
              }}
            >
              <ExternalLink size={15} /> 打开写作 App（新标签）
              <span className="menu-shortcut">/writer/</span>
            </button>
            <div className="project-menu-sep" />
            <button type="button" onClick={() => { setMenuOpen(false); openModal('export'); }}>
              <Download size={15} /> 导出 Ren'Py 工程 ZIP…
            </button>
            <button type="button" onClick={() => { setMenuOpen(false); openModal('renpy-link'); }}>
              <Link2 size={15} /> Ren'Py 对接与调试…
              <span className="menu-shortcut">SDK / SYNC</span>
            </button>
            <button type="button" onClick={() => { setMenuOpen(false); openModal('characters'); }}>
              <Users size={15} /> 角色管理…
            </button>
            <button type="button" onClick={() => { setMenuOpen(false); openModal('typography'); }}>
              <Type size={15} /> 字体与排版…
              <span className="menu-shortcut">ADV / NVL</span>
            </button>
            <div className="project-menu-sep" />
            <button type="button" onClick={handleReloadDemo} className="is-danger">
              <RefreshCw size={15} /> 重新载入演示工程…
            </button>
          </div>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />
        <input
          ref={writerFileRef}
          type="file"
          accept=".json,.stagewriter.json,application/json"
          className="sr-only writer-file-input"
          aria-label="选择写作 App 剧稿文件"
          onChange={(e) => handleWriterFile(e.target.files?.[0] ?? null)}
        />
      </div>

      <nav className="main-nav" aria-label="主功能导航">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`nav-tab ${activeTab === tab.id ? 'is-active' : ''}`}
            aria-current={activeTab === tab.id ? 'page' : undefined}
            title={tab.tip}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.id === 'stage' && <span className="nav-count">{project.stages.length}</span>}
            {tab.id === 'ui' && project.uiButtons.length > 0 && <span className="nav-count">{project.uiButtons.length}</span>}
            {tab.id === 'assets' && <span className="nav-count">{project.assets.length}</span>}
            {tab.id === 'variables' && <span className="nav-count">{project.variables.length}</span>}
          </button>
        ))}
      </nav>

      <div className="topbar-spacer" />

      <div className="topbar-status" title="工程自动保存在当前浏览器的 IndexedDB 中">
        {saveStatus === 'saving' ? (
          <LoaderCircle size={13} className="spin" />
        ) : saveStatus === 'error' ? (
          <AlertTriangle size={13} />
        ) : (
          <Check size={13} />
        )}
        <span>{saveLabel}</span>
      </div>

      <div className="topbar-actions">
        <IconButton title="撤销 (Ctrl+Z)" onClick={undo} disabled={!pastLen}>
          <Undo2 size={16} />
        </IconButton>
        <IconButton title="重做 (Ctrl+Shift+Z)" onClick={redo} disabled={!futureLen}>
          <Redo2 size={16} />
        </IconButton>
        <div className="topbar-sep thin" />
        <button
          type="button"
          className={`lint-button ${errorCount ? 'has-error' : warnCount ? 'has-warning' : 'is-ok'}`}
          title="工程体检：检查脚本、素材、变量和路线"
          onClick={() => openModal('lint')}
        >
          {errorCount ? <AlertTriangle size={15} /> : <ShieldCheck size={15} />}
          <span>体检</span>
          {errorCount > 0 ? <span className="lint-count">{errorCount}</span> : warnCount > 0 ? <span className="lint-count is-warn">{warnCount}</span> : <Sparkles size={12} className="lint-ok-star" />}
        </button>
        <IconButton title="角色管理" onClick={() => openModal('characters')}>
          <Users size={16} />
        </IconButton>
        <IconButton title="字体与排版：ADV / NVL 字体与角色颜色" ariaLabel="字体与排版" onClick={() => openModal('typography')}>
          <Type size={16} />
        </IconButton>
        <IconButton
          title="Ren'Py 对接：配置 SDK 与目标工程，直接同步、Lint 或启动游戏"
          ariaLabel="Ren'Py 对接"
          onClick={() => openModal('renpy-link')}
        >
          <Link2 size={16} />
        </IconButton>
        <button
          type="button"
          className="btn btn-primary topbar-export"
          onClick={() => openModal('export')}
          title="导出工程 · 打包带注释的 Ren'Py 脚本、素材与接入说明为 ZIP"
        >
          <Download size={15} />
          <span>导出工程</span>
        </button>
        <button
          type="button"
          className={`icon-btn log-toggle ${logPanelOpen ? 'is-active' : ''}`}
          onClick={toggleLogPanel}
          title="日志与终端 (Ctrl+`) · 查看报错、运行命令、导出日志"
          aria-label="日志与终端 (Ctrl+`)"
          aria-pressed={logPanelOpen}
        >
          <SquareTerminal size={16} />
          {logErrorCount > 0 && (
            <span className="log-badge" aria-label={`${logErrorCount} 个错误日志`}>
              {logErrorCount > 99 ? '99+' : logErrorCount}
            </span>
          )}
        </button>
        <button
          type="button"
          className={`theme-switch ${theme === 'light' ? 'is-light' : ''}`}
          onClick={toggleTheme}
          title={theme === 'dark' ? '切换到白天模式 · 暖色纸张界面' : '切换到黑夜模式 · 深色沉浸界面'}
          aria-label={theme === 'dark' ? '切换到白天模式' : '切换到黑夜模式'}
          aria-pressed={theme === 'light'}
        >
          <span className="theme-switch-icon sun"><Sun size={12} /></span>
          <span className="theme-switch-icon moon"><Moon size={12} /></span>
          <span className="theme-switch-thumb">{theme === 'light' ? <Sun size={12} /> : <Moon size={12} />}</span>
        </button>
        <IconButton title="帮助与 Ren'Py 对照手册" onClick={() => openModal('help')}>
          <CircleHelp size={17} />
        </IconButton>
      </div>
      {writerDialog && (
        <WriterImportDialog
          fileName={writerDialog.fileName}
          draft={writerDialog.draft}
          onClose={() => setWriterDialog(null)}
        />
      )}
    </header>
  );
}

// required by TS for JSX types when using react-jsx runtime in isolated modules
import type React from 'react';
void Kbd;
