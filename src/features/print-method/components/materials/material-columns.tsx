"use client";

import { History, Pencil, Power, PowerOff } from "lucide-react";

import {
  PRINT_MATERIAL_PAGE_LABELS as M,
  PRINT_MATERIAL_TONE_LABELS,
  PRINT_METHOD_STATUS_LABELS,
  PRINT_METHOD_STATUS_TONE_KEY,
  PRINT_SHAPE_LABELS,
} from "@/constants";

import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";

import type { PrintMaterial } from "@/lib/references/print-materials";
import type { ColumnDef } from "@/components/shared/DataTable";

const STATUS_LABELS: Readonly<Record<string, string>> = PRINT_METHOD_STATUS_LABELS;
const STATUS_TONE_KEY: Readonly<Record<string, string>> = PRINT_METHOD_STATUS_TONE_KEY;
const MONO = "font-[family-name:var(--font-mono)] text-[0.8125rem]";
const byText = (get: (row: PrintMaterial) => string) => (a: PrintMaterial, b: PrintMaterial) =>
  get(a).localeCompare(get(b), "vi");

/** Khoá cột theo thứ tự; mã và thao tác luôn hiện (data-table-mode-a §4.2). */
export const MATERIAL_COLUMNS = [
  "code",
  "name",
  "shape",
  "tone",
  "note",
  "templates",
  "types",
  "status",
  "actions",
] as const;
export type MaterialColumn = (typeof MATERIAL_COLUMNS)[number];
export const MATERIAL_LOCKED_COLUMNS: readonly MaterialColumn[] = ["code", "actions"];
export const MATERIAL_COLUMN_LABELS: Record<MaterialColumn, string> = {
  code: M.colCode,
  name: M.colName,
  shape: M.colShape,
  tone: M.colTone,
  note: M.colNote,
  templates: M.colTemplates,
  types: M.colTypes,
  status: M.colStatus,
  actions: M.colActions,
};

export interface MaterialRowHandlers {
  onEdit: ((row: PrintMaterial) => void) | null;
  onToggle: ((row: PrintMaterial) => void) | null;
  onHistory: (row: PrintMaterial) => void;
}

/** Cột bảng chất liệu in: mã (stock:<mã>), tên, dùng cho, nền, lưu ý, số mẫu dùng, loại dùng, trạng thái, "⋯". */
export function materialColumns({
  onEdit,
  onToggle,
  onHistory,
}: MaterialRowHandlers): ColumnDef<PrintMaterial>[] {
  return [
    {
      key: "code",
      header: M.colCode,
      sortable: true,
      compare: byText((r) => r.code),
      cell: (r) => <span className={MONO}>{r.code}</span>,
    },
    {
      key: "name",
      header: M.colName,
      sortable: true,
      compare: byText((r) => r.name),
      cell: (r) => r.name,
    },
    {
      key: "shape",
      header: M.colShape,
      sortable: true,
      compare: byText((r) => r.shape),
      cell: (r) => PRINT_SHAPE_LABELS[r.shape] ?? r.shape,
    },
    {
      key: "tone",
      header: M.colTone,
      sortable: true,
      compare: byText((r) => r.tone),
      cell: (r) => PRINT_MATERIAL_TONE_LABELS[r.tone] ?? r.tone,
    },
    {
      key: "note",
      header: M.colNote,
      className: "min-w-56 whitespace-normal",
      cell: (r) => r.customerNote ?? "—",
    },
    {
      key: "templates",
      header: M.colTemplates,
      align: "right",
      sortable: true,
      compare: (a, b) => a.templateCount - b.templateCount,
      cell: (r) => <span className="tabular-nums">{r.templateCount}</span>,
    },
    {
      key: "types",
      header: M.colTypes,
      cell: (r) =>
        r.typeCodes.length ? <span className={MONO}>{r.typeCodes.join(", ")}</span> : "—",
    },
    {
      key: "status",
      header: M.colStatus,
      sortable: true,
      compare: byText((r) => r.status),
      cell: (r) => (
        <StatusDot
          domain="order"
          status={STATUS_TONE_KEY[r.status] ?? r.status}
          label={STATUS_LABELS[r.status] ?? r.status}
          codeInTitle={false}
        />
      ),
    },
    {
      key: "actions",
      header: M.colActions,
      cell: (r) => (
        <RowActionsMenu
          label={`${M.colActions} — ${r.code}`}
          actions={[
            ...(onEdit ? [{ label: M.edit, icon: Pencil, onSelect: () => onEdit(r) }] : []),
            { label: M.history, icon: History, onSelect: () => onHistory(r) },
            ...(onToggle
              ? [
                  {
                    label: r.status === "ACTIVE" ? M.deactivate : M.activate,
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
