import { useEffect, useRef } from 'react';
import type { Project, Stage } from '../types';
import type { PreviewState } from '../lib/preview';
import { getAsset } from '../lib/compiler';
import { resolveAssetUrl } from '../lib/exporter';

interface Args {
  project: Project;
  stage: Stage | undefined;
  previewState: PreviewState;
  playing: boolean;
  volume: number;
  muted: boolean;
}

/**
 * 让预览中的 BGM / SFX 与时间轴同步。
 * - BGM：跟随播放头切换曲目；暂停时停止，继续播放时从对应偏移恢复。
 * - SFX：播放头跨过事件起点时触发；拖动时间轴不会误触发。
 */
export function usePreviewAudio({ project, stage, previewState, playing, volume, muted }: Args): void {
  const bgm = previewState.bgm;
  const bgmAsset = bgm?.asset ?? (bgm ? getAsset(project, bgm.event.assetId) : undefined);
  const bgmKey = bgm ? `${bgm.event.id}:${bgmAsset?.id ?? ''}` : '';
  const bgmStartRef = useRef(0);
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);
  const bgmKeyRef = useRef('');
  const stageIdRef = useRef('');
  const playingRef = useRef(playing);
  const prevTimeRef = useRef(previewState.time);
  const volumeRef = useRef(volume);
  const mutedRef = useRef(muted);
  const sfxActiveRef = useRef<Set<HTMLAudioElement>>(new Set());

  playingRef.current = playing;
  volumeRef.current = volume;
  mutedRef.current = muted;
  bgmStartRef.current = bgm ? bgm.event.start : 0;

  const stageId = stage?.id ?? '';

  // 切换 BGM / 舞台
  useEffect(() => {
    const prev = bgmAudioRef.current;
    if (prev) {
      try {
        prev.pause();
      } catch {
        // ignore
      }
      bgmAudioRef.current = null;
    }
    bgmKeyRef.current = bgmKey;
    stageIdRef.current = stageId;
    if (!bgm || !bgmAsset) return;
    const audio = new Audio(resolveAssetUrl(bgmAsset.url));
    audio.loop = !!bgm.event.loop;
    audio.preload = 'auto';
    const baseVol = Math.max(0, Math.min(1, volumeRef.current)) * Math.max(0, Math.min(1, bgm.event.volume));
    audio.volume = mutedRef.current ? 0 : baseVol;
    const offset = Math.max(0, previewState.time - bgm.event.start);
    try {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = audio.loop ? offset % audio.duration : Math.min(offset, audio.duration);
      } else {
        audio.currentTime = offset;
      }
    } catch {
      // metadata may not be loaded yet; ignore
    }
    bgmAudioRef.current = audio;
    audio.addEventListener('loadedmetadata', () => {
      if (bgmAudioRef.current !== audio) return;
      try {
        audio.currentTime = audio.loop && audio.duration > 0 ? offset % audio.duration : Math.min(offset, audio.duration || offset);
      } catch {
        // ignore
      }
    });
    if (playingRef.current) {
      audio.play().catch(() => {});
    }
    return () => {
      audio.pause();
      if (bgmAudioRef.current === audio) bgmAudioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bgmKey, stageId]);

  // 播放 / 暂停切换
  useEffect(() => {
    const audio = bgmAudioRef.current;
    if (!audio) return;
    if (playing) {
      try {
        const offset = Math.max(0, previewState.time - bgmStartRef.current);
        if (Number.isFinite(audio.duration) && audio.duration > 0 && audio.loop) {
          audio.currentTime = offset % audio.duration;
        } else {
          audio.currentTime = offset;
        }
      } catch {
        // ignore
      }
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  // 音量
  useEffect(() => {
    const audio = bgmAudioRef.current;
    if (!audio) return;
    const baseVol = Math.max(0, Math.min(1, volume)) * Math.max(0, Math.min(1, bgm?.event.volume ?? 1));
    audio.volume = muted ? 0 : baseVol;
  }, [volume, muted, bgmKey, bgm?.event.volume]);

  // SFX 触发 & 循环回绕时重置 BGM
  useEffect(() => {
    const t = previewState.time;
    const prev = prevTimeRef.current;
    prevTimeRef.current = t;
    if (!playing) return;
    if (!stage) return;
    // 循环回绕
    if (t < prev - 0.05) {
      const audio = bgmAudioRef.current;
      if (audio) {
        try {
          audio.currentTime = Math.max(0, t - bgmStartRef.current);
          audio.play().catch(() => {});
        } catch {
          // ignore
        }
      }
    }
    const crossed: Array<{ assetId?: string; volume: number }> = [];
    if (t >= prev && t - prev <= 0.6) {
      for (const e of stage.events) {
        if (e.type === 'audio' && e.channel === 'sfx' && e.action === 'play' && e.start > prev + 1e-5 && e.start <= t + 1e-5) {
          crossed.push({ assetId: e.assetId, volume: e.volume });
        }
      }
    } else if (t < prev) {
      // 回绕到开头：只触发起点在 0 附近 0.05s 内的音效
      for (const e of stage.events) {
        if (e.type === 'audio' && e.channel === 'sfx' && e.action === 'play' && e.start <= t + 0.05) {
          crossed.push({ assetId: e.assetId, volume: e.volume });
        }
      }
    }
    for (const c of crossed) {
      const asset = getAsset(project, c.assetId);
      if (!asset) continue;
      const audio = new Audio(resolveAssetUrl(asset.url));
      audio.volume = Math.max(0, Math.min(1, volumeRef.current * c.volume * (mutedRef.current ? 0 : 1)));
      sfxActiveRef.current.add(audio);
      audio.addEventListener('ended', () => sfxActiveRef.current.delete(audio));
      audio.play().catch(() => {
        sfxActiveRef.current.delete(audio);
      });
    }
  }, [previewState.time, playing, stage, project]);

  // 卸载清理
  useEffect(() => {
    return () => {
      const audio = bgmAudioRef.current;
      if (audio) audio.pause();
      for (const a of sfxActiveRef.current) {
        try {
          a.pause();
        } catch {
          // ignore
        }
      }
      sfxActiveRef.current.clear();
    };
  }, []);
}
