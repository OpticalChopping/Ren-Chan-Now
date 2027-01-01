import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  AudioLines,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  LayoutPanelTop,
  Mic,
  Music2,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
  Type,
  Upload,
  UserRound,
  Volume2,
} from 'lucide-react';
import { useApp } from '../store';
import type { Asset, AssetKind } from '../types';
import { KIND_LABEL } from '../types';
import { createAssetFromFile, isImageKind } from '../lib/assets';
import { resolveAssetUrl } from '../lib/exporter';
import { fontFamilyForId } from '../lib/fonts';
import { Field, Segmented, Select, TextArea, TextInput } from './common';
import {
  ASSET_PLACEMENT_OPTIONS,
  assetDefaultPlacementSummary,
  normalizePositionPreset,
  supportsCustomAssetDefault,
} from '../lib/placement';

const ORDERED_KINDS: AssetKind[] = ['background', 'sprite', 'ui', 'bgm', 'sfx', 'voice', 'font'];

const KIND_ICON: Record<AssetKind, React.ReactNode> = {
  background: <ImageIcon size={13} />,
  sprite: <UserRound size={13} />,
  ui: <LayoutPanelTop size={13} />,
  bgm: <Music2 size={13} />,
  sfx: <AudioLines size={13} />,
  voice: <Mic size={13} />,
  font: <Type size={13} />,
};

const FOLDER_LABEL: Record<AssetKind, string> = {
  background: 'bg/',
  sprite: 'sprites/',
  ui: 'ui/',
  bgm: 'bgm/',
  sfx: 'sfx/',
  voice: 'voice/',
  font: 'fonts/',
};

function fmtBytes(n?: number): string {
  if (!n) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function fmtDuration(d?: number): string {
  if (!d) return '—';
  const m = Math.floor(d / 60);
  const s = d % 60;
  return m > 0 ? `${m}:${s.toFixed(1).padStart(4, '0')}` : `${d.toFixed(2)}s`;
}

function AudioArt({ asset, size = 'card' }: { asset: Asset; size?: 'card' | 'detail' }) {
  const bars = useMemo(() => {
    let seed = 0;
    for (let i = 0; i < asset.name.length; i++) seed = (seed * 31 + asset.name.charCodeAt(i)) % 9973;
    return Array.from({ length: size === 'detail' ? 56 : 32 }, (_, i) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return 0.18 + ((seed >> 8) % 1000) / 1000 * 0.82;
    });
  }, [asset.name, size]);
  return (
    <div className={clsx('audio-art', `is-${size}`, asset.kind === 'bgm' && 'is-bgm')}>
      <div className="audio-art-icon">
        {asset.kind === 'bgm' ? <Music2 size={size === 'detail' ? 34 : 22} /> : <AudioLines size={size === 'detail' ? 34 : 22} />}
      </div>
      <div className="audio-wave">
        {bars.map((h, i) => (
          <span key={i} style={{ height: `${h * 100}%` }} />
        ))}
      </div>
      <div className="audio-art-kind">{KIND_LABEL[asset.kind]}</div>
    </div>
  );
}

function FontArt({ asset, size = 'card' }: { asset: Asset; size?: 'card' | 'detail' }) {
  const family = `"${fontFamilyForId(asset.id)}", var(--font-display), serif`;
  return (
    <div className={clsx('font-art', `is-${size}`)}>
      <div className="font-art-glyph" style={{ fontFamily: family }}>Aa</div>
      <div className="font-art-kind">字体</div>
    </div>
  );
}

function AssetCard({
  asset,
  selected,
  playing,
  onSelect,
  onTogglePlay,
}: {
  asset: Asset;
  selected: boolean;
  playing: boolean;
  onSelect: () => void;
  onTogglePlay: (e: React.MouseEvent) => void;
}) {
  const image = isImageKind(asset.kind);
  const isFont = asset.kind === 'font';
  const transparent = asset.kind === 'sprite' || asset.kind === 'ui';
  return (
    <button
      type="button"
      className={clsx('asset-card', selected && 'is-selected')}
      onClick={onSelect}
      title={`${asset.name} · ${asset.fileName}`}
    >
      <div className={clsx('asset-card-thumb', transparent && 'is-checker', !image && (isFont ? 'is-font' : 'is-audio'))}>
        {image ? (
          <img src={resolveAssetUrl(asset.url)} alt={asset.name} className={asset.kind === 'background' ? 'is-cover' : 'is-contain'} loading="lazy" />
        ) : isFont ? (
          <FontArt asset={asset} />
        ) : (
          <AudioArt asset={asset} />
        )}
        <div className="asset-card-badges">
          <span className={`asset-kind-badge kind-${asset.kind}`}>{KIND_ICON[asset.kind]} {KIND_LABEL[asset.kind]}</span>
        </div>
        {!image && !isFont && (
          <span
            className={clsx('asset-play-btn', playing && 'is-playing')}
            role="button"
            tabIndex={0}
            title={playing ? '停止试听' : '试听'}
            onClick={onTogglePlay}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onTogglePlay(e as unknown as React.MouseEvent);
              }
            }}
          >
            {playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
          </span>
        )}
        {asset.duration && !image && !isFont && <span className="asset-duration-badge">{fmtDuration(asset.duration)}</span>}
        {asset.source === 'upload' && <span className="asset-upload-badge">上传</span>}
      </div>
      <div className="asset-card-body">
        <div className="asset-card-name">{asset.name}</div>
        <div className="asset-card-meta">
          {asset.width && asset.height ? `${asset.width}×${asset.height}` : isFont ? KIND_LABEL[asset.kind] : fmtDuration(asset.duration)}
          <span className="asset-card-sep">·</span>
          <span className="asset-card-path">{asset.fileName.split('/').pop()}</span>
        </div>
      </div>
    </button>
  );
}

export function AssetLibrary() {
  const project = useApp((s) => s.project);
  const selectedAssetId = useApp((s) => s.selectedAssetId);
  const filter = useApp((s) => s.assetFilter);
  const search = useApp((s) => s.assetSearch);
  const addAssets = useApp((s) => s.addAssets);
  const updateAsset = useApp((s) => s.updateAsset);
  const deleteAsset = useApp((s) => s.deleteAsset);
  const setFilter = useApp((s) => s.setAssetFilter);
  const setSearch = useApp((s) => s.setAssetSearch);
  const selectAsset = useApp((s) => s.selectAsset);
  const insertAssetAt = useApp((s) => s.insertAssetAt);
  const showToast = useApp((s) => s.showToast);
  const askConfirm = useApp((s) => s.askConfirm);
  const playhead = useApp((s) => s.playhead);
  const selectedStageId = useApp((s) => s.selectedStageId);
  const selectedStage = project.stages.find((s) => s.id === selectedStageId);

  const [uploadKind, setUploadKind] = useState<AssetKind | 'auto'>('auto');
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const selected = project.assets.find((a) => a.id === selectedAssetId) ?? null;
  const selectedPreset = selected ? normalizePositionPreset(selected.positionPreset) : null;

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: project.assets.length };
    for (const k of ORDERED_KINDS) c[k] = project.assets.filter((a) => a.kind === k).length;
    return c;
  }, [project.assets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return project.assets.filter((a) => {
      if (filter !== 'all' && a.kind !== filter) return false;
      if (!q) return true;
      return `${a.name} ${a.fileName} ${a.tags.join(' ')} ${a.description ?? ''}`.toLowerCase().includes(q);
    });
  }, [project.assets, filter, search]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  useEffect(() => {
    // 切换页面时停止试听
    return () => {
      audioRef.current?.pause();
      setPlayingId(null);
    };
  }, []);

  const togglePlay = (e: React.MouseEvent, asset: Asset) => {
    e.stopPropagation();
    if (playingId === asset.id) {
      audioRef.current?.pause();
      audioRef.current = null;
      setPlayingId(null);
      return;
    }
    audioRef.current?.pause();
    const audio = new Audio(resolveAssetUrl(asset.url));
    audio.volume = 0.85;
    audio.onended = () => {
      if (audioRef.current === audio) {
        audioRef.current = null;
        setPlayingId(null);
      }
    };
    audioRef.current = audio;
    setPlayingId(asset.id);
    audio.play().catch(() => {
      setPlayingId(null);
      showToast('浏览器无法解码这段音频；文件仍会原样导出到 Ren\'Py 工程（建议使用 wav / mp3 / ogg / opus）。', 'info');
    });
  };

  const handleFiles = async (files: File[]) => {
    if (!files.length) return;
    setUploading(true);
    let projectAcc = useApp.getState().project;
    const added: Asset[] = [];
    const warnings: string[] = [];
    const errors: string[] = [];
    for (const f of files) {
      try {
        const res = await createAssetFromFile(f, uploadKind, projectAcc);
        added.push(res.asset);
        if (res.warning) warnings.push(res.warning);
        projectAcc = { ...projectAcc, assets: [...projectAcc.assets, res.asset] };
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
    setUploading(false);
    if (added.length) {
      addAssets(added, warnings);
      if (errors.length) showToast(`${errors.length} 个文件未导入：${errors[0]}`, 'error');
    } else if (errors.length) {
      showToast(errors[0], 'error');
    }
  };

  const onPickFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    void handleFiles(files);
    e.target.value = '';
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files?.length) void handleFiles(Array.from(e.dataTransfer.files));
  };

  const copyPath = async (asset: Asset) => {
    try {
      await navigator.clipboard.writeText(asset.fileName);
      showToast(`已复制导出路径 ${asset.fileName}`, 'success');
    } catch {
      showToast(`导出路径：${asset.fileName}`, 'info');
    }
  };

  const handleInsert = (asset: Asset) => {
    if (!selectedStage) return;
    insertAssetAt(asset.id, { start: playhead });
  };

  const accept =
    uploadKind === 'auto' || uploadKind === 'font'
      ? 'image/*,audio/*,.svg,.ttf,.otf,font/ttf,font/otf'
      : isImageKind(uploadKind as AssetKind)
        ? 'image/*,audio/*,.svg'
        : 'audio/*';

  return (
    <div
      className={clsx('asset-view', dragActive && 'is-drag-active')}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setDragActive(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragActive(false);
      }}
      onDrop={onDrop}
    >
      <div className="asset-main panel-surface">
        <div className="asset-top">
          <div className="view-heading">
            <div className="view-heading-icon"><ImageIcon size={18} /></div>
            <div>
              <div className="view-heading-title">素材库</div>
              <div className="view-heading-sub">集中管理背景、立绘、UI 叠加图、BGM、音效与字体；素材会按原路径打入 Ren'Py 工程 ZIP。</div>
            </div>
          </div>
          <div className="asset-upload">
            <div className="asset-upload-kind">
              <span className="field-label">上传为</span>
              <Select
                value={uploadKind}
                onChange={(v) => setUploadKind(v as AssetKind | 'auto')}
                ariaLabel="上传素材类型"
                title="选择目标素材类型；auto = 按文件名推断"
              >
                <option value="auto">自动识别（按文件名）</option>
                {ORDERED_KINDS.map((k) => (
                  <option key={k} value={k}>{KIND_LABEL[k]}（{FOLDER_LABEL[k]}）</option>
                ))}
              </Select>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => fileRef.current?.click()} disabled={uploading} title={uploadKind === 'auto' ? '上传素材：可多选；类型按文件名自动识别（bg_ / ui_ / bgm 等）' : `上传为「${KIND_LABEL[uploadKind as AssetKind]}」，会导出到 game/${FOLDER_LABEL[uploadKind as AssetKind]}`}>
              {uploading ? <span className="btn-spinner" /> : <Upload size={15} />}
              {uploading ? '正在处理…' : '上传素材'}
            </button>
            <input
              ref={fileRef}
              type="file"
              className="sr-only"
              multiple
              accept={accept}
              onChange={onPickFiles}
            />
          </div>
        </div>

        <div className="asset-toolbar">
          <div className="asset-filter-row">
            <button
              type="button"
              className={clsx('filter-chip', filter === 'all' && 'is-active')}
              onClick={() => setFilter('all')}
              title="显示全部类型的素材"
            >
              全部 <span>{counts.all}</span>
            </button>
            {ORDERED_KINDS.map((k) => (
              <button
                key={k}
                type="button"
                className={clsx('filter-chip', `kind-${k}`, filter === k && 'is-active')}
                onClick={() => setFilter(k)}
                title={`只看「${KIND_LABEL[k]}」类型素材（当前 ${counts[k] ?? 0} 个）`}
              >
                {KIND_ICON[k]} {KIND_LABEL[k]} <span>{counts[k] ?? 0}</span>
              </button>
            ))}
          </div>
          <div className="asset-search">
            <Search size={14} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索名称、标签或导出路径…"
              aria-label="搜索素材"
            />
          </div>
        </div>

        <div className="asset-grid-scroll">
          {filtered.length > 0 ? (
            <div className="asset-grid">
              {filtered.map((a) => (
                <AssetCard
                  key={a.id}
                  asset={a}
                  selected={a.id === selectedAssetId}
                  playing={playingId === a.id}
                  onSelect={() => selectAsset(a.id)}
                  onTogglePlay={(e) => togglePlay(e, a)}
                />
              ))}
            </div>
          ) : (
            <div className="asset-empty">
              <div className="asset-empty-icon"><ImageIcon size={28} /></div>
              <div className="asset-empty-title">{project.assets.length === 0 ? '素材库还是空的' : '没有符合条件的素材'}</div>
              <div className="asset-empty-sub">
                {project.assets.length === 0
                  ? '点击右上角「上传素材」，或把 PNG / JPG / WEBP / SVG 图片与 WAV / MP3 / OGG 音频直接拖到这里。'
                  : '试试切换分类或清空搜索关键词。'}
              </div>
              <button type="button" className="btn btn-outline" onClick={() => fileRef.current?.click()}>
                <Upload size={14} /> 上传素材
              </button>
            </div>
          )}
        </div>
        <div className="asset-foot">
          <span>共 <b>{project.assets.length}</b> 个素材 · 图像 {counts.background + counts.sprite + counts.ui} · 音频 {counts.bgm + counts.sfx + counts.voice} · 字体 {counts.font ?? 0}</span>
          <span className="asset-foot-right">支持 PNG / JPG / WEBP / AVIF / SVG、WAV / MP3 / OGG / OPUS / FLAC 与 TTF / OTF 字体</span>
        </div>
      </div>

      <aside className="asset-detail panel-surface">
        {selected ? (
          <>
            <div className="asset-detail-head">
              <div>
                <div className="asset-detail-eyebrow">ASSET DETAIL</div>
                <div className="asset-detail-title">{selected.name}</div>
              </div>
              <span className={`asset-kind-badge kind-${selected.kind}`}>{KIND_ICON[selected.kind]} {KIND_LABEL[selected.kind]}</span>
            </div>
            <div className={clsx('asset-detail-preview', (selected.kind === 'sprite' || selected.kind === 'ui') && 'is-checker', selected.kind === 'font' && 'is-font')}>
              {isImageKind(selected.kind) ? (
                <img src={resolveAssetUrl(selected.url)} alt={selected.name} />
              ) : selected.kind === 'font' ? (
                <FontArt asset={selected} size="detail" />
              ) : (
                <>
                  <AudioArt asset={selected} size="detail" />
                  <button type="button" className="asset-detail-play" onClick={(e) => togglePlay(e, selected)}>
                    {playingId === selected.id ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
                    {playingId === selected.id ? '停止试听' : '试听'}
                  </button>
                </>
              )}
            </div>
            <div className="asset-detail-meta-grid">
              <div><span>导出路径</span><code>{selected.fileName}</code></div>
              <div><span>{selected.kind === 'font' ? '类型' : '尺寸 / 时长'}</span><b>{selected.kind === 'font' ? 'TTF / OTF 字体' : selected.width && selected.height ? `${selected.width} × ${selected.height} px` : selected.duration ? fmtDuration(selected.duration) : '—'}</b></div>
              <div><span>文件大小</span><b>{fmtBytes(selected.size)}</b></div>
              <div><span>MIME</span><b>{selected.mime || '—'}</b></div>
              <div><span>来源</span><b>{selected.source === 'demo' ? '演示素材' : '用户上传'}</b></div>
              <div><span>素材 id</span><code>{selected.id.slice(0, 18)}</code></div>
            </div>
            <Field label="显示名称">
              <TextInput
                value={selected.name}
                onChange={(v) => updateAsset(selected.id, { name: v }, { mergeKey: `asset:${selected.id}:name` })}
                placeholder="素材名称"
              />
            </Field>
            <Field label="标签" hint="用逗号分隔；标签只用于搜索，不写入脚本。">
              <TextInput
                value={selected.tags.join(', ')}
                onChange={(v) =>
                  updateAsset(
                    selected.id,
                    { tags: v.split(/[,，]/).map((s) => s.trim()).filter(Boolean) },
                    { mergeKey: `asset:${selected.id}:tags` },
                  )
                }
                placeholder="例如：教室, 黄昏, 背景"
              />
            </Field>
            <Field label="说明（仅素材库）">
              <TextArea
                value={selected.description ?? ''}
                onChange={(v) => updateAsset(selected.id, { description: v }, { mergeKey: `asset:${selected.id}:desc` })}
                rows={2}
                placeholder="给素材写一条备注…"
              />
            </Field>
            {isImageKind(selected.kind) && (
              <>
                <Field
                  label="默认摆放（新插入）"
                  hint={
                    selected.kind === 'background'
                      ? "选择左 / 中 / 右后，舞台背景的 scene / show 会使用 Ren'Py 内建 at left / center / right；自定义模式保持全屏。"
                      : "选择左 / 中 / 右后，新插入的该立绘 / UI 会直接使用 Ren'Py 内建变换；已有事件不受影响。自定义模式使用「设为该素材默认位置」保存的中心点。"
                  }
                >
                  <Segmented
                    size="sm"
                    value={selectedPreset ?? 'custom'}
                    options={ASSET_PLACEMENT_OPTIONS}
                    onChange={(value) =>
                      updateAsset(
                        selected.id,
                        { positionPreset: value === 'custom' ? null : (value as 'left' | 'center' | 'right') },
                        { mergeKey: `asset:${selected.id}:placement` },
                      )
                    }
                  />
                </Field>
                <div className="field-hint field-hint-block">
                  当前默认：{assetDefaultPlacementSummary(selected)}
                  {selectedPreset
                    ? '。'
                    : supportsCustomAssetDefault(selected)
                      ? '。在画布上拖动该素材的立绘 / UI 后，可在检查器点「设为该素材默认位置」。'
                      : '。'}
                </div>
              </>
            )}
            <div className="asset-detail-tip">
              {selected.kind === 'font'
                ? '字体素材不会插入时间轴：点击「打开字体与排版」，为 ADV 常规舞台与 NVL 全屏文字页分别选择字体，或为单个角色指定独立字体与台词颜色。'
                : selected.kind === 'background'
                ? '在舞台编辑中拖入背景素材，会直接替换当前舞台的主背景；也可以通过「背景」事件在舞台中途换背景。默认摆放选择左 / 中 / 右时，生成的 scene / show 会追加 Ren\'Py 内建 at 变换。'
                : selected.kind === 'sprite' || selected.kind === 'ui'
                  ? '点击「插入当前舞台」会在播放头处生成叠加事件，并使用这里的默认摆放或已保存的默认位置；随后可在预览画布上单独拖动位置、拖动选中框角上的圆点缩放，不会改写素材默认。'
                  : '点击「插入当前舞台」会在播放头处生成音频事件（BGM 或音效）；可回到时间轴调整淡入淡出与音量。'}
            </div>
            <div className="asset-detail-actions">
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={() => handleInsert(selected)}
                disabled={!selectedStage}
                title={
                  selected.kind === 'font'
                    ? '打开「字体与排版」：把该字体分配给 ADV / NVL 或角色'
                    : selectedStage
                      ? `插入到舞台「${selectedStage.name}」的 ${playhead.toFixed(1)}s，并打开检查器调整`
                      : '请先选择一个舞台'
                }
              >
                {selected.kind === 'font' ? <Type size={15} /> : <Plus size={15} />}
                {selected.kind === 'font'
                  ? '打开字体与排版'
                  : selected.kind === 'background'
                    ? '设为当前舞台背景'
                    : `插入当前舞台（${playhead.toFixed(1)}s）`}
              </button>
              <div className="row-gap">
                <button type="button" className="btn btn-outline btn-sm grow" onClick={() => copyPath(selected)} title={`复制导出路径 ${selected.fileName}，可粘贴到 Ren'Py 脚本中`}>
                  <Copy size={13} /> 复制导出路径
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm is-danger"
                  title="删除素材及舞台中引用它的所有事件（可撤销）"
                  onClick={() =>
                    askConfirm({
                      title: `删除素材「${selected.name}」？`,
                      message:
                        selected.kind === 'font'
                          ? '引用该字体的 ADV / NVL 与角色字体设置会重置为默认；该操作可通过 Ctrl+Z 撤销。'
                          : '引用该素材的背景、立绘、UI 与音频事件会一并从舞台中移除；该操作可通过 Ctrl+Z 撤销。',
                      confirmLabel: '删除素材',
                      danger: true,
                      onConfirm: () => deleteAsset(selected.id),
                    })
                  }
                >
                  <Trash2 size={13} /> 删除
                </button>
              </div>
              {selectedStage && (
                <div className="asset-detail-current">
                  <ExternalLink size={12} /> 当前舞台：{selectedStage.name}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="asset-detail-empty">
            <div className="asset-detail-empty-art">
              <ImageIcon size={30} />
              <Music2 size={24} />
              <LayoutPanelTop size={26} />
            </div>
            <div className="asset-detail-empty-title">选择或上传一个素材</div>
            <p>点击左侧素材卡片查看详情、复制导出路径、试听音频或插入当前舞台。</p>
            <div className="asset-drop-hint">
              <Upload size={18} />
              <div>
                <strong>直接拖入文件</strong>
                <span>支持图片、音频与 TTF / OTF 字体，自动按扩展名 / 命名推断类型（bg_ / ui_ / bgm 等）。</span>
              </div>
            </div>
            <ul className="asset-guide-list">
              <li><b>背景</b> → <code>game/bg/</code>，舞台的 scene 背景</li>
              <li><b>立绘</b> → <code>game/sprites/</code>，master 图层</li>
              <li><b>UI 叠加</b> → <code>game/ui/</code>，自定义 ui 图层</li>
              <li><b>BGM / 音效</b> → <code>game/bgm/</code> / <code>game/sfx/</code></li>
              <li><b>字体</b> → <code>game/fonts/</code>，在「字体与排版」中分配给 ADV / NVL 或角色</li>
            </ul>
            <div className="asset-format-note">
              Ren'Py 8.x 图像：PNG / JPG / SVG / WEBP / AVIF；音频：WAV / MP3 / OGG / OPUS / FLAC；字体：TTF / OTF。上传文件只保存在当前浏览器中，导出 ZIP 时写入真实文件。
            </div>
          </div>
        )}
      </aside>

      {dragActive && (
        <div className="asset-drop-overlay">
          <Upload size={34} />
          <div>释放以导入素材</div>
          <span>当前上传类型：{uploadKind === 'auto' ? '自动识别' : KIND_LABEL[uploadKind]}</span>
        </div>
      )}
      {playingId && (
        <div className="asset-playing-pill">
          <Volume2 size={13} /> 正在试听：{project.assets.find((a) => a.id === playingId)?.name}
          <button type="button" className="link-btn" onClick={() => { audioRef.current?.pause(); audioRef.current = null; setPlayingId(null); }}>停止</button>
        </div>
      )}
    </div>
  );
}
