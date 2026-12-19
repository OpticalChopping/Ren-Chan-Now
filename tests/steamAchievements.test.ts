import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { createBlankProject, createSeedProject } from '../src/seed';
import { compileProject } from '../src/lib/compiler';
import { buildExportReadme, buildRenpyZip } from '../src/lib/exporter';
import { validateProject } from '../src/lib/validator';
import {
  achievementApiName,
  achievementIconIssues,
  buildSteamAchievementManifest,
  collectAchievementEntries,
  deriveSteamApiName,
  hasSteamApiNameStyle,
  isValidSteamApiName,
  isValidSteamAppId,
  safeSteamApiName,
  steamAchievementReadiness,
  uniqueSteamApiName,
} from '../src/lib/steamAchievements';
import { makeAchievement, makeFeature } from '../src/lib/factories';

const loader = async (asset: { id: string }) => new Blob([`DATA:${asset.id}`], { type: 'application/octet-stream' });

function addSquareIcon(project: ReturnType<typeof createSeedProject>, width = 128, height = 128) {
  const src = project.assets.find((a) => a.id === 'ui-chapter-card')!;
  project.assets.push({
    ...src,
    id: 'ui-achievement-test',
    name: '成就图标',
    fileName: 'ui/achievement_test.png',
    width,
    height,
  });
  project.features[0].achievements[0].iconAssetId = 'ui-achievement-test';
}

describe('Steam 成就字段与工具', () => {
  it('推导 / 校验 Steam API 名称', () => {
    expect(deriveSteamApiName('ach-first-step')).toBe('ACH_FIRST_STEP');
    expect(deriveSteamApiName('new-achievement')).toBe('ACH_NEW_ACHIEVEMENT');
    expect(deriveSteamApiName('')).toBe('ACH_ACHIEVEMENT');
    expect(deriveSteamApiName('ach_')).toBe('ACH_ACHIEVEMENT');
    expect(deriveSteamApiName('ach_x')).toBe('ACH_X');
    expect(isValidSteamApiName('ACH_FIRST_STEP')).toBe(true);
    expect(isValidSteamApiName('ABC')).toBe(false);
    expect(isValidSteamApiName('bad name')).toBe(false);
    expect(isValidSteamApiName('1ACH_TEST')).toBe(false);
    expect(hasSteamApiNameStyle('ACH_FIRST_STEP')).toBe(true);
    expect(hasSteamApiNameStyle('ach_first_step')).toBe(false);
    expect(safeSteamApiName(makeAchievement({ steamApiName: 'bad name' }))).toMatch(/^ACH_/);
    expect(achievementApiName({ ...makeAchievement(), steamApiName: '  ' })).toMatch(/^ACH_/);
  });

  it('新成就与重复成就生成唯一、可读的 API 名称', () => {
    const project = createSeedProject();
    expect(uniqueSteamApiName(project, 'ACH_FIRST_STEP')).toBe('ACH_FIRST_STEP_2');
    const feature = makeFeature(project, 'achievements');
    expect(feature.achievements[0].steamApiName).toBe('ACH_NEW_ACHIEVEMENT');
    project.features.push(feature);
    expect(makeFeature(project, 'achievements').achievements[0].steamApiName).toBe('ACH_NEW_ACHIEVEMENT_2');
  });

  it('收集成就、稀有标记与图标素材', () => {
    const project = createSeedProject();
    const entries = collectAchievementEntries(project);
    expect(entries).toHaveLength(5);
    expect(entries[0].apiName).toBe('ACH_FIRST_STEP');
    expect(entries.filter((e) => e.rare)).toHaveLength(1);
    expect(entries[0].iconPath).toBe('');
    addSquareIcon(project);
    expect(collectAchievementEntries(project)[0].iconPath).toBe('ui/achievement_test.png');
    expect(steamAchievementReadiness(project).missingIconCount).toBe(4);
    expect(steamAchievementReadiness(project).iconWarningCount).toBe(1);
  });

  it('Steam App ID 校验与就绪度统计', () => {
    expect(isValidSteamAppId('480')).toBe(true);
    expect(isValidSteamAppId('0')).toBe(false);
    expect(isValidSteamAppId('abc')).toBe(false);
    expect(isValidSteamAppId('12345678901')).toBe(false);
    const project = createSeedProject();
    project.steam = { appId: '480' };
    project.features[0].achievements[0].condition = 'route_akari and';
    project.features[0].achievements[1].steamApiName = 'ACH_FIRST_STEP';
    addSquareIcon(project);
    const ready = steamAchievementReadiness(project);
    expect(ready.total).toBe(5);
    expect(ready.invalidConditionCount).toBe(1);
    expect(ready.duplicateApiNames).toEqual(['ach_first_step']);
    expect(ready.appIdValid).toBe(true);
  });

  it('图标规格提示：正方形 / 尺寸', () => {
    expect(achievementIconIssues(null)).toEqual([]);
    expect(achievementIconIssues({ ...createSeedProject().assets[0], width: 128, height: 128, kind: 'ui' }).some((x) => x.includes('推荐 256'))).toBe(true);
    expect(achievementIconIssues({ ...createSeedProject().assets[0], width: 100, height: 50, kind: 'ui' }).some((x) => x.includes('不是正方形'))).toBe(true);
    expect(achievementIconIssues({ ...createSeedProject().assets[0], width: 32, height: 32, kind: 'ui' }).some((x) => x.includes('小于 64'))).toBe(true);
  });

  it('Steamworks 清单包含 API 名称、名称、描述、稀有、图标与条件', () => {
    const project = createSeedProject();
    project.steam = { appId: '480' };
    addSquareIcon(project);
    const manifest = buildSteamAchievementManifest(project);
    expect(manifest.appId).toBe('480');
    expect(manifest.achievements).toHaveLength(5);
    expect(manifest.achievements[0]).toMatchObject({
      apiName: 'ACH_FIRST_STEP',
      name: '初次见面',
      rare: false,
      icon: 'ui/achievement_test.png',
      condition: '',
      localId: 'ach-first-step',
    });
    expect(manifest.achievements.find((a) => a.localId === 'ach-remembered-rain')?.rare).toBe(true);
    expect(manifest.note).toContain('Steamworks');
  });
});

describe('Steam 成就生成代码', () => {
  it('stage_ui.rpy 注册成就、自动解锁、同步并显示图标 / 稀有', () => {
    const project = createSeedProject();
    project.steam = { appId: '480' };
    addSquareIcon(project);
    project.features[0].achievements[0].rare = true;
    const ui = compileProject(project).files['stage_ui.rpy'];
    expect(ui).toContain('define config.steam_appid = 480');
    expect(ui).toContain('stagelab_achievement_entries = [');
    expect(ui).toContain('"steam": "ACH_FIRST_STEP"');
    expect(ui).toContain('"rare": True');
    expect(ui).toContain('"icon": "ui/achievement_test.png"');
    expect(ui).toContain('def stagelab_achievements_check():');
    expect(ui).toContain('if achievement.has(_ach["id"]):');
    expect(ui).toContain('achievement.grant(_ach["id"])');
    expect(ui).toContain('achievement.sync()');
    expect(ui).toContain('achievement.register(_ach["id"], steam=_ach["steam"])');
    expect(ui).toContain('config.start_interact_callbacks.append(stagelab_achievements_check)');
    expect(ui).toContain('bool(achievement.has(item["id"]))');
    expect(ui).toContain('"rare": True, "icon": "ui/achievement_test.png"');
    expect(ui).toContain('add (ach["icon"]) xysize (56, 56)');
    expect(ui).toContain('"  ·  稀有" if ach["rare"]');
    // 成就 screen 保持在注册块之前，避免影响既有脚本阅读顺序
    expect(ui.indexOf('screen stagelab_feature_feature_achievements():')).toBeLessThan(ui.indexOf('stagelab_achievement_entries = ['));
  });

  it('未配置 App ID 时不生成 define；空白工程配置 App ID 仍生成', () => {
    const project = createSeedProject();
    expect(compileProject(project).files['stage_ui.rpy']).not.toContain('define config.steam_appid');
    const blank = createBlankProject();
    blank.steam = { appId: '123456' };
    const ui = compileProject(blank).files['stage_ui.rpy'];
    expect(ui).toContain('define config.steam_appid = 123456');
    expect(ui).not.toContain('achievement.register');
  });

  it('关闭注释时不保留 Steam 说明注释，但代码仍然生成', () => {
    const project = createSeedProject();
    project.steam = { appId: '480' };
    const ui = compileProject(project, { annotations: false }).files['stage_ui.rpy'];
    expect(ui).not.toContain('Steam / 本地成就注册与自动解锁');
    expect(ui).not.toContain('Steam 集成 · 由「成就」页');
    expect(ui).toContain('define config.steam_appid = 480');
    expect(ui).toContain('achievement.register');
  });
});

describe('Steam 成就校验与导出', () => {
  it('校验 App ID、API 名称、重复名称、图标素材与重复内部 id', () => {
    const project = createSeedProject();
    project.steam = { appId: 'abc' };
    const [first, second] = project.features[0].achievements;
    first.steamApiName = 'bad name';
    second.steamApiName = 'ACH_FIRST_STEP';
    first.iconAssetId = 'missing-asset';
    project.features.push({
      id: 'feature-achievements-2',
      name: '第二成就库',
      kind: 'achievements',
      achievements: [{ ...makeAchievement({ id: first.id, title: '重复内部 id' }), steamApiName: 'ACH_FIRST_STEP' }],
      createdAt: 0,
      updatedAt: 0,
    });
    const issues = validateProject(project);
    const codes = new Set(issues.map((i) => i.code));
    expect(codes.has('steam-app-id')).toBe(true);
    expect(codes.has('achievement-steam-name')).toBe(true);
    expect(codes.has('achievement-steam-name-duplicate')).toBe(true);
    expect(codes.has('achievement-icon')).toBe(true);
    expect(codes.has('achievement-id-duplicate')).toBe(true);
  });

  it('非正方形小图标给出规格警告', () => {
    const project = createSeedProject();
    addSquareIcon(project, 80, 40);
    const issues = validateProject(project);
    expect(issues.some((i) => i.code === 'achievement-icon-size' && i.severity === 'warning')).toBe(true);
    expect(issues.some((i) => i.code === 'achievement-icon-size' && i.message.includes('不是正方形'))).toBe(true);
  });

  it('演示工程校验仍然干净且示例为稀有成就', () => {
    const issues = validateProject(createSeedProject());
    expect(issues.filter((i) => i.severity === 'error' || i.severity === 'warning')).toEqual([]);
  });

  it('ZIP 加入 STEAM_ACHIEVEMENTS.json，README 说明 Steam 对接', async () => {
    const project = createSeedProject();
    project.steam = { appId: '480' };
    addSquareIcon(project);
    const { blob, files } = await buildRenpyZip(project, { loader });
    expect(files).toContain('STEAM_ACHIEVEMENTS.json');
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const names = Object.keys(zip.files);
    const manifestName = names.find((n) => n.endsWith('STEAM_ACHIEVEMENTS.json'))!;
    const manifest = JSON.parse(await zip.files[manifestName].async('string'));
    expect(manifest.appId).toBe('480');
    expect(manifest.achievements).toHaveLength(5);
    expect(manifest.achievements[0].icon).toBe('ui/achievement_test.png');
    const uiName = names.find((n) => n.endsWith('game/stage_ui.rpy'))!;
    const ui = await zip.files[uiName].async('string');
    expect(ui).toContain('define config.steam_appid = 480');
    expect(ui).toContain('achievement.sync()');
    const readme = buildExportReadme(project);
    expect(readme).toContain('Steam 成就对接');
    expect(readme).toContain('STEAM_ACHIEVEMENTS.json');
    expect(readme).toContain('ACH_FIRST_STEP');
    expect(readme).toContain('game/ui/achievement_test.png');
  });

  it('没有成就且无 App ID 的空白工程不导出 Steam 清单', async () => {
    const project = createBlankProject();
    const { files } = await buildRenpyZip(project, { loader });
    expect(files).not.toContain('STEAM_ACHIEVEMENTS.json');
    expect(buildExportReadme(project)).not.toContain('## Steam 成就对接');
  });
});
