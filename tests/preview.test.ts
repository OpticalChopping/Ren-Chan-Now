import { describe, expect, it } from 'vitest';
import { createSeedProject } from '../src/seed';
import { createEventForAsset, createEventOfType, makeUiSet } from '../src/lib/factories';
import {
  getPreviewState,
  nvlLineTiming,
  initialVars,
  applyVarAction,
  computeVarsAt,
  transitionDuration,
} from '../src/lib/preview';

describe('舞台预览引擎', () => {
  const project = createSeedProject();
  const classroom = project.stages[0];

  it('t=0 显示主背景与 BGM，无对白', () => {
    const s = getPreviewState(project, classroom, 0);
    expect(s.background.assetId).toBe('bg-classroom');
    expect(s.bgm?.event.id).toBe('evt-c-bgm');
    expect(s.bgm?.asset?.name).toBe('放学后');
    expect(s.elements.some((e) => e.event.tag === 'ui_chapter_card')).toBe(false);
    const atHalf = getPreviewState(project, classroom, 0.6);
    expect(atHalf.elements.some((e) => e.event.tag === 'ui_chapter_card')).toBe(true);
    expect(s.dialogue).toBeUndefined();
  });

  it('立绘入场插值与稳定位置', () => {
    // Akari 5.2s 开始从左滑入，0.7s 完成，目标 x=0.69
    const entering = getPreviewState(project, classroom, 5.45);
    const akari = entering.elements.find((e) => e.event.tag === 'sprite_akari')!;
    expect(akari).toBeTruthy();
    expect(akari.progress).toBeGreaterThan(0);
    expect(akari.progress).toBeLessThan(1);
    expect(akari.x).toBeLessThan(0.69);
    expect(akari.opacity).toBeLessThan(1);
    const settled = getPreviewState(project, classroom, 6.6);
    const akari2 = settled.elements.find((e) => e.event.tag === 'sprite_akari')!;
    expect(akari2.x).toBeCloseTo(0.69, 5);
    expect(akari2.opacity).toBeCloseTo(1, 5);
    expect(akari2.progress).toBe(1);
  });

  it('ADV 对白只在时间窗内显示', () => {
    expect(getPreviewState(project, classroom, 1.4).dialogue?.event.characterId).toBe('narrator');
    expect(getPreviewState(project, classroom, 3.25).dialogue?.event.id).toBe('evt-c-d2');
    expect(getPreviewState(project, classroom, 5.0).dialogue).toBeUndefined();
    // NVL 窗口内隐藏 ADV
    const nvl = getPreviewState(project, classroom, 15.5);
    expect(nvl.nvl?.event.id).toBe('evt-c-nvl');
    expect(nvl.dialogue).toBeUndefined();
  });

  it('NVL 行逐行显现', () => {
    const nvlEvent = classroom.events.find((e) => e.id === 'evt-c-nvl')!;
    if (nvlEvent.type !== 'nvl') throw new Error('fixture');
    expect(nvlLineTiming(nvlEvent, 0.1).visibleCount).toBe(0);
    const timing = nvlLineTiming(nvlEvent, 3.2);
    expect(timing.visibleCount).toBe(2);
    expect(nvlLineTiming(nvlEvent, nvlEvent.duration - 0.1).visibleCount).toBe(3);
  });

  it('选项起点出现、NVL 消失；点击选项前的变量快照正确', () => {
    const choiceState = getPreviewState(project, classroom, 24);
    expect(choiceState.choice?.event.id).toBe('evt-c-choice');
    expect(choiceState.choice?.event.options.length).toBe(2);
    expect(choiceState.variables.courage).toBe(2);
    expect(choiceState.variables.route_akari).toBe(false);
    // 在 NVL 期间，变量快照尚未应用 22.3s 的 courage 事件
    expect(getPreviewState(project, classroom, 15.5).variables.courage).toBe(1);
  });

  it('BGM 切换与停止事件推导', () => {
    const rain = project.stages[2];
    expect(getPreviewState(project, rain, 0.2).bgm?.event.id).toBe('evt-s-bgm');
    const p2 = createSeedProject();
    p2.stages[0].events.push({ id: 'stop-bgm', type: 'audio', channel: 'bgm', action: 'stop', start: 5, duration: 1, volume: 0.5, fadeIn: 0, fadeOut: 1, loop: false });
    const stopped = getPreviewState(p2, p2.stages[0], 5.2);
    expect(stopped.bgm).toBeUndefined();
  });

  it('SFX 只在窗口内活动；特效有相位；镜头特效叠加计算', () => {
    const s = getPreviewState(project, classroom, 12.5);
    expect(s.sfx.some((x) => x.event.id === 'evt-c-heartbeat')).toBe(true);
    expect(getPreviewState(project, classroom, 14.5).sfx.length).toBe(0);
    const rooftop = project.stages[1];
    const fx = getPreviewState(project, rooftop, 11.0).effects.find((f) => f.event.effect === 'zoom');
    expect(fx).toBeTruthy();
    expect(fx!.phase).toBeGreaterThan(0);
    expect(fx!.phase).toBeLessThan(1);
  });

  it('背景切换在转场期间提供前一张背景', () => {
    const p = createSeedProject();
    p.stages[0].events.push({ id: 'bg-change', type: 'background', assetId: 'bg-rooftop', start: 6, duration: 0.5, transition: 'dissolve' });
    const during = getPreviewState(p, p.stages[0], 6.25);
    expect(during.background.assetId).toBe('bg-rooftop');
    expect(during.background.previousAssetId).toBe('bg-classroom');
    expect(during.background.transitioning).toBe(true);
    expect(during.background.progress).toBeCloseTo(0.5, 5);
    const after = getPreviewState(p, p.stages[0], 7.0);
    expect(after.background.transitioning).toBe(false);
    expect(transitionDuration('fade')).toBe(1);
  });

  it('变量基础状态与事件叠加可用于分支模拟', () => {
    const base = initialVars(project);
    expect(base.affection_akari).toBe(3);
    const afterChoice = applyVarAction(project, base, 'v-aff-akari', 'add', 2);
    expect(afterChoice.affection_akari).toBe(5);
    const afterSet = applyVarAction(project, afterChoice, 'v-route-akari', 'set', true);
    expect(afterSet.route_akari).toBe(true);
    const withEvent = computeVarsAt(project, classroom, 24, afterSet);
    expect(withEvent.courage).toBe(2);
    expect(withEvent.route_akari).toBe(true);
  });

  it('默认 UI 持续生效；UI 切换点之后改用目标套件并持续，直到下一个切换点', () => {
    const p = createSeedProject();
    const second = makeUiSet(p, 'UI二号');
    p.uiSets.push(second);
    p.stages[0].events.push(
      { id: 'ui-switch-1', type: 'ui_switch', start: 3, duration: 0.4, uiSetId: second.id },
      { id: 'ui-switch-2', type: 'ui_switch', start: 8, duration: 0.4, uiSetId: p.uiSets[0].id },
    );
    expect(getPreviewState(p, p.stages[0], 0).activeUiSetId).toBe(p.uiSets[0].id);
    expect(getPreviewState(p, p.stages[0], 2.99).activeUiSetId).toBe(p.uiSets[0].id);
    expect(getPreviewState(p, p.stages[0], 3).activeUiSetId).toBe(second.id);
    expect(getPreviewState(p, p.stages[0], 7.9).activeUiSetId).toBe(second.id);
    expect(getPreviewState(p, p.stages[0], 8).activeUiSetId).toBe(p.uiSets[0].id);
  });

  it('预览基底可跨舞台沿用当前 UI 套件（模拟选项跳转后的持久状态）', () => {
    const p = createSeedProject();
    const second = makeUiSet(p, 'UI二号');
    p.uiSets.push(second);
    // 没有切换点的另一个舞台沿用基底中的 UI二号，而不是退回默认 UI。
    expect(getPreviewState(p, p.stages[1], 0, null, second.id).activeUiSetId).toBe(second.id);
    // 非法 / 缺失基底回退第一套 UI。
    expect(getPreviewState(p, p.stages[1], 0, null, 'missing-set').activeUiSetId).toBe(p.uiSets[0].id);
  });

  it('素材默认位置用于新事件；显式拖放覆盖默认，单个事件预设可切换', () => {
    const p = createSeedProject();
    const stage = p.stages[0];
    const asset = p.assets.find((a) => a.id === 'sprite-akari-smile')!;
    asset.defaultX = 0.31;
    asset.defaultY = 0.44;
    const created = createEventForAsset(p, stage, asset, 2.0);
    expect(created.event.type).toBe('sprite');
    if (created.event.type !== 'sprite') throw new Error('fixture');
    expect(created.event.x).toBeCloseTo(0.31, 5);
    expect(created.event.y).toBeCloseTo(0.44, 5);
    expect(created.event.positionPreset).toBeNull();

    asset.positionPreset = 'left';
    const preset = createEventForAsset(p, stage, asset, 3.0);
    expect(preset.event.type).toBe('sprite');
    if (preset.event.type !== 'sprite') throw new Error('fixture');
    expect(preset.event.positionPreset).toBe('left');

    const dropped = createEventForAsset(p, stage, asset, 4.0, { x: 0.2, y: 0.3 });
    expect(dropped.event.type).toBe('sprite');
    if (dropped.event.type !== 'sprite') throw new Error('fixture');
    expect(dropped.event.positionPreset).toBeNull();
    expect(dropped.event.x).toBeCloseTo(0.2, 5);
    expect(dropped.event.y).toBeCloseTo(0.3, 5);

    // 时间轴「立绘」工具入口同样读取第一个立绘素材的默认位置 / 预设。
    const toolbarProject = createSeedProject();
    const firstSprite = toolbarProject.assets.find((a) => a.kind === 'sprite')!;
    firstSprite.defaultX = 0.37;
    firstSprite.defaultY = 0.61;
    const toolbarEvent = createEventOfType(toolbarProject, toolbarProject.stages[0], 'sprite', 2.0).event;
    expect(toolbarEvent.type).toBe('sprite');
    if (toolbarEvent.type === 'sprite') {
      expect(toolbarEvent.x).toBeCloseTo(0.37, 5);
      expect(toolbarEvent.y).toBeCloseTo(0.61, 5);
      expect(toolbarEvent.positionPreset).toBeNull();
    }
    firstSprite.positionPreset = 'left';
    const toolbarPreset = createEventOfType(toolbarProject, toolbarProject.stages[0], 'sprite', 2.0).event;
    expect(toolbarPreset.type === 'sprite' ? toolbarPreset.positionPreset : undefined).toBe('left');
  });

  it('事件预设按 Ren\'Py 内建 left / center / right 计算预览中心（底部对齐）', () => {
    const p = createSeedProject();
    const st = p.stages[1];
    const sprite = st.events.find((e) => e.type === 'sprite' && e.layer === 'sprite')!;
    if (sprite.type !== 'sprite') throw new Error('fixture');
    sprite.entrance = 'none';
    sprite.scale = 0.5;
    sprite.positionPreset = 'left';
    const left = getPreviewState(p, st, 2.0).elements.find((e) => e.event.id === sprite.id)!;
    expect(left.positionPreset).toBe('left');
    expect(left.baseX).toBeCloseTo(800 * 0.5 / 2 / 1920, 6);
    expect(left.baseY).toBeCloseTo(1 - 1200 * 0.5 / 2 / 1080, 6);
    expect(left.x).toBeCloseTo(left.baseX, 6);

    sprite.positionPreset = 'center';
    const center = getPreviewState(p, st, 2.0).elements.find((e) => e.event.id === sprite.id)!;
    expect(center.baseX).toBeCloseTo(0.5, 6);
    expect(center.baseY).toBeCloseTo(1 - 1200 * 0.5 / 2 / 1080, 6);

    sprite.positionPreset = 'right';
    const right = getPreviewState(p, st, 2.0).elements.find((e) => e.event.id === sprite.id)!;
    expect(right.baseX).toBeCloseTo(1 - 800 * 0.5 / 2 / 1920, 6);
    expect(right.baseY).toBeCloseTo(1 - 1200 * 0.5 / 2 / 1080, 6);
  });
});
