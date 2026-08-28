import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: string;
  width?: number;
  align?: "left" | "right";
  render?: (row: T) => ReactNode;
};

export function Table<T extends Record<string, unknown>>({
  columns,
  rows,
  empty = "Nothing to show.",
  bare,
}: {
  columns: Column<T>[];
  rows: T[];
  empty?: string;
  /** Drops the outer border/radius — for tables sitting flush inside a Card. */
  bare?: boolean;
}) {
  return (
    <div
      className={cn(
        "w-full overflow-x-auto bg-gray-0",
        !bare && "rounded-card border border-(--border-default)",
      )}
    >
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
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-8 text-center text-body text-muted">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row, i) => (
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
                    )}
                  >
                    {c.render ? c.render(row) : (row[c.key] as ReactNode)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
