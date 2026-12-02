import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { enumLabel, INVENTORY_LABELS, RESERVATION_STATUSES } from "@/constants/inventory";

import { formatDateTime } from "@/lib/format/date";

import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import {
  ColumnFilterButton,
  HeaderMultiOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";

import { CartonFigure } from "./CartonFigure";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { StockReservation } from "../types";
import type { ReservationFilters } from "./useReservationFilters";

const L = INVENTORY_LABELS;
const F = L.stockItemsFilter;
const STATUS_OPTIONS = RESERVATION_STATUSES.map((value) => ({
  value,
  label: enumLabel(L.reservationStatusLabel, value),
}));
const time = (value?: string | null) =>
  value ? <span className={CELL.date}>{formatDateTime(value)}</span> : <EmptyCell />;
const code = (value?: string | null) =>
  value ? <span className={CELL.code}>{value}</span> : <EmptyCell />;
const text = (value: string) => <span className={CELL.text}>{value}</span>;

const COLUMNS: ColumnDef<StockReservation>[] = [
  {
    key: "order",
    header: L.order,
    // Issue #286: số đơn chụp lúc giữ; giữ chỗ cũ chưa có số → "—" (không bao giờ hiện id thô)
    cell: (hold) =>
      hold.orderNumber ? (
        <Link
          href={ADMIN_ROUTES.orders.detail(hold.orderId)}
          className={`${CELL.code} hover:underline`}
        >
          {hold.orderNumber}
        </Link>
      ) : (
        <EmptyCell />
      ),
  },
  { key: "location", header: L.location, cell: (hold) => code(hold.locationCode) },
  { key: "lot", header: L.lot, cell: (hold) => code(hold.lotNumber) },
  {
    key: "quantity",
    header: L.quantity,
    align: "right",
    cell: (hold) => (
      <span className={CELL.number}>
        <CartonFigure cartons={hold.cartons} units={hold.quantity} />
      </span>
    ),
  },
  {
    key: "status",
    header: L.status,
    cell: (hold) => text(enumLabel(L.reservationStatusLabel, hold.status)),
  },
  { key: "reservedAt", header: L.reservedAt, cell: (hold) => time(hold.reservedAt) },
  {
    key: "releaseReason",
    header: L.releaseReason,
    cell: (hold) =>
      hold.releaseReason ? (
        text(enumLabel(L.releaseReasonLabel, hold.releaseReason))
      ) : (
        <EmptyCell />
      ),
  },
  { key: "closedAt", header: L.closedAt, cell: (hold) => time(hold.closedAt) },
];

/**
 * Cột bảng giữ chỗ + lọc trên header (backoffice-erp-ui A5): trạng thái gửi BE; số đơn / vị trí / lô lọc trang đang xem.
 * Enum BE hiện chữ tiếng Việt (giá trị lạ hiện nguyên văn).
 */
export function reservationColumns(filters: ReservationFilters): ColumnDef<StockReservation>[] {
  const { state } = filters;
  const search = (label: string, value: string, onChange: (value: string) => void) => (
    <ColumnFilterButton
      label={label}
      value={value}
      placeholder={F.placeholder(label)}
      onChange={onChange}
    />
  );
  return withHeaderFilters(COLUMNS, {
    order: search(L.order, state.holdOrder, filters.setOrder),
    location: search(L.location, state.holdLocation, filters.setLocation),
    lot: search(L.lot, state.holdLot, filters.setLot),
    status: (
      <HeaderMultiOptionFilter
        label={L.status.toLocaleLowerCase("vi")}
        values={state.holdStatus}
        options={STATUS_OPTIONS}
        onToggle={(value) => {
          const status = RESERVATION_STATUSES.find((s) => s === value);
          if (status) filters.toggleStatus(status);
        }}
        onClear={filters.clearStatus}
        searchPlaceholder={F.statusSearch}
        emptyLabel={F.statusNone}
      />
    ),
  });
}
