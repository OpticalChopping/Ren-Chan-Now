import { describe, expect, it } from 'vitest';
import { createSeedProject } from '../src/seed';
import {
  blobToBase64,
  buildRenpySyncPlan,
  formatBytes,
  makeSyncBatchId,
} from '../src/lib/renpyLink';

describe('Ren\'Py 开发对接：同步计划', () => {
  it('演示工程计划包含有效脚本、生成 SVG 与素材，且不包含 README', () => {
    const project = createSeedProject();
    const plan = buildRenpySyncPlan(project, { annotations: true, includeAssets: true });
    expect(plan.scripts).toBe(8);
    expect(plan.generatedSvgs).toBe(50);
    expect(plan.assets).toBe(20);
    expect(plan.files).toHaveLength(78);
    expect(plan.skippedCore).toEqual([]);
    expect(plan.skippedUnsafe).toEqual([]);
    const paths = new Set(plan.files.map((f) => f.path));
    expect(paths.has('game/script.rpy')).toBe(true);
    expect(paths.has('game/stage_frontend.rpy')).toBe(true);
    expect(paths.has('game/author_note.rpy')).toBe(true);
    expect([...paths].some((p) => p.startsWith('game/ui/generated/stagelab_button_'))).toBe(true);
    expect(paths.has('game/bg/classroom_sunset.svg')).toBe(true);
    expect([...paths].some((p) => p.endsWith('RENPY_EXPORT_README.md'))).toBe(false);
  });

  it('不覆盖 screens.rpy / options.rpy / gui.rpy，并记录跳过项', () => {
    const project = createSeedProject();
    const now = Date.now();
    project.customFiles.push(
      { id: 'f-screens', name: 'screens.rpy', content: '# custom screens\n', createdAt: now, updatedAt: now },
      { id: 'f-options', name: 'options.rpy', content: '# custom options\n', createdAt: now, updatedAt: now },
      { id: 'f-gui', name: 'gui.rpy', content: '# custom gui\n', createdAt: now, updatedAt: now },
    );
    const plan = buildRenpySyncPlan(project, { includeAssets: false });
    expect(plan.skippedCore.sort()).toEqual(['game/gui.rpy', 'game/options.rpy', 'game/screens.rpy']);
    expect(plan.scripts).toBe(8);
    expect(plan.files.some((f) => ['game/screens.rpy', 'game/options.rpy', 'game/gui.rpy'].includes(f.path))).toBe(false);
    expect(plan.assets).toBe(0);
  });

  it('跳过不安全的路径；仅脚本模式不包含素材', () => {
    const project = createSeedProject();
    const now = Date.now();
    project.customFiles.push({ id: 'f-unsafe', name: '../escape.rpy', content: 'x', createdAt: now, updatedAt: now });
    project.assets[0].fileName = '../escape.png';
    const plan = buildRenpySyncPlan(project, { includeAssets: true });
    expect(plan.skippedUnsafe).toContain('game/../escape.rpy');
    expect(plan.skippedUnsafe).toContain('game/../escape.png');
    expect(plan.files.some((f) => f.path.includes('..'))).toBe(false);
    expect(plan.assets).toBe(19);

    const scriptsOnly = buildRenpySyncPlan(createSeedProject(), { includeAssets: false });
    expect(scriptsOnly.assets).toBe(0);
    expect(scriptsOnly.scripts).toBe(8);
    expect(scriptsOnly.generatedSvgs).toBe(50);
  });

  it('注释开关影响同步脚本内容', () => {
    const project = createSeedProject();
    const annotated = buildRenpySyncPlan(project, { annotations: true, includeAssets: false });
    const plain = buildRenpySyncPlan(project, { annotations: false, includeAssets: false });
    const a = annotated.files.find((f) => f.path === 'game/script.rpy')!;
    const b = plain.files.find((f) => f.path === 'game/script.rpy')!;
    expect(a.kind).toBe('script');
    expect(b.kind).toBe('script');
    if (a.kind === 'script' && b.kind === 'script') {
      expect(a.content).toContain('[Ren\'Py原生功能');
      expect(b.content).not.toContain('[Ren\'Py原生功能');
      expect(b.content).toContain('label start:');
    }
  });

  it('工具函数：base64、字节格式化与批次号', async () => {
    expect(await blobToBase64(new Blob(['hello']))).toBe('aGVsbG8=');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.00 MB');
    const id = makeSyncBatchId();
    expect(id).toMatch(/^[A-Za-z0-9_-]{6,80}$/);
  });
});
