import type { Asset, AssetKind, Project } from '../types';
import { KIND_LABEL } from '../types';
import { uid, uniqueAssetFileName } from './factories';

const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'webp', 'avif', 'svg'];
const AUDIO_EXT = ['wav', 'mp3', 'ogg', 'opus', 'flac'];
/** Ren'Py 8.x / FreeType 可直接加载的字体格式；浏览器也通过 FontFace API 预览同一文件。 */
export const FONT_EXT = ['ttf', 'otf'];

const FOLDER: Record<AssetKind, string> = {
  background: 'bg',
  sprite: 'sprites',
  ui: 'ui',
  bgm: 'bgm',
  sfx: 'sfx',
  voice: 'voice',
  font: 'fonts',
};

export function extensionOf(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

export function baseNameOf(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

export function isImageKind(kind: AssetKind): boolean {
  return kind === 'background' || kind === 'sprite' || kind === 'ui';
}

export function inferAssetKind(file: File): AssetKind {
  const ext = extensionOf(file.name);
  const lower = file.name.toLowerCase();
  if (FONT_EXT.includes(ext)) return 'font';
  if (AUDIO_EXT.includes(ext)) {
    if (/(bgm|music|theme|ost|soundtrack)/.test(lower)) return 'bgm';
    if (/(voice|se_?voice|vocal)/.test(lower)) return 'voice';
    return 'sfx';
  }
  if (/(^|[_\-\s])(bg|background|scene|backdrop)/.test(lower)) return 'background';
  if (/(^|[_\-\s])(ui|button|card|tag|frame|panel|icon|overlay)/.test(lower)) return 'ui';
  return 'sprite';
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsDataURL(file);
  });
}

function readImageSize(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 0, height: img.naturalHeight || 0 });
    img.onerror = () => reject(new Error('浏览器无法解析这张图片'));
    img.src = url;
  });
}

function readAudioDuration(url: string): Promise<number | undefined> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const d = audio.duration;
      resolve(Number.isFinite(d) ? Math.round(d * 100) / 100 : undefined);
    };
    audio.onerror = () => resolve(undefined);
    audio.src = url;
  });
}

export interface FileAssetResult {
  asset: Asset;
  warning?: string;
}

export async function createAssetFromFile(file: File, requestedKind: AssetKind | 'auto', project: Project): Promise<FileAssetResult> {
  const ext = extensionOf(file.name);
  const kind = requestedKind === 'auto' ? inferAssetKind(file) : requestedKind;
  const image = isImageKind(kind);
  const font = kind === 'font';
  const allowed = image ? IMAGE_EXT : font ? FONT_EXT : AUDIO_EXT;
  if (!allowed.includes(ext)) {
    throw new Error(
      `「${file.name}」格式不支持。${image ? '图片支持 png / jpg / webp / avif / svg' : font ? '字体支持 ttf / otf（TrueType / OpenType）' : '音频支持 wav / mp3 / ogg / opus / flac'}（Ren\'Py 8.x 常用格式）。`,
    );
  }
  if (image && file.type && !file.type.startsWith('image/')) {
    // some browsers report empty type for svg, only block obvious mismatches
    if (!/svg/i.test(file.type) && !ext.includes('svg')) throw new Error(`「${file.name}」不是图片文件。`);
  }
  if (font && file.type && !/font|sfnt|octet-stream/i.test(file.type)) {
    throw new Error(`「${file.name}」不是可识别的字体文件（需要 TTF / OTF）。`);
  }
  if (!image && !font && file.type && !file.type.startsWith('audio/') && !file.type.startsWith('video/')) {
    throw new Error(`「${file.name}」不是音频文件。`);
  }
  const maxBytes = image ? 25 * 1024 * 1024 : font ? 20 * 1024 * 1024 : 30 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`「${file.name}」超过 ${image ? 25 : font ? 20 : 30}MB 上限；请压缩后再导入（大文件会拖慢浏览器本地存储）。`);
  }
  const url = await readAsDataUrl(file);
  let width: number | undefined;
  let height: number | undefined;
  let duration: number | undefined;
  let warning: string | undefined;
  if (image) {
    try {
      const size = await readImageSize(url);
      width = size.width || undefined;
      height = size.height || undefined;
      if (!width || !height) warning = `未能读取「${file.name}」的像素尺寸，画布位置将按默认宽度估算。`;
    } catch (err) {
      throw new Error(`「${file.name}」无法作为图片载入：${err instanceof Error ? err.message : String(err)}`);
    }
  } else if (!font) {
    duration = await readAudioDuration(url);
    if (duration === undefined) warning = `浏览器无法读取「${file.name}」的时长；仍可导出，但预览可能无法播放该格式。`;
  }
  const fileName = uniqueAssetFileName(project, FOLDER[kind], baseNameOf(file.name), ext);
  const asset: Asset = {
    id: uid('asset'),
    name: baseNameOf(file.name),
    kind,
    fileName,
    mime: file.type || (image ? `image/${ext === 'jpg' ? 'jpeg' : ext}` : font ? `font/${ext}` : `audio/${ext}`),
    url,
    width,
    height,
    duration,
    size: file.size,
    tags: [KIND_LABEL[kind]],
    description: '由用户上传的素材。',
    source: 'upload',
    createdAt: Date.now(),
  };
  return { asset, warning };
}
