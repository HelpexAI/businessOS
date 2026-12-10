import React from "react";

export type BadgeTone = "default" | "accent" | "positive" | "negative" | "warning";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

const toneClasses: Record<BadgeTone, string> = {
  default:
    "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-muted)]",
  accent:
    "border-[var(--border-default)] bg-[var(--bg-accent-soft)] text-[var(--accent-primary)]",
  positive:
    "border-[var(--border-default)] bg-[var(--semantic-positive-soft)] text-[var(--semantic-positive)]",
  negative:
    "border-[var(--border-default)] bg-[var(--semantic-negative-soft)] text-[var(--semantic-negative)]",
  warning:
    "border-[var(--border-default)] bg-[var(--semantic-warning-soft)] text-[var(--semantic-warning)]",
};

export function Badge({
  tone = "default",
  className = "",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold tracking-tight ${toneClasses[tone]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
