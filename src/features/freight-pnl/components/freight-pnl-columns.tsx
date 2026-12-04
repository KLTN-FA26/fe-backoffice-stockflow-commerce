import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { FREIGHT_PNL_LABELS as L } from "@/constants/labels-freight-pnl";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";
import { chargedLessCost } from "@/lib/pricing/freight-margin";
import { Badge } from "@/components/ui/badge";

import { isLoss, notPricedText } from "../selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { FreightPnlRow } from "../types";

const C = L.columns;
const NUM = "font-mono tabular-nums whitespace-nowrap";
const vnd = (value: number | null) => (value === null ? "—" : formatMoney(value, "VND"));
const marginTone = (row: FreightPnlRow) =>
  isLoss(row) ? "text-danger font-semibold" : row.margin === null ? "text-ink-tertiary" : "";

/** Số đơn → thẻ lãi / lỗ ở tab "Hợp đồng" của đơn; dòng lỗ có nhãn "Lỗ", đơn chưa ra giá nói lý do. */
function OrderCell({ row }: { row: FreightPnlRow }) {
  const note = notPricedText(row);
  return (
    <span className="flex flex-col gap-0.5">
      <span className="flex items-center gap-1.5">
        <Link
          href={ADMIN_ROUTES.orders.freightMargin(row.orderId)}
          className="text-accent-text font-mono hover:underline"
        >
          {row.orderNumber ?? row.orderId.slice(0, 8)}
        </Link>
        {isLoss(row) && (
          <Badge variant="outline" className="border-danger/30 bg-danger/10 text-danger">
            {L.loss}
          </Badge>
        )}
      </span>
      {row.quoteRevision !== null && (
        <span className="text-ink-tertiary text-xs">{L.revision(row.quoteRevision)}</span>
      )}
      {note && <span className="text-ink-secondary max-w-[28ch] text-xs">{note}</span>}
    </span>
  );
}

/** Cột của báo cáo: đơn, khách, thu khách, chi phí xe ước tính, thu − chi ước tính, ngân sách xe, chênh lệch so với ngân sách, %. */
export const FREIGHT_PNL_COLUMNS: ColumnDef<FreightPnlRow>[] = [
  // Khoá cột = tên trường BE sắp xếp được (`FREIGHT_PNL_SORTABLE`).
  { key: "orderNumber", header: C.order, sortable: true, cell: (row) => <OrderCell row={row} /> },
  {
    key: "contractSignedOn",
    header: C.contractSignedOn,
    sortable: true,
    cell: (row) => (
      <span className="whitespace-nowrap tabular-nums">
        {row.contractSignedOn ? formatDate(row.contractSignedOn) : "—"}
      </span>
    ),
  },
  {
    key: "customer",
    header: C.customer,
    cell: (row) => (
      <span className="flex flex-col">
        <span>{row.customerName ?? "—"}</span>
        {row.customerCode && (
          <span className="text-ink-tertiary font-mono text-xs">{row.customerCode}</span>
        )}
      </span>
    ),
  },
  {
    key: "shippingFeeCharged",
    header: C.charged,
    align: "right",
    sortable: true,
    cell: (row) => <span className={NUM}>{vnd(row.shippingFeeCharged)}</span>,
  },
  {
    key: "vehicleCost",
    header: C.vehicleCost,
    align: "right",
    cell: (row) => <span className={NUM}>{vnd(row.vehicleCost)}</span>,
  },
  {
    key: "chargedLessCost",
    header: C.chargedLessCost,
    align: "right",
    cell: (row) => <span className={NUM}>{vnd(chargedLessCost(row))}</span>,
  },
  {
    key: "vehicleBudget",
    header: C.vehicleBudget,
    align: "right",
    sortable: true,
    cell: (row) => <span className={NUM}>{vnd(row.vehicleBudget)}</span>,
  },
  {
    key: "margin",
    header: C.margin,
    align: "right",
    sortable: true,
    cell: (row) => <span className={`${NUM} ${marginTone(row)}`}>{vnd(row.margin)}</span>,
  },
  {
    key: "marginPercent",
    header: C.marginPercent,
    align: "right",
    sortable: true,
    cell: (row) => (
      <span className={`${NUM} ${marginTone(row)}`}>
        {row.marginPercent === null ? "—" : formatRatePercent(row.marginPercent)}
      </span>
    ),
  },
];
