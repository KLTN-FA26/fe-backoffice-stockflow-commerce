import Link from "next/link";

import { ADMIN_ROUTES, SHORTFALL_LABELS, SHORTFALL_STATUS_TONE } from "@/constants";
import { formatDate } from "@/lib/format/date";

import { StatusDot } from "@/components/shared/StatusDot";
import { CELL } from "@/components/shared/column-helpers";

import { chosenLabel } from "../../shortfall-card-lifecycle";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ShortfallCard } from "../../shortfall-card-schemas";

const C = SHORTFALL_LABELS.list.columns;
const MONO = "font-[family-name:var(--font-mono)] text-[0.8125rem]";

/** Cột danh sách thẻ giao thiếu (việc của Sale) — thực hiện ở khối thẻ của chi tiết đơn, danh sách chỉ dẫn sang đơn. */
export function buildShortfallColumns(canOpenOrder: boolean): ColumnDef<ShortfallCard>[] {
  return [
    {
      key: "card",
      header: C.card,
      cell: (row) => (
        <span className="text-ink-primary text-[0.8125rem] font-medium">
          {SHORTFALL_LABELS.title(row.missingCartons)}
        </span>
      ),
    },
    {
      key: "status",
      header: C.status,
      cell: (row) => (
        <StatusDot
          domain="order"
          status={SHORTFALL_STATUS_TONE[row.status]}
          label={SHORTFALL_LABELS.statuses[row.status]}
        />
      ),
    },
    {
      key: "order",
      header: C.order,
      cell: (row) =>
        canOpenOrder ? (
          <Link
            href={ADMIN_ROUTES.orders.deliveryFailureCases(row.orderId)}
            className={`text-accent-text font-medium hover:underline ${MONO}`}
          >
            {row.orderNumber}
          </Link>
        ) : (
          <span className={`text-ink-primary ${MONO}`}>{row.orderNumber}</span>
        ),
    },
    {
      key: "shipment",
      header: C.shipment,
      cell: (row) => <span className={`text-ink-primary ${MONO}`}>{row.shipmentCode ?? "—"}</span>,
    },
    {
      key: "missing",
      header: C.missing,
      align: "right",
      cell: (row) => <span className={CELL.number}>{row.missingCartons}</span>,
    },
    {
      key: "choice",
      header: C.choice,
      cell: (row) => <span className="text-[0.8125rem]">{chosenLabel(row) ?? "—"}</span>,
    },
    {
      key: "due",
      header: C.due,
      cell: (row) => (
        <span className={CELL.date}>{row.chooseDueOn ? formatDate(row.chooseDueOn) : "—"}</span>
      ),
    },
  ];
}
