/* ------------------------------------------------------------------------------------------------
 * 「墨稿」写作 App → StageLab 导入
 *
 * 写作 App 导出的 .stagewriter.json 是纯 JSON：
 *   { format: 'stagelab-writer', version: 1, project: { name, author?, scripts: [...], notes: [...] } }
 * 每个 script 的 text 使用面向手机输入的「简写剧本」：
 *   【场景】黄昏教室
 *   旁白：放学后的教室，夕阳斜照。
 *   明里：喂——发什么呆呢？
 *   【选项】要怎么做？
 *   - 和明里一起上天台 -> 天台的月光
 *   - 去旧校舍找雫
 *
 * 本模块把纯文本解析为结构化 blocks，再转成 StageLab 的 Stage / DialogueEvent / ChoiceEvent。
 * 解析与转换都是纯函数，供导入预览、Store 导入与单元测试共用。
 * ---------------------------------------------------------------------------------------------- */
import type { Asset, CharacterDef, ChoiceEvent, DialogueEvent, Project, Stage, StageEvent } from '../types';
import { createBlankProject } from '../seed';
import { labelOfStage } from './compiler';
import {
  uid,
  uniqueAssetFileName,
  uniqueStageName,
  uniqueValue,
} from './factories';

export const WRITER_FORMAT = 'stagelab-writer';
export const WRITER_VERSION = 1;

export interface WriterScriptDraft {
  id?: string;
  title?: string;
  text: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface WriterNoteDraft {
  id?: string;
  text: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface WriterProjectDraft {
  name?: string;
  author?: string;
  scripts: WriterScriptDraft[];
  notes?: WriterNoteDraft[];
}

export interface WriterDraft {
  format: typeof WRITER_FORMAT;
  version: number;
  exportedAt?: string;
  project: WriterProjectDraft;
}

export interface WriterSceneBlockDialogue {
  kind: 'dialogue' | 'narration';
  characterName?: string;
  text: string;
}

export interface WriterChoiceOptionDraft {
  text: string;
  targetTitle?: string;
}

export interface WriterSceneBlockChoice {
  kind: 'choice';
  prompt: string;
  options: WriterChoiceOptionDraft[];
}

export type WriterSceneBlock = WriterSceneBlockDialogue | WriterSceneBlockChoice;

export interface WriterSceneDraft {
  title: string;
  blocks: WriterSceneBlock[];
}

export interface ParsedWriterScript {
  title: string;
  scenes: WriterSceneDraft[];
  warnings: string[];
}

export interface WriterImportSummary {
  scripts: number;
  skippedScripts: number;
  scenes: number;
  dialogues: number;
  narrations: number;
  choices: number;
  options: number;
  autoTargets: number;
  charactersAdded: number;
  placeholderAsset: boolean;
  notesNotImported: number;
  notesImported: number;
  notesFile?: string;
}

export interface WriterImportedStage {
  id: string;
  name: string;
  label: string;
  scriptTitle: string;
  sceneTitle: string;
}

export interface WriterImportPlan {
  project: Project;
  mode: 'new' | 'append';
  projectName: string;
  importedStages: WriterImportedStage[];
  summary: WriterImportSummary;
  warnings: string[];
}

export type WriterImportResult = { ok: true; plan: WriterImportPlan } | { ok: false; error: string };

export interface WriterImportOptions {
  /** 把灵感便签保存为手写注释文件（writer_notes.rpy）；默认 true */
  includeNotes?: boolean;
}

export type WriterDraftParseResult = { ok: true; draft: WriterDraft } | { ok: false; error: string };

const SCENE_PATTERNS: RegExp[] = [
  /^【场景】\s*(.*?)\s*$/,
  /^【场景[:：]\s*(.*?)\s*】\s*$/,
  /^\[场景\]\s*(.*?)\s*$/,
];
const CHOICE_PATTERNS: RegExp[] = [
  /^【选项】\s*(.*?)\s*$/,
  /^【选项[:：]\s*(.*?)\s*】\s*$/,
  /^\[选项\]\s*(.*?)\s*$/,
];
const OPTION_RE = /^[-*•－]\s+(.+?)\s*$/;
const TARGET_SPLIT_RE = /^(.*?)\s*(?:->|→|⇒)\s*(.+?)\s*$/;
const NAME_RE = /^[\p{L}\p{N}_·・ .\-]{1,16}$/u;
const NARRATOR_NAMES = new Set(['旁白', 'narrator']);
const META_NAMES = new Set(['注', '注释', '说明', '提示', '备注', '设定', '备忘']);
const CHARACTER_COLORS = ['#ffbf85', '#a7c7ff', '#ffd479', '#9fe6c2', '#e2b6ff', '#ff9fb2', '#9ed8ff', '#f5c98a'];

function matchSceneHeading(line: string): string | null {
  for (const re of SCENE_PATTERNS) {
    const m = line.match(re);
    if (m) return m[1]?.trim() ?? '';
  }
  return null;
}

function matchChoiceHeading(line: string): string | null {
  for (const re of CHOICE_PATTERNS) {
    const m = line.match(re);
    if (m) return m[1]?.trim() ?? '';
  }
  return null;
}

function parseDialogueLine(line: string): { characterName: string; text: string } | null {
  const idx = line.search(/[：:]/);
  if (idx <= 0) return null;
  const name = line.slice(0, idx).trim();
  const text = line.slice(idx + 1).trim();
  if (!name || !text || !NAME_RE.test(name)) return null;
  return { characterName: name, text };
}

/**
 * 解析一段「简写剧本」文本。
 * 规则容错：未识别的行按旁白处理；`//` 开头为注释；`【场景】` 切分场景；
 * `【选项】` + 后续 `- 选项` 组成选择；选项末尾的 `-> 场景标题` 指定跳转目标。
 */
export function parseWriterScriptText(text: string, fallbackTitle = '未命名场景'): { scenes: WriterSceneDraft[]; warnings: string[] } {
  const warnings: string[] = [];
  const scenes: WriterSceneDraft[] = [];
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  let current: WriterSceneDraft | null = null;
  let pendingChoice: { prompt: string; options: WriterChoiceOptionDraft[]; lineNo: number } | null = null;
  let sceneCount = 0;

  const ensureScene = (title?: string): WriterSceneDraft => {
    if (current) return current;
    sceneCount += 1;
    current = { title: title || fallbackTitle || `场景 ${sceneCount}`, blocks: [] };
    scenes.push(current);
    return current;
  };

  const pushToScene = (block: WriterSceneBlock, title?: string) => {
    ensureScene(title).blocks.push(block);
  };

  const flushChoice = () => {
    if (!pendingChoice) return;
    const choice = pendingChoice;
    pendingChoice = null;
    if (!choice.options.length) {
      warnings.push(`第 ${choice.lineNo} 行的「选项」没有以「- 」开头的选项，已忽略。`);
      return;
    }
    pushToScene({
      kind: 'choice',
      prompt: choice.prompt || '要怎么做？',
      options: choice.options,
    });
  };

  for (let i = 0; i < lines.length; i += 1) {
    const lineNo = i + 1;
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (/^\s*\/\//.test(rawLine)) continue;

    const sceneHeading = matchSceneHeading(trimmed);
    if (sceneHeading !== null) {
      flushChoice();
      sceneCount += 1;
      current = {
        title: sceneHeading || `场景 ${sceneCount}`,
        blocks: [],
      };
      scenes.push(current);
      continue;
    }

    const choiceHeading = matchChoiceHeading(trimmed);
    if (choiceHeading !== null) {
      flushChoice();
      pendingChoice = { prompt: choiceHeading, options: [], lineNo };
      continue;
    }

    const optionMatch = trimmed.match(OPTION_RE);
    if (optionMatch) {
      if (!pendingChoice) {
        warnings.push(`第 ${lineNo} 行以「- 」开头，但前面没有「【选项】」；已按旁白导入：${trimmed}`);
        pushToScene({ kind: 'narration', text: trimmed });
        continue;
      }
      let optionText = optionMatch[1].trim();
      let targetTitle: string | undefined;
      const targetMatch = optionText.match(TARGET_SPLIT_RE);
      if (targetMatch) {
        optionText = targetMatch[1].trim();
        targetTitle = targetMatch[2].trim() || undefined;
      }
      if (!optionText) {
        warnings.push(`第 ${lineNo} 行的选项文字为空，已忽略。`);
        continue;
      }
      pendingChoice.options.push(targetTitle ? { text: optionText, targetTitle } : { text: optionText });
      continue;
    }

    flushChoice();

    const dialogue = parseDialogueLine(trimmed);
    if (dialogue) {
      if (NARRATOR_NAMES.has(dialogue.characterName)) {
        pushToScene({ kind: 'narration', text: dialogue.text });
      } else if (META_NAMES.has(dialogue.characterName)) {
        warnings.push(`第 ${lineNo} 行是「${dialogue.characterName}：」说明 / 注释，未导入。如需保留请写成旁白或在写作 App 的灵感便签中记录。`);
      } else {
        pushToScene({ kind: 'dialogue', characterName: dialogue.characterName, text: dialogue.text });
      }
      continue;
    }

    pushToScene({ kind: 'narration', text: trimmed });
  }
  flushChoice();

  const nonEmpty = scenes.filter((scene) => scene.blocks.length > 0);
  for (const scene of scenes) {
    if (!scene.blocks.length) warnings.push(`场景「${scene.title}」没有正文，已跳过。`);
  }
  if (!nonEmpty.length) warnings.push('剧本没有可导入的正文（空场景已跳过）。');
  return { scenes: nonEmpty, warnings };
}

/** 校验并规范化写作 App 导出的 .stagewriter.json。 */
export function parseWriterDraft(raw: unknown): WriterDraftParseResult {
  if (!raw || typeof raw !== 'object') return { ok: false, error: '文件内容不是 JSON 对象。' };
  const data = raw as Record<string, unknown>;
  if (data.format !== WRITER_FORMAT) {
    return { ok: false, error: '这不是「墨稿」写作 App 导出的 .stagewriter.json（缺少 format: "stagelab-writer"）。' };
  }
  const version = Number(data.version);
  if (!Number.isFinite(version) || version < 1) return { ok: false, error: '写作 App 文件版本无效。' };
  const project = data.project as Record<string, unknown> | undefined;
  if (!project || typeof project !== 'object') return { ok: false, error: '缺少 project 数据。' };
  if (!Array.isArray(project.scripts)) return { ok: false, error: 'project.scripts 必须是数组；请在写作 App 中通过「导出 → 导出给 StageLab」重新生成。' };
  const scripts: WriterScriptDraft[] = [];
  for (let i = 0; i < project.scripts.length; i += 1) {
    const s = project.scripts[i] as Record<string, unknown>;
    if (!s || typeof s !== 'object' || typeof s.text !== 'string') {
      return { ok: false, error: `第 ${i + 1} 个手稿缺少 text 字段。` };
    }
    scripts.push({
      id: typeof s.id === 'string' ? s.id : undefined,
      title: typeof s.title === 'string' ? s.title : undefined,
      text: s.text,
      createdAt: typeof s.createdAt === 'string' ? s.createdAt : undefined,
      updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : undefined,
    });
  }
  if (!scripts.length) return { ok: false, error: '写作 App 文件中没有任何手稿（scripts 为空）。请先写一段剧本再导出。' };
  const notes: WriterNoteDraft[] = [];
  if (Array.isArray(project.notes)) {
    for (const n of project.notes as Array<Record<string, unknown>>) {
      if (n && typeof n === 'object' && typeof n.text === 'string') {
        notes.push({
          id: typeof n.id === 'string' ? n.id : undefined,
          text: n.text,
          createdAt: typeof n.createdAt === 'string' ? n.createdAt : undefined,
          updatedAt: typeof n.updatedAt === 'string' ? n.updatedAt : undefined,
        });
      }
    }
  }
  return {
    ok: true,
    draft: {
      format: WRITER_FORMAT,
      version,
      exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : undefined,
      project: {
        name: typeof project.name === 'string' ? project.name : undefined,
        author: typeof project.author === 'string' ? project.author : undefined,
        scripts,
        notes,
      },
    },
  };
}

/** 生成导入用的中性占位背景（SVG data URL；Ren'Py 8.x 支持 SVG 图片，且不含文字元素）。 */
export function writerPlaceholderSvg(): string {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">',
    '  <defs>',
    '    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">',
    '      <stop offset="0" stop-color="#1b2436"/>',
    '      <stop offset="0.55" stop-color="#2b2a45"/>',
    '      <stop offset="1" stop-color="#49373f"/>',
    '    </linearGradient>',
    '    <radialGradient id="glow" cx="0.72" cy="0.28" r="0.55">',
    '      <stop offset="0" stop-color="#ffb57d" stop-opacity="0.42"/>',
    '      <stop offset="1" stop-color="#ffb57d" stop-opacity="0"/>',
    '    </radialGradient>',
    '  </defs>',
    '  <rect width="1920" height="1080" fill="url(#g)"/>',
    '  <rect width="1920" height="1080" fill="url(#glow)"/>',
    '  <circle cx="1378" cy="302" r="118" fill="#ffe0b0" opacity="0.18"/>',
    '  <circle cx="1378" cy="302" r="64" fill="#ffe0b0" opacity="0.25"/>',
    '  <path d="M0 760 C 320 690 620 760 960 720 C 1280 682 1580 744 1920 690 L 1920 1080 L 0 1080 Z" fill="#0f1420" opacity="0.62"/>',
    '  <path d="M0 840 C 380 790 700 838 1060 804 C 1420 770 1680 826 1920 798 L 1920 1080 L 0 1080 Z" fill="#090d16" opacity="0.82"/>',
    '  <rect x="80" y="80" width="1760" height="920" fill="none" stroke="#ffe0b0" stroke-opacity="0.18" stroke-width="2"/>',
    '</svg>',
  ].join('\n');
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

function asciiSlug(input: string): string {
  return String(input || '')
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
}

interface FlatScene {
  scriptTitle: string;
  scriptIndex: number;
  scene: WriterSceneDraft;
  globalIndex: number;
  sceneIndexInScript: number;
  stageId?: string;
  originalTitle: string;
}

/**
 * 把写作 App 草稿转换为 StageLab 工程计划（不修改入参）。
 * mode=new：基于空白工程替换为导入的舞台（当前工程会被替换）；
 * mode=append：保留当前工程，把导入舞台追加到末尾，并补充角色 / 占位背景资产。
 */
export function planWriterImport(
  draft: WriterDraft,
  current: Project,
  mode: 'new' | 'append',
  options: WriterImportOptions = {},
): WriterImportResult {
  const includeNotes = options.includeNotes !== false;
  const warnings: string[] = [];
  const project: Project = mode === 'new'
    ? createBlankProject(draft.project.name?.trim() || draft.project.scripts[0]?.title || '写作手稿')
    : structuredClone(current);
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const summary: WriterImportSummary = {
    scripts: 0,
    skippedScripts: 0,
    scenes: 0,
    dialogues: 0,
    narrations: 0,
    choices: 0,
    options: 0,
    autoTargets: 0,
    charactersAdded: 0,
    placeholderAsset: false,
    notesNotImported: Array.isArray(draft.project.notes) && !includeNotes ? draft.project.notes.length : 0,
    notesImported: 0,
  };

  if (mode === 'new') {
    project.stages = [];
    project.startStageId = null;
    project.name = draft.project.name?.trim() || draft.project.scripts[0]?.title?.trim() || '写作手稿';
    project.subtitle = 'FROM STAGELAB WRITER';
    project.author = draft.project.author?.trim() || '';
    project.features = [];
    project.uiButtons = [];
    project.scriptOverrides = {};
    project.customFiles = [];
    project.variables = [];
    project.assets = [];
    project.createdAt = nowIso;
    project.updatedAt = nowIso;
  }

  // Ensure default ADV narrator exists.
  let narrator = project.characters.find((c) => c.id === 'narrator' && c.kind === 'adv');
  if (!narrator) {
    narrator = {
      id: 'narrator',
      displayName: '旁白',
      color: '#cfd5e6',
      kind: 'adv',
      isNarrator: true,
      description: '写作 App 导入时自动补齐的旁白角色。',
    };
    project.characters.push(narrator);
  }

  // Parse scripts.
  const flatScenes: FlatScene[] = [];
  const perScriptSceneMaps = new Map<number, Map<string, FlatScene>>();
  let globalIndex = 0;
  for (let scriptIndex = 0; scriptIndex < draft.project.scripts.length; scriptIndex += 1) {
    const script = draft.project.scripts[scriptIndex];
    const scriptTitle = (script.title || `手稿 ${scriptIndex + 1}`).trim();
    const parsed = parseWriterScriptText(script.text, scriptTitle);
    warnings.push(...parsed.warnings.map((w) => `脚本「${scriptTitle}」：${w}`));
    if (!parsed.scenes.length) {
      summary.skippedScripts += 1;
      continue;
    }
    summary.scripts += 1;
    const sceneMap = new Map<string, FlatScene>();
    perScriptSceneMaps.set(scriptIndex, sceneMap);
    parsed.scenes.forEach((scene, sceneIndexInScript) => {
      const originalTitle = scene.title.trim();
      const flat: FlatScene = {
        scriptTitle,
        scriptIndex,
        scene,
        globalIndex,
        sceneIndexInScript,
        originalTitle,
      };
      flatScenes.push(flat);
      if (!sceneMap.has(originalTitle)) sceneMap.set(originalTitle, flat);
      globalIndex += 1;
    });
  }
  if (!flatScenes.length) {
    return { ok: false, error: '没有可导入的剧本内容。请在手稿中使用「【场景】标题」和正文后再导出。' };
  }

  // StageLab 的「导入」不考虑空脚本中的 notes；在摘要中保留 notesNotImported 以提示用户。
  // Existing stage lookup for append mode (option targets can jump to existing stages by name/label).
  const existingStageLookup = new Map<string, string>();
  if (mode === 'append') {
    for (const stage of current.stages) {
      if (!existingStageLookup.has(stage.name.trim())) existingStageLookup.set(stage.name.trim(), stage.id);
      if (!existingStageLookup.has(stage.label.trim())) existingStageLookup.set(stage.label.trim(), stage.id);
    }
  }

  // Placeholder background (one per import).
  const placeholderId = uid('asset');
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(writerPlaceholderSvg())}`;
  const placeholderAsset: Asset = {
    id: placeholderId,
    name: uniqueValue('写作导入 · 占位背景', new Set(project.assets.map((a) => a.name))),
    kind: 'background',
    fileName: uniqueAssetFileName(project, 'bg', 'writer_placeholder', 'svg'),
    mime: 'image/svg+xml',
    url: svgUrl,
    width: 1920,
    height: 1080,
    size: svgUrl.length,
    tags: ['写作导入', '占位背景'],
    description: '由「墨稿」写作 App 导入时生成的占位背景；可在舞台设置中替换为主背景。',
    source: 'upload',
    createdAt: now,
  };
  project.assets.push(placeholderAsset);
  summary.placeholderAsset = true;

  // Characters: map existing display names / ids; narrator for 旁白.
  const charByName = new Map<string, CharacterDef>();
  const narratorAdv = project.characters.find((c) => c.id === 'narrator' && c.kind === 'adv')!;
  for (const c of project.characters) {
    if (c.kind !== 'adv' || c.isNarrator) continue;
    const key = normalizeName(c.displayName);
    if (key && !charByName.has(key)) charByName.set(key, c);
  }
  let narratorColorIndex = 0;
  const resolveCharacter = (name: string): CharacterDef => {
    const key = normalizeName(name);
    const existing = charByName.get(key);
    if (existing) return existing;
    // 自动创建的角色使用可预测的 char / char_2 … id（与显示名解耦，避免中文名生成空 slug 或关键字冲突）。
    const id = uniqueValue('char', new Set(project.characters.map((c) => c.id)));
    const color = CHARACTER_COLORS[narratorColorIndex % CHARACTER_COLORS.length];
    narratorColorIndex += 1;
    const character: CharacterDef = {
      id,
      displayName: name.trim(),
      color,
      kind: 'adv',
      description: '由「墨稿」写作 App 导入时自动创建。',
    };
    project.characters.push(character);
    charByName.set(key, character);
    summary.charactersAdded += 1;
    return character;
  };

  // First pass: create stages with empty events (needed for option target resolution).
  const usedLabels = new Set(project.stages.map((s) => labelOfStage(s)));
  const baseStageCount = project.stages.length;
  for (const flat of flatScenes) {
    const stageId = uid('stage');
    flat.stageId = stageId;
    const rawName = flat.scene.title.trim() || `场景 ${flat.globalIndex + 1}`;
    const name = uniqueStageName(project, rawName);
    const slug = asciiSlug(rawName);
    const label = uniqueValue(`stage_${slug || 'writer'}`, usedLabels);
    usedLabels.add(label);
    const graph = {
      x: 70 + ((baseStageCount + flat.globalIndex) % 3) * 320,
      y: 70 + Math.floor((baseStageCount + flat.globalIndex) / 3) * 180,
    };
    const stage: Stage = {
      id: stageId,
      name,
      label,
      description: `由写作 App 导入 · 脚本「${flat.scriptTitle}」${flat.scene.title ? ` · 场景「${flat.scene.title}」` : ''}`,
      backgroundAssetId: placeholderId,
      transition: 'fade',
      duration: 20,
      events: [],
      nextStageId: null,
      graph,
      createdAt: now,
      updatedAt: now,
    };
    project.stages.push(stage);
  }
  flatScenes.forEach((flat, index) => {
    const stage = project.stages.find((s) => s.id === flat.stageId)!;
    stage.nextStageId = flatScenes[index + 1]?.stageId ?? null;
  });

  // Option target lookup (scene title within same script → any imported scene → existing stage name/label).
  const globalTitleLookup = new Map<string, string>();
  for (const flat of flatScenes) {
    if (!globalTitleLookup.has(flat.originalTitle)) globalTitleLookup.set(flat.originalTitle, flat.stageId!);
  }
  const findTarget = (flat: FlatScene, targetTitle: string | undefined): { id: string | null; missing?: string } => {
    if (!targetTitle) return { id: null };
    const target = targetTitle.trim();
    const scriptHit = perScriptSceneMaps.get(flat.scriptIndex)?.get(target);
    if (scriptHit?.stageId) return { id: scriptHit.stageId };
    const globalHit = globalTitleLookup.get(target);
    if (globalHit) return { id: globalHit };
    const existing = existingStageLookup.get(target);
    if (existing) return { id: existing };
    return { id: null, missing: target };
  };

  // Second pass: events.
  for (let flatIdx = 0; flatIdx < flatScenes.length; flatIdx += 1) {
    const flat = flatScenes[flatIdx];
    const stage = project.stages.find((s) => s.id === flat.stageId)!;
    const events: StageEvent[] = [];
    let cursor = 1.0;
    const blocks = flat.scene.blocks;
    for (let blockIdx = 0; blockIdx < blocks.length; blockIdx += 1) {
      const block = blocks[blockIdx];
      if (block.kind === 'narration' || block.kind === 'dialogue') {
        const character = block.kind === 'narration' ? narratorAdv : resolveCharacter(block.characterName || '');
        const event: DialogueEvent = {
          id: uid('evt'),
          type: 'dialogue',
          start: Math.round(cursor * 10) / 10,
          duration: block.kind === 'narration' ? 2.8 : 2.4,
          characterId: character.id,
          text: block.text,
        };
        events.push(event);
        cursor += event.duration;
        if (block.kind === 'narration') summary.narrations += 1;
        else summary.dialogues += 1;
        continue;
      }
      if (block.kind !== 'choice') continue;
      // choice
      const isLastBlock = blockIdx === blocks.length - 1;
      const nextFlat = isLastBlock ? flatScenes[flatIdx + 1] : undefined;
      const opts = block.options.map((opt) => {
        let targetStageId: string | null = null;
        let autoTarget = false;
        if (opt.targetTitle) {
          const res = findTarget(flat, opt.targetTitle);
          if (res.missing) {
            warnings.push(
              `脚本「${flat.scriptTitle}」场景「${flat.scene.title}」：选项「${opt.text}」的目标「${res.missing}」没有匹配到场景标题或已有舞台，已留空。`,
            );
          }
          targetStageId = res.id;
        } else if (isLastBlock && nextFlat?.stageId) {
          targetStageId = nextFlat.stageId;
          autoTarget = true;
          summary.autoTargets += 1;
        }
        return { targetStageId, autoTarget, text: opt.text };
      });
      const choice: ChoiceEvent = {
        id: uid('evt'),
        type: 'choice',
        start: Math.round(cursor * 10) / 10,
        duration: 3.2,
        prompt: block.prompt,
        nvlMenu: false,
        options: opts.map((opt) => ({
          id: uid('opt'),
          text: opt.text,
          targetStageId: opt.targetStageId,
          actions: [],
        })),
      };
      events.push(choice);
      summary.choices += 1;
      summary.options += block.options.length;
      cursor += choice.duration;
      const untargeted = opts.filter((o) => !o.targetStageId).length;
      if (untargeted > 0) {
        warnings.push(
          `脚本「${flat.scriptTitle}」场景「${flat.scene.title}」：选择「${block.prompt}」有 ${untargeted} 个选项未指定目标舞台` +
            `${isLastBlock ? '' : '（该选择不在场景末尾，预览中不会自动继续到下一场）'}；导入后可在路线图中连接目标，或在写作 App 中用「-> 场景标题」指定。`,
        );
      }
    }
    stage.events = events;
    const last = events[events.length - 1];
    const end = last ? last.start + last.duration : 8;
    stage.duration = Math.max(8, Math.ceil((end + 1.5) * 10) / 10);
    summary.scenes += 1;
  }
  // New project: first imported stage is the start; append: keep existing start.
  if (mode === 'new') project.startStageId = flatScenes[0].stageId ?? null;

  // Inspiration notes can be preserved as a handwritten comment-only .rpy file.
  if (includeNotes) {
    const notes = (draft.project.notes ?? []).filter((n) => typeof n.text === 'string' && n.text.trim());
    if (notes.length) {
      const takenFiles = new Set(project.customFiles.map((f) => f.name));
      let fileName = 'writer_notes.rpy';
      let fileSeq = 2;
      while (takenFiles.has(fileName)) fileName = `writer_notes_${fileSeq++}.rpy`;
      const lines: string[] = [
        '# 灵感便签 · 来自「墨稿」StageLab Writer',
        `# 导入时间：${nowIso}`,
        `# 来源手稿：${draft.project.name?.trim() || project.name}`,
        '',
      ];
      for (const note of notes) {
        const stamp = note.updatedAt || note.createdAt;
        if (stamp) lines.push(`# ── ${stamp} ──`);
        for (const noteLine of String(note.text).replace(/\r\n?/g, '\n').split('\n')) {
          lines.push(noteLine ? `# ${noteLine}` : '#');
        }
        lines.push('');
      }
      project.customFiles.push({
        id: uid('file'),
        name: fileName,
        content: `${lines.join('\n').trimEnd()}\n`,
        createdAt: now,
        updatedAt: now,
      });
      summary.notesImported = notes.length;
      summary.notesFile = fileName;
    }
  }
  project.updatedAt = nowIso;

  const importedStages: WriterImportedStage[] = flatScenes.map((flat) => {
    const stage = project.stages.find((s) => s.id === flat.stageId)!;
    return {
      id: stage.id,
      name: stage.name,
      label: stage.label,
      scriptTitle: flat.scriptTitle,
      sceneTitle: flat.originalTitle,
    };
  });
  return {
    ok: true,
    plan: {
      project,
      mode,
      projectName: mode === 'new' ? project.name : current.name,
      importedStages,
      summary,
      warnings,
    },
  };
}
