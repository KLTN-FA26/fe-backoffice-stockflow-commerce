import { ORDER_FINANCE_LABELS } from "@/constants";
import { ORDER_DOCUMENT_LABELS as D } from "@/constants/labels-order-document";

import { formatMoney, formatNumber } from "@/lib/format";

import { DOC_CELL } from "@/components/shared/DocumentTable";

import type { Order } from "../../types";
import type { OrderTableColumns } from "./OrderItemsTable";

const NUMBER = `${DOC_CELL.td} ${DOC_CELL.number}`;

/**
 * One fee of the order, under the product it is charged for, as on the quote: a surcharge as cartons × amount per carton
 * with the reason the customer reads (pricing round 2), any other fee as one item. A kind the BE adds later is "Phí khác".
 */
export function OrderFeeRow({
  fee,
  currency,
  columns,
  named = false,
}: {
  fee: Order["fees"][number];
  currency: Order["currency"];
  columns: OrderTableColumns;
  /** The fee stands apart from its product: it names the SKU. */
  named?: boolean;
}) {
  const surcharge =
    fee.kind === "CARTON_SURCHARGE" && fee.cartonSurchargePerCarton != null && fee.cartons != null
      ? { perCarton: fee.cartonSurchargePerCarton, cartons: fee.cartons }
      : null;
  return (
    <tr>
      <td className={DOC_CELL.td} />
      <th scope="row" className={`${DOC_CELL.td} text-ink-primary text-left font-normal`}>
        {ORDER_FINANCE_LABELS.feeKinds[fee.kind]}
        {named && fee.sku && <span className={`${DOC_CELL.sub} ${DOC_CELL.code}`}>{fee.sku}</span>}
        {fee.cartonSurchargeReason && (
          <span className={`${DOC_CELL.sub} break-words`}>{fee.cartonSurchargeReason}</span>
        )}
      </th>
      <td className={NUMBER}>{surcharge ? D.cartons(formatNumber(surcharge.cartons)) : D.once}</td>
      {columns.held && <td className={DOC_CELL.td} />}
      {columns.delivered && <td className={DOC_CELL.td} />}
      <td className={NUMBER}>{formatMoney(surcharge?.perCarton ?? fee.amount, currency)}</td>
      <td className={NUMBER}>{formatMoney(fee.amount, currency)}</td>
    </tr>
  );
}
