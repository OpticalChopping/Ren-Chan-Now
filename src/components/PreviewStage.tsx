import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  ArrowRight,
  Bug,
  ChevronRight,
  Grid3X3,
  Image as ImageIcon,
  Pause,
  PanelsTopLeft,
  Play,
  Repeat,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../store';
import type { Asset, ChoiceEvent, FeatureDef, Project, Stage, StageEvent, UiButtonDef } from '../types';
import { getAsset, getCharacter } from '../lib/compiler';
import { activeCueSummary, clamp01, getPreviewState, nvlLineTiming, type PreviewEffect } from '../lib/preview';
import { evaluateCondition } from '../lib/expr';
import { resolveAssetUrl } from '../lib/exporter';
import { eventTitle, truncate } from '../lib/describe';
import { usePreviewAudio } from './usePreviewAudio';
import { IconButton, Select } from './common';
import { buttonCssStyle, clampButtonCenter, clampButtonSize, featureActionSummary } from '../lib/ui';
import { characterFontFamily, modeFontFamily } from '../lib/fonts';
import { uiSetAtTime } from '../lib/frontend';
import { normalizePositionPreset, POSITION_PRESET_AT, POSITION_PRESET_LABEL } from '../lib/placement';
import { ContextMenu, type ContextMenuState } from './ContextMenu';
import { buildEventContextMenu, buildStageContextMenu } from './contextMenus';

function fmtTC(t: number): string {
  const safe = Math.max(0, t);
  const m = Math.floor(safe / 60);
  const s = safe - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

function evaluateChoiceCondition(condition: string | undefined, vars: Record<string, string | number | boolean>): boolean {
  if (!condition || !condition.trim()) return true;
  return evaluateCondition(condition, vars);
}

function plainDialogue(text: string): string {
  return String(text ?? '').replace(/\{[^{}]*\}/g, '');
}

function piecewise(p: number, points: Array<[number, number]>): number {
  if (p <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    if (p <= points[i][0]) {
      const [t0, v0] = points[i - 1];
      const [t1, v1] = points[i];
      const k = t1 === t0 ? 1 : (p - t0) / (t1 - t0);
      return v0 + (v1 - v0) * k;
    }
  }
  return points[points.length - 1][1];
}

interface CameraFx {
  tx: number;
  ty: number;
  zoom: number;
  blur: number;
}

function computeCameraFx(effects: PreviewEffect[]): CameraFx {
  let tx = 0;
  let ty = 0;
  let zoom = 1;
  let blur = 0;
  for (const fx of effects) {
    const { event, phase, elapsed } = fx;
    if (event.effect === 'shake') {
      const strength = 32 * event.intensity;
      tx += strength * piecewise(phase, [[0, 0], [0.12, 1], [0.36, -1], [0.64, 0.65], [0.88, -0.35], [1, 0]]);
      ty += strength * piecewise(phase, [[0, 0], [0.12, -0.35], [0.36, 0.3], [0.64, -0.22], [0.88, 0.12], [1, 0]]);
    } else if (event.effect === 'zoom') {
      const strength = 0.14 * event.intensity;
      zoom *= 1 + strength * piecewise(phase, [[0, 0], [0.45, 1], [1, 0]]);
    } else if (event.effect === 'blur') {
      const strength = 14 * event.intensity;
      blur += strength * piecewise(phase, [[0, 0], [0.35, 1], [1, 0]]);
    }
    void elapsed;
  }
  return { tx, ty, zoom, blur };
}

function FlashOverlay({ effects }: { effects: PreviewEffect[] }) {
  let opacity = 0;
  for (const fx of effects) {
    if (fx.event.effect === 'flash') opacity += fx.event.intensity * (1 - fx.phase);
  }
  opacity = Math.min(1, opacity);
  if (opacity <= 0.002) return null;
  return <div className="fx-flash" style={{ opacity }} />;
}

function LetterboxOverlay({ effects }: { effects: PreviewEffect[] }) {
  const boxes = effects.filter((fx) => fx.event.effect === 'letterbox');
  if (!boxes.length) return null;
  return (
    <>
      {boxes.map((fx) => {
        const e = fx.event;
        const dur = Math.max(0.8, e.duration);
        const el = fx.elapsed;
        let alpha = 1;
        if (el < 0.25) alpha = clamp01(el / 0.25);
        else if (dur - el < 0.45) alpha = clamp01((dur - el) / 0.45);
        const h = (0.04 + e.intensity * 0.1) * 1080;
        return (
          <React.Fragment key={e.id}>
            <div className="fx-letterbox" style={{ height: h, opacity: alpha, top: 0 }} />
            <div className="fx-letterbox" style={{ height: h, opacity: alpha, bottom: 0 }} />
          </React.Fragment>
        );
      })}
    </>
  );
}

function BackgroundLayers({
  project,
  state,
  onDeselect,
  onOpenAssets,
}: {
  project: Project;
  state: ReturnType<typeof getPreviewState>;
  onDeselect: () => void;
  onOpenAssets: () => void;
}) {
  const bg = state.background;
  const cur = getAsset(project, bg.assetId);
  const prev = getAsset(project, bg.previousAssetId);
  const frame = { width: 1920, height: 1080 };
  const nativeBackgroundStyle = (asset: Asset | undefined): React.CSSProperties | undefined => {
    if (!asset) return undefined;
    const preset = normalizePositionPreset(asset.positionPreset);
    if (!preset) return undefined;
    const width = asset.width && asset.width > 0 ? asset.width : frame.width;
    const height = asset.height && asset.height > 0 ? asset.height : frame.height;
    const left =
      preset === 'left'
        ? 0
        : preset === 'right'
          ? frame.width - width
          : (frame.width - width) / 2;
    return {
      left: `${left}px`,
      top: `${frame.height - height}px`,
      right: 'auto',
      bottom: 'auto',
      width: `${width}px`,
      height: `${height}px`,
    };
  };
  const styleForCur: React.CSSProperties = { ...(nativeBackgroundStyle(cur) ?? {}) };
  const styleForPrev: React.CSSProperties = { ...(nativeBackgroundStyle(prev) ?? {}) };
  let showPrev = false;
  if (bg.transitioning) {
    if (bg.transition === 'wipeleft') {
      styleForCur.clipPath = `inset(0 ${(1 - bg.progress) * 100}% 0 0)`;
      showPrev = true;
    } else if (bg.transition === 'wiperight') {
      styleForCur.clipPath = `inset(0 0 0 ${(1 - bg.progress) * 100}%)`;
      showPrev = true;
    } else if (bg.transition === 'fade') {
      styleForCur.opacity = bg.progress;
      showPrev = bg.progress < 0.5;
    } else {
      styleForCur.opacity = bg.progress;
      showPrev = true;
    }
  }
  return (
    <>
      {bg.transitioning && bg.transition === 'fade' && (
        <div className="stage-bg-transition-fade" style={{ opacity: bg.progress < 0.5 ? bg.progress * 2 : (1 - bg.progress) * 2 }} />
      )}
      {showPrev && prev && <img className="stage-bg" src={resolveAssetUrl(prev.url)} alt="" draggable={false} style={styleForPrev} />}
      {cur ? (
        <img
          className="stage-bg"
          src={resolveAssetUrl(cur.url)}
          alt={cur.name}
          draggable={false}
          style={styleForCur}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            onDeselect();
          }}
        />
      ) : (
        <div className="stage-bg-empty">
          <ImageIcon size={54} />
          <div className="stage-bg-empty-title">这个舞台还没有背景</div>
          <div className="stage-bg-empty-sub">在右侧「舞台设置」选择背景，或前往素材库上传并设为背景。</div>
          <button
            type="button"
            className="btn btn-outline stage-bg-empty-btn"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onOpenAssets}
          >
            打开素材库
          </button>
        </div>
      )}
    </>
  );
}

function ElementLayer({
  project,
  elements,
  layer,
  selectedEventId,
  scale,
  onElementPointerDown,
  onElementContextMenu,
  onScaleHandlePointerDown,
  playing,
}: {
  project: Project;
  elements: ReturnType<typeof getPreviewState>['elements'];
  layer: 'sprite' | 'ui';
  selectedEventId: string | null;
  scale: number;
  onElementPointerDown: (e: React.PointerEvent, el: (typeof elements)[number]) => void;
  onElementContextMenu: (e: React.MouseEvent, el: (typeof elements)[number]) => void;
  onScaleHandlePointerDown: (e: React.PointerEvent, el: (typeof elements)[number]) => void;
  playing: boolean;
}) {
  const list = elements.filter((el) => el.layer === layer && el.asset);
  const selected = list.find((el) => el.event.id === selectedEventId);
  return (
    <>
      {list.map((el) => {
        const asset = el.asset as Asset;
        const w = (asset.width || 800) * el.scale;
        const h = (asset.height || 1200) * el.scale;
        return (
          <img
            key={el.event.id}
            className={clsx('stage-element', selectedEventId === el.event.id && 'is-selected', layer === 'ui' && 'is-ui-element')}
            src={resolveAssetUrl(asset.url)}
            alt={asset.name}
            draggable={false}
            style={{
              left: `${el.x * 1920}px`,
              top: `${el.y * 1080}px`,
              width: `${w}px`,
              height: `${h}px`,
              opacity: el.opacity,
              zIndex: el.zorder,
              transform: `translate(-50%, -50%) rotate(${el.rotation}deg) scaleX(${el.flipX ? -1 : 1})`,
            }}
            onPointerDown={(e) => onElementPointerDown(e, el)}
            onContextMenu={(e) => onElementContextMenu(e, el)}
            title={`${asset.name} · 拖动调整位置`}
          />
        );
      })}
      {selected && selected.asset && (() => {
        const asset = selected.asset;
        const w = (asset.width || 800) * selected.scale;
        const h = (asset.height || 1200) * selected.scale;
        // 立绘常常比舞台高（脚部被裁掉）。把缩放手柄放在仍处于画面内的角上，
        // 优先右下角，其次右上 / 左下 / 左上，避免手柄落在舞台外无法点击。
        const cx = selected.x * 1920;
        const cy = selected.y * 1080;
        const corners: Array<{ cls: string; x: number; y: number }> = [
          { cls: 'is-br', x: cx + w / 2, y: cy + h / 2 },
          { cls: 'is-tr', x: cx + w / 2, y: cy - h / 2 },
          { cls: 'is-bl', x: cx - w / 2, y: cy + h / 2 },
          { cls: 'is-tl', x: cx - w / 2, y: cy - h / 2 },
        ];
        const corner = corners.find((c) => c.x >= 18 && c.x <= 1902 && c.y >= 18 && c.y <= 1062) ?? corners[0];
        return (
          <div
            className="selection-box"
            style={{
              left: `${selected.x * 1920}px`,
              top: `${selected.y * 1080}px`,
              width: `${w}px`,
              height: `${h}px`,
              zIndex: 9000,
            }}
          >
            <div className="selection-tag">
              {layer === 'ui' ? 'UI' : '立绘'} · {asset.name} ·{' '}
              {selected.positionPreset
                ? `引擎预设 ${POSITION_PRESET_LABEL[selected.positionPreset]}（${POSITION_PRESET_AT[selected.positionPreset]}）`
                : `${Math.round(selected.x * 100)}% / ${Math.round(selected.y * 100)}%`}
              {playing ? '' : ' · 可拖动'}
            </div>
            <span className="selection-corner tl" />
            <span className="selection-corner tr" />
            <span className="selection-corner bl" />
            <button
              type="button"
              className={`selection-scale-handle ${corner.cls}`}
              title="拖动缩放"
              aria-label="拖动缩放叠加图"
              onPointerDown={(e) => onScaleHandlePointerDown(e, selected)}
            >
              ⤡
            </button>
          </div>
        );
      })()}
    </>
  );
}

function AdvBox({
  project,
  dialogue,
  nvlOpen,
  onContextMenu,
}: {
  project: Project;
  dialogue: NonNullable<ReturnType<typeof getPreviewState>['dialogue']>;
  nvlOpen: boolean;
  onContextMenu?: (e: React.MouseEvent) => void;
}) {
  const ev = dialogue.event;
  const c = getCharacter(project, ev.characterId);
  const full = plainDialogue(ev.text);
  const typeDur = Math.min(1.4, Math.max(0.35, ev.duration * 0.5));
  const chars = Math.min(full.length, Math.max(1, Math.ceil((dialogue.elapsed / typeDur) * full.length)));
  const shown = full.slice(0, chars);
  const done = chars >= full.length;
  const fontFamily = characterFontFamily(project, c, 'adv');
  void nvlOpen;
  return (
    <div className="adv-wrap">
      <div
        className="adv-box"
        style={fontFamily ? { fontFamily } : undefined}
        onContextMenu={(e) => {
          if (!onContextMenu) return;
          onContextMenu(e);
        }}
      >
        <div
          className="adv-name"
          style={{ color: c?.color || '#f0d6b2', borderColor: `${c?.color || '#f0d6b2'}55`, fontFamily }}
        >
          <span className="adv-name-dot" style={{ background: c?.color || '#f0d6b2' }} />
          {c?.displayName ?? '旁白'}
        </div>
        <div className="adv-mode-tag">ADV · SAY</div>
        <div className="adv-text" style={{ color: c?.textColor || undefined, fontFamily }}>
          {shown}
          {!done && <span className="adv-caret" />}
        </div>
        <div className="adv-next">
          {done ? '点击继续' : '……'} <ChevronRight size={17} />
        </div>
      </div>
    </div>
  );
}

function NvlOverlay({
  project,
  nvl,
  retro,
  onContextMenu,
}: {
  project: Project;
  nvl: NonNullable<ReturnType<typeof getPreviewState>['nvl']>;
  retro: boolean;
  onContextMenu?: (e: React.MouseEvent) => void;
}) {
  const ev = nvl.event;
  const timing = nvlLineTiming(ev, nvl.elapsed);
  const allDone = timing.visibleCount >= ev.lines.length && ev.lines.every((ln, i) => {
    const e = nvl.elapsed - timing.starts[i];
    return e * 32 >= ln.text.length;
  });
  const modeFont = modeFontFamily(project, 'nvl');
  return (
    <div
      className={clsx('nvl-overlay', (ev.retro || retro) && 'is-retro')}
      style={modeFont ? { fontFamily: modeFont } : undefined}
      onContextMenu={(e) => {
        if (!onContextMenu) return;
        onContextMenu(e);
      }}
    >
      <div className="nvl-scanlines" />
      <div className="nvl-frame">
        <div className="nvl-head">
          <div className="nvl-head-left">
            <span className="nvl-chip">NVL</span>
            <span className="nvl-title">{ev.overlayTitle?.trim() || 'NVL 段落'}</span>
          </div>
          <div className="nvl-head-right">
            <span>NVL-MODE</span>
            <span className="nvl-dot" />
            <span>PAGE 01</span>
          </div>
        </div>
        <div className="nvl-divider" />
        <div className="nvl-lines">
          {ev.lines.map((ln, i) => {
            if (i >= timing.visibleCount) return null;
            const c = getCharacter(project, ln.characterId);
            const elapsedLine = nvl.elapsed - timing.starts[i];
            const full = plainDialogue(ln.text);
            const chars = Math.min(full.length, Math.max(1, Math.floor(elapsedLine * 32) + 1));
            const shown = full.slice(0, chars);
            const done = chars >= full.length;
            const lineFont = characterFontFamily(project, c, 'nvl');
            return (
              <div key={i} className="nvl-line" style={{ opacity: Math.min(1, elapsedLine / 0.35) }}>
                <div className="nvl-speaker" style={{ color: c?.color || '#9fb6d8', fontFamily: lineFont }}>
                  <span className="nvl-speaker-bar" style={{ background: c?.color || '#9fb6d8' }} />
                  {c?.displayName ?? '旁白'}
                </div>
                <div className="nvl-text" style={{ color: c?.textColor || undefined, fontFamily: lineFont }}>
                  {shown}
                  {!done && <span className="nvl-caret" />}
                </div>
              </div>
            );
          })}
          {timing.visibleCount === 0 && (
            <div className="nvl-waiting">
              <span className="nvl-waiting-dot" />
              <span className="nvl-waiting-dot" />
              <span className="nvl-waiting-dot" />
            </div>
          )}
        </div>
        <div className="nvl-foot">
          <span className="nvl-foot-ornament">✦</span>
          <span className="nvl-foot-text">全屏文字页 · 普通 ADV 对白会在本页结束后自动恢复</span>
          <span className="nvl-foot-ctc">{allDone ? '▼ 继续' : '▼'}</span>
        </div>
      </div>
    </div>
  );
}

function ChoiceOverlay({
  project,
  choice,
  variables,
  onChoose,
}: {
  project: Project;
  choice: NonNullable<ReturnType<typeof getPreviewState>['choice']>;
  variables: Record<string, string | number | boolean>;
  onChoose: (choiceId: string, optionId: string) => void;
}) {
  const ev = choice.event;
  const visible = ev.options.filter((o) => evaluateChoiceCondition(o.condition, variables));
  const hiddenCount = ev.options.length - visible.length;
  const isNvl = ev.nvlMenu;
  return (
    <div className={clsx('choice-overlay', isNvl && 'is-nvl')}>
      <div className="choice-scrim" />
      <div className="choice-panel">
        <div className="choice-kicker">
          <span className="choice-kicker-line" />
          {isNvl ? 'NVL MENU' : 'CHOICE'}
          <span className="choice-kicker-line" />
        </div>
        {ev.prompt?.trim() && <div className="choice-prompt">{plainDialogue(ev.prompt)}</div>}
        <div className="choice-options">
          {visible.map((o, i) => (
            <button key={o.id} type="button" className="choice-option" onClick={() => onChoose(ev.id, o.id)}>
              <span className="choice-index">{String.fromCharCode(65 + (i % 26))}</span>
              <span className="choice-text">{plainDialogue(o.text)}</span>
              <ArrowRight size={20} className="choice-arrow" />
            </button>
          ))}
          {visible.length === 0 && <div className="choice-empty">没有满足条件的选项（检查变量初值与条件表达式）。</div>}
        </div>
        <div className="choice-hint">
          {hiddenCount > 0 && <span className="choice-hidden-note">{hiddenCount} 个选项因条件未满足而隐藏 · </span>}
          点击选项即可在预览中跳转并携带变量变化
          {ev.options.some((o) => !o.targetStageId) ? '（未设目标的选项只提示）' : ''}
        </div>
      </div>
    </div>
  );
}

function DebugHud({
  project,
  stage,
  state,
  playing,
  totalLength,
}: {
  project: Project;
  stage: Stage;
  state: ReturnType<typeof getPreviewState>;
  playing: boolean;
  totalLength: number;
}) {
  const cues = activeCueSummary(state);
  const upcoming = [...stage.events].filter((e) => e.start > state.time + 0.02).sort((a, b) => a.start - b.start).slice(0, 3);
  const vars = Object.entries(state.variables).slice(0, 8);
  const activeUiSet = project.uiSets.find((s) => s.id === state.activeUiSetId);
  return (
    <div className="debug-hud" aria-label="调试 HUD">
      <div className="debug-hud-head">
        <span className="debug-dot" />
        <span className="debug-title">DEBUG HUD</span>
        <span className={clsx('debug-state', playing && 'is-playing')}>{playing ? 'PLAYING' : 'PAUSED'}</span>
        <span className="debug-time">
          t = {state.time.toFixed(2)}s / {totalLength.toFixed(1)}s
        </span>
      </div>
      <div className="debug-grid">
        <div className="debug-block">
          <div className="debug-label">ACTIVE CUES</div>
          {cues.length === 0 && !activeUiSet ? (
            <div className="debug-muted">无活动中的演出提示</div>
          ) : (
            <div className="debug-chips">
              {activeUiSet && (
                <span className="debug-chip is-ui-set" title="当前生效的 UI 套件（默认 / 时间轴切换点 / 存档）">
                  UI：{activeUiSet.name || activeUiSet.slug}
                </span>
              )}
              {cues.map((c, i) => (
                <span key={i} className="debug-chip">{c}</span>
              ))}
            </div>
          )}
        </div>
        <div className="debug-block">
          <div className="debug-label">NEXT CUES</div>
          {upcoming.length === 0 ? (
            <div className="debug-muted">舞台即将结束</div>
          ) : (
            <ul className="debug-list">
              {upcoming.map((e: StageEvent) => (
                <li key={e.id}>
                  <span className="debug-t">{e.start.toFixed(1)}s</span>
                  <span>{truncate(eventTitle(e, project), 28)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="debug-block debug-vars">
          <div className="debug-label">VARIABLES</div>
          <div className="debug-chips">
            {vars.length === 0 && <span className="debug-muted">未定义变量</span>}
            {vars.map(([k, v]) => (
              <span key={k} className="debug-chip is-var">
                {k} = <b>{typeof v === 'boolean' ? (v ? 'True' : 'False') : String(v)}</b>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function FeaturePreviewOverlay({
  feature,
  variables,
  onClose,
}: {
  feature: FeatureDef;
  variables: Record<string, string | number | boolean>;
  onClose: () => void;
}) {
  const project = useApp((s) => s.project);
  const rows = useMemo(() => {
    if (feature.kind !== 'achievements') return [];
    return feature.achievements.map((ach) => {
      const condition = (ach.condition || '').trim();
      let unlocked = true;
      if (condition) {
        try {
          unlocked = evaluateCondition(condition, variables);
        } catch {
          unlocked = false;
        }
      }
      const icon = ach.iconAssetId ? getAsset(project, ach.iconAssetId) : undefined;
      return { ...ach, unlocked, iconUrl: icon ? resolveAssetUrl(icon.url) : null, rare: ach.rare === true };
    });
  }, [feature, variables, project]);
  const unlockedCount = rows.filter((row) => row.unlocked).length;

  return (
    <div
      className="stage-feature-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`${feature.name} 功能预览`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <button type="button" className="stage-feature-backdrop" aria-label="关闭功能预览" onClick={onClose} />
      <div className="stage-feature-modal">
        <div className="stage-feature-head">
          <div>
            <div className="stage-feature-eyebrow">
              功能预览 ·{' '}
              {feature.kind === 'achievements'
                ? '成就浏览库'
                : feature.kind === 'settings_menu' || feature.kind === 'ingame_menu' || feature.kind === 'pause_menu'
                  ? '开场与菜单页设计的自定义菜单'
                  : 'Ren\'Py 界面 / 自定义动作'}
            </div>
            <h3>{feature.name || '未命名功能'}</h3>
          </div>
          <button type="button" className="stage-feature-close" aria-label="关闭功能预览" onClick={onClose}>
            <X size={28} />
          </button>
        </div>

        {feature.kind === 'achievements' ? (
          <>
            <div className="stage-feature-progress">
              <span className="stage-feature-progress-pill">
                已解锁 {unlockedCount} / {rows.length}
              </span>
              <span>解锁状态跟随预览变量实时变化；留空条件的成就视为已解锁。</span>
            </div>
            <div className="stage-feature-list">
              {rows.length === 0 && <div className="stage-feature-empty">还没有成就。在「界面」页选择这个功能并添加成就。</div>}
              {rows.map((row) => (
                <div key={row.id} className={clsx('stage-feature-row', !row.unlocked && 'is-locked')}>
                  <div className={clsx('stage-feature-icon', row.iconUrl && 'has-image')} aria-hidden="true">
                    {row.iconUrl ? <img src={row.iconUrl} alt="" draggable={false} /> : row.unlocked ? '★' : '☆'}
                  </div>
                  <div className="stage-feature-body">
                    <div className="stage-feature-title">
                      {row.title || '未命名成就'}
                      {row.rare && <span className="stage-feature-rare">稀有</span>}
                    </div>
                    {row.description && <div className="stage-feature-desc">{row.description}</div>}
                    <div className="stage-feature-hint">{row.unlocked ? '已解锁' : row.hint || '尚未解锁'}</div>
                  </div>
                  <div className={clsx('stage-feature-state', row.unlocked && 'is-unlocked')}>{row.unlocked ? '已解锁' : '未解锁'}</div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="stage-feature-native">
            <div className="stage-feature-action-code">{featureActionSummary(feature)}</div>
            <p>{feature.description || '此功能没有填写说明。'}</p>
            {feature.kind === 'custom' && (
              <p className="stage-feature-native-note">
                请确认目标项目中已定义对应的 screen / menu / label，并在 Ren&apos;Py 中验证跳转目标与返回逻辑。
              </p>
            )}
            {(feature.kind === 'settings_menu' || feature.kind === 'ingame_menu' || feature.kind === 'pause_menu') && (
              <p className="stage-feature-native-note">
                实际外观由当前活动 UI 套件（默认第一套 + 时间轴「UI切换」点）决定；可在「开场菜单」页编辑标题、背景与按钮，或为路线 / DLC 时间轴切换设置多套 UI。
              </p>
            )}
            {feature.kind !== 'custom' && feature.kind !== 'settings_menu' && feature.kind !== 'ingame_menu' && feature.kind !== 'pause_menu' && (
              <p className="stage-feature-native-note">
                存档 / 读档 / 设置使用 Ren&apos;Py 自带 GUI 界面；StageLab 只生成触发按钮，不重新实现这些原生菜单的外观。
              </p>
            )}
          </div>
        )}

        <div className="stage-feature-foot">
          <span>实际外观由 Ren&apos;Py 运行时与项目 GUI 决定；StageLab 预览用于检查按钮位置、文案与解锁条件。</span>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}

function StageCanvas({ stage }: { stage: Stage }) {
  const project = useApp((s) => s.project);
  const playhead = useApp((s) => s.playhead);
  const playing = useApp((s) => s.playing);
  const volume = useApp((s) => s.previewVolume);
  const muted = useApp((s) => s.muted);
  const debugMode = useApp((s) => s.debugMode);
  const showGuides = useApp((s) => s.showGuides);
  const selectedEventId = useApp((s) => s.selectedEventId);
  const previewVarsBase = useApp((s) => (s.previewVarsStageId === s.selectedStageId ? s.previewVarsBase : null));
  const previewUiSetBase = useApp((s) => (s.previewVarsStageId === s.selectedStageId ? s.previewUiSetBase : null));
  const selectEvent = useApp((s) => s.selectEvent);
  const checkpoint = useApp((s) => s.checkpoint);
  const patchEventTransient = useApp((s) => s.patchEventTransient);
  const commitTransient = useApp((s) => s.commitTransient);
  const insertAssetAt = useApp((s) => s.insertAssetAt);
  const chooseOption = useApp((s) => s.chooseOption);
  const pause = useApp((s) => s.pause);
  const setActiveTab = useApp((s) => s.setActiveTab);
  const showToast = useApp((s) => s.showToast);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const scalerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.42);
  const [dragOver, setDragOver] = useState(false);
  const [openFeatureId, setOpenFeatureId] = useState<string | null>(null);
  const [ctxMenu, setCtxMenu] = useState<ContextMenuState | null>(null);
  const closeContextMenu = useCallback(() => setCtxMenu(null), []);

  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth - 26;
      const h = el.clientHeight - 26;
      if (w > 40 && h > 40) setScale(Math.max(0.1, Math.min(w / 1920, h / 1080)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const state = useMemo(
    () => getPreviewState(project, stage, playhead, previewVarsBase, previewUiSetBase),
    [project, stage, playhead, previewVarsBase, previewUiSetBase],
  );
  const totalLength = useMemo(() => {
    let end = Math.max(8, stage.duration);
    for (const e of stage.events) {
      end = Math.max(end, e.type === 'sprite' ? e.start + e.entranceDuration + 0.4 : e.start + e.duration);
    }
    return Math.ceil(end * 10) / 10;
  }, [stage]);

  usePreviewAudio({ project, stage, previewState: state, playing, volume, muted });

  const camera = useMemo(() => computeCameraFx(state.effects), [state.effects]);
  const visibleStageButtons = useMemo(() => {
    const featureMap = new Map(project.features.map((f) => [f.id, f]));
    const defaultSetId = project.uiSets[0]?.id;
    const result: Array<{ button: UiButtonDef; feature: FeatureDef }> = [];
    for (const button of project.uiButtons) {
      if (button.stageId !== stage.id || !button.featureId) continue;
      if ((button.uiSetId || defaultSetId) !== state.activeUiSetId) continue;
      const feature = featureMap.get(button.featureId);
      if (!feature) continue;
      const condition = (button.visibleCondition || '').trim();
      if (condition) {
        try {
          if (!evaluateCondition(condition, state.variables)) continue;
        } catch {
          continue;
        }
      }
      result.push({ button, feature });
    }
    return result;
  }, [project.uiButtons, project.features, project.uiSets, stage.id, state.variables, state.activeUiSetId]);
  const openFeature = openFeatureId ? project.features.find((f) => f.id === openFeatureId) ?? null : null;

  const handleElementPointerDown = useCallback(
    (e: React.PointerEvent, el: (typeof state.elements)[number]) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      selectEvent(el.event.id);
      if (playing) pause();
      const startX = e.clientX;
      const startY = e.clientY;
      const ox = el.baseX;
      const oy = el.baseY;
      let started = false;
      const onMove = (ev: PointerEvent) => {
        const dx = (ev.clientX - startX) / (1920 * scale);
        const dy = (ev.clientY - startY) / (1080 * scale);
        if (!started && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 2) return;
        if (!started) {
          started = true;
          checkpoint();
        }
        let nx = ox + dx;
        let ny = oy + dy;
        if (ev.shiftKey) {
          nx = Math.round(nx * 20) / 20;
          ny = Math.round(ny * 20) / 20;
        }
        nx = Math.max(-0.2, Math.min(1.2, Math.round(nx * 1000) / 1000));
        ny = Math.max(-0.2, Math.min(1.2, Math.round(ny * 1000) / 1000));
        patchEventTransient(el.event.id, {
          x: nx,
          y: ny,
          ...(el.positionPreset ? { positionPreset: null } : {}),
        });
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (started) commitTransient();
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [checkpoint, commitTransient, patchEventTransient, pause, playing, scale, selectEvent],
  );

  const handleScaleHandlePointerDown = useCallback(
    (e: React.PointerEvent, el: (typeof state.elements)[number]) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      selectEvent(el.event.id);
      if (playing) pause();
      const scaler = scalerRef.current;
      if (!scaler) return;
      const rect = scaler.getBoundingClientRect();
      const cx = rect.left + el.baseX * 1920 * scale;
      const cy = rect.top + el.baseY * 1080 * scale;
      const d0 = Math.max(8, Math.hypot(e.clientX - cx, e.clientY - cy));
      const s0 = el.event.scale;
      let started = false;
      const onMove = (ev: PointerEvent) => {
        const d = Math.hypot(ev.clientX - cx, ev.clientY - cy);
        if (!started) {
          started = true;
          checkpoint();
        }
        const next = Math.max(0.08, Math.min(3, Math.round(s0 * (d / d0) * 100) / 100));
        patchEventTransient(el.event.id, { scale: next });
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (started) commitTransient();
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [checkpoint, commitTransient, patchEventTransient, pause, playing, scale, selectEvent],
  );

  const openEventMenu = (e: React.MouseEvent, event: StageEvent) => {
    e.preventDefault();
    e.stopPropagation();
    selectEvent(event.id);
    if (playing) pause();
    setCtxMenu(buildEventContextMenu(project, event, e.clientX, e.clientY));
  };

  const openStageMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    selectEvent(null);
    if (playing) pause();
    setCtxMenu(buildStageContextMenu(project, stage, e.clientX, e.clientY));
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('application/x-stagelab-asset') || e.dataTransfer.types.includes('text/plain')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!dragOver) setDragOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const id = e.dataTransfer.getData('application/x-stagelab-asset') || e.dataTransfer.getData('text/plain');
    const asset = project.assets.find((a) => a.id === id);
    if (!asset) return;
    const scaler = scalerRef.current;
    let x: number | undefined;
    let y: number | undefined;
    if (scaler) {
      const rect = scaler.getBoundingClientRect();
      x = Math.max(0.03, Math.min(0.97, (e.clientX - rect.left) / rect.width));
      y = Math.max(0.03, Math.min(0.97, (e.clientY - rect.top) / rect.height));
    }
    insertAssetAt(asset.id, { start: playhead, x, y });
  };

  const slideSelected = state.elements.find((el) => el.event.id === selectedEventId);

  return (
    <>
      {debugMode && (
        <div className="debug-strip">
          <DebugHud project={project} stage={stage} state={state} playing={playing} totalLength={totalLength} />
        </div>
      )}
      <div
        className={clsx('preview-viewport', dragOver && 'is-drag-over')}
        ref={viewportRef}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
      <div
        className="stage-frame"
        style={{ width: `${1920 * scale}px`, height: `${1080 * scale}px` }}
        onContextMenu={openStageMenu}
      >
        <div className="stage-scaler" ref={scalerRef} style={{ transform: `scale(${scale})` }}>
          <div
            className="stage-camera"
            style={{
              transform: `translate(${camera.tx}px, ${camera.ty}px) scale(${camera.zoom})`,
              filter: camera.blur > 0.02 ? `blur(${camera.blur}px)` : undefined,
            }}
          >
            <BackgroundLayers
              project={project}
              state={state}
              onDeselect={() => selectEvent(null)}
              onOpenAssets={() => setActiveTab('assets')}
            />
            <ElementLayer
              project={project}
              elements={state.elements}
              layer="sprite"
              selectedEventId={selectedEventId}
              scale={scale}
              onElementPointerDown={handleElementPointerDown}
              onElementContextMenu={(e, el) => openEventMenu(e, el.event)}
              onScaleHandlePointerDown={handleScaleHandlePointerDown}
              playing={playing}
            />
          </div>

          <div className="stage-ui-layer">
            <ElementLayer
              project={project}
              elements={state.elements}
              layer="ui"
              selectedEventId={selectedEventId}
              scale={scale}
              onElementPointerDown={handleElementPointerDown}
              onElementContextMenu={(e, el) => openEventMenu(e, el.event)}
              onScaleHandlePointerDown={handleScaleHandlePointerDown}
              playing={playing}
            />
          </div>

          <LetterboxOverlay effects={state.effects} />

          {showGuides && (
            <div className="guides-layer">
              <div className="guide-line v1" />
              <div className="guide-line v2" />
              <div className="guide-line h1" />
              <div className="guide-line h2" />
              <div className="guide-safe">
                <span>ACTION SAFE · 90%</span>
              </div>
              <div className="guide-title-safe">
                <span>TITLE SAFE · 80%</span>
              </div>
            </div>
          )}

          {state.nvl && (
            <NvlOverlay
              project={project}
              nvl={state.nvl}
              retro={project.nvlRetro}
              onContextMenu={(e) => openEventMenu(e, state.nvl!.event)}
            />
          )}
          {!state.nvl && state.dialogue && (
            <AdvBox
              project={project}
              dialogue={state.dialogue}
              nvlOpen={false}
              onContextMenu={(e) => openEventMenu(e, state.dialogue!.event)}
            />
          )}
          {state.choice && (
            <ChoiceOverlay
              project={project}
              choice={state.choice}
              variables={state.variables}
              onChoose={(choiceId, optionId) => chooseOption(choiceId, optionId)}
            />
          )}

          <FlashOverlay effects={state.effects} />

          {visibleStageButtons.length > 0 && (
            <div className="stage-buttons-layer" aria-label="舞台 UI 按钮">
              {visibleStageButtons.map(({ button, feature }) => {
                const { width, height } = clampButtonSize(button.width, button.height);
                const center = clampButtonCenter({ x: button.x, y: button.y, width, height });
                return (
                  <button
                    key={button.id}
                    type="button"
                    className="ui-button-face stage-button"
                    data-ui-button-id={button.id}
                    style={{
                      ...buttonCssStyle(button),
                      left: `${center.x * 100}%`,
                      top: `${center.y * 100}%`,
                      width,
                      height,
                    }}
                    title={`${button.label || button.name} · ${feature.name}`}
                    aria-label={`打开功能：${feature.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (playing) pause();
                      setOpenFeatureId(feature.id);
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    <span className="ui-button-label">{button.label || button.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {openFeature && (
            <FeaturePreviewOverlay feature={openFeature} variables={state.variables} onClose={() => setOpenFeatureId(null)} />
          )}

          {stage.events.length === 0 && !project.assets.some((a) => a.id === stage.backgroundAssetId) && (
            <div className="stage-empty-hint">
              <span>空舞台</span>
              <span>从左侧「素材」拖入背景、立绘或 UI，或点击上方按钮插入对白</span>
            </div>
          )}
        </div>
      </div>

      {dragOver && (
        <div className="drop-indicator">
          <div className="drop-indicator-inner">
            <ImageIcon size={26} />
            <span>释放以放置到舞台 · 自动落在当前播放头</span>
          </div>
        </div>
      )}

      </div>
      <ContextMenu menu={ctxMenu} onClose={closeContextMenu} />
    </>
  );
}

export function PreviewPanel() {
  const project = useApp((s) => s.project);
  const selectedStageId = useApp((s) => s.selectedStageId);
  const playhead = useApp((s) => s.playhead);
  const playing = useApp((s) => s.playing);
  const loop = useApp((s) => s.loop);
  const playbackRate = useApp((s) => s.playbackRate);
  const volume = useApp((s) => s.previewVolume);
  const muted = useApp((s) => s.muted);
  const debugMode = useApp((s) => s.debugMode);
  const showGuides = useApp((s) => s.showGuides);
  const togglePlay = useApp((s) => s.togglePlay);
  const restartPreview = useApp((s) => s.restartPreview);
  const setLoop = useApp((s) => s.setLoop);
  const setPlaybackRate = useApp((s) => s.setPlaybackRate);
  const setPreviewVolume = useApp((s) => s.setPreviewVolume);
  const setMuted = useApp((s) => s.setMuted);
  const toggleDebug = useApp((s) => s.toggleDebug);
  const toggleGuides = useApp((s) => s.toggleGuides);
  const previewVarsStageId = useApp((s) => s.previewVarsStageId);
  const previewUiSetBase = useApp((s) => s.previewUiSetBase);

  const stage = project.stages.find((s) => s.id === selectedStageId);
  const activeUiSetId = stage
    ? uiSetAtTime(project, stage, playhead, previewVarsStageId === stage.id ? previewUiSetBase : null)
    : '';
  const activeUiSet = project.uiSets.find((s) => s.id === activeUiSetId);
  const totalLength = useMemo(() => {
    if (!stage) return 20;
    let end = Math.max(8, stage.duration);
    for (const e of stage.events) {
      end = Math.max(end, e.type === 'sprite' ? e.start + e.entranceDuration + 0.4 : e.start + e.duration);
    }
    return Math.ceil(end * 10) / 10;
  }, [stage]);

  return (
    <section className="preview-panel" aria-label="单舞台预览">
      <div className="preview-header">
        <div className="preview-head-left">
          <span className="live-badge">
            <span className={clsx('live-dot', playing && 'is-live')} />
            {playing ? 'PREVIEWING' : 'SOLO PREVIEW'}
          </span>
          <div className="preview-head-title">
            <span className="preview-stage-name">{stage?.name ?? '未选择舞台'}</span>
            {stage && <code className="preview-stage-label">{stage.label}</code>}
          </div>
          {stage && project.uiSets.length > 1 && (
            <span
              className="preview-ui-set-badge"
              data-ui-set-id={activeUiSetId}
              title="当前活动 UI 套件：新游戏默认使用第一套，由时间轴「UI切换」点改变并持续生效"
            >
              <PanelsTopLeft size={11} /> UI · {activeUiSet?.name || activeUiSet?.slug || '未设置'}
            </span>
          )}
          <span className="preview-hint-inline">拖拽立绘 / UI 调整位置、右键编辑；素材默认位置与左 / 中 / 右预设可在检查器设置 · 双击时间轴片段跳转</span>
        </div>
        <div className="preview-controls">
          <div className="preview-time" title="当前播放头 / 时间轴总长">
            <span className="preview-time-cur">{fmtTC(Math.min(playhead, totalLength))}</span>
            <span className="preview-time-sep">/</span>
            <span className="preview-time-total">{fmtTC(totalLength)}</span>
          </div>
          <IconButton title="回到开头并播放" onClick={restartPreview} disabled={!stage}>
            <RotateCcw size={15} />
          </IconButton>
          <button
            type="button"
            className={clsx('play-button', playing && 'is-playing')}
            onClick={togglePlay}
            disabled={!stage}
            title={playing ? '暂停 (Space)' : '播放 (Space)'}
            aria-label={playing ? '暂停' : '播放'}
          >
            {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
          </button>
          <IconButton title={loop ? '循环播放：开' : '循环播放：关'} active={loop} onClick={() => setLoop(!loop)}>
            <Repeat size={15} />
          </IconButton>
          <Select
            value={String(playbackRate)}
            onChange={(v) => setPlaybackRate(Number(v))}
            className="speed-select"
            title="预览速度"
            ariaLabel="预览速度"
          >
            <option value="0.5">0.5×</option>
            <option value="1">1.0×</option>
            <option value="1.5">1.5×</option>
            <option value="2">2.0×</option>
          </Select>
          <div className="preview-vol">
            <IconButton title={muted ? '取消静音' : '静音'} onClick={() => setMuted(!muted)} active={muted}>
              {muted || volume <= 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </IconButton>
            <input
              type="range"
              className="slider slider-thin"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              aria-label="预览音量"
              style={{ ['--pct' as string]: `${(muted ? 0 : volume) * 100}%` }}
              onChange={(e) => setPreviewVolume(Number(e.target.value))}
            />
          </div>
          <div className="preview-head-sep" />
          <IconButton title="调试 HUD：显示活动 Cue、下一 Cue 与变量快照" active={debugMode} onClick={toggleDebug}>
            <Bug size={15} />
          </IconButton>
          <IconButton title="安全框（三分线 + 字幕安全区）" active={showGuides} onClick={toggleGuides}>
            <Grid3X3 size={15} />
          </IconButton>
        </div>
      </div>
      {stage ? (
        <StageCanvas key={stage.id} stage={stage} />
      ) : (
        <div className="preview-empty">
          <ImageIcon size={30} />
          <p>还没有可预览的舞台。请在左侧新建舞台。</p>
        </div>
      )}
    </section>
  );
}
