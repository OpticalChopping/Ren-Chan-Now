import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { createSeedProject } from '../src/seed';
import type { Asset } from '../src/types';
import { compileProject } from '../src/lib/compiler';
import { validateProject } from '../src/lib/validator';
import { buildExportReadme, buildRenpyZip } from '../src/lib/exporter';
import { inferAssetKind } from '../src/lib/assets';
import {
  DEFAULT_TYPOGRAPHY,
  cssFontFamily,
  fontFamilyForId,
  getTypography,
  normalizeTypography,
} from '../src/lib/fonts';
import {
  QUICK_EFFECT_PRESETS,
  createPresetEffectEvent,
  createPresetSfxEvent,
} from '../src/lib/factories';

function fontAsset(id: string, name: string, fileName: string): Asset {
  return {
    id,
    name,
    kind: 'font',
    fileName,
    mime: 'font/ttf',
    url: 'data:font/ttf;base64,AA==',
    size: 4,
    tags: ['字体'],
    source: 'upload',
    createdAt: 1,
  };
}

describe('字体与排版', () => {
  it('字体素材按扩展名识别，旧工程字体设置归一化为默认值', () => {
    expect(inferAssetKind({ name: '明体.ttf' } as File)).toBe('font');
    expect(inferAssetKind({ name: 'Hand.OTF' } as File)).toBe('font');
    expect(normalizeTypography(undefined)).toEqual(DEFAULT_TYPOGRAPHY);
    expect(normalizeTypography({ advFontId: 'font-a', nvlFontId: '' })).toEqual({ advFontId: 'font-a', nvlFontId: null });
    const project = createSeedProject();
    (project as unknown as { typography?: unknown }).typography = undefined;
    expect(getTypography(project)).toEqual(DEFAULT_TYPOGRAPHY);
  });

  it('浏览器字体族由素材 id 稳定派生，CSS 栈引用已配置字体', () => {
    const project = createSeedProject();
    const font = fontAsset('font-adv', 'Adv', 'fonts/adv.ttf');
    project.assets.push(font);
    const family = fontFamilyForId(font.id);
    expect(family).toBe(fontFamilyForId(font.id));
    expect(family).toMatch(/^StageLabFont_font_adv_/);
    expect(cssFontFamily(project, font.id)).toContain(`"${family}"`);
    expect(cssFontFamily(project, 'missing')).toBeUndefined();
  });

  it('编译生成 ADV / NVL 全局 style 字体与角色字体、台词颜色', () => {
    const project = createSeedProject();
    project.assets.push(
      fontAsset('font-adv', 'Adv', 'fonts/adv.ttf'),
      fontAsset('font-nvl', 'Nvl', 'fonts/nvl.ttf'),
      fontAsset('font-hero', 'Hero', 'fonts/hero.otf'),
      fontAsset('font-nvl-char', 'NvlChar', 'fonts/nvl_char.otf'),
    );
    project.typography = { advFontId: 'font-adv', nvlFontId: 'font-nvl' };
    const akari = project.characters.find((c) => c.id === 'akari')!;
    akari.fontId = 'font-hero';
    akari.textColor = '#ffeecc';
    const shizukuNvl = project.characters.find((c) => c.id === 'shizuku_nvl')!;
    shizukuNvl.fontId = 'font-nvl-char';

    const chars = compileProject(project).files['stage_characters.rpy'];
    expect(chars).toContain(
      'define akari = Character("明里", color="#ffbf85", what_color="#ffeecc", who_font="fonts/hero.otf", what_font="fonts/hero.otf")',
    );
    expect(chars).toContain(
      'define shizuku_nvl = Character("雫", color="#8ed8ff", kind=nvl, who_font="fonts/nvl_char.otf", what_font="fonts/nvl_char.otf")',
    );
    expect(chars).toContain('style say_dialogue:\n    font "fonts/adv.ttf"');
    expect(chars).toContain('style say_label:\n    font "fonts/adv.ttf"');
    expect(chars).toContain('style nvl_dialogue:\n    font "fonts/nvl.ttf"');
    expect(chars).toContain('style nvl_label:\n    font "fonts/nvl.ttf"');
    expect(chars).toContain('style nvl_thought:\n    font "fonts/nvl.ttf"');
  });

  it('为自定义字体 / 颜色的旁白生成 Character(None, …)', () => {
    const project = createSeedProject();
    project.assets.push(fontAsset('font-story', 'Story', 'fonts/story.ttf'));
    const nvlNarrator = project.characters.find((c) => c.id === 'narrator_nvl')!;
    nvlNarrator.fontId = 'font-story';
    nvlNarrator.textColor = '#aabbcc';
    const chars = compileProject(project).files['stage_characters.rpy'];
    expect(chars).toContain(
      'define narrator_nvl = Character(None, what_color="#aabbcc", kind=nvl, who_font="fonts/story.ttf", what_font="fonts/story.ttf")',
    );
    // 未自定义的 ADV 旁白仍保留 Ren'Py 原生 narrator
    expect(chars).not.toContain('define narrator = Character');
  });

  it('关闭注释时仍保留字体 style 语句，且不输出注释', () => {
    const project = createSeedProject();
    project.assets.push(fontAsset('font-adv', 'Adv', 'fonts/adv.ttf'));
    project.typography = { advFontId: 'font-adv', nvlFontId: null };
    const chars = compileProject(project, { annotations: false }).files['stage_characters.rpy'];
    expect(chars.split('\n').some((line) => line.trim().startsWith('#'))).toBe(false);
    expect(chars).toContain('style say_dialogue:\n    font "fonts/adv.ttf"');
    expect(chars).not.toContain('style nvl_dialogue:');
  });

  it('缺失或非法字体引用回退默认字体，并由体检给出警告', () => {
    const project = createSeedProject();
    project.assets.push(fontAsset('font-bad', 'Bad', 'fonts/bad.woff'));
    project.typography = { advFontId: 'missing-adv', nvlFontId: 'font-bad' };
    project.characters.find((c) => c.id === 'akari')!.fontId = 'missing-char-font';
    const chars = compileProject(project).files['stage_characters.rpy'];
    expect(chars).not.toContain('who_font=');
    expect(chars).not.toContain('style say_dialogue:');
    expect(chars).not.toContain('style nvl_dialogue:');
    const issues = validateProject(project);
    const codes = new Set(issues.map((i) => i.code));
    expect(codes.has('character-font')).toBe(true);
    expect(codes.has('typography-font-missing')).toBe(true);
    expect(codes.has('font-format')).toBe(true);
  });

  it('快捷预设效果与音效事件携带合理默认值', () => {
    expect(QUICK_EFFECT_PRESETS.map((p) => p.effect)).toEqual(['flash', 'shake', 'zoom', 'blur', 'letterbox']);
    const effect = createPresetEffectEvent('shake', 3.26, { duration: 1.2, intensity: 0.7 });
    expect(effect).toMatchObject({
      type: 'effect',
      effect: 'shake',
      start: 3.3,
      duration: 1.2,
      intensity: 0.7,
    });
    expect(effect.note).toContain('右键快捷添加');
    const project = createSeedProject();
    const sfx = project.assets.find((a) => a.kind === 'sfx')!;
    const event = createPresetSfxEvent(project, sfx.id, 4.24);
    expect(event).toMatchObject({
      type: 'audio',
      channel: 'sfx',
      action: 'play',
      assetId: sfx.id,
      start: 4.2,
      volume: 0.6,
    });
    expect(createPresetSfxEvent(project, 'missing-sfx', 0)).toBeNull();
    expect(createPresetSfxEvent(project, project.assets.find((a) => a.kind === 'background')!.id, 0)).toBeNull();
  });

  it('导出 ZIP 包含字体文件、style 与 README 字体说明', async () => {
    const project = createSeedProject();
    project.assets.push(fontAsset('font-adv', 'Adv', 'fonts/adv.ttf'), fontAsset('font-nvl', 'Nvl', 'fonts/nvl.ttf'));
    project.typography = { advFontId: 'font-adv', nvlFontId: 'font-nvl' };
    const loader = async (asset: Asset) => new Blob([`DATA:${asset.id}`], { type: 'application/octet-stream' });
    const { blob, files } = await buildRenpyZip(project, { loader });
    expect(files).toContain('game/fonts/adv.ttf');
    expect(files).toContain('game/fonts/nvl.ttf');
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const zipNames = Object.keys(zip.files);
    const charsName = zipNames.find((n) => n.endsWith('/game/stage_characters.rpy'))!;
    const chars = await zip.files[charsName].async('string');
    expect(chars).toContain('style say_dialogue:\n    font "fonts/adv.ttf"');
    expect(chars).toContain('style nvl_dialogue:\n    font "fonts/nvl.ttf"');
    const fontName = zipNames.find((n) => n.endsWith('/game/fonts/adv.ttf'))!;
    expect(await zip.files[fontName].async('string')).toBe('DATA:font-adv');
    const readme = buildExportReadme(project);
    expect(readme).toContain('字体与排版');
    expect(readme).toContain('game/fonts/');
    expect(readme).toContain('what_font');
  });
});
