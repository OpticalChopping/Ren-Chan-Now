import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpenText,
  Copy,
  Info,
  LayoutGrid,
  Layers,
  MessageSquare,
  MonitorPlay,
  PanelsTopLeft,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useApp } from '../store';
import type {
  DialogueNameboxDef,
  DialogueUiButtonDef,
  DialogueUiMode,
  DialogueUiPanelDef,
  Project,
  UiSetDef,
} from '../types';
import {
  DIALOGUE_MODE_EYEBROW,
  DIALOGUE_MODE_HINT,
  DIALOGUE_MODE_LABEL,
  DIALOGUE_QUICK_ACTIONS,
  DIALOGUE_QUICK_ACTION_LABEL,
  clampDialogueHeight,
  clampDialogueWidth,
  clampDialogueCenterX,
  clampDialogueCenterY,
  dialogueButtonSvgAssetPath,
  dialoguePanelRect,
  dialogueQuickActionExpression,
  dialogueScreenName,
  dialogueTransformName,
  hexToRgba,
} from '../lib/dialogueUi';
import { makeDefaultDialogueWindow, makeDefaultNamebox, makeDefaultNvlWindow } from '../lib/factories';
import { getAsset } from '../lib/compiler';
import { resolveAssetUrl } from '../lib/exporter';
import { characterFontFamily } from '../lib/fonts';
import { buttonCssStyle, clampButtonCenter, clampButtonSize, normalizeHexColor } from '../lib/ui';
import { Field, IconButton, NumberInput, Select, SliderField, Switch, TextInput } from './common';

type DialogueElementSelection =
  | { kind: 'window' }
  | { kind: 'namebox' }
  | { kind: 'button'; buttonId: string }
  | null;

type PanelPatch = Partial<DialogueUiPanelDef> & { enabled?: boolean };

function isHex6(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

function ColorField({
  label,
  value,
  fallback,
  onChange,
}: {
  label: string;
  value: string;
  fallback: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className={clsx('ui-color-field', !isHex6(value) && 'has-error')}>
      <span className="field-label">{label}</span>
      <div className="ui-color-control">
        <input
          type="color"
          className="ui-color-picker"
          aria-label={`${label}选择器`}
          value={normalizeHexColor(value, fallback)}
          onChange={(e) => onChange(e.target.value)}
        />
        <TextInput mono value={value} onChange={onChange} title={`${label}（6 位十六进制，如 #101522）`} />
      </div>
    </div>
  );
}

function imageAssetsOf(project: Project) {
  return project.assets.filter((a) => a.kind === 'background' || a.kind === 'sprite' || a.kind === 'ui');
}

function isImageKind(kind: string | undefined): boolean {
  return kind === 'background' || kind === 'sprite' || kind === 'ui';
}

export function DialogueUiView() {
  const project = useApp((s) => s.project);
  const selectedUiSetId = useApp((s) => s.selectedUiSetId);
  const selectUiSet = useApp((s) => s.selectUiSet);
  const addUiSet = useApp((s) => s.addUiSet);
  const duplicateUiSet = useApp((s) => s.duplicateUiSet);
  const updateUiSet = useApp((s) => s.updateUiSet);
  const deleteUiSet = useApp((s) => s.deleteUiSet);
  const moveUiSet = useApp((s) => s.moveUiSet);
  const setDialogueUiEnabled = useApp((s) => s.setDialogueUiEnabled);
  const updateDialoguePanel = useApp((s) => s.updateDialoguePanel);
  const updateDialogueNvlSettings = useApp((s) => s.updateDialogueNvlSettings);
  const addDialogueButton = useApp((s) => s.addDialogueButton);
  const duplicateDialogueButton = useApp((s) => s.duplicateDialogueButton);
  const updateDialogueButton = useApp((s) => s.updateDialogueButton);
  const deleteDialogueButton = useApp((s) => s.deleteDialogueButton);
  const checkpoint = useApp((s) => s.checkpoint);
  const commitTransient = useApp((s) => s.commitTransient);
  const askConfirm = useApp((s) => s.askConfirm);
  const setActiveTab = useApp((s) => s.setActiveTab);

  const [mode, setMode] = useState<DialogueUiMode>('adv');
  const [selection, setSelection] = useState<DialogueElementSelection>({ kind: 'window' });
  const [showGuides, setShowGuides] = useState(true);
  const [scale, setScale] = useState(0.42);
  const [sampleStageId, setSampleStageId] = useState<string>(() => project.startStageId ?? project.stages[0]?.id ?? '');
  const fitRef = useRef<HTMLDivElement | null>(null);

  const uiSets = project.uiSets;
  const selectedSet = uiSets.find((s) => s.id === selectedUiSetId) ?? uiSets[0];
  const selectedSetIndex = selectedSet ? uiSets.findIndex((s) => s.id === selectedSet.id) : -1;
  const config = selectedSet ? (mode === 'adv' ? selectedSet.dialogue : selectedSet.nvl) : null;
  const windowPanel = config?.window;
  const namebox = selectedSet?.dialogue.namebox;
  const buttons = config?.buttons ?? [];
  const selectedButton =
    selection?.kind === 'button' ? buttons.find((b) => b.id === selection.buttonId) ?? null : null;
  const dialogueEnabled = project.dialogueUi?.enabled === true;
  const imageAssets = useMemo(() => imageAssetsOf(project), [project.assets]);
  const sampleStage =
    project.stages.find((s) => s.id === sampleStageId) ??
    project.stages.find((s) => s.id === project.startStageId) ??
    project.stages[0];

  // 预览中选一个实际角色作为说话人与文字颜色的参考。
  const advSpeaker =
    project.characters.find((c) => c.kind === 'adv' && !c.isNarrator) ??
    project.characters.find((c) => c.kind === 'adv') ??
    project.characters[0];
  const nvlSpeaker =
    project.characters.find((c) => c.kind === 'nvl' && !c.isNarrator) ??
    project.characters.find((c) => c.kind === 'nvl') ??
    advSpeaker;
  const advFont = characterFontFamily(project, advSpeaker, 'adv');
  const nvlFont = characterFontFamily(project, nvlSpeaker, 'nvl');
  const sampleStageBgAsset = sampleStage ? getAsset(project, sampleStage.backgroundAssetId) : undefined;
  const sampleStageBgUrl =
    sampleStageBgAsset && isImageKind(sampleStageBgAsset.kind) ? resolveAssetUrl(sampleStageBgAsset.url) : null;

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
  }, [mode, selectedSet?.id]);

  useEffect(() => {
    setSelection({ kind: 'window' });
  }, [selectedSet?.id, mode]);

  useEffect(() => {
    if (selection?.kind === 'button' && !buttons.some((b) => b.id === selection.buttonId)) {
      setSelection({ kind: 'window' });
    }
  }, [buttons, selection]);

  useEffect(() => {
    if (!project.stages.some((s) => s.id === sampleStageId)) {
      setSampleStageId(project.startStageId ?? project.stages[0]?.id ?? '');
    }
  }, [project.stages, project.startStageId, sampleStageId]);

  const patchPanel = (part: 'window' | 'namebox', patch: PanelPatch) => {
    if (!selectedSet) return;
    updateDialoguePanel(selectedSet.id, mode, part, patch);
  };

  const patchButton = (buttonId: string, patch: Partial<DialogueUiButtonDef>, opts?: { history?: boolean }) => {
    if (!selectedSet) return;
    updateDialogueButton(selectedSet.id, mode, buttonId, patch, opts);
  };

  // ------------------------------------------------------------------ drag / resize in design space
  const startMovePanel = (e: React.PointerEvent, part: 'window' | 'namebox', panel: DialogueUiPanelDef) => {
    if (e.button !== 0 || !selectedSet) return;
    e.stopPropagation();
    e.preventDefault();
    setSelection({ kind: part });
    const setId = selectedSet.id;
    const currentMode = mode;
    const startX = e.clientX;
    const startY = e.clientY;
    const ox = panel.x;
    const oy = panel.y;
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
      updateDialoguePanel(setId, currentMode, part, { x: nx, y: ny }, { history: false });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (started) commitTransient();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResizePanel = (e: React.PointerEvent, part: 'window' | 'namebox', panel: DialogueUiPanelDef) => {
    if (e.button !== 0 || !selectedSet) return;
    e.stopPropagation();
    e.preventDefault();
    setSelection({ kind: part });
    const setId = selectedSet.id;
    const currentMode = mode;
    const startX = e.clientX;
    const startY = e.clientY;
    const w0 = panel.width;
    const h0 = panel.height;
    const panelScale = Math.max(0.25, panel.scale);
    const left = panel.x * 1920 - (w0 * panelScale) / 2;
    const top = panel.y * 1080 - (h0 * panelScale) / 2;
    let started = false;
    const onMove = (ev: PointerEvent) => {
      if (!started && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 2) return;
      if (!started) {
        started = true;
        checkpoint();
      }
      let w = w0 + (ev.clientX - startX) / (scale * panelScale);
      let h = h0 + (ev.clientY - startY) / (scale * panelScale);
      if (ev.shiftKey) {
        w = Math.round(w / 8) * 8;
        h = Math.round(h / 8) * 8;
      }
      const width = clampDialogueWidth(w);
      const height = clampDialogueHeight(h);
      updateDialoguePanel(
        setId,
        currentMode,
        part,
        {
          width,
          height,
          x: clampDialogueCenterX((left + (width * panelScale) / 2) / 1920),
          y: clampDialogueCenterY((top + (height * panelScale) / 2) / 1080),
        },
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

  const startMoveButton = (e: React.PointerEvent, button: DialogueUiButtonDef) => {
    if (e.button !== 0 || !selectedSet) return;
    e.stopPropagation();
    e.preventDefault();
    setSelection({ kind: 'button', buttonId: button.id });
    const setId = selectedSet.id;
    const currentMode = mode;
    const startX = e.clientX;
    const startY = e.clientY;
    const { width, height } = clampButtonSize(button.width, button.height);
    let started = false;
    const onMove = (ev: PointerEvent) => {
      if (!started && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 2) return;
      if (!started) {
        started = true;
        checkpoint();
      }
      let nx = button.x + (ev.clientX - startX) / (1920 * scale);
      let ny = button.y + (ev.clientY - startY) / (1080 * scale);
      if (ev.shiftKey) {
        nx = Math.round((nx * 1920) / 8) * 8 / 1920;
        ny = Math.round((ny * 1080) / 8) * 8 / 1080;
      }
      const center = clampButtonCenter({ x: nx, y: ny, width, height });
      updateDialogueButton(setId, currentMode, button.id, { x: center.x, y: center.y }, { history: false });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (started) commitTransient();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResizeButton = (e: React.PointerEvent, button: DialogueUiButtonDef) => {
    if (e.button !== 0 || !selectedSet) return;
    e.stopPropagation();
    e.preventDefault();
    setSelection({ kind: 'button', buttonId: button.id });
    const setId = selectedSet.id;
    const currentMode = mode;
    const startX = e.clientX;
    const startY = e.clientY;
    const { width: w0, height: h0 } = clampButtonSize(button.width, button.height);
    const left = button.x * 1920 - w0 / 2;
    const top = button.y * 1080 - h0 / 2;
    let started = false;
    const onMove = (ev: PointerEvent) => {
      if (!started && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 2) return;
      if (!started) {
        started = true;
        checkpoint();
      }
      let w = w0 + (ev.clientX - startX) / scale;
      let h = h0 + (ev.clientY - startY) / scale;
      if (ev.shiftKey) {
        w = Math.round(w / 8) * 8;
        h = Math.round(h / 8) * 8;
      }
      const size = clampButtonSize(w, h);
      const center = clampButtonCenter({
        x: (left + size.width / 2) / 1920,
        y: (top + size.height / 2) / 1080,
        width: size.width,
        height: size.height,
      });
      updateDialogueButton(
        setId,
        currentMode,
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

  // ------------------------------------------------------------------ UI set management
  const handleSelectSet = (id: string) => {
    selectUiSet(id);
  };

  const handleDeleteSet = (set: UiSetDef) => {
    if (uiSets[0]?.id === set.id) return;
    const setButtons = project.uiButtons.filter((b) => b.uiSetId === set.id).length;
    askConfirm({
      title: `删除 UI 套件「${set.name}」？`,
      message: `这套 UI 的四类菜单、对话 / NVL 界面配置、菜单按钮、快捷按钮都会一起删除${setButtons ? `，它的 ${setButtons} 个舞台按钮也会被移除` : ''}；可以点击撤销恢复。默认套件不能删除。`,
      confirmLabel: '删除 UI 套件',
      danger: true,
      onConfirm: () => {
        deleteUiSet(set.id);
        setSelection({ kind: 'window' });
      },
    });
  };

  const handleModeChange = (next: DialogueUiMode) => {
    setMode(next);
    setSelection({ kind: 'window' });
  };

  const handleAddButton = () => {
    if (!selectedSet) return;
    const id = addDialogueButton(selectedSet.id, mode);
    if (id) setSelection({ kind: 'button', buttonId: id });
  };

  const handleDuplicateButton = () => {
    if (!selectedSet || !selectedButton) return;
    const id = duplicateDialogueButton(selectedSet.id, mode, selectedButton.id);
    if (id) setSelection({ kind: 'button', buttonId: id });
  };

  const handleDeleteButton = () => {
    if (!selectedSet || !selectedButton) return;
    deleteDialogueButton(selectedSet.id, mode, selectedButton.id);
    setSelection({ kind: 'window' });
  };

  const panelDefaults = (part: 'window' | 'namebox'): DialogueUiPanelDef =>
    mode === 'adv'
      ? part === 'namebox'
        ? makeDefaultNamebox()
        : makeDefaultDialogueWindow()
      : makeDefaultNvlWindow();

  const resetPanelGeometry = (part: 'window' | 'namebox') => {
    const defaults = panelDefaults(part);
    patchPanel(part, { x: defaults.x, y: defaults.y, width: defaults.width, height: defaults.height, scale: defaults.scale });
  };

  // ------------------------------------------------------------------ left sidebar
  const renderModeNav = () => (
    <div className="ui-side-section">
      <div className="ui-side-head">
        <div>
          <div className="ui-eyebrow">DIALOGUE UI</div>
          <strong>界面模式</strong>
        </div>
      </div>
      <div className="frontend-page-list">
        <button
          type="button"
          className={clsx('frontend-page-btn', mode === 'adv' && 'is-active')}
          data-dialogue-mode-nav="adv"
          onClick={() => handleModeChange('adv')}
        >
          <span className="frontend-page-icon">
            <MessageSquare size={15} />
          </span>
          <span className="frontend-page-text">
            <b>对话界面</b>
            <em>ADV · 对话框 / 名牌 / 快捷按钮</em>
          </span>
        </button>
        <button
          type="button"
          className={clsx('frontend-page-btn', mode === 'nvl' && 'is-active')}
          data-dialogue-mode-nav="nvl"
          onClick={() => handleModeChange('nvl')}
        >
          <span className="frontend-page-icon">
            <BookOpenText size={15} />
          </span>
          <span className="frontend-page-text">
            <b>NVL 界面</b>
            <em>全屏文字页 · 窗口 / 行距 / 快捷按钮</em>
          </span>
        </button>
      </div>
      <div className="ui-side-tip">
        每套 UI 套件分别保存对话与 NVL 界面；新游戏从默认套件开始，时间轴「UI切换」点与分支会决定当前活动套件。
      </div>
    </div>
  );

  const renderElementList = () => {
    if (!selectedSet || !config || !windowPanel) return null;
    const panelSummary = (panel: DialogueUiPanelDef) => {
      const rect = dialoguePanelRect(panel);
      return `${Math.round(rect.width)}×${Math.round(rect.height)} · ${Math.round(panel.x * 100)}%, ${Math.round(panel.y * 100)}%`;
    };
    return (
      <div className="ui-side-section">
        <div className="ui-side-head">
          <div>
            <div className="ui-eyebrow">LAYERS</div>
            <strong>画布元素 · {buttons.length + 1 + (mode === 'adv' ? 1 : 0)}</strong>
          </div>
          <IconButton title="添加快捷按钮" ariaLabel="添加快捷按钮" onClick={handleAddButton}>
            <Plus size={15} />
          </IconButton>
        </div>
        <div className="dialogue-element-list">
          <button
            type="button"
            className={clsx('dialogue-element-btn', selection?.kind === 'window' && 'is-selected')}
            data-dialogue-layer="window"
            onClick={() => setSelection({ kind: 'window' })}
          >
            <span className="dialogue-element-icon"><PanelsTopLeft size={14} /></span>
            <span className="dialogue-element-text">
              <b>{mode === 'adv' ? '对话框' : 'NVL 窗口'}</b>
              <em>{panelSummary(windowPanel)}</em>
            </span>
          </button>
          {mode === 'adv' && namebox && (
            <button
              type="button"
              className={clsx('dialogue-element-btn', selection?.kind === 'namebox' && 'is-selected')}
              data-dialogue-layer="namebox"
              onClick={() => setSelection({ kind: 'namebox' })}
            >
              <span className="dialogue-element-icon"><TypeIcon /></span>
              <span className="dialogue-element-text">
                <b>名牌</b>
                <em>{namebox.enabled ? panelSummary(namebox) : '已关闭 · 点击启用'}</em>
              </span>
            </button>
          )}
          {buttons.map((button) => {
            const selected = selection?.kind === 'button' && selection.buttonId === button.id;
            return (
              <button
                key={button.id}
                type="button"
                className={clsx('dialogue-element-btn', selected && 'is-selected')}
                data-dialogue-layer={`button:${button.id}`}
                onClick={() => setSelection({ kind: 'button', buttonId: button.id })}
              >
                <span className="dialogue-element-icon"><Layers size={14} /></span>
                <span className="dialogue-element-text">
                  <b>按钮 · {button.label || '未命名'}</b>
                  <em>{DIALOGUE_QUICK_ACTION_LABEL[button.action]} · {Math.round(button.width)}×{Math.round(button.height)}</em>
                </span>
              </button>
            );
          })}
        </div>
        <div className="ui-side-tip">
          单击元素后在右侧编辑；也可以直接在画布上点击 / 拖动。快捷按钮右上角的圆形手柄用于留白 / 尺寸调整。
        </div>
      </div>
    );
  };

  const renderSetList = () => (
    <div className="ui-side-section">
      <div className="ui-side-head">
        <div>
          <div className="ui-eyebrow">UI SETS</div>
          <strong>UI 套件 · {uiSets.length}</strong>
        </div>
        <IconButton title="新建 UI 套件" ariaLabel="新建 UI 套件" onClick={() => { addUiSet(); }}>
          <Plus size={15} />
        </IconButton>
      </div>
      <div className="frontend-set-list">
        {uiSets.map((set, index) => {
          const isDefault = index === 0;
          return (
            <div key={set.id} className={clsx('frontend-set-row', selectedSet?.id === set.id && 'is-selected')}>
              <button
                type="button"
                className="frontend-set-main"
                onClick={() => handleSelectSet(set.id)}
                title={isDefault ? '默认套件（新游戏起始 + 兜底）' : set.condition.trim() ? `备用条件：${set.condition.trim()}` : '由时间轴「UI切换」点选择'}
              >
                <span className="frontend-item-index">{index + 1}</span>
                <span className="frontend-item-text">
                  <b>{set.name || '未命名套件'}</b>
                  <em>{isDefault ? '默认 · 新游戏起始' : set.condition.trim() ? `备用：${set.condition.trim()}` : '时间轴 UI 切换'}</em>
                </span>
              </button>
              <div className="frontend-row-actions">
                {!isDefault && (
                  <>
                    <IconButton
                      title="上移（提高备用条件 / 默认插入优先级）"
                      ariaLabel="上移 UI 套件"
                      disabled={index <= 1}
                      onClick={() => moveUiSet(set.id, -1)}
                    >
                      <ArrowUp size={12} />
                    </IconButton>
                    <IconButton
                      title="下移（降低备用条件 / 默认插入优先级）"
                      ariaLabel="下移 UI 套件"
                      disabled={index >= uiSets.length - 1}
                      onClick={() => moveUiSet(set.id, 1)}
                    >
                      <ArrowDown size={12} />
                    </IconButton>
                    <IconButton title="删除 UI 套件" ariaLabel="删除 UI 套件" onClick={() => handleDeleteSet(set)}>
                      <Trash2 size={12} />
                    </IconButton>
                  </>
                )}
                {isDefault && <span className="frontend-default-badge">默认</span>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="frontend-set-buttons">
        <button type="button" className="btn btn-outline btn-sm frontend-add-set" onClick={() => { addUiSet(); }}>
          <Plus size={13} /> 新建套件
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm frontend-copy-set"
          onClick={() => { if (selectedSet) duplicateUiSet(selectedSet.id); }}
          disabled={!selectedSet}
          title="复制当前套件的菜单、对话 / NVL 界面与快捷按钮"
        >
          <Copy size={13} /> 复制当前
        </button>
      </div>
      {selectedSet && (
        <Field label="套件名称" className="dialogue-set-name" hint="显示在编辑器和 UI 套件列表中；不会影响已生成的 screen 名称。">
          <TextInput
            value={selectedSet.name}
            onChange={(v) => updateUiSet(selectedSet.id, { name: v })}
            placeholder="例如：UI二号 / DLC 夜篇"
          />
        </Field>
      )}
      <button
        type="button"
        className="btn btn-outline btn-sm dialogue-open-frontend"
        onClick={() => setActiveTab('frontend')}
      >
        <MonitorPlay size={13} /> 管理菜单 / 备用条件
      </button>
      <div className="ui-side-tip">
        默认套件是新游戏起始与兜底，不能删除或移动。四类菜单、舞台按钮和备用条件仍在「开场菜单」「界面」页管理；本页专注于对话与 NVL UI。
      </div>
    </div>
  );

  // ------------------------------------------------------------------ right inspector
  const renderPanelInspector = (part: 'window' | 'namebox', panel: DialogueUiPanelDef | DialogueNameboxDef) => {
    if (!selectedSet) return null;
    const bgAsset = panel.backgroundAssetId ? getAsset(project, panel.backgroundAssetId) : undefined;
    const usesImage = !!bgAsset && isImageKind(bgAsset.kind);
    const bgUrl = usesImage ? resolveAssetUrl(bgAsset.url) : null;
    const effective = dialoguePanelRect(panel);
    const isNamebox = part === 'namebox';
    const defaultPart: 'window' | 'namebox' = isNamebox ? 'namebox' : 'window';
    const nvl = selectedSet.nvl;
    return (
      <>
        <div className="ui-inspector-head">
          <div>
            <div className="ui-eyebrow">{isNamebox ? 'NAMEBOX' : mode === 'adv' ? 'ADV WINDOW' : 'NVL WINDOW'}</div>
            <h2>{isNamebox ? '名牌属性' : mode === 'adv' ? '对话框属性' : 'NVL 窗口属性'}</h2>
            <div className="ui-inspector-sub">{selectedSet.name} · {mode === 'adv' ? '对话界面' : 'NVL 界面'}</div>
          </div>
          <IconButton
            title="重置位置与缩放"
            ariaLabel="重置面板位置与缩放"
            onClick={() => resetPanelGeometry(defaultPart)}
          >
            <RotateCcw size={14} />
          </IconButton>
        </div>
        <div className="ui-inspector-scroll dialogue-panel-inspector">
          {isNamebox && 'enabled' in panel && (
            <div className="dialogue-inspector-toggle">
              <div>
                <div className="field-label">显示名牌</div>
                <div className="field-hint">关闭后导出的 say screen 不包含 namebox，角色名不会显示。</div>
              </div>
              <Switch
                checked={panel.enabled}
                onChange={(v) => patchPanel('namebox', { enabled: v })}
              />
            </div>
          )}

          <div className="ui-inspector-section">
            <div className="ui-section-head">背景与外观</div>
            <Field label="背景图片（可选）" hint={usesImage ? '已选图片：以 9-slice / Frame 方式导出；不再应用下方的纯色、描边与圆角。' : '不选择图片时，由纯色、描边与圆角生成 96×96 的 9-slice SVG 背景。'}>
              <Select
                value={panel.backgroundAssetId ?? ''}
                onChange={(v) => patchPanel(defaultPart, { backgroundAssetId: v || null })}
                ariaLabel={`${isNamebox ? '名牌' : '窗口'}背景图片`}
              >
                <option value="">无（纯色 / 生成 9-slice）</option>
                {imageAssets.map((asset) => (
                  <option key={asset.id} value={asset.id}>{asset.name} · {asset.kind}</option>
                ))}
              </Select>
            </Field>
            {panel.backgroundAssetId && !usesImage && (
              <div className="callout is-warning">
                <AlertTriangle size={14} />
                <div>引用的图片素材不存在或不是图片；导出时会回退为纯色背景。</div>
              </div>
            )}
            {usesImage ? (
              <Field label="图片九宫格边距" hint="单位设计像素；0 表示整图拉伸；边距会按面板宽高上限夹紧。">
                <div className="dialogue-field-image-border">
                  <NumberInput
                    value={panel.imageBorder}
                    onChange={(v) => patchPanel(defaultPart, { imageBorder: v })}
                    min={0}
                    max={96}
                    step={1}
                    suffix="px"
                  />
                </div>
              </Field>
            ) : (
              <>
                <ColorField
                  label="背景色"
                  value={panel.backgroundColor}
                  fallback="#101522"
                  onChange={(v) => patchPanel(defaultPart, { backgroundColor: v })}
                />
                <SliderField
                  label="背景不透明度"
                  value={panel.backgroundOpacity}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(v) => patchPanel(defaultPart, { backgroundOpacity: v })}
                  format={(v) => `${Math.round(v * 100)}%`}
                />
                <div className="grid-2">
                  <ColorField
                    label="描边色"
                    value={panel.borderColor}
                    fallback="#ff9d72"
                    onChange={(v) => patchPanel(defaultPart, { borderColor: v })}
                  />
                  <div className="dialogue-field-inline">
                    <Field label="描边宽度">
                      <NumberInput
                        value={panel.borderWidth}
                        onChange={(v) => patchPanel(defaultPart, { borderWidth: v })}
                        min={0}
                        max={6}
                        step={1}
                        suffix="px"
                      />
                    </Field>
                    <Field label="圆角">
                      <NumberInput
                        value={panel.radius}
                        onChange={(v) => patchPanel(defaultPart, { radius: v })}
                        min={0}
                        max={32}
                        step={1}
                        suffix="px"
                      />
                    </Field>
                  </div>
                </div>
              </>
            )}
            {!isNamebox && (
              <Field label="文字内边距" hint="对话框 / NVL 窗口内的文字与边框之间的留白；随缩放比例一起放大。">
                <div className="dialogue-field-padding">
                  <NumberInput
                    value={panel.padding}
                    onChange={(v) => patchPanel(defaultPart, { padding: v })}
                    min={0}
                    max={200}
                    step={4}
                    suffix="px"
                  />
                </div>
              </Field>
            )}
            {isNamebox && (
              <div className="field-hint field-hint-block">名牌文字沿用角色的姓名颜色与字体；这里调整名牌底板和位置。</div>
            )}
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">默认位置与缩放</div>
            <div className="grid-2">
              <Field label="默认 X 位置" className="dialogue-field-x" hint="相对 1920 画布宽度的中心位置">
                <NumberInput
                  value={Math.round(panel.x * 100)}
                  onChange={(v) => patchPanel(defaultPart, { x: clampDialogueCenterX(v / 100) })}
                  min={0}
                  max={100}
                  step={1}
                  suffix="%"
                />
              </Field>
              <Field label="默认 Y 位置" className="dialogue-field-y" hint="相对 1080 画布高度的中心位置">
                <NumberInput
                  value={Math.round(panel.y * 100)}
                  onChange={(v) => patchPanel(defaultPart, { y: clampDialogueCenterY(v / 100) })}
                  min={0}
                  max={100}
                  step={1}
                  suffix="%"
                />
              </Field>
            </div>
            <div className="grid-2">
              <Field label="基础宽度" className="dialogue-field-width">
                <NumberInput
                  value={Math.round(panel.width)}
                  onChange={(v) => patchPanel(defaultPart, { width: clampDialogueWidth(v) })}
                  min={80}
                  max={1920}
                  step={8}
                  suffix="px"
                />
              </Field>
              <Field label="基础高度" className="dialogue-field-height">
                <NumberInput
                  value={Math.round(panel.height)}
                  onChange={(v) => patchPanel(defaultPart, { height: clampDialogueHeight(v) })}
                  min={48}
                  max={1080}
                  step={8}
                  suffix="px"
                />
              </Field>
            </div>
            <SliderField
              label="缩放比例"
              value={panel.scale}
              min={0.25}
              max={3}
              step={0.01}
              onChange={(v) => patchPanel(defaultPart, { scale: v })}
              format={(v) => `${v.toFixed(2)}×`}
            />
            <div className="dialogue-field-scale">
              <Field label="缩放数值（精确输入）">
                <NumberInput
                  value={panel.scale}
                  onChange={(v) => patchPanel(defaultPart, { scale: v })}
                  min={0.25}
                  max={3}
                  step={0.05}
                  suffix="×"
                />
              </Field>
            </div>
            <div className={clsx('dialogue-effective-size', effective.overflow && 'is-overflow')}>
              <Info size={13} />
              <span>
                实际尺寸 <b>{Math.round(effective.width)} × {Math.round(effective.height)} px</b>
                {effective.overflow ? '；已超出 1920×1080 画布，导出时仍按当前尺寸生成。' : '；框内文字随缩放一起放大。'}
              </span>
            </div>
            <div className="ui-inspector-actions">
              <button
                type="button"
                className="btn btn-outline btn-sm dialogue-reset-panel"
                onClick={() => resetPanelGeometry(defaultPart)}
              >
                <RotateCcw size={13} /> 恢复默认位置与缩放
              </button>
            </div>
          </div>

          {mode === 'nvl' && !isNamebox && (
            <div className="ui-inspector-section">
              <div className="ui-section-head">NVL 文字排版</div>
              <SliderField
                label="段落行距"
                value={nvl.lineSpacing}
                min={0}
                max={80}
                step={1}
                onChange={(v) => updateDialogueNvlSettings(selectedSet.id, { lineSpacing: v })}
                format={(v) => `${Math.round(v)}px`}
              />
              <div className="field-hint field-hint-block">行距写入 NVL vbox；文字沿用 NVL 字体与角色设置。</div>
            </div>
          )}

          <div className="callout is-subtle">
            <Info size={14} />
            <div>
              生成 <code>{dialogueScreenName(mode, selectedSet.slug)}</code>；以 <code>{dialogueTransformName(mode, selectedSet.slug, defaultPart)}</code> 定位与缩放。
              {usesImage && bgUrl ? ' 预览用整图近似，Ren\'Py 中按 9-slice Frame 绘制。' : ''}
            </div>
          </div>
        </div>
      </>
    );
  };

  const renderButtonInspector = (button: DialogueUiButtonDef) => {
    if (!selectedSet) return null;
    return (
      <>
        <div className="ui-inspector-head">
          <div>
            <div className="ui-eyebrow">QUICK BUTTON</div>
            <h2>快捷按钮属性</h2>
            <div className="ui-inspector-sub">{selectedSet.name} · {mode === 'adv' ? '对话界面' : 'NVL 界面'}</div>
          </div>
          <IconButton
            title="复制按钮"
            ariaLabel="复制快捷按钮"
            onClick={handleDuplicateButton}
          >
            <Copy size={14} />
          </IconButton>
        </div>
        <div className="ui-inspector-scroll dialogue-button-inspector">
          <div className="ui-inspector-section">
            <div className="ui-section-head">内容与动作</div>
            <Field label="按钮文案" className="dialogue-button-field-label">
              <TextInput
                value={button.label}
                onChange={(v) => patchButton(button.id, { label: v })}
                placeholder="例如：历史 / 自动 / 存档"
              />
            </Field>
            <Field label="动作" className="dialogue-button-field-action" hint={dialogueQuickActionExpression(button.action)}>
              <Select
                value={button.action}
                onChange={(v) => patchButton(button.id, { action: v as DialogueUiButtonDef['action'] })}
                ariaLabel="快捷按钮动作"
              >
                {DIALOGUE_QUICK_ACTIONS.map((action) => (
                  <option key={action} value={action}>
                    {DIALOGUE_QUICK_ACTION_LABEL[action]} · {dialogueQuickActionExpression(action)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">位置与尺寸</div>
            <div className="grid-2">
              <Field label="X 位置" className="dialogue-button-field-x">
                <NumberInput
                  value={Math.round(button.x * 100)}
                  onChange={(v) => patchButton(button.id, { x: clampButtonCenter({ x: v / 100, y: button.y, width: button.width, height: button.height }).x })}
                  min={0}
                  max={100}
                  step={1}
                  suffix="%"
                />
              </Field>
              <Field label="Y 位置" className="dialogue-button-field-y">
                <NumberInput
                  value={Math.round(button.y * 100)}
                  onChange={(v) => patchButton(button.id, { y: clampButtonCenter({ x: button.x, y: v / 100, width: button.width, height: button.height }).y })}
                  min={0}
                  max={100}
                  step={1}
                  suffix="%"
                />
              </Field>
            </div>
            <div className="grid-2">
              <Field label="宽度" className="dialogue-button-field-width">
                <NumberInput
                  value={Math.round(button.width)}
                  onChange={(v) => {
                    const size = clampButtonSize(v, button.height);
                    patchButton(button.id, { width: size.width, ...clampButtonCenter({ x: button.x, y: button.y, width: size.width, height: size.height }) });
                  }}
                  min={48}
                  max={1600}
                  step={4}
                  suffix="px"
                />
              </Field>
              <Field label="高度" className="dialogue-button-field-height">
                <NumberInput
                  value={Math.round(button.height)}
                  onChange={(v) => {
                    const size = clampButtonSize(button.width, v);
                    patchButton(button.id, { height: size.height, ...clampButtonCenter({ x: button.x, y: button.y, width: size.width, height: size.height }) });
                  }}
                  min={32}
                  max={600}
                  step={2}
                  suffix="px"
                />
              </Field>
            </div>
            <div className="field-hint field-hint-block">按钮使用 1920×1080 设计像素；拖动画布上的按钮移动，拖右下角手柄改尺寸。</div>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">颜色与字形</div>
            <ColorField label="背景色" value={button.backgroundColor} fallback="#1b2438" onChange={(v) => patchButton(button.id, { backgroundColor: v })} />
            <ColorField label="悬停背景色" value={button.hoverColor} fallback="#2c3a56" onChange={(v) => patchButton(button.id, { hoverColor: v })} />
            <ColorField label="文字色" value={button.textColor} fallback="#f7f1e6" onChange={(v) => patchButton(button.id, { textColor: v })} />
            <ColorField label="描边色" value={button.borderColor} fallback="#ff9d72" onChange={(v) => patchButton(button.id, { borderColor: v })} />
            <div className="grid-2">
              <Field label="描边宽度">
                <NumberInput value={button.borderWidth} onChange={(v) => patchButton(button.id, { borderWidth: Math.max(0, Math.min(6, v)) })} min={0} max={6} step={1} suffix="px" />
              </Field>
              <Field label="圆角">
                <NumberInput value={button.radius} onChange={(v) => patchButton(button.id, { radius: Math.max(0, Math.min(32, v)) })} min={0} max={32} step={1} suffix="px" />
              </Field>
            </div>
            <Field label="字号" className="dialogue-button-field-font">
              <NumberInput value={button.fontSize} onChange={(v) => patchButton(button.id, { fontSize: Math.max(12, Math.min(72, v)) })} min={12} max={72} step={1} suffix="px" />
            </Field>
          </div>

          <div className="callout is-subtle">
            <Info size={14} />
            <div>
              导出为按钮 screen 中的 9-slice 背景与 <code>{dialogueQuickActionExpression(button.action)}</code> 动作；资源 <code>{dialogueButtonSvgAssetPath(mode, selectedSet.slug, button.id, 'idle')}</code>。
            </div>
          </div>

          <div className="ui-inspector-actions">
            <button type="button" className="btn btn-outline btn-sm dialogue-duplicate-button" onClick={handleDuplicateButton}>
              <Copy size={13} /> 复制按钮
            </button>
            <button type="button" className="btn btn-outline btn-sm dialogue-delete-button" onClick={handleDeleteButton}>
              <Trash2 size={13} /> 删除按钮
            </button>
          </div>
          <div className="field-hint field-hint-block">
            快捷按钮显示在 say / nvl screen 中；history / save / load / preferences 动作依赖目标工程的同名学生 / 游戏菜单 screen（Ren'Py 默认 GUI 具备）。
          </div>
        </div>
      </>
    );
  };

  const renderGuideInspector = () => (
    <>
      <div className="ui-inspector-head">
        <div>
          <div className="ui-eyebrow">DIALOGUE &amp; NVL</div>
          <h2>对话 / NVL 界面</h2>
        </div>
      </div>
      <div className="ui-inspector-scroll">
        <div className="ui-guide-card">
          <div className="ui-guide-step">
            <span>1</span>
            <div>
              <b>按 UI 套件保存</b>
              <p>每套 UI 都有自己的对话框、名牌、NVL 窗口与快捷按钮；新游戏从第一套开始，时间轴「UI切换」点决定当前活动套件。</p>
            </div>
          </div>
          <div className="ui-guide-step">
            <span>2</span>
            <div>
              <b>放置与缩放</b>
              <p>在画布中点击对话框 / 名牌 / 按钮；拖动移动，拖右下角手柄改尺寸。右侧「默认位置与缩放」可精确设置 X/Y%、基础宽高与缩放比例。</p>
            </div>
          </div>
          <div className="ui-guide-step">
            <span>3</span>
            <div>
              <b>启用并导出</b>
              <p>打开「启用自定义界面」后，<code>stage_frontend.rpy</code> 会生成 <code>screen say</code> / <code>screen nvl</code> 覆盖目标工程默认界面，并按活动 UI 套件分发；未启用时不会改动。</p>
            </div>
          </div>
        </div>
        <div className="callout is-subtle">
          <Info size={14} />
          <div>文字字体与角色颜色继续使用「字体与排版」/「角色管理」的设置；本页调整的是界面框体、快捷按钮与位置 / 缩放。</div>
        </div>
      </div>
    </>
  );

  // ------------------------------------------------------------------ preview
  const panelPreviewStyle = (panel: DialogueUiPanelDef, imageUrl: string | null, isNamebox: boolean): React.CSSProperties => {
    if (imageUrl) {
      return {
        backgroundColor: 'transparent',
        backgroundImage: `url("${imageUrl}")`,
        backgroundSize: '100% 100%',
        backgroundRepeat: 'no-repeat',
        border: 'none',
        borderRadius: 0,
        padding: isNamebox ? 0 : panel.padding,
        boxSizing: 'border-box',
      };
    }
    return {
      backgroundColor: hexToRgba(panel.backgroundColor, panel.backgroundOpacity),
      border: `${panel.borderWidth}px solid ${hexToRgba(panel.borderColor, panel.backgroundOpacity)}`,
      borderRadius: panel.radius,
      padding: isNamebox ? 0 : panel.padding,
      boxSizing: 'border-box',
    };
  };

  const renderPreview = () => {
    if (!selectedSet || !config || !windowPanel) return null;
    const windowBgAsset = windowPanel.backgroundAssetId ? getAsset(project, windowPanel.backgroundAssetId) : undefined;
    const windowBgUrl = windowBgAsset && isImageKind(windowBgAsset.kind) ? resolveAssetUrl(windowBgAsset.url) : null;
    const nameboxBgAsset = namebox?.backgroundAssetId ? getAsset(project, namebox.backgroundAssetId) : undefined;
    const nameboxBgUrl = nameboxBgAsset && isImageKind(nameboxBgAsset.kind) ? resolveAssetUrl(nameboxBgAsset.url) : null;
    const advTextColor = advSpeaker?.textColor || '#f7f1e6';
    const nvlTextColor = nvlSpeaker?.textColor || '#f7f1e6';
    const windowSelected = selection?.kind === 'window';
    const nameboxSelected = selection?.kind === 'namebox';
    return (
      <div className="ui-preview-wrap dialogue-preview-wrap">
        <div className="ui-preview-toolbar">
          <div className="ui-preview-title">
            <LayoutGrid size={15} />
            <span>{selectedSet.name} · {DIALOGUE_MODE_LABEL[mode]}预览</span>
            <em>1920×1080 · 缩放 {Math.round(scale * 100)}%</em>
            <span className={clsx('dialogue-enable-badge', dialogueEnabled && 'is-on')}>
              {dialogueEnabled ? '已启用' : '未启用'}
            </span>
          </div>
          <div className="ui-preview-tools">
            <label className="ui-stage-picker dialogue-sample-stage-picker">
              <span>示例背景</span>
              <Select
                className="ui-stage-select"
                value={sampleStage?.id ?? ''}
                onChange={setSampleStageId}
                ariaLabel="对话界面示例背景舞台"
              >
                {project.stages.map((stage) => (
                  <option key={stage.id} value={stage.id}>{stage.name}</option>
                ))}
              </Select>
            </label>
            <button type="button" className="btn btn-outline btn-sm dialogue-add-button" onClick={handleAddButton}>
              <Plus size={13} /> 添加按钮
            </button>
            <Switch checked={showGuides} onChange={setShowGuides} label="参考线" size="sm" />
            <span className="ui-preview-tip">单击元素选中 · 拖动移动 · 拖右下角手柄改尺寸 · Shift 吸附 8px</span>
          </div>
        </div>
        <div
          className="ui-preview-fit"
          ref={fitRef}
          onPointerDown={() => setSelection(null)}
        >
          <div className="ui-stage-host" style={{ width: 1920 * scale, height: 1080 * scale }}>
            <div
              className="ui-design-stage dialogue-design-stage"
              data-dialogue-preview-mode={mode}
              style={{ transform: `scale(${scale})` }}
            >
              {sampleStageBgUrl ? (
                <div className="ui-preview-bg" style={{ backgroundImage: `url("${sampleStageBgUrl}")` }} />
              ) : (
                <div className="ui-preview-bg dialogue-preview-bg-fallback" aria-hidden="true" />
              )}
              {showGuides && (
                <div className="ui-guides" aria-hidden="true">
                  <div className="ui-guide-grid" />
                  <div className="ui-safe-box"><span>安全区 5% · 1920×1080</span></div>
                  <div className="ui-guide-center-v" />
                  <div className="ui-guide-center-h" />
                </div>
              )}

              <div
                className={clsx('dialogue-panel-wrap', windowSelected && 'is-selected')}
                data-dialogue-element="window"
                data-panel="window"
                style={{
                  left: `${windowPanel.x * 100}%`,
                  top: `${windowPanel.y * 100}%`,
                  width: windowPanel.width,
                  height: windowPanel.height,
                  transform: `translate(-50%, -50%) scale(${windowPanel.scale})`,
                  zIndex: 2,
                }}
                onPointerDown={(e) => startMovePanel(e, 'window', windowPanel)}
              >
                <div
                  className={clsx(
                    'dialogue-panel-face',
                    mode === 'adv' ? 'dialogue-adv-box' : 'dialogue-nvl-box',
                  )}
                  style={panelPreviewStyle(windowPanel, windowBgUrl, false)}
                >
                  {mode === 'adv' ? (
                    <div
                      className="dialogue-sample-adv-text"
                      style={{ color: advTextColor, fontFamily: advFont }}
                    >
                      雨停之后的黄昏，教室里只剩下我们两个人。
                    </div>
                  ) : (
                    <div
                      className="dialogue-sample-nvl-lines"
                      style={{ gap: selectedSet.nvl.lineSpacing }}
                    >
                      <div>
                        {nvlSpeaker?.displayName && (
                          <div
                            className="dialogue-sample-nvl-who"
                            style={{ color: nvlSpeaker.color || '#ffbf85', fontFamily: nvlFont }}
                          >
                            {nvlSpeaker.displayName}
                          </div>
                        )}
                        <div className="dialogue-sample-nvl-text" style={{ color: nvlTextColor, fontFamily: nvlFont }}>
                          雨停之后，天边露出一线暖色的光。
                        </div>
                      </div>
                      <div className="dialogue-sample-nvl-text" style={{ color: nvlTextColor, fontFamily: nvlFont }}>
                        我把伞收起来，听见走廊尽头传来脚步声。
                      </div>
                      <div className="dialogue-sample-nvl-text" style={{ color: nvlTextColor, fontFamily: nvlFont }}>
                        「明天还会下雨吗？」
                      </div>
                    </div>
                  )}
                </div>
                {windowSelected && (
                  <button
                    type="button"
                    className="ui-resize-handle"
                    aria-label="调整对话框或 NVL 窗口的基础尺寸"
                    onPointerDown={(e) => startResizePanel(e, 'window', windowPanel)}
                  />
                )}
              </div>

              {mode === 'adv' && namebox && namebox.enabled && (
                <div
                  className={clsx('dialogue-panel-wrap', nameboxSelected && 'is-selected')}
                  data-dialogue-element="namebox"
                  data-panel="namebox"
                  style={{
                    left: `${namebox.x * 100}%`,
                    top: `${namebox.y * 100}%`,
                    width: namebox.width,
                    height: namebox.height,
                    transform: `translate(-50%, -50%) scale(${namebox.scale})`,
                    zIndex: 3,
                  }}
                  onPointerDown={(e) => startMovePanel(e, 'namebox', namebox)}
                >
                  <div className="dialogue-panel-face dialogue-namebox" style={panelPreviewStyle(namebox, nameboxBgUrl, true)}>
                    <span
                      style={{
                        color: advSpeaker?.color || '#fff6e9',
                        fontFamily: advFont,
                      }}
                    >
                      {advSpeaker?.displayName || '我'}
                    </span>
                  </div>
                  {nameboxSelected && (
                    <button
                      type="button"
                      className="ui-resize-handle"
                      aria-label="调整名牌基础尺寸"
                      onPointerDown={(e) => startResizePanel(e, 'namebox', namebox)}
                    />
                  )}
                </div>
              )}

              {buttons.map((button) => {
                const selected = selection?.kind === 'button' && selection.buttonId === button.id;
                const size = clampButtonSize(button.width, button.height);
                return (
                  <div
                    key={button.id}
                    className={clsx('ui-edit-button dialogue-quick-button', selected && 'is-selected')}
                    data-dialogue-element={`button:${button.id}`}
                    data-dialogue-button-id={button.id}
                    style={{
                      left: `${button.x * 100}%`,
                      top: `${button.y * 100}%`,
                      width: size.width,
                      height: size.height,
                      zIndex: 12,
                    }}
                    onPointerDown={(e) => startMoveButton(e, button)}
                  >
                    <div className="ui-button-face is-editing" style={buttonCssStyle(button)}>
                      <span className="ui-button-label">{button.label || '按钮'}</span>
                    </div>
                    {selected && (
                      <button
                        type="button"
                        className="ui-resize-handle"
                        aria-label="调整快捷按钮尺寸"
                        onPointerDown={(e) => startResizeButton(e, button)}
                      />
                    )}
                  </div>
                );
              })}

              {buttons.length === 0 && (
                <div className="dialogue-preview-empty" aria-hidden="true">
                  <span>当前模式还没有快捷按钮</span>
                  <em>从左侧元素列表或右侧属性面板添加。</em>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="ui-preview-foot">
          <span>
            <Info size={13} /> <code>{dialogueScreenName(mode, selectedSet.slug)}</code>
            {dialogueEnabled ? ' · 已启用：导出会覆盖目标工程默认 say / nvl screen' : ' · 未启用：导出沿用目标工程默认 say / nvl screen'}
          </span>
          <span>
            {mode === 'adv'
              ? 'ADV · 对话框 + 名牌 + 快捷按钮'
              : 'NVL · 全屏文字页 + 快捷按钮'}
            {selectedSet ? ` · ${selectedSet.name}` : ''}
          </span>
        </div>
      </div>
    );
  };

  if (!selectedSet || !config || !windowPanel) {
    return (
      <div className="ui-editor-view dialogue-ui-view">
        <aside className="ui-side panel-surface"><div className="ui-side-scroll">还没有 UI 套件。</div></aside>
      </div>
    );
  }

  return (
    <div className="ui-editor-view dialogue-ui-view">
      <aside className="ui-side panel-surface" aria-label="对话界面导航">
        <div className="ui-side-scroll">
          {renderModeNav()}
          {renderElementList()}
          {renderSetList()}
        </div>
      </aside>

      <main className="ui-main">
        <div className="ui-main-head">
          <div className="ui-title">
            <div className="ui-eyebrow">DIALOGUE &amp; NVL · {DIALOGUE_MODE_EYEBROW[mode]}</div>
            <h1>对话 / NVL 界面套件</h1>
            <p>{DIALOGUE_MODE_HINT[mode]} 按 UI 套件分别保存，随活动 UI 套件切换。</p>
          </div>
          <div className="ui-main-controls">
            <div className="dialogue-enable-switch" title="启用后导出会覆盖目标工程默认的 say / nvl screen；关闭后不改动目标工程。">
              <Switch
                checked={dialogueEnabled}
                onChange={setDialogueUiEnabled}
                label={dialogueEnabled ? '自定义界面已启用' : '启用自定义界面'}
              />
            </div>
            <label className="ui-stage-picker frontend-set-picker">
              <Layers size={14} />
              <span>UI 套件</span>
              <Select
                className="ui-stage-select dialogue-set-select"
                value={selectedSet.id}
                onChange={handleSelectSet}
                ariaLabel="对话界面当前 UI 套件"
              >
                {uiSets.map((set, index) => (
                  <option key={set.id} value={set.id}>
                    {set.name}
                    {index === 0 ? '（默认）' : ''}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        </div>

        <div className="ui-ref-strip">
          <span className="ui-ref-strip-label"><LayoutGrid size={13} /> 参考</span>
          <span><b>设计画布</b> 1920×1080 · 16:9</span>
          <span><b>生成文件</b> <code>stage_frontend.rpy</code></span>
          <span><b>入口</b> <code>screen say</code> / <code>screen nvl</code></span>
          <span><b>快捷按钮</b> 写入 <code>quick_menu</code> 覆盖</span>
          <span><b>位置</b> 默认 X/Y% + 基础尺寸 × 缩放比例</span>
          <span className="ui-ref-strip-more">
            {dialogueEnabled ? '已启用 · 覆盖目标工程默认 say / nvl' : '未启用 · 不改动目标工程默认界面'}
          </span>
        </div>

        {renderPreview()}
      </main>

      <aside className="ui-right panel-surface" aria-label="对话 / NVL 属性">
        {selectedButton
          ? renderButtonInspector(selectedButton)
          : selection?.kind === 'window' || selection?.kind === 'namebox'
            ? renderPanelInspector(selection.kind, selection.kind === 'namebox' && namebox ? namebox : windowPanel)
            : renderGuideInspector()}
      </aside>
    </div>
  );
}

/** 编辑器元素列表里的名牌小图标（避免引入额外图标依赖）。 */
function TypeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7V4h16v3" />
      <path d="M9 20h6" />
      <path d="M12 4v16" />
    </svg>
  );
}
