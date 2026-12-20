import { useMemo, useState } from 'react';
import clsx from 'clsx';
import {
  BookOpenText,
  Clapperboard,
  GitBranch,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Music2,
  Plus,
  Search,
  Star,
  Type,
  Volume2,
} from 'lucide-react';
import { useApp } from '../store';
import type { Asset, AssetKind, Stage } from '../types';
import { KIND_LABEL } from '../types';
import { resolveAssetUrl } from '../lib/exporter';
import { IconButton, Segmented } from './common';

const KIND_TONE: Record<AssetKind, string> = {
  background: 'amber',
  sprite: 'rose',
  ui: 'cyan',
  bgm: 'green',
  sfx: 'purple',
  voice: 'blue',
  font: 'blue',
};

function assetCountLabel(n: number): string {
  return n === 1 ? '1 个事件' : `${n} 个事件`;
}

function StageRow({
  stage,
  active,
  isStart,
  bgUrl,
  onSelect,
}: {
  stage: Stage;
  active: boolean;
  isStart: boolean;
  bgUrl?: string;
  onSelect: () => void;
}) {
  const hasNvl = stage.events.some((e) => e.type === 'nvl');
  const hasChoice = stage.events.some((e) => e.type === 'choice');
  const hasBgm = stage.events.some((e) => e.type === 'audio' && e.channel === 'bgm' && e.action === 'play');
  return (
    <button
      type="button"
      className={clsx('stage-row', active && 'is-active')}
      onClick={onSelect}
      title={`打开舞台「${stage.name}」\nlabel ${stage.label} · ${stage.events.length} 个事件\n${stage.description || '点击切换到该舞台并在预览区查看'}`}
    >
      <div className="stage-row-thumb">
        {bgUrl ? <img src={bgUrl} alt="" draggable={false} /> : <div className="stage-row-thumb-empty"><ImageIcon size={16} /></div>}
        {isStart && <span className="stage-row-start"><Star size={9} fill="currentColor" /> START</span>}
      </div>
      <div className="stage-row-body">
        <div className="stage-row-name">{stage.name}</div>
        <div className="stage-row-label">{stage.label}</div>
        <div className="stage-row-meta">
          <span>{assetCountLabel(stage.events.length)}</span>
          <span className="stage-row-icons">
            {hasNvl && <span title="包含 NVL 段落"><BookOpenText size={12} /></span>}
            {hasChoice && <span title="包含分支选择"><GitBranch size={12} /></span>}
            {hasBgm && <span title="包含 BGM"><Music2 size={12} /></span>}
          </span>
        </div>
      </div>
    </button>
  );
}

export function StageSidebar() {
  const project = useApp((s) => s.project);
  const selectedStageId = useApp((s) => s.selectedStageId);
  const selectStage = useApp((s) => s.selectStage);
  const addStage = useApp((s) => s.addStage);
  const tab = useApp((s) => s.stageSidebarTab);
  const setTab = useApp((s) => s.setStageSidebarTab);
  const playhead = useApp((s) => s.playhead);
  const insertAssetAt = useApp((s) => s.insertAssetAt);
  const showToast = useApp((s) => s.showToast);
  const [filter, setFilter] = useState<'all' | 'image' | 'audio' | 'font'>('all');
  const [search, setSearch] = useState('');

  const assets = useMemo(() => {
    return project.assets.filter((a) => {
      const isImage = a.kind === 'background' || a.kind === 'sprite' || a.kind === 'ui';
      if (filter === 'image' && !isImage) return false;
      if (filter === 'audio' && (isImage || a.kind === 'font')) return false;
      if (filter === 'font' && a.kind !== 'font') return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${a.name} ${a.fileName} ${a.tags.join(' ')}`.toLowerCase().includes(q);
    });
  }, [project.assets, filter, search]);

  const handleNewStage = () => {
    const id = addStage({ open: true });
    void id;
    showToast('已创建新舞台，可在右侧设置背景与名称', 'success');
  };

  const handleDragStart = (e: React.DragEvent, asset: Asset) => {
    if (asset.kind === 'font') {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('application/x-stagelab-asset', asset.id);
    e.dataTransfer.setData('text/plain', asset.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside className="stage-sidebar panel-surface">
      <div className="sidebar-top">
        <Segmented
          value={tab}
          onChange={(v) => setTab(v)}
          options={[
            { value: 'stages', label: <><Clapperboard size={13} /> 舞台 <span className="seg-count">{project.stages.length}</span></>, title: '舞台列表 · 切换 / 新建舞台，查看每个舞台的路线与事件' },
            { value: 'assets', label: <><Layers size={13} /> 素材 <span className="seg-count">{project.assets.length}</span></>, title: '素材抽屉 · 把素材拖到舞台画布，或双击在播放头处插入' },
          ]}
        />
      </div>

      {tab === 'stages' ? (
        <>
          <div className="sidebar-scroll stage-list">
            {project.stages.map((s) => {
              const bg = project.assets.find((a) => a.id === s.backgroundAssetId);
              return (
                <StageRow
                  key={s.id}
                  stage={s}
                  active={s.id === selectedStageId}
                  isStart={s.id === project.startStageId}
                  bgUrl={bg ? resolveAssetUrl(bg.url) : undefined}
                  onSelect={() => selectStage(s.id)}
                />
              );
            })}
            {project.stages.length === 0 && (
              <div className="sidebar-empty">还没有舞台。点击下方按钮创建第一幕。</div>
            )}
          </div>
          <div className="sidebar-footer">
            <button type="button" className="btn btn-outline btn-block" onClick={handleNewStage} title="新建一个空白舞台，并在右侧设置背景、名称与路线">
              <Plus size={15} /> 新建舞台
            </button>
            <p className="sidebar-tip">每个舞台基于一张背景，叠加立绘、UI 与演出。切换舞台会重置单舞台预览。</p>
          </div>
        </>
      ) : (
        <>
          <div className="asset-tray-tools">
            <div className="search-mini">
              <Search size={13} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索素材…" aria-label="搜索素材" />
            </div>
            <div className="chip-row">
              {([
                ['all', '全部'],
                ['image', '图像'],
                ['audio', '音频'],
                ['font', '字体'],
              ] as const).map(([v, label]) => (
                <button key={v} type="button" className={clsx('mini-chip', filter === v && 'is-active')} onClick={() => setFilter(v)} title={`素材抽屉筛选：${label}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="sidebar-scroll asset-tray">
            {assets.map((a) => {
              const isImage = a.kind === 'background' || a.kind === 'sprite' || a.kind === 'ui';
              return (
                <div
                  key={a.id}
                  className="asset-tray-item"
                  draggable={a.kind !== 'font'}
                  onDragStart={(e) => handleDragStart(e, a)}
                  onDoubleClick={() => insertAssetAt(a.id, { start: playhead })}
                  title={
                    a.kind === 'font'
                      ? `${a.name} · 字体\n双击打开「字体与排版」，为 ADV / NVL 或角色分配字体`
                      : `${a.name} · ${KIND_LABEL[a.kind]}\n拖到舞台画布以放置；双击在 ${playhead.toFixed(1)}s 处插入`
                  }
                >
                  <div className={clsx('asset-tray-thumb', !isImage && (a.kind === 'font' ? 'is-font' : 'is-audio'))}>
                    {isImage ? (
                      <img src={resolveAssetUrl(a.url)} alt="" draggable={false} />
                    ) : a.kind === 'bgm' ? (
                      <Music2 size={18} />
                    ) : a.kind === 'font' ? (
                      <Type size={18} />
                    ) : (
                      <Volume2 size={18} />
                    )}
                    <span className={`kind-dot tone-${KIND_TONE[a.kind]}`} />
                  </div>
                  <div className="asset-tray-info">
                    <div className="asset-tray-name">{a.name}</div>
                    <div className="asset-tray-meta">{KIND_LABEL[a.kind]}{a.duration ? ` · ${a.duration.toFixed(1)}s` : a.width ? ` · ${a.width}×${a.height}` : ''}</div>
                  </div>
                  <GripVertical size={13} className="asset-tray-grip" />
                </div>
              );
            })}
            {assets.length === 0 && (
              <div className="sidebar-empty">
                没有匹配的素材。<br />在「素材库」页上传，或清除筛选条件。
              </div>
            )}
          </div>
          <div className="sidebar-footer">
            <p className="sidebar-tip">
              <strong>拖拽</strong>素材到舞台画布即可放置；<strong>双击</strong>可在播放头处插入。拖入背景素材会直接替换当前舞台背景。
            </p>
          </div>
        </>
      )}
    </aside>
  );
}
