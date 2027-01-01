import React, { useMemo } from 'react';
import clsx from 'clsx';
import {
  ArrowLeft,
  BookOpenText,
  Check,
  CircleAlert,
  Code2,
  Copy,
  EyeOff,
  GitBranch,
  Image as ImageIcon,
  Info,
  Layers,
  MessageSquare,
  Music2,
  PanelsTopLeft,
  Plus,
  Sparkles,
  Trash2,
  Type,
  UserRound,
  Variable as VariableIcon,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../store';
import type {
  Asset,
  AudioEvent,
  BackgroundEvent,
  CharacterDef,
  ChoiceEvent,
  DialogueEvent,
  EffectEvent,
  EffectType,
  EntranceType,
  HideEvent,
  NvlEvent,
  Project,
  Stage,
  StageEvent,
  SpriteEvent,
  TransitionName,
  UiSwitchEvent,
  VariableDef,
  VariableEvent,
} from '../types';
import {
  EFFECT_LABEL,
  ENTRANCE_LABEL,
  EVENT_LABEL,
  EVENT_LABEL as EVENT_TYPE_LABEL,
  TRANSITION_LABEL,
  KIND_LABEL,
  CATEGORY_LABEL,
} from '../types';
import {
  compileSingleEvent,
  computeStageLength,
  getAsset,
  getCharacter,
  getStage,
  getVariable,
} from '../lib/compiler';
import { validateProject } from '../lib/validator';
import {
  Field,
  NumberInput,
  SectionTitle,
  Segmented,
  Select,
  SliderField,
  Switch,
  TextArea,
  TextInput,
  Checkbox,
  Badge,
  IconButton,
} from './common';
import { ChoiceInspector } from './ChoiceEditor';
import { uiSetAtTime } from '../lib/frontend';
import {
  ASSET_PLACEMENT_OPTIONS,
  assetDefaultPlacementSummary,
  isPositionPreset,
  normalizePositionPreset,
  POSITION_PRESET_AT,
  POSITION_PRESET_LABEL,
} from '../lib/placement';

// ------------------------------------------------------------------------------------------------
// shared bits
// ------------------------------------------------------------------------------------------------

function eventIcon(type: StageEvent['type'], event?: StageEvent) {
  const size = 15;
  switch (type) {
    case 'dialogue':
      return <MessageSquare size={size} />;
    case 'nvl':
      return <BookOpenText size={size} />;
    case 'sprite':
      return <Layers size={size} />;
    case 'hide':
      return <EyeOff size={size} />;
    case 'background':
      return <ImageIcon size={size} />;
    case 'effect':
      return <Sparkles size={size} />;
    case 'audio':
      return event && event.type === 'audio' && event.channel === 'bgm' ? <Music2 size={size} /> : <Volume2 size={size} />;
    case 'choice':
      return <GitBranch size={size} />;
    case 'variable':
      return <VariableIcon size={size} />;
    case 'ui_switch':
      return <PanelsTopLeft size={size} />;
    default:
      return <Layers size={size} />;
  }
}

function eventDisplayTitle(event: StageEvent): string {
  if (event.type === 'audio') return event.channel === 'bgm' ? 'BGM 音频' : '音效';
  return EVENT_TYPE_LABEL[event.type] ?? '事件';
}

function charOptionLabel(c: CharacterDef): string {
  return `${c.displayName || c.id}（${c.id}）${c.kind === 'nvl' ? ' · NVL' : ' · ADV'}${c.isNarrator ? ' · 旁白' : ''}`;
}

function CharacterSelect({
  project,
  value,
  onChange,
  kind,
  allowAll = false,
}: {
  project: Project;
  value: string;
  onChange: (v: string) => void;
  kind?: 'adv' | 'nvl';
  allowAll?: boolean;
}) {
  const adv = project.characters.filter((c) => c.kind === 'adv');
  const nvl = project.characters.filter((c) => c.kind === 'nvl');
  const known = project.characters.some((c) => c.id === value);
  return (
    <Select value={value} onChange={onChange}>
      {!known && <option value={value}>（缺失角色）{value}</option>}
      {allowAll ? (
        <>
          {adv.length > 0 && (
            <optgroup label="ADV 角色">
              {adv.map((c) => (
                <option key={c.id} value={c.id}>{charOptionLabel(c)}</option>
              ))}
            </optgroup>
          )}
          {nvl.length > 0 && (
            <optgroup label="NVL 角色（kind=nvl）">
              {nvl.map((c) => (
                <option key={c.id} value={c.id}>{charOptionLabel(c)}</option>
              ))}
            </optgroup>
          )}
        </>
      ) : (
        (kind === 'nvl' ? nvl : adv).map((c) => (
          <option key={c.id} value={c.id}>{charOptionLabel(c)}</option>
        ))
      )}
    </Select>
  );
}

function AssetSelect({
  project,
  value,
  onChange,
  kinds,
  allowMissing = true,
}: {
  project: Project;
  value: string;
  onChange: (id: string) => void;
  kinds: Asset['kind'][];
  allowMissing?: boolean;
}) {
  const list = project.assets.filter((a) => kinds.includes(a.kind));
  const known = project.assets.some((a) => a.id === value);
  return (
    <Select value={value} onChange={onChange}>
      {allowMissing && !value && <option value="">（未选择）</option>}
      {!known && value && <option value={value}>（素材缺失）{value}</option>}
      {kinds.length > 1
        ? kinds.map((k) => {
            const group = list.filter((a) => a.kind === k);
            if (!group.length) return null;
            return (
              <optgroup key={k} label={KIND_LABEL[k]}>
                {group.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </optgroup>
            );
          })
        : list.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
    </Select>
  );
}

function TimingFields({
  start,
  duration,
  onStart,
  onDuration,
  durationLabel = '时长',
  durationHint,
}: {
  start: number;
  duration?: number;
  onStart: (v: number) => void;
  onDuration?: (v: number) => void;
  durationLabel?: string;
  durationHint?: string;
}) {
  return (
    <Field label="时间轴" hint={durationHint}>
      <div className={clsx('grid-2', duration === undefined && 'single')}>
        <div className="input-affix">
          <span>起点</span>
          <NumberInput value={start} onChange={(v) => onStart(Math.max(0, v))} min={0} step={0.1} suffix="s" />
        </div>
        {duration !== undefined && onDuration && (
          <div className="input-affix">
            <span>{durationLabel}</span>
            <NumberInput value={duration} onChange={(v) => onDuration(Math.max(0.1, v))} min={0.1} step={0.1} suffix="s" />
          </div>
        )}
      </div>
    </Field>
  );
}

function CodeDetails({ project, stage, event }: { project: Project; stage: Stage; event: StageEvent }) {
  const snippet = useMemo(() => compileSingleEvent(project, stage, event), [project, stage, event]);
  return (
    <details className="code-details">
      <summary title="展开查看这个事件在当前舞台中生成的 Ren'Py 原生语句与注释">
        <Code2 size={14} /> 查看此事件生成的 Ren'Py 代码
      </summary>
      <pre className="code-snippet">{snippet}</pre>
      <div className="code-details-foot">按时间轴起点升序编译；同一时刻的 UI 切换点会先于其他事件执行，其余保持列表顺序。</div>
    </details>
  );
}

function EventHeader({
  project,
  stage,
  event,
}: {
  project: Project;
  stage: Stage;
  event: StageEvent;
}) {
  const selectEvent = useApp((s) => s.selectEvent);
  const removeEvent = useApp((s) => s.removeEvent);
  const duplicateEvent = useApp((s) => s.duplicateEvent);
  const askConfirm = useApp((s) => s.askConfirm);
  const title = eventDisplayTitle(event);
  return (
    <div className="inspector-head">
      <button type="button" className="back-link" onClick={() => selectEvent(null)} title="返回舞台设置">
        <ArrowLeft size={14} /> 舞台设置
      </button>
      <div className="inspector-head-row">
        <div className="inspector-title">
          <span className="inspector-title-icon">{eventIcon(event.type, event)}</span>
          <div>
            <div className="inspector-title-main">{title}</div>
            <div className="inspector-title-sub">事件 #{event.id.slice(-8)} · {EVENT_TYPE_LABEL[event.type]}</div>
          </div>
        </div>
        <div className="inspector-head-actions">
          <IconButton title="复制事件（起点 +0.5s）" onClick={() => duplicateEvent(event.id)}>
            <Copy size={14} />
          </IconButton>
          <IconButton
            title="删除事件"
            className="is-danger-hover"
            onClick={() =>
              askConfirm({
                title: '删除这个事件？',
                message: "删除后可用 Ctrl+Z 撤销；它对应的 Ren'Py 语句会从生成脚本中移除。",
                confirmLabel: '删除事件',
                danger: true,
                onConfirm: () => removeEvent(event.id),
              })
            }
          >
            <Trash2 size={14} />
          </IconButton>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------
// event inspectors
// ------------------------------------------------------------------------------------------------

function DialogueInspector({ project, event, patch }: { project: Project; event: DialogueEvent; patch: (p: Partial<StageEvent>, mergeKey?: string) => void }) {
  const char = getCharacter(project, event.characterId);
  const isNvl = char?.kind === 'nvl';
  return (
    <>
      <TimingFields
        start={event.start}
        duration={event.duration}
        onStart={(v) => patch({ start: v }, 'start')}
        onDuration={(v) => patch({ duration: v }, 'duration')}
      />
      <Field label="说话角色" hint={isNvl ? '该角色是 NVL 角色；普通 ADV 对白建议改用 ADV 角色，或把内容放进「NVL 段落」。' : undefined}>
        <CharacterSelect project={project} value={event.characterId} onChange={(v) => patch({ characterId: v }, 'character')} allowAll />
      </Field>
      <Field label="对白内容" hint="支持 Ren'Py 文本标签（如 {w}、{b}）与变量插值（[] 会自动转义为 [[ 防止误解析）。">
        <TextArea value={event.text} onChange={(v) => patch({ text: v }, 'text')} rows={4} placeholder="输入对白…" />
      </Field>
      <Field label="导演备注（只写入注释）">
        <TextInput value={event.note ?? ''} onChange={(v) => patch({ note: v }, 'note')} placeholder="可选：记录这段对白的演出意图" />
      </Field>
      <div className="callout">
        <Info size={14} />
        <div>
          <strong>ADV 对白</strong> 导出为 <code>{char?.id ?? event.characterId} "{event.text.slice(0, 12)}{event.text.length > 12 ? '…' : ''}"</code>。
          对白在 Ren'Py 中会等待玩家点击，<code>时长</code> 仅用于时间轴宽度与自动预览节奏。
        </div>
      </div>
    </>
  );
}

function NvlInspector({ project, event, patch }: { project: Project; event: NvlEvent; patch: (p: Partial<StageEvent>, mergeKey?: string) => void }) {
  const openModal = useApp((s) => s.openModal);
  const nvlChars = project.characters.filter((c) => c.kind === 'nvl');
  const nvlNarrator = nvlChars.find((c) => c.isNarrator);
  const fallbackChar = nvlChars.find((c) => !c.isNarrator)?.id ?? nvlNarrator?.id ?? '';
  const setLine = (idx: number, p: Partial<NvlEvent['lines'][number]>, key: string) => {
    patch({ lines: event.lines.map((ln, i) => (i === idx ? { ...ln, ...p } : ln)) }, `line${idx}-${key}`);
  };
  const addLine = () => {
    patch({ lines: [...event.lines, { characterId: fallbackChar, text: '新的 NVL 行。' }] }, 'add-line');
  };
  const removeLine = (idx: number) => {
    patch({ lines: event.lines.filter((_, i) => i !== idx) }, `rm-line-${idx}`);
  };
  const moveLine = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= event.lines.length) return;
    const next = event.lines.slice();
    [next[idx], next[j]] = [next[j], next[idx]];
    patch({ lines: next }, `move-line-${idx}`);
  };
  return (
    <>
      <TimingFields
        start={event.start}
        duration={event.duration}
        onStart={(v) => patch({ start: v }, 'start')}
        onDuration={(v) => patch({ duration: v }, 'duration')}
        durationHint="NVL 页的停留时长；Ren'Py 中每行仍然等待玩家点击，这里用于时间轴排布与预览自动翻页。"
      />
      <Field label="页标题 / 场景名">
        <TextInput value={event.overlayTitle ?? ''} onChange={(v) => patch({ overlayTitle: v }, 'title')} placeholder="例如：旧校舍 · 雨还没停" />
      </Field>
      <div className="nvl-lines-head">
        <span className="field-label">NVL 行 <span className="count-pill">{event.lines.length}</span></span>
        <button type="button" className="btn btn-mini" onClick={addLine} title="在这一页 NVL 文本末尾追加一行台词">
          <Plus size={13} /> 添加行
        </button>
      </div>
      {nvlChars.length === 0 && (
        <div className="callout is-warning">
          <CircleAlert size={14} />
          <div>
            工程里还没有 <code>kind=nvl</code> 的角色，NVL 段落无法正确排版。
            <button type="button" className="link-btn" onClick={() => openModal('characters')}>打开角色管理</button>
          </div>
        </div>
      )}
      <div className="nvl-line-editor-list">
        {event.lines.map((ln, i) => {
          const c = getCharacter(project, ln.characterId);
          return (
            <div key={i} className="nvl-line-editor">
              <div className="nvl-line-editor-head">
                <span className="line-badge">#{i + 1}</span>
                <Select
                  value={ln.characterId}
                  onChange={(v) => setLine(i, { characterId: v }, 'character')}
                  className="grow"
                >
                  {nvlChars.map((cc) => (
                    <option key={cc.id} value={cc.id}>{charOptionLabel(cc)}</option>
                  ))}
                  {!c && <option value={ln.characterId}>（缺失角色）{ln.characterId}</option>}
                  {c && c.kind !== 'nvl' && <option value={ln.characterId}>{charOptionLabel(c)} · 非 NVL</option>}
                </Select>
                <IconButton title="上移" disabled={i === 0} onClick={() => moveLine(i, -1)}><span className="tiny-arrow">↑</span></IconButton>
                <IconButton title="下移" disabled={i === event.lines.length - 1} onClick={() => moveLine(i, 1)}><span className="tiny-arrow">↓</span></IconButton>
                <IconButton title="删除这一行" className="is-danger-hover" onClick={() => removeLine(i)}><X size={13} /></IconButton>
              </div>
              {c && c.kind !== 'nvl' && (
                <div className="inline-warning">该角色不是 NVL 角色（kind=nvl）；导出为 NVL 行时不会按全屏页排版。</div>
              )}
              <TextArea value={ln.text} onChange={(v) => setLine(i, { text: v }, 'text')} rows={2} placeholder="这一行显示的文字…" />
            </div>
          );
        })}
      </div>
      <div className="toggle-row">
        <div>
          <div className="field-label">复古 NVL 视觉预览</div>
          <div className="field-hint">在预览中使用 90 年代 PC 游戏风格的全屏文字页（扫描线、衬线字、页码）；导出脚本依赖 Ren'Py 的 nvl 界面。</div>
        </div>
        <Switch checked={event.retro ?? true} onChange={(v) => patch({ retro: v }, 'retro')} />
      </div>
      <Field label="导演备注（只写入注释）">
        <TextInput value={event.note ?? ''} onChange={(v) => patch({ note: v }, 'note')} placeholder="可选" />
      </Field>
      <div className="callout">
        <BookOpenText size={14} />
        <div>
          <strong>混排原理：</strong> 编译为 <code>nvl show dissolve → nvl clear → 多行 NVL 对白 → nvl clear → nvl hide dissolve</code>，
          之后的下一条 ADV 对白会自动使用底部对话框。NVL 行必须使用带 <code>kind=nvl</code> 的角色（如 <code>shizuku_nvl</code>）。
        </div>
      </div>
    </>
  );
}

function SpriteInspector({ project, stage, event, patch }: { project: Project; stage: Stage; event: SpriteEvent; patch: (p: Partial<StageEvent>, mergeKey?: string) => void }) {
  const asset = getAsset(project, event.assetId);
  const tagValid = /^[A-Za-z_][A-Za-z0-9_]*$/.test(event.tag);
  const selectEvent = useApp((s) => s.selectEvent);
  const updateAsset = useApp((s) => s.updateAsset);
  const showToast = useApp((s) => s.showToast);
  const eventPreset = normalizePositionPreset(event.positionPreset);

  const setPlacementMode = (value: string) => {
    if (value === 'custom') patch({ positionPreset: null }, 'placement');
    else if (isPositionPreset(value)) patch({ positionPreset: value }, 'placement');
  };

  const savePlacementAsDefault = () => {
    if (!asset) {
      showToast('素材缺失，无法保存默认位置。', 'error');
      return;
    }
    if (eventPreset) {
      updateAsset(
        asset.id,
        { positionPreset: eventPreset },
        { mergeKey: `asset:${asset.id}:default-placement` },
      );
      showToast(
        `已将「${asset.name}」的默认摆放设为 Ren'Py 引擎预设 ${POSITION_PRESET_LABEL[eventPreset]}（${POSITION_PRESET_AT[eventPreset]}）；以后新调用会使用它。`,
        'success',
      );
    } else {
      updateAsset(
        asset.id,
        { defaultX: event.x, defaultY: event.y, positionPreset: null },
        { mergeKey: `asset:${asset.id}:default-placement` },
      );
      showToast(
        `已将当前 ${Math.round(event.x * 100)}% / ${Math.round(event.y * 100)}% 设为「${asset.name}」的默认位置；已有事件保持不变。`,
        'success',
      );
    }
  };
  return (
    <>
      <Field label="素材" hint={asset ? `${KIND_LABEL[asset.kind]} · ${asset.width ?? '?'}×${asset.height ?? '?'} · 导出路径 ${asset.fileName}` : '素材缺失，请重新选择。'}>
        <AssetSelect
          project={project}
          value={event.assetId}
          onChange={(id) => patch({ assetId: id }, 'asset')}
          kinds={event.layer === 'ui' ? ['ui', 'sprite', 'background'] : ['sprite', 'ui', 'background']}
        />
      </Field>
      <div className="grid-2">
        <Field label="图像 tag" hint={tagValid ? '用于 show / hide 与替换同 tag 的图像' : '仅允许字母、数字、下划线，且不能以数字开头'}>
          <TextInput value={event.tag} onChange={(v) => patch({ tag: v }, 'tag')} mono invalid={!tagValid} />
        </Field>
        <Field label="图层">
          <Segmented
            size="sm"
            value={event.layer}
            onChange={(v) => patch({ layer: v, zorder: v === 'ui' ? 75 : 20 }, 'layer')}
            options={[
              { value: 'sprite', label: '立绘 master' },
              { value: 'ui', label: 'UI ui 层' },
            ]}
          />
        </Field>
      </div>
      <div className="callout">
        <Layers size={14} />
        <div>
          {event.layer === 'ui'
            ? 'UI 叠加图显示在自定义 ui 图层（renpy.add_layer("ui", above="master")），scene 清空 master 时不会被移除，且不参与镜头震动/推拉。'
            : '立绘显示在 master 图层（zorder 控制前后关系）。在画布上可以直接拖动立绘，或拖动选中框角上的圆点缩放（自动选用画面内可见的角）。'}
        </div>
      </div>
      <SectionTitle title="位置与外观" icon={<Sparkles size={13} />} />
      <Field
        label="摆放方式（仅此事件）"
        hint={
          eventPreset
            ? `导出使用 Ren'Py 内建 ${POSITION_PRESET_AT[eventPreset]}（水平对齐 + 底部对齐）；X / Y 已停用。`
            : '当前使用这个事件自己的 X / Y 中心点。切换到左 / 中 / 右会直接使用 Ren\'Py 内建变换；不影响素材默认。'
        }
      >
        <Segmented
          size="sm"
          value={eventPreset ?? 'custom'}
          onChange={setPlacementMode}
          options={ASSET_PLACEMENT_OPTIONS}
        />
      </Field>
      <div className="grid-2">
        <SliderField label="X 位置" value={event.x} min={0} max={1} step={0.005} disabled={eventPreset !== null} onChange={(v) => patch({ x: v, positionPreset: null }, 'x')} format={(v) => `${Math.round(v * 100)}%`} />
        <SliderField label="Y 位置" value={event.y} min={0} max={1} step={0.005} disabled={eventPreset !== null} onChange={(v) => patch({ y: v, positionPreset: null }, 'y')} format={(v) => `${Math.round(v * 100)}%`} />
        <SliderField label="缩放" value={event.scale} min={0.1} max={2.5} step={0.01} onChange={(v) => patch({ scale: v }, 'scale')} format={(v) => `${(v * 100).toFixed(0)}%`} />
        <SliderField label="不透明度" value={event.opacity} min={0} max={1} step={0.01} onChange={(v) => patch({ opacity: v }, 'opacity')} format={(v) => `${Math.round(v * 100)}%`} />
        <SliderField label="旋转" value={event.rotation} min={-180} max={180} step={1} onChange={(v) => patch({ rotation: v }, 'rotation')} format={(v) => `${v.toFixed(0)}°`} />
        <Field label="Z 顺序">
          <NumberInput value={event.zorder} onChange={(v) => patch({ zorder: Math.round(v) }, 'zorder')} step={1} />
        </Field>
      </div>
      <div className="placement-default-box">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          data-action="set-asset-default-position"
          onClick={savePlacementAsDefault}
          disabled={!asset}
        >
          <Check size={13} /> 设为该素材默认位置
        </button>
        <div className="field-hint">
          素材「{asset?.name ?? '缺失'}」当前默认：{assetDefaultPlacementSummary(asset)}。这里只改变以后新插入的该素材；已有事件（包括本事件的单独拖动）不会被改写。
        </div>
      </div>
      <div className="toggle-row">
        <div>
          <div className="field-label">水平翻转</div>
          <div className="field-hint">导出为 xzoom 负值 / yzoom 正值。</div>
        </div>
        <Switch checked={event.flipX} onChange={(v) => patch({ flipX: v }, 'flip')} />
      </div>
      <SectionTitle title="入场动画" icon={<Sparkles size={13} />} />
      <div className="grid-2">
        <Field label="动画类型">
          <Select value={event.entrance} onChange={(v) => patch({ entrance: v as EntranceType }, 'entrance')}>
            {(Object.keys(ENTRANCE_LABEL) as EntranceType[]).map((k) => (
              <option key={k} value={k}>{ENTRANCE_LABEL[k]}</option>
            ))}
          </Select>
        </Field>
        <Field label="动画时长">
          <NumberInput value={event.entranceDuration} onChange={(v) => patch({ entranceDuration: Math.max(0.05, v) }, 'entranceDuration')} min={0.05} step={0.05} suffix="s" />
        </Field>
      </div>
      {event.entrance !== 'none' && (
        <SliderField
          label="动画强度"
          value={event.intensity}
          min={0}
          max={1}
          step={0.01}
          onChange={(v) => patch({ intensity: v }, 'intensity')}
          format={(v) => `${Math.round(v * 100)}%`}
        />
      )}
      {event.entrance !== 'none' && (
        <div className="field-hint field-hint-block">
          {event.entrance.startsWith('slide') ? '强度 = 滑入距离（屏幕宽度的比例）；' : event.entrance.startsWith('zoom') ? '强度 = 缩放幅度；' : ''}
          ATL 使用 <code>easein</code> 从起始状态过渡到目标位置/缩放/透明度。详情见代码预览。
        </div>
      )}
      <Field label="导演备注（只写入注释）">
        <TextInput value={event.note ?? ''} onChange={(v) => patch({ note: v }, 'note')} placeholder="可选" />
      </Field>
      <div className="callout is-subtle">
        <Info size={14} />
        <div>
          需要让它退场时，把播放头移到希望隐藏的时刻，点击时间轴上方的「隐藏」按钮（会为该 tag 生成 <code>hide</code> 事件）。当前 tag：
          <button type="button" className="link-btn" onClick={() => selectEvent(event.id)}>{event.tag}</button>
        </div>
      </div>
    </>
  );
}

function HideInspector({ project, stage, event, patch }: { project: Project; stage: Stage; event: HideEvent; patch: (p: Partial<StageEvent>, mergeKey?: string) => void }) {
  const tags = useMemo(() => {
    const forLayer = stage.events.filter((e): e is SpriteEvent => e.type === 'sprite' && e.layer === event.layer).map((e) => e.tag);
    return Array.from(new Set([...forLayer, event.tag]));
  }, [stage.events, event.layer, event.tag]);
  return (
    <>
      <TimingFields start={event.start} duration={event.duration} onStart={(v) => patch({ start: v }, 'start')} onDuration={(v) => patch({ duration: v }, 'duration')} />
      <div className="grid-2">
        <Field label="隐藏的 tag">
          <Select value={event.tag} onChange={(v) => patch({ tag: v }, 'tag')}>
            {tags.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
            {!tags.includes(event.tag) && <option value={event.tag}>{event.tag}（未找到显示事件）</option>}
          </Select>
        </Field>
        <Field label="图层">
          <Segmented
            size="sm"
            value={event.layer}
            onChange={(v) => patch({ layer: v }, 'layer')}
            options={[
              { value: 'sprite', label: 'master' },
              { value: 'ui', label: 'ui 层' },
            ]}
          />
        </Field>
      </div>
      <Field label="退场转场" hint="hide 之后追加 with 语句；没有满足“立绘/UI 点”的退出动画，需要更复杂的效果可用特效或 ATL。">
        <Select value={event.transition} onChange={(v) => patch({ transition: v as TransitionName }, 'transition')}>
          {(Object.keys(TRANSITION_LABEL) as TransitionName[]).map((k) => (
            <option key={k} value={k}>{TRANSITION_LABEL[k]}</option>
          ))}
        </Select>
      </Field>
      <Field label="导演备注（只写入注释）">
        <TextInput value={event.note ?? ''} onChange={(v) => patch({ note: v }, 'note')} placeholder="可选" />
      </Field>
    </>
  );
}

function BackgroundInspector({ project, event, patch }: { project: Project; event: BackgroundEvent; patch: (p: Partial<StageEvent>, mergeKey?: string) => void }) {
  const asset = getAsset(project, event.assetId);
  return (
    <>
      <TimingFields start={event.start} duration={event.duration} onStart={(v) => patch({ start: v }, 'start')} onDuration={(v) => patch({ duration: v }, 'duration')} durationLabel="切换时长" />
      <Field label="新背景素材" hint={asset ? `导出路径：${asset.fileName}` : '素材缺失'}>
        <AssetSelect project={project} value={event.assetId} onChange={(id) => patch({ assetId: id }, 'asset')} kinds={['background']} allowMissing={false} />
      </Field>
      <Field label="转场" hint="导出为 show expression ... as stage_bg zorder -100 → with <转场>；不会清空 master 上的立绘。">
        <Select value={event.transition} onChange={(v) => patch({ transition: v as TransitionName }, 'transition')}>
          {(Object.keys(TRANSITION_LABEL) as TransitionName[]).map((k) => (
            <option key={k} value={k}>{TRANSITION_LABEL[k]}</option>
          ))}
        </Select>
      </Field>
      <div className="callout">
        <ImageIcon size={14} />
        <div>
          舞台开场背景在「舞台设置」里决定；这里是 <strong>舞台中途换背景</strong>。脚本通过 <code>show ... as stage_bg zorder -100</code> 保留已有立绘与 UI。
        </div>
      </div>
    </>
  );
}

function EffectInspector({ event, patch }: { event: EffectEvent; patch: (p: Partial<StageEvent>, mergeKey?: string) => void }) {
  const detail: Record<EffectType, string> = {
    flash: '生成 show screen fx_flash(duration, peak, color)，由 stage_effects.rpy 中的全屏闪白 screen 自动淡出并隐藏。',
    shake: '生成 camera at fx_shake(duration, strength)，对 master 图层施加衰减震动；strength ≈ 32 × 强度 px。',
    zoom: '生成 camera at fx_zoom(duration, strength)，镜头推近 14% × 强度后回落；作用于 master 图层。',
    blur: '生成 camera at fx_blur(duration, strength)，模糊强度 ≈ 14 × 强度，随后恢复清晰。',
    letterbox: '生成 show screen fx_letterbox(duration, height)，上下黑边淡入、停留、淡出；height = 4% + 强度 × 10%。',
  };
  const isCamera = event.effect === 'shake' || event.effect === 'zoom' || event.effect === 'blur';
  return (
    <>
      <TimingFields
        start={event.start}
        duration={event.effect === 'letterbox' ? Math.max(0.8, event.duration) : event.duration}
        onStart={(v) => patch({ start: v }, 'start')}
        onDuration={(v) => patch({ duration: Math.max(event.effect === 'letterbox' ? 0.8 : 0.1, v) }, 'duration')}
      />
      <Field label="特效类型">
        <div className="effect-grid">
          {(Object.keys(EFFECT_LABEL) as EffectType[]).map((k) => (
            <button
              key={k}
              type="button"
              className={clsx('effect-chip', event.effect === k && 'is-active')}
              title={`切换为「${EFFECT_LABEL[k]}」特效：${k === 'flash' ? '全屏闪白' : k === 'shake' ? '镜头震动' : k === 'zoom' ? '镜头推近再回落' : k === 'blur' ? '镜头模糊后恢复清晰' : '上下电影黑边淡入淡出'}`}
              onClick={() =>
                patch(
                  k === 'letterbox' && event.duration < 0.8 ? { effect: k, duration: 1.8 } : { effect: k },
                  'effect',
                )
              }
            >
              {EFFECT_LABEL[k]}
            </button>
          ))}
        </div>
      </Field>
      <SliderField
        label="强度"
        value={event.intensity}
        min={0}
        max={1}
        step={0.01}
        onChange={(v) => patch({ intensity: v }, 'intensity')}
        format={(v) => `${Math.round(v * 100)}%`}
      />
      <div className="effect-meter">
        <span className="effect-meter-fill" style={{ width: `${Math.round(event.intensity * 100)}%` }} />
        <span className="effect-meter-mark" style={{ left: '25%' }} />
        <span className="effect-meter-mark" style={{ left: '50%' }} />
        <span className="effect-meter-mark" style={{ left: '75%' }} />
      </div>
      <div className="callout">
        <Sparkles size={14} />
        <div>
          <strong>{EFFECT_LABEL[event.effect]}</strong>：{detail[event.effect]}
          {isCamera && <div className="callout-sub">镜头特效在 Ren'Py 中共享 camera 状态，请不要让两个 camera 特效时间重叠；体检会给出警告。</div>}
        </div>
      </div>
      <Field label="导演备注（只写入注释）">
        <TextInput value={event.note ?? ''} onChange={(v) => patch({ note: v }, 'note')} placeholder="可选：记录这个特效的情绪意图" />
      </Field>
    </>
  );
}

function AudioInspector({ project, stage, event, patch }: { project: Project; stage: Stage; event: AudioEvent; patch: (p: Partial<StageEvent>, mergeKey?: string) => void }) {
  const asset = getAsset(project, event.assetId);
  const isBgm = event.channel === 'bgm';
  const changeChannel = (channel: 'bgm' | 'sfx') => {
    const pool = project.assets.filter((a) => (channel === 'bgm' ? a.kind === 'bgm' || a.kind === 'voice' : a.kind === 'sfx' || a.kind === 'voice'));
    const currentOk = asset && (channel === 'bgm' ? asset.kind === 'bgm' || asset.kind === 'voice' : asset.kind === 'sfx' || asset.kind === 'voice');
    const nextAsset = currentOk ? asset : pool[0];
    patch(
      {
        channel,
        assetId: nextAsset?.id,
        loop: channel === 'bgm',
        volume: channel === 'bgm' ? 0.72 : 0.5,
        fadeIn: channel === 'bgm' ? 1.2 : 0,
        fadeOut: channel === 'bgm' ? 1.2 : 0,
        duration: channel === 'sfx' ? (nextAsset?.duration ?? 2.0) : event.duration,
      },
      'channel',
    );
  };
  const audioAssets = project.assets.filter((a) => (isBgm ? a.kind === 'bgm' || a.kind === 'voice' : a.kind === 'sfx' || a.kind === 'voice' || a.kind === 'bgm'));
  return (
    <>
      <TimingFields
        start={event.start}
        duration={event.channel === 'sfx' && event.action === 'play' ? event.duration : undefined}
        onStart={(v) => patch({ start: v }, 'start')}
        onDuration={(v) => patch({ duration: Math.max(0.1, v) }, 'duration')}
        durationLabel="片段时长"
        durationHint="SFX 的时长用于时间轴显示与自动预览触发；BGM 的循环状态由首个播放事件持续到下一次播放/停止或舞台结束。"
      />
      <div className="grid-2">
        <Field label="通道">
          <Segmented
            size="sm"
            value={event.channel}
            onChange={(v) => changeChannel(v as 'bgm' | 'sfx')}
            options={[
              { value: 'bgm', label: 'BGM / music' },
              { value: 'sfx', label: 'SFX / sound' },
            ]}
          />
        </Field>
        <Field label="动作">
          <Segmented
            size="sm"
            value={event.action}
            onChange={(v) => {
              const action = v as 'play' | 'stop';
              if (action === 'play' && !event.assetId) {
                const first = audioAssets[0];
                patch({ action, assetId: first?.id, duration: event.channel === 'sfx' ? (first?.duration ?? 2) : event.duration }, 'action');
              } else {
                patch({ action }, 'action');
              }
            }}
            options={[
              { value: 'play', label: '播放' },
              { value: 'stop', label: '停止' },
            ]}
          />
        </Field>
      </div>
      {event.action === 'play' && (
        <Field label="音频素材" hint={asset ? `导出路径：${asset.fileName}${asset.duration ? ` · ${asset.duration.toFixed(2)}s` : ''}` : '请选择音频'}>
          <Select
            value={event.assetId ?? ''}
            onChange={(id) => {
              const nextAsset = project.assets.find((a) => a.id === id);
              patch({ assetId: id, ...(event.channel === 'sfx' && nextAsset?.duration ? { duration: nextAsset.duration } : {}) }, 'asset');
            }}
          >
            {!event.assetId && <option value="">（未选择）</option>}
            {!asset && event.assetId && <option value={event.assetId}>（素材缺失）{event.assetId}</option>}
            {audioAssets.map((a) => (
              <option key={a.id} value={a.id}>{KIND_LABEL[a.kind]} · {a.name}</option>
            ))}
          </Select>
        </Field>
      )}
      <SliderField label="音量" value={event.volume} min={0} max={1} step={0.01} onChange={(v) => patch({ volume: v }, 'volume')} format={(v) => `${Math.round(v * 100)}%`} />
      <div className="grid-2">
        {event.action === 'play' ? (
          <Field label="淡入">
            <NumberInput value={event.fadeIn} onChange={(v) => patch({ fadeIn: Math.max(0, v) }, 'fadeIn')} min={0} step={0.1} suffix="s" />
          </Field>
        ) : (
          <div />
        )}
        <Field label="淡出（旧音轨）">
          <NumberInput value={event.fadeOut} onChange={(v) => patch({ fadeOut: Math.max(0, v) }, 'fadeOut')} min={0} step={0.1} suffix="s" />
        </Field>
      </div>
      <div className="toggle-row">
        <div>
          <div className="field-label">循环播放</div>
          <div className="field-hint">{isBgm ? 'BGM 导出带 loop；关闭则写 noloop。' : 'SFX 一般不需要循环；循环 SFX 会在 sound 通道持续。'}</div>
        </div>
        <Switch checked={event.loop} onChange={(v) => patch({ loop: v }, 'loop')} />
      </div>
      {event.action === 'play' && asset && (
        <div className="audio-inline-preview">
          <Volume2 size={14} />
          <span>素材「{asset.name}」{asset.duration ? ` · ${asset.duration.toFixed(1)}s` : ''} · 将导出为 {isBgm ? 'play music' : 'play sound'}</span>
        </div>
      )}
      <Field label="导演备注（只写入注释）">
        <TextInput value={event.note ?? ''} onChange={(v) => patch({ note: v }, 'note')} placeholder="可选" />
      </Field>
      <div className="callout">
        <Volume2 size={14} />
        <div>
          {isBgm ? (
            <>BGM 导出为 <code>play music "路径" fadein/fadeout loop volume</code>；停止使用 <code>stop music fadeout</code>。新 BGM 会替换当前 music 通道。</>
          ) : (
            <>音效导出为 <code>play sound "路径" volume</code>；Ren'Py 的 sound 通道同时只播放一个文件，重叠音效建议错开或改用 <code>audio</code> 通道。</>
          )}
        </div>
      </div>
      <div className="field-hint field-hint-block">舞台：{stage.name}</div>
    </>
  );
}

function VariableEventInspector({ project, event, patch }: { project: Project; event: VariableEvent; patch: (p: Partial<StageEvent>, mergeKey?: string) => void }) {
  const setActiveTab = useApp((s) => s.setActiveTab);
  const v = getVariable(project, event.variableId);
  const opOptions: Array<{ value: VariableEvent['op']; label: string }> =
    v?.type === 'bool'
      ? [
          { value: 'toggle', label: '取反（not）' },
          { value: 'set', label: '设为' },
        ]
      : [
          { value: 'add', label: '增加 +=' },
          { value: 'sub', label: '减少 -=' },
          { value: 'set', label: '设为 =' },
        ];
  const changeVar = (id: string) => {
    const nv = getVariable(project, id);
    if (!nv) return;
    const op: VariableEvent['op'] = nv.type === 'bool' ? 'toggle' : 'add';
    const value = nv.type === 'bool' ? true : 1;
    patch({ variableId: id, op, value }, 'variable');
  };
  const changeOp = (op: VariableEvent['op']) => {
    if (op === 'toggle') patch({ op, value: true }, 'op');
    else if (op === 'set') patch({ op, value: v?.type === 'bool' ? true : v?.type === 'str' ? '' : 0 }, 'op');
    else patch({ op, value: 1 }, 'op');
  };
  const valueControl = () => {
    if (!v) return <TextInput value={String(event.value)} onChange={(s) => patch({ value: s }, 'value')} />;
    if (event.op === 'toggle') return <div className="field-hint field-hint-block">取反时无需填写数值。</div>;
    if (v.type === 'bool') {
      return (
        <Select value={event.value ? 'true' : 'false'} onChange={(s) => patch({ value: s === 'true' }, 'value')}>
          <option value="true">True</option>
          <option value="false">False</option>
        </Select>
      );
    }
    if (v.type === 'int' || v.type === 'float') {
      return <NumberInput value={Number(event.value) || 0} onChange={(n) => patch({ value: v.type === 'int' ? Math.trunc(n) : n }, 'value')} step={v.type === 'int' ? 1 : 0.1} />;
    }
    return <TextInput value={String(event.value ?? '')} onChange={(s) => patch({ value: s }, 'value')} />;
  };
  return (
    <>
      <TimingFields start={event.start} onStart={(v2) => patch({ start: v2 }, 'start')} durationHint="变量操作是瞬时语句；duration 仅用于时间轴标记宽度。" />
      <Field label="变量">
        <Select value={event.variableId} onChange={changeVar}>
          {!v && <option value={event.variableId}>（变量缺失）{event.variableId}</option>}
          {project.variables.map((item) => (
            <option key={item.id} value={item.id}>{item.name} · {CATEGORY_LABEL[item.category]}</option>
          ))}
        </Select>
      </Field>
      <div className="grid-2">
        <Field label="操作">
          <Select value={event.op} onChange={(s) => changeOp(s as VariableEvent['op'])}>
            {opOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </Select>
        </Field>
        <Field label="值">{valueControl()}</Field>
      </div>
      {!v && (
        <div className="callout is-warning">
          <CircleAlert size={14} />
          <div>引用的变量不存在。<button type="button" className="link-btn" onClick={() => setActiveTab('variables')}>去变量管理器创建</button></div>
        </div>
      )}
      <div className="callout">
        <VariableIcon size={14} />
        <div>导出为 <code>$ {v?.name ?? 'variable'} {event.op === 'set' ? '=' : event.op === 'add' ? '+=' : event.op === 'sub' ? '-=' : '= not'} ...</code>，可直接改变路线、好感度与剧情标记。</div>
      </div>
      <Field label="导演备注（只写入注释）">
        <TextInput value={event.note ?? ''} onChange={(v2) => patch({ note: v2 }, 'note')} placeholder="可选" />
      </Field>
    </>
  );
}

function UiSwitchInspector({
  project,
  stage,
  event,
  patch,
}: {
  project: Project;
  stage: Stage;
  event: UiSwitchEvent;
  patch: (p: Partial<StageEvent>, mergeKey?: string) => void;
}) {
  const beforeId = uiSetAtTime(project, stage, Math.max(0, event.start - 0.0001));
  const beforeSet = project.uiSets.find((s) => s.id === beforeId);
  const targetSet = project.uiSets.find((s) => s.id === event.uiSetId);
  const defaultSet = project.uiSets[0];
  return (
    <>
      <TimingFields
        start={event.start}
        onStart={(v) => patch({ start: Math.max(0, v) }, 'start')}
        durationHint="UI 切换点是时间轴上的坐标点；duration 仅用于片段显示宽度，不影响切换时机。"
      />
      <Field
        label="切换为"
        hint="执行到这个坐标点后，后续舞台、菜单与舞台按钮持续使用所选 UI，直到下一个 UI 切换点。"
      >
        <Select value={event.uiSetId} onChange={(v) => patch({ uiSetId: v }, 'uiSetId')}>
          {!targetSet && <option value={event.uiSetId}>（套件缺失）{event.uiSetId || '（空）'}</option>}
          {project.uiSets.map((set, index) => (
            <option key={set.id} value={set.id}>
              {set.name || set.id}{index === 0 ? ' · 默认（新游戏开始）' : ''}{set.condition.trim() ? ' · 含备用条件' : ''}
            </option>
          ))}
        </Select>
      </Field>
      {!targetSet && (
        <div className="callout is-warning">
          <CircleAlert size={14} />
          <div>此切换点引用的 UI 套件不存在；导出时会回退为默认 UI，请重新选择。</div>
        </div>
      )}
      <div className="callout">
        <PanelsTopLeft size={14} />
        <div>
          新游戏开始时默认使用 <b>「{defaultSet?.name ?? '默认 UI'}」</b>；执行到此点前生效的是
          <b>「{beforeSet?.name ?? defaultSet?.name ?? '默认 UI'}」</b>，此后切换为
          <b>「{targetSet?.name ?? '（套件缺失）'}」</b>并持续生效。导出为
          <code> $ stagelab_active_ui_set = …</code>，随存档 / 回滚保存。
        </div>
      </div>
      <Field label="导演备注（只写入注释）">
        <TextInput value={event.note ?? ''} onChange={(v) => patch({ note: v }, 'note')} placeholder="可选" />
      </Field>
    </>
  );
}

// ------------------------------------------------------------------------------------------------
// stage settings
// ------------------------------------------------------------------------------------------------

function StageSettings({ project, stage }: { project: Project; stage: Stage }) {
  const updateStage = useApp((s) => s.updateStage);
  const setStartStage = useApp((s) => s.setStartStage);
  const duplicateStage = useApp((s) => s.duplicateStage);
  const deleteStage = useApp((s) => s.deleteStage);
  const askConfirm = useApp((s) => s.askConfirm);
  const openModal = useApp((s) => s.openModal);
  const setActiveTab = useApp((s) => s.setActiveTab);
  const selectStage = useApp((s) => s.selectStage);
  const bg = getAsset(project, stage.backgroundAssetId);
  const labelValid = /^[A-Za-z_][A-Za-z0-9_]*$/.test(stage.label || '');
  const labelDuplicate = project.stages.some((s) => s.id !== stage.id && s.label === stage.label);
  const actualLen = computeStageLength(stage);
  const issues = useMemo(() => validateProject(project).filter((i) => i.stageId === stage.id), [project, stage.id]);
  const isStart = project.startStageId === stage.id;
  const backgrounds = project.assets.filter((a) => a.kind === 'background');
  const stageChoices = stage.events.filter((e): e is ChoiceEvent => e.type === 'choice');
  return (
    <>
      <div className="inspector-head">
        <div className="inspector-head-row">
          <div className="inspector-title">
            <span className="inspector-title-icon"><ImageIcon size={15} /></span>
            <div>
              <div className="inspector-title-main">舞台设置</div>
              <div className="inspector-title-sub">修改舞台名称、背景、转场与默认后继路线</div>
            </div>
          </div>
          <div className="inspector-head-actions">
            <IconButton title="复制舞台" onClick={() => duplicateStage(stage.id)}><Copy size={14} /></IconButton>
            <IconButton
              title="删除舞台"
              className="is-danger-hover"
              onClick={() =>
                askConfirm({
                  title: `删除舞台「${stage.name}」？`,
                  message: '所有指向该舞台的默认后继与选项跳转会被清空，舞台内事件也会一并删除。可通过 Ctrl+Z 撤销。',
                  confirmLabel: '删除舞台',
                  danger: true,
                  onConfirm: () => deleteStage(stage.id),
                })
              }
            >
              <Trash2 size={14} />
            </IconButton>
          </div>
        </div>
        {isStart && (
          <div className="start-banner">
            <span className="start-banner-icon"><Check size={13} /></span>
            起始舞台 · 游戏从 <code>label start</code> 跳转至此
          </div>
        )}
      </div>

      <div className="bg-preview-card">
        {bg ? (
          <img src={bg.url} alt={bg.name} />
        ) : (
          <div className="bg-preview-empty"><ImageIcon size={22} /><span>未设置背景</span></div>
        )}
        <div className="bg-preview-meta">
          <span>{bg ? bg.name : '缺少背景素材'}</span>
          {bg && <code>{bg.fileName}</code>}
        </div>
      </div>

      <Field label="舞台名称">
        <TextInput value={stage.name} onChange={(v) => updateStage(stage.id, { name: v }, { mergeKey: 'stage:name' })} placeholder="例如：序章 · 黄昏教室" />
      </Field>
      <Field
        label="Ren'Py label"
        hint={!labelValid ? '必须是以字母/下划线开头的 Python 标识符' : labelDuplicate ? '与另一个舞台的 label 重复' : `导出为 label ${stage.label}:`}
      >
        <TextInput value={stage.label} onChange={(v) => updateStage(stage.id, { label: v }, { mergeKey: 'stage:label' })} mono invalid={!labelValid || labelDuplicate} />
      </Field>
      <Field label="舞台简介">
        <TextArea value={stage.description ?? ''} onChange={(v) => updateStage(stage.id, { description: v }, { mergeKey: 'stage:desc' })} rows={2} placeholder="这个舞台在整个故事中的作用…" />
      </Field>

      <SectionTitle title="画面与转场" icon={<ImageIcon size={13} />} />
      <Field label="主背景" hint={bg ? 'scene expression 路径：' + bg.fileName : '每个舞台都必须有背景。请从素材库选择或上传。'}>
        <div className="row-gap">
          <Select
            value={stage.backgroundAssetId ?? ''}
            onChange={(v) => updateStage(stage.id, { backgroundAssetId: v || null })}
            className="grow"
          >
            {!stage.backgroundAssetId && <option value="">（未选择背景）</option>}
            {!bg && stage.backgroundAssetId && <option value={stage.backgroundAssetId}>（素材缺失）{stage.backgroundAssetId}</option>}
            {backgrounds.map((a) => (
              <option key={a.id} value={a.id}>{a.name} · {a.fileName}</option>
            ))}
          </Select>
          <button type="button" className="btn btn-mini" onClick={() => setActiveTab('assets')} title="前往素材库上传、管理背景，并插入到当前舞台">
            素材库
          </button>
        </div>
      </Field>
      <div className="grid-2">
        <Field label="开场转场" hint="scene 之后的 with 语句">
          <Select value={stage.transition} onChange={(v) => updateStage(stage.id, { transition: v as TransitionName })}>
            {(Object.keys(TRANSITION_LABEL) as TransitionName[]).map((k) => (
              <option key={k} value={k}>{TRANSITION_LABEL[k]}</option>
            ))}
          </Select>
        </Field>
        <Field label="时间轴长度" hint={`实际事件长度 ${actualLen}s；时间轴会自动伸展`}>
          <NumberInput value={stage.duration} onChange={(v) => updateStage(stage.id, { duration: Math.max(3, v) }, { mergeKey: 'stage:duration' })} min={3} step={0.5} suffix="s" />
        </Field>
      </div>

      <SectionTitle title="路线与分支" icon={<GitBranch size={13} />} />
      <Field label="默认后继舞台" hint="舞台末尾的 jump；选项中的 jump 优先。留空表示流程在此结束（return）。">
        <Select value={stage.nextStageId ?? ''} onChange={(v) => updateStage(stage.id, { nextStageId: v || null })}>
          <option value="">（无 · 结束 / 由选项决定）</option>
          {project.stages.filter((s) => s.id !== stage.id).map((s) => (
            <option key={s.id} value={s.id}>{s.name}（{s.label}）</option>
          ))}
        </Select>
      </Field>
      {stageChoices.length > 0 && (
        <div className="branch-summary">
          <div className="branch-summary-title">此舞台中的选择事件</div>
          {stageChoices.map((ce) => (
            <div key={ce.id} className="branch-summary-item">
              <div className="branch-summary-prompt">{ce.prompt || '（无提示语）'}</div>
              {ce.options.map((o) => {
                const target = getStage(project, o.targetStageId);
                return (
                  <div key={o.id} className="branch-summary-opt">
                    <span className="branch-dot" />
                    <span className="branch-opt-text">{o.text}</span>
                    <span className="branch-target">{target ? target.name : '不跳转'}</span>
                  </div>
                );
              })}
            </div>
          ))}
          <div className="field-hint">在时间轴上选中分支片段，可编辑每个选项的目标、条件与变量操作。</div>
        </div>
      )}
      <div className="stage-route-actions">
        {!isStart ? (
          <button type="button" className="btn btn-outline btn-block" onClick={() => setStartStage(stage.id)} title="把当前舞台设为游戏入口：label start 将跳转到这里">
            <Check size={14} /> 设为起始舞台
          </button>
        ) : (
          <div className="field-hint field-hint-block">游戏入口 <code>label start</code> 会跳到当前舞台。</div>
        )}
        <button type="button" className="btn btn-ghost btn-block" onClick={() => openModal('characters')} title="打开角色管理：添加 ADV / NVL 角色版本、修改显示名、颜色与标识符">
          <UserRound size={14} /> 角色管理（ADV / NVL 角色）
        </button>
        <button type="button" className="btn btn-ghost btn-block" onClick={() => openModal('typography')} title="打开字体与排版：为 ADV / NVL 分别指定字体，并为角色设置独立字体与台词颜色">
          <Type size={14} /> 字体与排版（ADV / NVL / 角色）
        </button>
      </div>

      {issues.length > 0 && (
        <div className="stage-issues">
          <div className="stage-issues-title"><CircleAlert size={13} /> 本舞台体检 · {issues.length} 条</div>
          {issues.slice(0, 5).map((i) => (
            <div key={i.id} className={clsx('stage-issue', `sev-${i.severity}`)}>
              <span className="stage-issue-dot" />
              <span>{i.message}</span>
            </div>
          ))}
          {issues.length > 5 && <button type="button" className="link-btn" onClick={() => openModal('lint')}>查看全部</button>}
        </div>
      )}
      <div className="inspector-footnote">
        <BookOpenText size={13} /> 舞台导出为 <code>label {stage.label || '…'}:</code>，按事件起点升序编译。
        <button type="button" className="link-btn" onClick={() => selectStage(stage.id)}>回到舞台</button>
      </div>
    </>
  );
}

// ------------------------------------------------------------------------------------------------
// Root Inspector
// ------------------------------------------------------------------------------------------------

export function Inspector() {
  const project = useApp((s) => s.project);
  const selectedStageId = useApp((s) => s.selectedStageId);
  const selectedEventId = useApp((s) => s.selectedEventId);
  const updateEvent = useApp((s) => s.updateEvent);
  const stage = project.stages.find((s) => s.id === selectedStageId);
  const event = stage?.events.find((e) => e.id === selectedEventId) ?? null;

  if (!stage) {
    return (
      <aside className="inspector panel-surface">
        <div className="inspector-empty">选择一个舞台以查看设置。</div>
      </aside>
    );
  }

  const patch = (p: Partial<StageEvent>, mergeKey?: string) => {
    if (!event) return;
    updateEvent(event.id, p, { mergeKey: `inspector:${event.id}:${mergeKey ?? Object.keys(p).join(',')}` });
  };

  let body: React.ReactNode;
  if (!event) {
    body = <StageSettings project={project} stage={stage} />;
  } else {
    switch (event.type) {
      case 'dialogue':
        body = <DialogueInspector project={project} event={event} patch={patch} />;
        break;
      case 'nvl':
        body = <NvlInspector project={project} event={event} patch={patch} />;
        break;
      case 'sprite':
        body = <SpriteInspector project={project} stage={stage} event={event} patch={patch} />;
        break;
      case 'hide':
        body = <HideInspector project={project} stage={stage} event={event} patch={patch} />;
        break;
      case 'background':
        body = <BackgroundInspector project={project} event={event} patch={patch} />;
        break;
      case 'effect':
        body = <EffectInspector event={event} patch={patch} />;
        break;
      case 'audio':
        body = <AudioInspector project={project} stage={stage} event={event} patch={patch} />;
        break;
      case 'choice':
        body = <ChoiceInspector project={project} stage={stage} event={event} patch={patch} />;
        break;
      case 'variable':
        body = <VariableEventInspector project={project} event={event} patch={patch} />;
        break;
      case 'ui_switch':
        body = <UiSwitchInspector project={project} stage={stage} event={event} patch={patch} />;
        break;
      default:
        body = null;
    }
  }

  return (
    <aside className="inspector panel-surface">
      {event && <EventHeader project={project} stage={stage} event={event} />}
      <div className="inspector-scroll">
        {body}
        {event && (
          <>
            <div className="inspector-section-sep" />
            <CodeDetails project={project} stage={stage} event={event} />
          </>
        )}
      </div>
    </aside>
  );
}

void EVENT_LABEL;
void Badge;
void Checkbox;
