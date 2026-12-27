import { describe, expect, it } from 'vitest';
import { createSeedProject } from '../src/seed';
import { buildTimelineLanes, timelineDisplayLength, TL_ROW_HEIGHT } from '../src/lib/lanes';
import { computeStageLength } from '../src/lib/compiler';
import { makeUiSet } from '../src/lib/factories';

describe('时间轴轨道', () => {
  const project = createSeedProject();
  const stage = project.stages[0];
  const pps = 24;
  const lanes = buildTimelineLanes(project, stage, computeStageLength(stage), pps);

  it('固定生成 9 条轨道', () => {
    expect(lanes.map((l) => l.id)).toEqual(['dialogue', 'nvl', 'visual', 'ui-switch', 'effect', 'bgm', 'sfx', 'choice', 'variable']);
    expect(lanes.every((l) => l.height >= TL_ROW_HEIGHT + 8 - 1)).toBe(true);
  });

  it('立绘跨度自动延伸到舞台结束', () => {
    const visual = lanes.find((l) => l.id === 'visual')!;
    const akari = visual.clips.find((c) => c.event.type === 'sprite' && c.event.tag === 'sprite_akari')!;
    expect(akari.derived).toBe(true);
    expect(akari.start).toBe(5.2);
    expect(akari.end).toBeCloseTo(computeStageLength(stage), 3);
    expect(akari.resizable).toBe(false);
  });

  it('NVL / 对白 / 分支可调整时长', () => {
    const nvl = lanes.find((l) => l.id === 'nvl')!.clips[0];
    expect(nvl.resizable).toBe(true);
    expect(nvl.end - nvl.start).toBeCloseTo(8.2, 5);
    const dialogue = lanes.find((l) => l.id === 'dialogue')!.clips[0];
    expect(dialogue.resizable).toBe(true);
    const choice = lanes.find((l) => l.id === 'choice')!.clips[0];
    expect(choice.resizable).toBe(true);
    expect(choice.start).toBe(23);
  });

  it('BGM 持续跨度被下一个 BGM 事件或舞台结束截断', () => {
    const bgm = lanes.find((l) => l.id === 'bgm')!.clips[0];
    expect(bgm.end).toBeCloseTo(computeStageLength(stage), 3);
    const p = createSeedProject();
    p.stages[0].events.push({ id: 'bgm-2', type: 'audio', channel: 'bgm', action: 'play', assetId: 'bgm-night-rain', start: 10, duration: 4, volume: 0.6, fadeIn: 1, fadeOut: 1, loop: true });
    const l2 = buildTimelineLanes(p, p.stages[0], computeStageLength(p.stages[0]), pps).find((l) => l.id === 'bgm')!;
    const first = l2.clips.find((c) => c.key === 'evt-c-bgm')!;
    expect(first.end).toBe(10);
  });

  it('重叠的轨道内容分配到子行', () => {
    const p = createSeedProject();
    p.stages[0].events.push(
      { id: 'sfx-a', type: 'audio', channel: 'sfx', action: 'play', assetId: 'sfx-chime', start: 1, duration: 2.4, volume: 0.5, fadeIn: 0, fadeOut: 0, loop: false },
      { id: 'sfx-b', type: 'audio', channel: 'sfx', action: 'play', assetId: 'sfx-thunder', start: 2, duration: 3.4, volume: 0.5, fadeIn: 0, fadeOut: 0, loop: false },
    );
    const sfx = buildTimelineLanes(p, p.stages[0], computeStageLength(p.stages[0]), pps).find((l) => l.id === 'sfx')!;
    expect(sfx.rows).toBeGreaterThanOrEqual(2);
    expect(new Set(sfx.clips.map((c) => c.row)).size).toBe(2);
  });

  it('显示长度比实际长度多出尾巴且不少于 12s', () => {
    expect(timelineDisplayLength(stage)).toBeGreaterThanOrEqual(12);
    expect(timelineDisplayLength(stage)).toBeGreaterThan(computeStageLength(stage));
  });

  it('背景 / 隐藏 / 变量作为标记显示', () => {
    const visual = lanes.find((l) => l.id === 'visual')!.clips;
    expect(visual.some((c) => c.kind === 'is-hide' && c.isMarker)).toBe(true);
    const variable = lanes.find((l) => l.id === 'variable')!.clips;
    expect(variable.length).toBe(1);
    expect(variable[0].kind).toBe('is-var');
    expect(variable[0].minPx).toBeGreaterThan(30);
  });

  it('UI 切换点显示在 UI 切换轨道并标明目标套件', () => {
    const p = createSeedProject();
    const second = makeUiSet(p, 'UI二号');
    p.uiSets.push(second);
    p.stages[0].events.push({ id: 'ui-switch-1', type: 'ui_switch', start: 4, duration: 0.4, uiSetId: second.id });
    const lane = buildTimelineLanes(p, p.stages[0], computeStageLength(p.stages[0]), pps).find((l) => l.id === 'ui-switch')!;
    expect(lane.clips).toHaveLength(1);
    expect(lane.clips[0].isMarker).toBe(true);
    expect(lane.clips[0].kind).toBe('is-ui-switch');
    expect(lane.clips[0].label).toContain('UI二号');
    expect(lane.clips[0].start).toBe(4);
    expect(lane.clips[0].end).toBe(4);
  });
});
