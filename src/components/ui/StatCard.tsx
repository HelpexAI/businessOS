import React from "react";

export interface StatCardProps {
  label: string;
  value: string | number;
  delta?: string;
  deltaTone?: "positive" | "negative" | "warning" | "neutral";
  hint?: string;
  icon?: React.ReactNode;
}

export function StatCard({
  label,
  value,
  delta,
  deltaTone = "neutral",
  hint,
  icon,
}: StatCardProps) {
  const deltaColor =
    deltaTone === "positive"
      ? "text-[var(--semantic-positive)]"
      : deltaTone === "negative"
        ? "text-[var(--semantic-negative)]"
        : deltaTone === "warning"
          ? "text-[var(--semantic-warning)]"
          : "text-[var(--text-muted)]";

  return (
    <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--text-muted)]">{label}</span>
        {icon ? <span className="text-[var(--text-muted)]">{icon}</span> : null}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="text-xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
          {value}
        </span>
        {delta ? (
          <span className={`text-xs font-semibold tabular-nums ${deltaColor}`}>
            {delta}
          </span>
        ) : null}
      </div>
      {hint ? <p className="mt-1 text-xs text-[var(--text-muted)]">{hint}</p> : null}
    </div>
  );
}
