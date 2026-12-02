import {
  enumLabel,
  INVENTORY_LABELS,
  STOCK_STATUS_FILTER_VALUES,
  STOCK_STATUSES,
  stockStatusDisplay,
} from "@/constants/inventory";

import { formatDateTime } from "@/lib/format/date";

import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import {
  ColumnFilterButton,
  HeaderMultiOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";
import { HiddenDuringCountBadge } from "@/components/shared/HiddenDuringCountBadge";
import { StatusDot } from "@/components/shared/StatusDot";

import { CartonFigure } from "./CartonFigure";
import { StockItemLpnCell } from "./StockItemLpns";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { WarehouseStockItem as Row } from "../types";
import type { StockItemFilters } from "./useStockItemFilters";

const L = INVENTORY_LABELS;
const F = L.stockItemsFilter;
const STATUS_OPTIONS = STOCK_STATUS_FILTER_VALUES.map((value) => ({
  value,
  label: enumLabel(L.stockStatusLabel, value),
}));

/**
 * Số lượng của dòng; đang kiểm kê mà người xem không có quyền duyệt → BE ẩn số: huy hiệu một lần ở cột tồn thực tế,
 * hai cột sau để trống.
 */
const quantity = (
  row: Row,
  pick: (row: Row) => [number | null | undefined, number | undefined],
  badge = false,
) => {
  if (row.hiddenDuringCount) return badge ? <HiddenDuringCountBadge /> : <EmptyCell />;
  const [cartons, units] = pick(row);
  return (
    <span className={CELL.number}>
      <CartonFigure cartons={cartons} units={units} />
    </span>
  );
};

/**
 * Cột "Tồn theo vị trí và lô": LPN đầu tiên (một dòng = một thùng, ADR-0011) khi người xem đọc được thùng, trạng thái tồn
 * bằng chữ tiếng Việt + chấm màu, lọc trên header vị trí / lô / trạng thái (BE) và LPN (trong trang đã tải).
 */
export function warehouseStockColumns(
  lpnOf: Map<string, string> | null,
  filters: StockItemFilters,
): ColumnDef<Row>[] {
  const { state } = filters;
  const columns: ColumnDef<Row>[] = [
    ...(lpnOf
      ? [
          {
            key: "lpn",
            header: L.stockItemsLpns,
            cell: (row: Row) => <StockItemLpnCell lpn={lpnOf.get(row.stockItemId)} />,
          },
        ]
      : []),
    {
      key: "location",
      header: L.location,
      cell: (row) => <span className={CELL.code}>{row.locationCode}</span>,
    },
    {
      key: "lot",
      header: L.lot,
      cell: (row) =>
        row.lotNumber ? <span className={CELL.code}>{row.lotNumber}</span> : <EmptyCell />,
    },
    {
      key: "status",
      header: L.status,
      cell: (row) =>
        row.status ? (
          <StatusDot
            domain="stock"
            status={stockStatusDisplay(row.status)}
            label={enumLabel(L.stockStatusLabel, row.status)}
          />
        ) : (
          <EmptyCell />
        ),
    },
    {
      key: "onHand",
      header: L.onHand,
      align: "right",
      cell: (row) => quantity(row, (r) => [r.onHandCartons, r.onHand], true),
    },
    {
      key: "reserved",
      header: L.reserved,
      align: "right",
      cell: (row) => quantity(row, (r) => [r.reservedCartons, r.reserved]),
    },
    {
      key: "available",
      header: L.available,
      align: "right",
      cell: (row) => quantity(row, (r) => [r.availableCartons, r.available]),
    },
    {
      key: "receivedAt",
      header: L.receivedAt,
      cell: (row) =>
        row.receivedAt ? (
          <span className={CELL.date}>{formatDateTime(row.receivedAt)}</span>
        ) : (
          <EmptyCell />
        ),
    },
  ];
  const text = (label: string, value: string, onChange: (value: string) => void) => (
    <ColumnFilterButton
      label={label}
      value={value}
      placeholder={F.placeholder(label)}
      onChange={onChange}
    />
  );
  return withHeaderFilters(columns, {
    lpn: text(L.stockItemsLpns, state.stockLpn, filters.setLpn),
    location: text(L.location, state.stockLocation, filters.setLocation),
    lot: text(L.lot, state.stockLot, filters.setLot),
    status: (
      <HeaderMultiOptionFilter
        label={L.status.toLocaleLowerCase("vi")}
        values={state.stockStatus}
        options={STATUS_OPTIONS}
        onToggle={(value) => {
          const status = STOCK_STATUSES.find((s) => s === value);
          if (status) filters.toggleStatus(status);
        }}
        onClear={filters.clearStatus}
        searchPlaceholder={F.statusSearch}
        emptyLabel={F.statusNone}
      />
    ),
  });
}
