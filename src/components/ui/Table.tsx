import React from "react";

export function TableContainer({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`w-full overflow-x-auto rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function Table({
  className = "",
  children,
  ...props
}: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <table
      className={`w-full border-collapse text-left text-sm ${className}`}
      {...props}
    >
      {children}
    </table>
  );
}

export function TableHeader({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={`border-b border-[var(--border-default)] bg-[var(--bg-subtle)] ${className}`}
      {...props}
    >
      {children}
    </thead>
  );
}

export function TableBody({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody className={`divide-y divide-[var(--border-default)] ${className}`} {...props}>
      {children}
    </tbody>
  );
}

export function TableRow({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={`h-[44px] transition-colors hover:bg-[var(--bg-subtle)] ${className}`}
      {...props}
    >
      {children}
    </tr>
  );
}

export interface TableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  numeric?: boolean;
}

export function TableHead({
  numeric = false,
  className = "",
  children,
  ...props
}: TableHeadProps) {
  return (
    <th
      className={`h-[44px] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] ${
        numeric ? "text-right tabular-nums" : "text-left"
      } ${className}`}
      {...props}
    >
      {children}
    </th>
  );
}

export interface TableCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  numeric?: boolean;
}

export function TableCell({
  numeric = false,
  className = "",
  children,
  ...props
}: TableCellProps) {
  return (
    <td
      className={`h-[44px] px-4 text-sm text-[var(--text-primary)] whitespace-nowrap ${
        numeric ? "text-right font-medium tabular-nums" : ""
      } ${className}`}
      {...props}
    >
      {children}
    </td>
  );
}
