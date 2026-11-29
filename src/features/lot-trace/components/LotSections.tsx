"use client";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { HiddenDuringCountBadge } from "@/components/shared/HiddenDuringCountBadge";

import { LOT_TRACE_LABELS } from "../labels";
import { unitsText } from "../selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { LotBalance, LotHold, LotOrderLeg } from "../types";

const D = LOT_TRACE_LABELS.detail;
const NUM = "tabular-nums whitespace-nowrap";
const LINK = "text-accent-text font-mono hover:underline";

/** Số đơn: link khi người xem mở được trang đơn (UI-only — trang đơn và BE kiểm lại). */
function OrderLink({
  orderId,
  orderNumber,
}: {
  orderId?: string | null;
  orderNumber?: string | null;
}) {
  const label = orderNumber ?? orderId?.slice(0, 8) ?? "—";
  if (!orderId) return <span className="font-mono">{label}</span>;
  return (
    <PermittedLink
      permission={ORDER_PERMISSIONS.viewPage}
      href={ADMIN_ROUTES.orders.detail(orderId)}
      className={LINK}
      plainClassName="font-mono"
    >
      {label}
    </PermittedLink>
  );
}

const BALANCE_COLUMNS: ColumnDef<LotBalance>[] = [
  {
    key: "warehouse",
    header: LOT_TRACE_LABELS.columns.warehouse,
    cell: (b) => b.warehouseName ?? "—",
  },
  {
    key: "location",
    header: D.location,
    cell: (b) => <span className="font-mono">{b.locationCode ?? "—"}</span>,
  },
  {
    key: "quantity",
    header: D.quantity,
    align: "right",
    // Vị trí đang kiểm kê: BE ẩn số lượng → "Đang kiểm kê", không bao giờ hiện 0
    cell: (b) =>
      b.hiddenDuringCount ? (
        <HiddenDuringCountBadge />
      ) : (
        <span className={NUM}>{unitsText(b.quantity)}</span>
      ),
  },
];

const HOLD_COLUMNS: ColumnDef<LotHold>[] = [
  { key: "order", header: D.order, cell: (h) => <OrderLink {...h} /> },
  {
    key: "warehouse",
    header: LOT_TRACE_LABELS.columns.warehouse,
    cell: (h) => h.warehouseName ?? "—",
  },
  {
    key: "quantity",
    header: D.quantity,
    align: "right",
    cell: (h) => <span className={NUM}>{unitsText(h.quantity)}</span>,
  },
];

/** "Đã lấy hàng" / "Đã trả lại kệ" — số lấy khỏi kệ cho đơn, không phải "khách đã nhận" (BE không có trạng thái giao). */
const ORDER_COLUMNS: ColumnDef<LotOrderLeg>[] = [
  { key: "order", header: D.order, cell: (o) => <OrderLink {...o} /> },
  {
    key: "picked",
    header: D.picked,
    align: "right",
    cell: (o) => <span className={NUM}>{unitsText(o.picked)}</span>,
  },
  {
    key: "putBack",
    header: D.putBack,
    align: "right",
    cell: (o) => <span className={NUM}>{unitsText(o.putBack)}</span>,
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
      rowKey={(b, i) => `${b.warehouseId ?? ""}-${b.locationCode ?? ""}-${i}`}
    />
  );
}

export function LotHoldsSection({ holds }: { holds: LotHold[] }) {
  return (
    <Section
      title={D.holds}
      rows={holds}
      columns={HOLD_COLUMNS}
      empty={D.holdsEmpty}
      rowKey={(h, i) => `${h.orderId ?? ""}-${i}`}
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
      rowKey={(o, i) => `${o.orderId ?? ""}-${i}`}
    />
  );
}
