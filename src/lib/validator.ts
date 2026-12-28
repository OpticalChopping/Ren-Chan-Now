/* 工程体检：在导出前发现引用缺失、命名冲突、NVL 角色误用、条件表达式错误与路线孤岛。 */
import type { LintIssue, Project, Stage, StageEvent } from '../types';
import { EFFECT_LABEL } from '../types';
import { computeStageLength, getAsset, getStage, getVariable, getCharacter, labelOfStage } from './compiler';
import { evaluateExpression } from './expr';
import { getFontAsset, getTypography, isSupportedFontAsset } from './fonts';
import { MENU_ACTIONS_BY_KIND, MENU_KIND_ORDER, isMenuOverlayKind } from './frontend';
import { DIALOGUE_PANEL_LIMITS, DIALOGUE_QUICK_ACTIONS, dialoguePanelRect } from './dialogueUi';
import {
  achievementApiName,
  achievementIconIssues,
  hasSteamApiNameStyle,
  isImageAsset,
  isValidSteamApiName,
  isValidSteamAppId,
  steamAppIdOf,
} from './steamAchievements';

const PY_KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del',
  'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal',
  'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield', 'label', 'scene', 'show', 'hide',
  'play', 'stop', 'queue', 'jump', 'call', 'menu', 'define', 'default', 'init', 'python', 'screen', 'transform',
  'image', 'with', 'camera', 'pause', 'nvl', 'window', 'style', 'text', 'say',
]);

const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const FILE_RE = /^[A-Za-z0-9_\-./]+\.rpy$/;

export function isValidIdentifier(name: string): boolean {
  return IDENT_RE.test(name) && !PY_KEYWORDS.has(name);
}

export function validateProject(project: Project): LintIssue[] {
  const issues: LintIssue[] = [];
  const add = (severity: LintIssue['severity'], code: string, message: string, extra?: Partial<LintIssue>) => {
    issues.push({ id: `lint-${issues.length + 1}-${code}`, severity, code, message, ...extra });
  };

  // ---------------------------------------------------------------- assets
  const assetIds = new Set<string>();
  const assetFiles = new Set<string>();
  for (const a of project.assets) {
    if (assetIds.has(a.id)) add('error', 'asset-duplicate', `素材 id 重复：${a.id}`);
    assetIds.add(a.id);
    if (!a.fileName || a.fileName.startsWith('/') || a.fileName.split(/[\\/]/).includes('..')) {
      add('error', 'asset-path', `素材「${a.name}」的导出路径不安全：${a.fileName || '(空)'}`);
    } else if (assetFiles.has(a.fileName)) {
      add('warning', 'asset-file-duplicate', `两个素材使用同一导出路径 ${a.fileName}，后导出的将覆盖前者。`);
    }
    if (a.kind === 'font' && !/\.(ttf|otf)$/i.test(a.fileName || '')) {
      add('warning', 'font-format', `字体素材「${a.name}」的导出路径不是 .ttf / .otf；Ren'Py 8.x 需要 TrueType / OpenType 字体。`);
    }
    assetFiles.add(a.fileName);
  }

  // ---------------------------------------------------------------- characters
  const charIds = new Set<string>();
  for (const c of project.characters) {
    if (!isValidIdentifier(c.id)) {
      add('error', 'character-id', `角色标识符「${c.id}」不是合法的 Ren'Py 变量名（需为小写字母/数字/下划线，且不能是关键字）。`);
    }
    if (charIds.has(c.id)) add('error', 'character-duplicate', `角色标识符重复：${c.id}`);
    charIds.add(c.id);
    if (!c.isNarrator && !c.displayName.trim()) add('warning', 'character-name', `角色 ${c.id} 没有显示名。`);
    if (!/^#[0-9a-fA-F]{3,8}$/.test(c.color)) add('info', 'character-color', `角色 ${c.id} 的颜色「${c.color}」不是标准十六进制颜色。`);
    if (c.textColor && !/^#[0-9a-fA-F]{3,8}$/.test(c.textColor)) {
      add('info', 'character-text-color', `角色 ${c.id} 的台词颜色「${c.textColor}」不是标准十六进制颜色。`);
    }
    if (c.fontId && !isSupportedFontAsset(getFontAsset(project, c.fontId))) {
      add('warning', 'character-font', `角色 ${c.id} 引用的字体素材不存在或不是可用的 TTF / OTF 字体；导出时将回退到 ADV / NVL 全局字体。`);
    }
  }
  const typography = getTypography(project);
  const fontAssignments: Array<[string | null, string]> = [
    [typography.advFontId, 'ADV'],
    [typography.nvlFontId, 'NVL'],
  ];
  for (const [fontId, label] of fontAssignments) {
    if (fontId && !isSupportedFontAsset(getFontAsset(project, fontId))) {
      add('warning', 'typography-font-missing', `${label} 全局字体引用的素材不存在或不是可用的 TTF / OTF 字体；导出时将沿用 Ren'Py 默认字体。`);
    }
  }
  if (!project.characters.some((c) => c.id === 'narrator')) {
    add('info', 'narrator-missing', '没有名为 narrator 的 ADV 旁白角色；生成脚本仍可使用 Ren\'Py 内置 narrator，但对白选择将缺少旁白项。');
  }
  if (!project.characters.some((c) => c.kind === 'nvl' && c.isNarrator)) {
    add('info', 'nvl-narrator-missing', '尚未定义 NVL 旁白角色（kind=nvl 且勾选旁白），NVL 段落中使用旁白时可能无法正确排版。');
  }

  // ---------------------------------------------------------------- variables
  const varNames = new Set<string>();
  const varIds = new Set<string>();
  const scope: Record<string, string | number | boolean> = {};
  for (const v of project.variables) {
    if (!isValidIdentifier(v.name)) {
      add('error', 'variable-name', `变量名「${v.name}」不合法：需为 Python 标识符且不能是关键字。`);
    }
    if (varNames.has(v.name)) add('error', 'variable-duplicate', `变量名重复：${v.name}`);
    varNames.add(v.name);
    if (varIds.has(v.id)) add('error', 'variable-id', `变量内部 id 重复：${v.id}`);
    varIds.add(v.id);
    scope[v.name] = v.initial;
    if (v.type === 'int' || v.type === 'float') {
      if (typeof v.initial !== 'number') add('warning', 'variable-initial', `变量 ${v.name} 的初值不是数字，已按类型修正导出。`);
      if (typeof v.min === 'number' && typeof v.max === 'number' && v.min > v.max) {
        add('warning', 'variable-range', `变量 ${v.name} 的最小值大于最大值。`);
      }
    }
    if (v.type === 'bool' && typeof v.initial !== 'boolean') {
      add('warning', 'variable-initial', `变量 ${v.name} 是 bool，但初值不是 True/False。`);
    }
  }

  // ---------------------------------------------------------------- files
  const generatedNames = new Set(['script.rpy', 'stage_characters.rpy', 'stage_variables.rpy', 'stage_transforms.rpy', 'stage_effects.rpy', 'stage_ui.rpy']);
  const customNames = new Set<string>();
  for (const f of project.customFiles) {
    if (!FILE_RE.test(f.name) || f.name.includes('..')) {
      add('error', 'script-name', `自定义脚本文件名「${f.name}」不合法，应为相对路径且以 .rpy 结尾。`, { file: f.name });
    }
    if (generatedNames.has(f.name)) add('error', 'script-collision', `自定义脚本 ${f.name} 与自动生成文件重名，将被忽略。`, { file: f.name });
    if (customNames.has(f.name)) add('error', 'script-duplicate', `自定义脚本重名：${f.name}`, { file: f.name });
    customNames.add(f.name);
  }

  // ---------------------------------------------------------------- stages
  if (project.stages.length === 0) {
    add('error', 'no-stages', '工程中还没有舞台，至少需要创建一个舞台。');
  }
  if (!project.startStageId || !project.stages.some((s) => s.id === project.startStageId)) {
    add('error', 'start-stage', '起始舞台未设置或指向了不存在的舞台。');
  }
  const labels = new Map<string, string>();
  const stageIds = new Set(project.stages.map((s) => s.id));
  const referencedAssets = new Set<string>();
  for (const stage of project.stages) {
    const stageLabel = labelOfStage(stage);
    if (!isValidIdentifier(stageLabel)) {
      add('error', 'stage-label', `舞台「${stage.name}」的 Ren'Py label「${stageLabel}」不合法（需为 Python 标识符）。`, { stageId: stage.id });
    }
    if (labels.has(stageLabel)) {
      add('error', 'stage-label-duplicate', `舞台 label 重复：「${stageLabel}」被「${labels.get(stageLabel)}」和「${stage.name}」同时使用。`, { stageId: stage.id });
    }
    labels.set(stageLabel, stage.name);
    if (!stage.name.trim()) add('warning', 'stage-name', '存在未命名舞台。', { stageId: stage.id });
    if (!stage.backgroundAssetId) {
      add('error', 'stage-background', `舞台「${stage.name}」缺少背景图片。每个舞台都必须基于一个背景素材。`, { stageId: stage.id });
    } else {
      const bg = getAsset(project, stage.backgroundAssetId);
      referencedAssets.add(stage.backgroundAssetId);
      if (!bg) add('error', 'stage-background-missing', `舞台「${stage.name}」引用的背景素材不存在。`, { stageId: stage.id });
      else if (bg.kind !== 'background') add('warning', 'stage-background-kind', `舞台「${stage.name}」使用的背景素材「${bg.name}」类型为 ${bg.kind}，建议使用背景素材。`, { stageId: stage.id });
    }
    if (stage.nextStageId && !stageIds.has(stage.nextStageId)) {
      add('error', 'next-stage-missing', `舞台「${stage.name}」的默认后继舞台不存在。`, { stageId: stage.id });
    }
    if (stage.nextStageId === stage.id) {
      add('error', 'next-self', `舞台「${stage.name}」的默认后继指向自身，会造成无限循环。`, { stageId: stage.id });
    }
    if (!stage.events.length) {
      add('info', 'stage-empty', `舞台「${stage.name}」还没有事件（对白、立绘、音效等）。`, { stageId: stage.id });
    }

    // 检查时间轴与事件
    const sorted = stage.events.slice().sort((a, b) => a.start - b.start);
    let lastDialogueEnd = -1;
    let lastDialogueId = '';
    let nvlCount = 0;
    let choiceCount = 0;
    let cameraOverlap = 0;
    const cameraEffects: Array<{ start: number; end: number; label: string; id: string }> = [];
    for (const e of sorted) {
      if (e.start < 0) add('warning', 'event-negative', `舞台「${stage.name}」存在负起始时间的事件（已按 0 处理）。`, { stageId: stage.id, eventId: e.id });
      if (e.type === 'dialogue') {
        const c = getCharacter(project, e.characterId);
        if (!c) add('error', 'dialogue-character', `对白引用了不存在的角色：${e.characterId}`, { stageId: stage.id, eventId: e.id });
        if (!e.text.trim()) add('warning', 'dialogue-empty', `舞台「${stage.name}」有一条空对白。`, { stageId: stage.id, eventId: e.id });
        if (c && c.kind === 'nvl') add('info', 'dialogue-nvl-char', `ADV 对白使用了 NVL 角色「${c.id}」，导出后是普通 say 语句；若希望全屏排版请将其放入 NVL 段落。`, { stageId: stage.id, eventId: e.id });
        if (e.start < lastDialogueEnd - 0.001) {
          add('warning', 'dialogue-overlap', `舞台「${stage.name}」中两条 ADV 对白时间重叠（${e.start.toFixed(1)}s 与上一条 ${lastDialogueEnd.toFixed(1)}s 结束），预览只会显示较晚的一条。`, { stageId: stage.id, eventId: e.id });
        }
        if (lastDialogueEnd > 0) lastDialogueId = e.id;
        lastDialogueEnd = Math.max(lastDialogueEnd, e.start + e.duration);
      } else if (e.type === 'nvl') {
        nvlCount++;
        if (!e.lines.length) add('error', 'nvl-empty', `舞台「${stage.name}」有一个空的 NVL 段落。`, { stageId: stage.id, eventId: e.id });
        for (const ln of e.lines) {
          const c = getCharacter(project, ln.characterId);
          if (!c) add('error', 'nvl-character', `NVL 行引用了不存在的角色：${ln.characterId}`, { stageId: stage.id, eventId: e.id });
          else if (c.kind !== 'nvl') add('error', 'nvl-character-kind', `NVL 行使用了非 NVL 角色「${ln.characterId}」；请在角色配置中为其创建 kind=nvl 的版本。`, { stageId: stage.id, eventId: e.id });
          if (!ln.text.trim()) add('warning', 'nvl-empty-line', `舞台「${stage.name}」的 NVL 段落中有空行。`, { stageId: stage.id, eventId: e.id });
        }
      } else if (e.type === 'sprite') {
        const asset = getAsset(project, e.assetId);
        referencedAssets.add(e.assetId);
        if (!asset) add('error', 'sprite-asset', `舞台「${stage.name}」的叠加图引用了不存在的素材。`, { stageId: stage.id, eventId: e.id });
        else if (e.layer === 'sprite' && asset.kind !== 'sprite') add('warning', 'sprite-kind', `立绘事件使用了类型为 ${asset.kind} 的素材「${asset.name}」。`, { stageId: stage.id, eventId: e.id });
        else if (e.layer === 'ui' && asset.kind === 'background') add('warning', 'ui-kind', `UI 叠层使用了背景素材「${asset.name}」，请确认这是有意为之。`, { stageId: stage.id, eventId: e.id });
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(e.tag)) add('error', 'sprite-tag', `图像 tag「${e.tag}」不合法：仅允许字母、数字与下划线，且不能以数字开头。`, { stageId: stage.id, eventId: e.id });
        if (e.x < -0.5 || e.x > 1.5 || e.y < -0.5 || e.y > 1.5) add('info', 'sprite-offscreen', `叠加图 ${e.tag} 的中心点远在画面外（${e.x.toFixed(2)}, ${e.y.toFixed(2)}）。`, { stageId: stage.id, eventId: e.id });
      } else if (e.type === 'hide') {
        const hasShown = sorted.some((s) => s.type === 'sprite' && s.layer === e.layer && s.tag === e.tag && s.start <= e.start);
        if (!hasShown) add('warning', 'hide-unshown', `隐藏事件 ${e.tag} 之前没有对应的显示事件。`, { stageId: stage.id, eventId: e.id });
      } else if (e.type === 'background') {
        const asset = getAsset(project, e.assetId);
        referencedAssets.add(e.assetId);
        if (!asset) add('error', 'background-asset', `舞台「${stage.name}」的背景切换引用了不存在的素材。`, { stageId: stage.id, eventId: e.id });
      } else if (e.type === 'effect') {
        if (e.intensity < 0 || e.intensity > 1) add('warning', 'effect-intensity', `特效「${EFFECT_LABEL[e.effect]}」的强度应在 0 到 1 之间。`, { stageId: stage.id, eventId: e.id });
        if (e.duration <= 0) add('error', 'effect-duration', `特效「${EFFECT_LABEL[e.effect]}」的时长必须大于 0。`, { stageId: stage.id, eventId: e.id });
        if (e.effect === 'shake' || e.effect === 'zoom' || e.effect === 'blur') {
          cameraEffects.push({ start: e.start, end: e.start + e.duration, label: EFFECT_LABEL[e.effect], id: e.id });
        }
      } else if (e.type === 'audio') {
        if (e.action === 'play') {
          if (!e.assetId) add('error', 'audio-asset-missing', `音频事件未选择素材。`, { stageId: stage.id, eventId: e.id });
          else {
            referencedAssets.add(e.assetId);
            const asset = getAsset(project, e.assetId);
            if (!asset) add('error', 'audio-asset', `舞台「${stage.name}」的音频引用了不存在的素材。`, { stageId: stage.id, eventId: e.id });
            else if (e.channel === 'bgm' && asset.kind !== 'bgm' && asset.kind !== 'voice') add('warning', 'bgm-kind', `BGM 通道使用了类型为 ${asset.kind} 的素材「${asset.name}」。`, { stageId: stage.id, eventId: e.id });
            else if (e.channel === 'sfx' && asset.kind === 'bgm') add('warning', 'sfx-kind', `SFX 通道使用了 BGM 素材「${asset.name}」，请确认音效通道使用短音效。`, { stageId: stage.id, eventId: e.id });
          }
        }
        if (e.volume < 0 || e.volume > 1) add('warning', 'audio-volume', `音频音量应在 0 到 1 之间（当前 ${e.volume}）。`, { stageId: stage.id, eventId: e.id });
      } else if (e.type === 'choice') {
        choiceCount++;
        if (!e.options.length) add('error', 'choice-empty', `舞台「${stage.name}」的选择事件没有选项。`, { stageId: stage.id, eventId: e.id });
        if (e.options.length === 1) add('warning', 'choice-single', `舞台「${stage.name}」的选择事件只有一个选项。`, { stageId: stage.id, eventId: e.id });
        const seenTexts = new Set<string>();
        for (const o of e.options) {
          if (!o.text.trim()) add('warning', 'option-empty', `舞台「${stage.name}」有选项文本为空。`, { stageId: stage.id, eventId: e.id });
          if (seenTexts.has(o.text.trim())) add('warning', 'option-duplicate', `选项文本重复：「${o.text}」。`, { stageId: stage.id, eventId: e.id });
          seenTexts.add(o.text.trim());
          if (o.targetStageId && !stageIds.has(o.targetStageId)) {
            add('error', 'option-target', `选项「${o.text}」的目标舞台不存在。`, { stageId: stage.id, eventId: e.id });
          }
          if (o.targetStageId === stage.id) {
            add('error', 'option-self', `选项「${o.text}」跳回了当前舞台自身，可能导致死循环。`, { stageId: stage.id, eventId: e.id });
          }
          if (o.condition?.trim()) {
            const res = evaluateExpression(o.condition, scope);
            if (!res.ok) add('error', 'option-condition', `选项「${o.text}」的条件表达式无法解析：${res.error}`, { stageId: stage.id, eventId: e.id });
          }
          for (const a of o.actions || []) {
            const v = getVariable(project, a.variableId);
            if (!v) add('error', 'option-action-var', `选项「${o.text}」引用不存在的变量。`, { stageId: stage.id, eventId: e.id });
          }
        }
      } else if (e.type === 'variable') {
        const v = getVariable(project, e.variableId);
        if (!v) add('error', 'variable-event-var', `变量事件引用了不存在的变量。`, { stageId: stage.id, eventId: e.id });
      } else if (e.type === 'ui_switch') {
        if (!project.uiSets.some((s) => s.id === e.uiSetId)) {
          add(
            'error',
            'ui-switch-target',
            `舞台「${stage.name}」的 UI 切换点引用了不存在的 UI 套件（${e.uiSetId || '(空)'}）；导出时会回退为默认 UI。`,
            { stageId: stage.id, eventId: e.id },
          );
        }
      }
    }
    // camera effect overlap
    cameraEffects.sort((a, b) => a.start - b.start);
    for (let i = 1; i < cameraEffects.length; i++) {
      if (cameraEffects[i].start < cameraEffects[i - 1].end - 0.001) {
        cameraOverlap++;
        add('warning', 'camera-overlap', `舞台「${stage.name}」的镜头特效「${cameraEffects[i].label}」与上一镜头特效时间重叠；Ren'Py 的 camera 同一时间只应有一个主变换，建议错开或删除其一。`, { stageId: stage.id, eventId: cameraEffects[i].id });
      }
    }
    if (nvlCount > 0 && !project.characters.some((c) => c.kind === 'nvl')) {
      add('error', 'nvl-no-char', `舞台「${stage.name}」使用了 NVL 段落，但工程中没有声明任何 NVL 角色。`, { stageId: stage.id });
    }
    const length = computeStageLength(stage);
    if (length > stage.duration + 0.6) {
      add('info', 'stage-length', `舞台「${stage.name}」的实际事件长度 ${length}s 超过时间轴设定 ${stage.duration}s，导出不受影响，时间轴会自动伸展。`, { stageId: stage.id });
    }
    void lastDialogueId;
    void choiceCount;
    void cameraOverlap;
  }

  // ---------------------------------------------------------------- reachability
  if (project.stages.length > 1) {
    const start = getStage(project, project.startStageId);
    if (start) {
      const reachable = new Set<string>();
      const queue = [start.id];
      while (queue.length) {
        const id = queue.shift()!;
        if (reachable.has(id)) continue;
        reachable.add(id);
        const s = getStage(project, id);
        if (!s) continue;
        if (s.nextStageId && stageIds.has(s.nextStageId)) queue.push(s.nextStageId);
        for (const e of s.events) {
          if (e.type === 'choice') {
            for (const o of e.options) if (o.targetStageId && stageIds.has(o.targetStageId)) queue.push(o.targetStageId);
          }
        }
      }
      for (const s of project.stages) {
        if (!reachable.has(s.id)) add('warning', 'stage-unreachable', `舞台「${s.name}」无法从起始舞台到达：没有 nextStage 或选项 jump 指向它。可在路线图中把它连入流程。`, { stageId: s.id });
      }
    }
  }

  // ---------------------------------------------------------------- features / UI buttons
  const featureIds = new Set<string>();
  const featureNames = new Map<string, string>();
  const featureById = new Map(project.features.map((f) => [f.id, f]));
  const achievementApiNames = new Map<string, string>();
  const achievementIds = new Map<string, string>();
  for (const f of project.features) {
    if (!f.name.trim()) add('warning', 'feature-name', '存在未命名的功能，按钮文案与成就标题可能为空。');
    if (featureNames.has(f.name.trim())) {
      add('warning', 'feature-name-duplicate', `功能名称「${f.name}」重复（${featureNames.get(f.name.trim())} 与 ${f.id}）；生成的成就 screen 仍以内部 id 区分。`);
    }
    featureNames.set(f.name.trim(), f.id);
    if (!f.id || featureIds.has(f.id)) add('error', 'feature-id', `功能内部 id 缺失或重复：${f.id || '(空)'}`);
    featureIds.add(f.id);
    if (f.kind === 'achievements') {
      if (!f.achievements.length) {
        add('warning', 'feature-empty-achievements', `成就功能「${f.name}」还没有任何成就，生成的成就浏览界面将为空。`);
      }
      const achIds = new Set<string>();
      for (const ach of f.achievements) {
        if (!ach.id || achIds.has(ach.id)) add('error', 'achievement-id', `成就功能「${f.name}」内有缺失或重复的成就内部 id：${ach.id || '(空)'}`);
        achIds.add(ach.id);
        if (!ach.title.trim()) add('warning', 'achievement-title', `成就功能「${f.name}」中有未命名的成就。`);
        const condition = (ach.condition || '').trim();
        if (condition) {
          const res = evaluateExpression(condition, scope);
          if (!res.ok) {
            add('error', 'achievement-condition', `成就「${ach.title || ach.id}」的解锁条件无法解析：${res.error || '语法错误'}。留空表示始终解锁。`);
          }
        }
        if (!ach.description.trim() && !ach.hint.trim()) {
          add('info', 'achievement-empty-text', `成就「${ach.title || ach.id}」没有描述与提示文字。`);
        }
        // Steam 对接字段：API 名称、稀有标记的图标。
        const owner = `${f.name} / ${ach.title || ach.id}`;
        if (ach.id) {
          const previousOwner = achievementIds.get(ach.id);
          if (previousOwner) {
            add('error', 'achievement-id-duplicate', `成就内部 id「${ach.id}」在多个成就库中重复（${previousOwner} 与 ${owner}）；Ren'Py 本地成就名与持久化状态会冲突。`);
          } else {
            achievementIds.set(ach.id, owner);
          }
        }
        const apiName = achievementApiName(ach);
        if (!isValidSteamApiName(apiName)) {
          add(
            'error',
            'achievement-steam-name',
            `成就「${ach.title || ach.id}」的 Steam API 名称「${apiName}」不合法：需以字母开头、只含字母 / 数字 / 下划线，长度 4–128（Steamworks 常以 ACH_ 开头）。`,
          );
        } else {
          if (!hasSteamApiNameStyle(apiName)) {
            add(
              'warning',
              'achievement-steam-name-style',
              `成就「${ach.title || ach.id}」的 Steam API 名称「${apiName}」可用，但建议使用大写 ACH_ 前缀（如 ACH_FIRST_STEP），方便与 Steamworks 后台保持一致。`,
            );
          }
          const apiKey = apiName.toLowerCase();
          const apiOwner = achievementApiNames.get(apiKey);
          if (apiOwner) {
            add('error', 'achievement-steam-name-duplicate', `Steam API 名称「${apiName}」重复（${apiOwner} 与 ${owner}）；Steam 端成就名必须唯一。`);
          } else {
            achievementApiNames.set(apiKey, owner);
          }
        }
        if (ach.iconAssetId) {
          const iconAsset = getAsset(project, ach.iconAssetId);
          if (!iconAsset || !isImageAsset(iconAsset)) {
            add(
              'warning',
              'achievement-icon',
              `成就「${ach.title || ach.id}」关联的图标素材不存在或不是图片；导出时会回退为 ★ / ☆，Steamworks 清单中也不会有图标路径。`,
            );
          } else {
            for (const iconIssue of achievementIconIssues(iconAsset)) {
              add(
                /推荐|缩小|无法确认/.test(iconIssue) ? 'info' : 'warning',
                'achievement-icon-size',
                `成就「${ach.title || ach.id}」图标：${iconIssue}`,
              );
            }
          }
        }
      }
    }
    if (f.kind === 'custom') {
      const target = (f.target || '').trim();
      const action = f.actionType || 'show_screen';
      if (!['show_screen', 'show_menu', 'jump'].includes(action)) {
        add('error', 'feature-action', `自定义功能「${f.name}」的动作类型「${String(action)}」无效。`);
      }
      if (!target) {
        add('error', 'feature-target', `自定义功能「${f.name}」需要填写 target（screen / menu / label 名称）。`);
      } else if (!isValidIdentifier(target)) {
        add('error', 'feature-target', `自定义功能「${f.name}」的目标「${target}」不是合法标识符（字母 / 数字 / 下划线，且不能是 Python 关键字）。`);
      }
    }
  }

  const steamAppId = steamAppIdOf(project);
  if (steamAppId && !isValidSteamAppId(steamAppId)) {
    add(
      'error',
      'steam-app-id',
      `Steam App ID「${steamAppId}」不合法：应为 Steamworks 应用的数字 App ID（1–10 位数字），可留空仅使用本地成就。`,
    );
  }

  const uiButtonIds = new Set<string>();
  for (const b of project.uiButtons) {
    if (!b.name.trim()) add('warning', 'ui-button-name', '存在未命名的 UI 按钮。');
    if (!b.label.trim()) add('warning', 'ui-button-label', `按钮「${b.name || b.id}」没有文案，Ren'Py 中会显示为空按钮。`);
    if (!b.id || uiButtonIds.has(b.id)) add('error', 'ui-button-id', `UI 按钮内部 id 缺失或重复：${b.id || '(空)'}`);
    uiButtonIds.add(b.id);
    if (!stageIds.has(b.stageId)) {
      add('error', 'ui-button-stage', `按钮「${b.name || b.label || b.id}」绑定的舞台不存在，导出时会被跳过。`);
    }
    if (!b.featureId || !featureById.has(b.featureId)) {
      add('error', 'ui-button-feature', `按钮「${b.name || b.label || b.id}」没有绑定有效功能；请在「界面」页选择功能，或删除该按钮。`);
    }
    if (b.uiSetId && !project.uiSets.some((s) => s.id === b.uiSetId)) {
      add('error', 'ui-button-ui-set', `按钮「${b.name || b.label || b.id}」绑定的 UI 套件不存在；导出时会被跳过。`);
    }
    const colorFields: Array<[keyof typeof b, string]> = [
      ['backgroundColor', '背景色'],
      ['hoverColor', '悬停背景色'],
      ['textColor', '文字色'],
      ['borderColor', '描边色'],
    ];
    for (const [field, label] of colorFields) {
      const value = String(b[field] ?? '');
      if (!/^#[0-9a-fA-F]{6}$/.test(value)) {
        add('warning', 'ui-button-color', `按钮「${b.name || b.label || b.id}」的${label}「${value}」不是 6 位十六进制颜色（如 #1b2438），导出时会回退为默认色。`);
      }
    }
    if (!Number.isFinite(b.width) || !Number.isFinite(b.height) || b.width < 48 || b.height < 32 || b.width > 1600 || b.height > 600) {
      add('error', 'ui-button-size', `按钮「${b.name || b.label || b.id}」的尺寸 ${Math.round(b.width)}×${Math.round(b.height)} 超出允许范围（宽 48–1600、高 32–600）。`);
    }
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || b.x < 0 || b.x > 1 || b.y < 0 || b.y > 1) {
      add('warning', 'ui-button-position', `按钮「${b.name || b.label || b.id}」的中心位置超出 0–1 的设计画布范围，导出时会被夹回画面内。`);
    } else if (
      Number.isFinite(b.width) &&
      Number.isFinite(b.height) &&
      (b.x * 1920 - b.width / 2 < -0.5 || b.y * 1080 - b.height / 2 < -0.5 || b.x * 1920 + b.width / 2 > 1920.5 || b.y * 1080 + b.height / 2 > 1080.5)
    ) {
      add('warning', 'ui-button-offscreen', `按钮「${b.name || b.label || b.id}」有一部分超出 1920×1080 画面；导出时会被尽量夹回画面内，建议在「界面」页缩小或移动。`);
    }
    if (!Number.isFinite(b.borderWidth) || b.borderWidth < 0 || b.borderWidth > 6) {
      add('warning', 'ui-button-border', `按钮「${b.name || b.label || b.id}」的描边宽度应在 0–6px；导出时会夹紧到该范围。`);
    }
    if (!Number.isFinite(b.radius) || b.radius < 0 || b.radius > 32) {
      add('warning', 'ui-button-radius', `按钮「${b.name || b.label || b.id}」的圆角应在 0–32px；导出时会夹紧到该范围。`);
    }
    if (!Number.isFinite(b.fontSize) || b.fontSize < 12 || b.fontSize > 72) {
      add('warning', 'ui-button-font', `按钮「${b.name || b.label || b.id}」的字号应在 12–72px；导出时会夹紧到该范围。`);
    }
    const condition = (b.visibleCondition || '').trim();
    if (condition) {
      const res = evaluateExpression(condition, scope);
      if (!res.ok) {
        add('error', 'ui-button-condition', `按钮「${b.name || b.label || b.id}」的可见条件无法解析：${res.error || '语法错误'}。`);
      }
    }
  }

  // ---------------------------------------------------------------- opening / menus / UI sets
  const allMenuActions = new Set<string>(
    MENU_KIND_ORDER.flatMap((kind) => MENU_ACTIONS_BY_KIND[kind]),
  );
  const menuButtonIds = new Set<string>(project.uiButtons.map((b) => b.id));
  const dialogueButtonIds = new Set<string>();
  const uiSetIds = new Set<string>();
  const uiSetSlugs = new Set<string>();
  if (!project.uiSets.length) {
    add('error', 'ui-set-missing', '工程没有 UI 套件；需要至少一套默认 UI（通常由新建工程 / 导入自动补齐）。');
  }
  project.uiSets.forEach((set, setIndex) => {
    if (!set.id || uiSetIds.has(set.id)) add('error', 'ui-set-id', `UI 套件「${set.name || '(未命名)'}」的内部 id 缺失或重复。`);
    uiSetIds.add(set.id);
    if (!set.name.trim()) add('warning', 'ui-set-name', `第 ${setIndex + 1} 套 UI 缺少名称。`);
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(set.slug || '')) {
      add('error', 'ui-set-slug', `UI 套件「${set.name || set.id}」的 slug「${set.slug || '(空)'}」不是合法标识符（字母 / 数字 / 下划线，且不能以数字开头）；会影响生成的 screen 名。`);
    } else if (uiSetSlugs.has(set.slug)) {
      add('error', 'ui-set-slug-duplicate', `UI 套件 slug「${set.slug}」重复；生成的 screen 名会冲突。`);
    }
    uiSetSlugs.add(set.slug);
    if (setIndex === 0) {
      // uiSets[0] is always the fallback/default set; its condition is ignored.
    } else {
      const condition = (set.condition || '').trim();
      // 未填写条件的套件仍可通过时间轴「UI 切换」点启用；条件字段仅作为未设置活动 UI 时的备用选择。
      if (condition) {
        const res = evaluateExpression(condition, scope);
        if (!res.ok) add('error', 'ui-set-condition-syntax', `UI 套件「${set.name || set.id}」的备用条件无法解析：${res.error || '语法错误'}。`);
      }
    }
    for (const kind of MENU_KIND_ORDER) {
      const menu = set.menus?.[kind];
      if (!menu) {
        add('error', 'menu-missing', `UI 套件「${set.name || set.id}」缺少 ${kind} 菜单数据。`);
        continue;
      }
      if (menu.backgroundAssetId) {
        const asset = getAsset(project, menu.backgroundAssetId);
        if (!asset) add('warning', 'menu-background', `${set.name || set.id} · ${kind} 菜单的背景素材不存在，导出时会回退为背景色。`);
        else if (asset.kind === 'bgm' || asset.kind === 'sfx' || asset.kind === 'voice') add('warning', 'menu-background-kind', `${set.name || set.id} · ${kind} 菜单的背景引用了非图片素材「${asset.name}」，导出时会回退为背景色。`);
      }
      for (const btn of menu.buttons) {
        const label = btn.label || btn.name || btn.id;
        if (!btn.name.trim()) add('warning', 'menu-button-name', `${set.name || set.id} · ${kind} 菜单有未命名的按钮。`);
        if (!btn.label.trim()) add('warning', 'menu-button-label', `${set.name || set.id} · ${kind} 菜单按钮「${btn.name || btn.id}」没有文案。`);
        if (!btn.id || menuButtonIds.has(btn.id)) add('error', 'menu-button-id', `${set.name || set.id} · ${kind} 菜单按钮内部 id 缺失或重复：${btn.id || '(空)'}。`);
        menuButtonIds.add(btn.id);
        if (!allMenuActions.has(btn.action)) {
          add('error', 'menu-button-action', `${set.name || set.id} · ${kind} 菜单按钮「${label}」的动作类型「${String(btn.action)}」无效。`);
        } else if (!MENU_ACTIONS_BY_KIND[kind].includes(btn.action)) {
          add('warning', 'menu-button-action-kind', `${set.name || set.id} · ${kind} 菜单按钮「${label}」的动作「${btn.action}」通常不用于此菜单，导出时仍按该动作生成。`);
        }
        if (btn.action === 'feature') {
          if (!btn.featureId || !featureById.has(btn.featureId)) {
            add('error', 'menu-button-feature', `${set.name || set.id} · ${kind} 菜单按钮「${label}」没有绑定有效功能。`);
          }
        }
        if (btn.action === 'custom_screen' || btn.action === 'custom_menu' || btn.action === 'custom_jump') {
          const target = (btn.target || '').trim();
          if (!target) add('error', 'menu-button-target', `${set.name || set.id} · ${kind} 菜单按钮「${label}」需要填写自定义目标。`);
          else if (!isValidIdentifier(target)) add('error', 'menu-button-target', `${set.name || set.id} · ${kind} 菜单按钮「${label}」的目标「${target}」不是合法标识符。`);
        }
        if (btn.action === 'close_menu' && !isMenuOverlayKind(kind)) {
          add('warning', 'menu-button-action-main', `${set.name || set.id} · 开始菜单按钮「${label}」的动作「close_menu」不适用于开始菜单，导出时会跳过。`);
        }
        if (btn.action === 'open_settings' && kind === 'settings') {
          add('warning', 'menu-button-action-settings', `${set.name || set.id} · 设置菜单按钮「${label}」不能再打开设置菜单，导出时会跳过。`);
        }
        const colorFields: Array<[keyof typeof btn, string]> = [
          ['backgroundColor', '背景色'],
          ['hoverColor', '悬停背景色'],
          ['textColor', '文字色'],
          ['borderColor', '描边色'],
        ];
        for (const [field, name] of colorFields) {
          const value = String(btn[field] ?? '');
          if (!/^#[0-9a-fA-F]{6}$/.test(value)) {
            add('warning', 'menu-button-color', `${set.name || set.id} · ${kind} 菜单按钮「${label}」的${name}「${value}」不是 6 位十六进制颜色，导出时回退为默认色。`);
          }
        }
        if (!Number.isFinite(btn.width) || !Number.isFinite(btn.height) || btn.width < 48 || btn.height < 32 || btn.width > 1600 || btn.height > 600) {
          add('error', 'menu-button-size', `${set.name || set.id} · ${kind} 菜单按钮「${label}」尺寸 ${Math.round(btn.width)}×${Math.round(btn.height)} 超出范围（宽 48–1600、高 32–600）。`);
        }
        if (!Number.isFinite(btn.x) || !Number.isFinite(btn.y) || btn.x < 0 || btn.x > 1 || btn.y < 0 || btn.y > 1) {
          add('warning', 'menu-button-position', `${set.name || set.id} · ${kind} 菜单按钮「${label}」的中心位置超出 0–1 的设计画布范围。`);
        } else if (
          Number.isFinite(btn.width) &&
          Number.isFinite(btn.height) &&
          (btn.x * 1920 - btn.width / 2 < -0.5 || btn.y * 1080 - btn.height / 2 < -0.5 || btn.x * 1920 + btn.width / 2 > 1920.5 || btn.y * 1080 + btn.height / 2 > 1080.5)
        ) {
          add('warning', 'menu-button-offscreen', `${set.name || set.id} · ${kind} 菜单按钮「${label}」有一部分超出 1920×1080 画面；导出时会夹回画面内。`);
        }
        if (!Number.isFinite(btn.borderWidth) || btn.borderWidth < 0 || btn.borderWidth > 6) {
          add('warning', 'menu-button-border', `${set.name || set.id} · ${kind} 菜单按钮「${label}」的描边宽度应在 0–6px。`);
        }
        if (!Number.isFinite(btn.radius) || btn.radius < 0 || btn.radius > 32) {
          add('warning', 'menu-button-radius', `${set.name || set.id} · ${kind} 菜单按钮「${label}」的圆角应在 0–32px。`);
        }
        if (!Number.isFinite(btn.fontSize) || btn.fontSize < 12 || btn.fontSize > 72) {
          add('warning', 'menu-button-font', `${set.name || set.id} · ${kind} 菜单按钮「${label}」的字号应在 12–72px。`);
        }
        const condition = (btn.visibleCondition || '').trim();
        if (condition) {
          const res = evaluateExpression(condition, scope);
          if (!res.ok) add('error', 'menu-button-condition', `${set.name || set.id} · ${kind} 菜单按钮「${label}」的可见条件无法解析：${res.error || '语法错误'}。`);
        }
      }
      if (!menu.title.trim() && kind === 'main') {
        add('info', 'menu-title-empty', `${set.name || set.id} 的开始菜单没有标题文字（背景 + 按钮仍然可用）。`);
      }
    }

    const setLabel = set.name || set.id;
    const checkDialogueBackground = (panelLabel: string, panel: { backgroundAssetId: string | null }) => {
      if (!panel.backgroundAssetId) return;
      const asset = getAsset(project, panel.backgroundAssetId);
      if (!asset) {
        add('warning', 'dialogue-panel-background', `${setLabel} · ${panelLabel}的背景素材不存在，导出时会回退为生成的纯色 9-slice 背景。`);
      } else if (asset.kind === 'bgm' || asset.kind === 'sfx' || asset.kind === 'voice' || asset.kind === 'font') {
        add('warning', 'dialogue-panel-background-kind', `${setLabel} · ${panelLabel}的背景引用了非图片素材「${asset.name}」，导出时会回退为生成的纯色 9-slice 背景。`);
      }
    };
    const checkDialoguePanel = (panelLabel: string, panel: typeof set.dialogue.window | undefined) => {
      if (!panel) {
        add('error', 'dialogue-panel-missing', `${setLabel} · 缺少${panelLabel}数据。`);
        return;
      }
      checkDialogueBackground(panelLabel, panel);
      if (
        !Number.isFinite(panel.width) ||
        !Number.isFinite(panel.height) ||
        panel.width < DIALOGUE_PANEL_LIMITS.width.min ||
        panel.width > DIALOGUE_PANEL_LIMITS.width.max ||
        panel.height < DIALOGUE_PANEL_LIMITS.height.min ||
        panel.height > DIALOGUE_PANEL_LIMITS.height.max
      ) {
        add('error', 'dialogue-panel-size', `${setLabel} · ${panelLabel}的基础尺寸 ${Math.round(panel.width || 0)}×${Math.round(panel.height || 0)} 超出允许范围（宽 80–1920、高 48–1080）。`);
      }
      if (!Number.isFinite(panel.scale) || panel.scale < DIALOGUE_PANEL_LIMITS.scale.min || panel.scale > DIALOGUE_PANEL_LIMITS.scale.max) {
        add('warning', 'dialogue-panel-scale', `${setLabel} · ${panelLabel}的缩放比例 ${panel.scale} 超出建议范围（0.25–3）。`);
      }
      if (!Number.isFinite(panel.x) || !Number.isFinite(panel.y) || panel.x < 0 || panel.x > 1 || panel.y < 0 || panel.y > 1) {
        add('warning', 'dialogue-panel-position', `${setLabel} · ${panelLabel}的中心位置超出 0–1 的设计画布范围。`);
      } else if (
        Number.isFinite(panel.width) &&
        Number.isFinite(panel.height) &&
        Number.isFinite(panel.scale) &&
        dialoguePanelRect(panel).overflow
      ) {
        add('warning', 'dialogue-panel-offscreen', `${setLabel} · ${panelLabel}按当前基础尺寸与缩放有一部分超出 1920×1080 画面；预览中可直接拖动调整，或降低缩放比例。`);
      }
      if (
        !Number.isFinite(panel.padding) ||
        panel.padding < DIALOGUE_PANEL_LIMITS.padding.min ||
        panel.padding > DIALOGUE_PANEL_LIMITS.padding.max ||
        !Number.isFinite(panel.backgroundOpacity) ||
        panel.backgroundOpacity < DIALOGUE_PANEL_LIMITS.opacity.min ||
        panel.backgroundOpacity > DIALOGUE_PANEL_LIMITS.opacity.max ||
        !Number.isFinite(panel.borderWidth) ||
        panel.borderWidth < DIALOGUE_PANEL_LIMITS.borderWidth.min ||
        panel.borderWidth > DIALOGUE_PANEL_LIMITS.borderWidth.max ||
        !Number.isFinite(panel.radius) ||
        panel.radius < DIALOGUE_PANEL_LIMITS.radius.min ||
        panel.radius > DIALOGUE_PANEL_LIMITS.radius.max
      ) {
        add('warning', 'dialogue-panel-style', `${setLabel} · ${panelLabel}的内边距 / 不透明度 / 描边 / 圆角超出建议范围（内边距 0–200、不透明度 0–1、描边 0–6、圆角 0–32）。`);
      }
    };
    const checkDialogueButtons = (modeLabel: string, buttons: typeof set.dialogue.buttons | undefined) => {
      for (const button of buttons ?? []) {
        const label = button.label.trim() || '（空文案）';
        if (!button.label.trim()) add('warning', 'dialogue-button-label', `${setLabel} · ${modeLabel}快捷按钮「${button.id || '(空)'}」没有文案，导出时会显示空按钮。`);
        if (!button.id || dialogueButtonIds.has(button.id)) {
          add('error', 'dialogue-button-id', `${setLabel} · ${modeLabel}快捷按钮内部 id 缺失或重复：${button.id || '(空)'}。`);
        }
        dialogueButtonIds.add(button.id);
        if (!(DIALOGUE_QUICK_ACTIONS as string[]).includes(button.action)) {
          add('error', 'dialogue-button-action', `${setLabel} · ${modeLabel}快捷按钮「${label}」的动作「${String(button.action)}」不受支持。`);
        }
        if (!Number.isFinite(button.width) || !Number.isFinite(button.height) || button.width < 48 || button.height < 32 || button.width > 1600 || button.height > 600) {
          add('error', 'dialogue-button-size', `${setLabel} · ${modeLabel}快捷按钮「${label}」尺寸 ${Math.round(button.width || 0)}×${Math.round(button.height || 0)} 超出范围（宽 48–1600、高 32–600）。`);
        }
        if (!Number.isFinite(button.x) || !Number.isFinite(button.y) || button.x < 0 || button.x > 1 || button.y < 0 || button.y > 1) {
          add('warning', 'dialogue-button-position', `${setLabel} · ${modeLabel}快捷按钮「${label}」的中心位置超出 0–1 的设计画布范围。`);
        }
        for (const [field, fieldLabel] of [
          ['backgroundColor', '背景色'],
          ['hoverColor', '悬停背景色'],
          ['textColor', '文字色'],
          ['borderColor', '描边色'],
        ] as Array<[keyof typeof button, string]>) {
          const value = String(button[field] ?? '');
          if (!/^#[0-9a-fA-F]{6}$/.test(value)) {
            add('warning', 'dialogue-button-color', `${setLabel} · ${modeLabel}快捷按钮「${label}」的${fieldLabel}「${String(value)}」不是 6 位十六进制颜色，导出时回退为默认色。`);
          }
        }
        if (
          !Number.isFinite(button.borderWidth) ||
          button.borderWidth < 0 ||
          button.borderWidth > 6 ||
          !Number.isFinite(button.radius) ||
          button.radius < 0 ||
          button.radius > 32 ||
          !Number.isFinite(button.fontSize) ||
          button.fontSize < 12 ||
          button.fontSize > 72
        ) {
          add('warning', 'dialogue-button-style', `${setLabel} · ${modeLabel}快捷按钮「${label}」的描边 / 圆角 / 字号超出建议范围（描边 0–6、圆角 0–32、字号 12–72）。`);
        }
      }
    };
    if (set.dialogue?.window) checkDialoguePanel('对话框', set.dialogue.window);
    if (set.dialogue?.namebox?.enabled) checkDialoguePanel('名牌', set.dialogue.namebox);
    checkDialogueButtons('对话', set.dialogue?.buttons);
    checkDialoguePanel('NVL 窗口', set.nvl?.window);
    checkDialogueButtons('NVL', set.nvl?.buttons);
    if (set.nvl && (!Number.isFinite(set.nvl.lineSpacing) || set.nvl.lineSpacing < 0 || set.nvl.lineSpacing > 80)) {
      add('warning', 'dialogue-nvl-spacing', `${setLabel} · NVL 行距 ${set.nvl.lineSpacing} 超出建议范围（0–80）。`);
    }
  });

  const logoIds = new Set<string>();
  project.opening.logos.forEach((logo, index) => {
    if (!logo.id || logoIds.has(logo.id)) add('error', 'logo-id', `第 ${index + 1} 个开场 Logo 的内部 id 缺失或重复。`);
    logoIds.add(logo.id);
    if (logo.imageAssetId) {
      const asset = getAsset(project, logo.imageAssetId);
      if (!asset) add('warning', 'logo-image', `开场 Logo「${logo.name || logo.title || index + 1}」的图片素材不存在；导出时只显示文字。`);
      else if (asset.kind === 'bgm' || asset.kind === 'sfx' || asset.kind === 'voice') add('warning', 'logo-image-kind', `开场 Logo「${logo.name || logo.title || index + 1}」引用了非图片素材，导出时只显示文字。`);
    }
    if (!logo.title.trim() && !logo.subtitle.trim() && !logo.imageAssetId) {
      add('warning', 'logo-empty', `第 ${index + 1} 个开场 Logo 没有图片也没有标题文字，只会显示纯色背景。`);
    }
    if (!Number.isFinite(logo.duration) || logo.duration < 0.4 || logo.duration > 30) {
      add('warning', 'logo-duration', `开场 Logo「${logo.name || index + 1}」的展示时长应在 0.4–30 秒。`);
    }
    if (!Number.isFinite(logo.fade) || logo.fade < 0 || logo.fade > 5) {
      add('warning', 'logo-fade', `开场 Logo「${logo.name || index + 1}」的淡入淡出秒数应在 0–5 秒。`);
    }
    for (const [field, label] of [['backgroundColor', '背景色'], ['textColor', '文字色']] as Array<[keyof typeof logo, string]>) {
      const value = String(logo[field] ?? '');
      if (!/^#[0-9a-fA-F]{6}$/.test(value)) {
        add('warning', 'logo-color', `开场 Logo「${logo.name || index + 1}」的${label}「${value}」不是 6 位十六进制颜色，导出时回退为默认色。`);
      }
    }
  });

  // sort errors → warnings → info
  const weight = { error: 0, warning: 1, info: 2 } as const;
  issues.sort((a, b) => weight[a.severity] - weight[b.severity]);
  return issues;
}
