"use client";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { stockStatusDisplay } from "@/constants/inventory";
import { formatDateTime } from "@/lib/format/date";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { HiddenDuringCountBadge } from "@/components/shared/HiddenDuringCountBadge";
import { StatusDot } from "@/components/shared/StatusDot";
import { CELL } from "@/components/shared/column-helpers";

import { LOT_TRACE_LABELS } from "../labels";
import { holdStatusText, unitsText } from "../selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { LotBalance, LotHold, LotOrderLeg } from "../types";

const D = LOT_TRACE_LABELS.detail;
const LINK = `${CELL.code} hover:underline`;

/** Số đơn: link khi người xem mở được trang đơn (UI-only — trang đơn và BE kiểm lại). */
export function OrderLink({
  orderId,
  orderNumber,
}: {
  orderId?: string | null;
  orderNumber?: string | null;
}) {
  const label = orderNumber ?? orderId?.slice(0, 8) ?? "—";
  if (!orderId) return <span className={CELL.sku}>{label}</span>;
  return (
    <PermittedLink
      permission={ORDER_PERMISSIONS.viewPage}
      href={ADMIN_ROUTES.orders.detail(orderId)}
      className={LINK}
      plainClassName={CELL.sku}
    >
      {label}
    </PermittedLink>
  );
}

/** Số cái ở vị trí; vị trí đang kiểm kê: BE ẩn số → "Đang kiểm kê", không bao giờ hiện 0. */
function balanceQuantity(b: LotBalance, value: number | null | undefined) {
  return b.hiddenDuringCount ? (
    <HiddenDuringCountBadge />
  ) : (
    <span className={`${CELL.name} tabular-nums`}>{unitsText(value)}</span>
  );
}

/** BE `Balance(locationCode, status, onHand, held, hiddenDuringCount)` — kho là tiền tố của mã vị trí. */
const BALANCE_COLUMNS: ColumnDef<LotBalance>[] = [
  {
    key: "location",
    header: D.location,
    cell: (b) => <span className={CELL.sku}>{b.locationCode}</span>,
  },
  {
    key: "status",
    header: D.status,
    cell: (b) => <StatusDot domain="stock" status={stockStatusDisplay(b.status)} />,
  },
  {
    key: "onHand",
    header: D.locationOnHand,
    align: "right",
    cell: (b) => balanceQuantity(b, b.onHand),
  },
  {
    key: "held",
    header: D.heldHere,
    align: "right",
    cell: (b) => balanceQuantity(b, b.held),
  },
];

/** BE `Hold` — mọi lần giữ trên thùng của lô; trạng thái nói rõ còn giữ hay đã xong (không lẫn với "đang giữ"). */
const HOLD_COLUMNS: ColumnDef<LotHold>[] = [
  { key: "order", header: D.order, cell: (h) => <OrderLink {...h} /> },
  { key: "status", header: D.holdStatus, cell: (h) => holdStatusText(h.status) },
  {
    key: "location",
    header: D.location,
    cell: (h) => <span className={CELL.ref}>{h.locationCode}</span>,
  },
  {
    key: "quantity",
    header: D.quantity,
    align: "right",
    cell: (h) => <span className={`${CELL.name} tabular-nums`}>{unitsText(h.quantity)}</span>,
  },
  {
    key: "reservedAt",
    header: D.reservedAt,
    cell: (h) => <span className={CELL.date}>{formatDateTime(h.reservedAt)}</span>,
  },
];

/** "Đã lấy hàng" / "Đã trả lại kệ" — số lấy khỏi kệ cho đơn, không phải "khách đã nhận" (BE không có trạng thái giao). */
const ORDER_COLUMNS: ColumnDef<LotOrderLeg>[] = [
  { key: "order", header: D.order, cell: (o) => <OrderLink {...o} /> },
  {
    key: "picked",
    header: D.picked,
    align: "right",
    cell: (o) => <span className={`${CELL.name} tabular-nums`}>{unitsText(o.picked)}</span>,
  },
  {
    key: "putBack",
    header: D.putBack,
    align: "right",
    cell: (o) => <span className={`${CELL.name} tabular-nums`}>{unitsText(o.putBack)}</span>,
  },
  {
    key: "lastAt",
    header: D.lastAt,
    cell: (o) => <span className={CELL.date}>{formatDateTime(o.lastAt)}</span>,
  },
];

function Section<T>({
  title,
  description,
  rows,
  columns,
  empty,
  rowKey,
}: {
  title: string;
  description?: string;
  rows: T[];
  columns: ColumnDef<T>[];
  empty: string;
  rowKey: (row: T, index: number) => string;
}) {
  const keyed = rows.map((row, index) => ({ row, key: rowKey(row, index) }));
  return (
    <DetailPanel title={title} count={rows.length} description={description} flush>
      {rows.length === 0 ? (
        <p className="text-ink-tertiary p-4 text-[0.8125rem]">{empty}</p>
      ) : (
        <DataTable
          data={keyed}
          rowKey={(item) => item.key}
          columns={columns.map((column): ColumnDef<{ row: T; key: string }> => ({
            ...column,
            compare: undefined,
            rowSpan: undefined,
            cell: (item) => column.cell(item.row),
          }))}
        />
      )}
    </DetailPanel>
  );
}

export function LotBalancesSection({ balances }: { balances: LotBalance[] }) {
  return (
    <Section
      title={D.balances}
      rows={balances}
      columns={BALANCE_COLUMNS}
      empty={D.balancesEmpty}
      rowKey={(b, i) => `${b.locationCode}-${b.status}-${i}`}
    />
  );
}

export function LotHoldsSection({ holds }: { holds: LotHold[] }) {
  return (
    <Section
      title={D.holds}
      description={D.holdsNote}
      rows={holds}
      columns={HOLD_COLUMNS}
      empty={D.holdsEmpty}
      rowKey={(h) => h.reservationId}
    />
  );
}

export function LotOrdersSection({ orders }: { orders: LotOrderLeg[] }) {
  return (
    <Section
      title={D.orders}
      description={D.ordersNote}
      rows={orders}
      columns={ORDER_COLUMNS}
      empty={D.ordersEmpty}
      rowKey={(o) => o.orderId}
    />
  );
}
