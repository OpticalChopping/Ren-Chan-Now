import { describe, expect, it } from 'vitest';
import { createSeedProject, createBlankProject } from '../src/seed';
import { validateProject } from '../src/lib/validator';
import { makeUiSet } from '../src/lib/factories';

describe('工程体检', () => {
  it('演示工程完全通过', () => {
    const issues = validateProject(createSeedProject());
    expect(issues.filter((i) => i.severity === 'error' || i.severity === 'warning')).toEqual([]);
  });

  it('空白工程只有缺少背景的错误', () => {
    const issues = validateProject(createBlankProject('x'));
    const errors = issues.filter((i) => i.severity === 'error');
    expect(errors.map((e) => e.code)).toContain('stage-background');
  });

  it('能发现命名、引用、条件与路线问题', () => {
    const p = createSeedProject();
    // 破坏项
    p.stages[0].backgroundAssetId = 'missing-bg';
    p.stages[1].label = 'stage_rain_street'; // 重复 label
    p.stages[2].nextStageId = p.stages[2].id; // 自环
    p.variables[0].name = 'class'; // Python 关键字
    p.variables[1].name = 'affection_akari'; // 重名
    p.characters.push({ id: 'bad-id', displayName: 'X', color: '#fff', kind: 'adv' });
    const choice = p.stages[0].events.find((e) => e.type === 'choice')!;
    if (choice.type === 'choice') {
      choice.options[0].condition = 'affection_akari >='; // 语法错误
      choice.options[0].targetStageId = 'missing-stage';
      choice.options[1].actions = [{ variableId: 'missing-var', op: 'add', value: 1 }];
    }
    const nvl = p.stages[0].events.find((e) => e.type === 'nvl')!;
    if (nvl.type === 'nvl') nvl.lines[0].characterId = 'akari'; // ADV 角色出现在 NVL 行
    const sprite = p.stages[0].events.find((e) => e.type === 'sprite')!;
    if (sprite.type === 'sprite') sprite.tag = '123 bad tag';

    const issues = validateProject(p);
    const codes = new Set(issues.filter((i) => i.severity === 'error').map((i) => i.code));
    expect(codes.has('stage-background-missing')).toBe(true);
    expect(codes.has('stage-label-duplicate')).toBe(true);
    expect(codes.has('next-self')).toBe(true);
    expect(codes.has('variable-name')).toBe(true);
    expect(codes.has('variable-duplicate')).toBe(true);
    expect(codes.has('character-id')).toBe(true);
    expect(codes.has('option-condition')).toBe(true);
    expect(codes.has('option-target')).toBe(true);
    expect(codes.has('option-action-var')).toBe(true);
    expect(codes.has('nvl-character-kind')).toBe(true);
    expect(codes.has('sprite-tag')).toBe(true);
  });

  it('发现不可达舞台与重复标签', () => {
    const p = createSeedProject();
    p.stages.push({
      ...structuredClone(p.stages[0]),
      id: 'orphan',
      name: '孤岛',
      label: 'stage_orphan',
      nextStageId: null,
      events: [],
      graph: { x: 0, y: 0 },
    });
    const issues = validateProject(p);
    expect(issues.some((i) => i.code === 'stage-unreachable' && i.stageId === 'orphan')).toBe(true);
    expect(issues.some((i) => i.code === 'stage-empty')).toBe(true);
  });

  it('镜头特效重叠会给出警告', () => {
    const p = createSeedProject();
    p.stages[0].events.push(
      { id: 'fx-a', type: 'effect', start: 5, duration: 1.5, effect: 'shake', intensity: 0.5 },
      { id: 'fx-b', type: 'effect', start: 5.5, duration: 1.2, effect: 'blur', intensity: 0.4 },
    );
    const issues = validateProject(p);
    expect(issues.some((i) => i.code === 'camera-overlap' && i.severity === 'warning')).toBe(true);
  });

  it('对白时间重叠给出警告', () => {
    const p = createSeedProject();
    const lines = p.stages[0].events.filter((e) => e.type === 'dialogue');
    if (lines[0] && lines[1] && lines[0].type === 'dialogue' && lines[1].type === 'dialogue') {
      lines[1].start = lines[0].start + lines[0].duration - 0.5;
    }
    const issues = validateProject(p);
    expect(issues.some((i) => i.code === 'dialogue-overlap')).toBe(true);
  });

  it('发现成就条件、自定义目标与 UI 按钮配置问题', () => {
    const p = createSeedProject();
    p.features[0].achievements[0].condition = 'route_akari and';
    p.features.push({
      id: 'feature-bad',
      name: '坏功能',
      kind: 'custom',
      achievements: [],
      actionType: 'jump',
      target: '123 bad',
      createdAt: 0,
      updatedAt: 0,
    });
    p.uiButtons.push({
      ...p.uiButtons[0],
      id: 'uibtn-bad',
      name: '坏按钮',
      stageId: 'missing-stage',
      featureId: 'missing-feature',
      width: 10,
      height: 10,
      x: 1.2,
      y: 0.5,
      visibleCondition: 'route_akari >=',
      backgroundColor: 'red',
    });
    const issues = validateProject(p);
    const errors = new Set(issues.filter((i) => i.severity === 'error').map((i) => i.code));
    expect(errors.has('achievement-condition')).toBe(true);
    expect(errors.has('feature-target')).toBe(true);
    expect(errors.has('ui-button-stage')).toBe(true);
    expect(errors.has('ui-button-feature')).toBe(true);
    expect(errors.has('ui-button-size')).toBe(true);
    expect(errors.has('ui-button-condition')).toBe(true);
    const warnings = new Set(issues.filter((i) => i.severity === 'warning').map((i) => i.code));
    expect(warnings.has('ui-button-color')).toBe(true);
    expect(warnings.has('ui-button-position')).toBe(true);
  });

  it('UI 切换点必须指向存在的 UI 套件；无备用条件的套件仍可用于时间轴切换', () => {
    const p = createSeedProject();
    const second = makeUiSet(p, 'UI二号');
    p.uiSets.push(second);
    p.stages[0].events.push({ id: 'ui-bad', type: 'ui_switch', start: 4, duration: 0.4, uiSetId: 'missing-ui-set' });
    let issues = validateProject(p);
    expect(issues.some((i) => i.code === 'ui-switch-target' && i.severity === 'error')).toBe(true);
    expect(issues.some((i) => i.code === 'ui-set-condition')).toBe(false);

    const event = p.stages[0].events.find((e) => e.id === 'ui-bad')!;
    if (event.type === 'ui_switch') event.uiSetId = second.id;
    issues = validateProject(p);
    expect(issues.some((i) => i.code === 'ui-switch-target')).toBe(false);
    expect(issues.some((i) => i.code === 'ui-set-condition')).toBe(false);
  });

  it('对话 / NVL 界面配置：尺寸、素材、快捷按钮动作与 id 校验', () => {
    const p = createSeedProject();
    const dialogueUiCodes = (issues: ReturnType<typeof validateProject>) =>
      issues.filter(
        (i) =>
          i.code.startsWith('dialogue-panel') ||
          i.code.startsWith('dialogue-button') ||
          i.code === 'dialogue-nvl-spacing',
      );
    expect(dialogueUiCodes(validateProject(p))).toEqual([]);
    p.uiSets[0].dialogue.window.backgroundAssetId = 'missing-dialogue-bg';
    p.uiSets[0].dialogue.window.scale = 9;
    p.uiSets[0].dialogue.window.x = 2;
    p.uiSets[0].dialogue.buttons[0].label = '';
    (p.uiSets[0].dialogue.buttons[0] as { action: string }).action = 'invalid-action';
    p.uiSets[0].dialogue.buttons[1].id = p.uiSets[0].dialogue.buttons[0].id;
    p.uiSets[0].nvl.lineSpacing = 999;
    const issues = validateProject(p);
    const errors = new Set(issues.filter((i) => i.severity === 'error').map((i) => i.code));
    const warnings = new Set(issues.filter((i) => i.severity === 'warning').map((i) => i.code));
    expect(warnings.has('dialogue-panel-background')).toBe(true);
    expect(warnings.has('dialogue-panel-scale')).toBe(true);
    expect(warnings.has('dialogue-panel-position')).toBe(true);
    expect(warnings.has('dialogue-button-label')).toBe(true);
    expect(warnings.has('dialogue-nvl-spacing')).toBe(true);
    expect(errors.has('dialogue-button-action')).toBe(true);
    expect(errors.has('dialogue-button-id')).toBe(true);
  });
});
