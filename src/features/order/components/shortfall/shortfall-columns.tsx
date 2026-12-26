import { ADMIN_ROUTES, ORDER_PERMISSIONS, SHORTFALL_LABELS } from "@/constants";
import { formatDate } from "@/lib/format/date";

import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CELL, EmptyCell, StackText } from "@/components/shared/column-helpers";

import { chosenLabel } from "../../shortfall-card-lifecycle";

import type { SHORTFALL_WORK_STATUSES } from "@/constants";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { ShortfallCard } from "../../shortfall-card-schemas";

export type ShortfallWork = (typeof SHORTFALL_WORK_STATUSES)[number];

const L = SHORTFALL_LABELS;
const C = L.list.columns;

/** The date by which Sales choose matters while they still have to; once chosen, what counts is the way chosen. */
const LAST_COLUMN: Record<ShortfallWork, ColumnDef<ShortfallCard>> = {
  SENT: {
    key: "due",
    header: C.due,
    cell: (row) =>
      row.chooseDueOn ? (
        <span className={CELL.date}>{formatDate(row.chooseDueOn)}</span>
      ) : (
        <EmptyCell />
      ),
  },
  ANSWERED: {
    key: "choice",
    header: C.choice,
    cell: (row) => <span className={CELL.text}>{chosenLabel(row) ?? <EmptyCell />}</span>,
  },
};

/**
 * Cột danh sách thẻ giao thiếu (việc của Sale): thẻ mở khối thẻ của đơn (chọn / thực hiện ở đó), mã đơn mở đơn. Không có
 * cột trạng thái: mỗi tab chỉ có một trạng thái.
 */
export function buildShortfallColumns(work: ShortfallWork): ColumnDef<ShortfallCard>[] {
  return [
    {
      key: "card",
      header: C.card,
      cell: (row) => (
        <PermittedLink
          permission={ORDER_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.orders.shortfallCardsOf(row.orderId)}
          className="text-accent-text font-medium hover:underline"
          plainClassName={CELL.name}
        >
          {L.title(row.missingCartons)}
        </PermittedLink>
      ),
    },
    {
      key: "order",
      header: C.order,
      cell: (row) => (
        <PermittedLink
          permission={ORDER_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.orders.detail(row.orderId)}
          className={`${CELL.code} hover:underline`}
          plainClassName={CELL.sku}
        >
          {row.orderNumber}
        </PermittedLink>
      ),
    },
    {
      key: "shipment",
      header: C.shipment,
      cell: (row) =>
        row.shipmentCode ? (
          <StackText
            main={row.shipmentCode}
            sub={row.deliveredOn && L.meta.deliveredOn(formatDate(row.deliveredOn))}
            mono
          />
        ) : (
          <EmptyCell />
        ),
    },
    LAST_COLUMN[work],
  ];
}
