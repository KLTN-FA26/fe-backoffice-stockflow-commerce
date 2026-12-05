import Link from "next/link";
import { Eye } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";

import { formatDateTime } from "@/lib/format/date";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { customerDebtHref } from "../../finance-selectors";

import { FullMoney, MONO } from "./finance-shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { VehicleCostRow } from "../../types";

const L = FINANCE_REPORT_LABELS.vehicleCosts;
const C = L.columns;

const resultLabel = (result: string): string =>
  Object.hasOwn(L.results, result) ? L.results[result as keyof typeof L.results] : L.unknownResult;

/** Cột chi trả thuê xe: chuyến (→ chuyến xe), bàn giao, xe · tài xế, đơn trên chuyến (→ đơn, khách), giá thuê, kết quả. */
export const VEHICLE_COST_COLUMNS: ColumnDef<VehicleCostRow>[] = [
  {
    key: "trip",
    header: C.trip,
    cell: (row) => (
      <Link
        href={ADMIN_ROUTES.loads.detail(row.loadId)}
        onClick={(event) => event.stopPropagation()}
        className={`${MONO} text-accent-text hover:underline`}
      >
        {row.code}
      </Link>
    ),
  },
  {
    key: "dispatchedAt",
    header: C.dispatchedAt,
    cell: (row) => (
      <span className="text-ink-secondary tabular-nums">{formatDateTime(row.dispatchedAt)}</span>
    ),
  },
  {
    key: "vehicle",
    header: C.vehicle,
    className: "min-w-44 whitespace-normal",
    cell: (row) => (
      <span className="flex flex-col">
        <span className={MONO}>{row.vehiclePlate ?? "—"}</span>
        <span className="text-ink-secondary text-xs">{row.driverName ?? "—"}</span>
      </span>
    ),
  },
  {
    key: "orders",
    header: C.orders,
    className: "min-w-48 whitespace-normal",
    cell: (row) => (
      <span className="flex flex-col gap-0.5">
        {row.orders.map((order) => (
          <span key={order.orderId} className="flex flex-wrap items-center gap-x-2">
            <Link
              href={ADMIN_ROUTES.orders.detail(order.orderId)}
              onClick={(event) => event.stopPropagation()}
              className={`${MONO} text-accent-text hover:underline`}
            >
              {order.orderNumber ?? "—"}
            </Link>
            {order.customerId && (
              <Link
                href={customerDebtHref(order.customerId)}
                onClick={(event) => event.stopPropagation()}
                className="text-ink-secondary text-xs hover:underline"
              >
                {order.customerName}
              </Link>
            )}
          </span>
        ))}
      </span>
    ),
  },
  {
    key: "price",
    header: C.price,
    align: "right",
    cell: (row) => <FullMoney amount={row.price} />,
  },
  { key: "result", header: C.result, cell: (row) => resultLabel(row.result) },
  rowActionsColumn<VehicleCostRow>((row) => ({
    label: L.rowActions(row.code),
    actions: [{ label: L.view, icon: Eye, href: ADMIN_ROUTES.loads.detail(row.loadId) }],
  })),
];
