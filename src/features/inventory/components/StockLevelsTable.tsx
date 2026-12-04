import { INVENTORY_LABELS } from "@/constants/inventory";

import { CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";

import { CartonFigure } from "./CartonFigure";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { StockLevel } from "../types";

// Every quantity is the backend's own figure (StockLevelResponse); none is derived from another.
// ADR-0011 (BE, issue #305): cartons first, the units under them.
const QUANTITIES = [
  ["onHand", "onHandCartons", INVENTORY_LABELS.onHand],
  ["available", "availableCartons", INVENTORY_LABELS.available],
  ["reserved", "reservedCartons", INVENTORY_LABELS.reserved],
  ["allocated", "allocatedCartons", INVENTORY_LABELS.allocated],
  ["atp", "atpCartons", INVENTORY_LABELS.atp],
] as const;

/** Tồn theo kho (BE trả đủ mọi kho trong phạm vi, không phân trang) — chỉ để xem; chọn kho ở bảng vị trí / lô bên dưới. */
export function StockLevelsTable({ levels }: { levels: readonly StockLevel[] }) {
  const columns: ColumnDef<StockLevel>[] = [
    {
      key: "warehouse",
      header: INVENTORY_LABELS.warehouse,
      cell: (level) => <span className={CELL.code}>{level.warehouseCode}</span>,
    },
    ...QUANTITIES.map(([key, cartonKey, label]): ColumnDef<StockLevel> => ({
      key,
      header: label,
      align: "right",
      cell: (level) => (
        <span className={CELL.number}>
          <CartonFigure cartons={level[cartonKey]} units={level[key]} />
        </span>
      ),
    })),
  ];
  return (
    <DataTable
      columns={columns}
      data={[...levels]}
      rowKey={(level) => level.warehouseCode}
      // BE trả đủ mọi kho, không phân trang: một trang chứa hết → không có chân "Dòng/trang"
      pageSize={Math.max(levels.length, 1)}
    />
  );
}
