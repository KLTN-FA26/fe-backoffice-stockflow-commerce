import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { SHIPMENT_PERMISSIONS } from "@/constants/permissions";

import { formatDateTime } from "@/lib/format/date";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CELL } from "@/components/shared/column-helpers";

import { FullMoney, MONO } from "./finance-shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { VehicleCostRow } from "../../types";

const L = FINANCE_REPORT_LABELS.vehicleCosts;
const C = L.columns;

const resultLabel = (result: string): string =>
  Object.hasOwn(L.results, result) ? L.results[result as keyof typeof L.results] : L.unknownResult;

/** Cột chi thuê xe: chuyến (→ chuyến xe), bàn giao, xe · tài xế, đơn trên chuyến (→ đơn, khách), giá thuê, kết quả. */
export const VEHICLE_COST_COLUMNS: ColumnDef<VehicleCostRow>[] = [
  {
    key: "trip",
    header: C.trip,
    cell: (row) => (
      <PermittedLink
        permission={SHIPMENT_PERMISSIONS.viewPage}
        href={ADMIN_ROUTES.loads.detail(row.loadId)}
        onClick={(event) => event.stopPropagation()}
        className={`${CELL.code} hover:underline`}
        plainClassName={CELL.ref}
      >
        {row.code}
      </PermittedLink>
    ),
  },
  {
    key: "dispatchedAt",
    header: C.dispatchedAt,
    cell: (row) => <span className={CELL.date}>{formatDateTime(row.dispatchedAt)}</span>,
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
            <PermittedLink
              permission={ORDER_PERMISSIONS.viewPage}
              href={ADMIN_ROUTES.orders.detail(order.orderId)}
              onClick={(event) => event.stopPropagation()}
              className={`${CELL.code} hover:underline`}
              plainClassName={CELL.ref}
            >
              {order.orderNumber ?? "—"}
            </PermittedLink>
            {order.customerId && (
              <CustomerName id={order.customerId} name={order.customerName} className="text-xs" />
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
    cell: (row) =>
      row.price == null ? (
        <span className="text-ink-tertiary">{L.noPrice}</span>
      ) : (
        <FullMoney amount={row.price} />
      ),
  },
  { key: "result", header: C.result, cell: (row) => resultLabel(row.result) },
];
