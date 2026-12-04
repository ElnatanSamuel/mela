import React from "react";
import { Search } from "lucide-react";

const PILL_STYLES = {
  green: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/25",
  amber: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25",
  red: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/25",
  blue: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/25",
  purple: "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/25",
  neutral: "bg-muted/60 text-muted-foreground border-border",
} as const;

export function AdminPill({
  variant = "neutral",
  icon,
  children,
}: {
  variant?: keyof typeof PILL_STYLES;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap ${PILL_STYLES[variant]}`}
    >
      {icon}
      {children}
    </span>
  );
}

export function AdminTableCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-card border border-border rounded-xl shadow-xs overflow-hidden ${className}`}
    >
      {children}
    </div>
  );
}

export function AdminTableToolbar({
  search,
  onSearchChange,
  placeholder = "Search...",
  filters,
  rightText,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  placeholder?: string;
  filters?: React.ReactNode;
  rightText?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-border bg-card">
      <div className="relative w-full sm:w-80">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-background border border-border rounded-lg pl-9 pr-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        {filters}
        {rightText && (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {rightText}
          </span>
        )}
      </div>
    </div>
  );
}

export function AdminTableFooter({
  shown,
  total,
  label = "results",
  page = 1,
  pageSize = 20,
  totalPages = 1,
  onPageChange,
  onPageSizeChange,
}: {
  shown: number;
  total: number;
  label?: string;
  page?: number;
  pageSize?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}) {
  const start = total === 0 || shown === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = total === 0 || shown === 0 ? 0 : start + shown - 1;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-border bg-card text-xs text-muted-foreground">
      <span>
        Showing {start}–{end} of {total} {label}
      </span>
      <div className="flex items-center gap-2">
        {onPageSizeChange && (
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="bg-background border border-border rounded-md px-2.5 py-1.5 text-xs font-medium text-foreground focus:outline-none cursor-pointer"
          >
            {[10, 20, 50].map((s) => (
              <option key={s} value={s}>
                {s} / page
              </option>
            ))}
          </select>
        )}
        {onPageChange && (
          <>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="px-3 py-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground hover:bg-muted disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="px-3 py-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground hover:bg-muted disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function AdminTh({
  icon,
  align = "left",
  children,
}: {
  icon?: React.ReactNode;
  align?: "left" | "right";
  children: React.ReactNode;
}) {
  return (
    <th className={align === "right" ? TABLE_TH_RIGHT : TABLE_TH}>
      <span
        className={`inline-flex items-center gap-1.5 ${
          align === "right" ? "justify-end" : ""
        }`}
      >
        {icon}
        {children}
      </span>
    </th>
  );
}

export const TABLE_HEAD_ROW = "border-b border-border bg-muted/30";
export const TABLE_TH =
  "text-left px-5 py-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground whitespace-nowrap";
export const TABLE_TH_RIGHT =
  "text-right px-5 py-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground whitespace-nowrap";
export const TABLE_TR =
  "border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors";
export const TABLE_TD = "px-5 py-3.5 text-sm text-foreground";
