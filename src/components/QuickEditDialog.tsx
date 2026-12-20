import { useState } from 'react';
import { BookOpenText, MessageSquare, Plus, Save, X } from 'lucide-react';
import { useApp } from '../store';
import type { CharacterDef, DialogueEvent, NvlEvent, Project } from '../types';
import { IconButton, NumberInput, Select, TextArea, TextInput } from './common';
import { ModalShell } from './ModalShell';

function charLabel(c: CharacterDef): string {
  return `${c.displayName || c.id}（${c.id}）${c.kind === 'nvl' ? ' · NVL' : ' · ADV'}${c.isNarrator ? ' · 旁白' : ''}`;
}

function QuickCharacterSelect({
  project,
  value,
  onChange,
  nvlOnly = false,
  className,
}: {
  project: Project;
  value: string;
  onChange: (v: string) => void;
  nvlOnly?: boolean;
  className?: string;
}) {
  const list = nvlOnly ? project.characters.filter((c) => c.kind === 'nvl') : project.characters;
  const current = project.characters.find((c) => c.id === value);
  const needCurrent = !list.some((c) => c.id === value);
  return (
    <Select value={value} onChange={onChange} className={className} ariaLabel="说话角色">
      {list.map((c) => (
        <option key={c.id} value={c.id}>{charLabel(c)}</option>
      ))}
      {needCurrent && (
        <option value={value}>
          {current ? `${charLabel(current)} · 非 NVL` : `（缺失角色）${value}`}
        </option>
      )}
    </Select>
  );
}

function DialogueQuickBody({
  project,
  event,
  onClose,
}: {
  project: Project;
  event: DialogueEvent;
  onClose: () => void;
}) {
  const updateEvent = useApp((s) => s.updateEvent);
  const showToast = useApp((s) => s.showToast);
  const [characterId, setCharacterId] = useState(event.characterId);
  const [text, setText] = useState(event.text);
  const [start, setStart] = useState(event.start);
  const [duration, setDuration] = useState(event.duration);

  const apply = () => {
    updateEvent(event.id, {
      characterId,
      text,
      start: Math.max(0, start),
      duration: Math.max(0.1, duration),
    } as Partial<DialogueEvent>);
    showToast('已保存对白修改', 'success');
    onClose();
  };

  return (
    <ModalShell
      title="快速编辑对白"
      eyebrow="QUICK EDIT · DIALOGUE"
      icon={<MessageSquare size={18} />}
      onClose={onClose}
      width={620}
      className="quick-edit-dialog"
      footer={
        <>
          <div className="modal-foot-note">Ctrl + Enter 保存 · Esc 取消 · 可用 Ctrl+Z 撤销</div>
          <div className="modal-foot-actions">
            <button type="button" className="btn btn-ghost quick-edit-cancel" onClick={onClose}>
              取消
            </button>
            <button type="button" className="btn btn-primary quick-edit-save" onClick={apply}>
              <Save size={14} /> 保存修改
            </button>
          </div>
        </>
      }
    >
      <div
        className="quick-edit-body"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            apply();
          }
        }}
      >
        <div className="quick-edit-meta">
          <div className="quick-edit-field quick-edit-speaker-field">
            <span className="field-label">说话角色</span>
            <QuickCharacterSelect project={project} value={characterId} onChange={setCharacterId} className="quick-edit-speaker" />
          </div>
          <div className="quick-edit-field quick-edit-time-field">
            <span className="field-label">起点</span>
            <NumberInput value={start} onChange={setStart} min={0} step={0.1} suffix="s" />
          </div>
          <div className="quick-edit-field quick-edit-time-field">
            <span className="field-label">时长</span>
            <NumberInput value={duration} onChange={setDuration} min={0.1} step={0.1} suffix="s" />
          </div>
        </div>
        <label className="quick-edit-field">
          <span className="field-label">对白内容</span>
          <TextArea
            value={text}
            onChange={setText}
            rows={5}
            autoFocus
            className="quick-edit-text"
            placeholder="输入对白…支持 {w}、{b} 等 Ren'Py 文本标签"
          />
        </label>
        <div className="quick-edit-tip">
          快速编辑只修改角色、台词与时间；需要调整备注、检查生成代码或打开完整属性时，可使用时间轴右键菜单中的「打开完整属性」。
        </div>
      </div>
    </ModalShell>
  );
}

function NvlQuickBody({
  project,
  event,
  onClose,
}: {
  project: Project;
  event: NvlEvent;
  onClose: () => void;
}) {
  const updateEvent = useApp((s) => s.updateEvent);
  const showToast = useApp((s) => s.showToast);
  const [start, setStart] = useState(event.start);
  const [duration, setDuration] = useState(event.duration);
  const [title, setTitle] = useState(event.overlayTitle ?? '');
  const [lines, setLines] = useState(() => event.lines.map((ln) => ({ ...ln })));
  const nvlChars = project.characters.filter((c) => c.kind === 'nvl');
  const fallbackChar =
    nvlChars.find((c) => !c.isNarrator)?.id ?? nvlChars.find((c) => c.isNarrator)?.id ?? event.lines[0]?.characterId ?? '';

  const setLine = (idx: number, patch: Partial<NvlEvent['lines'][number]>) => {
    setLines((prev) => prev.map((ln, i) => (i === idx ? { ...ln, ...patch } : ln)));
  };
  const apply = () => {
    updateEvent(event.id, {
      start: Math.max(0, start),
      duration: Math.max(0.5, duration),
      overlayTitle: title,
      lines: lines.filter((ln) => ln.characterId),
    } as Partial<NvlEvent>);
    showToast('已保存 NVL 页面修改', 'success');
    onClose();
  };

  return (
    <ModalShell
      title="快速编辑 NVL 页面"
      eyebrow="QUICK EDIT · NVL PAGE"
      icon={<BookOpenText size={18} />}
      onClose={onClose}
      width={680}
      className="quick-edit-dialog"
      footer={
        <>
          <div className="modal-foot-note">Ctrl + Enter 保存 · Esc 取消 · 可用 Ctrl+Z 撤销</div>
          <div className="modal-foot-actions">
            <button type="button" className="btn btn-ghost quick-edit-cancel" onClick={onClose}>
              取消
            </button>
            <button type="button" className="btn btn-primary quick-edit-save" onClick={apply}>
              <Save size={14} /> 保存修改
            </button>
          </div>
        </>
      }
    >
      <div
        className="quick-edit-body"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            apply();
          }
        }}
      >
        <div className="quick-edit-meta">
          <div className="quick-edit-field grow">
            <span className="field-label">页标题 / 场景名</span>
            <TextInput value={title} onChange={setTitle} placeholder="例如：旧校舍 · 雨还没停" />
          </div>
          <div className="quick-edit-field quick-edit-time-field">
            <span className="field-label">起点</span>
            <NumberInput value={start} onChange={setStart} min={0} step={0.1} suffix="s" />
          </div>
          <div className="quick-edit-field quick-edit-time-field">
            <span className="field-label">时长</span>
            <NumberInput value={duration} onChange={setDuration} min={0.5} step={0.1} suffix="s" />
          </div>
        </div>
        <div className="quick-edit-nvl-head">
          <span className="field-label">NVL 行 <span className="count-pill">{lines.length}</span></span>
          <button
            type="button"
            className="btn btn-mini"
            onClick={() => setLines((prev) => [...prev, { characterId: fallbackChar, text: '新的 NVL 行。' }])}
          >
            <Plus size={13} /> 添加行
          </button>
        </div>
        <div className="quick-edit-nvl-lines">
          {lines.map((ln, idx) => (
            <div key={idx} className="quick-edit-nvl-line">
              <div className="quick-edit-nvl-line-head">
                <span className="line-badge">#{idx + 1}</span>
                <QuickCharacterSelect
                  project={project}
                  value={ln.characterId}
                  onChange={(v) => setLine(idx, { characterId: v })}
                  nvlOnly
                />
                <IconButton
                  title="删除这一行"
                  className="is-danger-hover"
                  onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <X size={13} />
                </IconButton>
              </div>
              <TextArea
                value={ln.text}
                onChange={(v) => setLine(idx, { text: v })}
                rows={2}
                autoFocus={idx === 0}
                placeholder="这一行显示的文字…"
              />
            </div>
          ))}
        </div>
        <div className="quick-edit-tip">
          快速编辑用于修改标题、时间与每行台词；角色管理、复古视觉开关与完整属性仍在右侧检查器中。
        </div>
      </div>
    </ModalShell>
  );
}

/** 全局「快速编辑」弹窗：由右键菜单 / 时间轴快捷入口触发，只作用于当前选中舞台中的事件。 */
export function QuickEditDialog({ eventId }: { eventId: string }) {
  const project = useApp((s) => s.project);
  const selectedStageId = useApp((s) => s.selectedStageId);
  const closeQuickEdit = useApp((s) => s.closeQuickEdit);
  const stage = project.stages.find((s) => s.id === selectedStageId);
  const event = stage?.events.find((e) => e.id === eventId);
  if (!event) return null;
  if (event.type === 'dialogue') {
    return <DialogueQuickBody key={event.id} project={project} event={event} onClose={closeQuickEdit} />;
  }
  if (event.type === 'nvl') {
    return <NvlQuickBody key={event.id} project={project} event={event} onClose={closeQuickEdit} />;
  }
  return null;
}
