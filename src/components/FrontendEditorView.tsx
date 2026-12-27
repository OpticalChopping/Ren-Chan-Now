import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Copy,
  Info,
  Layers,
  LayoutGrid,
  MonitorPlay,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../store';
import {
  MENU_ACTION_LABEL,
  MENU_ACTIONS_BY_KIND,
  MENU_KIND_EN,
  MENU_KIND_HINT,
  MENU_KIND_LABEL,
  MENU_KIND_ORDER,
  menuActionNeedsTarget,
  menuActionUsesFeature,
  menuDispatcherName,
  menuSetScreenName,
} from '../lib/frontend';
import type {
  MenuActionType,
  MenuButtonDef,
  MenuKind,
  MenuScreenDef,
  Project,
  StudioLogoDef,
  UiSetDef,
} from '../types';
import { getAsset } from '../lib/compiler';
import { resolveAssetUrl } from '../lib/exporter';
import { evaluateExpression } from '../lib/expr';
import {
  UI_BUTTON_PRESETS,
  buttonCssStyle,
  clampButtonCenter,
  clampButtonSize,
  normalizeHexColor,
} from '../lib/ui';
import { Field, IconButton, NumberInput, Select, SliderField, Switch, TextArea, TextInput } from './common';

type FrontendSection = 'logo' | MenuKind;
type MenuScreenPatch = Partial<Omit<MenuScreenDef, 'id' | 'kind' | 'buttons'>>;

function isHex6(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

function scopeOf(project: Project): Record<string, string | number | boolean> {
  const scope: Record<string, string | number | boolean> = {};
  for (const v of project.variables) scope[v.name] = v.initial;
  return scope;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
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
        <TextInput mono value={value} onChange={onChange} title={`${label}（6 位十六进制，如 #1b2438）`} />
      </div>
    </div>
  );
}

function imageAssetsOf(project: Project) {
  return project.assets.filter((a) => a.kind === 'background' || a.kind === 'sprite' || a.kind === 'ui');
}

export function FrontendEditorView() {
  const project = useApp((s) => s.project);
  const selectedUiSetId = useApp((s) => s.selectedUiSetId);
  const selectUiSet = useApp((s) => s.selectUiSet);
  const addUiSet = useApp((s) => s.addUiSet);
  const duplicateUiSet = useApp((s) => s.duplicateUiSet);
  const updateUiSet = useApp((s) => s.updateUiSet);
  const deleteUiSet = useApp((s) => s.deleteUiSet);
  const moveUiSet = useApp((s) => s.moveUiSet);
  const addStudioLogo = useApp((s) => s.addStudioLogo);
  const updateStudioLogo = useApp((s) => s.updateStudioLogo);
  const deleteStudioLogo = useApp((s) => s.deleteStudioLogo);
  const moveStudioLogo = useApp((s) => s.moveStudioLogo);
  const updateMenuScreen = useApp((s) => s.updateMenuScreen);
  const addMenuButton = useApp((s) => s.addMenuButton);
  const duplicateMenuButton = useApp((s) => s.duplicateMenuButton);
  const updateMenuButton = useApp((s) => s.updateMenuButton);
  const deleteMenuButton = useApp((s) => s.deleteMenuButton);
  const checkpoint = useApp((s) => s.checkpoint);
  const commitTransient = useApp((s) => s.commitTransient);
  const askConfirm = useApp((s) => s.askConfirm);
  const setActiveTab = useApp((s) => s.setActiveTab);

  const [section, setSection] = useState<FrontendSection>('logo');
  const [selectedMenuButtonId, setSelectedMenuButtonId] = useState<string | null>(null);
  const [selectedLogoId, setSelectedLogoId] = useState<string | null>(null);
  const [showGuides, setShowGuides] = useState(true);
  const [scale, setScale] = useState(0.42);
  const fitRef = useRef<HTMLDivElement | null>(null);

  const uiSets = project.uiSets;
  const selectedSet = uiSets.find((s) => s.id === selectedUiSetId) ?? uiSets[0];
  const selectedSetIndex = selectedSet ? uiSets.findIndex((s) => s.id === selectedSet.id) : -1;
  const menuKind: MenuKind | null = section === 'logo' ? null : section;
  const menu = menuKind && selectedSet ? selectedSet.menus[menuKind] : null;
  const selectedButton =
    menuKind && menu && selectedMenuButtonId ? menu.buttons.find((b) => b.id === selectedMenuButtonId) ?? null : null;
  const logos = project.opening.logos;
  const selectedLogo: StudioLogoDef | null =
    section === 'logo' ? logos.find((l) => l.id === selectedLogoId) ?? logos[0] ?? null : null;
  const selectedLogoIndex = selectedLogo ? logos.findIndex((l) => l.id === selectedLogo.id) : -1;
  const bgAsset = menu ? getAsset(project, menu.backgroundAssetId) : undefined;
  const bgUrl = bgAsset ? resolveAssetUrl(bgAsset.url) : null;
  const logoAsset = selectedLogo ? getAsset(project, selectedLogo.imageAssetId) : undefined;
  const logoUrl = logoAsset ? resolveAssetUrl(logoAsset.url) : null;
  const imageAssets = useMemo(() => imageAssetsOf(project), [project.assets]);
  const scope = useMemo(() => scopeOf(project), [project.variables]);
  const conditionError = (() => {
    if (!selectedSet || selectedSetIndex <= 0) return '';
    const condition = selectedSet.condition.trim();
    if (!condition) return '';
    const res = evaluateExpression(condition, scope);
    return res.ok ? '' : res.error || '语法错误';
  })();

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
  }, [section, selectedSet?.id]);

  useEffect(() => {
    setSelectedMenuButtonId(null);
  }, [selectedUiSetId, section]);

  const switchSection = (next: FrontendSection) => {
    setSelectedMenuButtonId(null);
    setSection(next);
  };

  const handleSelectSet = (id: string) => {
    setSelectedMenuButtonId(null);
    selectUiSet(id);
  };

  const patchMenu = (patch: MenuScreenPatch) => {
    if (!selectedSet || !menuKind) return;
    updateMenuScreen(selectedSet.id, menuKind, patch);
  };

  const handleAddSet = () => {
    addUiSet();
  };

  const handleDuplicateSet = () => {
    if (!selectedSet) return;
    duplicateUiSet(selectedSet.id);
  };

  const handleDeleteSet = (set: UiSetDef) => {
    if (uiSets[0]?.id === set.id) return;
    const setButtons = project.uiButtons.filter((b) => b.uiSetId === set.id).length;
    askConfirm({
      title: `删除 UI 套件「${set.name}」？`,
      message: `这套 UI 的四类菜单和菜单按钮会一起删除${setButtons ? `，它的 ${setButtons} 个舞台按钮也会被移除` : ''}；可以点击撤销恢复。默认套件不能删除。`,
      confirmLabel: '删除 UI 套件',
      danger: true,
      onConfirm: () => {
        deleteUiSet(set.id);
        setSelectedMenuButtonId(null);
      },
    });
  };

  const handleAddLogo = () => {
    const id = addStudioLogo();
    setSelectedLogoId(id);
  };

  const handleDeleteLogo = (logo: StudioLogoDef) => {
    askConfirm({
      title: `删除开场 Logo「${logo.name || logo.title || '未命名'}」？`,
      message: '删除后游戏启动时不再播放这个 Logo；可以点击撤销恢复。',
      confirmLabel: '删除 Logo',
      danger: true,
      onConfirm: () => {
        deleteStudioLogo(logo.id);
        setSelectedLogoId((prev) => {
          if (prev !== logo.id) return prev;
          return logos.find((l) => l.id !== logo.id)?.id ?? null;
        });
      },
    });
  };

  const handleAddMenuButton = () => {
    if (!selectedSet || !menuKind) return;
    const id = addMenuButton(selectedSet.id, menuKind);
    if (id) setSelectedMenuButtonId(id);
  };

  const handleDuplicateMenuButton = () => {
    if (!selectedSet || !menuKind || !selectedButton) return;
    const id = duplicateMenuButton(selectedSet.id, menuKind, selectedButton.id);
    if (id) setSelectedMenuButtonId(id);
  };

  const handleDeleteMenuButton = () => {
    if (!selectedSet || !menuKind || !selectedButton) return;
    deleteMenuButton(selectedSet.id, menuKind, selectedButton.id);
    setSelectedMenuButtonId(null);
  };

  const handleActionChange = (action: MenuActionType) => {
    if (!selectedSet || !menuKind || !selectedButton) return;
    const patch: Partial<MenuButtonDef> = { action };
    if (menuActionUsesFeature(action) && !selectedButton.featureId) {
      patch.featureId = project.features[0]?.id ?? null;
    }
    if (menuActionNeedsTarget(action) && !(selectedButton.target || '').trim()) {
      patch.target = action === 'custom_screen' ? 'my_screen' : action === 'custom_menu' ? 'my_menu' : 'my_label';
    }
    updateMenuButton(selectedSet.id, menuKind, selectedButton.id, patch);
  };

  const setMenuButtonSize = (button: MenuButtonDef, width: number, height: number) => {
    if (!selectedSet || !menuKind) return;
    const size = clampButtonSize(width, height);
    const center = clampButtonCenter({ x: button.x, y: button.y, width: size.width, height: size.height });
    updateMenuButton(selectedSet.id, menuKind, button.id, {
      width: size.width,
      height: size.height,
      x: center.x,
      y: center.y,
    });
  };

  // ------------------------------------------------------------------ drag / resize in design space
  const startMoveMenuButton = (e: React.PointerEvent, button: MenuButtonDef) => {
    if (e.button !== 0 || !selectedSet || !menuKind) return;
    e.stopPropagation();
    e.preventDefault();
    setSelectedMenuButtonId(button.id);
    const setId = selectedSet.id;
    const kind = menuKind;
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
        nx = (Math.round((nx * 1920) / 8) * 8) / 1920;
        ny = (Math.round((ny * 1080) / 8) * 8) / 1080;
      }
      const center = clampButtonCenter({ x: nx, y: ny, width, height });
      updateMenuButton(setId, kind, button.id, { x: center.x, y: center.y }, { history: false });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (started) commitTransient();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResizeMenuButton = (e: React.PointerEvent, button: MenuButtonDef) => {
    if (e.button !== 0 || !selectedSet || !menuKind) return;
    e.stopPropagation();
    e.preventDefault();
    setSelectedMenuButtonId(button.id);
    const setId = selectedSet.id;
    const kind = menuKind;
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
      updateMenuButton(
        setId,
        kind,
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

  // ------------------------------------------------------------------ sidebars
  const renderPageNav = () => (
    <div className="ui-side-section">
      <div className="ui-side-head">
        <div>
          <div className="ui-eyebrow">OPENING &amp; MENUS</div>
          <strong>页面导航</strong>
        </div>
      </div>
      <div className="frontend-page-list">
        <button
          type="button"
          className={clsx('frontend-page-btn', section === 'logo' && 'is-active')}
          onClick={() => switchSection('logo')}
        >
          <span className="frontend-page-icon">
            <MonitorPlay size={15} />
          </span>
          <span className="frontend-page-text">
            <b>开场工作室 Logo</b>
            <em>
              {logos.length ? `${logos.length} 个 Logo · 约 ${logos.reduce((sum, l) => sum + l.duration, 0).toFixed(1)}s` : '未启用开场'}
            </em>
          </span>
        </button>
        {MENU_KIND_ORDER.map((kind) => {
          const screen = selectedSet?.menus[kind];
          return (
            <button
              key={kind}
              type="button"
              className={clsx('frontend-page-btn', section === kind && 'is-active')}
              onClick={() => switchSection(kind)}
            >
              <span className="frontend-page-icon">{MENU_KIND_EN[kind].slice(0, 2)}</span>
              <span className="frontend-page-text">
                <b>{MENU_KIND_LABEL[kind]}</b>
                <em>
                  {screen ? `${screen.buttons.length} 个按钮 · ${MENU_KIND_EN[kind]}` : '未定义'}
                </em>
              </span>
            </button>
          );
        })}
      </div>
      <div className="ui-side-tip">
        {section === 'logo'
          ? '开场 Logo 属于整个工程，会在进入开始菜单前按序列播放；它不随 UI 套件变化。'
          : '四类菜单按当前 UI 套件分别保存；游戏开始后由时间轴「UI切换」点决定当前套件并持续生效，未设置活动 UI 时按备用条件 / 默认套件。'}
      </div>
    </div>
  );

  const renderLogoList = () => (
    <div className="ui-side-section">
      <div className="ui-side-head">
        <div>
          <div className="ui-eyebrow">OPENING SEQUENCE</div>
          <strong>开场序列 · {logos.length}</strong>
        </div>
        <IconButton title="添加开场 Logo" ariaLabel="添加开场 Logo" onClick={handleAddLogo}>
          <Plus size={15} />
        </IconButton>
      </div>
      {logos.length === 0 ? (
        <div className="ui-side-empty">
          <MonitorPlay size={18} />
          <p>还没有开场 Logo。添加后会在游戏启动时先播放，再进入开始菜单。</p>
        </div>
      ) : (
        <div className="frontend-logo-list">
          {logos.map((logo, index) => (
            <button
              key={logo.id}
              type="button"
              className={clsx('frontend-logo-row', selectedLogo?.id === logo.id && 'is-selected')}
              onClick={() => setSelectedLogoId(logo.id)}
            >
              <span className="frontend-item-index">{index + 1}</span>
              <span className="frontend-item-text">
                <b>{logo.title.trim() || logo.name || `Logo ${index + 1}`}</b>
                <em>
                  {logo.duration.toFixed(1)}s · {logo.fade > 0 ? `淡入淡出 ${logo.fade}s` : '无淡入淡出'} · {logo.allowSkip ? '可跳过' : '不可跳过'}
                </em>
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="ui-side-tip">
        按列表顺序播放；点击即可在右侧编辑文案、图片、时长与淡入淡出。未添加 Logo 时，导出不会生成 label splashscreen。
      </div>
    </div>
  );

  const renderSetList = () => (
    <div className="ui-side-section">
      <div className="ui-side-head">
        <div>
          <div className="ui-eyebrow">UI SETS</div>
          <strong>UI 套件 · {uiSets.length}</strong>
        </div>
        <IconButton title="新建 UI 套件" ariaLabel="新建 UI 套件" onClick={handleAddSet}>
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
                      title="上移（提高优先级）"
                      ariaLabel="上移 UI 套件"
                      disabled={index <= 1}
                      onClick={() => moveUiSet(set.id, -1)}
                    >
                      <ArrowUp size={12} />
                    </IconButton>
                    <IconButton
                      title="下移（降低优先级）"
                      ariaLabel="下移 UI 套件"
                      disabled={index >= uiSets.length - 1}
                      onClick={() => moveUiSet(set.id, 1)}
                    >
                      <ArrowDown size={12} />
                    </IconButton>
                    <IconButton
                      title="删除 UI 套件"
                      ariaLabel="删除 UI 套件"
                      onClick={() => handleDeleteSet(set)}
                    >
                      <Trash2 size={12} />
                    </IconButton>
                  </>
                )}
                {isDefault && <span className="frontend-default-badge">兜底</span>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="frontend-set-buttons">
        <button type="button" className="btn btn-outline btn-sm frontend-add-set" onClick={handleAddSet}>
          <Plus size={13} /> 新建套件
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm frontend-copy-set"
          onClick={handleDuplicateSet}
          disabled={!selectedSet}
          title="复制当前套件的四类菜单与按钮"
        >
          <Copy size={13} /> 复制当前
        </button>
      </div>
      {selectedSet && (
        <Field label="套件名称" className="frontend-field-set-name" hint="显示在编辑器和 UI 套件列表中；不会影响已生成的 screen 名称。">
          <TextInput
            value={selectedSet.name}
            onChange={(v) => updateUiSet(selectedSet.id, { name: v })}
            placeholder="例如：路线 A / DLC 夜篇"
          />
        </Field>
      )}
      {selectedSet && selectedSetIndex > 0 ? (
        <Field
          label="触发条件（备用）"
          className="frontend-field-set-condition"
          hint="可选。仅在游戏尚未开始 / 活动 UI 未设置时使用；游戏过程中请在时间轴插入「UI切换」点选择套件并持续使用。"
        >
          <TextInput
            mono
            value={selectedSet.condition}
            onChange={(v) => updateUiSet(selectedSet.id, { condition: v })}
            placeholder="例如 route_akari 或 dlc_night == True"
            invalid={!!conditionError}
          />
          {conditionError && (
            <div className="ui-inline-error">
              <AlertTriangle size={13} /> 条件无法解析：{conditionError}
            </div>
          )}
        </Field>
      ) : (
        <div className="frontend-note-box">
          <Info size={13} />
          <span>默认套件是新游戏开始时的初始界面，也作为兜底，不参与条件判断，不能删除或移动。新建 / 复制套件后，在时间轴插入「UI切换」点即可切换并持续使用。</span>
        </div>
      )}
      <div className="ui-side-tip">
        游戏开始默认使用第 1 套；时间轴「UI切换」点之后的舞台、菜单与舞台按钮持续使用所选套件，直到下一个切换点。备用条件只在活动 UI 尚未设置时按列表顺序匹配。
      </div>
    </div>
  );

  // ------------------------------------------------------------------ previews
  const renderMenuPreview = () => {
    if (!selectedSet || !menuKind || !menu) return null;
    const overlayOpacity = Math.max(0, Math.min(1, Number(menu.overlayOpacity) || 0));
    return (
      <div className="ui-preview-wrap">
        <div className="ui-preview-toolbar">
          <div className="ui-preview-title">
            <LayoutGrid size={15} />
            <span>{MENU_KIND_LABEL[menuKind]}预览</span>
            <em>1920×1080 · 缩放 {Math.round(scale * 100)}%</em>
          </div>
          <div className="ui-preview-tools">
            <button type="button" className="btn btn-outline btn-sm frontend-add-button" onClick={handleAddMenuButton}>
              <Plus size={13} /> 添加按钮
            </button>
            <Switch checked={showGuides} onChange={setShowGuides} label="安全框" size="sm" />
            <span className="ui-preview-tip">拖动按钮移动 · 拖右下角手柄缩放 · Shift 吸附 8px 网格</span>
          </div>
        </div>

        <div
          className="ui-preview-fit"
          ref={fitRef}
          onPointerDown={() => {
            if (selectedButton) setSelectedMenuButtonId(null);
          }}
        >
          <div className="ui-stage-host" style={{ width: 1920 * scale, height: 1080 * scale }}>
            <div
              className="ui-design-stage"
              style={{ transform: `scale(${scale})`, backgroundColor: normalizeHexColor(menu.backgroundColor, '#101522') }}
            >
              {bgUrl && <div className="ui-preview-bg" style={{ backgroundImage: `url("${bgUrl}")` }} />}
              <div
                className="frontend-menu-overlay"
                style={{ backgroundColor: normalizeHexColor(menu.overlayColor, '#000000'), opacity: overlayOpacity }}
                aria-hidden="true"
              />
              {menu.title.trim() && (
                <div
                  className="frontend-menu-title"
                  style={{
                    left: `${clamp01(menu.titleX) * 100}%`,
                    top: `${clamp01(menu.titleY) * 100}%`,
                    fontSize: `${Math.max(18, Math.min(120, Number(menu.titleSize) || 48))}px`,
                    color: normalizeHexColor(menu.titleColor, '#fff6e9'),
                  }}
                >
                  {menu.title}
                </div>
              )}
              {menu.subtitle.trim() && (
                <div
                  className="frontend-menu-subtitle"
                  style={{
                    left: `${clamp01(menu.subtitleX) * 100}%`,
                    top: `${clamp01(menu.subtitleY) * 100}%`,
                    fontSize: `${Math.max(12, Math.min(80, Number(menu.subtitleSize) || 18))}px`,
                    color: normalizeHexColor(menu.subtitleColor, '#e0b98a'),
                  }}
                >
                  {menu.subtitle}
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
              {menu.buttons.map((button) => {
                const selected = selectedButton?.id === button.id;
                const size = clampButtonSize(button.width, button.height);
                const center = clampButtonCenter({ x: button.x, y: button.y, ...size });
                return (
                  <div
                    key={button.id}
                    className={clsx('ui-edit-button', selected && 'is-selected')}
                    data-menu-button-id={button.id}
                    style={{
                      left: `${center.x * 100}%`,
                      top: `${center.y * 100}%`,
                      width: size.width,
                      height: size.height,
                    }}
                    onPointerDown={(e) => startMoveMenuButton(e, button)}
                  >
                    <div className="ui-button-face is-editing" style={buttonCssStyle(button)}>
                      <span className="ui-button-label">{button.label || button.name || '按钮'}</span>
                    </div>
                    {selected && (
                      <button
                        type="button"
                        className="ui-resize-handle"
                        aria-label="调整菜单按钮大小"
                        onPointerDown={(e) => startResizeMenuButton(e, button)}
                      />
                    )}
                  </div>
                );
              })}
              {menu.buttons.length === 0 && (
                <div className="frontend-preview-empty">
                  <span>这个菜单还没有按钮</span>
                  <em>点击上方「添加按钮」，或从右侧选择动作后即可在游戏中点击。</em>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="ui-preview-foot">
          <span>
            <Info size={13} /> 套件「{selectedSet.name}」· 生成 <code>{menuSetScreenName(selectedSet.slug, menuKind)}</code>
            {selectedSetIndex === 0
              ? '；入口 main_menu / stagelab_menu_* 在未设置活动 UI 或目标缺失时作为兜底。'
              : '；入口优先按活动 UI（时间轴切换点）选择；活动 UI 未设置时按备用条件，未命中时回退默认套件。'}
          </span>
          <span>
            本菜单 {menu.buttons.length} 个按钮 · 现有 {project.features.length} 个功能可用
          </span>
        </div>
      </div>
    );
  };

  const renderLogoPreview = () => {
    const totalDuration = logos.reduce((sum, l) => sum + l.duration, 0);
    return (
      <div className="ui-preview-wrap">
        <div className="ui-preview-toolbar">
          <div className="ui-preview-title">
            <MonitorPlay size={15} />
            <span>开场预览</span>
            <em>
              {selectedLogo ? `第 ${selectedLogoIndex + 1} / ${logos.length} 个` : '未启用'} · 1920×1080 · 缩放 {Math.round(scale * 100)}%
            </em>
          </div>
          <div className="ui-preview-tools">
            <button type="button" className="btn btn-outline btn-sm frontend-add-logo-toolbar" onClick={handleAddLogo}>
              <Plus size={13} /> 添加 Logo
            </button>
            <span className="ui-preview-tip">logo 图片按原始尺寸居中显示 · 标题 / 副标题由排版固定</span>
          </div>
        </div>
        <div className="ui-preview-fit" ref={fitRef}>
          {selectedLogo ? (
            <div className="ui-stage-host" style={{ width: 1920 * scale, height: 1080 * scale }}>
              <div
                className="ui-design-stage"
                style={{
                  transform: `scale(${scale})`,
                  backgroundColor: normalizeHexColor(selectedLogo.backgroundColor, '#0b0a10'),
                }}
              >
                {logoUrl && (
                  <img
                    className="frontend-logo-image"
                    src={logoUrl}
                    alt={selectedLogo.name || selectedLogo.title || '开场 Logo'}
                  />
                )}
                {selectedLogo.title.trim() && (
                  <div
                    className="frontend-logo-title"
                    style={{ color: normalizeHexColor(selectedLogo.textColor, '#f5efe2') }}
                  >
                    {selectedLogo.title}
                  </div>
                )}
                {selectedLogo.subtitle.trim() && (
                  <div
                    className="frontend-logo-subtitle"
                    style={{ color: normalizeHexColor(selectedLogo.textColor, '#f5efe2') }}
                  >
                    {selectedLogo.subtitle}
                  </div>
                )}
                {selectedLogo.allowSkip && selectedLogo.hintText.trim() && (
                  <div className="frontend-logo-hint">{selectedLogo.hintText}</div>
                )}
              </div>
            </div>
          ) : (
            <div className="frontend-logo-empty">
              <MonitorPlay size={34} />
              <strong>还没有开场 Logo</strong>
              <span>添加后，游戏启动时会先播放这里设计的工作室 Logo，再进入开始菜单。</span>
              <button type="button" className="btn btn-outline btn-sm frontend-add-logo-empty" onClick={handleAddLogo}>
                <Plus size={13} /> 添加第一个 Logo
              </button>
            </div>
          )}
        </div>
        <div className="ui-preview-foot">
          <span>
            <Info size={13} />{' '}
            {logos.length
              ? `共 ${logos.length} 个 Logo，自动播放约 ${totalDuration.toFixed(1)} 秒（不含淡入淡出）；导出为 label splashscreen + stagelab_splash_logo_N${logos.some((l) => !l.allowSkip) ? '，其中不可跳过的 Logo 使用 hard pause。' : '。'}`
              : '未启用开场：不生成 splashscreen，目标工程原有开场保持不变。'}
          </span>
          <span>{selectedLogo ? `当前 screen：stagelab_splash_logo_${selectedLogoIndex + 1}` : ''}</span>
        </div>
      </div>
    );
  };

  // ------------------------------------------------------------------ right inspectors
  const renderLogoInspector = () => {
    if (!selectedLogo) {
      return (
        <>
          <div className="ui-inspector-head">
            <div>
              <div className="ui-eyebrow">OPENING LOGO</div>
              <h2>开场工作室 Logo</h2>
            </div>
          </div>
          <div className="ui-inspector-scroll">
            <div className="frontend-inline-empty">还没有开场 Logo。添加一个后，右侧可以替换图片、修改标题 / 副标题、时长与跳过方式。</div>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleAddLogo}>
              <Plus size={13} /> 添加 Logo
            </button>
            <div className="frontend-note-box">
              <Info size={13} />
              <span>导出会写入 <code>stage_frontend.rpy</code> 的 <code>label splashscreen</code>；如果目标工程已有同名 label，请先删除或改名旧的开场。</span>
            </div>
          </div>
        </>
      );
    }
    const logo = selectedLogo;
    const isOnly = logos.length <= 1;
    return (
      <>
        <div className="ui-inspector-head">
          <div>
            <div className="ui-eyebrow">OPENING LOGO</div>
            <h2>{logo.title.trim() || logo.name || '开场 Logo'}</h2>
          </div>
          <div className="frontend-inspector-head-actions">
            <IconButton title="上移 Logo" ariaLabel="上移开场 Logo" disabled={selectedLogoIndex <= 0} onClick={() => moveStudioLogo(logo.id, -1)}>
              <ArrowUp size={14} />
            </IconButton>
            <IconButton
              title="下移 Logo"
              ariaLabel="下移开场 Logo"
              disabled={selectedLogoIndex >= logos.length - 1}
              onClick={() => moveStudioLogo(logo.id, 1)}
            >
              <ArrowDown size={14} />
            </IconButton>
            <IconButton title="添加开场 Logo" ariaLabel="添加开场 Logo" onClick={handleAddLogo}>
              <Plus size={14} />
            </IconButton>
            <IconButton title="删除开场 Logo" ariaLabel="删除开场 Logo" onClick={() => handleDeleteLogo(logo)}>
              <Trash2 size={14} />
            </IconButton>
          </div>
        </div>
        <div className="ui-inspector-scroll">
          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>图片与名称</span>
              <span className="ui-muted">第 {selectedLogoIndex + 1} / {logos.length} 个</span>
            </div>
            <Field label="内部名称" className="frontend-field-logo-name" hint="只用于编辑器识别，不会显示在游戏画面里。">
              <TextInput value={logo.name} onChange={(v) => updateStudioLogo(logo.id, { name: v })} placeholder="例如：工作室 Logo" />
            </Field>
            <Field
              label="Logo 图片素材"
              className="frontend-field-logo-image"
              hint="建议使用透明 PNG / SVG，宽度不超过 1200px；图片按原始尺寸居中显示，固定位置在画面 38% 高度处。"
            >
              <Select
                value={logo.imageAssetId ?? ''}
                onChange={(v) => updateStudioLogo(logo.id, { imageAssetId: v || null })}
                ariaLabel="Logo 图片素材"
              >
                <option value="">无（仅显示标题 / 纯色背景）</option>
                {imageAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>文案</span>
              <span className="ui-muted">标题居中于 72% · 副标题 81%</span>
            </div>
            <Field label="标题" className="frontend-field-logo-title">
              <TextInput value={logo.title} onChange={(v) => updateStudioLogo(logo.id, { title: v })} placeholder="例如：StageLab" />
            </Field>
            <Field label="副标题" className="frontend-field-logo-subtitle">
              <TextInput value={logo.subtitle} onChange={(v) => updateStudioLogo(logo.id, { subtitle: v })} placeholder="例如：PRESENTS" />
            </Field>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>背景与颜色</span>
              <span className="ui-muted">画面固定为 16:9</span>
            </div>
            <div className="ui-color-grid">
              <ColorField label="背景色" value={logo.backgroundColor} fallback="#0b0a10" onChange={(v) => updateStudioLogo(logo.id, { backgroundColor: v })} />
              <ColorField label="文字色" value={logo.textColor} fallback="#f5efe2" onChange={(v) => updateStudioLogo(logo.id, { textColor: v })} />
            </div>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>播放</span>
              <span className="ui-muted">按顺序自动播放</span>
            </div>
            <div className="ui-field-row">
              <Field label="展示时长" className="frontend-field-logo-duration">
                <NumberInput value={logo.duration} min={0.4} max={30} step={0.1} suffix="秒" onChange={(v) => updateStudioLogo(logo.id, { duration: v })} />
              </Field>
              <Field label="淡入 / 淡出" className="frontend-field-logo-fade">
                <NumberInput value={logo.fade} min={0} max={5} step={0.05} suffix="秒" onChange={(v) => updateStudioLogo(logo.id, { fade: v })} />
              </Field>
            </div>
            <div className="ui-inspector-inline">
              <Switch
                checked={logo.allowSkip}
                onChange={(checked) => updateStudioLogo(logo.id, { allowSkip: checked })}
                label="允许点击跳过"
                size="sm"
              />
              <span className="ui-muted">{logo.allowSkip ? '点击任意位置可提前结束' : '使用 hard pause，计时结束后继续'}</span>
            </div>
            <Field label="跳过提示文字" className="frontend-field-logo-hint" hint={logo.allowSkip ? '显示在画面底部。' : '关闭允许跳过后，提示文字不会显示。'}>
              <TextInput value={logo.hintText} onChange={(v) => updateStudioLogo(logo.id, { hintText: v })} placeholder="点击继续" />
            </Field>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>备注</span>
              <span className="ui-muted">不会进入 Ren&apos;Py 脚本</span>
            </div>
            <TextArea value={logo.note || ''} onChange={(v) => updateStudioLogo(logo.id, { note: v })} placeholder="例如：片头版权信息、替换图片的说明…" rows={2} />
            <div className="frontend-note-box">
              <Info size={13} />
              <span>
                生成顺序：<code>show screen stagelab_splash_logo_{selectedLogoIndex + 1}</code>
                {logo.fade > 0 ? ` with Dissolve(${logo.fade})` : ''} → <code>$ renpy.pause({logo.duration}{logo.allowSkip ? '' : ', hard=True'})</code> → hide。
                {isOnly ? ' 删除后开场会被整体关闭。' : ''}
              </span>
            </div>
          </div>
        </div>
      </>
    );
  };

  const renderMenuInspector = () => {
    if (!selectedSet || !menuKind || !menu) return null;
    return (
      <>
        <div className="ui-inspector-head">
          <div>
            <div className="ui-eyebrow">MENU SCREEN</div>
            <h2>{MENU_KIND_LABEL[menuKind]}画面</h2>
          </div>
          <div className="frontend-inspector-head-actions">
            <IconButton title="添加菜单按钮" ariaLabel="添加菜单按钮" onClick={handleAddMenuButton}>
              <Plus size={14} />
            </IconButton>
          </div>
        </div>
        <div className="ui-inspector-scroll">
          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>文案</span>
              <span className="ui-muted">不填则不在画面中显示</span>
            </div>
            <Field label="标题" className="frontend-field-menu-title">
              <TextInput value={menu.title} onChange={(v) => patchMenu({ title: v })} placeholder="例如：雨停之后" />
            </Field>
            <Field label="副标题" className="frontend-field-menu-subtitle">
              <TextInput value={menu.subtitle} onChange={(v) => patchMenu({ subtitle: v })} placeholder="例如：MAIN MENU" />
            </Field>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>背景与遮罩</span>
              <span className="ui-muted">画面铺满 1920×1080</span>
            </div>
            <Field label="背景素材" className="frontend-field-menu-bg" hint="图片按原始尺寸居中铺放；建议使用 1920×1080 背景。未选择时使用背景色。">
              <Select
                value={menu.backgroundAssetId ?? ''}
                onChange={(v) => patchMenu({ backgroundAssetId: v || null })}
                ariaLabel="菜单背景素材"
              >
                <option value="">无（使用背景色）</option>
                {imageAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="ui-color-grid">
              <ColorField label="背景色" value={menu.backgroundColor} fallback="#101522" onChange={(v) => patchMenu({ backgroundColor: v })} />
              <ColorField label="遮罩色" value={menu.overlayColor} fallback="#000000" onChange={(v) => patchMenu({ overlayColor: v })} />
            </div>
            <SliderField
              label="遮罩不透明度"
              value={clamp01(menu.overlayOpacity)}
              min={0}
              max={1}
              step={0.01}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => patchMenu({ overlayOpacity: v })}
            />
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>标题样式</span>
              <span className="ui-muted">位置为中心点在画面中的百分比</span>
            </div>
            <div className="ui-field-row">
              <SliderField label="标题 X" value={clamp01(menu.titleX)} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => patchMenu({ titleX: v })} />
              <SliderField label="标题 Y" value={clamp01(menu.titleY)} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => patchMenu({ titleY: v })} />
            </div>
            <div className="ui-field-row">
              <Field label="标题字号" className="frontend-field-menu-title-size">
                <NumberInput value={menu.titleSize} min={18} max={120} step={1} suffix="px" onChange={(v) => patchMenu({ titleSize: v })} />
              </Field>
              <div className="frontend-color-inline">
                <ColorField label="标题颜色" value={menu.titleColor} fallback="#fff6e9" onChange={(v) => patchMenu({ titleColor: v })} />
              </div>
            </div>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>副标题样式</span>
              <span className="ui-muted">可选；用于英文副标或说明</span>
            </div>
            <div className="ui-field-row">
              <SliderField label="副标题 X" value={clamp01(menu.subtitleX)} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => patchMenu({ subtitleX: v })} />
              <SliderField label="副标题 Y" value={clamp01(menu.subtitleY)} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => patchMenu({ subtitleY: v })} />
            </div>
            <div className="ui-field-row">
              <Field label="副标题字号" className="frontend-field-menu-subtitle-size">
                <NumberInput value={menu.subtitleSize} min={12} max={80} step={1} suffix="px" onChange={(v) => patchMenu({ subtitleSize: v })} />
              </Field>
              <div className="frontend-color-inline">
                <ColorField label="副标题颜色" value={menu.subtitleColor} fallback="#e0b98a" onChange={(v) => patchMenu({ subtitleColor: v })} />
              </div>
            </div>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>画面中的按钮</span>
              <span className="ui-muted">{menu.buttons.length} 个</span>
            </div>
            <div className="frontend-menu-button-list">
              {menu.buttons.map((button) => (
                <button
                  key={button.id}
                  type="button"
                  className="frontend-menu-button-row"
                  onClick={() => setSelectedMenuButtonId(button.id)}
                >
                  <span>{button.label || button.name || '（空按钮）'}</span>
                  <em>{MENU_ACTION_LABEL[button.action]}</em>
                </button>
              ))}
            </div>
            {menu.buttons.length === 0 && <div className="frontend-inline-empty">还没有按钮。点击上方 ＋ 或预览工具栏「添加按钮」。</div>}
            <button type="button" className="btn btn-outline btn-sm" onClick={handleAddMenuButton}>
              <Plus size={13} /> 添加菜单按钮
            </button>
          </div>

          <div className="frontend-note-box">
            <Info size={13} />
            <span>
              此画面导出为 <code>{menuSetScreenName(selectedSet.slug, menuKind)}</code>，入口为 <code>{menuDispatcherName(menuKind)}</code>。
              {selectedSetIndex === 0
                ? ' 默认套件作为新游戏起始与兜底；时间轴「UI切换」点可切换并持续使用其它套件。'
                : ' 游戏过程中由活动 UI（时间轴切换点）选择；未开始游戏 / 未设置活动 UI 时用备用条件与默认套件回退。'}
            </span>
          </div>
        </div>
      </>
    );
  };

  const renderMenuButtonInspector = () => {
    if (!selectedSet || !menuKind || !selectedButton) return null;
    const button = selectedButton;
    const size = clampButtonSize(button.width, button.height);
    const center = clampButtonCenter({ x: button.x, y: button.y, ...size });
    const baseActions = MENU_ACTIONS_BY_KIND[menuKind];
    const actionOptions = baseActions.includes(button.action) ? baseActions : [button.action, ...baseActions];
    const needsFeature = menuActionUsesFeature(button.action);
    const needsTarget = menuActionNeedsTarget(button.action);
    const targetPlaceholder =
      button.action === 'custom_screen' ? 'screen 名称，例如 my_screen' : button.action === 'custom_menu' ? 'menu 名称，例如 my_menu' : 'label 名称，例如 my_label';
    const targetHint =
      button.action === 'custom_screen'
        ? '生成 Show("目标")；目标 screen 需在项目脚本中已定义。'
        : button.action === 'custom_menu'
          ? '生成 ShowMenu("目标")；目标 menu 需在 Ren\'Py 中已定义。'
          : '生成 Jump("目标")；目标 label 需在项目脚本中已定义。';
    const visibleCondition = (button.visibleCondition || '').trim();
    let conditionError = '';
    if (visibleCondition) {
      const res = evaluateExpression(visibleCondition, scope);
      if (!res.ok) conditionError = res.error || '语法错误';
    }
    const colorItems: Array<{ key: keyof MenuButtonDef; label: string; fallback: string }> = [
      { key: 'backgroundColor', label: '背景色', fallback: '#1b2438' },
      { key: 'hoverColor', label: '悬停背景色', fallback: '#2c3a56' },
      { key: 'textColor', label: '文字色', fallback: '#f7f1e6' },
      { key: 'borderColor', label: '描边色', fallback: '#ff9d72' },
    ];
    const invalidColors = colorItems.filter((item) => !isHex6(String(button[item.key] ?? ''))).map((item) => item.label);
    return (
      <>
        <div className="ui-inspector-head">
          <div>
            <div className="ui-eyebrow">MENU BUTTON</div>
            <h2>{button.label || button.name || '菜单按钮'}</h2>
          </div>
          <div className="frontend-inspector-head-actions">
            <IconButton title="复制菜单按钮" ariaLabel="复制菜单按钮" onClick={handleDuplicateMenuButton}>
              <Copy size={14} />
            </IconButton>
            <IconButton title="删除菜单按钮" ariaLabel="删除菜单按钮" onClick={handleDeleteMenuButton}>
              <Trash2 size={14} />
            </IconButton>
          </div>
        </div>
        <div className="ui-inspector-scroll">
          <button type="button" className="btn btn-outline btn-sm frontend-back-to-menu" onClick={() => setSelectedMenuButtonId(null)}>
            <LayoutGrid size={13} /> 返回菜单画面设置
          </button>
          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>文案与动作</span>
              <span className="ui-muted">{MENU_KIND_LABEL[menuKind]}按钮</span>
            </div>
            <Field label="按钮文案" className="frontend-field-button-label">
              <TextInput value={button.label} onChange={(v) => updateMenuButton(selectedSet.id, menuKind, button.id, { label: v })} placeholder="例如：继续游戏" />
            </Field>
            <Field label="动作" className="frontend-field-button-action" hint={MENU_ACTION_LABEL[button.action]}>
              <Select value={button.action} onChange={(v) => handleActionChange(v as MenuActionType)} ariaLabel="菜单按钮动作">
                {actionOptions.map((action) => (
                  <option key={action} value={action}>
                    {action} · {MENU_ACTION_LABEL[action]}
                  </option>
                ))}
              </Select>
            </Field>
            {needsFeature && (
              <Field
                label="绑定功能"
                className="frontend-field-button-feature"
                hint="功能在「界面」页创建；成就 / 存档 / 自定义 screen 等都可以复用到菜单按钮。"
              >
                <Select
                  value={button.featureId ?? ''}
                  onChange={(v) => updateMenuButton(selectedSet.id, menuKind, button.id, { featureId: v || null })}
                  ariaLabel="菜单按钮绑定功能"
                >
                  <option value="">请选择功能</option>
                  {project.features.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </Select>
                {project.features.length === 0 && (
                  <div className="ui-inline-warn">
                    <AlertTriangle size={13} /> 项目里还没有功能；请先到「界面」页新建功能，否则此按钮不会生成。
                  </div>
                )}
              </Field>
            )}
            {needsTarget && (
              <Field label="目标名称" className="frontend-field-button-target" hint={targetHint}>
                <TextInput
                  mono
                  value={button.target || ''}
                  onChange={(v) => updateMenuButton(selectedSet.id, menuKind, button.id, { target: v })}
                  placeholder={targetPlaceholder}
                />
              </Field>
            )}
            <Field label="可见条件" className="frontend-field-button-condition" hint="留空表示始终显示；使用工程变量表达式，例如 route_akari and has_dlc。">
              <TextInput
                mono
                value={button.visibleCondition || ''}
                onChange={(v) => updateMenuButton(selectedSet.id, menuKind, button.id, { visibleCondition: v })}
                placeholder="例如 route_akari"
                invalid={!!conditionError}
              />
              {conditionError && (
                <div className="ui-inline-error">
                  <AlertTriangle size={13} /> 可见条件无法解析：{conditionError}
                </div>
              )}
            </Field>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>尺寸与比例</span>
              <span className="ui-muted">
                占画布 {((size.width / 1920) * 100).toFixed(1)}% × {((size.height / 1080) * 100).toFixed(1)}%
              </span>
            </div>
            <div className="ui-field-row">
              <Field label="宽度" className="frontend-field-width">
                <NumberInput value={size.width} min={48} max={1600} step={1} suffix="px" onChange={(v) => setMenuButtonSize(button, v, size.height)} />
              </Field>
              <Field label="高度" className="frontend-field-height">
                <NumberInput value={size.height} min={32} max={600} step={1} suffix="px" onChange={(v) => setMenuButtonSize(button, size.width, v)} />
              </Field>
            </div>
            <div className="ui-preset-buttons" role="group" aria-label="菜单按钮尺寸参考">
              {UI_BUTTON_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={clsx('ui-preset-btn', size.width === preset.width && size.height === preset.height && 'is-active')}
                  title={`${preset.use} · ${preset.width}×${preset.height}`}
                  onClick={() => setMenuButtonSize(button, preset.width, preset.height)}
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
              <Field label="X 中心" className="frontend-field-x">
                <NumberInput
                  value={Math.round(center.x * 1920)}
                  min={0}
                  max={1920}
                  step={1}
                  suffix="px"
                  onChange={(v) => {
                    const c = clampButtonCenter({ x: v / 1920, y: center.y, ...size });
                    updateMenuButton(selectedSet.id, menuKind, button.id, { x: c.x, y: c.y });
                  }}
                />
              </Field>
              <Field label="Y 中心" className="frontend-field-y">
                <NumberInput
                  value={Math.round(center.y * 1080)}
                  min={0}
                  max={1080}
                  step={1}
                  suffix="px"
                  onChange={(v) => {
                    const c = clampButtonCenter({ x: center.x, y: v / 1080, ...size });
                    updateMenuButton(selectedSet.id, menuKind, button.id, { x: c.x, y: c.y });
                  }}
                />
              </Field>
            </div>
            <div className="ui-position-hint">
              X {(center.x * 100).toFixed(1)}% · Y {(center.y * 100).toFixed(1)}% · 距左 {Math.round(center.x * 1920 - size.width / 2)}px · 距上{' '}
              {Math.round(center.y * 1080 - size.height / 2)}px
            </div>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>外观</span>
              <span className="ui-muted">与舞台按钮共用 9-slice 样式</span>
            </div>
            <div className="ui-color-grid">
              {colorItems.map((item) => (
                <ColorField
                  key={item.key}
                  label={item.label}
                  value={String(button[item.key] ?? '')}
                  fallback={item.fallback}
                  onChange={(v) => updateMenuButton(selectedSet.id, menuKind, button.id, { [item.key]: v })}
                />
              ))}
            </div>
            {invalidColors.length > 0 && (
              <div className="ui-inline-error">
                <AlertTriangle size={13} /> {invalidColors.join('、')} 不是 6 位十六进制颜色；导出时会回退为默认色。
              </div>
            )}
            <div className="ui-field-row is-three">
              <Field label="描边" className="frontend-field-border">
                <NumberInput value={button.borderWidth} min={0} max={6} step={1} suffix="px" onChange={(v) => updateMenuButton(selectedSet.id, menuKind, button.id, { borderWidth: Math.max(0, Math.min(6, v)) })} />
              </Field>
              <Field label="圆角" className="frontend-field-radius">
                <NumberInput value={button.radius} min={0} max={32} step={1} suffix="px" onChange={(v) => updateMenuButton(selectedSet.id, menuKind, button.id, { radius: Math.max(0, Math.min(32, v)) })} />
              </Field>
              <Field label="字号" className="frontend-field-font">
                <NumberInput value={button.fontSize} min={12} max={72} step={1} suffix="px" onChange={(v) => updateMenuButton(selectedSet.id, menuKind, button.id, { fontSize: Math.max(12, Math.min(72, v)) })} />
              </Field>
            </div>
          </div>

          <div className="ui-inspector-section">
            <div className="ui-section-head">
              <span>备注</span>
              <span className="ui-muted">不会进入 Ren&apos;Py 脚本</span>
            </div>
            <TextArea
              value={button.note || ''}
              onChange={(v) => updateMenuButton(selectedSet.id, menuKind, button.id, { note: v })}
              placeholder="例如：这个按钮在 DLC 套件中替换为…"
              rows={2}
            />
            <div className="frontend-note-box">
              <Info size={13} />
              <span>
                内部名称：<code>{button.name}</code> · 位置 ({Math.round(center.x * 1920)}, {Math.round(center.y * 1080)}) · 导出到{' '}
                <code>{menuSetScreenName(selectedSet.slug, menuKind)}</code>
              </span>
            </div>
          </div>

          <div className="ui-inspector-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={handleDuplicateMenuButton}>
              <Copy size={13} /> 复制按钮
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleDeleteMenuButton}>
              <Trash2 size={13} /> 删除按钮
            </button>
          </div>
        </div>
      </>
    );
  };

  // ------------------------------------------------------------------ header / main
  const headerEyebrow = section === 'logo' ? 'OPENING SEQUENCE' : MENU_KIND_EN[section];
  const headerTitle = section === 'logo' ? '开场工作室 Logo' : `${MENU_KIND_LABEL[section]}编辑器`;
  const headerDesc =
    section === 'logo'
      ? '编排游戏启动时的开场 Logo 序列：图片、标题、时长、淡入淡出与跳过提示；导出时生成 label splashscreen。'
      : MENU_KIND_HINT[section];

  return (
    <div className="ui-editor-view frontend-editor-view">
      <aside className="ui-side panel-surface" aria-label="开场与菜单导航">
        <div className="ui-side-scroll">
          {renderPageNav()}
          {section === 'logo' ? renderLogoList() : renderSetList()}
        </div>
      </aside>

      <main className="ui-main">
        <div className="ui-main-head">
          <div className="ui-title">
            <div className="ui-eyebrow">{headerEyebrow}</div>
            <h1>{headerTitle}</h1>
            <p>{headerDesc}</p>
          </div>
          <div className="ui-main-controls">
            {menuKind && selectedSet && (
              <>
                <label className="ui-stage-picker frontend-set-picker">
                  <Layers size={14} />
                  <span>UI 套件</span>
                  <Select
                    className="ui-stage-select"
                    value={selectedSet.id}
                    onChange={handleSelectSet}
                    ariaLabel="开场与菜单当前 UI 套件"
                  >
                    {uiSets.map((set, index) => (
                      <option key={set.id} value={set.id}>
                        {set.name}
                        {index === 0 ? '（默认）' : ''}
                      </option>
                    ))}
                  </Select>
                </label>
                <button
                  type="button"
                  className="btn btn-outline btn-sm frontend-open-ui"
                  onClick={() => setActiveTab('ui')}
                  title="到「界面」页创建或复用功能，再把「游戏内菜单入口 / 暂停菜单入口 / 设置菜单入口」加到舞台按钮上"
                >
                  <Info size={13} /> 添加菜单入口按钮
                </button>
              </>
            )}
          </div>
        </div>

        <div className="ui-ref-strip">
          <span className="ui-ref-strip-label">
            <LayoutGrid size={13} /> 参考
          </span>
          <span>
            <b>设计画布</b> 1920×1080 · 16:9
          </span>
          <span>
            <b>按钮样式</b> 与舞台 UI 共用 9-slice
          </span>
          <span>
            <b>生成文件</b> <code>stage_frontend.rpy</code>
          </span>
          {section === 'logo' ? (
            <span>
              <b>开场入口</b> Ren&apos;Py 自动调用 <code>label splashscreen</code>
            </span>
          ) : (
            <span>
              <b>入口</b> <code>{menuDispatcherName(section)}</code>
            </span>
          )}
          <span className="ui-ref-strip-more">
            {section === 'logo' ? '未启用开场时不会改动目标工程' : '浮层 modal True · Esc / 右键关闭'}
          </span>
        </div>

        {section === 'logo' ? renderLogoPreview() : renderMenuPreview()}
      </main>

      <aside className="ui-right panel-surface" aria-label="开场 / 菜单属性">
        {section === 'logo'
          ? renderLogoInspector()
          : selectedButton
            ? renderMenuButtonInspector()
            : renderMenuInspector()}
      </aside>
    </div>
  );
}
