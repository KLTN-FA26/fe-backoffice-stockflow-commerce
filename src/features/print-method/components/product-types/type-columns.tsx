"use client";

import { Eye, Pencil, Power, PowerOff } from "lucide-react";

import {
  PRINT_METHOD_STATUS_LABELS,
  PRINT_METHOD_STATUS_TONE_KEY,
  PRINT_SHAPE_LABELS,
  PRINT_TYPE_LABELS as T,
} from "@/constants";

import { materialText, type MaterialNames } from "@/features/print-method/list-filters";

import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PrintProductType } from "@/features/print-method/types";

const MONO = "font-[family-name:var(--font-mono)] text-[0.8125rem]";
const byText =
  (get: (row: PrintProductType) => string) => (a: PrintProductType, b: PrintProductType) =>
    get(a).localeCompare(get(b), "vi");

/** Khoá cột theo thứ tự; mã và thao tác luôn hiện (data-table-mode-a §4.2). */
export const TYPE_COLUMNS = [
  "code",
  "name",
  "shape",
  "materials",
  "variants",
  "status",
  "actions",
] as const;
export type TypeColumn = (typeof TYPE_COLUMNS)[number];
export const TYPE_LOCKED_COLUMNS: readonly TypeColumn[] = ["code", "actions"];
export const TYPE_COLUMN_LABELS: Record<TypeColumn, string> = {
  code: T.colCode,
  name: T.colName,
  shape: T.colShape,
  materials: T.colMaterials,
  variants: T.colVariants,
  status: T.colStatus,
  actions: T.colActions,
};

export interface TypeRowHandlers {
  onMembers: (row: PrintProductType) => void;
  onEdit: ((row: PrintProductType) => void) | null;
  onToggle: ((row: PrintProductType) => void) | null;
}

/** Cột bảng loại sản phẩm in: mã, tên, hình dạng, chất liệu tự khớp, số quy cách, trạng thái, "⋯". */
export function typeColumns(
  { onMembers, onEdit, onToggle }: TypeRowHandlers,
  names: MaterialNames = {},
): ColumnDef<PrintProductType>[] {
  return [
    {
      key: "code",
      header: T.colCode,
      sortable: true,
      compare: byText((r) => r.code),
      cell: (r) => <span className={MONO}>{r.code}</span>,
    },
    {
      key: "name",
      header: T.colName,
      sortable: true,
      compare: byText((r) => r.name),
      cell: (r) => <span className="font-medium">{r.name}</span>,
    },
    {
      key: "shape",
      header: T.colShape,
      sortable: true,
      compare: byText((r) => r.shape),
      cell: (r) => PRINT_SHAPE_LABELS[r.shape] ?? r.shape,
    },
    {
      key: "materials",
      header: T.colMaterials,
      sortable: true,
      compare: byText((r) => materialText(r, names)),
      cell: (r) => materialText(r, names) || "—",
    },
    {
      key: "variants",
      header: T.colVariants,
      align: "right",
      sortable: true,
      compare: (a, b) => (a.variantCount ?? 0) - (b.variantCount ?? 0),
      cell: (r) => <span className="tabular-nums">{r.variantCount ?? "—"}</span>,
    },
    {
      key: "status",
      header: T.colStatus,
      sortable: true,
      compare: byText((r) => r.status),
      cell: (r) => (
        <StatusDot
          domain="order"
          status={PRINT_METHOD_STATUS_TONE_KEY[r.status]}
          label={PRINT_METHOD_STATUS_LABELS[r.status]}
          codeInTitle={false}
        />
      ),
    },
    {
      key: "actions",
      header: T.colActions,
      cell: (r) => (
        <RowActionsMenu
          label={`${T.colActions} — ${r.code}`}
          actions={[
            { label: T.members, icon: Eye, onSelect: () => onMembers(r) },
            ...(onEdit ? [{ label: T.edit, icon: Pencil, onSelect: () => onEdit(r) }] : []),
            ...(onToggle
              ? [
                  {
                    label: r.status === "ACTIVE" ? T.deactivate : T.activate,
                    icon: r.status === "ACTIVE" ? PowerOff : Power,
                    danger: r.status === "ACTIVE",
                    onSelect: () => onToggle(r),
                  },
                ]
              : []),
          ]}
        />
      ),
    },
  ];
}
