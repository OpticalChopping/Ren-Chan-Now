import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  BookOpenText,
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  FilePenLine,
  Info,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../store';
import type { CompiledFile } from '../lib/compiler';
import { getEffectiveScriptFiles } from '../lib/compiler';
import { validateProject } from '../lib/validator';
import { downloadText } from '../lib/exporter';
import { CodeEditor } from './CodeEditor';
import { Switch } from './common';

const FILE_ROLE: Record<string, string> = {
  'script.rpy': '舞台主脚本：label start 与全部舞台 label；对白、NVL、立绘、特效、BGM 与 menu 都在这里线性化。',
  'stage_characters.rpy': '角色声明：ADV 角色与 kind=nvl 角色；NVL 混排依赖这里的 nvl 角色。',
  'stage_variables.rpy': 'default 变量：路线、好感度、剧情标记的初值，参与存档与 rollback。',
  'stage_transforms.rpy': 'ATL 变换：fx_shake / fx_zoom / fx_blur，供 camera 特效调用。',
  'stage_effects.rpy': 'ui 图层注册 + fx_flash / fx_letterbox screen：闪白与电影黑边。',
  'stage_ui.rpy': '功能与 UI 按钮：成就数据 / 解锁函数 / 成就浏览 screen，以及每个舞台的 UI 按钮 screen。',
  'stage_frontend.rpy': '开场与菜单：label splashscreen / 工作室 Logo、开始 / 设置 / 游戏进行中 / 暂停菜单 screen、多套 UI 活动 / 备用条件分发，以及可选的 say / nvl 对话界面覆盖。',
};

export function ScriptEditorView() {
  const project = useApp((s) => s.project);
  const selectedScriptFile = useApp((s) => s.selectedScriptFile);
  const annotations = useApp((s) => s.scriptAnnotations);
  const theme = useApp((s) => s.theme);
  const setSelectedScriptFile = useApp((s) => s.setSelectedScriptFile);
  const setScriptAnnotations = useApp((s) => s.setScriptAnnotations);
  const setScriptOverride = useApp((s) => s.setScriptOverride);
  const resetScriptOverride = useApp((s) => s.resetScriptOverride);
  const addCustomFile = useApp((s) => s.addCustomFile);
  const importScriptFile = useApp((s) => s.importScriptFile);
  const updateCustomFile = useApp((s) => s.updateCustomFile);
  const deleteCustomFile = useApp((s) => s.deleteCustomFile);
  const showToast = useApp((s) => s.showToast);
  const askConfirm = useApp((s) => s.askConfirm);
  const openModal = useApp((s) => s.openModal);

  const files = useMemo(() => getEffectiveScriptFiles(project, { annotations }), [project, annotations]);
  const generatedFiles = files.filter((f) => f.generated);
  const customFiles = files.filter((f) => !f.generated);
  const activeFile: CompiledFile = files.find((f) => f.name === selectedScriptFile) ?? files[0];
  const issues = useMemo(() => validateProject(project), [project]);
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warning').length;

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newError, setNewError] = useState('');
  const newInputRef = useRef<HTMLInputElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!files.some((f) => f.name === selectedScriptFile)) {
      setSelectedScriptFile(files[0]?.name ?? 'script.rpy');
    }
  }, [files, selectedScriptFile, setSelectedScriptFile]);

  useEffect(() => {
    if (creating) newInputRef.current?.focus();
  }, [creating]);

  const activeCustom = activeFile && !activeFile.generated ? project.customFiles.find((f) => f.name === activeFile.name) : undefined;
  const lineCount = activeFile ? activeFile.content.split('\n').length : 0;
  const charCount = activeFile ? activeFile.content.length : 0;

  const handleChange = (value: string) => {
    if (!activeFile) return;
    if (activeFile.generated) {
      if (!activeFile.overridden) {
        showToast('已接管此文件：自动生成将暂停写入，内容会保存为手动覆盖。可随时点击「恢复自动生成」。', 'info');
      }
      setScriptOverride(activeFile.name, value);
    } else if (activeCustom) {
      updateCustomFile(activeCustom.id, value);
    }
  };

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      showToast(`已复制 ${activeFile.name} 的全部内容`, 'success');
    } catch {
      showToast('当前浏览器拒绝了剪贴板访问，请使用下载按钮保存文件。', 'error');
    }
  };

  const handleDownload = () => {
    if (!activeFile) return;
    downloadText(activeFile.content, activeFile.name);
    showToast(`已下载 ${activeFile.name}`, 'success');
  };

  const handleCreate = () => {
    const r = addCustomFile(newName);
    if (!r.ok) {
      setNewError(r.error || '无法创建脚本');
      return;
    }
    setCreating(false);
    setNewName('');
    setNewError('');
  };

  const handleImportFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const r = importScriptFile(file.name, text);
      if (!r.ok) showToast(r.error || '导入失败', 'error');
    } catch (err) {
      showToast(`读取脚本失败：${err instanceof Error ? err.message : String(err)}`, 'error');
    }
    if (importInputRef.current) importInputRef.current.value = '';
  };

  const statusLabel = activeFile
    ? !activeFile.generated
      ? '手写文件'
      : activeFile.overridden
        ? '手动覆盖'
        : '自动生成'
    : '';

  return (
    <div className="script-view">
      <aside className="script-side panel-surface">
        <div className="script-side-head">
          <div className="script-side-eyebrow">PROJECT SCRIPTS</div>
          <div className="script-side-title">脚本文件</div>
        </div>
        <div className="script-file-scroll">
          <div className="script-group-label">
            <span>自动生成</span>
            <span className="script-group-hint">{generatedFiles.length}</span>
          </div>
          {generatedFiles.map((f) => (
            <button
              key={f.name}
              type="button"
              className={clsx('script-file-item', activeFile?.name === f.name && 'is-active')}
              onClick={() => setSelectedScriptFile(f.name)}
              title={`${f.name}${f.overridden ? ' · 手动覆盖中' : ' · 自动生成'}`}
            >
              <FileCode2 size={14} />
              <span className="script-file-name">{f.name}</span>
              {f.overridden ? <span className="file-badge override">覆盖</span> : <span className="file-dot generated" title="自动生成" />}
            </button>
          ))}

          <div className="script-group-label script-group-gap">
            <span>手写脚本</span>
            <span className="script-group-hint">{customFiles.length}</span>
          </div>
          {customFiles.map((f) => {
            const cf = project.customFiles.find((x) => x.name === f.name);
            return (
              <div
                key={f.name}
                className={clsx('script-file-item is-custom', activeFile?.name === f.name && 'is-active')}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedScriptFile(f.name)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedScriptFile(f.name);
                  }
                }}
              >
                <FilePenLine size={14} />
                <span className="script-file-name">{f.name}</span>
                <button
                  type="button"
                  className="file-delete-btn"
                  title="删除这个手写脚本"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!cf) return;
                    askConfirm({
                      title: `删除脚本 ${f.name}？`,
                      message: '该文件的内容会从工程与导出 ZIP 中移除，可通过 Ctrl+Z 撤销。',
                      confirmLabel: '删除脚本',
                      danger: true,
                      onConfirm: () => deleteCustomFile(cf.id),
                    });
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            );
          })}
          {customFiles.length === 0 && !creating && (
            <div className="script-side-empty">还没有手写脚本。可以新建一个来添加自定义 screen、角色或工具函数。</div>
          )}
          {creating ? (
            <div className="script-create-form">
              <input
                ref={newInputRef}
                className="text-input is-mono"
                value={newName}
                placeholder="例如：extras/epilogue.rpy"
                onChange={(e) => {
                  setNewName(e.target.value);
                  setNewError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreate();
                  if (e.key === 'Escape') {
                    setCreating(false);
                    setNewName('');
                    setNewError('');
                  }
                }}
              />
              {newError && <div className="inline-warning"><AlertTriangle size={11} /> {newError}</div>}
              <div className="script-create-actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={handleCreate}>创建</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setCreating(false); setNewName(''); setNewError(''); }}>取消</button>
              </div>
            </div>
          ) : (
            <>
              <button type="button" className="script-new-btn" onClick={() => { setCreating(true); setNewError(''); }} title="新建一个空白手写 .rpy 文件，不会被自动生成覆盖">
                <Plus size={14} /> 新建手写脚本…
              </button>
              <button type="button" className="script-new-btn" onClick={() => importInputRef.current?.click()} title="把本地 .rpy 文件导入为手写脚本；若与自动生成文件同名则会接管为手动覆盖">
                <FileCode2 size={14} /> 导入本地 .rpy…
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".rpy,text/plain"
                className="sr-only"
                onChange={(e) => void handleImportFile(e.target.files?.[0] ?? null)}
              />
            </>
          )}
        </div>
        <div className="script-side-foot">
          <Info size={13} />
            <span>自动生成的 7 个文件可随时直接编辑；一旦输入就会保存为手动覆盖，自动生成不会再覆盖你的改动。</span>
        </div>
      </aside>

      <div className="script-editor-wrap panel-surface">
        <div className="script-toolbar">
          <div className="script-toolbar-left">
            <div className="script-active-name">
              <Code2 size={16} />
              <span>{activeFile?.name ?? '—'}</span>
            </div>
            <span
              className={clsx(
                'script-status-pill',
                activeFile && (activeFile.generated ? (activeFile.overridden ? 'is-override' : 'is-generated') : 'is-custom'),
              )}
            >
              {statusLabel === '自动生成' && <span className="pill-dot" />}
              {statusLabel}
            </span>
            {activeFile?.generated && !activeFile.overridden && (
              <span className="script-toolbar-note">自动生成 · 输入内容即可切换为手动覆盖</span>
            )}
            {activeFile?.generated && activeFile.overridden && (
              <span className="script-toolbar-note is-warn">手动覆盖中 · 自动生成已暂停</span>
            )}
            {activeFile && !activeFile.generated && (
              <span className="script-toolbar-note">手写脚本 · 不会被自动生成覆盖</span>
            )}
          </div>
          <div className="script-toolbar-right">
            <div className="annotation-toggle" title="只影响自动生成文件；手动覆盖与手写文件保持原样">
              <span className="field-label">原生类型注释</span>
              <Switch checked={annotations} onChange={setScriptAnnotations} size="sm" />
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleCopy} title="复制当前文件内容">
              <Copy size={13} /> 复制
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleDownload} title="下载当前 .rpy 文件">
              <Download size={13} /> 下载
            </button>
            {activeFile?.generated && activeFile.overridden && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() =>
                  askConfirm({
                    title: `恢复 ${activeFile.name} 的自动生成？`,
                    message: '当前手动覆盖的内容会被丢弃，文件将由舞台、角色与变量数据重新生成。此操作可通过 Ctrl+Z 撤销。',
                    confirmLabel: '恢复自动生成',
                    danger: true,
                    onConfirm: () => resetScriptOverride(activeFile.name),
                  })
                }
              >
                <RotateCcw size={13} /> 恢复自动生成
              </button>
            )}
          </div>
        </div>

        <div className="script-editor-area">
          {activeFile && (
            <CodeEditor
              key={`${activeFile.name}:${activeFile.generated ? (activeFile.overridden ? 'override' : `generated-${annotations ? 'a' : 'n'}`) : 'custom'}:${theme}`}
              value={activeFile.content}
              onChange={handleChange}
              readOnly={false}
              ariaLabel={`${activeFile.name} 脚本编辑器`}
              theme={theme}
            />
          )}
        </div>
        <div className="script-statusbar">
          <span>{statusLabel}</span>
          <span className="dot-sep">·</span>
          <span>UTF-8</span>
          <span className="dot-sep">·</span>
          <span>{lineCount} 行</span>
          <span className="dot-sep">·</span>
          <span>{charCount.toLocaleString()} 字符</span>
          <span className="dot-sep">·</span>
          <span>Ren'Py 脚本</span>
          <span className="script-statusbar-right">
            {activeFile?.generated && !activeFile.overridden
              ? '内容由结构化数据生成，随舞台 / 变量 / 角色修改实时刷新'
              : '自动保存到浏览器本地；导出工程 ZIP 时写入此内容'}
          </span>
        </div>
      </div>

      <aside className="script-info panel-surface">
        <div className="script-info-head">
          <div className="asset-detail-eyebrow">FILE INFO</div>
          <div className="asset-detail-title">{activeFile?.name ?? '—'}</div>
        </div>
        <div className="script-info-meta">
          <div><span>来源</span><b>{activeFile?.generated ? (activeFile.overridden ? '自动生成 + 手动覆盖' : '自动生成') : '手写脚本'}</b></div>
          <div><span>行数</span><b>{lineCount}</b></div>
          <div><span>字符数</span><b>{charCount.toLocaleString()}</b></div>
          <div><span>换行</span><b>LF · UTF-8</b></div>
        </div>
        {activeFile?.generated && FILE_ROLE[activeFile.name] && (
          <div className="script-role-card">
            <BookOpenText size={14} />
            <div>
              <b>这个文件负责什么</b>
              <p>{FILE_ROLE[activeFile.name]}</p>
            </div>
          </div>
        )}
        {activeFile?.generated && activeFile.overridden && (
          <div className="script-warn-card">
            <AlertTriangle size={14} />
            <div>
              <b>自动生成已暂停</b>
              <p>该文件当前以手动覆盖内容导出。<code>script.rpy</code> 等生成文件不会再被结构化数据刷新。要恢复自动同步，点击工具栏的「恢复自动生成」。</p>
            </div>
          </div>
        )}
        {!activeFile?.generated && activeFile && (
          <div className="script-role-card">
            <FilePenLine size={14} />
            <div>
              <b>手写脚本</b>
              <p>这个文件完全由你维护，不会随舞台 / 变量变化自动更新。适合放置自定义 screen、角色、变换与 Python 函数。</p>
            </div>
          </div>
        )}

        <div className="script-info-block">
          <div className="script-info-block-title">注释规范</div>
          <div className="script-annotation-example">
            <div><span className="syn-comment"># [Ren'Py原生功能 | show] 123.jpg 将显示在图层上层</span></div>
            <div><span className="syn-key">show</span> <span className="syn-key">expression</span> <span className="syn-str">"123.jpg"</span> <span className="syn-key">as</span> img_123</div>
            <div><span className="syn-comment"># 关键词：show expression ... as tag zorder 20 onlayer ui</span></div>
          </div>
          <p className="script-info-p">StageLab 会为每条 Ren'Py 原生语句添加中文类型注释；关闭右上角「原生类型注释」后，自动生成文件将输出无注释的纯脚本（手动覆盖与手写文件不受影响）。</p>
        </div>

        <div className="script-info-block">
          <div className="script-info-block-title">文件如何映射到功能</div>
          <ul className="script-map-list">
            <li><span>stage</span><code>script.rpy</code></li>
            <li><span>ADV / NVL 角色</span><code>stage_characters.rpy</code></li>
            <li><span>路线 / 好感度</span><code>stage_variables.rpy</code></li>
            <li><span>镜头变换</span><code>stage_transforms.rpy</code></li>
          <li><span>闪白 / 黑边 / ui 层</span><code>stage_effects.rpy</code></li>
          <li><span>功能按钮 / 成就浏览库</span><code>stage_ui.rpy</code></li>
          <li><span>开场 / 菜单 / UI 套件</span><code>stage_frontend.rpy</code></li>
          </ul>
        </div>

        <div className="script-lint-card">
          <div className="script-lint-head">
            <span className="script-info-block-title">工程体检</span>
            {errorCount === 0 && warnCount === 0 ? (
              <span className="lint-ok"><ShieldCheck size={13} /> 全部通过</span>
            ) : (
              <span className={clsx('lint-summary', errorCount > 0 && 'has-error')}>
                {errorCount > 0 ? <AlertTriangle size={13} /> : <Info size={13} />}
                {errorCount} 错误 · {warnCount} 警告
              </span>
            )}
          </div>
          {issues.length > 0 && (
            <div className="script-lint-list">
              {issues.slice(0, 3).map((i) => (
                <div key={i.id} className={clsx('script-lint-item', `sev-${i.severity}`)}>
                  <span className="script-lint-dot" />
                  <span>{i.message}</span>
                </div>
              ))}
            </div>
          )}
          {issues.length > 0 && (
            <button type="button" className="link-btn" onClick={() => openModal('lint')}>
              查看全部 {issues.length} 条体检结果 →
            </button>
          )}
          <p className="script-info-p">
            导出前建议确保错误为 0；警告多为优化建议（例如不可达舞台、镜头特效重叠、选项缺少目标）。
          </p>
        </div>

        <div className="script-info-foot">
          <Check size={12} /> 修改即自动保存到 IndexedDB
        </div>
      </aside>
    </div>
  );
}
