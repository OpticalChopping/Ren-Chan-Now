import { useMemo } from 'react';
import clsx from 'clsx';
import { CircleAlert, GitBranch, Info, Plus, Trash2 } from 'lucide-react';
import type { ChoiceEvent, ChoiceOption, Project, Stage, StageEvent, VarAction, VariableDef } from '../types';
import { CATEGORY_LABEL } from '../types';
import { getStage, getVariable } from '../lib/compiler';
import { evaluateExpression } from '../lib/expr';
import { initialVars } from '../lib/preview';
import { makeChoiceOption, uid } from '../lib/factories';
import { useApp } from '../store';
import { Field, NumberInput, Select, Switch, TextArea, TextInput, IconButton } from './common';

const BRANCH_COLORS = ['#ffc66d', '#ff8a9b', '#7dd3fc', '#b59cff', '#7ee0b0', '#ff9d7a'];

function defaultValueFor(v: VariableDef | undefined, op: VarAction['op']): string | number | boolean {
  if (!v) return 0;
  if (op === 'toggle') return true;
  if (v.type === 'bool') return true;
  if (v.type === 'int' || v.type === 'float') return 1;
  return '';
}

export function ChoiceInspector({
  project,
  stage,
  event,
  patch,
}: {
  project: Project;
  stage: Stage;
  event: ChoiceEvent;
  patch: (p: Partial<StageEvent>, mergeKey?: string) => void;
}) {
  const selectEvent = useApp((s) => s.selectEvent);
  const selectStage = useApp((s) => s.selectStage);
  const setActiveTab = useApp((s) => s.setActiveTab);
  const scope = useMemo(() => initialVars(project), [project]);
  const options = event.options;
  const setOptions = (next: ChoiceOption[], key = 'options') => patch({ options: next }, key);
  const updateOption = (idx: number, p: Partial<ChoiceOption>, key?: string) => {
    setOptions(options.map((o, i) => (i === idx ? { ...o, ...p } : o)), `opt-${idx}-${key ?? Object.keys(p).join(',')}`);
  };

  const addOption = () => {
    const next = makeChoiceOption(`选项 ${options.length + 1}`);
    setOptions([...options, next], 'add-option');
  };
  const removeOption = (idx: number) => {
    setOptions(options.filter((_, i) => i !== idx), `rm-opt-${idx}`);
  };
  const moveOption = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= options.length) return;
    const next = options.slice();
    [next[idx], next[j]] = [next[j], next[idx]];
    setOptions(next, `move-opt-${idx}`);
  };

  const addAction = (idx: number) => {
    const v = project.variables[0];
    if (!v) return;
    const action: VarAction = { variableId: v.id, op: 'set', value: defaultValueFor(v, 'set') };
    updateOption(idx, { actions: [...(options[idx].actions || []), action] }, 'add-action');
  };
  const updateAction = (idx: number, aIdx: number, p: Partial<VarAction>, key?: string) => {
    const list = (options[idx].actions || []).map((a, i) => (i === aIdx ? { ...a, ...p } : a));
    updateOption(idx, { actions: list }, `action-${aIdx}-${key ?? Object.keys(p).join(',')}`);
  };
  const removeAction = (idx: number, aIdx: number) => {
    updateOption(idx, { actions: (options[idx].actions || []).filter((_, i) => i !== aIdx) }, `rm-action-${aIdx}`);
  };

  return (
    <>
      <Field label="时间轴">
        <div className="grid-2">
          <div className="input-affix">
            <span>起点</span>
            <NumberInput value={event.start} onChange={(v) => patch({ start: Math.max(0, v) }, 'start')} min={0} step={0.1} suffix="s" />
          </div>
          <div className="input-affix">
            <span>预览窗口</span>
            <NumberInput value={event.duration} onChange={(v) => patch({ duration: Math.max(0.5, v) }, 'duration')} min={0.5} step={0.1} suffix="s" />
          </div>
        </div>
      </Field>
      <div className="field-hint field-hint-block">
        到达选项起点时预览会自动暂停，以便点击各选项验证分支。Ren'Py 的 menu 会一直等待玩家选择，duration 只影响时间轴与预览窗口。
      </div>
      <Field label="提示语（显示在选项上方）">
        <TextArea value={event.prompt} onChange={(v) => patch({ prompt: v }, 'prompt')} rows={2} placeholder="例如：要怎么做？" />
      </Field>
      <div className="toggle-row">
        <div>
          <div className="field-label">NVL 风格菜单</div>
          <div className="field-hint">勾选后导出为 <code>menu (nvl=True):</code>，选项会接在全屏 NVL 文本之后；普通场景保持关闭。</div>
        </div>
        <Switch checked={event.nvlMenu} onChange={(v) => patch({ nvlMenu: v }, 'nvlMenu')} />
      </div>

      <div className="choice-option-head">
        <div className="field-label">
          <GitBranch size={13} /> 选项与分支
          <span className="count-pill">{options.length}</span>
        </div>
        <button type="button" className="btn btn-mini" onClick={addOption} title="为这次选择添加一个选项分支（menu 中的一个选项）"><Plus size={13} /> 添加选项</button>
      </div>

      {project.variables.length === 0 && (
        <div className="callout is-subtle">
          <Info size={14} />
          <div>
            还没有变量，所以暂时不能在选项里修改好感度或路线标记。
            <button type="button" className="link-btn" onClick={() => setActiveTab('variables')}>去变量管理器创建</button>
          </div>
        </div>
      )}

      <div className="choice-option-list">
        {options.map((o, idx) => {
          const color = BRANCH_COLORS[idx % BRANCH_COLORS.length];
          const cond = o.condition?.trim() ?? '';
          const condResult = cond ? evaluateExpression(cond, scope) : { ok: true };
          const target = getStage(project, o.targetStageId);
          return (
            <div key={o.id} className="choice-option-card" style={{ ['--branch-color' as string]: color }}>
              <div className="choice-option-card-head">
                <span className="choice-branch-badge" style={{ background: color }}>
                  {String.fromCharCode(65 + (idx % 26))}
                </span>
                <span className="choice-option-card-title">选项 {idx + 1}</span>
                <div className="choice-option-card-tools">
                  <IconButton title="上移：调整该选项在菜单中的显示顺序" disabled={idx === 0} onClick={() => moveOption(idx, -1)}><span className="tiny-arrow">↑</span></IconButton>
                  <IconButton title="下移：调整该选项在菜单中的显示顺序" disabled={idx === options.length - 1} onClick={() => moveOption(idx, 1)}><span className="tiny-arrow">↓</span></IconButton>
                  <IconButton title="删除这个选项；至少保留一个选项" className="is-danger-hover" disabled={options.length <= 1} onClick={() => removeOption(idx)}><Trash2 size={13} /></IconButton>
                </div>
              </div>
              <TextInput value={o.text} onChange={(v) => updateOption(idx, { text: v }, 'text')} placeholder="选项文本" />
              <div className="choice-target-row">
                <span className="choice-target-label">跳转到</span>
                <Select
                  value={o.targetStageId ?? ''}
                  onChange={(v) => updateOption(idx, { targetStageId: v || null }, 'target')}
                  className="grow"
                >
                  <option value="">（不跳转 · 继续后续语句）</option>
                  {project.stages.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}{s.id === stage.id ? '（当前舞台）' : ''}
                    </option>
                  ))}
                </Select>
                {target && (
                  <button type="button" className="btn btn-mini" title={`打开目标舞台「${target.name}」，查看该分支的完整演出`} onClick={() => { selectStage(target.id); selectEvent(null); }}>
                    打开
                  </button>
                )}
              </div>
              {o.targetStageId === stage.id && <div className="inline-warning">目标指向当前舞台自身，会造成无限循环。</div>}
              <div className="choice-cond-row">
                <span className="choice-target-label" title="Python 表达式；为真时选项才显示">显示条件 if</span>
                <TextInput
                  value={o.condition ?? ''}
                  onChange={(v) => updateOption(idx, { condition: v }, 'condition')}
                  placeholder="留空 = 总是显示，例如：affection_shizuku >= 3"
                  mono
                  invalid={!condResult.ok}
                />
              </div>
              {!condResult.ok && (
                <div className="inline-warning">
                  <CircleAlert size={12} /> 条件表达式无法解析：{condResult.error}
                </div>
              )}
              <div className="choice-actions-head">
                <span className="choice-target-label">选择后修改变量</span>
                <button type="button" className="link-btn" onClick={() => addAction(idx)} disabled={project.variables.length === 0} title="选择一个变量，在玩家选中该选项时修改它（好感度、路线标记等）">
                  <Plus size={12} /> 添加变量操作
                </button>
              </div>
              {(o.actions || []).length === 0 && (
                <div className="choice-actions-empty">不修改变量 · 选中时直接 {target ? `jump ${target.label}` : '继续执行'}</div>
              )}
              {(o.actions || []).map((a, aIdx) => {
                const v = getVariable(project, a.variableId);
                const opList: Array<{ value: VarAction['op']; label: string }> =
                  v?.type === 'bool'
                    ? [
                        { value: 'set', label: '设为 =' },
                        { value: 'toggle', label: '取反 = not' },
                      ]
                    : [
                        { value: 'set', label: '设为 =' },
                        { value: 'add', label: '+=' },
                        { value: 'sub', label: '-=' },
                      ];
                return (
                  <div key={aIdx} className="choice-action-row">
                    <Select
                      value={a.variableId}
                      onChange={(id) => {
                        const nv = getVariable(project, id);
                        const op: VarAction['op'] = nv?.type === 'bool' ? 'set' : 'add';
                        updateAction(idx, aIdx, { variableId: id, op, value: defaultValueFor(nv, op) }, 'var');
                      }}
                      className="grow"
                    >
                      {!v && <option value={a.variableId}>（变量缺失）{a.variableId}</option>}
                      {project.variables.map((item) => (
                        <option key={item.id} value={item.id}>{item.name} · {CATEGORY_LABEL[item.category]}</option>
                      ))}
                    </Select>
                    <Select
                      value={a.op}
                      onChange={(op) => {
                        const nextOp = op as VarAction['op'];
                        updateAction(idx, aIdx, { op: nextOp, value: nextOp === 'toggle' ? true : defaultValueFor(v, nextOp) }, 'op');
                      }}
                      className="op-select"
                    >
                      {opList.map((op) => (
                        <option key={op.value} value={op.value}>{op.label}</option>
                      ))}
                    </Select>
                    {a.op === 'toggle' ? (
                      <span className="choice-action-noop">取反</span>
                    ) : v?.type === 'bool' ? (
                      <Select value={a.value ? 'true' : 'false'} onChange={(s) => updateAction(idx, aIdx, { value: s === 'true' }, 'value')} className="value-select">
                        <option value="true">True</option>
                        <option value="false">False</option>
                      </Select>
                    ) : v?.type === 'int' || v?.type === 'float' ? (
                      <NumberInput
                        value={Number(a.value) || 0}
                        onChange={(n) => updateAction(idx, aIdx, { value: v?.type === 'int' ? Math.trunc(n) : n }, 'value')}
                        step={v?.type === 'int' ? 1 : 0.1}
                        className="value-select"
                      />
                    ) : v?.type === 'str' ? (
                      <TextInput value={String(a.value ?? '')} onChange={(s) => updateAction(idx, aIdx, { value: s }, 'value')} className="value-select" />
                    ) : (
                      <NumberInput value={Number(a.value) || 0} onChange={(n) => updateAction(idx, aIdx, { value: n }, 'value')} className="value-select" />
                    )}
                    <IconButton title="移除这条变量操作" className="is-danger-hover" onClick={() => removeAction(idx, aIdx)}><Trash2 size={12} /></IconButton>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="callout">
        <GitBranch size={14} />
        <div>
          条件与变量操作都会原样写入 <code>menu</code>：<br />
          <code>"{options[0]?.text || '选项'}" if {options[0]?.condition?.trim() || '条件'}:</code><br />
          {options[0]?.actions && options[0].actions.length > 0 ? `$ ${getVariable(project, options[0].actions[0].variableId)?.name ?? 'var'} ...` : '$ var = ...'}
          <br />
          <code>jump {targetLabelOrPlaceholder(project, options[0])}</code>
        </div>
      </div>
      <div className="field-hint field-hint-block">
        提示：目标连线也会显示在「路线图」的连线器中；也可以在路线图拖动节点右侧端口快速修改默认后继。
      </div>
    </>
  );
}

function targetLabelOrPlaceholder(project: Project, option: ChoiceOption | undefined): string {
  const t = getStage(project, option?.targetStageId);
  return t?.label ?? 'stage_next';
}
