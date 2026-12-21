"use client";

import { Images, MessageSquare, ShoppingCart } from "lucide-react";

import {
  ADMIN_ROUTES,
  CHAT_PERMISSIONS,
  DELIVERY_BATCH_STATE_LABELS,
  ORDER_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
  PRODUCTION_ORDER_STATUS_LABELS,
} from "@/constants";
import {
  ORDER_PROGRESS_COLUMNS as C,
  ORDER_PROGRESS_LABELS as L,
} from "@/constants/labels-order-progress";
import { formatDate } from "@/lib/format/date";

import { knownAlerts, orderStatusOf, windowLabel } from "@/features/order-progress/selectors";

import { DelayFlags } from "@/components/backoffice/DelayFlags";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CELL, EmptyCell, StackText } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";
import { Badge } from "@/components/ui/badge";

import type { PermissionCode } from "@/lib/auth";
import type { ProgressRow } from "@/features/order-progress/types";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";

const H = L.columns;

const batchStateLabel = (state: string) =>
  DELIVERY_BATCH_STATE_LABELS[state as keyof typeof DELIVERY_BATCH_STATE_LABELS] ?? state;
const productionStatusLabel = (status: string) =>
  PRODUCTION_ORDER_STATUS_LABELS[status as keyof typeof PRODUCTION_ORDER_STATUS_LABELS] ?? status;

/** Đơn sản xuất của đợt: mã (link chỉ khi mở được trang — `production-orders:VIEW_PAGE`), trạng thái, ngày, thùng đã nhận. */
function ProductionCell({ row }: { row: ProgressRow }) {
  const po = row.productionOrder;
  if (!po) return <span className={CELL.text}>{L.noProduction}</span>;
  return (
    <div className="flex flex-col gap-0.5 text-xs">
      <span className="flex flex-wrap items-center gap-1.5">
        <PermittedLink
          permission={PRODUCTION_ORDER_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.productionOrders.detail(po.id)}
          className={`${CELL.code} hover:underline`}
          plainClassName={CELL.ref}
        >
          {po.code}
        </PermittedLink>
        <span className="text-ink-secondary">{productionStatusLabel(po.status)}</span>
      </span>
      {/* Need-by and expected on their own lines: side by side they made this the widest column of the table */}
      <span className="text-ink-secondary tabular-nums">{L.needBy(formatDate(po.needByDate))}</span>
      <span className="text-ink-secondary tabular-nums">
        {po.expectedCompletionDate
          ? L.expected(formatDate(po.expectedCompletionDate))
          : L.expectedUnknown}
      </span>
      <span className="text-ink-secondary tabular-nums">
        {L.received(po.receivedCartons, po.cartons)}
      </span>
    </div>
  );
}

/**
 * Vòng mẫu: vòng đang chờ khách (số vòng đã tính / miễn phí, cảnh báo vượt), không thì kết quả vòng mới nhất; có vòng
 * thì nút mở ngăn "Xem mẫu in" (ảnh, ghi chú của khách).
 */
function SampleCell({ row, onOpen }: { row: ProgressRow; onOpen?: (row: ProgressRow) => void }) {
  const waiting = row.sampleRound;
  const latest = row.latestSampleRound;
  if (!waiting && !latest) return <EmptyCell />;
  return (
    <div className="flex flex-col items-start gap-0.5 text-xs">
      {waiting ? (
        <>
          <span className="text-ink-primary">{L.sampleRound(waiting.roundNo)}</span>
          <span className="text-ink-secondary tabular-nums">
            {L.sampleCounted(waiting.countedRounds, waiting.freeRounds)}
          </span>
          {waiting.freeRoundsExceeded && <Badge variant="destructive">{L.sampleExceeded}</Badge>}
        </>
      ) : (
        latest && (
          <span className="text-ink-primary">
            {L.latestRound(latest.roundNo, L.sampleStates[latest.state])}
          </span>
        )
      )}
      {latest && onOpen && (
        <button
          type="button"
          className="text-accent-text hover:underline"
          onClick={(event) => {
            event.stopPropagation();
            onOpen(row);
          }}
        >
          {L.actions.viewSample}
        </button>
      )}
    </div>
  );
}

/**
 * Cột của bảng tiến độ (HOP-DONG-API-1 §E6): khách, đơn bán (link), đợt + cửa sổ, trạng thái đợt + trễ, kho xuất, SKU
 * thùng đã giữ / cần, đơn sản xuất, vòng mẫu, cảnh báo, Sale phụ trách, thao tác "Xem mẫu in" / "Mở chat" / "Mở đơn". Link và thao tác
 * chỉ có khi người xem mở được trang đích (UI-only — trang đích và BE kiểm lại).
 */
export function buildOrderProgressColumns(
  can: (code: PermissionCode) => boolean,
  onOpenSample?: (row: ProgressRow) => void,
): ColumnDef<ProgressRow>[] {
  const actionsOf = (row: ProgressRow): RowAction[] => [
    ...(row.latestSampleRound && onOpenSample
      ? [{ label: L.actions.viewSample, icon: Images, onSelect: () => onOpenSample(row) }]
      : []),
    ...(can(CHAT_PERMISSIONS.viewPage)
      ? [
          {
            label: L.actions.openChat,
            icon: MessageSquare,
            href: `${ADMIN_ROUTES.chat.list}?${new URLSearchParams({ customerId: row.customerId })}`,
          },
        ]
      : []),
    ...(can(ORDER_PERMISSIONS.viewPage)
      ? [
          {
            label: L.actions.openOrder,
            icon: ShoppingCart,
            href: ADMIN_ROUTES.orders.detail(row.orderId),
          },
        ]
      : []),
  ];
  return [
    {
      key: C.CUSTOMER,
      header: H.customer,
      // Text columns wrap (the cell default is one line): with real names the table fits 1160px at 1440 (dense)
      className: "min-w-28 whitespace-normal",
      cell: (row) => (
        <StackText
          main={row.customerName ?? row.customerCode ?? row.customerId}
          sub={row.customerCode}
        />
      ),
    },
    {
      key: C.ORDER,
      header: H.order,
      cell: (row) => (
        <div className="flex flex-col items-start gap-0.5">
          <PermittedLink
            permission={ORDER_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.orders.detail(row.orderId)}
            className={`${CELL.code} hover:underline`}
            plainClassName={CELL.ref}
          >
            {row.orderNumber}
          </PermittedLink>
          <StatusDot domain="order" status={orderStatusOf(row.orderStatus)} />
        </div>
      ),
    },
    {
      key: C.BATCH,
      header: H.batch,
      wrapHeader: true,
      // A window of two dates breaks after its dash: "07/01/2027 –" over "09/01/2027"
      className: "min-w-24 whitespace-normal",
      cell: (row) => <StackText main={L.batch(row.batchSeq)} sub={windowLabel(row)} />,
    },
    {
      key: C.BATCH_STATE,
      header: H.batchState,
      wrapHeader: true,
      className: "whitespace-normal",
      cell: (row) => (
        <span className="flex flex-wrap items-center gap-1.5 text-[0.8125rem]">
          {batchStateLabel(row.batchState)}
          {row.late && <Badge variant="destructive">{L.late}</Badge>}
        </span>
      ),
    },
    {
      key: C.WAREHOUSE,
      header: H.warehouse,
      className: "min-w-24 whitespace-normal",
      cell: (row) => (
        <span className={CELL.text}>{row.shippingWarehouseName ?? L.noWarehouse}</span>
      ),
    },
    {
      key: C.LINES,
      header: H.lines,
      wrapHeader: true,
      // A long SKU wraps after a hyphen only, its count stays on the SKU's last line
      className: "min-w-36 whitespace-normal",
      cell: (row) =>
        row.lines.length === 0 ? (
          <EmptyCell />
        ) : (
          <ul className="text-ink-secondary space-y-0.5 text-xs tabular-nums">
            {row.lines.map((line) => (
              <li key={line.orderLineId}>{L.lineHeld(line.sku, line.heldCartons, line.cartons)}</li>
            ))}
          </ul>
        ),
    },
    {
      key: C.PRODUCTION,
      header: H.production,
      className: "min-w-32 whitespace-normal",
      cell: (row) => <ProductionCell row={row} />,
    },
    {
      key: C.SAMPLE,
      header: H.sample,
      cell: (row) => <SampleCell row={row} onOpen={onOpenSample} />,
    },
    {
      key: C.ALERTS,
      header: H.alerts,
      // A flag's label may take two lines ("Cần lập đơn" / "sản xuất")
      className: "min-w-24 whitespace-normal [&_li>span]:whitespace-normal",
      cell: (row) => <DelayFlags flags={knownAlerts(row.alerts)} />,
    },
    {
      key: C.OWNER,
      header: H.owner,
      wrapHeader: true,
      className: "min-w-24 whitespace-normal",
      cell: (row) => <span className={CELL.text}>{row.salesOwnerName ?? L.noOwner}</span>,
    },
    rowActionsColumn((row) => ({
      label: L.actions.menu(row.orderNumber, row.batchSeq),
      actions: actionsOf(row),
    })),
  ];
}
