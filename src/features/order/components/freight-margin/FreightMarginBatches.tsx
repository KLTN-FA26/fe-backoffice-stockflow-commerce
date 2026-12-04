import { ORDER_FREIGHT_MARGIN_LABELS as L } from "@/constants/labels-order-freight-margin";
import { formatMoney } from "@/lib/format/money";

import type { OrderFreightMargin } from "../../freight-margin";

const TH = "px-2 py-1.5 font-medium";
const NUM = "px-2 py-1.5 text-right font-mono tabular-nums";
const vnd = (value: number | null) => (value === null ? "—" : formatMoney(value, "VND"));

/** The freight margin per delivery batch (charged = each line's surcharge × its cartons in the batch). */
export function FreightMarginBatches({ batches }: { batches: OrderFreightMargin["batches"] }) {
  if (batches.length < 2) return null;
  const C = L.columns;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[0.8125rem]">
        <caption className="sr-only">{L.title}</caption>
        <thead className="bg-bg-subtle text-ink-secondary border-y border-(--table-line) text-left">
          <tr>
            <th scope="col" className={TH}>
              {C.batch}
            </th>
            {[C.charged, C.vehicleCost, C.vehicleBudget, C.distanceFee, C.margin].map((label) => (
              <th key={label} scope="col" className={`${TH} text-right`}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-(--table-line)">
          {batches.map((batch) => (
            <tr key={batch.batchNo}>
              <th scope="row" className="text-ink-primary px-2 py-1.5 text-left font-normal">
                {L.batch(batch.batchNo)}
              </th>
              <td className={NUM}>{vnd(batch.charged)}</td>
              <td className={NUM}>{vnd(batch.vehicleCost)}</td>
              <td className={NUM}>{vnd(batch.vehicleBudget)}</td>
              <td className={NUM}>{vnd(batch.distanceFee)}</td>
              <td className={NUM}>{vnd(batch.margin)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
