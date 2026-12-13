"use client";

import React from "react";
import { X } from "lucide-react";

export function Avatar({
  name,
  color = "#1F5E43",
  size = "md",
}: {
  name: string;
  color?: string;
  size?: "sm" | "md" | "lg";
}) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
  const sizeClass =
    size === "sm" ? "w-7 h-7 text-xs" : size === "lg" ? "w-11 h-11 text-base" : "w-9 h-9 text-sm";

  return (
    <span
      className={`${sizeClass} inline-flex items-center justify-center rounded-full font-semibold text-white shrink-0`}
      style={{ backgroundColor: color }}
      title={name}
    >
      {initials || "H"}
    </span>
  );
}

export function Badge({
  children,
  variant = "neutral",
}: {
  children: React.ReactNode;
  variant?: "green" | "amber" | "red" | "blue" | "neutral";
}) {
  const styles: Record<string, string> = {
    green: "bg-forest-100 text-forest-800 dark:bg-forest-900/60 dark:text-forest-200",
    amber: "bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200",
    red: "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-200",
    blue: "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200",
    neutral: "bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border)]",
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[variant]}`}>
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  const variants: Record<string, string> = {
    primary:
      "bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white shadow-sm",
    secondary:
      "bg-[var(--card)] hover:bg-[var(--bg-subtle)] text-[var(--text)] border border-[var(--border)]",
    ghost: "hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text)]",
    danger: "bg-red-600 hover:bg-red-700 text-white",
  };
  const sizes: Record<string, string> = {
    sm: "px-3 py-1.5 text-xs rounded-lg",
    md: "px-4 py-2.5 text-sm rounded-xl",
    lg: "px-5 py-3 text-base rounded-xl",
  };

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${maxWidth} max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xl p-5 sm:p-6`}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border)]">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text)]">{title}</h2>
            {subtitle && <p className="text-xs text-[var(--text-muted)] mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="pt-4">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  danger = false,
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-sm text-[var(--text-muted)] leading-relaxed">{message}</p>
      <div className="mt-6 flex justify-end gap-2.5">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} disabled={loading}>
          {loading ? "Working..." : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="surface-card p-8 text-center flex flex-col items-center">
      <div className="w-12 h-12 rounded-2xl bg-[var(--mint)] text-[var(--mint-text)] flex items-center justify-center mb-3">
        {icon}
      </div>
      <h3 className="font-display font-semibold text-base text-[var(--text)]">{title}</h3>
      <p className="text-sm text-[var(--text-muted)] max-w-md mt-1">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="surface-card p-5 animate-pulse space-y-3">
      <div className="h-4 w-1/3 bg-[var(--bg-subtle)] rounded" />
      <div className="h-7 w-1/2 bg-[var(--bg-subtle)] rounded" />
      <div className="h-3 w-2/3 bg-[var(--bg-subtle)] rounded" />
    </div>
  );
}
