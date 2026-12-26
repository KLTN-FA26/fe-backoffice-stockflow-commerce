"use client";

import { Eye, MessageSquare, ShoppingCart } from "lucide-react";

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
import { knownAlerts, orderStatusOf, windowLabel } from "@/features/order-progress/selectors";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { DelayFlags } from "@/components/backoffice/DelayFlags";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CodeText } from "@/components/shared/CodeText";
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
export const productionStatusLabel = (status: string) =>
  PRODUCTION_ORDER_STATUS_LABELS[status as keyof typeof PRODUCTION_ORDER_STATUS_LABELS] ?? status;

/** Đơn sản xuất của đợt: mã (link chỉ khi mở được trang — `production-orders:VIEW_PAGE`) và trạng thái; ngày, số đã nhận ở ngăn chi tiết. */
function ProductionCell({ row }: { row: ProgressRow }) {
  const po = row.productionOrder;
  if (!po) return <span className={CELL.text}>{L.noProduction}</span>;
  return (
    <div className="flex flex-col items-start gap-0.5">
      <PermittedLink
        permission={PRODUCTION_ORDER_PERMISSIONS.viewPage}
        href={ADMIN_ROUTES.productionOrders.detail(po.id)}
        className={`${CELL.code} whitespace-nowrap hover:underline`}
        plainClassName={`${CELL.ref} whitespace-nowrap`}
      >
        {po.code}
      </PermittedLink>
      <span className={CELL.sub}>{productionStatusLabel(po.status)}</span>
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
          <span className={CELL.name}>{L.sampleRound(waiting.roundNo)}</span>
          <span className={`${CELL.sub} tabular-nums`}>
            {L.sampleCounted(waiting.countedRounds, waiting.freeRounds)}
          </span>
          {waiting.freeRoundsExceeded && <Badge variant="destructive">{L.sampleExceeded}</Badge>}
        </>
      ) : (
        latest && (
          <span className={CELL.name}>
            {L.latestRound(latest.roundNo, L.sampleStates[latest.state])}
          </span>
        )
      )}
      {latest && onOpen && (
        <button
          type="button"
          className="text-accent-text font-medium hover:underline"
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
 * thùng đã giữ / cần, đơn sản xuất, vòng mẫu, cảnh báo, Sale phụ trách, thao tác "Xem chi tiết" / "Mở chat" / "Mở đơn". Link và thao tác
 * chỉ có khi người xem mở được trang đích (UI-only — trang đích và BE kiểm lại). Under the customer stands whom to ask
 * about a late batch, the Sale; with the "Sale phụ trách" column on, the customer's code stands there instead.
 */
export function buildOrderProgressColumns(
  can: (code: PermissionCode) => boolean,
  onOpenDetail?: (row: ProgressRow) => void,
  { ownerColumn = false }: { ownerColumn?: boolean } = {},
): ColumnDef<ProgressRow>[] {
  const actionsOf = (row: ProgressRow): RowAction[] => [
    ...((row.productionOrder || row.latestSampleRound) && onOpenDetail
      ? [{ label: L.actions.viewDetail, icon: Eye, onSelect: () => onOpenDetail(row) }]
      : []),
    ...(can(CHAT_PERMISSIONS.viewPage)
      ? [
          {
            label: L.actions.openChat,
            icon: MessageSquare,
            href: ADMIN_ROUTES.chat.ofCustomer(row.customerId),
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
          main={
            <CustomerName
              id={row.customerId}
              name={row.customerName}
              code={row.customerCode}
              className={CELL.name}
            />
          }
          sub={ownerColumn ? row.customerCode : (row.salesOwnerName ?? L.noOwner)}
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
      className: "min-w-24 whitespace-normal",
      cell: (row) => (
        <span className={`${CELL.text} flex flex-wrap items-center gap-1.5`}>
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
              <li key={line.orderLineId}>
                <CodeText>{L.lineHeld(line.sku, line.heldCartons, line.cartons)}</CodeText>
              </li>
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
      className: "min-w-24 whitespace-normal",
      cell: (row) => <SampleCell row={row} onOpen={onOpenDetail} />,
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
