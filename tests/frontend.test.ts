import { describe, expect, it } from 'vitest';
import { createBlankProject, createSeedProject } from '../src/seed';
import {
  compileProject,
  getEffectiveScriptFiles,
  getGeneratedFrontendAssets,
} from '../src/lib/compiler';
import { makeFeature, makeMenuButton, makeUiButton, makeUiSet } from '../src/lib/factories';
import { MENU_KIND_ORDER, menuSetScreenName } from '../src/lib/frontend';
import { buttonSvgAssetPath } from '../src/lib/ui';
import { validateProject } from '../src/lib/validator';
import { sanitizeImportedProject } from '../src/store';

describe('开场 Logo、菜单与多套 UI', () => {
  it('演示工程与空白工程都带默认 UI 套件，开场可独立启用', () => {
    const demo = createSeedProject();
    expect(demo.uiSets).toHaveLength(1);
    expect(demo.uiSets[0].slug).toBe('default');
    expect(demo.uiSets[0].name).toBe('默认 UI');
    expect(MENU_KIND_ORDER.every((kind) => demo.uiSets[0].menus[kind].buttons.length > 0)).toBe(true);
    expect(demo.uiSets[0].menus.main.title).toBe('雨停之后');
    expect(demo.uiButtons[0].uiSetId).toBe('uiset-default');
    expect(demo.opening.logos).toHaveLength(1);
    expect(demo.opening.logos[0].title).toBe('StageLab');

    const blank = createBlankProject('空白测试');
    expect(blank.uiSets[0].menus.main.title).toBe('空白测试');
    expect(blank.opening.logos).toEqual([]);
    const issues = validateProject(blank);
    expect(
      issues.filter((i) => i.code !== 'stage-background' && (i.severity === 'warning' || i.severity === 'error')),
    ).toEqual([]);
    expect(issues.some((i) => i.code === 'stage-background')).toBe(true);
  });

  it('生成 stage_frontend.rpy：开场 splashscreen、四类菜单与入口 dispatcher', () => {
    const p = createSeedProject();
    const compiled = compileProject(p);
    expect(compiled.order).toContain('stage_frontend.rpy');
    expect(getEffectiveScriptFiles(p).some((f) => f.name === 'stage_frontend.rpy' && f.generated)).toBe(true);

    const front = compiled.files['stage_frontend.rpy'];
    expect(front).toContain('label splashscreen:');
    expect(front).toContain('screen stagelab_splash_logo_1():');
    expect(front).toContain('show screen stagelab_splash_logo_1 with Dissolve(0.5)');
    expect(front).toContain('$ renpy.pause(2.4)');
    expect(front).toContain('hide screen stagelab_splash_logo_1 with Dissolve(0.5)');

    for (const kind of MENU_KIND_ORDER) {
      expect(front).toContain(`screen ${menuSetScreenName('default', kind)}():`);
    }
    expect(front).toContain('screen main_menu():');
    expect(front).toContain('    tag menu');
    expect(front).toContain('use stagelab_menu_main_default');
    expect(front).toContain('screen stagelab_menu_settings():');
    expect(front).toContain('screen stagelab_menu_ingame():');
    expect(front).toContain('screen stagelab_menu_pause():');
    expect(front).toContain('    modal True');
    expect(front).toContain('    zorder 220');
    expect(front).toContain('    key "game_menu" action Hide("stagelab_menu_settings")');
    expect(front).toContain('    key "game_menu" action Hide("stagelab_menu_pause")');
    expect(front).toContain('    zorder 230');
    expect(front).toContain('Preference("display", "window")');
    expect(front).toContain('action Hide("stagelab_menu_settings")');
    expect(front).toContain('action Show("stagelab_menu_settings")');
    expect(front).toContain('action ShowMenu("load")');
    expect(front).toContain('action Quit(confirm=True)');
    expect(front).toContain('text "雨停之后"');
    expect(front).toContain('background Frame("ui/generated/stagelab_button_');

    const assets = getGeneratedFrontendAssets(p);
    const paths = new Set(assets.map((a) => a.path));
    for (const kind of MENU_KIND_ORDER) {
      for (const button of p.uiSets[0].menus[kind].buttons) {
        expect(paths.has(buttonSvgAssetPath(button, 'idle'))).toBe(true);
        expect(paths.has(buttonSvgAssetPath(button, 'hover'))).toBe(true);
      }
    }
    expect(assets.some((a) => a.content.includes('fill="#'))).toBe(true);
  });

  it('关闭跳过时使用 hard pause，无淡入淡出与图片时按配置生成', () => {
    const p = createSeedProject();
    const logo = p.opening.logos[0];
    logo.allowSkip = false;
    logo.fade = 0;
    const image = p.assets.find((a) => a.kind === 'ui' || a.kind === 'sprite');
    expect(image).toBeTruthy();
    logo.imageAssetId = image!.id;
    const front = compileProject(p).files['stage_frontend.rpy'];
    expect(front).toContain('$ renpy.pause(2.4, hard=True)');
    expect(front).not.toContain('with Dissolve');
    expect(front).toContain(`add "${image!.fileName}" xalign 0.5 yalign 0.38`);
    expect(front).not.toContain('点击继续');

    p.opening.logos = [];
    const empty = compileProject(p).files['stage_frontend.rpy'];
    expect(empty).not.toContain('label splashscreen:');
    expect(empty).not.toContain('stagelab_splash_logo_');
    // 没有开场时，菜单仍然存在。
    expect(empty).toContain('screen main_menu():');
  });

  it('多套 UI 按条件分发菜单，并给舞台按钮生成独立 screen 与舞台级分发器', () => {
    const p = createSeedProject();
    const dlc = makeUiSet(p, '夜篇 DLC');
    dlc.condition = 'route_akari';
    p.uiSets.push(dlc);
    const feature = p.features[0];
    const extra = makeUiButton(p, feature, p.stages[0].id, dlc.id);
    extra.label = '夜篇成就';
    p.uiButtons.push(extra);

    const compiled = compileProject(p);
    const front = compiled.files['stage_frontend.rpy'];
    expect(front).toContain(`screen ${menuSetScreenName('set_2', 'main')}():`);
    expect(front).toContain('if route_akari:');
    expect(front).toContain('use stagelab_menu_main_set_2');
    expect(front).toContain('use stagelab_menu_main_default');
    expect(front).toContain('if route_akari:');
    expect(front).toContain('use stagelab_menu_settings_set_2');
    expect(front).toContain('use stagelab_menu_pause_default');

    const ui = compiled.files['stage_ui.rpy'];
    expect(ui).toContain('screen stagelab_ui_default_stage_classroom_dusk():');
    expect(ui).toContain('screen stagelab_ui_set_2_stage_classroom_dusk():');
    expect(ui).toContain('screen stagelab_ui_stage_classroom_dusk():');
    expect(ui).toContain('if route_akari:');
    expect(ui).toContain('use stagelab_ui_set_2_stage_classroom_dusk');
    expect(ui).toContain('else:');
    expect(ui).toContain('use stagelab_ui_default_stage_classroom_dusk');
    expect(ui).toContain('text "夜篇成就"');

    const script = compiled.files['script.rpy'];
    expect(script).toContain('show screen stagelab_ui_stage_classroom_dusk');
    expect((script.match(/show screen stagelab_ui_/g) || []).length).toBe(1);
    // 未在另一套件里配置按钮的舞台继续保持旧命名（不生成多余分发器）。
    expect(ui).not.toContain('screen stagelab_ui_stage_rooftop_night():');
  });

  it('时间轴 UI 切换优先于备用条件：默认从第一套开始，套件无需条件也可被切换', () => {
    const p = createSeedProject();
    const second = makeUiSet(p, 'UI二号');
    p.uiSets.push(second); // condition 留空：仍应可通过时间轴切换使用
    const extra = makeUiButton(p, p.features[0], p.stages[0].id, second.id);
    extra.label = '二号按钮';
    p.uiButtons.push(extra);

    const compiled = compileProject(p);
    const ui = compiled.files['stage_ui.rpy'];
    expect(ui).toContain('default stagelab_active_ui_set = ""');
    expect(ui).toContain('if stagelab_active_ui_set:');
    expect(ui).toContain('if stagelab_active_ui_set == "default":');
    expect(ui).toContain('elif stagelab_active_ui_set == "set_2":');
    expect(ui).toContain('use stagelab_ui_set_2_stage_classroom_dusk');
    expect(ui).toContain('use stagelab_ui_default_stage_classroom_dusk');
    expect(ui).not.toContain('elif route_akari:');

    const front = compiled.files['stage_frontend.rpy'];
    expect(front).toContain('if stagelab_active_ui_set:');
    expect(front).toContain('if stagelab_active_ui_set == "set_2":');
    expect(front).toContain('use stagelab_menu_main_set_2');
    expect(front).toContain('use stagelab_menu_pause_set_2');
    expect(front).toContain('use stagelab_menu_main_default');
    expect(front).not.toContain('elif route_akari:');

    const script = compiled.files['script.rpy'];
    expect(script).toContain('$ stagelab_active_ui_set = "default"');
    // 只在 label start 初始化默认 UI；舞台切换 / 后续流程不重置活动 UI。
    expect((script.match(/\$ stagelab_active_ui_set = "default"/g) || []).length).toBe(1);
  });

  it('菜单按钮动作正确组合 Hide / ShowMenu / 自定义目标', () => {
    const p = createSeedProject();
    const main = p.uiSets[0].menus.main;
    const custom = makeMenuButton('main', p, main);
    custom.label = '我的画面';
    custom.action = 'custom_screen';
    custom.target = 'my_screen';
    main.buttons.push(custom);
    const closeMain = makeMenuButton('main', p, main);
    closeMain.label = '不应生成';
    closeMain.action = 'close_menu';
    main.buttons.push(closeMain);

    const ingame = p.uiSets[0].menus.ingame;
    const save = makeMenuButton('ingame', p, ingame);
    save.label = '快速保存';
    save.action = 'save';
    ingame.buttons.push(save);

    const open = makeMenuButton('pause', p, p.uiSets[0].menus.pause);
    open.label = '打开设置';
    open.action = 'open_settings';
    p.uiSets[0].menus.pause.buttons.push(open);

    const feature = makeFeature(p, 'settings_menu');
    p.features.push(feature);
    const withFeature = makeMenuButton('ingame', p, ingame);
    withFeature.label = '设置入口';
    withFeature.action = 'feature';
    withFeature.featureId = feature.id;
    ingame.buttons.push(withFeature);

    const front = compileProject(p).files['stage_frontend.rpy'];
    expect(front).toContain('action Show("my_screen")');
    expect(front).not.toContain('不应生成');
    expect(front).toContain('action [Hide("stagelab_menu_ingame"), ShowMenu("save")]');
    expect(front).toContain('action Show("stagelab_menu_settings")');
    expect(front).toContain('action [Hide("stagelab_menu_pause"), Show("stagelab_menu_settings")]');
  });

  it('新增的设置 / 进行中 / 暂停菜单入口功能由舞台按钮打开', () => {
    const p = createSeedProject();
    const stageId = p.stages[0].id;
    for (const kind of ['settings_menu', 'ingame_menu', 'pause_menu'] as const) {
      const feature = makeFeature(p, kind);
      p.features.push(feature);
      const button = makeUiButton(p, feature, stageId);
      button.label = feature.name;
      p.uiButtons.push(button);
    }
    const ui = compileProject(p).files['stage_ui.rpy'];
    expect(ui).toContain('action Show("stagelab_menu_settings")');
    expect(ui).toContain('action Show("stagelab_menu_ingame")');
    expect(ui).toContain('action Show("stagelab_menu_pause")');
    const issues = validateProject(p);
    expect(issues.filter((i) => i.severity === 'error' || i.severity === 'warning')).toEqual([]);
  });

  it('条件与菜单按钮校验给出行之有效的错误 / 警告', () => {
    const p = createSeedProject();
    const dlc = makeUiSet(p);
    p.uiSets.push(dlc);
    let issues = validateProject(p);
    // 没有条件不再算警告：非默认套件可通过时间轴「UI切换」点启用。
    expect(issues.some((i) => i.code === 'ui-set-condition')).toBe(false);
    dlc.condition = 'route_akari and';
    issues = validateProject(p);
    expect(issues.some((i) => i.code === 'ui-set-condition-syntax' && i.severity === 'error')).toBe(true);

    dlc.condition = 'route_akari';
    const button = makeMenuButton('settings', p, dlc.menus.settings);
    button.label = '坏按钮';
    button.action = 'custom_jump';
    button.target = '123 bad';
    dlc.menus.settings.buttons.push(button);
    issues = validateProject(p);
    expect(issues.some((i) => i.code === 'menu-button-target' && i.severity === 'error')).toBe(true);
  });

  it('旧工程导入时为每套 UI 补齐对话 / NVL 配置，并保留工程级开关', () => {
    const raw = structuredClone(createSeedProject()) as unknown as Record<string, unknown>;
    delete raw.dialogueUi;
    const rawSets = raw.uiSets as Array<Record<string, unknown>>;
    delete rawSets[0].dialogue;
    delete rawSets[0].nvl;
    // importProjectObject 的纯清洗步骤：旧 JSON 不应因缺少新字段而失败。
    const out = sanitizeImportedProject(raw);
    expect(out.dialogueUi.enabled).toBe(false);
    expect(out.uiSets[0].dialogue.window.width).toBe(1400);
    expect(out.uiSets[0].dialogue.namebox.enabled).toBe(true);
    expect(out.uiSets[0].dialogue.buttons).toHaveLength(6);
    expect(out.uiSets[0].nvl.buttons).toHaveLength(6);
    expect(out.uiSets[0].nvl.lineSpacing).toBe(12);

    raw.dialogueUi = { enabled: true };
    expect(sanitizeImportedProject(raw).dialogueUi.enabled).toBe(true);
  });

  it('导入时清洗素材摆放字段：保留合法预设 / 默认坐标并夹紧，非法预设回退', () => {
    const raw = structuredClone(createSeedProject()) as unknown as {
      assets: Array<Record<string, unknown>>;
      stages: Array<{ events: Array<Record<string, unknown>> }>;
    };
    const spriteAsset = raw.assets.find((a) => a.id === 'sprite-akari-smile')!;
    spriteAsset.positionPreset = 'left';
    spriteAsset.defaultX = 0.31;
    spriteAsset.defaultY = 0.44;
    const backgroundAsset = raw.assets.find((a) => a.id === 'bg-classroom')!;
    backgroundAsset.positionPreset = 'not-a-preset';
    backgroundAsset.defaultX = 99;
    const spriteEvent = raw.stages[0].events.find((e) => e.type === 'sprite')!;
    spriteEvent.positionPreset = 'right';
    raw.stages[0].events.push({ ...spriteEvent, id: 'bad-preset', tag: 'bad_preset', positionPreset: 'top' });

    const out = sanitizeImportedProject(raw);
    const outSprite = out.assets.find((a) => a.id === 'sprite-akari-smile')!;
    expect(outSprite.positionPreset).toBe('left');
    expect(outSprite.defaultX).toBe(0.31);
    expect(outSprite.defaultY).toBe(0.44);
    const bg = out.assets.find((a) => a.id === 'bg-classroom')!;
    expect(bg.positionPreset).toBeNull();
    expect(bg.defaultX).toBe(1.2);
    expect(bg.defaultY).toBeUndefined();
    const keptEvent = out.stages[0].events.find((e) => e.id === spriteEvent.id)!;
    const badEvent = out.stages[0].events.find((e) => e.id === 'bad-preset')!;
    expect(keptEvent.type === 'sprite' ? keptEvent.positionPreset : undefined).toBe('right');
    expect(badEvent.type === 'sprite' ? badEvent.positionPreset : undefined).toBeNull();
  });
});
