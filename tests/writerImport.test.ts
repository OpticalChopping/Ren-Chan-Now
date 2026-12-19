import { describe, expect, it } from 'vitest';
import { createSeedProject } from '../src/seed';
import {
  WRITER_FORMAT,
  WRITER_VERSION,
  parseWriterDraft,
  parseWriterScriptText,
  planWriterImport,
  writerPlaceholderSvg,
  type WriterDraft,
} from '../src/lib/writerImport';

function makeDraft(scripts: Array<{ title: string; text: string }>, name = '雨夜手稿'): WriterDraft {
  return {
    format: WRITER_FORMAT,
    version: WRITER_VERSION,
    exportedAt: '2026-12-17T00:00:00.000Z',
    project: {
      name,
      author: '测试作者',
      scripts: scripts.map((s, i) => ({ id: `script-${i}`, title: s.title, text: s.text })),
      notes: [{ id: 'note-1', text: '一个关于雨夜便利店的灵感。' }],
    },
  };
}

const SAMPLE = [
  '// 第一场：雨夜便利店',
  '【场景】雨夜便利店',
  '旁白：雨声敲在玻璃上。',
  '明里：你终于来了。',
  '我：嗯，路上有点堵。',
  '【选项】要怎么做？',
  '- 把伞递给她 -> 第二幕',
  '- 先买一杯热咖啡',
  '【场景】第二幕',
  '明里：谢谢。',
  '说明：这一行只是给作者自己的备注。',
].join('\n');

describe('写作 App → StageLab 导入', () => {
  it('解析简写剧本：场景、旁白、对白、选项与目标', () => {
    const parsed = parseWriterScriptText(SAMPLE, '雨夜便利店');
    expect(parsed.scenes).toHaveLength(2);
    const s1 = parsed.scenes[0];
    expect(s1.title).toBe('雨夜便利店');
    expect(s1.blocks).toEqual([
      { kind: 'narration', text: '雨声敲在玻璃上。' },
      { kind: 'dialogue', characterName: '明里', text: '你终于来了。' },
      { kind: 'dialogue', characterName: '我', text: '嗯，路上有点堵。' },
      {
        kind: 'choice',
        prompt: '要怎么做？',
        options: [
          { text: '把伞递给她', targetTitle: '第二幕' },
          { text: '先买一杯热咖啡' },
        ],
      },
    ]);
    expect(parsed.scenes[1].blocks).toEqual([{ kind: 'dialogue', characterName: '明里', text: '谢谢。' }]);
    expect(parsed.warnings.some((w) => w.includes('说明 / 注释'))).toBe(true);
    // 无场景标记的文本使用 fallbackTitle；空场景被跳过
    const noHeading = parseWriterScriptText('一行没有冒号的旁白。\n\n【场景】空场景\n', '标题');
    expect(noHeading.scenes.map((s) => s.title)).toEqual(['标题']);
    expect(noHeading.warnings.some((w) => w.includes('空场景'))).toBe(true);
  });

  it('校验 .stagewriter.json 的格式与版本', () => {
    const ok = parseWriterDraft(makeDraft([{ title: '第一稿', text: SAMPLE }]));
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.draft.project.scripts).toHaveLength(1);
    expect(parseWriterDraft(null).ok).toBe(false);
    const wrong = parseWriterDraft({ format: 'something-else', version: 1, project: { scripts: [] } });
    expect(wrong.ok).toBe(false);
    const missing = parseWriterDraft({ format: WRITER_FORMAT, version: 1, project: {} });
    expect(missing.ok).toBe(false);
    const badScript = parseWriterDraft({ format: WRITER_FORMAT, version: 1, project: { scripts: [{ title: 'x' }] } });
    expect(badScript.ok).toBe(false);
  });

  it('新建工程：生成舞台、对白 / 选项事件、角色、占位背景与场景链', () => {
    const current = createSeedProject();
    const result = planWriterImport(makeDraft([{ title: '雨夜', text: SAMPLE }]), current, 'new');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { plan } = result;
    const p = plan.project;
    expect(plan.mode).toBe('new');
    expect(p.name).toBe('雨夜手稿');
    expect(p.author).toBe('测试作者');
    expect(p.stages).toHaveLength(2);
    const [s1, s2] = p.stages;
    expect(s1.name).toBe('雨夜便利店');
    expect(s2.name).toBe('第二幕');
    expect(s1.label).toBe('stage_writer');
    expect(s2.label).toBe('stage_writer_2');
    expect(s1.nextStageId).toBe(s2.id);
    expect(s2.nextStageId).toBeNull();
    expect(p.startStageId).toBe(s1.id);
    expect(p.assets).toHaveLength(1);
    const bg = p.assets[0];
    expect(bg.kind).toBe('background');
    expect(bg.mime).toBe('image/svg+xml');
    expect(bg.url.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(bg.fileName).toBe('bg/writer_placeholder.svg');
    expect(s1.backgroundAssetId).toBe(bg.id);
    expect(s2.backgroundAssetId).toBe(bg.id);
    // 角色：明里新增；我 使用空白工程的现成 “me”
    expect(p.characters.filter((c) => c.displayName === '明里' && c.kind === 'adv')).toHaveLength(1);
    const me = p.characters.find((c) => c.displayName === '我');
    expect(me?.id).toBe('me');
    expect(plan.summary.charactersAdded).toBe(1);
    // 事件顺序与时间
    expect(s1.events.map((e) => e.type)).toEqual(['dialogue', 'dialogue', 'dialogue', 'choice']);
    expect(s1.events[0]).toMatchObject({ start: 1, duration: 2.8, characterId: 'narrator', text: '雨声敲在玻璃上。' });
    expect(s1.events[1]).toMatchObject({ start: 3.8, duration: 2.4, text: '你终于来了。' });
    const choice = s1.events[3];
    expect(choice.type).toBe('choice');
    if (choice.type === 'choice') {
      expect(choice.options.map((o) => o.text)).toEqual(['把伞递给她', '先买一杯热咖啡']);
      expect(choice.options[0].targetStageId).toBe(s2.id);
      expect(choice.options[1].targetStageId).toBe(s2.id);
    }
    expect(plan.summary).toMatchObject({
      scripts: 1,
      skippedScripts: 0,
      scenes: 2,
      dialogues: 3,
      narrations: 1,
      choices: 1,
      options: 2,
      autoTargets: 1,
      notesImported: 1,
      notesNotImported: 0,
      notesFile: 'writer_notes.rpy',
      placeholderAsset: true,
    });
    const noteFile = p.customFiles.find((f) => f.name === 'writer_notes.rpy');
    expect(noteFile).toBeTruthy();
    expect(noteFile?.content).toContain('# 一个关于雨夜便利店的灵感。');
    expect(noteFile?.content.split('\n').every((line) => line === '' || line.startsWith('#'))).toBe(true);
    expect(plan.warnings.some((w) => w.includes('说明 / 注释'))).toBe(true);
  });

  it('追加到现有工程：保留原舞台，追加导入舞台并复用已有角色 / 目标', () => {
    const current = createSeedProject();
    const text = [
      '【场景】雨夜便利店',
      '明里：来天台吧。',
      '【选项】去哪边？',
      '- 去天台 -> 天台 · 月与夜风',
      '- 去旧校舍',
      '【场景】天台新篇',
      '旁白：夜风很轻。',
    ].join('\n');
    const result = planWriterImport(makeDraft([{ title: '新篇', text }], '被忽略的名字'), current, 'append');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const p = result.plan.project;
    expect(p.name).toBe(current.name);
    expect(p.stages).toHaveLength(current.stages.length + 2);
    expect(p.startStageId).toBe(current.startStageId);
    expect(p.stages.slice(0, current.stages.length).map((s) => s.id)).toEqual(current.stages.map((s) => s.id));
    const imported = p.stages.slice(current.stages.length);
    const existingRooftop = current.stages.find((s) => s.name === '天台 · 月与夜风')!;
    const choice = imported[0].events.find((e) => e.type === 'choice');
    expect(choice?.type).toBe('choice');
    if (choice && choice.type === 'choice') {
      expect(choice.options[0].targetStageId).toBe(existingRooftop.id);
      expect(choice.options[1].targetStageId).toBe(imported[1].id);
    }
    // 明里复用，不新增；新角色只有旁白（空白工程已有 narrator 时无新增）
    expect(p.characters.filter((c) => c.displayName === '明里' && c.kind === 'adv')).toHaveLength(1);
    expect(result.plan.summary.charactersAdded).toBe(0);
    expect(p.assets.length).toBe(current.assets.length + 1);
    expect(imported[0].label).toMatch(/^stage_/);
    expect(imported[1].nextStageId).toBeNull();
  });

  it('提示缺失目标与未指定目标的选项；没有正文时给出错误', () => {
    const text = [
      '【场景】第一幕',
      '【选项】怎么办？',
      '- 选项甲 -> 不存在的场景',
      '- 选项乙',
      '旁白：选项后面还有旁白。',
    ].join('\n');
    const result = planWriterImport(makeDraft([{ title: '测试', text }]), createSeedProject(), 'new');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.plan.summary.autoTargets).toBe(0);
      expect(result.plan.warnings.some((w) => w.includes('不存在的场景'))).toBe(true);
      expect(result.plan.warnings.some((w) => w.includes('未指定目标舞台'))).toBe(true);
      const choice = result.plan.project.stages[0].events.find((e) => e.type === 'choice');
      if (choice?.type === 'choice') {
        expect(choice.options.every((o) => o.targetStageId === null)).toBe(true);
      }
    }
    const empty = planWriterImport(makeDraft([{ title: '空稿', text: '【场景】只有标题\n' }]), createSeedProject(), 'new');
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.error).toContain('没有可导入');
    const noNotes = planWriterImport(makeDraft([{ title: '只有正文', text: '【场景】一\n旁白：你好。' }]), createSeedProject(), 'new', { includeNotes: false });
    expect(noNotes.ok).toBe(true);
    if (noNotes.ok) {
      expect(noNotes.plan.summary.notesImported).toBe(0);
      expect(noNotes.plan.summary.notesNotImported).toBe(1);
      expect(noNotes.plan.project.customFiles).toEqual([]);
    }
  });

  it('占位背景为不含文字的 SVG，便于 Ren\'Py 8.x 与浏览器预览共用', () => {
    const svg = writerPlaceholderSvg();
    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('width="1920" height="1080"');
    expect(svg).not.toContain('<text');
    expect(svg).not.toContain('<foreignObject');
  });
});
