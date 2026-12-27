/* 将舞台事件排布成类似 Premiere 的多轨时间轴：对白 / NVL / 画面 / 演出 / BGM / 音效 / 分支 / 变量。 */
import type { Project, Stage, StageEvent, SpriteEvent } from '../types';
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
}

export interface TimelineLane {
  id: string;
  label: string;
  tone: string;
  rows: number;
  height: number;
  clips: TimelineClip[];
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

  // 3. 画面：立绘 / UI / 隐藏 / 背景切换
  const visualClips: TimelineClip[] = [];
  for (const e of events) {
    if (e.type === 'sprite') {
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
      visualClips.push(
        makeClip(e, e.start, end, kind, `${e.layer === 'ui' ? 'UI' : '立绘'} · ${assetName(project, e.assetId)}`, {
          minPx: 30,
          derived: true,
          title: `${e.tag} · 显示到 ${end.toFixed(1)}s（由 hide / 同 tag 替换 / 舞台结束推导）· 拖动改起点`,
        }),
      );
    } else if (e.type === 'hide') {
      visualClips.push(makeClip(e, e.start, e.start, 'is-hide', `隐藏 ${e.tag}`, {
        minPx: 28,
        isMarker: true,
        title: `hide ${e.tag}${e.layer === 'ui' ? ' onlayer ui' : ''} · ${e.start.toFixed(1)}s`,
      }));
    } else if (e.type === 'background') {
      visualClips.push(makeClip(e, e.start, e.start + 0.25, 'is-bg', `背景 · ${assetName(project, e.assetId)}`, {
        minPx: 34,
        isMarker: true,
        title: `切换背景为「${assetName(project, e.assetId)}」· ${e.start.toFixed(1)}s`,
      }));
    }
  }
  lanes.push(finalize('visual', '画面', 'tone-visual', visualClips));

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
