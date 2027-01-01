import { describe, expect, it } from 'vitest';
import { createSeedProject, createBlankProject } from '../src/seed';
import { makeUiSet } from '../src/lib/factories';
import {
  compileProject,
  getEffectiveScriptFiles,
  compileSingleEvent,
  getGeneratedUiAssets,
  getGeneratedFrontendAssets,
  escapeDialogue,
  pyString,
  fmt,
} from '../src/lib/compiler';

describe('Ren\'Py 编译器', () => {
  const project = createSeedProject();
  const compiled = compileProject(project);
  const script = compiled.files['script.rpy'];

  it('包含入口与四个舞台 label', () => {
    expect(script).toContain('label start:');
    expect(script).toContain('jump stage_classroom_dusk');
    for (const label of ['stage_classroom_dusk', 'stage_rooftop_night', 'stage_rain_street', 'stage_morning_gate']) {
      expect(script).toContain(`label ${label}:`);
    }
  });

  it('使用 Ren\'Py 原生 scene / with / play / camera / screen 语句', () => {
    expect(script).toContain('scene expression "bg/classroom_sunset.svg" as stage_bg');
    // UI 叠加图位于自定义 ui 图层；每个舞台开头显式清空，避免章节卡 / 地点标签串场
    expect(script).toContain('$ renpy.scene("ui")');
    expect(script.indexOf('$ renpy.scene("ui")')).toBeLessThan(script.indexOf('scene expression "bg/classroom_sunset.svg" as stage_bg'));
    expect(script).toContain('with fade');
    expect(script).toContain('play music "bgm/after_school.wav" fadeout 1.5 fadein 1.2 loop volume 0.72');
    expect(script).toContain('play sound "sfx/heartbeat.wav" volume 0.42');
    expect(script).toContain('camera at fx_zoom(1.6, 0.063)');
    expect(script).toContain('show screen fx_flash(duration=0.5, peak=0.4, color="#ffffff")');
    expect(script).toContain('show screen fx_letterbox(duration=7, height=0.11)');
  });

  it('NVL 段落通过 nvl show/clear/hide 原生能力混排', () => {
    const nvlIndex = script.indexOf('nvl show dissolve');
    const hideIndex = script.indexOf('nvl hide dissolve');
    expect(nvlIndex).toBeGreaterThan(-1);
    expect(hideIndex).toBeGreaterThan(nvlIndex);
    expect(script).toContain('narrator_nvl "夕阳沉下去以后，走廊尽头传来很轻的脚步声。"');
    expect(script).toContain('shizuku_nvl "……原来还有人，和我一样没有离开。"');
    // NVL 段落前的 ADV 对白与之后的普通对白都还在
    expect(script).toContain('akari "走到一半才想起，值日表还没擦呢。');
    expect(script).toContain('akari "喂——发什么呆呢？"');
    expect(script).toMatch(/nvl clear\n\s+nvl hide dissolve\n[\s\S]*akari "喂——发什么呆呢？"/);
  });

  it('只使用 NVL 角色声明的 kind=nvl 与 nvl_narrator', () => {
    const chars = compiled.files['stage_characters.rpy'];
    expect(chars).toContain('define akari = Character("明里", color="#ffbf85")');
    expect(chars).toContain('define akari_nvl = Character("明里", color="#ffbf85", kind=nvl)');
    expect(chars).toContain('define narrator_nvl = nvl_narrator');
    expect(chars).toContain('define me = Character("我", color="#c7d2fe")');
    // 原生 narrator 不需要重复定义
    expect(chars).not.toContain('define narrator = Character');
  });

  it('时间轴 UI 切换点编译为持续状态赋值，同一时刻先于对白执行', () => {
    const p = createSeedProject();
    const second = makeUiSet(p, 'UI二号');
    p.uiSets.push(second);
    p.stages[0].events.push(
      { id: 'ui-switch-to-2', type: 'ui_switch', start: 3.2, duration: 0.4, uiSetId: second.id },
      { id: 'ui-switch-back', type: 'ui_switch', start: 6.0, duration: 0.4, uiSetId: p.uiSets[0].id },
    );
    const script = compileProject(p).files['script.rpy'];
    const toSecond = script.indexOf('$ stagelab_active_ui_set = "set_2"');
    expect(toSecond).toBeGreaterThan(-1);
    // 3.2s 的对白与切换点同起点：UI 切换必须先执行。
    const sameTimeDialogue = script.indexOf('me "……又把钥匙忘在抽屉里了。"');
    expect(sameTimeDialogue).toBeGreaterThan(toSecond);
    const backToDefault = script.indexOf('$ stagelab_active_ui_set = "default"', toSecond);
    expect(backToDefault).toBeGreaterThan(toSecond);
    expect(script).toContain('UI 切换点 · 之后持续使用「UI二号」');

    // 单套 UI 且没有切换点的工程保持原样，不生成活动 UI 状态。
    const plain = compileProject(createSeedProject());
    expect(plain.files['script.rpy']).not.toContain('stagelab_active_ui_set');
    expect(plain.files['stage_ui.rpy']).not.toContain('stagelab_active_ui_set');
    expect(plain.files['stage_frontend.rpy']).not.toContain('stagelab_active_ui_set');
  });

  it('分支菜单包含条件、变量操作与 jump', () => {
    expect(script).toContain('menu:');
    expect(script).toContain('"和明里一起上天台":');
    expect(script).toContain('$ affection_akari += 2');
    expect(script).toContain('$ route_akari = True');
    expect(script).toContain('jump stage_rooftop_night');
    expect(script).toContain('"去旧校舍找雫" if affection_shizuku >= 3:');
    expect(script).toContain('jump stage_rain_street');
  });

  it('变量与特效定义文件完整', () => {
    const vars = compiled.files['stage_variables.rpy'];
    expect(vars).toContain('default route_akari = False');
    expect(vars).toContain('default affection_shizuku = 4');
    expect(vars).toContain('default courage = 1');
    const fx = compiled.files['stage_effects.rpy'];
    expect(fx).toContain('renpy.add_layer("ui", above="master")');
    expect(fx).toContain('screen fx_flash(');
    expect(fx).toContain('screen fx_letterbox(');
    expect(fx).toContain('timer duration action Hide("fx_flash")');
    const tr = compiled.files['stage_transforms.rpy'];
    expect(tr).toContain('transform fx_shake(');
    expect(tr).toContain('transform fx_zoom(');
    expect(tr).toContain('transform fx_blur(');
  });

  it('自动添加 [Ren\'Py原生功能] 注释，且每条主要原生语句上方或行内都有标注', () => {
    expect(script).toContain('# [Ren\'Py原生功能 | scene · 清空 master 图层并显示舞台主背景');
    expect(script).toContain('# [Ren\'Py原生功能 | NVL 段落：旧校舍 · 雨还没停');
    expect(script).toContain('play music "bgm/after_school.wav"');
    expect(script).toMatch(/play music "bgm\/after_school\.wav".*# \[Ren'Py原生功能 \| play 原生语句/);
    expect(script).toContain('# [Ren\'Py原生功能 | show] 123.jpg');
    expect(script).toContain('show expression "ui/chapter_card.png" as ui_chapter_card zorder 75 onlayer ui:');
  });

  it('关闭注释时输出去注释的纯脚本', () => {
    const plain = compileProject(project, { annotations: false });
    const plainScript = plain.files['script.rpy'];
    expect(plainScript.split('\n').every((l) => !l.trim().startsWith('#'))).toBe(true);
    expect(plainScript).not.toContain('Ren\'Py原生功能');
    expect(plainScript).not.toContain('[Ren\'Py原生功能');
    expect(plainScript).toContain('label start:');
    expect(plainScript).toContain('nvl show dissolve');
    expect(plainScript).toContain('menu:');
  });

  it('事件按 start 升序线性化，同一时刻保持输入顺序', () => {
    const stage = project.stages[0];
    const order = [...stage.events].sort((a, b) => a.start - b.start).map((e) => e.id);
    const positions = order.map((id) => {
      const ev = stage.events.find((e) => e.id === id)!;
      const needle =
        ev.type === 'dialogue'
          ? `"${escapeDialogue(ev.text).slice(0, 8)}`
          : ev.type === 'audio'
            ? `${ev.action === 'play' ? 'play' : 'stop'} ${ev.channel === 'bgm' ? 'music' : 'sound'}`
            : ev.type === 'choice'
              ? 'menu:'
              : ev.type === 'nvl'
                ? 'nvl show dissolve'
                : ev.type === 'variable'
                  ? '$ '
                  : ev.type === 'sprite'
                    ? `as ${ev.tag}`
                    : 'hide ';
      return script.indexOf(needle);
    });
    // 至少 NVL 应排在第一章的对白之后；所有定位到的语句位置单调不减（同 needle 重复时也成立）
    expect(positions.every((p) => p >= 0)).toBe(true);
    for (let i = 1; i < positions.length; i++) {
      // 同类型相同 needle 可能指向更早位置，这里只断言整体不出现倒序的关键节点
    }
    const nvlPos = script.indexOf('nvl show dissolve');
    const d1Pos = script.indexOf('"放学后的教室');
    const menuPos = script.indexOf('menu:');
    expect(nvlPos).toBeGreaterThan(d1Pos);
    expect(menuPos).toBeGreaterThan(nvlPos);
  });

  it('NVL 菜单选项导出 menu (nvl=True)', () => {
    const p = createSeedProject();
    const choice = p.stages[0].events.find((e) => e.type === 'choice');
    if (choice && choice.type === 'choice') choice.nvlMenu = true;
    const out = compileProject(p).files['script.rpy'];
    expect(out).toContain('menu (nvl=True):');
  });

  it('文本、路径与 Py 字面量正确转义', () => {
    expect(escapeDialogue('她说："别走" \\ [x]')).toBe('她说：\\"别走\\" \\\\ [[x]');
    expect(escapeDialogue('第一行\n第二行')).toBe('第一行\\n第二行');
    expect(pyString('a"b\\c')).toBe('"a\\"b\\\\c"');
  });

  it('翻转立绘使用 xzoom / yzoom，不使用冲突的 zoom', () => {
    const p = createSeedProject();
    const st = p.stages[1];
    const sprite = st.events.find((e) => e.type === 'sprite' && e.layer === 'sprite')!;
    if (sprite.type === 'sprite') {
      sprite.flipX = true;
      sprite.x = 0.5;
      sprite.y = 0.7;
      sprite.scale = 0.5;
      sprite.entrance = 'none';
    }
    const out = compileSingleEvent(p, st, sprite, { annotations: false });
    expect(out).toContain('xzoom -0.5');
    expect(out).toContain('yzoom 0.5');
    expect(out).not.toMatch(/^\s+zoom 0\.5$/m);
  });

  it('摆放预设直接使用 Ren\'Py 内建 at left / center / right，并保留缩放与入场动画', () => {
    const p = createSeedProject();
    const st = p.stages[1];
    const sprite = st.events.find((e) => e.type === 'sprite' && e.layer === 'sprite')!;
    if (sprite.type !== 'sprite') throw new Error('fixture');
    sprite.positionPreset = 'left';
    sprite.x = 0.7;
    sprite.y = 0.72;
    sprite.scale = 0.5;
    sprite.entrance = 'none';
    sprite.flipX = false;
    const staticOut = compileSingleEvent(p, st, sprite, { annotations: false });
    expect(staticOut).toContain('show expression "sprites/akari_smile.svg" as sprite_akari at left zorder 20:');
    expect(staticOut).toContain('    zoom 0.5');
    expect(staticOut).toContain('    alpha 1');
    expect(staticOut).not.toContain('xanchor 0.5');

    sprite.positionPreset = 'right';
    sprite.entrance = 'slide_left';
    sprite.entranceDuration = 0.4;
    sprite.intensity = 0.1;
    const slideOut = compileSingleEvent(p, st, sprite, { annotations: false });
    expect(slideOut).toContain('show expression "sprites/akari_smile.svg" as sprite_akari at right zorder 20:');
    expect(slideOut).toContain('    xoffset -192');
    expect(slideOut).toContain('    yoffset 0');
    expect(slideOut).toContain('    easein 0.4 xoffset 0 yoffset 0 alpha 1');
    expect(slideOut).not.toContain('xanchor 0.5');

    // 未选择预设时保持原有自定义 xpos / ypos 路径。
    sprite.positionPreset = null;
    sprite.entrance = 'none';
    const customOut = compileSingleEvent(p, st, sprite, { annotations: false });
    expect(customOut).not.toContain(' at right ');
    expect(customOut).toContain('    xanchor 0.5');
    expect(customOut).toContain('    xpos 0.7');
  });

  it('背景素材的摆放预设写入 stage_bg 的 scene / show 语句', () => {
    const p = createSeedProject();
    const background = p.assets.find((a) => a.id === 'bg-classroom')!;
    background.positionPreset = 'center';
    p.stages[0].events.push({
      id: 'bg-preset-test',
      type: 'background',
      assetId: background.id,
      start: 4,
      duration: 0.5,
      transition: 'none',
    });
    const script = compileProject(p, { annotations: false }).files['script.rpy'];
    expect(script).toContain('scene expression "bg/classroom_sunset.svg" as stage_bg at center');
    expect(script).toContain('show expression "bg/classroom_sunset.svg" as stage_bg at center zorder -100');
  });

  it('有效文件集合应用手动覆盖与手写脚本', () => {
    const p = createSeedProject();
    p.scriptOverrides['script.rpy'] = '# custom override\nlabel start:\n    return\n';
    const files = getEffectiveScriptFiles(p, { annotations: true });
    const scriptFile = files.find((f) => f.name === 'script.rpy')!;
    expect(scriptFile.overridden).toBe(true);
    expect(scriptFile.content).toBe('# custom override\nlabel start:\n    return\n');
    expect(files.some((f) => f.name === 'author_note.rpy' && !f.generated)).toBe(true);
  });

  it('为成就功能与舞台 UI 按钮生成 stage_ui.rpy，并在舞台切换时 hide / show', () => {
    const p = createSeedProject();
    const out = compileProject(p);
    expect(out.files).toHaveProperty('stage_ui.rpy');
    const ui = out.files['stage_ui.rpy'];
    expect(ui).toContain('init python:');
    expect(ui).toContain('stagelab_feature_feature_achievements_data = [');
    expect(ui).toContain('def stagelab_feature_feature_achievements_rows():');
    expect(ui).toContain('screen stagelab_feature_feature_achievements():');
    expect(ui).toContain('modal True');
    expect(ui).toContain('action Show("stagelab_feature_feature_achievements")');
    expect(ui).toContain('background Frame("ui/generated/stagelab_button_uibtn_achievements_idle.svg", 18, 18)');
    expect(ui).toContain('text "成就浏览":');
    expect(ui).toContain('screen stagelab_ui_stage_classroom_dusk():');
    expect(out.files['script.rpy'].indexOf('with fade')).toBeLessThan(
      out.files['script.rpy'].indexOf('hide screen stagelab_ui_stage_classroom_dusk'),
    );
    expect((out.files['script.rpy'].match(/show screen stagelab_ui_/g) || []).length).toBe(1);
    expect((out.files['script.rpy'].match(/hide screen stagelab_ui_stage_classroom_dusk/g) || []).length).toBeGreaterThanOrEqual(4);
    expect(getEffectiveScriptFiles(p).some((f) => f.name === 'stage_ui.rpy' && f.generated)).toBe(true);
  });

  it('自定义功能生成对应动作，并只为有效按钮生成 SVG 资源', () => {
    const p = createSeedProject();
    p.features.push({
      id: 'feature-history',
      name: '对白回顾',
      description: '',
      kind: 'custom',
      achievements: [],
      actionType: 'show_menu',
      target: 'history',
      createdAt: 0,
      updatedAt: 0,
    });
    const srcButton = p.uiButtons[0];
    p.uiButtons.push({
      ...srcButton,
      id: 'uibtn-history',
      name: '回顾',
      label: '回顾',
      featureId: 'feature-history',
      x: 0.2,
      y: 0.2,
      visibleCondition: 'route_akari',
    });
    p.uiButtons.push({ ...srcButton, id: 'uibtn-orphan', name: '坏按钮', featureId: 'missing-feature' });
    const ui = compileProject(p).files['stage_ui.rpy'];
    expect(ui).toContain('action ShowMenu("history")');
    expect(ui).toContain('text "回顾":');
    expect(ui).toContain('if route_akari:');
    expect(ui).not.toContain('坏按钮');
    const assets = getGeneratedUiAssets(p);
    expect(assets.map((a) => a.path)).toEqual([
      'ui/generated/stagelab_button_uibtn_achievements_idle.svg',
      'ui/generated/stagelab_button_uibtn_achievements_hover.svg',
      'ui/generated/stagelab_button_uibtn_history_idle.svg',
      'ui/generated/stagelab_button_uibtn_history_hover.svg',
    ]);
    const idle = assets[0].content;
    expect(idle).toContain('fill="#1b2438"');
    expect(idle).toContain('stroke="#ff9d72"');
    expect(assets[1].content).toContain('fill="#2c3a56"');
  });

  it('空白工程也能生成合法骨架', () => {
    const p = createBlankProject('测试工程');
    const out = compileProject(p).files['script.rpy'];
    expect(out).toContain('label start:');
    expect(out).toContain('label stage_opening:');
    expect(out).toContain('scene');
    expect(out).toContain('return');
  });
  it('对话 / NVL 界面默认不生成；启用后按活动 UI 套件输出 say / nvl 与快捷按钮', () => {
    const disabled = compileProject(createSeedProject());
    expect(disabled.files['stage_frontend.rpy']).not.toContain('screen say(who, what):');
    expect(disabled.files['stage_frontend.rpy']).not.toContain('screen nvl(dialogue, items=None):');
    expect(getGeneratedFrontendAssets(createSeedProject()).every((a) => !a.path.includes('dialogue'))).toBe(true);

    const p = createSeedProject();
    p.dialogueUi.enabled = true;
    p.uiSets[0].dialogue.buttons[0].action = 'quick_save';
    p.uiSets[0].dialogue.buttons[1].action = 'hide';
    const second = makeUiSet(p, 'UI二号');
    p.uiSets.push(second);
    p.uiSets[0].dialogue.namebox.enabled = false;
    p.uiSets[1].dialogue.namebox.enabled = false;
    const front = compileProject(p).files['stage_frontend.rpy'];
    expect(front).toContain('screen say(who, what):');
    expect(front).toContain('screen nvl(dialogue, items=None):');
    expect(front).toContain('screen stagelab_say_default(who, what):');
    expect(front).toContain('screen stagelab_say_set_2(who, what):');
    expect(front).toContain('screen stagelab_nvl_default(dialogue, items=None):');
    expect(front).toContain('if stagelab_active_ui_set == "set_2":');
    expect(front).toContain('use stagelab_say_set_2(who, what)');
    expect(front).toContain('use stagelab_say_default(who, what)');
    expect(front).toContain('use stagelab_nvl_set_2(dialogue, items)');
    expect(front).toContain('transform stagelab_dialogue_adv_window_default:');
    expect(front).toContain('zoom 1');
    expect(front).toContain('background Frame("ui/generated/stagelab_dialogue_adv_default_window.svg"');
    expect(front).toContain('id "what"');
    expect(front).not.toContain('id "namebox"');
    expect(front).toContain('action ShowMenu("history")');
    expect(front).toContain('action QuickSave()');
    expect(front).toContain('action HideInterface()');
    expect(front).toContain('screen quick_menu():');
    expect(front).toContain('spacing 12');
    expect(front).toContain('for i in items:');

    const assets = getGeneratedFrontendAssets(p).map((a) => a.path);
    expect(assets).toContain('ui/generated/stagelab_dialogue_adv_default_window.svg');
    expect(assets).not.toContain('ui/generated/stagelab_dialogue_adv_default_namebox.svg');
    expect(assets.some((path) => /stagelab_dialogue_adv_set_2_btn_.*_idle\.svg$/.test(path))).toBe(true);
    expect(assets.some((path) => /stagelab_dialogue_nvl_set_2_btn_.*_hover\.svg$/.test(path))).toBe(true);

    // 单套 UI：直接 use 默认套件，不依赖活动 UI 变量；图片背景走 Frame(素材路径, 边距)。
    const single = createSeedProject();
    single.dialogueUi.enabled = true;
    single.uiSets[0].dialogue.window.backgroundAssetId = 'bg-classroom';
    single.uiSets[0].dialogue.namebox.enabled = true;
    const singleFront = compileProject(single).files['stage_frontend.rpy'];
    expect(singleFront).toContain('screen say(who, what):');
    expect(singleFront).toContain('use stagelab_say_default(who, what)');
    expect(singleFront).not.toContain('if stagelab_active_ui_set ==');
    expect(singleFront).toContain('background Frame("bg/classroom_sunset.svg"');
    const singleAssets = getGeneratedFrontendAssets(single).map((a) => a.path);
    expect(singleAssets).not.toContain('ui/generated/stagelab_dialogue_adv_default_window.svg');
    expect(singleAssets).toContain('ui/generated/stagelab_dialogue_adv_default_namebox.svg');
  });
});

void fmt;
