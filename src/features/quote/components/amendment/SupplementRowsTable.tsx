"use client";

import { QUOTE_SUPPLEMENT_LABELS as L } from "@/constants/labels-quote-amendment";
import { formatMoney } from "@/lib/format/money";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/shared/DataTable";

import { MONO } from "../copy";

import type { SupplementRowRole } from "@/constants/quote-amendments";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { SupplementRow } from "@/features/quote/supplement-selectors";

const ROLE_TONE: Record<SupplementRowRole, string> = {
  KEEP: "text-ink-secondary",
  CHANGE: "text-warning-ink border-warning/40",
  ADD: "text-positive-ink border-positive/40",
  REMOVE: "text-danger border-danger/40",
};

export const supplementMoney = (value: number | null) =>
  value == null ? "—" : formatMoney(value, "VND");
const count = (value: number | null) => (value == null ? "—" : value.toLocaleString("vi-VN"));

/** "trước → sau" khi đổi; chỉ một số khi giữ / thêm / bỏ. */
export function BeforeAfter({
  before,
  after,
  role,
  format,
}: {
  before: number | null;
  after: number | null;
  role: SupplementRowRole;
  format: (value: number | null) => string;
}) {
  if (role === "REMOVE") return <span className={`line-through ${MONO}`}>{format(before)}</span>;
  if (role === "ADD" || before == null || before === after)
    return <span className={MONO}>{format(after)}</span>;
  return (
    <span className={MONO}>
      <span className="text-ink-tertiary line-through">{format(before)}</span> {L.arrow}{" "}
      <strong>{format(after)}</strong>
    </span>
  );
}

const COLUMNS: ColumnDef<SupplementRow>[] = [
  {
    key: "role",
    header: L.columns.role,
    cell: (row) => (
      <Badge variant="outline" className={ROLE_TONE[row.role]}>
        {L.roles[row.role]}
      </Badge>
    ),
  },
  {
    key: "sku",
    header: L.columns.sku,
    className: "min-w-48",
    cell: (row) => (
      <span className={row.role === "REMOVE" ? "text-ink-tertiary line-through" : undefined}>
        <span className={`block font-medium ${MONO}`}>{row.sku}</span>
        {row.designName && <span className="block text-xs">{row.designName}</span>}
        {row.plateFeeRemoved && <span className="block text-xs">{L.plateFeeRemoved}</span>}
      </span>
    ),
  },
  {
    key: "cartons",
    header: L.columns.cartons,
    align: "right",
    cell: (row) => (
      <BeforeAfter
        role={row.role}
        before={row.cartonsBefore}
        after={row.cartonsAfter}
        format={count}
      />
    ),
  },
  {
    key: "unitPrice",
    header: L.columns.unitPrice,
    align: "right",
    cell: (row) => (
      <BeforeAfter
        role={row.role}
        before={row.unitPriceBefore}
        after={row.unitPriceAfter}
        format={supplementMoney}
      />
    ),
  },
];

/** Mọi dòng đơn sau báo giá bổ sung, kèm vai trò; dòng bỏ gạch ngang. */
export function SupplementRowsTable({ rows }: { rows: SupplementRow[] }) {
  return <DataTable data={rows} columns={COLUMNS} rowKey={(row) => row.key} pageSize={60} />;
}
