import React from 'react';
import {
  Clock,
  Copy,
  Focus,
  Palette,
  PanelsTopLeft,
  PencilLine,
  RectangleHorizontal,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Type,
  Upload,
  Vibrate,
  Volume2,
  Zap,
  ZoomIn,
} from 'lucide-react';
import type { Project, Stage, StageEvent } from '../types';
import { useApp } from '../store';
import { assetName, eventTitle, truncate } from '../lib/describe';
import { QUICK_EFFECT_PRESETS } from '../lib/factories';
import type { ContextMenuEntry, ContextMenuState } from './ContextMenu';

function effectIcon(effect: string): React.ReactNode {
  switch (effect) {
    case 'flash':
      return <Zap size={14} />;
    case 'shake':
      return <Vibrate size={14} />;
    case 'zoom':
      return <ZoomIn size={14} />;
    case 'blur':
      return <Focus size={14} />;
    case 'letterbox':
      return <RectangleHorizontal size={14} />;
    default:
      return <Sparkles size={14} />;
  }
}

const EVENT_TYPE_LABEL: Record<StageEvent['type'], string> = {
  dialogue: '对白',
  nvl: 'NVL 段落',
  sprite: '立绘 / UI 叠加',
  hide: '隐藏图像',
  background: '背景切换',
  effect: '演出特效',
  audio: '音频',
  choice: '分支选择',
  variable: '变量操作',
  ui_switch: 'UI 切换',
};

function eventMenuDetail(event: StageEvent, project: Project): string {
  if (event.type === 'dialogue') return `${truncate(eventTitle(event, project), 32)} · ${event.duration.toFixed(1)}s`;
  if (event.type === 'nvl') return `${event.overlayTitle?.trim() || 'NVL 页面'} · ${event.lines.length} 行 · ${event.duration.toFixed(1)}s`;
  if (event.type === 'audio') {
    return `${event.action === 'stop' ? '停止' : event.channel === 'bgm' ? 'BGM' : '音效'} · ${event.action === 'play' ? assetName(project, event.assetId) : ''}`.trim();
  }
  if (event.type === 'effect') return `${Math.round(event.intensity * 100)}% · ${event.duration.toFixed(1)}s`;
  if (event.type === 'ui_switch') {
    const target = project.uiSets.find((s) => s.id === event.uiSetId);
    return `之后持续使用「${target?.name ?? '（套件缺失）'}」`;
  }
  return `${event.start.toFixed(1)}s → ${(event.start + event.duration).toFixed(1)}s`;
}

/** 右键事件片段（时间轴或预览画布上的对白 / 叠加图）的快捷菜单。 */
export function buildEventContextMenu(
  project: Project,
  event: StageEvent,
  x: number,
  y: number,
): ContextMenuState {
  const st = useApp.getState();
  const items: ContextMenuEntry[] = [];
  const canQuickEdit = event.type === 'dialogue' || event.type === 'nvl';

  if (canQuickEdit) {
    items.push({
      kind: 'action',
      id: 'quick-edit',
      label: event.type === 'nvl' ? '快速编辑 NVL 页…' : '快速编辑对白…',
      icon: <PencilLine size={14} />,
      onSelect: () => st.openQuickEdit(event.id),
    });
  }
  items.push(
    {
      kind: 'action',
      id: 'open-properties',
      label: canQuickEdit ? '打开完整属性' : '打开属性（检查器）',
      icon: <SlidersHorizontal size={14} />,
      onSelect: () => st.selectEvent(event.id),
    },
    {
      kind: 'action',
      id: 'seek-start',
      label: '跳到片段起点',
      icon: <Clock size={14} />,
      shortcut: `${event.start.toFixed(1)}s`,
      onSelect: () => st.seek(event.start, { pause: true }),
    },
    { kind: 'separator' },
    {
      kind: 'action',
      id: 'duplicate',
      label: '复制事件（起点 +0.5s）',
      icon: <Copy size={14} />,
      onSelect: () => {
        st.duplicateEvent(event.id);
        st.showToast('已复制事件（Ctrl+Z 可撤销）', 'success');
      },
    },
    {
      kind: 'action',
      id: 'delete',
      label: '删除事件',
      icon: <Trash2 size={14} />,
      danger: true,
      onSelect: () => {
        st.removeEvent(event.id);
        st.showToast('已删除事件（Ctrl+Z 可撤销）', 'info');
      },
    },
  );

  if (canQuickEdit) {
    const startLabel = `${event.start.toFixed(1)}s`;
    items.push({ kind: 'separator' }, { kind: 'heading', label: '快速添加演出效果', detail: startLabel });
    for (const preset of QUICK_EFFECT_PRESETS) {
      items.push({
        kind: 'action',
        id: `fx-${preset.effect}`,
        label: preset.label,
        detail: preset.detail,
        icon: effectIcon(preset.effect),
        onSelect: () =>
          st.insertPresetEffect(preset.effect, event.start, {
            duration: preset.duration,
            intensity: preset.intensity,
          }),
      });
    }

    const sfxAssets = project.assets.filter((a) => a.kind === 'sfx').slice(0, 8);
    items.push({ kind: 'heading', label: '快速添加音效', detail: startLabel });
    if (sfxAssets.length === 0) {
      items.push({
        kind: 'action',
        id: 'goto-assets',
        label: '前往素材库上传音效…',
        icon: <Upload size={14} />,
        onSelect: () => {
          st.pause();
          st.setActiveTab('assets');
          st.showToast('请先上传音效素材，再回到舞台右键快速添加。', 'info');
        },
      });
    } else {
      for (const asset of sfxAssets) {
        const duration = asset.duration ? ` · ${asset.duration.toFixed(1)}s` : '';
        items.push({
          kind: 'action',
          id: `sfx-${asset.id}`,
          label: asset.name,
          detail: `音效${duration}`,
          icon: <Volume2 size={14} />,
          onSelect: () => st.insertPresetSfx(asset.id, event.start),
        });
      }
    }
  }

  if (event.type === 'ui_switch') {
    items.push(
      { kind: 'separator' },
      { kind: 'heading', label: '此切换点之后使用', detail: '持续生效' },
    );
    for (const set of project.uiSets.slice(0, 10)) {
      const current = set.id === event.uiSetId;
      items.push({
        kind: 'action',
        id: `ui-set-${set.id}`,
        label: set.name || set.id,
        detail: current ? '当前目标' : set.id === project.uiSets[0]?.id ? '默认 UI' : set.condition.trim() ? '备用条件' : '时间轴切换',
        icon: <PanelsTopLeft size={14} />,
        onSelect: () => {
          st.updateEvent(event.id, { uiSetId: set.id });
          st.showToast(`此 UI 切换点之后将使用「${set.name || set.id}」`, 'success');
        },
      });
    }
  }

  return {
    x,
    y,
    title: `${EVENT_TYPE_LABEL[event.type] ?? '事件'} · ${event.start.toFixed(1)}s`,
    subtitle: eventMenuDetail(event, project),
    items,
  };
}

/** 右键舞台画布 / 舞台空白处的快捷菜单。 */
export function buildStageContextMenu(project: Project, stage: Stage, x: number, y: number): ContextMenuState {
  const st = useApp.getState();
  const isStart = project.startStageId === stage.id;
  const items: ContextMenuEntry[] = [
    {
      kind: 'action',
      id: 'stage-properties',
      label: '打开舞台属性',
      icon: <SlidersHorizontal size={14} />,
      onSelect: () => st.selectEvent(null),
    },
    {
      kind: 'action',
      id: 'stage-typography',
      label: '字体与排版…',
      icon: <Type size={14} />,
      onSelect: () => st.openModal('typography'),
    },
    {
      kind: 'action',
      id: 'stage-character-fonts',
      label: '角色字体与颜色…',
      icon: <Palette size={14} />,
      onSelect: () => st.openModal('characters'),
    },
    { kind: 'separator' },
    {
      kind: 'action',
      id: 'stage-duplicate',
      label: '复制舞台',
      icon: <Copy size={14} />,
      onSelect: () => st.duplicateStage(stage.id),
    },
  ];
  if (!isStart) {
    items.push({
      kind: 'action',
      id: 'stage-set-start',
      label: '设为起始舞台',
      icon: <Star size={14} />,
      onSelect: () => st.setStartStage(stage.id),
    });
  }
  items.push(
    { kind: 'separator' },
    {
      kind: 'action',
      id: 'stage-delete',
      label: '删除舞台…',
      icon: <Trash2 size={14} />,
      danger: true,
      onSelect: () =>
        st.askConfirm({
          title: `删除舞台「${stage.name}」？`,
          message: '所有指向该舞台的默认后继与选项跳转会被清空，舞台内事件也会一并删除。可通过 Ctrl+Z 撤销。',
          confirmLabel: '删除舞台',
          danger: true,
          onConfirm: () => st.deleteStage(stage.id),
        }),
    },
  );
  return {
    x,
    y,
    title: `舞台 · ${stage.name}`,
    subtitle: `${stage.label} · ${stage.events.length} 个事件`,
    items,
  };
}
