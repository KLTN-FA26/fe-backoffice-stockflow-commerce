import { ORDER_LINE_TABLE_LABELS as L } from "@/constants";
import { formatMoney } from "@/lib/format";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { OrderLine } from "../types";

/** Giá một thùng (BE `cartonPrice`, F3) khi có, không thì giá một cái — luôn kèm đơn vị. */
function priceCell(line: OrderLine, currency: string) {
  if (line.cartonPrice != null)
    return (
      <span className={CELL.number}>
        {formatMoney(line.cartonPrice, currency)}
        <span className={CELL.sub}>{L.perCarton}</span>
      </span>
    );
  if (line.unitPrice === null) return <EmptyCell />;
  return (
    <span className={CELL.number}>
      {formatMoney(line.unitPrice, currency)}
      <span className={CELL.sub}>{L.perUnit}</span>
    </span>
  );
}

/**
 * "Đơn giá" và "Thành tiền" của dòng hàng. BE không gửi giá cho vai trò không được xem tiền (Kho, Điều phối): khi không
 * dòng nào có giá thì bỏ hẳn hai cột, không để một cột toàn dấu gạch.
 */
export function linePriceColumns(
  lines: readonly OrderLine[],
  currency: string,
): ColumnDef<OrderLine>[] {
  const priced = lines.some(
    (line) => line.cartonPrice != null || line.unitPrice !== null || line.lineTotal !== null,
  );
  if (!priced) return [];
  return [
    { key: "price", header: L.price, align: "right", cell: (line) => priceCell(line, currency) },
    {
      key: "total",
      header: L.lineTotal,
      align: "right",
      cell: (line) =>
        line.lineTotal === null ? (
          <EmptyCell />
        ) : (
          <span className={CELL.number}>{formatMoney(line.lineTotal, currency)}</span>
        ),
    },
  ];
}
