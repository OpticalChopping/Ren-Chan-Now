import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';

export type ContextMenuEntry =
  | { kind: 'heading'; label: string; detail?: string }
  | { kind: 'separator' }
  | {
      kind: 'action';
      id: string;
      label: string;
      icon?: React.ReactNode;
      detail?: string;
      shortcut?: string;
      danger?: boolean;
      disabled?: boolean;
      onSelect: () => void;
    };

export interface ContextMenuState {
  x: number;
  y: number;
  title?: string;
  subtitle?: string;
  items: ContextMenuEntry[];
}

/**
 * 通用右键快捷菜单：通过 Portal 挂到 body，自动避开视口边缘。
 * 支持标题、分组标题、禁用项、危险操作、键盘上下移动与 Esc 关闭。
 */
export function ContextMenu({ menu, onClose }: { menu: ContextMenuState | null; onClose: () => void }) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });

  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return;
    const el = menuRef.current;
    const rect = el.getBoundingClientRect();
    const margin = 8;
    const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
    const maxTop = Math.max(margin, window.innerHeight - rect.height - margin);
    setPos({
      left: Math.max(margin, Math.min(menu.x, maxLeft)),
      top: Math.max(margin, Math.min(menu.y, maxTop)),
    });
    const first = el.querySelector<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)');
    first?.focus({ preventScroll: true });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) return;
      onClose();
    };
    const onScroll = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) return;
      onClose();
    };
    const onResize = () => onClose();
    const onBlur = () => onClose();
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', onBlur);
    };
  }, [menu, onClose]);

  if (!menu || typeof document === 'undefined') return null;

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)') ?? [],
    );
    if (!items.length) return;
    e.preventDefault();
    const active = document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;
    const index = active ? items.indexOf(active) : -1;
    let next = 0;
    if (e.key === 'ArrowDown') next = index < 0 ? 0 : (index + 1) % items.length;
    else if (e.key === 'ArrowUp') next = index <= 0 ? items.length - 1 : index - 1;
    else if (e.key === 'End') next = items.length - 1;
    items[next]?.focus({ preventScroll: false });
  };

  return createPortal(
    <div
      ref={menuRef}
      className="context-menu"
      role="menu"
      aria-label={menu.title ? `${menu.title} 快捷菜单` : '快捷菜单'}
      style={{ left: pos.left, top: pos.top }}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={onKeyDown}
    >
      {(menu.title || menu.subtitle) && (
        <div className="context-menu-head">
          {menu.title && <div className="context-menu-title">{menu.title}</div>}
          {menu.subtitle && <div className="context-menu-sub">{menu.subtitle}</div>}
        </div>
      )}
      {menu.items.map((item, idx) => {
        if (item.kind === 'separator') return <div key={`sep-${idx}`} className="context-menu-sep" role="separator" />;
        if (item.kind === 'heading') {
          return (
            <div key={`head-${idx}`} className="context-menu-heading" role="presentation">
              <span>{item.label}</span>
              {item.detail && <span>{item.detail}</span>}
            </div>
          );
        }
        return (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            data-action={item.id}
            className={clsx('context-menu-item', item.danger && 'is-danger')}
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
          >
            <span className="context-menu-icon" aria-hidden="true">{item.icon}</span>
            <span className="context-menu-label">{item.label}</span>
            {item.detail && <span className="context-menu-detail">{item.detail}</span>}
            {item.shortcut && <span className="context-menu-shortcut">{item.shortcut}</span>}
          </button>
        );
      })}
    </div>,
    document.body,
  );
}
