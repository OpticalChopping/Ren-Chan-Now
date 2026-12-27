import type { Project, StageEvent, VarOp } from '../types';
import { EFFECT_LABEL, EVENT_LABEL } from '../types';
import { getAsset, getCharacter, getVariable } from './compiler';

export function opSymbol(op: VarOp): string {
  switch (op) {
    case 'set':
      return '=';
    case 'add':
      return '+=';
    case 'sub':
      return '-=';
    case 'toggle':
      return '取反';
    default:
      return '=';
  }
}

export function opLabel(op: VarOp): string {
  switch (op) {
    case 'set':
      return '设为';
    case 'add':
      return '增加';
    case 'sub':
      return '减少';
    case 'toggle':
      return '取反';
    default:
      return op;
  }
}

export function truncate(text: string, max = 26): string {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

export function assetName(project: Project, id: string | null | undefined): string {
  return getAsset(project, id)?.name ?? (id ? '（素材缺失）' : '（未选择）');
}

export function characterName(project: Project, id: string | undefined): string {
  return getCharacter(project, id || '')?.displayName ?? (id || '旁白');
}

export function eventTitle(event: StageEvent, project: Project): string {
  switch (event.type) {
    case 'dialogue':
      return `${characterName(project, event.characterId)}：${truncate(event.text, 18)}`;
    case 'nvl':
      return event.overlayTitle?.trim() || `NVL · ${event.lines.length} 行`;
    case 'sprite':
      return assetName(project, event.assetId);
    case 'hide':
      return `隐藏 ${event.tag}`;
    case 'background':
      return assetName(project, event.assetId);
    case 'effect':
      return `${EFFECT_LABEL[event.effect]} ${Math.round(event.intensity * 100)}%`;
    case 'audio':
      if (event.action === 'stop') return `停止 ${event.channel === 'bgm' ? 'BGM' : '音效'}`;
      return event.assetId ? assetName(project, event.assetId) : EVENT_LABEL.audio;
    case 'choice':
      return truncate(event.prompt || `选择 · ${event.options.length} 项`, 22);
    case 'variable': {
      const v = getVariable(project, event.variableId);
      const val = typeof event.value === 'boolean' ? (event.value ? 'True' : 'False') : event.value;
      return `${v?.name ?? '未知变量'} ${opSymbol(event.op)} ${event.op === 'toggle' ? '' : val}`.trim();
    }
    case 'ui_switch':
      return `UI → ${project.uiSets.find((s) => s.id === event.uiSetId)?.name ?? '（套件缺失）'}`;
    default:
      return EVENT_LABEL[(event as StageEvent).type] ?? '事件';
  }
}

export function eventTypeShort(event: StageEvent): string {
  switch (event.type) {
    case 'dialogue':
      return '对白';
    case 'nvl':
      return 'NVL';
    case 'sprite':
      return event.layer === 'ui' ? 'UI' : '立绘';
    case 'hide':
      return '隐藏';
    case 'background':
      return '背景';
    case 'effect':
      return '特效';
    case 'audio':
      return event.channel === 'bgm' ? 'BGM' : '音效';
    case 'choice':
      return '分支';
    case 'variable':
      return '变量';
    case 'ui_switch':
      return 'UI 切换';
    default:
      return '事件';
  }
}

export function typeBadgeClass(event: StageEvent): string {
  switch (event.type) {
    case 'dialogue':
      return 'is-dialogue';
    case 'nvl':
      return 'is-nvl';
    case 'sprite':
      return event.layer === 'ui' ? 'is-ui' : 'is-sprite';
    case 'hide':
      return 'is-hide';
    case 'background':
      return 'is-bg';
    case 'effect':
      return 'is-effect';
    case 'audio':
      return event.channel === 'bgm' ? 'is-bgm' : 'is-sfx';
    case 'choice':
      return 'is-choice';
    case 'variable':
      return 'is-var';
    case 'ui_switch':
      return 'is-ui-switch';
    default:
      return '';
  }
}
