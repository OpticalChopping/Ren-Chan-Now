import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import clsx from 'clsx';

/**
 * 全局自定义 Tooltip。
 * 通过事件委托，自动接管任意带 title 或 data-tooltip 的元素（优先 data-tooltip），
 * 在悬停 / 键盘聚焦时延迟显示，自动避让视口边缘并带方向箭头。原生 title 在悬停时被临时收起，
 * 避免浏览器原生 tooltip 与自定义样式同时出现。
 */
const TIP_SELECTOR = '[data-tooltip], [title], [data-tip]';
const SHOW_DELAY = 320;
const FOCUS_DELAY = 180;

interface TipState {
  id: number;
  text: string;
  shortcut?: string;
  rect: DOMRect;
}

interface Coords {
  left: number;
  top: number;
  placement: 'top' | 'bottom';
  arrowX: number;
  ready: boolean;
}

function readTip(el: HTMLElement): { text: string; shortcut?: string } | null {
  const explicit = el.dataset.tooltip ?? el.dataset.tip;
  const text = (explicit ?? el.getAttribute('title') ?? '').trim();
  if (!text || text === 'true' || text === 'false') return null;
  return { text, shortcut: el.dataset.tooltipShortcut || el.dataset.shortcut };
}

function findTipTrigger(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest(TIP_SELECTOR);
  if (!(el instanceof HTMLElement)) return null;
  if (el.closest('.no-tooltip')) return null;
  return el;
}

export function TooltipLayer() {
  const [tip, setTip] = useState<TipState | null>(null);
  const [coords, setCoords] = useState<Coords>({ left: 0, top: 0, placement: 'top', arrowX: 20, ready: false });
  const tipRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef<HTMLElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const idRef = useRef(0);
  const restoreRef = useRef<{ el: HTMLElement; title: string } | null>(null);
  const suppressFocusUntilRef = useRef(0);

  useEffect(() => {
    const clearTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const restoreTitle = () => {
      const pending = restoreRef.current;
      if (!pending) return;
      restoreRef.current = null;
      if (pending.el.isConnected) {
        if (pending.el.dataset.tooltipFromTitle === '1') {
          pending.el.removeAttribute('data-tooltip');
          delete pending.el.dataset.tooltipFromTitle;
        }
        if (!pending.el.hasAttribute('title')) pending.el.setAttribute('title', pending.title);
      }
    };

    const hide = (releaseTrigger = true) => {
      clearTimer();
      setTip(null);
      const active = activeRef.current;
      if (active) {
        active.removeAttribute('aria-describedby');
      }
      restoreTitle();
      if (releaseTrigger) activeRef.current = null;
    };

    const scheduleShow = (el: HTMLElement, delay: number, fromFocus: boolean) => {
      clearTimer();
      // 把原生 title 转存为 data-tooltip，避免浏览器再弹出第二个原生 tooltip
      if (!el.dataset.tooltip && !el.dataset.tip) {
        const nativeTitle = el.getAttribute('title');
        if (nativeTitle) {
          el.dataset.tooltip = nativeTitle;
          el.dataset.tooltipFromTitle = '1';
          el.removeAttribute('title');
          restoreRef.current = { el, title: nativeTitle };
        }
      }
      const info = readTip(el);
      if (!info) return;
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (!el.isConnected) return;
        const rect = el.getBoundingClientRect();
        if (rect.width < 1 && rect.height < 1) return;
        el.setAttribute('aria-describedby', 'stagelab-tooltip');
        setCoords((c) => ({ ...c, ready: false }));
        setTip({ id: ++idRef.current, text: info.text, shortcut: info.shortcut, rect });
      }, fromFocus ? FOCUS_DELAY : delay);
    };

    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const trigger = findTipTrigger(e.target);
      if (!trigger) {
        if (activeRef.current) hide(true);
        return;
      }
      if (trigger === activeRef.current) return;
      hide(true);
      activeRef.current = trigger;
      scheduleShow(trigger, SHOW_DELAY, false);
    };

    const onPointerOut = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const active = activeRef.current;
      if (!active) return;
      const related = e.relatedTarget as Node | null;
      if (related && active.contains(related)) return;
      const trigger = findTipTrigger(e.target);
      if (trigger === active || !related) hide(true);
    };

    const onPointerDown = () => {
      suppressFocusUntilRef.current = Date.now() + 450;
      if (activeRef.current) {
        clearTimer();
        setTip(null);
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      if (Date.now() < suppressFocusUntilRef.current) return;
      const trigger = findTipTrigger(e.target);
      if (!trigger) return;
      if (trigger === activeRef.current) return;
      hide(true);
      activeRef.current = trigger;
      scheduleShow(trigger, FOCUS_DELAY, true);
    };

    const onFocusOut = (e: FocusEvent) => {
      const active = activeRef.current;
      if (!active) return;
      const related = e.relatedTarget as Node | null;
      if (related && active === findTipTrigger(related)) return;
      if (active === e.target || !related) hide(true);
    };

    const onScroll = () => {
      if (activeRef.current) hide(true);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeRef.current) hide(true);
    };

    document.addEventListener('pointerover', onPointerOver, true);
    document.addEventListener('pointerout', onPointerOut, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('focusout', onFocusOut, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('pointerover', onPointerOver, true);
      document.removeEventListener('pointerout', onPointerOut, true);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('focusout', onFocusOut, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
      clearTimer();
      restoreTitle();
    };
  }, []);

  useLayoutEffect(() => {
    if (!tip) return;
    const node = tipRef.current;
    if (!node) return;
    const tw = node.offsetWidth;
    const th = node.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gap = 11;
    const { rect } = tip;
    let placement: 'top' | 'bottom' = 'top';
    let top = rect.top - th - gap;
    if (top < 8) {
      placement = 'bottom';
      top = rect.bottom + gap;
    }
    if (top + th > vh - 8) top = Math.max(8, vh - th - 8);
    let left = rect.left + rect.width / 2 - tw / 2;
    left = Math.max(8, Math.min(vw - tw - 8, left));
    const arrowX = Math.max(16, Math.min(tw - 16, rect.left + rect.width / 2 - left));
    setCoords({ left, top, placement, arrowX, ready: true });
  }, [tip]);

  if (!tip) return null;
  return (
    <div
      ref={tipRef}
      id="stagelab-tooltip"
      role="tooltip"
      className={clsx('app-tooltip', coords.ready && 'is-ready')}
      data-placement={coords.placement}
      style={{
        left: coords.left,
        top: coords.top,
        visibility: coords.ready ? 'visible' : 'hidden',
      }}
    >
      <span className="app-tooltip-text">{tip.text}</span>
      {tip.shortcut && <span className="app-tooltip-shortcut">{tip.shortcut}</span>}
      <span className="app-tooltip-arrow" style={{ left: coords.arrowX }} />
    </div>
  );
}
