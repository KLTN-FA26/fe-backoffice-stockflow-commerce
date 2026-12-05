"use client";

import Link from "next/link";

import { ADMIN_ROUTES, LOAD_COLUMNS, UI_LABELS } from "@/constants";
import {
  CELL,
  EmptyCell,
  dateCell,
  numberCell,
  stackCell,
  statusCell,
  viewColumn,
} from "@/components/shared/column-helpers";

import { LoadOrdersCell } from "./LoadOrdersCell";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { LoadRow } from "@/features/shipping/types";

const C = LOAD_COLUMNS;
const L = UI_LABELS.shipping;

/** Cột bảng chuyến xe: mã chuyến, kế hoạch / xe, đơn hàng, bên vận chuyển, mã vận đơn (BR-23), biển số / tài xế, tiến độ quét, trạng thái. */
export function buildLoadColumns(open: (row: LoadRow) => void): ColumnDef<LoadRow>[] {
  return [
    {
      key: C.CODE,
      header: "Mã chuyến",
      cell: (row) => (
        <Link
          href={ADMIN_ROUTES.loads.detail(row.loadId)}
          className={`${CELL.code} hover:underline`}
          onClick={(event) => event.stopPropagation()}
        >
          {row.code}
        </Link>
      ),
    },
    // Chuyến nguyên xe: mã kế hoạch (liên kết sang chi tiết kế hoạch) + số xe
    stackCell<LoadRow>(
      C.PLAN,
      L.ftl.planColumn,
      (row) =>
        row.loadPlanId && row.loadPlanCode ? (
          <Link
            href={ADMIN_ROUTES.loadPlans.detail(row.loadPlanId)}
            className="hover:underline"
            onClick={(event) => event.stopPropagation()}
          >
            {row.loadPlanCode}
          </Link>
        ) : (
          row.loadPlanCode
        ),
      (row) => (row.vehicleSeq != null ? `${L.ftl.vehicleSeq} ${row.vehicleSeq}` : null),
      { mono: true },
    ),
    // Đơn trên chuyến (BE `orders`, LOAD-ORDER-0303): số đơn liên kết sang chi tiết đơn khi có quyền
    {
      key: C.ORDERS,
      header: L.loads.ordersColumn,
      cell: (row) => <LoadOrdersCell orders={row.orders} />,
    },
    {
      key: C.WAYBILL,
      header: L.loads.waybillColumn,
      cell: (row) =>
        row.waybillNo ? <span className={CELL.ref}>{row.waybillNo}</span> : <EmptyCell />,
    },
    // Ô hai dòng: biển số (mono) + tài xế
    stackCell<LoadRow>(
      C.VEHICLE,
      L.field.vehiclePlate,
      (row) => row.vehiclePlate,
      (row) => row.driverName,
      { mono: true },
    ),
    numberCell<LoadRow>(C.SHIPMENTS, L.load.shipmentCount, (row) => row.shipmentCount),
    // Số kiện của xe theo kế hoạch (không phải kiện đã quét: không còn ai quét kiện lên xe)
    numberCell<LoadRow>(C.PROGRESS, L.loads.packagesColumn, (row) => row.expectedPackageCount),
    statusCell<LoadRow>(C.STATUS, "Trạng thái", (row) => row.status, "shipment", {
      withIcon: true,
    }),
    dateCell<LoadRow>(C.DISPATCHED_AT, L.load.dispatchedAt, (row) => row.dispatchedAt, {
      withTime: true,
    }),
    {
      ...viewColumn<LoadRow>((row) => ({
        label: `${L.loads.openRow} ${row.code}`,
        onOpen: () => open(row),
      })),
      key: C.ACTIONS,
    },
  ];
}
