import { useEffect } from 'react';
import { useApp } from '../store';
import { PreviewPanel } from './PreviewStage';
import { Timeline } from './Timeline';
import { Inspector } from './Inspector';
import { StageSidebar } from './StageSidebar';

function isFormTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  if (target.closest('.cm-editor')) return true;
  return false;
}

export function StageWorkspace() {
  const playing = useApp((s) => s.playing);
  const tick = useApp((s) => s.tick);

  // 播放时钟：requestAnimationFrame 驱动，每帧最多推进 80ms（后台恢复时不会跳跃）
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.08, Math.max(0, (now - last) / 1000));
      last = now;
      tick(dt);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, tick]);

  // 舞台编辑快捷键
  useEffect(() => {
    // 鼠标点击非按钮区域时释放按钮焦点，避免之后按 Space 误触发上一个工具按钮
    const onPointerDown = (e: PointerEvent) => {
      const active = document.activeElement;
      if (active instanceof HTMLElement && active.tagName === 'BUTTON') {
        if (!(e.target instanceof HTMLElement) || !e.target.closest('button')) active.blur();
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    const onKey = (e: KeyboardEvent) => {
      const st = useApp.getState();
      if (st.activeTab !== 'stage' || st.modal || st.confirm) return;
      if (isFormTarget(e.target)) return;
      if ((e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.code === 'Space') {
        // 焦点在按钮上时，让空格触发按钮自身点击，避免一次按键同时触发两件事
        if (e.target instanceof HTMLElement && e.target.closest('button')) return;
        e.preventDefault();
        st.togglePlay();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (st.selectedEventId) {
          e.preventDefault();
          const id = st.selectedEventId;
          st.removeEvent(id);
          st.showToast('已删除事件（Ctrl+Z 可撤销）', 'info');
        }
        return;
      }
      if (e.key === 'Escape') {
        if (st.selectedEventId) {
          e.preventDefault();
          st.selectEvent(null);
        }
        return;
      }
      if (e.key.startsWith('Arrow')) {
        const stage = st.project.stages.find((s) => s.id === st.selectedStageId);
        const ev = stage?.events.find((x) => x.id === st.selectedEventId);
        if (!ev || ev.type !== 'sprite') return;
        e.preventDefault();
        const step = e.shiftKey ? 0.02 : 0.005;
        let dx = 0;
        let dy = 0;
        if (e.key === 'ArrowLeft') dx = -step;
        if (e.key === 'ArrowRight') dx = step;
        if (e.key === 'ArrowUp') dy = -step;
        if (e.key === 'ArrowDown') dy = step;
        st.updateEvent(ev.id, {
          x: Math.max(-0.2, Math.min(1.2, Math.round((ev.x + dx) * 1000) / 1000)),
          y: Math.max(-0.2, Math.min(1.2, Math.round((ev.y + dy) * 1000) / 1000)),
        }, { mergeKey: `nudge:${ev.id}` });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, []);

  return (
    <div className="stage-workspace">
      <StageSidebar />
      <main className="stage-center">
        <PreviewPanel />
        <Timeline />
      </main>
      <Inspector />
    </div>
  );
}
