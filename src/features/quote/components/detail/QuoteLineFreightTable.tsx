"use client";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_SHIPPING_BUDGET_LABELS } from "@/constants/labels-quote-shipping";
import { formatMoney } from "@/lib/format/money";
import { DataTable } from "@/components/shared/DataTable";

import { MONO } from "../copy";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { QuoteLine } from "@/features/quote/types";

const COLUMNS: ColumnDef<QuoteLine>[] = [
  { key: "lineNo", header: "#", cell: (line) => <span className={MONO}>{line.lineNo}</span> },
  { key: "sku", header: "SKU", cell: (line) => <span className={MONO}>{line.sku}</span> },
  {
    key: "batches",
    header: QUOTE_FORM_LABELS.batchGrid.title,
    cell: (line) => <span className={MONO}>{line.batchCartons?.join(" · ") ?? "—"}</span>,
  },
  {
    key: "surcharge",
    header: QUOTE_SHIPPING_BUDGET_LABELS.surcharge.columns.surcharge,
    align: "right",
    cell: (line) => (
      <span className={MONO}>
        {line.shippingSurchargePerCarton != null
          ? formatMoney(line.shippingSurchargePerCarton, "VND")
          : "—"}
      </span>
    ),
  },
];

/**
 * Phần nội bộ của từng dòng (VC-10, VC-2): số thùng từng đợt và phụ phí vận chuyển / thùng — ở tab "Vận chuyển (nội bộ)"
 * của trang báo giá, không làm rộng bảng dòng hàng chính (GIAO-DIEN §2.1.4). Báo giá cũ không có gì thì không hiện.
 */
export function QuoteLineFreightTable({ lines }: { lines: QuoteLine[] }) {
  const freight = lines.some(
    (line) => line.batchCartons != null || line.shippingSurchargePerCarton != null,
  );
  if (!freight) return null;
  return <DataTable data={lines} columns={COLUMNS} rowKey={(line) => line.id} pageSize={50} />;
}
