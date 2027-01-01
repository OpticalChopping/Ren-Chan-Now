import React from 'react';
import clsx from 'clsx';
import { Check, ChevronDown } from 'lucide-react';

export function IconButton({
  title,
  onClick,
  children,
  active,
  disabled,
  className,
  ariaLabel,
}: {
  title?: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  children: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      className={clsx('icon-btn', active && 'is-active', className)}
      title={title}
      aria-label={ariaLabel || title}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
  size = 'md',
}: {
  value: T;
  options: Array<{ value: T; label: React.ReactNode; title?: string }>;
  onChange: (v: T) => void;
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div className={clsx('segmented', size === 'sm' && 'is-sm', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          title={o.title}
          className={clsx('segmented-item', value === o.value && 'is-active')}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
  className,
  inline,
}: {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  inline?: boolean;
}) {
  return (
    <div className={clsx('field', inline && 'is-inline', className)}>
      {label !== undefined && <label className="field-label">{label}</label>}
      <div className="field-control">{children}</div>
      {hint && <div className="field-hint">{hint}</div>}
    </div>
  );
}

export function TextInput({
  value,
  onChange,
  placeholder,
  mono,
  className,
  onBlur,
  onKeyDown,
  autoFocus,
  invalid,
  title,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  mono?: boolean;
  className?: string;
  onBlur?: () => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  autoFocus?: boolean;
  invalid?: boolean;
  title?: string;
}) {
  return (
    <input
      className={clsx('text-input', mono && 'is-mono', invalid && 'is-invalid', className)}
      value={value}
      placeholder={placeholder}
      title={title}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
    />
  );
}

export function NumberInput({
  value,
  onChange,
  min,
  max,
  step = 0.1,
  suffix,
  className,
  title,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  className?: string;
  title?: string;
}) {
  return (
    <div className={clsx('number-wrap', className)} title={title}>
      <input
        type="number"
        className="text-input is-number"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isNaN(n)) return;
          onChange(n);
        }}
      />
      {suffix && <span className="number-suffix">{suffix}</span>}
    </div>
  );
}

export function TextArea({
  value,
  onChange,
  placeholder,
  rows = 3,
  className,
  autoFocus,
  onBlur,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
  className?: string;
  autoFocus?: boolean;
  onBlur?: () => void;
}) {
  return (
    <textarea
      className={clsx('text-area', className)}
      value={value}
      placeholder={placeholder}
      rows={rows}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
    />
  );
}

export function Select({
  value,
  onChange,
  children,
  className,
  title,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
  className?: string;
  title?: string;
  ariaLabel?: string;
}) {
  return (
    <div className={clsx('select-wrap', className)}>
      <select className="select" value={value} title={title} aria-label={ariaLabel} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
      <ChevronDown size={14} className="select-chevron" />
    </div>
  );
}

export function Slider({
  value,
  min,
  max,
  step = 0.01,
  onChange,
  ariaLabel,
  disabled = false,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  const pct = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  return (
    <input
      type="range"
      className="slider"
      value={value}
      min={min}
      max={max}
      step={step}
      aria-label={ariaLabel}
      disabled={disabled}
      style={{ ['--pct' as string]: `${pct * 100}%` }}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

export function SliderField({
  label,
  value,
  min,
  max,
  step = 0.01,
  onChange,
  format,
  suffix,
  disabled = false,
}: {
  label: React.ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  suffix?: string;
  disabled?: boolean;
}) {
  return (
    <div className="slider-field">
      <div className="slider-field-head">
        <span className="field-label">{label}</span>
        <span className="slider-value">{format ? format(value) : value}{suffix}</span>
      </div>
      <Slider value={value} min={min} max={max} step={step} onChange={onChange} ariaLabel={typeof label === 'string' ? label : undefined} disabled={disabled} />
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  size = 'md',
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: React.ReactNode;
  size?: 'sm' | 'md';
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={clsx('switch', checked && 'is-on', size === 'sm' && 'is-sm')}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-track">
        <span className="switch-thumb" />
      </span>
      {label && <span className="switch-label">{label}</span>}
    </button>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: React.ReactNode;
}) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} className={clsx('checkbox', checked && 'is-on')} onClick={() => onChange(!checked)}>
      <span className="checkbox-box">{checked && <Check size={12} strokeWidth={3} />}</span>
      {label && <span>{label}</span>}
    </button>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'accent' | 'cyan' | 'purple' | 'amber' | 'green' | 'red';
  className?: string;
}) {
  return <span className={clsx('badge', `tone-${tone}`, className)}>{children}</span>;
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}

export function SectionTitle({
  icon,
  title,
  action,
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="section-title">
      <span className="section-title-main">
        {icon}
        {title}
      </span>
      {action}
    </div>
  );
}

export function Divider() {
  return <div className="divider" />;
}
