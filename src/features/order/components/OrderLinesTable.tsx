"use client";

import { Palette } from "lucide-react";

import { ORDER_LINE_TABLE_LABELS as L } from "@/constants";
import { formatMoney, formatNumber } from "@/lib/format";
import { LinePrintFacts } from "@/components/backoffice/LinePrintFacts";
import { CELL, EmptyCell, StackText } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";

import type { ReactNode } from "react";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { LineHeld } from "../flow-selectors";
import type { Order, OrderLine } from "../types";

interface OrderLinesTableProps {
  lines: readonly OrderLine[];
  currency: Order["currency"];
  /** Thùng đã giữ / cần theo dòng, cộng qua các đợt giao (`heldByLine`); vắng khi không đọc được lịch giao. */
  held?: ReadonlyMap<string, LineHeld>;
  /** Đơn đã có lô giao — cột "Đã giao" đọc số BE thay vì "—". */
  hasShipments: boolean;
  /** Ô "Đơn SX" của dòng in (đơn sản xuất của dòng hoặc lối lập). */
  renderProduction?: (line: OrderLine) => ReactNode;
}

const number = (value: number | null | undefined) =>
  value === null || value === undefined ? (
    <EmptyCell />
  ) : (
    <span className={CELL.number}>{formatNumber(value)}</span>
  );

/** Giá một thùng (BE `cartonPrice`, F3) khi có, không thì giá một cái — luôn kèm đơn vị. Ẩn giá (Kho, Điều phối) → "—". */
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

/** Đã giao (cái) + phần đã đóng không giao — số BE không gửi KHÔNG hiện thành 0. */
function deliveredCell(line: OrderLine, hasShipments: boolean) {
  const closed = line.cancelledQuantity ?? 0;
  const delivered = hasShipments ? line.deliveredQuantity : null;
  if (delivered === null && closed === 0) return <EmptyCell />;
  return (
    <StackText
      main={delivered === null ? null : formatNumber(delivered)}
      sub={closed > 0 ? L.closed(closed) : undefined}
    />
  );
}

/**
 * Dòng hàng của đơn dạng bảng có giá (GIAO-DIEN §4.2, backoffice-erp-ui B14: bảng không lồng trong card). "Đã giữ" là số
 * thùng giữ ở kho xuất qua các đợt (L9 — thay nhãn "Hàng sẵn" gây hiểu nhầm "có hàng sẵn trong kho"); "Loại" chỉ đánh dấu
 * dòng in theo thiết kế đã duyệt (docs 14 BR-02, `designSnapshotId`).
 */
export function OrderLinesTable({
  lines,
  currency,
  held,
  hasShipments,
  renderProduction,
}: OrderLinesTableProps) {
  const columns: ColumnDef<OrderLine>[] = [
    {
      key: "sku",
      header: L.sku,
      // The design name and print facts wrap under the code; only the code itself stays on one line
      className: "min-w-48 whitespace-normal",
      cell: (line) => (
        <>
          <StackText
            main={<span className="whitespace-nowrap">{line.sku}</span>}
            sub={line.designName}
            mono
          />
          <LinePrintFacts print={line.print} />
        </>
      ),
    },
    {
      key: "kind",
      header: L.kind,
      cell: (line) =>
        line.isCustom ? (
          <span className={`${CELL.text} inline-flex items-center gap-1 whitespace-nowrap`}>
            <Palette className="text-special size-3.5" aria-hidden="true" />
            {L.printed}
          </span>
        ) : (
          <EmptyCell />
        ),
    },
    { key: "cartons", header: L.cartons, align: "right", cell: (line) => number(line.cartons) },
    { key: "units", header: L.units, align: "right", cell: (line) => number(line.quantity) },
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
    {
      key: "held",
      header: L.held,
      align: "right",
      cell: (line) => {
        const entry = held?.get(line.lineId);
        return entry ? (
          <span className={CELL.number}>{`${entry.held}/${entry.cartons}`}</span>
        ) : (
          <EmptyCell />
        );
      },
    },
    {
      key: "delivered",
      header: L.delivered,
      align: "right",
      cell: (line) => deliveredCell(line, hasShipments),
    },
  ];
  if (renderProduction && lines.some((line) => line.isCustom))
    columns.push({
      key: "production",
      header: L.production,
      // Code, status and received count wrap onto their own lines rather than push the table past 1160px at 1440
      className: "min-w-40 whitespace-normal",
      cell: (line) => (line.isCustom ? renderProduction(line) : <EmptyCell />),
    });
  return (
    <DetailSection title={`${L.title} (${lines.length})`} bare>
      <DataTable
        columns={columns}
        data={[...lines]}
        rowKey={(line) => line.lineId}
        caption={L.caption}
      />
    </DetailSection>
  );
}
