import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: string;
  width?: number;
  align?: "left" | "right";
  /** Keeps short fixed-format values (times, room numbers) from wrapping mid-value. */
  nowrap?: boolean;
  render?: (row: T) => ReactNode;
};

export function Table<T extends Record<string, unknown>>({
  columns,
  rows,
  empty = "Nothing to show.",
  loading = false,
  bare,
  className,
}: {
  columns: Column<T>[];
  rows: T[];
  empty?: string;
  /** Shows shimmer placeholder rows instead of the rows / empty message. */
  loading?: boolean;
  /** Drops the outer border/radius — for tables sitting flush inside a Card. */
  bare?: boolean;
  /** Lets the empty state center in the full height of a flex/grid-stretched parent. */
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex w-full flex-col bg-gray-0",
        !bare && "rounded-card border border-(--border-default)",
        className,
      )}
    >
      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse text-body">
          <thead>
            <tr className="border-b border-(--border-default) bg-gray-50">
              {columns.map((c) => (
                <th
                  key={c.key}
                  style={{ width: c.width }}
                  className={cn(
                    "px-4 py-2.5 text-small font-medium whitespace-nowrap text-muted",
                    c.align === "right" ? "text-right" : "text-left",
                  )}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          {loading && (
            <tbody aria-busy="true">
              {[0, 1, 2].map((i) => (
                <tr key={i} className="border-b border-(--border-default) last:border-b-0">
                  {columns.map((c, j) => (
                    <td key={c.key} className="px-4 py-3.5">
                      <div className={cn("skeleton h-3.5 rounded", j === 0 ? "w-4/5" : "w-3/5", c.align === "right" && "ml-auto")} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          )}
          {!loading && rows.length > 0 && (
            <tbody>
              {rows.map((row, i) => (
                <tr
                  key={i}
                  className="border-b border-(--border-default) last:border-b-0 hover:bg-gray-50"
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={cn(
                        "px-4 py-3 text-body text-ink",
                        c.align === "right" ? "text-right" : "text-left",
                        c.nowrap && "whitespace-nowrap",
                      )}
                    >
                      {c.render ? c.render(row) : (row[c.key] as ReactNode)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          )}
        </table>
      </div>
      {!loading && rows.length === 0 && (
        <div className="flex flex-1 items-center justify-center px-4 py-8 text-center text-body text-muted">
          {empty}
        </div>
      )}
    </div>
  );
}
