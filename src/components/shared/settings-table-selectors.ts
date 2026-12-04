import { textIncludes } from "@/lib/text-match";

import type { ColumnDef } from "./DataTable";

export function selectSettingsRows<T>(
  rows: T[],
  columns: ColumnDef<T>[],
  search: string,
  sort: string,
) {
  const values = (row: T) =>
    columns
      .map((c) => c.cell(row))
      .filter((v) => typeof v === "string" || typeof v === "number")
      .join(" ");
  const filtered = search ? rows.filter((row) => textIncludes(values(row), search)) : [...rows];
  const descending = sort.startsWith("-");
  const column = columns.find((c) => c.key === (descending ? sort.slice(1) : sort));
  if (column)
    filtered.sort((a, b) => {
      const value = (row: T) => {
        const raw: unknown =
          typeof row === "object" && row !== null ? Reflect.get(row, column.key) : undefined;
        return typeof raw === "number" ? raw : column.cell(row);
      };
      const left = value(a);
      const right = value(b);
      const order =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left ?? "").localeCompare(String(right ?? ""), "vi");
      return descending ? -order : order;
    });
  return filtered;
}
