"use client";

import React from "react";
import { cn } from "@/lib/utils/cn";

export function Surface({
  children,
  className,
  elevated = false,
  onPointerMove,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { elevated?: boolean }) {
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
    onPointerMove?.(e);
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      className={cn(
        "grit-specular border border-[var(--border)] rounded-[4px]",
        elevated ? "bg-[var(--surface-2)]" : "bg-[var(--surface-1)]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export function Button({
  variant = "secondary",
  size = "md",
  className,
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      "bg-[var(--accent)] text-[var(--accent-fg)] border border-[var(--accent)] hover:opacity-90",
    secondary:
      "bg-transparent text-[var(--text-1)] border border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-2)]",
    ghost:
      "bg-transparent text-[var(--text-2)] border border-transparent hover:text-[var(--text-1)] hover:bg-[var(--surface-2)]",
    danger:
      "bg-transparent text-[var(--text-1)] border border-[var(--border-strong)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]",
  };
  const sizes = {
    sm: "h-8 px-3 text-xs",
    md: "h-9 px-4 text-xs",
    lg: "h-11 px-5 text-sm",
  };

  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-[4px] font-mono-ui font-medium tracking-tight transition-colors disabled:opacity-40 disabled:pointer-events-none cursor-pointer",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full h-9 px-3 rounded-[4px] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text-1)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--text-1)] transition-colors",
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "w-full h-9 px-3 rounded-[4px] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text-1)] focus:outline-none focus:border-[var(--text-1)] transition-colors",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full p-3 rounded-[4px] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text-1)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--text-1)] transition-colors",
        className
      )}
      {...props}
    />
  );
}

export function FieldLabel({
  children,
  htmlFor,
  hint,
}: {
  children: React.ReactNode;
  htmlFor?: string;
  hint?: string;
}) {
  return (
    <div className="flex items-baseline justify-between mb-1.5">
      <label
        htmlFor={htmlFor}
        className="font-mono-ui text-[11px] uppercase tracking-[0.08em] text-[var(--text-2)]"
      >
        {children}
      </label>
      {hint ? <span className="font-mono-ui text-[10px] text-[var(--text-muted)]">{hint}</span> : null}
    </div>
  );
}

export function SectionHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[var(--border)]">
      <div>
        <h2 className="font-display text-2xl font-light text-[var(--text-1)]">{title}</h2>
        {subtitle ? <p className="text-xs text-[var(--text-2)] mt-1">{subtitle}</p> : null}
      </div>
      {action ? <div className="flex items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function ProgressBar({
  value,
  max,
  label,
  valueText,
}: {
  value: number;
  max: number | null;
  label: string;
  valueText: string;
}) {
  const pct = max && max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[var(--text-2)]">{label}</span>
        <span className="font-mono-ui text-[var(--text-1)]">{valueText}</span>
      </div>
      <div className="h-[3px] w-full bg-[var(--surface-2)] overflow-hidden">
        <div
          className="h-full bg-[var(--text-1)] transition-[width] duration-700 ease-out"
          style={{ width: `${max ? pct : 0}%` }}
        />
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="border border-dashed border-[var(--border)] rounded-[4px] px-6 py-10 text-center">
      <p className="font-display text-lg font-light text-[var(--text-1)]">{title}</p>
      <p className="text-xs text-[var(--text-2)] max-w-md mx-auto mt-1.5">{description}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function Badge({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 border border-[var(--border)] bg-[var(--surface-2)] font-mono-ui text-[10px] uppercase tracking-[0.06em] text-[var(--text-2)] rounded-[2px]",
        className
      )}
    >
      {children}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={cn(
          "w-full bg-[var(--surface-1)] border border-[var(--border-strong)] rounded-[4px] max-h-[90vh] flex flex-col",
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[var(--border)]">
          <div>
            <h3 className="font-display text-xl font-light text-[var(--text-1)]">{title}</h3>
            {subtitle ? <p className="text-xs text-[var(--text-2)] mt-0.5">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="font-mono-ui text-xs text-[var(--text-2)] hover:text-[var(--text-1)] px-2 py-1 border border-[var(--border)] rounded-[4px] cursor-pointer"
          >
            ESC
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Delete",
  onConfirm,
  onCancel,
  busy = false,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <p className="text-sm text-[var(--text-2)] leading-relaxed">{message}</p>
      <div className="flex justify-end gap-2 mt-6">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="button" variant="primary" onClick={onConfirm} disabled={busy}>
          {busy ? "Working..." : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
