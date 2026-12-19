import { useMemo, useState } from 'react';
import clsx from 'clsx';
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  Flag,
  GitBranch,
  Heart,
  Plus,
  SlidersHorizontal,
  Trash2,
  Variable as VariableIcon,
} from 'lucide-react';
import { useApp } from '../store';
import type { Project, StageEvent, VariableDef, VarCategory } from '../types';
import { CATEGORY_LABEL } from '../types';
import { computeVarsAt, initialVars } from '../lib/preview';
import { truncate } from '../lib/describe';
import { getStage } from '../lib/compiler';
import { Field, NumberInput, Segmented, Select, TextArea, TextInput, IconButton } from './common';

const CATEGORY_ORDER: VarCategory[] = ['route', 'affection', 'flag', 'resource'];
const CATEGORY_ICON: Record<VarCategory, React.ReactNode> = {
  route: <GitBranch size={13} />,
  affection: <Heart size={13} />,
  flag: <Flag size={13} />,
  resource: <SlidersHorizontal size={13} />,
};

function isValidName(name: string): boolean {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name);
}

function fmtVal(v: string | number | boolean | undefined): string {
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  if (v === undefined) return '—';
  return String(v);
}

function numericPercent(v: VariableDef, current: number | undefined): number {
  const min = typeof v.min === 'number' ? v.min : 0;
  const max = typeof v.max === 'number' ? v.max : Math.max(10, current ?? 0);
  if (max <= min) return 0;
  return Math.max(0, Math.min(1, ((current ?? Number(v.initial) ?? 0) - min) / (max - min)));
}

interface Usage {
  stageId: string;
  stageName: string;
  eventId: string;
  start: number;
  kind: 'event' | 'option';
  label: string;
  choiceEventId?: string;
}

function collectUsages(project: Project, variable: VariableDef): Usage[] {
  const out: Usage[] = [];
  for (const stage of project.stages) {
    for (const e of stage.events) {
      if (e.type === 'variable' && e.variableId === variable.id) {
        out.push({
          stageId: stage.id,
          stageName: stage.name,
          eventId: e.id,
          start: e.start,
          kind: 'event',
          label: `变量事件 · ${e.op === 'set' ? '=' : e.op === 'add' ? '+=' : e.op === 'sub' ? '-=' : '取反'} ${e.op === 'toggle' ? '' : String(e.value)}`,
        });
      }
      if (e.type === 'choice') {
        for (const o of e.options) {
          if ((o.actions || []).some((a) => a.variableId === variable.id)) {
            out.push({
              stageId: stage.id,
              stageName: stage.name,
              eventId: e.id,
              choiceEventId: e.id,
              start: e.start,
              kind: 'option',
              label: `选项「${truncate(o.text, 18)}」`,
            });
          }
        }
      }
    }
  }
  return out.sort((a, b) => a.stageName.localeCompare(b.stageName) || a.start - b.start);
}

function conditionReferences(project: Project, name: string): number {
  let count = 0;
  for (const s of project.stages) {
    for (const e of s.events) {
      if (e.type === 'choice') {
        for (const o of e.options) {
          if (o.condition && new RegExp(`\\b${name}\\b`).test(o.condition)) count++;
        }
      }
    }
  }
  return count;
}

export function VariableManager() {
  const project = useApp((s) => s.project);
  const selectedVariableId = useApp((s) => s.selectedVariableId);
  const playhead = useApp((s) => s.playhead);
  const selectedStageId = useApp((s) => s.selectedStageId);
  const previewVarsBase = useApp((s) => (s.previewVarsStageId === s.selectedStageId ? s.previewVarsBase : null));
  const addVariable = useApp((s) => s.addVariable);
  const updateVariable = useApp((s) => s.updateVariable);
  const deleteVariable = useApp((s) => s.deleteVariable);
  const selectVariable = useApp((s) => s.selectVariable);
  const selectStage = useApp((s) => s.selectStage);
  const selectEvent = useApp((s) => s.selectEvent);
  const seek = useApp((s) => s.seek);
  const setActiveTab = useApp((s) => s.setActiveTab);
  const askConfirm = useApp((s) => s.askConfirm);

  const [catFilter, setCatFilter] = useState<'all' | VarCategory>('all');

  const stage = project.stages.find((s) => s.id === selectedStageId);
  const snapshot = useMemo(() => {
    if (!stage) return initialVars(project);
    return computeVarsAt(project, stage, playhead, previewVarsBase);
  }, [project, stage, playhead, previewVarsBase]);

  const selected = project.variables.find((v) => v.id === selectedVariableId) ?? null;
  const usages = useMemo(() => (selected ? collectUsages(project, selected) : []), [project, selected]);
  const condRefs = selected ? conditionReferences(project, selected.name) : 0;

  const shown = project.variables.filter((v) => catFilter === 'all' || v.category === catFilter);
  const counts: Record<string, number> = {
    all: project.variables.length,
    route: project.variables.filter((v) => v.category === 'route').length,
    affection: project.variables.filter((v) => v.category === 'affection').length,
    flag: project.variables.filter((v) => v.category === 'flag').length,
    resource: project.variables.filter((v) => v.category === 'resource').length,
  };

  const nameValid = selected ? isValidName(selected.name) : true;
  const nameDup = selected ? project.variables.some((v) => v.id !== selected.id && v.name === selected.name) : false;
  const currentVal = selected ? snapshot[selected.name] : undefined;

  const initialControl = (v: VariableDef) => {
    if (v.type === 'bool') {
      return (
        <Segmented
          value={v.initial ? 'true' : 'false'}
          onChange={(val) => updateVariable(v.id, { initial: val === 'true' }, { mergeKey: `var:${v.id}:initial` })}
          options={[
            { value: 'false', label: 'False · 关闭' },
            { value: 'true', label: 'True · 开启' },
          ]}
        />
      );
    }
    if (v.type === 'int' || v.type === 'float') {
      return (
        <NumberInput
          value={Number(v.initial) || 0}
          onChange={(n) => updateVariable(v.id, { initial: v.type === 'int' ? Math.trunc(n) : n }, { mergeKey: `var:${v.id}:initial` })}
          step={v.type === 'int' ? 1 : 0.1}
        />
      );
    }
    return (
      <TextInput
        value={String(v.initial ?? '')}
        onChange={(s) => updateVariable(v.id, { initial: s }, { mergeKey: `var:${v.id}:initial` })}
        placeholder="字符串初值"
      />
    );
  };

  const jumpToUsage = (u: Usage) => {
    selectStage(u.stageId);
    setActiveTab('stage');
    window.setTimeout(() => {
      selectEvent(u.eventId);
      seek(u.start, { pause: true });
    }, 0);
  };

  return (
    <div className="variable-view">
      <div className="variable-main panel-surface">
        <div className="variable-top">
          <div className="view-heading">
            <div className="view-heading-icon"><VariableIcon size={18} /></div>
            <div>
              <div className="view-heading-title">变量管理器</div>
              <div className="view-heading-sub">以可视化方式管理路线标记、好感度与剧情变量；初值与类型会直接写入 <code>stage_variables.rpy</code>。</div>
            </div>
          </div>
          <button type="button" className="btn btn-primary" onClick={addVariable} title="新建一个变量：可设置类型、分类、初值、范围与说明，并用于条件或选项操作">
            <Plus size={15} /> 新建变量
          </button>
        </div>

        <div className="variable-cat-row">
          <button type="button" className={clsx('cat-chip', catFilter === 'all' && 'is-active')} onClick={() => setCatFilter('all')} title="显示全部变量">
            全部 <span>{counts.all}</span>
          </button>
          {CATEGORY_ORDER.map((c) => (
            <button key={c} type="button" className={clsx('cat-chip', `cat-${c}`, catFilter === c && 'is-active')} onClick={() => setCatFilter(c)} title={`只看「${CATEGORY_LABEL[c]}」分类的变量`}>
              {CATEGORY_ICON[c]} {CATEGORY_LABEL[c]} <span>{counts[c]}</span>
            </button>
          ))}
        </div>

        <div className="variable-list">
          {shown.length === 0 ? (
            <div className="variable-empty">
              <div className="variable-empty-icon"><VariableIcon size={28} /></div>
              <div className="variable-empty-title">{project.variables.length === 0 ? '还没有变量' : '这个分类下没有变量'}</div>
              <div className="variable-empty-sub">
                {project.variables.length === 0
                  ? '创建好感度、路线标记或剧情开关，然后在「分支」选项与时间轴变量事件中使用它们。'
                  : '切换上方的分类筛选，或新建一个变量。'}
              </div>
              <button type="button" className="btn btn-outline" onClick={addVariable}><Plus size={14} /> 新建变量</button>
            </div>
          ) : (
            shown.map((v) => {
              const isNumeric = v.type === 'int' || v.type === 'float';
              const cur = snapshot[v.name];
              const pct = isNumeric ? numericPercent(v, Number(cur ?? v.initial)) : 0;
              const active = v.id === selectedVariableId;
              return (
                <button key={v.id} type="button" className={clsx('variable-card', active && 'is-selected')} onClick={() => selectVariable(v.id)} title={`${v.name} · ${CATEGORY_LABEL[v.category]}\n点击查看定义、实时值与引用位置`}>
                  <div className={clsx('variable-card-stripe', `cat-${v.category}`)} />
                  <div className="variable-card-main">
                    <div className="variable-card-line1">
                      <span className={clsx('variable-cat-badge', `cat-${v.category}`)}>
                        {CATEGORY_ICON[v.category]} {CATEGORY_LABEL[v.category]}
                      </span>
                      <code className="variable-card-name">{v.name}</code>
                      <span className="variable-type-badge">{v.type}</span>
                    </div>
                    <div className="variable-card-desc">{v.description || '（未填写说明）'}</div>
                    <div className="variable-card-line2">
                      <span className="variable-initial">初值 <b>{fmtVal(v.initial)}</b></span>
                      <span className="variable-current-mini">当前 <b>{fmtVal(cur)}</b></span>
                      {isNumeric ? (
                        <div className="variable-mini-bar">
                          <span style={{ width: `${pct * 100}%` }} />
                        </div>
                      ) : (
                        <span className={clsx('variable-bool-dot', cur && 'is-on')}>{cur ? 'ON' : 'OFF'}</span>
                      )}
                    </div>
                  </div>
                  <ArrowUpRight size={15} className="variable-card-arrow" />
                </button>
              );
            })
          )}
        </div>
        <div className="variable-foot">
          <span><b>{stage?.name ?? '未选择舞台'}</b> · 播放头 <b>{playhead.toFixed(1)}s</b> 的变量快照会实时显示在列表中</span>
          <span className="variable-foot-right">default 语句会自动参与 Ren'Py 存档与回滚</span>
        </div>
      </div>

      <aside className="variable-detail panel-surface">
        {selected ? (
          <>
            <div className="variable-detail-head">
              <div>
                <div className="asset-detail-eyebrow">VARIABLE INSPECTOR</div>
                <div className="asset-detail-title">{selected.name}</div>
              </div>
              <IconButton
                title="删除变量"
                className="is-danger-hover"
                onClick={() =>
                  askConfirm({
                    title: `删除变量 ${selected.name}？`,
                    message: '引用它的变量事件与选项变量操作会一并删除；可通过 Ctrl+Z 撤销。',
                    confirmLabel: '删除变量',
                    danger: true,
                    onConfirm: () => deleteVariable(selected.id),
                  })
                }
              >
                <Trash2 size={15} />
              </IconButton>
            </div>

            <div className="variable-code-card">
              <div className="variable-code-label">生成的原生声明</div>
              <pre>
                <code>
                  <span className="syn-key">default</span> <span className="syn-var">{selected.name}</span> ={' '}
                  <span className="syn-num">{fmtVal(selected.initial)}</span>
                </code>
              </pre>
              <div className="variable-code-label">当前快照 · {stage?.name} @ {playhead.toFixed(1)}s</div>
              <pre>
                <code>
                  <span className="syn-var">{selected.name}</span> ={' '}
                  <span className="syn-num">{fmtVal(currentVal)}</span>
                </code>
              </pre>
            </div>

            <div className="variable-visual-card">
              <div className="variable-visual-head">
                <span className="field-label">实时可视化</span>
                <span className="variable-visual-time">播放头 {playhead.toFixed(1)}s</span>
              </div>
              {selected.type === 'int' || selected.type === 'float' ? (
                <div className="variable-meter">
                  <div className="variable-meter-value">
                    <b>{fmtVal(currentVal)}</b>
                    <span>/ {selected.max ?? '∞'}</span>
                    <span className="variable-meter-initial">初值 {fmtVal(selected.initial)}</span>
                  </div>
                  <div className="variable-meter-bar">
                    <span style={{ width: `${numericPercent(selected, Number(currentVal ?? selected.initial)) * 100}%` }} />
                    {typeof selected.min === 'number' && (
                      <i className="variable-meter-initial-mark" style={{ left: `${numericPercent(selected, Number(selected.initial)) * 100}%` }} title="初值位置" />
                    )}
                  </div>
                  <div className="variable-meter-range">
                    <span>min {selected.min ?? '—'}</span>
                    <span>max {selected.max ?? '—'}</span>
                  </div>
                </div>
              ) : selected.type === 'bool' ? (
                <div className="variable-bool-visual">
                  <span className={clsx('bool-pill', currentVal ? 'is-true' : 'is-false')}>
                    {currentVal ? <Check size={14} /> : null}
                    {currentVal ? 'True · 条件成立' : 'False · 条件不成立'}
                  </span>
                  <span className="variable-bool-note">
                    可用于路线判断：<code>if {selected.name}:</code>
                  </span>
                </div>
              ) : (
                <div className="variable-string-visual">
                  <span>{fmtVal(currentVal)}</span>
                </div>
              )}
              <div className="variable-visual-hint">在舞台时间轴上播放或拖动播放头，这里会跟随显示该时刻的变量值。</div>
            </div>

            <SectionLabel>基础定义</SectionLabel>
            <Field label="变量名（Python 标识符）" hint={!nameValid ? '变量名只能包含字母、数字、下划线，且不能以数字开头或是关键字。' : nameDup ? '变量名与其他变量重复。' : undefined}>
              <TextInput
                value={selected.name}
                onChange={(v) => updateVariable(selected.id, { name: v }, { mergeKey: `var:${selected.id}:name` })}
                mono
                invalid={!nameValid || nameDup}
              />
            </Field>
            {selected.name !== undefined && (
              <div className="field-hint field-hint-block">
                重命名不会自动改写已写好的选项条件表达式{condRefs > 0 ? `（检测到 ${condRefs} 处条件可能引用旧名）` : ''}，请一并检查 <code>if</code> 条件。
              </div>
            )}
            <div className="grid-2">
              <Field label="类型">
                <Select
                  value={selected.type}
                  onChange={(t) => {
                    const nextType = t as VariableDef['type'];
                    let initial: string | number | boolean;
                    if (nextType === 'bool') initial = Boolean(selected.initial);
                    else if (nextType === 'int') initial = Math.trunc(Number(selected.initial) || 0);
                    else if (nextType === 'float') initial = Number(selected.initial) || 0;
                    else initial = String(selected.initial ?? '');
                    updateVariable(selected.id, { type: nextType, initial }, { mergeKey: `var:${selected.id}:type` });
                  }}
                >
                  <option value="int">int · 整数</option>
                  <option value="float">float · 小数</option>
                  <option value="bool">bool · True / False</option>
                  <option value="str">str · 字符串</option>
                </Select>
              </Field>
              <Field label="分类">
                <Select
                  value={selected.category}
                  onChange={(c) => updateVariable(selected.id, { category: c as VarCategory }, { mergeKey: `var:${selected.id}:category` })}
                >
                  {CATEGORY_ORDER.map((c) => (
                    <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="初始值" hint="写入 default 语句，同时也是新存档的初始数值。">
              {initialControl(selected)}
            </Field>
            {(selected.type === 'int' || selected.type === 'float') && (
              <div className="grid-2">
                <Field label="最小值（可选）">
                  <NumberInput
                    value={selected.min ?? 0}
                    onChange={(n) => updateVariable(selected.id, { min: n }, { mergeKey: `var:${selected.id}:min` })}
                    step={selected.type === 'int' ? 1 : 0.1}
                  />
                </Field>
                <Field label="最大值（可选）">
                  <NumberInput
                    value={selected.max ?? 10}
                    onChange={(n) => updateVariable(selected.id, { max: n }, { mergeKey: `var:${selected.id}:max` })}
                    step={selected.type === 'int' ? 1 : 0.1}
                  />
                </Field>
              </div>
            )}
            <Field label="说明 / 备注">
              <TextArea
                value={selected.description ?? ''}
                onChange={(v) => updateVariable(selected.id, { description: v }, { mergeKey: `var:${selected.id}:desc` })}
                rows={2}
                placeholder="这个变量在故事里代表什么？"
              />
            </Field>
            {(selected.type === 'int' || selected.type === 'float') && typeof selected.min === 'number' && typeof selected.max === 'number' && selected.min > selected.max && (
              <div className="inline-warning"><CircleAlert size={12} /> 最小值大于最大值，区间显示会异常。</div>
            )}

            <SectionLabel>引用位置 · {usages.length}</SectionLabel>
            {usages.length === 0 && (
              <div className="variable-usage-empty">
                还没有时间轴事件或选项修改这个变量。可在时间轴点「变量」插入，或在分支选项中添加变量操作。
              </div>
            )}
            <div className="variable-usage-list">
              {usages.map((u, idx) => (
                <button key={`${u.eventId}-${idx}`} type="button" className="variable-usage-item" onClick={() => jumpToUsage(u)} title="跳转到舞台时间轴上的该事件">
                  <span className="variable-usage-kind">{u.kind === 'option' ? '选项' : '事件'}</span>
                  <span className="variable-usage-main">
                    <span className="variable-usage-label">{u.label}</span>
                    <span className="variable-usage-stage">{u.stageName} · {u.start.toFixed(1)}s</span>
                  </span>
                  <ArrowUpRight size={13} />
                </button>
              ))}
            </div>
            {condRefs > 0 && (
              <div className="field-hint field-hint-block">另有 {condRefs} 处选项条件表达式在文本中引用了 <code>{selected.name}</code>（不会出现在上方事件计数中）。</div>
            )}
            <div className="variable-tips">
              <b>路线管理提示：</b>用 bool 变量（如 <code>route_akari</code>）记录已进入的路线；用 int 变量（如 <code>affection_akari</code>）记录好感度；在选项的「显示条件」中写 <code>affection_shizuku &gt;= 6</code> 即可按数值分支。
            </div>
          </>
        ) : (
          <div className="variable-detail-empty">
            <div className="variable-empty-icon"><VariableIcon size={30} /></div>
            <div className="variable-empty-title">选择或新建一个变量</div>
            <p>变量管理器把路线标记、好感度与剧情开关以卡片形式呈现，你可以直接编辑类型、初值、取值范围与说明，并查看它在时间轴与选项中的引用位置。</p>
            <ul className="asset-guide-list">
              <li><b>路线</b> · bool，如 <code>route_akari</code></li>
              <li><b>好感度</b> · int 0–20，如 <code>affection_shizuku</code></li>
              <li><b>剧情标记</b> · bool / int，如 <code>courage</code></li>
              <li><b>资源</b> · int / str，如金币、道具名</li>
            </ul>
            <button type="button" className="btn btn-primary" onClick={addVariable}><Plus size={15} /> 新建变量</button>
          </div>
        )}
      </aside>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="inspector-section-label">{children}</div>;
}

void getStage;
