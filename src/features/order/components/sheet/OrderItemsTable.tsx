import { ORDER_DOCUMENT_LABELS as D } from "@/constants/labels-order-document";

import { feePlaces } from "@/lib/domain/fee-places";

import { DOC_GROUP_CLASS, DocumentTable } from "@/components/shared/DocumentTable";

import { OrderFeeRow } from "./OrderFeeRow";
import { OrderGoodsRow } from "./OrderGoodsRow";

import type { ReactNode } from "react";
import type { DocumentTableColumn } from "@/components/shared/DocumentTable";
import type { LineHeld } from "../../flow-selectors";
import type { Order, OrderLine } from "../../types";

/** Which of the columns this order has something for: a column of dashes is left out. */
export interface OrderTableColumns {
  /** The BE sends no amount to whoever may not see prices (warehouse, coordinator). */
  priced: boolean;
  held: boolean;
  delivered: boolean;
}

/** The amounts stay at the right, over the totals; where the goods stand comes beside how many there are. */
const columnsOf = ({
  priced,
  held,
  delivered,
}: OrderTableColumns): readonly DocumentTableColumn[] => [
  { key: "no", label: D.columns.no, width: "w-11" },
  { key: "item", label: priced ? D.columns.item : D.lines.goods },
  { key: "quantity", label: D.columns.quantity, width: "w-32", align: "right" },
  ...(held ? [{ key: "held", label: D.lines.held, width: "w-32", align: "right" as const }] : []),
  ...(delivered
    ? [{ key: "delivered", label: D.lines.delivered, width: "w-36", align: "right" as const }]
    : []),
  ...(priced
    ? [
        { key: "price", label: D.columns.price, width: "w-36", align: "right" as const },
        { key: "amount", label: D.columns.amount, width: "w-40", align: "right" as const },
      ]
    : []),
];

/**
 * Goods and fees of an order in ONE table, each product with its fees right under it, in the quote's columns (owner
 * 30/12/2026): what the customer accepted reads the same after it became an order. Beside the quantity, once there is
 * any: the cartons held at the warehouse (L9) and what has been delivered.
 */
export function OrderItemsTable({
  order,
  held,
  renderProduction,
}: {
  order: Order;
  /** Cartons held / needed per line, over all delivery batches; absent when the schedule cannot be read. */
  held?: ReadonlyMap<string, LineHeld>;
  /** The production orders of a printed line, under the product. */
  renderProduction?: (line: OrderLine) => ReactNode;
}) {
  const { lines, fees, currency } = order;
  const hasShipments = order.shipments.length > 0;
  const columns: OrderTableColumns = {
    priced:
      order.totalAmount !== null ||
      lines.some((line) => line.cartonPrice != null || line.unitPrice !== null),
    held: lines.some((line) => held?.has(line.lineId)),
    delivered: hasShipments || lines.some((line) => (line.cancelledQuantity ?? 0) > 0),
  };
  const { ofLine, rest } = feePlaces(lines, columns.priced ? fees : []);
  const feeRows = (indexes: readonly number[], named = false) =>
    indexes.flatMap((index) => {
      const fee = fees[index];
      return fee
        ? [
            <OrderFeeRow
              key={index}
              fee={fee}
              currency={currency}
              columns={columns}
              named={named}
            />,
          ]
        : [];
    });
  return (
    <DocumentTable
      caption={D.lines.caption}
      columns={columnsOf(columns)}
      minWidth={columns.held || columns.delivered ? "min-w-[60rem]" : "min-w-[44rem]"}
    >
      {lines.map((line, index) => (
        <tbody key={line.lineId} className={DOC_GROUP_CLASS}>
          <OrderGoodsRow
            line={line}
            no={index + 1}
            currency={currency}
            columns={columns}
            held={held?.get(line.lineId)}
            hasShipments={hasShipments}
            production={line.isCustom && renderProduction?.(line)}
          />
          {feeRows(ofLine.get(index) ?? [])}
        </tbody>
      ))}
      {rest.length > 0 && <tbody className={DOC_GROUP_CLASS}>{feeRows(rest, true)}</tbody>}
    </DocumentTable>
  );
}
