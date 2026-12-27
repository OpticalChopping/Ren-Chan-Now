import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Eye,
  FolderOpen,
  Info,
  Layers,
  LayoutGrid,
  Monitor,
  Move,
  Plus,
  Puzzle,
  Save,
  Settings,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { useApp } from '../store';
import {
  CUSTOM_ACTION_LABEL,
  FEATURE_KIND_LABEL,
  type AchievementDef,
  type CustomActionType,
  type FeatureDef,
  type FeatureKind,
  type Project,
  type Stage,
  type UiButtonDef,
} from '../types';
import { evaluateExpression } from '../lib/expr';
import { getAsset } from '../lib/compiler';
import { resolveAssetUrl } from '../lib/exporter';
import { makeAchievement } from '../lib/factories';
import { uniqueSteamApiName } from '../lib/steamAchievements';
import { MENU_KIND_LABEL, MENU_KIND_ORDER } from '../lib/frontend';
import {
  UI_BUTTON_PRESETS,
  UI_BUTTON_STYLE_DEFAULTS,
  UI_DESIGN_NOTES,
  UI_RATIO_STANDARDS,
  UI_RESOLUTION_STANDARDS,
  UI_SAFE_MARGIN,
  UI_TEXT_SIZES,
  aspectLabel,
  buttonCssStyle,
  clampButtonCenter,
  clampButtonSize,
  featureActionSummary,
  featureScreenName,
  normalizeHexColor,
} from '../lib/ui';
import { Field, IconButton, NumberInput, Select, Switch, TextArea, TextInput } from './common';

const FEATURE_KIND_ORDER: FeatureKind[] = ['achievements', 'save', 'load', 'preferences', 'settings_menu', 'ingame_menu', 'pause_menu', 'custom'];
const FEATURE_HINTS: Record<FeatureKind, string> = {
  achievements: '生成成就数据、解锁判断与 modal 成就浏览 screen；按钮用 Show(...) 打开。',
  save: '调用 Ren\'Py 自带存档界面：ShowMenu("save")。',
  load: '调用 Ren\'Py 自带读档界面：ShowMenu("load")。',
  preferences: '调用 Ren\'Py 自带设置界面：ShowMenu("preferences")。',
  settings_menu: '打开「开场与菜单」页的自定义设置菜单：Show("stagelab_menu_settings")。',
  ingame_menu: '打开「开场与菜单」页的游戏进行中菜单：Show("stagelab_menu_ingame")。',
  pause_menu: '打开「开场与菜单」页的暂停菜单：Show("stagelab_menu_pause")。',
  custom: '由你指定 Show(screen) / ShowMenu(menu) / Jump(label)，目标需在项目中已存在。',
};
const TARGET_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

function FeatureKindIcon({ kind, size = 15 }: { kind: FeatureKind; size?: number }) {
  switch (kind) {
    case 'achievements':
      return <Trophy size={size} />;
    case 'save':
      return <Save size={size} />;
    case 'load':
      return <FolderOpen size={size} />;
    case 'preferences':
      return <Settings size={size} />;
    case 'settings_menu':
      return <Settings size={size} />;
    case 'ingame_menu':
    case 'pause_menu':
      return <Layers size={size} />;
    default:
      return <Puzzle size={size} />;
  }
}

function isHex6(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

function scopeOf(project: Project): Record<string, string | number | boolean> {
  const scope: Record<string, string | number | boolean> = {};
  for (const v of project.variables) scope[v.name] = v.initial;
  return scope;
}

export function UiEditorView() {
  const project = useApp((s) => s.project);
  const selectedStageId = useApp((s) => s.selectedStageId);
  const stage = project.stages.find((s) => s.id === selectedStageId) ?? project.stages[0];
  if (!stage) {
    return (
      <div className="ui-editor-view">
        <div className="ui-editor-empty">
          <LayoutGrid size={26} />
          <strong>还没有舞台</strong>
          <span>请先在舞台页创建一个舞台，再回来配置界面按钮。</span>
        </div>
      </div>
    );
  }
  return <UiEditorContent project={project} stage={stage} />;
}

function UiEditorContent({ project, stage }: { project: Project; stage: Stage }) {
  const selectedFeatureId = useApp((s) => s.selectedFeatureId);
  const selectedUiButtonId = useApp((s) => s.selectedUiButtonId);
  const selectedUiSetId = useApp((s) => s.selectedUiSetId);
  const selectFeature = useApp((s) => s.selectFeature);
  const selectUiButton = useApp((s) => s.selectUiButton);
  const selectUiSet = useApp((s) => s.selectUiSet);
  const selectStage = useApp((s) => s.selectStage);
  const setActiveTab = useApp((s) => s.setActiveTab);
  const addFeature = useApp((s) => s.addFeature);
  const updateFeature = useApp((s) => s.updateFeature);
  const deleteFeature = useApp((s) => s.deleteFeature);
  const addUiButton = useApp((s) => s.addUiButton);
  const updateUiButton = useApp((s) => s.updateUiButton);
  const deleteUiButton = useApp((s) => s.deleteUiButton);
  const checkpoint = useApp((s) => s.checkpoint);
  const commitTransient = useApp((s) => s.commitTransient);
  const askConfirm = useApp((s) => s.askConfirm);

  const [featureMenuOpen, setFeatureMenuOpen] = useState(false);
  const [showGuides, setShowGuides] = useState(true);
  const [mockDialog, setMockDialog] = useState(true);
  const [aspectLocked, setAspectLocked] = useState(false);
  const [scale, setScale] = useState(0.42);
  const fitRef = useRef<HTMLDivElement | null>(null);
  const featureMenuRef = useRef<HTMLDivElement | null>(null);

  const scope = useMemo(() => scopeOf(project), [project.variables]);
  const featureMap = useMemo(() => new Map(project.features.map((f) => [f.id, f])), [project.features]);
  const uiSets = project.uiSets;
  const selectedUiSet = uiSets.find((s) => s.id === selectedUiSetId) ?? uiSets[0];
  const stageButtons = useMemo(
    () =>
      project.uiButtons.filter(
        (b) => b.stageId === stage.id && (b.uiSetId || uiSets[0]?.id) === selectedUiSet?.id,
      ),
    [project.uiButtons, stage.id, selectedUiSet?.id, uiSets],
  );
  const selectedButton = selectedUiButtonId ? stageButtons.find((b) => b.id === selectedUiButtonId) ?? null : null;
  const selectedFeature = selectedFeatureId ? featureMap.get(selectedFeatureId) ?? null : null;
  const background = getAsset(project, stage.backgroundAssetId);
  const backgroundUrl = background ? resolveAssetUrl(background.url) : null;

  useLayoutEffect(() => {
    const el = fitRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth - 28;
      const h = el.clientHeight - 28;
      if (w > 60 && h > 60) setScale(Math.max(0.12, Math.min(w / 1920, h / 1080)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!featureMenuOpen) return;
    const handler = (e: PointerEvent) => {
      if (featureMenuRef.current && !featureMenuRef.current.contains(e.target as Node)) setFeatureMenuOpen(false);
    };
    window.addEventListener('pointerdown', handler);
    return () => window.removeEventListener('pointerdown', handler);
  }, [featureMenuOpen]);

  useEffect(() => {
    if (!featureMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setFeatureMenuOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [featureMenuOpen]);

  useEffect(() => {
    setAspectLocked(false);
  }, [selectedUiButtonId]);

  const handleStageChange = (id: string) => {
    setFeatureMenuOpen(false);
    setAspectLocked(false);
    selectStage(id);
  };

  const handleUiSetChange = (id: string) => {
    setFeatureMenuOpen(false);
    setAspectLocked(false);
    selectUiSet(id);
  };

  const handleAddFeature = (kind: FeatureKind) => {
    addFeature(kind);
    setFeatureMenuOpen(false);
  };

  const handleDeleteFeature = (feature: FeatureDef) => {
    const used = project.uiButtons.filter((b) => b.featureId === feature.id).length;
    const usedMenu = project.uiSets.reduce(
      (count, set) =>
        count +
        MENU_KIND_ORDER.reduce(
          (inner, kind) =>
            inner + set.menus[kind].buttons.filter((b) => b.action === 'feature' && b.featureId === feature.id).length,
          0,
        ),
      0,
    );
    const usedParts: string[] = [];
    if (used) usedParts.push(`${used} 个舞台按钮`);
    if (usedMenu) usedParts.push(`${usedMenu} 个菜单按钮`);
    askConfirm({
      title: `删除功能「${feature.name}」？`,
      message: usedParts.length
        ? `有 ${usedParts.join('和 ')}正在引用这个功能，它们会一并删除；可以点击撤销恢复。`
        : '该功能没有被任何按钮引用；可以点击撤销恢复。',
      confirmLabel: '删除功能',
      danger: true,
      onConfirm: () => deleteFeature(feature.id),
    });
  };

  const setButtonSize = (button: UiButtonDef, width: number, height: number) => {
    const size = clampButtonSize(width, height);
    const center = clampButtonCenter({ x: button.x, y: button.y, width: size.width, height: size.height });
    updateUiButton(button.id, { width: size.width, height: size.height, x: center.x, y: center.y });
  };

  // ------------------------------------------------------------------ drag / resize in design space
  const startMoveButton = (e: React.PointerEvent, button: UiButtonDef) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    selectUiButton(button.id);
    const startX = e.clientX;
    const startY = e.clientY;
    const ox = button.x;
    const oy = button.y;
    const { width, height } = clampButtonSize(button.width, button.height);
    let started = false;
    const onMove = (ev: PointerEvent) => {
      if (!started && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 2) return;
      if (!started) {
        started = true;
        checkpoint();
      }
      let nx = ox + (ev.clientX - startX) / (1920 * scale);
      let ny = oy + (ev.clientY - startY) / (1080 * scale);
      if (ev.shiftKey) {
        nx = Math.round((nx * 1920) / 8) * 8 / 1920;
        ny = Math.round((ny * 1080) / 8) * 8 / 1080;
      }
      const center = clampButtonCenter({ x: nx, y: ny, width, height });
      updateUiButton(button.id, { x: center.x, y: center.y }, { history: false });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (started) commitTransient();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResizeButton = (e: React.PointerEvent, button: UiButtonDef) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    selectUiButton(button.id);
    const startX = e.clientX;
    const startY = e.clientY;
    const { width: w0, height: h0 } = clampButtonSize(button.width, button.height);
    const ratio = w0 / h0;
    const left = button.x * 1920 - w0 / 2;
    const top = button.y * 1080 - h0 / 2;
    let started = false;
    const onMove = (ev: PointerEvent) => {
      if (!started && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 2) return;
      if (!started) {
        started = true;
        checkpoint();
      }
      const dx = (ev.clientX - startX) / scale;
      const dy = (ev.clientY - startY) / scale;
      let w = w0 + dx;
      let h = h0 + dy;
      if (aspectLocked) {
        if (Math.abs(dx) / w0 >= Math.abs(dy) / h0) h = w / ratio;
        else w = h * ratio;
      }
      if (ev.shiftKey) {
        w = Math.round(w / 8) * 8;
        h = Math.round(h / 8) * 8;
        if (aspectLocked) {
          if (Math.abs(dx) / w0 >= Math.abs(dy) / h0) h = w / ratio;
          else w = h * ratio;
        }
      }
      const size = clampButtonSize(w, h);
      const center = clampButtonCenter({
        x: (left + size.width / 2) / 1920,
        y: (top + size.height / 2) / 1080,
        width: size.width,
        height: size.height,
      });
      updateUiButton(
        button.id,
        { width: size.width, height: size.height, x: center.x, y: center.y },
        { history: false },
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (started) commitTransient();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const alignSelected = (axis: 'x' | 'y', mode: 'start' | 'center' | 'end') => {
    if (!selectedButton) return;
    const { width, height } = clampButtonSize(selectedButton.width, selectedButton.height);
    const safeX = UI_SAFE_MARGIN * 1920;
    const safeY = UI_SAFE_MARGIN * 1080;
    let x = selectedButton.x;
    let y = selectedButton.y;
    if (axis === 'x') {
      x = mode === 'start' ? (safeX + width / 2) / 1920 : mode === 'end' ? 1 - (safeX + width / 2) / 1920 : 0.5;
    } else {
      y = mode === 'start' ? (safeY + height / 2) / 1080 : mode === 'end' ? 1 - (safeY + height / 2) / 1080 : 0.5;
    }
    const center = clampButtonCenter({ x, y, width, height });
    updateUiButton(selectedButton.id, { x: center.x, y: center.y });
  };

  // ------------------------------------------------------------------ feature editor helpers
  const handleKindChange = (feature: FeatureDef, kind: FeatureKind) => {
    const patch: Partial<FeatureDef> = { kind };
    if (kind === 'custom') {
      patch.actionType = feature.actionType ?? 'show_screen';
      patch.target = feature.target ?? 'my_screen';
    }
    if (kind === 'achievements' && feature.achievements.length === 0) {
      patch.achievements = [makeAchievement({ steamApiName: uniqueSteamApiName(project, 'ACH_NEW_ACHIEVEMENT') })];
    }
    updateFeature(feature.id, patch);
  };

  const updateAchievements = (feature: FeatureDef, achievements: AchievementDef[]) => {
    updateFeature(feature.id, { achievements });
  };

  // ------------------------------------------------------------------ sub renderers
  const renderFeatureRow = (feature: FeatureDef) => {
    const selected = selectedFeatureId === feature.id;
    const used = project.uiButtons.filter((b) => b.featureId === feature.id).length;
    return (
      <div key={feature.id} className={clsx('ui-feature-row', selected && 'is-selected')}>
        <button
          type="button"
          className="ui-feature-main"
          onClick={() => selectFeature(feature.id)}
          title={`编辑功能「${feature.name}」`}
          aria-pressed={selected}
        >
          <span className={clsx('ui-feature-icon', `kind-${feature.kind}`)}>
            <FeatureKindIcon kind={feature.kind} />
          </span>
          <span className="ui-feature-text">
            <span className="ui-feature-name">{feature.name || '未命名功能'}</span>
            <span className="ui-feature-meta">
              {FEATURE_KIND_LABEL[feature.kind]}
              {feature.kind === 'achievements' ? ` · ${feature.achievements.length} 个成就` : ''}
              {used ? ` · ${used} 个按钮` : ''}
            </span>
          </span>
        </button>
        <button
          type="button"
          className="ui-feature-add-button"
          onClick={() => addUiButton(feature.id, stage.id)}
          title={`将「${feature.name}」作为按钮添加到当前舞台「${stage.name}」`}
          aria-label={`将「${feature.name}」添加为按钮`}
        >
          <Plus size={15} />
          <span>按钮</span>
        </button>
      </div>
    );
  };

  const renderStageButtonRow = (button: UiButtonDef) => {
    const feature = button.featureId ? featureMap.get(button.featureId) : undefined;
    const selected = selectedUiButtonId === button.id;
    const { width, height } = clampButtonSize(button.width, button.height);
    return (
      <div key={button.id} className={clsx('ui-stage-button-row', selected && 'is-selected')}>
        <button
          type="button"
          className="ui-stage-button-main"
          onClick={() => selectUiButton(button.id)}
          aria-pressed={selected}
        >
          <span
            className="ui-swatch"
            style={{ backgroundColor: normalizeHexColor(button.backgroundColor, UI_BUTTON_STYLE_DEFAULTS.backgroundColor) }}
          />
          <span className="ui-stage-button-text">
            <span className="ui-stage-button-label">{button.label || button.name || '（空按钮）'}</span>
            <span className="ui-stage-button-meta">
              {feature ? feature.name : '功能缺失'} · {width}×{height}
            </span>
          </span>
        </button>
        <span className="ui-stage-button-ratio">{aspectLabel(width, height)}</span>
      </div>
    );
  };

  const renderGuide = () => (
    <>
      <div className="ui-inspector-head">
        <div>
          <div className="ui-eyebrow">GUIDE</div>
          <h2>开始配置</h2>
        </div>
      </div>
      <div className="ui-inspector-scroll">
        <div className="ui-guide-card">
          <div className="ui-guide-step"><span>1</span><div><b>添加功能</b><p>在左侧「功能库」点击「新建功能」，选择成就浏览库、存档、设置或自定义功能。</p></div></div>
          <div className="ui-guide-step"><span>2</span><div><b>导入为按钮</b><p>先在上方选择目标舞台，再点击功能右侧的「＋ 按钮」，按钮会绑定该功能并出现在预览中。</p></div></div>
          <div className="ui-guide-step"><span>3</span><div><b>调整布局</b><p>在预览里拖动按钮移动，拖右下角手柄缩放；也可以使用右侧数值、参考尺寸与对齐按钮。</p></div></div>
          <div className="ui-guide-step"><span>4</span><div><b>测试与导出</b><p>切到「舞台」页即可点击按钮预览功能；导出工程时会生成 stage_ui.rpy 与按钮 SVG 背景。</p></div></div>
        </div>
        <div className="ui-guide-stats">
          <div><strong>{project.features.length}</strong><span>功能</span></div>
          <div><strong>{project.uiButtons.length}</strong><span>全部按钮</span></div>
          <div><strong>{stageButtons.length}</strong><span>当前舞台按钮</span></div>
        </div>
        <div className="ui-guide-tip">
          <Info size={14} />
          <p>按钮属于舞台级 UI（不是时间轴事件）：在舞台开始后显示，切换舞台时自动隐藏 / 替换；游戏开始时使用默认 UI 套件，时间轴「UI切换」点会切换当前套件并持续生效，按钮随活动套件切换。可通过可见条件控制单个按钮是否出现。</p>
        </div>
        <div className="ui-guide-tip is-warm">
          <Trophy size={14} />
          <p>示例工程已在「序章 · 黄昏教室」右上角放入一个「成就浏览」按钮，并配置了 5 个示例成就。选中它即可查看 / 调整。</p>
        </div>
      </div>
    </>
  );

  const renderButtonInspector = (button: UiButtonDef) => {
    const feature = button.featureId ? featureMap.get(button.featureId) : undefined;
    const size = clampButtonSize(button.width, button.height);
    const center = clampButtonCenter({ x: button.x, y: button.y, ...size });
    const ratio = size.width / size.height;
    const condition = (button.visibleCondition || '').trim();
    const conditionResult = evaluateExpression(condition, scope);
    const invalidColors: string[] = [];
    if (!isHex6(button.backgroundColor)) invalidColors.push('背景色');
    if (!isHex6(button.hoverColor)) invalidColors.push('悬停色');
    if (!isHex6(button.textColor)) invalidColors.push('文字色');
    if (!isHex6(button.borderColor)) invalidColors.push('描边色');
    const colorFields: Array<{
      key: 'backgroundColor' | 'hoverColor' | 'textColor' | 'borderColor';
      label: string;
      fallback: string;
    }> = [
      { key: 'backgroundColor', label: '背景色', fallback: UI_BUTTON_STYLE_DEFAULTS.backgroundColor },
      { key: 'hoverColor', label: '悬停背景色', fallback: UI_BUTTON_STYLE_DEFAULTS.hoverColor },
      { key: 'textColor', label: '文字色', fallback: UI_BUTTON_STYLE_DEFAULTS.textColor },
      { key: 'borderColor', label: '描边色', fallback: UI_BUTTON_STYLE_DEFAULTS.borderColor },
    ];
    const onWidthChange = (value: number) => {
      let width = Math.max(48, Math.min(1600, value));
      let height = size.height;
      if (aspectLocked) height = width / ratio;
      setButtonSize(button, width, height);
      void width;
    };
    const onHeightChange = (value: number) => {
      let height = Math.max(32, Math.min(600, value));
      let width = size.width;
      if (aspectLocked) width = height * ratio;
      setButtonSize(button, width, height);
      void height;
    };
    return (
      <>
        <div className="ui-inspector-head">
          <div>
            <div className="ui-eyebrow">BUTTON</div>
            <h2>按钮属性</h2>
          </div>
          <IconButton title="删除这个按钮" onClick={() => deleteUiButton(button.id)}>
            <Trash2 size={15} />
          </IconButton>
        </div>
        <div className="ui-inspector-scroll ui-button-inspector">
          <div className="ui-inspector-section">
            <Field label="名称（仅编辑器显示）" className="ui-field-name">
              <TextInput value={button.name} onChange={(v) => updateUiButton(button.id, { name: v })} placeholder="例如：右上角成就入口" />
            </Field>
            <Field label="按钮文案（显示在按钮上）" className="ui-field-label">
              <TextInput value={button.label} onChange={(v) => updateUiButton(button.id, { label: v })} placeholder="例如：成就浏览" />
            </Field>
            <Field
              label="绑定功能"
              className="ui-field-feature"
              hint={feature ? `点击动作：${featureActionSummary(feature)}` : '未绑定有效功能，导出时按钮会被跳过。'}
            >
              <Select
                value={button.featureId || ''}
                onChange={(v) => updateUiButton(button.id, { featureId: v || null })}
                ariaLabel="绑定功能"
              >
                {(!button.featureId || !featureMap.has(button.featureId)) && <option value="">（未绑定功能）</option>}
                {project.features.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} · {FEATURE_KIND_LABEL[f.kind]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="可见条件（可选）"
              className="ui-field-condition"
              hint={
                conditionResult.ok
                  ? '留空表示始终显示。条件满足时才生成 / 显示按钮，变量来自工程。'
                  : `条件无法解析：${conditionResult.error || '语法错误'}`
              }
            >
              <TextInput
                mono
                value={button.visibleCondition || ''}
                onChange={(v) => updateUiButton(button.id, { visibleCondition: v })}
                placeholder="例如 route_akari or remembered_rain"
                invalid={!conditionResult.ok}
              />
            </Field>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>尺寸与比例</span>
              <span className="ui-ratio-pill">宽高比 {aspectLabel(size.width, size.height)}</span>
            </div>
            <div className="ui-field-row">
              <Field label="宽度" className="ui-field-width">
                <NumberInput value={size.width} min={48} max={1600} step={1} suffix="px" onChange={onWidthChange} />
              </Field>
              <Field label="高度" className="ui-field-height">
                <NumberInput value={size.height} min={32} max={600} step={1} suffix="px" onChange={onHeightChange} />
              </Field>
            </div>
            <div className="ui-inspector-inline">
              <Switch checked={aspectLocked} onChange={setAspectLocked} label="锁定宽高比" size="sm" />
              <span className="ui-muted">
                占画布 {((size.width / 1920) * 100).toFixed(1)}% × {((size.height / 1080) * 100).toFixed(1)}%
              </span>
            </div>
            <div className="ui-preset-buttons" role="group" aria-label="按钮尺寸参考">
              {UI_BUTTON_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={clsx('ui-preset-btn', size.width === preset.width && size.height === preset.height && 'is-active')}
                  title={`${preset.use} · ${aspectLabel(preset.width, preset.height)}`}
                  onClick={() => setButtonSize(button, preset.width, preset.height)}
                >
                  <span>{preset.name}</span>
                  <em>
                    {preset.width}×{preset.height}
                  </em>
                </button>
              ))}
            </div>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>位置</span>
              <span className="ui-muted">中心点 · 设计像素</span>
            </div>
            <div className="ui-field-row">
              <Field label="X 中心" className="ui-field-x">
                <NumberInput
                  value={Math.round(center.x * 1920)}
                  min={0}
                  max={1920}
                  step={1}
                  suffix="px"
                  onChange={(v) => {
                    const c = clampButtonCenter({ x: v / 1920, y: center.y, ...size });
                    updateUiButton(button.id, { x: c.x, y: c.y });
                  }}
                />
              </Field>
              <Field label="Y 中心" className="ui-field-y">
                <NumberInput
                  value={Math.round(center.y * 1080)}
                  min={0}
                  max={1080}
                  step={1}
                  suffix="px"
                  onChange={(v) => {
                    const c = clampButtonCenter({ x: center.x, y: v / 1080, ...size });
                    updateUiButton(button.id, { x: c.x, y: c.y });
                  }}
                />
              </Field>
            </div>
            <div className="ui-position-hint">
              X {(center.x * 100).toFixed(1)}% · Y {(center.y * 100).toFixed(1)}% · 距左 {Math.round(center.x * 1920 - size.width / 2)}px · 距上{' '}
              {Math.round(center.y * 1080 - size.height / 2)}px
            </div>
            <div className="ui-align-grid">
              <div className="ui-align-row">
                <span>水平</span>
                <button type="button" className="btn-mini" onClick={() => alignSelected('x', 'start')}>左安全边</button>
                <button type="button" className="btn-mini" onClick={() => alignSelected('x', 'center')}>居中</button>
                <button type="button" className="btn-mini" onClick={() => alignSelected('x', 'end')}>右安全边</button>
              </div>
              <div className="ui-align-row">
                <span>垂直</span>
                <button type="button" className="btn-mini" onClick={() => alignSelected('y', 'start')}>上安全边</button>
                <button type="button" className="btn-mini" onClick={() => alignSelected('y', 'center')}>居中</button>
                <button type="button" className="btn-mini" onClick={() => alignSelected('y', 'end')}>下安全边</button>
              </div>
            </div>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>外观</span>
              <span className="ui-muted">预览与 Ren'Py 共用同一套样式</span>
            </div>
            <div className="ui-color-grid">
              {colorFields.map((item) => (
                <div key={item.key} className={clsx('ui-color-field', !isHex6(button[item.key]) && 'has-error')}>
                  <span className="field-label">{item.label}</span>
                  <div className="ui-color-control">
                    <input
                      type="color"
                      className="ui-color-picker"
                      aria-label={`${item.label}选择器`}
                      value={normalizeHexColor(button[item.key], item.fallback)}
                      onChange={(e) => updateUiButton(button.id, { [item.key]: e.target.value })}
                    />
                    <TextInput
                      mono
                      value={button[item.key]}
                      onChange={(v) => updateUiButton(button.id, { [item.key]: v })}
                      title={`${item.label}（6 位十六进制，如 #1b2438）`}
                    />
                  </div>
                </div>
              ))}
            </div>
            {invalidColors.length > 0 && (
              <div className="ui-inline-error">
                <AlertTriangle size={13} />
                {invalidColors.join('、')} 不是 6 位十六进制颜色；导出时这些值会回退为默认色。
              </div>
            )}
            <div className="ui-field-row is-three">
              <Field label="字号" className="ui-field-font-size">
                <NumberInput
                  value={Math.max(12, Math.min(72, Math.round(button.fontSize)))}
                  min={12}
                  max={72}
                  step={1}
                  suffix="px"
                  onChange={(v) => updateUiButton(button.id, { fontSize: v })}
                />
              </Field>
              <Field label="圆角" className="ui-field-radius">
                <NumberInput
                  value={Math.max(0, Math.min(32, Math.round(button.radius)))}
                  min={0}
                  max={32}
                  step={1}
                  suffix="px"
                  onChange={(v) => updateUiButton(button.id, { radius: v })}
                />
              </Field>
              <Field label="描边" className="ui-field-border">
                <NumberInput
                  value={Math.max(0, Math.min(6, Math.round(button.borderWidth)))}
                  min={0}
                  max={6}
                  step={1}
                  suffix="px"
                  onChange={(v) => updateUiButton(button.id, { borderWidth: v })}
                />
              </Field>
            </div>
            <div className="ui-font-chips">
              <span>字号参考</span>
              {UI_TEXT_SIZES.map((sizePreset) => (
                <button
                  key={sizePreset}
                  type="button"
                  className={clsx('btn-mini', button.fontSize === sizePreset && 'is-active')}
                  onClick={() => updateUiButton(button.id, { fontSize: sizePreset })}
                >
                  {sizePreset}px
                </button>
              ))}
            </div>
            <div className="ui-style-note">
              <Info size={13} />
              <p>背景 / 悬停 / 描边 / 圆角会生成 9-slice SVG；文字色与字号写入 Ren'Py screen。按钮使用屏幕自身字体，实际字形以项目 GUI 为准。</p>
            </div>
          </div>

          <div className="ui-inspector-actions">
            <button type="button" className="btn btn-outline btn-sm ui-open-stage" onClick={() => setActiveTab('stage')}>
              <Eye size={14} /> 在舞台预览中测试
            </button>
            <button type="button" className="btn btn-ghost is-danger btn-sm" onClick={() => deleteUiButton(button.id)}>
              <Trash2 size={14} /> 删除按钮
            </button>
          </div>
        </div>
      </>
    );
  };

  const renderFeatureInspector = (feature: FeatureDef) => {
    const usedButtons = project.uiButtons.filter((b) => b.featureId === feature.id);
    const usedMenuButtons = project.uiSets.flatMap((set) =>
      MENU_KIND_ORDER.flatMap((kind) =>
        set.menus[kind].buttons
          .filter((b) => b.action === 'feature' && b.featureId === feature.id)
          .map((b) => ({ set: set.name, kind, button: b })),
      ),
    );
    const totalUsed = usedButtons.length + usedMenuButtons.length;
    const conditionHintVars = project.variables.map((v) => v.name).join(', ') || '（工程中还没有变量）';
    return (
      <>
        <div className="ui-inspector-head">
          <div>
            <div className="ui-eyebrow">FEATURE</div>
            <h2>功能设置</h2>
          </div>
          <IconButton title="删除功能" onClick={() => handleDeleteFeature(feature)}>
            <Trash2 size={15} />
          </IconButton>
        </div>
        <div className="ui-inspector-scroll ui-feature-inspector">
          <div className={clsx('ui-feature-banner', `kind-${feature.kind}`)}>
            <span className="ui-feature-banner-icon">
              <FeatureKindIcon kind={feature.kind} size={18} />
            </span>
            <div>
              <b>{FEATURE_KIND_LABEL[feature.kind]}</b>
              <p>{FEATURE_HINTS[feature.kind]}</p>
            </div>
          </div>

          <div className="ui-inspector-section">
            <Field label="功能名称" className="ui-field-feature-name">
              <TextInput value={feature.name} onChange={(v) => updateFeature(feature.id, { name: v })} placeholder="例如：成就浏览库" />
            </Field>
            <Field label="功能类型">
              <Select value={feature.kind} onChange={(v) => handleKindChange(feature, v as FeatureKind)} ariaLabel="功能类型">
                {FEATURE_KIND_ORDER.map((kind) => (
                  <option key={kind} value={kind}>
                    {FEATURE_KIND_LABEL[kind]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="说明（可选）">
              <TextArea value={feature.description || ''} onChange={(v) => updateFeature(feature.id, { description: v })} rows={2} placeholder="这个功能做什么、在什么时候打开…" />
            </Field>
            <div className="ui-code-line">
              <span>按钮动作</span>
              <code>{featureActionSummary(feature)}</code>
            </div>
            {feature.kind === 'achievements' && (
              <div className="ui-code-line">
                <span>生成的 screen</span>
                <code>{featureScreenName(feature)}()</code>
              </div>
            )}
          </div>

          {feature.kind === 'achievements' && (
            <div className="ui-inspector-section">
              <div className="ui-section-head">
                <span>成就列表</span>
                <button
                  type="button"
                  className="btn btn-mini ui-add-achievement"
                  onClick={() =>
                    updateAchievements(feature, [
                      ...feature.achievements,
                      makeAchievement({ steamApiName: uniqueSteamApiName(project, 'ACH_NEW_ACHIEVEMENT') }),
                    ])
                  }
                >
                  <Plus size={13} /> 添加成就
                </button>
              </div>
              {feature.achievements.length === 0 && (
                <div className="ui-inline-warn">
                  <AlertTriangle size={13} /> 还没有成就；导出的成就浏览界面将为空。点击「添加成就」开始配置。
                </div>
              )}
              {feature.achievements.map((ach, index) => {
                const cond = (ach.condition || '').trim();
                const condResult = evaluateExpression(cond, scope);
                return (
                  <div key={ach.id} className="ui-achievement-row">
                    <div className="ui-achievement-head">
                      <span className="ui-achievement-index">#{index + 1}</span>
                      <div className="ui-achievement-tools">
                        <IconButton
                          title="上移成就"
                          disabled={index === 0}
                          onClick={() => {
                            const next = feature.achievements.slice();
                            [next[index - 1], next[index]] = [next[index], next[index - 1]];
                            updateAchievements(feature, next);
                          }}
                        >
                          <ArrowUp size={13} />
                        </IconButton>
                        <IconButton
                          title="下移成就"
                          disabled={index === feature.achievements.length - 1}
                          onClick={() => {
                            const next = feature.achievements.slice();
                            [next[index + 1], next[index]] = [next[index], next[index + 1]];
                            updateAchievements(feature, next);
                          }}
                        >
                          <ArrowDown size={13} />
                        </IconButton>
                        <IconButton
                          title="删除这个成就"
                          onClick={() => updateAchievements(feature, feature.achievements.filter((a) => a.id !== ach.id))}
                        >
                          <X size={13} />
                        </IconButton>
                      </div>
                    </div>
                    <Field label="成就标题" className="ui-field-ach-title">
                      <TextInput
                        value={ach.title}
                        onChange={(v) =>
                          updateAchievements(feature, feature.achievements.map((a) => (a.id === ach.id ? { ...a, title: v } : a)))
                        }
                        placeholder="例如：雨停之后"
                      />
                    </Field>
                    <Field label="描述">
                      <TextArea
                        value={ach.description}
                        onChange={(v) =>
                          updateAchievements(feature, feature.achievements.map((a) => (a.id === ach.id ? { ...a, description: v } : a)))
                        }
                        rows={2}
                        placeholder="达成时展示的纪念文字"
                      />
                    </Field>
                    <Field label="未解锁提示">
                      <TextInput
                        value={ach.hint}
                        onChange={(v) =>
                          updateAchievements(feature, feature.achievements.map((a) => (a.id === ach.id ? { ...a, hint: v } : a)))
                        }
                        placeholder="提示玩家如何解锁"
                      />
                    </Field>
                    <Field
                      label="解锁条件"
                      className="ui-field-ach-condition"
                      hint={
                        condResult.ok
                          ? `留空 = 始终解锁。可用变量：${conditionHintVars}`
                          : `条件无法解析：${condResult.error || '语法错误'}`
                      }
                    >
                      <TextInput
                        mono
                        invalid={!condResult.ok}
                        value={ach.condition}
                        onChange={(v) =>
                          updateAchievements(feature, feature.achievements.map((a) => (a.id === ach.id ? { ...a, condition: v } : a)))
                        }
                        placeholder="例如 route_akari or route_shizuku"
                      />
                    </Field>
                  </div>
                );
              })}
              <div className="ui-style-note">
                <Info size={13} />
                <p>
                  导出时在 stage_ui.rpy 中生成数据与解锁函数；条件在 Ren&apos;Py 当前 store 中求值，失败按未解锁处理。条件留空视为始终解锁。
                </p>
              </div>
              <div className="ui-style-note">
                <Info size={13} />
                <p>
                  Steam 成就对接（稀有标记、小图标、Steam API 名称、App ID、Steamworks 清单）在顶部「成就」页统一配置；两处编辑的是同一份成就数据。
                </p>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setActiveTab('achievements')}>
                  前往「成就」页
                </button>
              </div>
            </div>
          )}

          {feature.kind === 'custom' && (
            <div className="ui-inspector-section">
              <Field label="触发方式">
                <Select
                  value={feature.actionType || 'show_screen'}
                  onChange={(v) => updateFeature(feature.id, { actionType: v as CustomActionType })}
                  ariaLabel="自定义功能触发方式"
                >
                  {(Object.keys(CUSTOM_ACTION_LABEL) as CustomActionType[]).map((action) => (
                    <option key={action} value={action}>
                      {CUSTOM_ACTION_LABEL[action]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label="目标名称"
                className="ui-field-target"
                hint={
                  TARGET_RE.test((feature.target || '').trim())
                    ? '需要你在脚本页手写 .rpy，或在已有 Ren\'Py 项目中提供对应的 screen / menu / label。'
                    : '目标不能为空，且必须是合法标识符（字母 / 数字 / 下划线，不能以数字开头）。'
                }
              >
                <TextInput
                  mono
                  invalid={!TARGET_RE.test((feature.target || '').trim())}
                  value={feature.target || ''}
                  onChange={(v) => updateFeature(feature.id, { target: v })}
                  placeholder={feature.actionType === 'jump' ? '例如 after_story' : feature.actionType === 'show_menu' ? '例如 history' : '例如 my_gallery_screen'}
                />
              </Field>
              <div className="ui-style-note">
                <Puzzle size={13} />
                <p>想添加全新的游戏功能？可以先用「脚本」页写一个 screen / label，再在这里选择「自定义功能」并把它绑定成按钮。StageLab 会生成触发按钮，但不会自动实现目标画面。</p>
              </div>
            </div>
          )}

          {feature.kind !== 'custom' && (
            <div className="ui-inspector-section">
              <div className="ui-style-note">
                <Info size={13} />
                <p>
                  {FEATURE_HINTS[feature.kind]}{' '}
                  {feature.kind === 'settings_menu' || feature.kind === 'ingame_menu' || feature.kind === 'pause_menu'
                    ? '实际菜单外观在「开场与菜单」页编辑。'
                    : '导出脚本依赖目标 Ren\'Py 项目中的默认 GUI screen。'}
                </p>
              </div>
            </div>
          )}

          <div className="ui-inspector-section">
            <div className="ui-usage-card">
              <div>
                <strong>使用情况</strong>
                <p>
                  已被 {usedButtons.length} 个舞台按钮与 {usedMenuButtons.length} 个菜单按钮引用
                  {totalUsed
                    ? `：${usedButtons.map((b) => `「${b.label || b.name}」`).join('、')}${
                        usedButtons.length && usedMenuButtons.length ? '、' : ''
                      }${usedMenuButtons
                        .slice(0, 6)
                        .map((item) => `「${item.button.label || item.button.name}」（${MENU_KIND_LABEL[item.kind]}）`)
                        .join('、')}${usedMenuButtons.length > 6 ? ` 等 ${usedMenuButtons.length} 个` : ''}`
                    : ''}
                  。
                </p>
              </div>
              <button type="button" className="btn btn-primary btn-sm ui-feature-import-button" onClick={() => addUiButton(feature.id, stage.id)}>
                <Plus size={14} /> 导入为当前舞台按钮
              </button>
            </div>
            <div className="ui-inspector-actions">
              <button type="button" className="btn btn-ghost is-danger btn-sm" onClick={() => handleDeleteFeature(feature)}>
                <Trash2 size={14} /> 删除功能{totalUsed ? `（连同 ${totalUsed} 个按钮）` : ''}
              </button>
            </div>
          </div>
        </div>
      </>
    );
  };

  const renderReferencePanel = () => (
    <div className="ui-reference-panel" aria-label="UI 尺寸与比例参考标准">
      <div className="ui-reference-head">
        <div>
          <div className="ui-eyebrow">REFERENCE</div>
          <strong>分辨率 / 比例标准</strong>
        </div>
        <span className="ui-ref-design-badge">设计空间 1920×1080</span>
      </div>
      <div className="ui-reference-scroll">
        <div className="ui-ref-section">
          <div className="ui-ref-heading">
            <Monitor size={13} /> 画面分辨率与比例
          </div>
          {UI_RESOLUTION_STANDARDS.map((item) => (
            <div className="ui-ref-row" key={item.id}>
              <div className="ui-ref-row-head">
                <strong>{item.label}</strong>
                <span className="ui-ref-ratio">{item.ratio}</span>
                {item.badge && <span className="ui-ref-badge">{item.badge}</span>}
              </div>
              <p>{item.note}</p>
            </div>
          ))}
        </div>
        <div className="ui-ref-section">
          <div className="ui-ref-heading">
            <LayoutGrid size={13} /> UI 元素比例标准
          </div>
          {UI_RATIO_STANDARDS.map((item) => (
            <div className="ui-ref-row is-compact" key={item.ratio}>
              <div className="ui-ref-row-head">
                <span className="ui-ref-ratio">{item.ratio}</span>
                <strong>{item.label}</strong>
              </div>
              <p>{item.note}</p>
            </div>
          ))}
        </div>
        <div className="ui-ref-section">
          <div className="ui-ref-heading">
            <Move size={13} /> 按钮尺寸参考（@1920×1080）
          </div>
          {UI_BUTTON_PRESETS.map((preset) => (
            <div className="ui-ref-row is-compact" key={preset.id}>
              <div className="ui-ref-row-head">
                <strong>{preset.name}</strong>
                <code>
                  {preset.width}×{preset.height}
                </code>
                <span className="ui-ref-ratio">{aspectLabel(preset.width, preset.height)}</span>
              </div>
              <p>{preset.use}</p>
            </div>
          ))}
        </div>
        <div className="ui-ref-section">
          <div className="ui-ref-heading">
            <Info size={13} /> 版式建议
          </div>
          <p className="ui-ref-note">{UI_DESIGN_NOTES.note}</p>
          <div className="ui-ref-facts">
            <span>安全区 {UI_DESIGN_NOTES.safeMarginPercent}% · {UI_DESIGN_NOTES.safeMarginPx.x} / {UI_DESIGN_NOTES.safeMarginPx.y} px</span>
            <span>网格 {UI_DESIGN_NOTES.grid} px</span>
            <span>文本 {UI_DESIGN_NOTES.textSizes.join(' / ')} px</span>
            <span>最小点击目标 {UI_DESIGN_NOTES.minTapTarget} px</span>
            <span>间距建议 {UI_DESIGN_NOTES.spacing.join(' / ')} px</span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="ui-editor-view">
      <aside className="ui-side panel-surface" aria-label="功能库与当前舞台按钮">
        <div className="ui-side-scroll">
          <div className="ui-side-section ui-side-features">
            <div className="ui-side-head">
              <div>
                <div className="ui-eyebrow">FEATURES</div>
                <strong>功能库</strong>
              </div>
              <div className="ui-add-feature-wrap" ref={featureMenuRef}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm ui-add-feature"
                  onClick={() => setFeatureMenuOpen((v) => !v)}
                  aria-expanded={featureMenuOpen}
                  aria-haspopup="menu"
                >
                  <Plus size={14} /> 新建功能
                </button>
                {featureMenuOpen && (
                  <div className="ui-feature-menu" role="menu" aria-label="选择新功能类型">
                    <div className="ui-feature-menu-title">为游戏添加新功能</div>
                    {FEATURE_KIND_ORDER.map((kind) => (
                      <button key={kind} type="button" role="menuitem" onClick={() => handleAddFeature(kind)}>
                        <span className={clsx('ui-feature-icon', `kind-${kind}`)}>
                          <FeatureKindIcon kind={kind} size={14} />
                        </span>
                        <span>
                          <strong>{FEATURE_KIND_LABEL[kind]}</strong>
                          <em>{FEATURE_HINTS[kind]}</em>
                        </span>
                      </button>
                    ))}
                    <div className="ui-feature-menu-foot">添加后可在任意舞台中点击功能右侧的「＋ 按钮」导入。</div>
                  </div>
                )}
              </div>
            </div>
            {project.features.length === 0 && (
              <div className="ui-side-empty">
                <Puzzle size={18} />
                <p>还没有功能。点击「新建功能」添加成就浏览库、存档、设置，或自定义 screen / label 功能。</p>
              </div>
            )}
            <div className="ui-feature-list">{project.features.map(renderFeatureRow)}</div>
          </div>

          <div className="ui-side-section ui-side-buttons">
            <div className="ui-side-head">
              <div>
                <div className="ui-eyebrow">STAGE UI</div>
                <strong>本舞台按钮 · {stageButtons.length}</strong>
              </div>
              <span className="ui-side-stage-chip" title={`当前舞台：${stage.name}`}>
                {stage.name}
              </span>
            </div>
            {stageButtons.length === 0 ? (
              <div className="ui-side-empty">
                <LayoutGrid size={18} />
                <p>当前舞台没有 UI 按钮。从上方的功能库点击「＋ 按钮」，即可把功能导入到「{stage.name}」。</p>
              </div>
            ) : (
              <div className="ui-stage-button-list">{stageButtons.map(renderStageButtonRow)}</div>
            )}
            <div className="ui-side-tip">
              {project.uiButtons.length > stageButtons.length && (
                <span>整个工程共有 {project.uiButtons.length} 个按钮；切换舞台或 UI 套件可查看并编辑属于它们的按钮。</span>
              )}
              {project.uiButtons.length === stageButtons.length && <span>按钮只显示在所属舞台与当前 UI 套件；切换时自动替换。</span>}
            </div>
          </div>
        </div>
      </aside>

      <main className="ui-main">
        <div className="ui-main-head">
          <div className="ui-title">
            <div className="ui-eyebrow">UI CUSTOMIZATION</div>
            <h1>界面自定义编辑器</h1>
            <p>用 1920×1080 设计空间调整按钮的位置与尺寸；把「功能」导入任一舞台，即可在游戏里点击打开。</p>
          </div>
          <div className="ui-main-controls">
            <label className="ui-stage-picker">
              <Monitor size={14} />
              <span>当前舞台</span>
              <Select className="ui-stage-select" value={stage.id} onChange={handleStageChange} ariaLabel="UI 编辑器当前舞台">
                {project.stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </label>
            <label className="ui-stage-picker ui-set-picker">
              <Layers size={14} />
              <span>UI 套件</span>
              <Select
                className="ui-stage-select"
                value={selectedUiSet?.id ?? ''}
                onChange={handleUiSetChange}
                ariaLabel="UI 编辑器当前 UI 套件"
                title="按钮属于当前选中的 UI 套件；游戏过程中由默认 UI 与时间轴「UI切换」点决定显示哪一套"
              >
                {uiSets.map((s, index) => (
                  <option key={s.id} value={s.id}>
                    {s.name}{index === 0 ? '（默认）' : ''}
                  </option>
                ))}
              </Select>
            </label>
            <button type="button" className="btn btn-outline btn-sm ui-open-stage" onClick={() => setActiveTab('stage')} title="切到舞台页，点击按钮测试功能与预览">
              <Eye size={14} /> 在舞台中预览
            </button>
          </div>
        </div>

        <div className="ui-ref-strip">
          <span className="ui-ref-strip-label"><LayoutGrid size={13} /> 参考</span>
          <span><b>设计分辨率</b> 1920×1080 · 16:9</span>
          <span><b>安全区</b> 5% · 96 / 54 px</span>
          <span><b>网格</b> 8 px</span>
          <span><b>按钮比例</b> 4:1 / 3:1 / 2:1 / 1:1</span>
          <span><b>点击目标</b> ≥ 48 px</span>
          <span><b>其他画面</b> 16:10 / 4:3 / 21:9 · 1280×720 … 4K</span>
          <span className="ui-ref-strip-more">完整标准见右侧「分辨率 / 比例标准」</span>
        </div>

        <div className="ui-preview-wrap">
          <div className="ui-preview-toolbar">
            <div className="ui-preview-title">
              <LayoutGrid size={15} />
              <span>预览</span>
              <em>1920×1080 · 缩放 {Math.round(scale * 100)}%</em>
            </div>
            <div className="ui-preview-tools">
              <Switch checked={showGuides} onChange={setShowGuides} label="安全框" size="sm" />
              <Switch checked={mockDialog} onChange={setMockDialog} label="模拟对话框" size="sm" />
              <span className="ui-preview-tip">拖动按钮移动 · 拖右下角手柄缩放 · Shift 吸附 8px 网格</span>
            </div>
          </div>

          <div className="ui-preview-fit" ref={fitRef} onPointerDown={() => { if (selectedButton) selectUiButton(null); }}>
            <div className="ui-stage-host" style={{ width: 1920 * scale, height: 1080 * scale }}>
              <div className="ui-design-stage" style={{ transform: `scale(${scale})` }}>
                {backgroundUrl ? (
                  <div className="ui-preview-bg" style={{ backgroundImage: `url("${backgroundUrl}")` }} />
                ) : (
                  <div className="ui-preview-bg is-empty">
                    <span>舞台「{stage.name}」暂无背景</span>
                    <em>仍可预览按钮位置；导出后按钮会叠在 Ren&apos;Py 的实际画面上。</em>
                  </div>
                )}
                {mockDialog && (
                  <div className="ui-mock-dialog">
                    <div className="ui-mock-name">明里</div>
                    <div className="ui-mock-text">……发什么呆呢？像这样的界面按钮，玩家随时都能点开；把成就浏览放到右上角试试看。</div>
                    <div className="ui-mock-next">▼</div>
                  </div>
                )}
                {showGuides && (
                  <div className="ui-guides" aria-hidden="true">
                    <div className="ui-guide-grid" />
                    <div className="ui-safe-box">
                      <span>安全区 5% · 1920×1080</span>
                    </div>
                    <div className="ui-guide-center-v" />
                    <div className="ui-guide-center-h" />
                  </div>
                )}
                {stageButtons.map((button) => {
                  const selected = selectedUiButtonId === button.id;
                  const size = clampButtonSize(button.width, button.height);
                  const center = clampButtonCenter({ x: button.x, y: button.y, ...size });
                  return (
                    <div
                      key={button.id}
                      className={clsx('ui-edit-button', selected && 'is-selected')}
                      data-ui-button-id={button.id}
                      style={{
                        left: `${center.x * 100}%`,
                        top: `${center.y * 100}%`,
                        width: size.width,
                        height: size.height,
                      }}
                      onPointerDown={(e) => startMoveButton(e, button)}
                    >
                      <div className="ui-button-face is-editing" style={buttonCssStyle(button)}>
                        <span className="ui-button-label">{button.label || button.name || '按钮'}</span>
                      </div>
                      {selected && (
                        <button
                          type="button"
                          className="ui-resize-handle"
                          aria-label="拖动缩放按钮"
                          title="拖动缩放（按住 Shift 吸附 8px）"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            startResizeButton(e, button);
                          }}
                        />
                      )}
                    </div>
                  );
                })}
                {stageButtons.length === 0 && (
                  <div className="ui-preview-empty">
                    <span>还没有 UI 按钮</span>
                    <em>从左侧功能库点击「＋ 按钮」即可导入到「{stage.name}」</em>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="ui-preview-foot">
            <span>
              <Info size={13} /> 导出后按钮位于 Ren&apos;Py screens 层（zorder 150），整个舞台期间显示；切换舞台时自动隐藏 / 替换。
            </span>
            <span>
              本舞台 {stageButtons.length} 个按钮 · 工程 {project.uiButtons.length} 个 · 功能 {project.features.length} 个
            </span>
          </div>
        </div>
      </main>

      <aside className="ui-right panel-surface" aria-label="属性与参考标准">
        {selectedButton ? renderButtonInspector(selectedButton) : selectedFeature ? renderFeatureInspector(selectedFeature) : renderGuide()}
        {renderReferencePanel()}
      </aside>
    </div>
  );
}
