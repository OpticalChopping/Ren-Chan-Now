import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { createSeedProject } from '../src/seed';
import { buildRenpyZip, buildExportReadme, safeFileName } from '../src/lib/exporter';
import { buttonSvgAssetPath } from '../src/lib/ui';

const loader = async (asset: { id: string; fileName: string }) => new Blob([`DATA:${asset.id}`], { type: 'application/octet-stream' });

describe('Ren\'Py 工程导出', () => {
  it('生成包含脚本、素材与 README 的 ZIP', async () => {
    const project = createSeedProject();
    const { blob, fileName, files } = await buildRenpyZip(project, { loader });
    expect(fileName).toMatch(/\.zip$/);
    expect(files).toContain('game/script.rpy');
    expect(files).toContain('game/stage_characters.rpy');
    expect(files).toContain('game/stage_effects.rpy');
    expect(files).toContain('game/author_note.rpy');
    expect(files).toContain('game/bg/classroom_sunset.svg');
    expect(files).toContain('game/ui/chapter_card.png');
    expect(files).toContain('game/bgm/after_school.wav');
    expect(files).toContain('RENPY_EXPORT_README.md');
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const names = Object.keys(zip.files);
    const scriptName = names.find((n) => n.endsWith('/game/script.rpy'))!;
    const script = await zip.files[scriptName].async('string');
    expect(script).toContain("label start:");
    expect(script).toContain('nvl show dissolve');
    expect(script).toContain('[Ren\'Py原生功能');
    const bgName = names.find((n) => n.endsWith('/game/bg/classroom_sunset.svg'))!;
    expect(await zip.files[bgName].async('string')).toBe('DATA:bg-classroom');
    const readmeName = names.find((n) => n.endsWith('RENPY_EXPORT_README.md'))!;
    const readme = await zip.files[readmeName].async('string');
    expect(readme).toContain('快速开始');
    expect(readme).toContain('nvl show dissolve');
    expect(readme).toContain('Ren\'Py 8.x');
  });

  it('关闭注释导出纯脚本，但保留手动覆盖内容', async () => {
    const project = createSeedProject();
    project.scriptOverrides['script.rpy'] = '# manual override kept\nlabel start:\n    jump stage_classroom_dusk\n';
    const { blob } = await buildRenpyZip(project, { annotations: false, loader });
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const names = Object.keys(zip.files);
    const script = await zip.files[names.find((n) => n.endsWith('/game/script.rpy'))!].async('string');
    expect(script).toBe(project.scriptOverrides['script.rpy']);
    const vars = await zip.files[names.find((n) => n.endsWith('/game/stage_variables.rpy'))!].async('string');
    expect(vars).not.toContain('#');
    expect(vars).toContain('default route_akari = False');
  });

  it('素材加载失败时给出清晰错误', async () => {
    const project = createSeedProject();
    await expect(
      buildRenpyZip(project, {
        loader: async (a) => {
          if (a.id === 'bg-classroom') throw new Error('boom');
          return new Blob(['x']);
        },
      }),
    ).rejects.toThrow(/素材「黄昏教室」导出失败/);
  });

  it('README 与安全文件名', () => {
    const project = createSeedProject();
    const readme = buildExportReadme(project);
    expect(readme).toContain('目录结构');
    expect(readme).toContain('game/bg/classroom_sunset.svg');
    expect(readme).toContain('config.nvl_paged_rollback');
    expect(safeFileName('a/b:c*?"<>| d')).toBe('a_b_c__d');
  });

  it('只读 / 缺失素材不参与导出', async () => {
    const project = createSeedProject();
    project.assets = project.assets.filter((a) => a.kind !== 'voice');
    const { files } = await buildRenpyZip(project, { loader });
    expect(files.some((f) => f.includes('voice/'))).toBe(false);
  });

  it('导出 stage_ui.rpy 与生成的按钮 SVG 背景', async () => {
    const project = createSeedProject();
    const { blob, files } = await buildRenpyZip(project, { loader });
    expect(files).toContain('game/stage_ui.rpy');
    expect(files).toContain('game/ui/generated/stagelab_button_uibtn_achievements_idle.svg');
    expect(files).toContain('game/ui/generated/stagelab_button_uibtn_achievements_hover.svg');
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const names = Object.keys(zip.files);
    const uiName = names.find((n) => n.endsWith('/game/stage_ui.rpy'))!;
    const ui = await zip.files[uiName].async('string');
    expect(ui).toContain('screen stagelab_feature_feature_achievements():');
    expect(ui).toContain('action Show("stagelab_feature_feature_achievements")');
    const idleName = names.find((n) => n.endsWith('/game/ui/generated/stagelab_button_uibtn_achievements_idle.svg'))!;
    expect(await zip.files[idleName].async('string')).toContain('<svg');
    const readme = buildExportReadme(project);
    expect(readme).toContain('stage_ui.rpy');
    expect(readme).toContain('ui/generated/');
  });

  it('导出 stage_frontend.rpy、菜单按钮 SVG 与开场 / 多套 UI 说明', async () => {
    const project = createSeedProject();
    const mainButton = project.uiSets[0].menus.main.buttons[0];
    const { blob, files } = await buildRenpyZip(project, { loader });
    expect(files).toContain('game/stage_frontend.rpy');
    expect(files).toContain(`game/${buttonSvgAssetPath(mainButton, 'idle')}`);
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const names = Object.keys(zip.files);
    const front = await zip.files[names.find((n) => n.endsWith('/game/stage_frontend.rpy'))!].async('string');
    expect(front).toContain('label splashscreen:');
    expect(front).toContain('screen main_menu():');
    expect(front).toContain('use stagelab_menu_main_default');
    expect(front).toContain('Preference("display", "window")');
    const idleName = names.find((n) => n.endsWith(`/game/${buttonSvgAssetPath(mainButton, 'idle')}`))!;
    expect(await zip.files[idleName].async('string')).toContain('<svg');
    const readme = buildExportReadme(project);
    expect(readme).toContain('stage_frontend.rpy');
    expect(readme).toContain('开场工作室 Logo');
    expect(readme).toContain('多套 UI');
    expect(readme).toContain('label splashscreen');
  });
});
