import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  AudioLines,
  BookOpenText,
  Clapperboard,
  EyeOff,
  GitBranch,
  Image as ImageIcon,
  LayoutPanelTop,
  Magnet,
  Maximize2,
  MessageSquare,
  Minus,
  Music2,
  PanelsTopLeft,
  Plus,
  Sparkles,
  UserRound,
  Variable as VariableIcon,
} from 'lucide-react';
import { useApp } from '../store';
import type { StageEvent } from '../types';
import { computeStageLength } from '../lib/compiler';
import {
  buildTimelineLanes,
  timelineDisplayLength,
  TL_LABEL_WIDTH,
  TL_ROW_HEIGHT,
  TL_RULER_HEIGHT,
  type TimelineClip,
} from '../lib/lanes';
import type { InsertKind } from '../lib/factories';
import { IconButton } from './common';
import { ContextMenu, type ContextMenuState } from './ContextMenu';
import { buildEventContextMenu } from './contextMenus';

const LANE_ICONS: Record<string, React.ReactNode> = {
  dialogue: <MessageSquare size={12} />,
  nvl: <BookOpenText size={12} />,
  visual: <ImageIcon size={12} />,
  effect: <Sparkles size={12} />,
  bgm: <Music2 size={12} />,
  sfx: <AudioLines size={12} />,
  choice: <GitBranch size={12} />,
  variable: <VariableIcon size={12} />,
  'ui-switch': <PanelsTopLeft size={12} />,
};

const INSERT_BUTTONS: Array<{ kind: InsertKind; label: string; icon: React.ReactNode; hint: string }> = [
  { kind: 'dialogue', label: '对白', icon: <MessageSquare size={13} />, hint: '在播放头处插入 ADV 对白' },
  { kind: 'nvl', label: 'NVL', icon: <BookOpenText size={13} />, hint: '在播放头处插入 NVL 全文段落（混排在普通对白之间）' },
  { kind: 'sprite', label: '立绘', icon: <UserRound size={13} />, hint: '在播放头处插入立绘（默认第一个立绘素材）' },
  { kind: 'ui', label: 'UI', icon: <LayoutPanelTop size={13} />, hint: '在播放头处插入 UI 叠加图（ui 图层）' },
  { kind: 'background', label: '背景', icon: <ImageIcon size={13} />, hint: '在播放头处插入背景切换' },
  { kind: 'effect', label: '特效', icon: <Sparkles size={13} />, hint: '在播放头处插入演出特效（闪白/震动/推拉/模糊/黑边）' },
  { kind: 'bgm', label: 'BGM', icon: <Music2 size={13} />, hint: '在播放头处插入 BGM 播放' },
  { kind: 'sfx', label: '音效', icon: <AudioLines size={13} />, hint: '在播放头处插入音效' },
  { kind: 'choice', label: '分支', icon: <GitBranch size={13} />, hint: '在播放头处插入分支选择（menu）' },
  { kind: 'variable', label: '变量', icon: <VariableIcon size={13} />, hint: '在播放头处插入变量操作' },
  { kind: 'ui-switch', label: 'UI切换', icon: <PanelsTopLeft size={13} />, hint: '在播放头处插入 UI 套件切换点：之后持续使用所选 UI，直到下一个切换点' },
  { kind: 'hide', label: '隐藏', icon: <EyeOff size={13} />, hint: '在播放头处插入 hide（隐藏最近显示的立绘/UI）' },
];

function fmtRuler(t: number): string {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60 + 1e-6);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function Timeline() {
  const project = useApp((s) => s.project);
  const selectedStageId = useApp((s) => s.selectedStageId);
  const playhead = useApp((s) => s.playhead);
  const playing = useApp((s) => s.playing);
  const pps = useApp((s) => s.timelineZoom);
  const snap = useApp((s) => s.snap);
  const snapStep = useApp((s) => s.snapStep);
  const selectedEventId = useApp((s) => s.selectedEventId);
  const insertEvent = useApp((s) => s.insertEvent);
  const selectEvent = useApp((s) => s.selectEvent);
  const seek = useApp((s) => s.seek);
  const pause = useApp((s) => s.pause);
  const checkpoint = useApp((s) => s.checkpoint);
  const patchEventTransient = useApp((s) => s.patchEventTransient);
  const commitTransient = useApp((s) => s.commitTransient);
  const setTimelineZoom = useApp((s) => s.setTimelineZoom);
  const setSnap = useApp((s) => s.setSnap);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [ctxMenu, setCtxMenu] = useState<ContextMenuState | null>(null);
  const closeContextMenu = useCallback(() => setCtxMenu(null), []);
  const stage = project.stages.find((s) => s.id === selectedStageId);

  const actualLen = stage ? computeStageLength(stage) : 12;
  const displayLen = stage ? timelineDisplayLength(stage) : 12;
  const lanes = useMemo(
    () => (stage ? buildTimelineLanes(project, stage, actualLen, pps) : []),
    [project, stage, actualLen, pps],
  );

  // 自动跟随播放头
  useEffect(() => {
    if (!stage) {
      if (scrollRef.current) scrollRef.current.scrollLeft = 0;
      return;
    }
    if (scrollRef.current) scrollRef.current.scrollLeft = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage?.id]);

  useEffect(() => {
    if (!playing) return;
    const el = scrollRef.current;
    if (!el) return;
    const x = TL_LABEL_WIDTH + playhead * pps;
    const left = el.scrollLeft;
    const right = left + el.clientWidth;
    if (x > right - 90) el.scrollLeft = x - el.clientWidth + 150;
    else if (x < left + TL_LABEL_WIDTH + 16) el.scrollLeft = Math.max(0, x - TL_LABEL_WIDTH - 24);
  }, [playhead, playing, pps]);

  if (!stage) {
    return (
      <section className="timeline-panel panel-surface">
        <div className="timeline-empty">选择一个舞台后，这里会显示它的时间轴。</div>
      </section>
    );
  }

  const contentLaneWidth = Math.max(displayLen * pps + 28, 420);
  const totalWidth = TL_LABEL_WIDTH + contentLaneWidth;
  const majorStep = pps >= 40 ? 1 : pps >= 20 ? 2 : pps >= 11 ? 4 : 5;
  const minorStep = majorStep / 2;
  const ticks: Array<{ t: number; major: boolean }> = [];
  for (let t = 0; t <= displayLen + 0.0001; t += minorStep) {
    ticks.push({ t, major: Math.abs(t / majorStep - Math.round(t / majorStep)) < 1e-6 });
  }
  const nearestStep = (t: number): number => {
    const v = snap ? Math.round(t / snapStep) * snapStep : t;
    return Math.max(0, Math.round(v * 1000) / 1000);
  };
  const insertAtPlayhead = (kind: InsertKind) => {
    insertEvent(kind, nearestStep(playhead));
  };

  const seekFromPointer = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    pause();
    const rect = e.currentTarget.getBoundingClientRect();
    const clampT = (clientX: number) => Math.max(0, Math.min(displayLen, (clientX - rect.left) / pps));
    seek(clampT(e.clientX), { pause: true });
    const onMove = (ev: PointerEvent) => seek(clampT(ev.clientX), { pause: true });
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startClipDrag = (e: React.PointerEvent, clip: TimelineClip) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    selectEvent(clip.event.id);
    if (playing) pause();
    const startX = e.clientX;
    const origStart = clip.event.start;
    let started = false;
    let last = origStart;
    const onMove = (ev: PointerEvent) => {
      if (!started && Math.abs(ev.clientX - startX) < 3) return;
      if (!started) {
        started = true;
        checkpoint();
      }
      let ns = Math.max(0, origStart + (ev.clientX - startX) / pps);
      if (snap) ns = Math.round(ns / snapStep) * snapStep;
      ns = Math.max(0, Math.round(ns * 1000) / 1000);
      if (ns !== last) {
        last = ns;
        patchEventTransient(clip.event.id, { start: ns });
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (started) commitTransient();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startClipResize = (e: React.PointerEvent, clip: TimelineClip) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    selectEvent(clip.event.id);
    if (playing) pause();
    const startX = e.clientX;
    const origDur = Math.max(clip.minDuration, clip.event.duration);
    let started = false;
    let last = origDur;
    const onMove = (ev: PointerEvent) => {
      if (!started && Math.abs(ev.clientX - startX) < 2) return;
      if (!started) {
        started = true;
        checkpoint();
      }
      let nd = Math.max(clip.minDuration, origDur + (ev.clientX - startX) / pps);
      if (snap) nd = Math.round(nd / snapStep) * snapStep;
      nd = Math.max(clip.minDuration, Math.round(nd * 1000) / 1000);
      if (nd !== last) {
        last = nd;
        patchEventTransient(clip.event.id, { duration: nd });
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (started) commitTransient();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const fitToWidth = () => {
    const el = scrollRef.current;
    if (!el) return;
    const available = el.clientWidth - TL_LABEL_WIDTH - 44;
    const next = Math.max(10, Math.min(64, Math.floor(available / Math.max(6, displayLen))));
    setTimelineZoom(next);
  };

  const handleDoubleClick = (clip: TimelineClip) => {
    seek(clip.event.start, { pause: true });
  };

  const handleClipContextMenu = (e: React.MouseEvent, clip: TimelineClip) => {
    e.preventDefault();
    e.stopPropagation();
    selectEvent(clip.event.id);
    if (playing) pause();
    setCtxMenu(buildEventContextMenu(project, clip.event, e.clientX, e.clientY));
  };

  const hasEvents = stage.events.length > 0;

  return (
    <section className="timeline-panel panel-surface" aria-label="时间轴">
      <div className="timeline-toolbar">
        <div className="timeline-toolbar-left">
          <div className="timeline-toolbar-title">
            <Clapperboard size={14} />
            <span>时间轴</span>
          </div>
          <div className="timeline-insert-group" role="toolbar" aria-label="插入事件">
            {INSERT_BUTTONS.map((b) => (
              <button
                key={b.kind}
                type="button"
                className={`tl-insert-btn tl-insert-${b.kind}`}
                data-insert-kind={b.kind}
                title={`${b.hint}（${playhead.toFixed(1)}s）`}
                onClick={() => insertAtPlayhead(b.kind)}
              >
                {b.icon}
                <span>{b.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="timeline-toolbar-right">
          <button
            type="button"
            className={clsx('snap-toggle', snap && 'is-active')}
            onClick={() => setSnap(!snap)}
            title={snap ? `吸附已开启（${snapStep}s）· 点击关闭` : '吸附已关闭 · 点击开启 0.1s 网格吸附'}
          >
            <Magnet size={13} />
            <span>吸附</span>
          </button>
          <div className="tl-zoom-group">
            <IconButton title="缩小时间轴" onClick={() => setTimelineZoom(pps - 4)} disabled={pps <= 10}>
              <Minus size={13} />
            </IconButton>
            <input
              type="range"
              className="slider slider-thin tl-zoom-slider"
              min={10}
              max={64}
              step={2}
              value={pps}
              aria-label="时间轴缩放"
              style={{ ['--pct' as string]: `${((pps - 10) / 54) * 100}%` }}
              onChange={(e) => setTimelineZoom(Number(e.target.value))}
            />
            <IconButton title="放大时间轴" onClick={() => setTimelineZoom(pps + 4)} disabled={pps >= 64}>
              <Plus size={13} />
            </IconButton>
          </div>
          <span className="tl-zoom-value" title="每秒像素数">{Math.round((pps / 24) * 100)}%</span>
          <IconButton title="适应宽度" onClick={fitToWidth}>
            <Maximize2 size={13} />
          </IconButton>
        </div>
      </div>

      <div className="timeline-scroll" ref={scrollRef}>
        <div className="tl-inner" style={{ width: totalWidth }}>
          {/* ruler */}
          <div className="tl-row tl-ruler-row" style={{ height: TL_RULER_HEIGHT }}>
            <div className="tl-label tl-corner" style={{ width: TL_LABEL_WIDTH }}>
              <span className="tl-corner-text">TIME</span>
            </div>
            <div className="tl-ruler" style={{ width: contentLaneWidth }} onPointerDown={seekFromPointer}>
              {ticks.map((tick) => (
                <div
                  key={tick.t}
                  className={clsx('tl-tick', tick.major && 'is-major')}
                  style={{ left: tick.t * pps }}
                >
                  <span className="tl-tick-line" />
                  {tick.major && <span className="tl-tick-label">{fmtRuler(tick.t)}</span>}
                </div>
              ))}
              <div className="tl-ruler-head" style={{ left: playhead * pps }} />
            </div>
          </div>

          {!hasEvents && (
            <div className="tl-empty-hint" style={{ paddingLeft: TL_LABEL_WIDTH + 24 }}>
              <Sparkles size={14} />
              <span>时间轴为空。点击上方按钮在播放头处插入事件，或从左侧「素材」把素材拖到舞台画布上。</span>
            </div>
          )}

          {lanes.map((lane) => (
            <div className="tl-row tl-lane-row" key={lane.id} style={{ height: lane.height }}>
              <div
                className={clsx('tl-label', `tl-label-${lane.tone}`)}
                style={{ width: TL_LABEL_WIDTH }}
                title={lane.hint}
              >
                <span className="tl-label-icon">{LANE_ICONS[lane.id]}</span>
                <span className="tl-label-text">{lane.label}</span>
              </div>
              <div
                className={clsx('tl-lane', `tl-lane-${lane.tone}`)}
                style={{ width: contentLaneWidth, height: lane.height }}
                onPointerDown={seekFromPointer}
              >
                {lane.tracks && lane.tracks.length > 1 && (
                  <div className="tl-layer-guides" aria-hidden="true">
                    {lane.tracks.slice(1).map((track) => (
                      <span
                        key={track.id}
                        className="tl-layer-guide"
                        style={{ top: 5 + track.row * TL_ROW_HEIGHT - 2 }}
                      />
                    ))}
                  </div>
                )}
                {lane.clips.map((clip) => {
                  const left = clip.start * pps;
                  const width = Math.max(clip.minPx, (clip.end - clip.start) * pps);
                  const selected = selectedEventId === clip.event.id;
                  const duration = clip.end - clip.start;
                  return (
                    <div
                      key={clip.key}
                      className={clsx('tl-clip', clip.kind, selected && 'is-selected', clip.isMarker && 'is-marker', clip.locked && 'is-locked')}
                      style={{
                        left,
                        top: 5 + clip.row * TL_ROW_HEIGHT,
                        width,
                        height: TL_ROW_HEIGHT - 3,
                      }}
                      title={clip.title || clip.label}
                      data-event-id={clip.event.id}
                      data-track={clip.trackId}
                      onPointerDown={(e) => {
                        if (!clip.locked) {
                          startClipDrag(e, clip);
                          return;
                        }
                        e.stopPropagation();
                        if (e.button !== 0) return;
                        pause();
                        selectEvent(null);
                      }}
                      onContextMenu={(e) => {
                        if (!clip.locked) {
                          handleClipContextMenu(e, clip);
                          return;
                        }
                        e.preventDefault();
                        e.stopPropagation();
                        pause();
                        selectEvent(null);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        handleDoubleClick(clip);
                      }}
                    >
                      <span className="tl-clip-title">{clip.label}</span>
                      {clip.resizable && width > 86 && (
                        <span className="tl-clip-dur">{duration.toFixed(1)}s</span>
                      )}
                      {clip.resizable && (
                        <span
                          className="tl-clip-handle"
                          title="拖动调整时长"
                          onPointerDown={(e) => startClipResize(e, clip)}
                          onDoubleClick={(e) => e.stopPropagation()}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <div
            className="tl-playhead-line"
            style={{ left: TL_LABEL_WIDTH + playhead * pps, top: TL_RULER_HEIGHT }}
          />
        </div>
      </div>
      <div className="timeline-foot">
        <span><b>{stage.events.length}</b> 个事件</span>
        <span className="dot-sep">·</span>
        <span>实际长度 <b>{actualLen.toFixed(1)}s</b></span>
        <span className="dot-sep">·</span>
        <span>点击 / 拖动刻度尺定位播放头</span>
        <span className="dot-sep">·</span>
        <span>拖动片段改起点，拖右缘改时长，双击跳到起点，右键快速编辑 / 添加特效与音效</span>
        <span className="timeline-foot-right">按事件起点升序编译为 Ren'Py 语句</span>
      </div>
      <ContextMenu menu={ctxMenu} onClose={closeContextMenu} />
    </section>
  );
}

void TL_ROW_HEIGHT;
