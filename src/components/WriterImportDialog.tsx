import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { AlertTriangle, ArrowRight, BookOpenText, Check, FileCode2, Info, Layers, X } from 'lucide-react';
import { useApp } from '../store';
import { Switch } from './common';
import { planWriterImport, type WriterDraft } from '../lib/writerImport';

/**
 * 导入「墨稿」写作 App 导出的 .stagewriter.json。
 * 在主界面之外以独立浮层呈现，支持 新建工程 / 追加到当前工程，并先展示解析摘要与警告。
 */
export function WriterImportDialog({
  fileName,
  draft,
  onClose,
}: {
  fileName: string;
  draft: WriterDraft;
  onClose: () => void;
}) {
  const project = useApp((s) => s.project);
  const applyWriterImport = useApp((s) => s.applyWriterImport);
  const showToast = useApp((s) => s.showToast);
  const pause = useApp((s) => s.pause);
  const [mode, setMode] = useState<'new' | 'append'>('new');
  const [includeNotes, setIncludeNotes] = useState(true);

  const planResult = useMemo(
    () => planWriterImport(draft, project, mode, { includeNotes }),
    [draft, project, mode, includeNotes],
  );
  const plan = planResult.ok ? planResult.plan : null;

  useEffect(() => {
    pause();
  }, [pause]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const handleImport = () => {
    if (!plan) {
      showToast(`导入失败：${planResult.ok ? '未知错误' : planResult.error}`, 'error');
      return;
    }
    const summary = plan.summary;
    applyWriterImport(plan);
    showToast(
      `已导入 ${summary.scenes} 个舞台 · ${summary.dialogues + summary.narrations} 条对白 / 旁白 · ${summary.choices} 个选择`,
      'success',
    );
    onClose();
  };

  const scriptsTotal = draft.project.scripts.length;
  const notesTotal = draft.project.notes?.length ?? 0;

  return (
    <div
      className="modal-overlay writer-import-overlay"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal writer-import-modal"
        style={{ width: 'min(800px, calc(100vw - 48px))' }}
        role="dialog"
        aria-modal="true"
        aria-label="导入写作 App 剧稿"
      >
        <div className="modal-head">
          <div className="modal-head-left">
            <div className="modal-head-icon">
              <BookOpenText size={17} />
            </div>
            <div>
              <div className="modal-eyebrow">FROM WRITER APP · .STAGEWRITER.JSON</div>
              <div className="modal-title">导入写作 App 剧稿</div>
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭" title="关闭对话框（Esc）">
            <X size={17} />
          </button>
        </div>
        <div className="modal-body writer-import-body">
          <div className="writer-import-file">
            <div className="writer-import-file-icon">
              <FileCode2 size={19} />
            </div>
            <div className="writer-import-file-text">
              <strong>{draft.project.name?.trim() || '未命名手稿'}</strong>
              <span>
                {fileName} · {scriptsTotal} 个手稿 · {notesTotal} 条灵感便签
              </span>
            </div>
            <span className="writer-import-badge">墨稿</span>
          </div>

          <div className="writer-import-modes" role="group" aria-label="导入方式">
            <button
              type="button"
              className={clsx('writer-import-mode', mode === 'new' && 'is-selected')}
              aria-pressed={mode === 'new'}
              onClick={() => setMode('new')}
              data-import-mode="new"
            >
              <span className="writer-import-mode-radio">{mode === 'new' && <Check size={13} />}</span>
              <span className="writer-import-mode-text">
                <strong>新建工程</strong>
                <em>把导入内容作为新的 StageLab 工程打开。当前工程「{project.name}」会被替换，历史记录清空。</em>
              </span>
              {mode === 'new' && <span className="writer-import-mode-flag">推荐</span>}
            </button>
            <button
              type="button"
              className={clsx('writer-import-mode', mode === 'append' && 'is-selected')}
              aria-pressed={mode === 'append'}
              onClick={() => setMode('append')}
              data-import-mode="append"
            >
              <span className="writer-import-mode-radio">{mode === 'append' && <Check size={13} />}</span>
              <span className="writer-import-mode-text">
                <strong>追加到当前工程</strong>
                <em>保留当前工程的 {project.stages.length} 个舞台，把导入场景追加在路线图末尾，并按需补充角色与占位背景。</em>
              </span>
            </button>
          </div>

          {mode === 'new' && (
            <div className="writer-import-note is-warn">
              <AlertTriangle size={14} />
              <span>新建工程会替换当前编辑器中的工程数据（不会删除写作 App 里的原稿）。建议先在工程菜单「导出工程 JSON」备份当前工程。</span>
            </div>
          )}

          <label className="writer-import-option">
            <Switch checked={includeNotes} onChange={setIncludeNotes} label="同时把灵感便签保存为手写注释文件" size="sm" />
            <span>在「脚本」页生成 {includeNotes ? 'writer_notes.rpy' : '（不生成）'}；内容全部为 Ren&apos;Py 注释，不影响导出脚本。</span>
          </label>

          {!plan ? (
            <div className="writer-import-error">
              <AlertTriangle size={15} />
              <div>
                <strong>无法导入</strong>
                <p>{planResult.ok ? '未知错误' : planResult.error}</p>
              </div>
            </div>
          ) : (
            <>
              <div className="writer-import-summary" aria-label="导入摘要">
                <div><strong>{plan.summary.scenes}</strong><span>舞台（场景）</span></div>
                <div><strong>{plan.summary.dialogues + plan.summary.narrations}</strong><span>对白 / 旁白事件</span></div>
                <div><strong>{plan.summary.choices}</strong><span>选择事件</span></div>
                <div><strong>{plan.summary.options}</strong><span>选项</span></div>
                <div><strong>{plan.summary.charactersAdded}</strong><span>新增角色</span></div>
              </div>
              <div className="writer-import-meta">
                <Info size={13} />
                <span>
                  {mode === 'new'
                    ? `将创建新工程「${plan.projectName}」`
                    : `将追加 ${plan.summary.scenes} 个舞台到「${project.name}」（原 ${project.stages.length} → ${plan.project.stages.length}）`}
                  {' · '}自动创建 {plan.summary.placeholderAsset ? 1 : 0} 张占位背景
                  {plan.summary.autoTargets > 0 ? ` · ${plan.summary.autoTargets} 个结尾选项自动指向下一场景` : ''}
                  {plan.summary.notesImported > 0 ? ` · ${plan.summary.notesImported} 条灵感便签写入 ${plan.summary.notesFile}` : ''}
                  {plan.summary.notesNotImported > 0 ? ` · ${plan.summary.notesNotImported} 条灵感便签未导入` : ''}
                </span>
              </div>
              <div className="writer-import-stages" aria-label="将生成的舞台">
                <span className="writer-import-stages-label">将生成舞台</span>
                <div className="writer-import-stage-list">
                  {plan.importedStages.slice(0, 8).map((stage) => (
                    <span key={stage.id} className="writer-import-stage-chip">
                      {stage.name}
                      <em>{stage.scriptTitle}</em>
                    </span>
                  ))}
                  {plan.importedStages.length > 8 && (
                    <span className="writer-import-stage-more">… 还有 {plan.importedStages.length - 8} 个舞台</span>
                  )}
                </div>
              </div>
              {plan.warnings.length > 0 && (
                <div className="writer-import-warnings">
                  <div className="writer-import-warnings-head">
                    <Layers size={13} /> 解析提示（{plan.warnings.length}）
                  </div>
                  <div className="writer-import-warning-list">
                    {plan.warnings.map((warning, index) => (
                      <div key={`${index}-${warning}`} className="writer-import-warning">
                        <Info size={12} />
                        <span>{warning}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="writer-import-map">
                <div className="writer-import-map-head">导入映射</div>
                <div className="writer-import-map-row">
                  <span><code>【场景】标题</code></span>
                  <ArrowRight size={12} />
                  <span>舞台（label 自动生成；续接默认后继）</span>
                </div>
                <div className="writer-import-map-row">
                  <span><code>角色名：台词</code> / 无冒号行</span>
                  <ArrowRight size={12} />
                  <span>ADV 对白 / 旁白事件（依次排到时间轴）</span>
                </div>
                <div className="writer-import-map-row">
                  <span><code>【选项】</code> + <code>- 选项</code></span>
                  <ArrowRight size={12} />
                  <span>选择事件；<code>- 选项 -&gt; 场景标题</code> 会连到对应舞台</span>
                </div>
              </div>
            </>
          )}
        </div>
        <div className="modal-foot">
          <div className="modal-foot-note">
            舞台背景为占位图，导入后可在「舞台」页替换；选择目标可在「路线图」中调整。原生 Ren&apos;Py 资源与脚本请在导出后由 Lint 验收。
          </div>
          <div className="modal-foot-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary writer-import-confirm"
              disabled={!plan}
              onClick={handleImport}
            >
              <BookOpenText size={15} /> {mode === 'new' ? '创建新工程并导入' : '追加到当前工程'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
