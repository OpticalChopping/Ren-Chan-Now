import { useMemo, useRef, useState } from 'react';
import { Palette, Type, Upload, Users } from 'lucide-react';
import { useApp } from '../store';
import type { Asset, CharacterDef, Project } from '../types';
import { createAssetFromFile } from '../lib/assets';
import {
  characterFontFamily,
  cssFontFamily,
  getFontAsset,
  getTypography,
  projectFontAssets,
} from '../lib/fonts';
import { ModalShell } from './ModalShell';
import { Select } from './common';

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function safeColor(value: string | undefined, fallback: string): string {
  return value && HEX_RE.test(value) ? value : fallback;
}

function FontSelect({
  project,
  value,
  onChange,
  emptyLabel,
  ariaLabel,
}: {
  project: Project;
  value: string | null | undefined;
  onChange: (v: string | null) => void;
  emptyLabel: string;
  ariaLabel: string;
}) {
  const fonts = projectFontAssets(project);
  const known = fonts.some((a) => a.id === value);
  return (
    <Select value={value ?? ''} onChange={(v) => onChange(v || null)} ariaLabel={ariaLabel}>
      <option value="">{emptyLabel}</option>
      {fonts.map((f) => (
        <option key={f.id} value={f.id}>{f.name} · {f.fileName}</option>
      ))}
      {value && !known && <option value={value}>（缺失字体素材）{value}</option>}
    </Select>
  );
}

function ModePreview({
  project,
  mode,
  fontId,
}: {
  project: Project;
  mode: 'adv' | 'nvl';
  fontId: string | null;
}) {
  const sampleChar =
    project.characters.find((c) => c.kind === mode && !c.isNarrator) ??
    project.characters.find((c) => c.kind === mode);
  const fontFamily = cssFontFamily(project, fontId);
  const nameColor = sampleChar?.color || (mode === 'nvl' ? '#d8b47c' : '#ffbf85');
  return (
    <div className={`typography-preview is-${mode}`}>
      <span className="typography-preview-tag">{mode === 'nvl' ? 'NVL · 全屏文字页' : 'ADV · 常规舞台'}</span>
      <div
        className={mode === 'nvl' ? 'typography-preview-nvl' : 'typography-preview-adv'}
        style={fontFamily ? { fontFamily } : undefined}
      >
        <div className="typography-preview-name" style={{ color: nameColor }}>{sampleChar?.displayName || '旁白'}</div>
        <div className="typography-preview-text">
          {mode === 'nvl'
            ? '雨停之前，我们把想说却没说出口的话，都留在了这一页。'
            : '放学后的教室，只剩下夕阳和没来得及收起的粉笔灰。'}
        </div>
        <div className="typography-preview-latin">Aa 123 · Starlight</div>
      </div>
    </div>
  );
}

function CharacterTypographyRow({
  project,
  character,
}: {
  project: Project;
  character: CharacterDef;
}) {
  const updateCharacter = useApp((s) => s.updateCharacter);
  const mode = character.kind;
  const fontFamily = characterFontFamily(project, character, mode);
  const nameColor = safeColor(character.color, '#ffbf85');
  const textColor = character.textColor && HEX_RE.test(character.textColor) ? character.textColor : undefined;
  return (
    <div className={`typography-char-row${character.kind === 'nvl' ? ' is-nvl' : ''}`}>
      <div className="typography-char-head">
        <div className="typography-char-id">
          <span className="typography-char-name">{character.displayName || character.id}</span>
          <code>{character.id}</code>
          <span className={`char-kind-pill is-${character.kind}`}>{character.kind === 'nvl' ? 'NVL' : 'ADV'}</span>
          {character.isNarrator && <span className="char-kind-pill is-narrator">旁白</span>}
        </div>
        <div className="typography-char-controls">
          {!character.isNarrator && (
            <label className="typo-color-control" title="说话者姓名 / 主题色（Ren'Py color=）">
              <span>姓名色</span>
              <input
                type="color"
                value={nameColor}
                aria-label={`${character.displayName || character.id} 姓名颜色`}
                onChange={(e) =>
                  updateCharacter(character.id, { color: e.target.value }, { mergeKey: `char:${character.id}:color` })
                }
              />
            </label>
          )}
          <label className="typo-color-control" title="台词正文颜色（Ren'Py what_color=）；未设置时跟随目标工程默认文字色">
            <span>台词色</span>
            <input
              type="color"
              value={textColor ?? '#f2f4fa'}
              aria-label={`${character.displayName || character.id} 台词颜色`}
              onChange={(e) =>
                updateCharacter(character.id, { textColor: e.target.value }, { mergeKey: `char:${character.id}:textColor` })
              }
            />
            {textColor ? (
              <button
                type="button"
                className="typo-color-clear"
                title="清除台词颜色，跟随默认"
                aria-label={`清除 ${character.displayName || character.id} 的台词颜色`}
                onClick={() => updateCharacter(character.id, { textColor: undefined }, { mergeKey: `char:${character.id}:textColor` })}
              >
                跟随默认
              </button>
            ) : (
              <span className="typo-color-muted">跟随默认</span>
            )}
          </label>
          <div className="typo-font-control">
            <span>字体</span>
            <FontSelect
              project={project}
              value={character.fontId}
              onChange={(v) =>
                updateCharacter(character.id, { fontId: v }, { mergeKey: `char:${character.id}:font` })
              }
              emptyLabel={`默认（跟随 ${mode === 'nvl' ? 'NVL' : 'ADV'} 字体）`}
              ariaLabel={`${character.displayName || character.id} 字体`}
            />
          </div>
        </div>
      </div>
      <div
        className="typography-char-preview"
        style={{
          fontFamily,
          color: textColor,
        }}
      >
        <span style={{ color: character.isNarrator ? undefined : nameColor }} className="typography-char-preview-name">
          {(character.isNarrator ? '旁白' : character.displayName) || character.id}
        </span>
        <span>：雨停之后，故事继续。Aa 123</span>
      </div>
      {character.isNarrator && (character.fontId || textColor) && (
        <div className="typography-char-hint">
          已为旁白设置自定义字体 / 台词颜色：导出时会生成 <code>Character(None, …)</code> 以应用这些样式。
        </div>
      )}
    </div>
  );
}

export function TypographyModal() {
  const project = useApp((s) => s.project);
  const closeModal = useApp((s) => s.closeModal);
  const openModal = useApp((s) => s.openModal);
  const setTypography = useApp((s) => s.setTypography);
  const addAssets = useApp((s) => s.addAssets);
  const showToast = useApp((s) => s.showToast);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const typography = getTypography(project);
  const fonts = useMemo(() => projectFontAssets(project), [project]);
  const advFont = getFontAsset(project, typography.advFontId);
  const nvlFont = getFontAsset(project, typography.nvlFontId);

  const handleUpload = async (files: File[]) => {
    if (!files.length) return;
    setUploading(true);
    setUploadError('');
    let projectAcc = useApp.getState().project;
    const added: Asset[] = [];
    const errors: string[] = [];
    for (const file of files) {
      try {
        const res = await createAssetFromFile(file, 'font', projectAcc);
        added.push(res.asset);
        projectAcc = { ...projectAcc, assets: [...projectAcc.assets, res.asset] };
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
    setUploading(false);
    if (added.length) {
      addAssets(added);
      showToast(`已导入 ${added.length} 个字体素材；可在下拉框中分配给 ADV / NVL 或角色`, 'success');
    }
    if (errors.length) setUploadError(errors[0]);
  };

  return (
    <ModalShell
      title="字体与排版"
      eyebrow="TYPOGRAPHY · ADV / NVL / CHARACTERS"
      icon={<Type size={18} />}
      onClose={closeModal}
      width={980}
      className="typography-modal"
      footer={
        <>
          <div className="modal-foot-note">
            字体文件会随 ZIP 写入 <code>game/fonts/</code>；导出生成 <code>style say_* / nvl_*</code> 与角色
            <code> who_font / what_font / what_color</code>。真实 Ren'Py 渲染尚未在本机验证，请在目标工程运行 Lint / 实机确认。
          </div>
          <div className="modal-foot-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => openModal('characters')} title="打开角色管理：添加 ADV / NVL 角色、重命名标识符">
              <Users size={14} /> 角色管理
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={closeModal}>完成</button>
          </div>
        </>
      }
    >
      <div className="typography-top">
        <div className="typography-upload-card">
          <div className="typography-upload-art"><Type size={25} /></div>
          <div className="typography-upload-body">
            <div className="typography-section-title">字体素材</div>
            <p>
              上传 <b>TTF / OTF</b> 字体文件后即可在下方选择。当前工程有 <b>{fonts.length}</b> 个字体素材。
              字体只保存在当前浏览器，导出时按 <code>fonts/</code> 写入 ZIP。
            </p>
            <div className="typography-upload-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? <span className="btn-spinner" /> : <Upload size={14} />}
                {uploading ? '正在处理…' : '上传 TTF / OTF 字体…'}
              </button>
              {fonts.length === 0 && <span className="typography-upload-hint">还没有字体素材；也可在「素材库」中上传字体类型。</span>}
            </div>
            {uploadError && <div className="inline-warning typography-upload-error">{uploadError}</div>}
          </div>
          <input
            ref={fileRef}
            type="file"
            className="sr-only typography-file-input"
            accept=".ttf,.otf,font/ttf,font/otf"
            multiple
            aria-label="上传字体文件"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              void handleUpload(files);
              e.target.value = '';
            }}
          />
        </div>

        <div className="typography-mode-grid">
          <div className="typography-mode-card">
            <div className="typography-mode-head">
              <div>
                <div className="typography-section-title">ADV · 常规舞台对白</div>
                <div className="typography-mode-code">style say_label / style say_dialogue</div>
              </div>
              <span className="char-kind-pill is-adv">ADV</span>
            </div>
            <FontSelect
              project={project}
              value={typography.advFontId}
              onChange={(v) => setTypography({ advFontId: v })}
              emptyLabel="默认（沿用目标工程 GUI 字体）"
              ariaLabel="ADV 全局字体"
            />
            {advFont && (
              <div className="typography-font-meta">
                <code>{advFont.fileName}</code>
                <button type="button" className="link-btn" onClick={() => setTypography({ advFontId: null })}>恢复默认</button>
              </div>
            )}
            <ModePreview project={project} mode="adv" fontId={typography.advFontId} />
          </div>
          <div className="typography-mode-card is-nvl">
            <div className="typography-mode-head">
              <div>
                <div className="typography-section-title">NVL · 全屏文字页</div>
                <div className="typography-mode-code">style nvl_label / nvl_dialogue / nvl_thought</div>
              </div>
              <span className="char-kind-pill is-nvl">NVL</span>
            </div>
            <FontSelect
              project={project}
              value={typography.nvlFontId}
              onChange={(v) => setTypography({ nvlFontId: v })}
              emptyLabel="默认（沿用目标工程 GUI 字体）"
              ariaLabel="NVL 全局字体"
            />
            {nvlFont && (
              <div className="typography-font-meta">
                <code>{nvlFont.fileName}</code>
                <button type="button" className="link-btn" onClick={() => setTypography({ nvlFontId: null })}>恢复默认</button>
              </div>
            )}
            <ModePreview project={project} mode="nvl" fontId={typography.nvlFontId} />
          </div>
        </div>
      </div>

      <div className="typography-chars-head">
        <div>
          <div className="typography-section-title"><Palette size={14} /> 角色字体与颜色</div>
          <p>
            为每个说话角色选择独立字体（覆盖上面的 ADV / NVL 全局字体）和台词颜色；姓名颜色沿用原「角色管理」的主题色。
            留空时跟随对应界面的全局字体与默认文字色。
          </p>
        </div>
        <span className="typography-char-count">{project.characters.length} 个角色</span>
      </div>
      <div className="typography-char-list">
        {project.characters.map((c) => (
          <CharacterTypographyRow key={c.id + ':' + c.kind} project={project} character={c} />
        ))}
      </div>
    </ModalShell>
  );
}
