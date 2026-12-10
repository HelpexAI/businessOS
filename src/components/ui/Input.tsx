import React from "react";

export interface InputProps extends React.ComponentPropsWithRef<"input"> {
  label?: string;
  hint?: string;
  error?: string;
}

export function Input({
  label,
  hint,
  error,
  id,
  className = "",
  ...props
}: InputProps) {
  const inputId = id ?? (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label
          htmlFor={inputId}
          className="text-xs font-semibold text-[var(--text-primary)]"
        >
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        className={`h-9 w-full rounded-[8px] border bg-[var(--bg-card)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent-primary)] focus:outline-none disabled:bg-[var(--bg-subtle)] disabled:opacity-60 ${
          error ? "border-[var(--semantic-negative)]" : "border-[var(--border-default)]"
        } ${className}`}
        {...props}
      />
      {error ? (
        <p className="text-xs text-[var(--semantic-negative)]">{error}</p>
      ) : hint ? (
        <p className="text-xs text-[var(--text-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

export interface SelectProps extends React.ComponentPropsWithRef<"select"> {
  label?: string;
  hint?: string;
  error?: string;
}

export function Select({
  label,
  hint,
  error,
  id,
  className = "",
  children,
  ...props
}: SelectProps) {
  const selectId = id ?? (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label
          htmlFor={selectId}
          className="text-xs font-semibold text-[var(--text-primary)]"
        >
          {label}
        </label>
      ) : null}
      <select
        id={selectId}
        className={`h-9 w-full rounded-[8px] border bg-[var(--bg-card)] px-3 text-sm text-[var(--text-primary)] transition-colors focus:border-[var(--accent-primary)] focus:outline-none disabled:bg-[var(--bg-subtle)] disabled:opacity-60 ${
          error ? "border-[var(--semantic-negative)]" : "border-[var(--border-default)]"
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p className="text-xs text-[var(--semantic-negative)]">{error}</p>
      ) : hint ? (
        <p className="text-xs text-[var(--text-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}
