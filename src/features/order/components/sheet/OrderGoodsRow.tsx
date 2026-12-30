import { ORDER_DOCUMENT_LABELS as D } from "@/constants/labels-order-document";

import { formatMoney, formatNumber } from "@/lib/format";

import { LinePrintFacts } from "@/components/backoffice/LinePrintFacts";
import { DOC_CELL } from "@/components/shared/DocumentTable";

import type { ReactNode } from "react";
import type { LineHeld } from "../../flow-selectors";
import type { Order, OrderLine } from "../../types";
import type { OrderTableColumns } from "./OrderItemsTable";

const NUMBER = `${DOC_CELL.td} ${DOC_CELL.number}`;
const DASH = <span className={DOC_CELL.empty}>—</span>;

/** What the line is about: its design (else the SKU), its code and packing, how it is printed, who is making it. */
function ItemCell({ line, production }: { line: OrderLine; production: ReactNode }) {
  const packing = line.unitsPerCarton != null ? D.packing(formatNumber(line.unitsPerCarton)) : null;
  return (
    <td className={DOC_CELL.td}>
      <span className={DOC_CELL.name}>{line.designName ?? line.sku}</span>
      {(line.designName || packing) && (
        <span className={DOC_CELL.sub}>
          {line.designName && <span className={DOC_CELL.code}>{line.sku}</span>}
          {line.designName && packing && " · "}
          {packing && <span className="whitespace-nowrap">{packing}</span>}
        </span>
      )}
      {line.print ? (
        <LinePrintFacts print={line.print} />
      ) : (
        // docs 14 BR-02: an approved design without its print facts still says that the line is printed
        line.isCustom && <span className={DOC_CELL.sub}>{D.lines.printed}</span>
      )}
      {production}
    </td>
  );
}

/**
 * One carton's price (F3) with the price of one piece under it. An order without a price of its own per carton has the
 * piece price times the packing, as its quote does (`line-figures`); goods not counted in cartons say "/cái".
 */
function PriceCell({ line, currency }: { line: OrderLine; currency: string }) {
  const unit = line.unitPrice === null ? null : formatMoney(line.unitPrice, currency);
  const carton =
    line.cartonPrice ??
    (line.cartons != null && line.unitPrice !== null && line.unitsPerCarton
      ? line.unitPrice * line.unitsPerCarton
      : null);
  if (carton === null) return <td className={NUMBER}>{unit ? D.perUnit(unit) : DASH}</td>;
  return (
    <td className={NUMBER}>
      {formatMoney(carton, currency)}
      {unit && <span className={DOC_CELL.sub}>{D.perUnit(unit)}</span>}
    </td>
  );
}

/** Pieces delivered, and those closed out and never delivered; a number the BE does not send is not shown as 0. */
function DeliveredCell({ line, hasShipments }: { line: OrderLine; hasShipments: boolean }) {
  const closed = line.cancelledQuantity ?? 0;
  const delivered = hasShipments ? line.deliveredQuantity : null;
  return (
    <td className={NUMBER}>
      {delivered != null ? D.units(formatNumber(delivered)) : closed === 0 && DASH}
      {closed > 0 && <span className={DOC_CELL.sub}>{D.lines.closed(formatNumber(closed))}</span>}
    </td>
  );
}

/** The goods of one line of the order, read only: what, how many, where they stand, at what price. */
export function OrderGoodsRow({
  line,
  no,
  currency,
  columns,
  held,
  hasShipments,
  production,
}: {
  line: OrderLine;
  no: number;
  currency: Order["currency"];
  columns: OrderTableColumns;
  held: LineHeld | undefined;
  hasShipments: boolean;
  production: ReactNode;
}) {
  const units = D.units(formatNumber(line.quantity));
  return (
    <tr>
      <td className={`${DOC_CELL.td} text-ink-secondary tabular-nums`}>{no}</td>
      <ItemCell line={line} production={production} />
      <td className={NUMBER}>
        {line.cartons != null ? D.cartons(formatNumber(line.cartons)) : units}
        {line.cartons != null && <span className={DOC_CELL.sub}>{units}</span>}
      </td>
      {columns.held && (
        <td className={NUMBER}>
          {held ? D.lines.heldOf(formatNumber(held.held), formatNumber(held.cartons)) : DASH}
        </td>
      )}
      {columns.delivered && <DeliveredCell line={line} hasShipments={hasShipments} />}
      {columns.priced && (
        <>
          <PriceCell line={line} currency={currency} />
          <td className={`${NUMBER} font-medium`}>
            {line.lineTotal === null ? DASH : formatMoney(line.lineTotal, currency)}
          </td>
        </>
      )}
    </tr>
  );
}
