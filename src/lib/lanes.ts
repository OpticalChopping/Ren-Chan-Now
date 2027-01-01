/* 将舞台事件排布成类似 Premiere 的多轨时间轴：对白 / NVL / 画面 / 演出 / BGM / 音效 / 分支 / 变量。 */
import type { BackgroundEvent, Project, Stage, StageEvent, SpriteEvent } from '../types';
import { assetName, eventTitle, truncate } from './describe';

export const TL_LABEL_WIDTH = 108;
export const TL_ROW_HEIGHT = 25;
export const TL_RULER_HEIGHT = 28;

export interface TimelineClip {
  key: string;
  event: StageEvent;
  start: number;
  /** 时间轴上的显示终点（立绘、BGM 等使用推导出的持续跨度） */
  end: number;
  row: number;
  minPx: number;
  resizable: boolean;
  minDuration: number;
  kind: string;
  label: string;
  title: string;
  isMarker: boolean;
  derived?: boolean;
  /** 画面轨道标识（例如 ui:tag / sprite:tag / background），供分层展示与测试定位。 */
  trackId?: string;
  /** 只读片段：例如舞台主背景不是时间轴事件，点击它用于选择舞台设置。 */
  locked?: boolean;
}

export interface TimelineVisualTrack {
  id: string;
  kind: 'background' | 'ui' | 'sprite';
  label: string;
  zorder: number | null;
  row: number;
  rows: number;
}

export interface TimelineLane {
  id: string;
  label: string;
  tone: string;
  rows: number;
  height: number;
  clips: TimelineClip[];
  /** 画面轨道额外暴露的图层信息（按从上到下顺序）。 */
  tracks?: TimelineVisualTrack[];
  hint?: string;
}

function pack(clips: TimelineClip[]): TimelineClip[] {
  const sorted = clips.slice().sort((a, b) => (a.start !== b.start ? a.start - b.start : a.event.start - b.event.start));
  const rowEnds: number[] = [];
  for (const clip of sorted) {
    const minWait = clip.start - 0.001;
    let row = rowEnds.findIndex((end) => end <= minWait);
    if (row < 0) {
      row = rowEnds.length;
      rowEnds.push(0);
    }
    rowEnds[row] = clip.end;
    clip.row = row;
  }
  return sorted;
}

function makeClip(
  event: StageEvent,
  start: number,
  end: number,
  kind: string,
  label: string,
  opts: Partial<TimelineClip> = {},
): TimelineClip {
  return {
    key: event.id,
    event,
    start,
    end: Math.max(start, end),
    row: 0,
    minPx: 26,
    resizable: false,
    minDuration: 0.2,
    kind,
    label,
    title: '',
    isMarker: false,
    ...opts,
  };
}

function finalize(laneId: string, label: string, tone: string, clips: TimelineClip[]): TimelineLane {
  const packed = pack(clips);
  const rows = packed.reduce((m, c) => Math.max(m, c.row + 1), 1);
  return { id: laneId, label, tone, rows, height: rows * TL_ROW_HEIGHT + 8, clips: packed };
}

interface SpriteTrackBuilder {
  id: string;
  layer: 'sprite' | 'ui';
  tag: string;
  zorder: number;
  zorderKnown: boolean;
  zorderStart: number;
  zorderIndex: number;
  latestStart: number;
  latestIndex: number;
  clips: TimelineClip[];
}

function packExact(clips: TimelineClip[], rowOffset: number): { clips: TimelineClip[]; rows: number } {
  const sorted = clips.slice().sort((a, b) => (a.start !== b.start ? a.start - b.start : a.event.start - b.event.start));
  const rowEnds: number[] = [];
  for (const clip of sorted) {
    // 图层轨道允许首尾相接（背景分段、hide 标记在上一段结束时刻），
    // 只有真正同时重叠的片段才占用额外的子行。
    let row = rowEnds.findIndex((end) => end <= clip.start + 0.0001);
    if (row < 0) {
      row = rowEnds.length;
      rowEnds.push(0);
    }
    rowEnds[row] = Math.max(clip.end, clip.start);
    clip.row = rowOffset + row;
  }
  return { clips: sorted, rows: Math.max(1, rowEnds.length) };
}

/**
 * 画面轨道的语义：每个立绘 / UI tag 是一条图层轨道；UI 图层整体在 master 之上；
 * master 内按 zorder 从高到低排列；舞台主背景（以及中途换背景）永远在最底部。
 */
function buildVisualLane(project: Project, stage: Stage, stageEnd: number): TimelineLane {
  const events = stage.events;
  const tracks = new Map<string, SpriteTrackBuilder>();
  const ensureTrack = (layer: 'sprite' | 'ui', tag: string): SpriteTrackBuilder => {
    const id = `${layer}:${tag}`;
    const existing = tracks.get(id);
    if (existing) return existing;
    const created: SpriteTrackBuilder = {
      id,
      layer,
      tag,
      zorder: layer === 'ui' ? 75 : 20,
      zorderKnown: false,
      zorderStart: -1,
      zorderIndex: -1,
      latestStart: -1,
      latestIndex: -1,
      clips: [],
    };
    tracks.set(id, created);
    return created;
  };
  const markLatest = (track: SpriteTrackBuilder, start: number, index: number) => {
    if (start > track.latestStart || (start === track.latestStart && index > track.latestIndex)) {
      track.latestStart = start;
      track.latestIndex = index;
    }
  };
  const markZorder = (track: SpriteTrackBuilder, zorder: number, start: number, index: number) => {
    if (!track.zorderKnown || start > track.zorderStart || (start === track.zorderStart && index > track.zorderIndex)) {
      track.zorder = zorder;
      track.zorderKnown = true;
      track.zorderStart = start;
      track.zorderIndex = index;
    }
  };

  events.forEach((e, index) => {
    if (e.type === 'sprite') {
      const track = ensureTrack(e.layer, e.tag);
      markLatest(track, e.start, index);
      markZorder(track, e.zorder, e.start, index);
      let end = stageEnd;
      for (const other of events) {
        if (other.start <= e.start + 0.0001) continue;
        if (other.type === 'hide' && other.layer === e.layer && other.tag === e.tag) {
          end = Math.min(end, other.start);
        } else if (other.type === 'sprite' && other.layer === e.layer && other.tag === e.tag) {
          end = Math.min(end, other.start);
        }
      }
      const kind = e.layer === 'ui' ? 'is-ui' : 'is-sprite';
      track.clips.push(
        makeClip(e, e.start, end, kind, `${e.layer === 'ui' ? 'UI' : '立绘'} · ${assetName(project, e.assetId)}`, {
          minPx: 30,
          derived: true,
          trackId: track.id,
          title: `${e.tag} · zorder ${e.zorder} · 显示到 ${end.toFixed(1)}s（由 hide / 同 tag 替换 / 舞台结束推导）· 拖动改起点`,
        }),
      );
    } else if (e.type === 'hide') {
      const track = ensureTrack(e.layer, e.tag);
      markLatest(track, e.start, index);
      track.clips.push(
        makeClip(e, e.start, e.start, 'is-hide', `隐藏 ${e.tag}`, {
          minPx: 28,
          isMarker: true,
          trackId: track.id,
          title: `hide ${e.tag}${e.layer === 'ui' ? ' onlayer ui' : ''} · ${e.start.toFixed(1)}s`,
        }),
      );
    }
  });

  const orderedTracks = [...tracks.values()].sort((a, b) => {
    const aRank = a.layer === 'ui' ? 0 : 1;
    const bRank = b.layer === 'ui' ? 0 : 1;
    if (aRank !== bRank) return aRank - bRank;
    const aZ = a.zorderKnown ? a.zorder : a.layer === 'ui' ? 75 : 20;
    const bZ = b.zorderKnown ? b.zorder : b.layer === 'ui' ? 75 : 20;
    if (aZ !== bZ) return bZ - aZ;
    if (a.latestStart !== b.latestStart) return b.latestStart - a.latestStart;
    if (a.latestIndex !== b.latestIndex) return b.latestIndex - a.latestIndex;
    return a.tag.localeCompare(b.tag);
  });

  const visualClips: TimelineClip[] = [];
  const visualTracks: TimelineVisualTrack[] = [];
  let rowOffset = 0;
  for (const track of orderedTracks) {
    const packed = packExact(track.clips, rowOffset);
    visualClips.push(...packed.clips);
    visualTracks.push({
      id: track.id,
      kind: track.layer,
      label: `${track.layer === 'ui' ? 'UI' : '立绘'} · ${track.tag}`,
      zorder: track.zorderKnown ? track.zorder : track.layer === 'ui' ? 75 : 20,
      row: rowOffset,
      rows: packed.rows,
    });
    rowOffset += packed.rows;
  }

  // Background: a single bottom layer. The stage's initial background is a read-only
  // clip because it is a stage setting rather than a timeline event; later background
  // switches are events whose bars run until the next switch / stage end.
  const backgroundEvents = events
    .map((event, index) => ({ event, index }))
    .filter((item): item is { event: BackgroundEvent; index: number } => item.event.type === 'background')
    .sort((a, b) => (a.event.start !== b.event.start ? a.event.start - b.event.start : a.index - b.index));
  const backgroundClips: TimelineClip[] = [];
  const firstBackgroundStart = backgroundEvents[0]?.event.start ?? stageEnd;
  if (stage.backgroundAssetId) {
    const end = Math.min(stageEnd, firstBackgroundStart);
    if (end > 0.001) {
      const baseline: BackgroundEvent = {
        id: `__stage_background__:${stage.id}`,
        type: 'background',
        start: 0,
        duration: 0.5,
        assetId: stage.backgroundAssetId,
        transition: stage.transition,
      };
      const name = assetName(project, stage.backgroundAssetId);
      backgroundClips.push(
        makeClip(baseline, 0, end, 'is-bg', `背景 · ${name}`, {
          minPx: 34,
          derived: true,
          locked: true,
          trackId: 'background',
          title: `舞台主背景「${name}」· 0.0s → ${end.toFixed(1)}s · 这是舞台设置而不是时间轴事件；点击后到右侧「舞台设置」修改主背景`,
        }),
      );
    }
  }
  backgroundEvents.forEach(({ event }, index) => {
    const next = backgroundEvents[index + 1]?.event;
    const end = Math.max(event.start, next ? next.start : stageEnd);
    const name = assetName(project, event.assetId);
    const transition = event.transition && event.transition !== 'none' ? ` · 转场 ${event.transition}` : '';
    backgroundClips.push(
      makeClip(event, event.start, end, 'is-bg', `背景 · ${name}`, {
        minPx: 34,
        derived: true,
        trackId: 'background',
        title: `切换背景为「${name}」· ${event.start.toFixed(1)}s → ${end.toFixed(1)}s（下次背景切换 / 舞台结束）${transition} · 拖动改切换时间 / 双击跳到起点`,
      }),
    );
  });
  if (backgroundClips.length > 0) {
    const packed = packExact(backgroundClips, rowOffset);
    visualClips.push(...packed.clips);
    visualTracks.push({
      id: 'background',
      kind: 'background',
      label: '背景 / stage_bg',
      zorder: -100,
      row: rowOffset,
      rows: packed.rows,
    });
    rowOffset += packed.rows;
  }

  return {
    id: 'visual',
    label: '画面',
    tone: 'tone-visual',
    rows: Math.max(1, rowOffset),
    height: Math.max(1, rowOffset) * TL_ROW_HEIGHT + 8,
    clips: visualClips,
    tracks: visualTracks,
    hint: "画面按 Ren'Py 图层自上而下排列：UI 层 → master 立绘层（各自按 zorder 从高到低）→ 舞台主背景（最底层）。点击主背景片段可编辑舞台设置。",
  };
}

export function buildTimelineLanes(project: Project, stage: Stage, stageEnd: number, pps: number): TimelineLane[] {
  const events = stage.events;
  const lanes: TimelineLane[] = [];

  // 1. ADV 对白
  const dialogueClips = events
    .filter((e): e is Extract<StageEvent, { type: 'dialogue' }> => e.type === 'dialogue')
    .map((e) => {
      const p = project.characters.find((c) => c.id === e.characterId);
      return makeClip(e, e.start, e.start + e.duration, 'is-dialogue', eventTitle(e, project), {
        resizable: true,
        minDuration: 0.3,
        minPx: 36,
        title: `${p?.displayName ?? e.characterId} · ${e.start.toFixed(1)}s → ${(e.start + e.duration).toFixed(1)}s · 拖动移动 / 拖右缘改时长 / 双击跳到起点`,
      });
    });
  lanes.push(finalize('dialogue', '对白', 'tone-dialogue', dialogueClips));

  // 2. NVL 段落
  const nvlClips = events
    .filter((e): e is Extract<StageEvent, { type: 'nvl' }> => e.type === 'nvl')
    .map((e) => makeClip(e, e.start, e.start + e.duration, 'is-nvl', eventTitle(e, project), {
      resizable: true,
      minDuration: 0.5,
      minPx: 44,
      title: `${e.lines.length} 行 · ${e.start.toFixed(1)}s → ${(e.start + e.duration).toFixed(1)}s · 双击跳到起点`,
    }));
  lanes.push(finalize('nvl', 'NVL 段落', 'tone-nvl', nvlClips));

  // 3. 画面：按 Ren'Py 图层 / zorder 分层的立绘、UI 与舞台主背景
  lanes.push(buildVisualLane(project, stage, stageEnd));

  // 4. UI 套件切换点
  const uiSwitchClips = events
    .filter((e): e is Extract<StageEvent, { type: 'ui_switch' }> => e.type === 'ui_switch')
    .map((e) => {
      const target = project.uiSets.find((s) => s.id === e.uiSetId);
      const targetName = target?.name ?? '（套件缺失）';
      return makeClip(e, e.start, e.start, 'is-ui-switch', `UI → ${targetName}`, {
        minPx: 52,
        isMarker: true,
        title: `UI 切换点 → 「${targetName}」· ${e.start.toFixed(1)}s · 之后持续使用该 UI，直到下一个切换点`,
      });
    });
  lanes.push(finalize('ui-switch', 'UI 切换', 'tone-ui-switch', uiSwitchClips));

  // 5. 演出特效
  const fxClips = events
    .filter((e): e is Extract<StageEvent, { type: 'effect' }> => e.type === 'effect')
    .map((e) => makeClip(e, e.start, e.start + e.duration, `is-effect is-effect-${e.effect}`, eventTitle(e, project), {
      resizable: true,
      minDuration: e.effect === 'letterbox' ? 0.8 : 0.15,
      minPx: 34,
      title: `${eventTitle(e, project)} · ${e.start.toFixed(1)}s → ${(e.start + e.duration).toFixed(1)}s · 拖动移动 / 拖右缘改时长`,
    }));
  lanes.push(finalize('effect', '演出', 'tone-effect', fxClips));

  // 6. BGM
  const bgmEvents = events
    .filter((e): e is Extract<StageEvent, { type: 'audio' }> => e.type === 'audio' && e.channel === 'bgm')
    .sort((a, b) => a.start - b.start);
  const bgmClips: TimelineClip[] = [];
  bgmEvents.forEach((e, idx) => {
    if (e.action === 'play') {
      const next = bgmEvents.slice(idx + 1).find((x) => x.start > e.start);
      const end = next ? next.start : stageEnd;
      bgmClips.push(
        makeClip(e, e.start, end, 'is-bgm', `♪ ${assetName(project, e.assetId)}`, {
          minPx: 34,
          derived: true,
          title: `BGM「${assetName(project, e.assetId)}」· ${e.start.toFixed(1)}s 起 · 播放到 ${end.toFixed(1)}s（下次 BGM 事件 / 舞台结束）`,
        }),
      );
    } else {
      bgmClips.push(
        makeClip(e, e.start, e.start, 'is-bgm-stop', '停止 BGM', {
          minPx: 28,
          isMarker: true,
          title: `stop music · ${e.start.toFixed(1)}s`,
        }),
      );
    }
  });
  lanes.push(finalize('bgm', 'BGM', 'tone-bgm', bgmClips));

  // 7. SFX
  const sfxClips: TimelineClip[] = [];
  for (const e of events) {
    if (e.type === 'audio' && e.channel === 'sfx') {
      if (e.action === 'play') {
        sfxClips.push(
          makeClip(e, e.start, e.start + Math.max(e.duration, 0.1), 'is-sfx', `▶ ${assetName(project, e.assetId)}`, {
            resizable: true,
            minDuration: 0.2,
            minPx: 30,
            title: `音效「${assetName(project, e.assetId)}」· ${e.start.toFixed(1)}s · 音量 ${Math.round(e.volume * 100)}% · 拖动 / 改时长`,
          }),
        );
      } else {
        sfxClips.push(makeClip(e, e.start, e.start, 'is-sfx-stop', '停止音效', { minPx: 28, isMarker: true }));
      }
    }
  }
  lanes.push(finalize('sfx', '音效', 'tone-sfx', sfxClips));

  // 8. 分支选择
  const choiceClips = events
    .filter((e): e is Extract<StageEvent, { type: 'choice' }> => e.type === 'choice')
    .map((e) => makeClip(e, e.start, e.start + e.duration, 'is-choice', eventTitle(e, project), {
      resizable: true,
      minDuration: 0.5,
      minPx: 44,
      title: `${e.options.length} 个选项 · ${e.start.toFixed(1)}s → ${(e.start + e.duration).toFixed(1)}s · 双击跳到起点`,
    }));
  lanes.push(finalize('choice', '分支', 'tone-choice', choiceClips));

  // 9. 变量
  const varClips = events
    .filter((e): e is Extract<StageEvent, { type: 'variable' }> => e.type === 'variable')
    .map((e) => makeClip(e, e.start, e.start, 'is-var', eventTitle(e, project), {
      minPx: 44,
      isMarker: true,
      title: `变量操作 · ${eventTitle(e, project)} · ${e.start.toFixed(1)}s`,
    }));
  lanes.push(finalize('variable', '变量', 'tone-variable', varClips));

  return lanes;
}

/** 时间轴显示总长（秒），始终比实际事件末尾多留一点尾巴 */
export function timelineDisplayLength(stage: Stage): number {
  let end = Math.max(8, stage.duration);
  for (const e of stage.events) {
    if (e.type === 'sprite') end = Math.max(end, e.start + e.entranceDuration + 0.4);
    else end = Math.max(end, e.start + e.duration);
  }
  return Math.max(12, Math.ceil(end) + 2);
}

export function upcomingEventTitle(project: Project, e: StageEvent): string {
  return truncate(eventTitle(e, project), 24);
}

export type { SpriteEvent };
