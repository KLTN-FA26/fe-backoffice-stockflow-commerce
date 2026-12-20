"use client";

import Link from "next/link";
import { Eye, Power, PowerOff } from "lucide-react";

import {
  ADMIN_ROUTES,
  INK_MODE_LABELS,
  OVER_LIMIT_POLICY_LABELS,
  PRINT_METHOD_LABELS as L,
  PRINT_METHOD_STATUS_LABELS,
  PRINT_METHOD_STATUS_TONE_KEY,
} from "@/constants";

import { orderSummary } from "@/features/print-method/selectors";

import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PrintMethod } from "@/features/print-method/types";

const MONO = "font-[family-name:var(--font-mono)] text-[0.8125rem]";
const byText = (get: (row: PrintMethod) => string) => (a: PrintMethod, b: PrintMethod) =>
  get(a).localeCompare(get(b), "vi");

/** Khoá cột theo thứ tự; mã (link chi tiết) và thao tác luôn hiện (data-table-mode-a §4.2). */
export const METHOD_COLUMNS = [
  "code",
  "name",
  "inkMode",
  "maxColours",
  "policy",
  "order",
  "status",
  "actions",
] as const;
export type MethodColumn = (typeof METHOD_COLUMNS)[number];
export const METHOD_LOCKED_COLUMNS: readonly MethodColumn[] = ["code", "actions"];
export const METHOD_COLUMN_LABELS: Record<MethodColumn, string> = {
  code: L.colCode,
  name: L.colName,
  inkMode: L.colInk,
  maxColours: L.colColours,
  policy: L.colPolicy,
  order: L.colOrder,
  status: L.colStatus,
  actions: L.colActions,
};

/**
 * Cột danh sách cách in (FE-02 §B1): mã (link tới chi tiết), tên, kiểu mực, tối đa màu, chính sách vượt màu, đặt hàng
 * ("Từ 1.000 cái · 5 ngày"), trạng thái, thao tác "⋯". Sắp xếp ở FE (BE trả cả danh sách).
 */
export function printMethodColumns(
  onToggle: ((row: PrintMethod) => void) | null,
): ColumnDef<PrintMethod>[] {
  return [
    {
      key: "code",
      header: L.colCode,
      sortable: true,
      compare: byText((row) => row.code),
      cell: (row) => (
        <Link
          href={ADMIN_ROUTES.printMethods.detail(row.id)}
          className={`text-accent-text hover:underline ${MONO}`}
          onClick={(event) => event.stopPropagation()}
        >
          {row.code}
        </Link>
      ),
    },
    {
      key: "name",
      header: L.colName,
      sortable: true,
      compare: byText((row) => row.name),
      cell: (row) => <span className="text-ink-primary font-medium">{row.name}</span>,
    },
    {
      key: "inkMode",
      header: L.colInk,
      sortable: true,
      compare: byText((row) => row.inkMode),
      cell: (row) => (
        <span className="text-ink-secondary">{INK_MODE_LABELS[row.inkMode] ?? row.inkMode}</span>
      ),
    },
    {
      key: "maxColours",
      header: L.colColours,
      sortable: true,
      align: "right",
      compare: (a, b) => a.maxColours - b.maxColours,
      cell: (row) => <span className="tabular-nums">{row.maxColours}</span>,
    },
    {
      key: "policy",
      header: L.colPolicy,
      sortable: true,
      compare: byText((row) => row.overLimitPolicy),
      cell: (row) => (
        <span className="text-ink-secondary">
          {OVER_LIMIT_POLICY_LABELS[row.overLimitPolicy] ?? row.overLimitPolicy}
        </span>
      ),
    },
    {
      key: "order",
      header: L.colOrder,
      sortable: true,
      compare: (a, b) => (a.minOrderQuantity ?? 0) - (b.minOrderQuantity ?? 0),
      cell: (row) => <span className="text-ink-secondary tabular-nums">{orderSummary(row)}</span>,
    },
    {
      key: "status",
      header: L.colStatus,
      sortable: true,
      compare: byText((row) => row.status),
      cell: (row) => (
        <StatusDot
          domain="order"
          status={PRINT_METHOD_STATUS_TONE_KEY[row.status]}
          label={PRINT_METHOD_STATUS_LABELS[row.status]}
          codeInTitle={false}
        />
      ),
    },
    {
      key: "actions",
      header: L.colActions,
      cell: (row) => (
        <RowActionsMenu
          label={`${L.colActions} — ${row.code}`}
          actions={[
            { label: L.view, icon: Eye, href: ADMIN_ROUTES.printMethods.detail(row.id) },
            ...(onToggle
              ? [
                  {
                    label: row.status === "ACTIVE" ? L.deactivate : L.activate,
                    icon: row.status === "ACTIVE" ? PowerOff : Power,
                    danger: row.status === "ACTIVE",
                    onSelect: () => onToggle(row),
                  },
                ]
              : []),
          ]}
        />
      ),
    },
  ];
}
