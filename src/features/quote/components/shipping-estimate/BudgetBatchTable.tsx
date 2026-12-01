import { QUOTE_SHIPPING_BUDGET_LABELS as B } from "@/constants/labels-quote-shipping";
import { FREIGHT_ESTIMATE_STATUS } from "@/constants/statuses";
import { formatMoney } from "@/lib/format/money";
import { formatDecimal, formatFixed, formatNumber } from "@/lib/format/number";
import { roundHalfUp } from "@/features/quote/shipping-estimate-rules";
import { Badge } from "@/components/ui/badge";

import { notPricedText } from "./BudgetSummary";

import type { BudgetBatch } from "@/features/quote/types";

const C = B.batches.columns;
const TH = "px-2.5 py-1.5 font-medium";
const TD = "px-2.5 py-1.5 align-top";
const NUM = `${TD} text-right tabular-nums font-[family-name:var(--font-mono)]`;
/** Secondary column: shown only when the table's box is wide enough (`@container`), never forcing a sideways scroll. */
const WIDE_ONLY = "hidden @3xl:table-cell";

const money = (value: number | null) =>
  value === null ? "—" : formatMoney(roundHalfUp(value, 0), "VND");

/**
 * Where the batch's price came from, and why the carrier's was not used (VC-5: the source is always recorded). A price
 * from the carrier's test environment (`carrierEnvironment` other than PRODUCTION — STAGING, FAKE) says so.
 */
function PriceSource({ batch }: { batch: BudgetBatch }) {
  const why = batch.carrierPriceMissing ? B.carrierPriceMissing[batch.carrierPriceMissing] : null;
  return (
    <>
      <span className="text-ink-primary block">
        {B.priceSource[batch.priceSource ?? "UNKNOWN"]}
      </span>
      {why && batch.priceSource !== "AHAMOVE_ESTIMATE" && (
        <span className="text-ink-secondary block text-xs">
          {B.whyNotCarrier(why)}
          {batch.carrierRefusalCode ? ` (${B.refusalCode(batch.carrierRefusalCode)})` : ""}
        </span>
      )}
      {batch.carrierEnvironment !== null && batch.carrierEnvironment !== "PRODUCTION" && (
        <Badge
          variant="outline"
          className="mt-0.5 rounded-[var(--r-sm)] font-normal whitespace-normal"
        >
          {B.testPrice}
        </Badge>
      )}
    </>
  );
}

/**
 * Per planned batch (HOP-DONG-API shipping-fee-2026-12-01 §1.3): its goods, the vehicles the planner chose, the price of
 * one excluding VAT with its source (Ahamove when intra-province with a mapped service and a pickup point, else the
 * rental catalogue — VC-5), and the cost. A batch not priced says why on its row. Internal: never shown to the customer.
 * It lives in the quote form's narrow column (≈ 42rem at 1366 px) and on the detail page: the volume column (also in the
 * totals above) shows only from a 48rem box, so the table fits without scrolling sideways.
 */
export function BudgetBatchTable({ batches }: { batches: readonly BudgetBatch[] }) {
  if (batches.length === 0) return null;
  return (
    <div className="@container overflow-x-auto">
      <table className="w-full text-[0.8125rem]">
        <caption className="text-ink-secondary px-2.5 py-1.5 text-left text-xs font-medium">
          {B.batches.caption}
        </caption>
        <thead className="bg-bg-subtle text-ink-secondary border-y border-(--table-line) text-left">
          <tr>
            <th scope="col" className={TH}>
              {C.batch}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {C.cartons}
            </th>
            <th scope="col" className={`${TH} ${WIDE_ONLY} text-right`}>
              {C.volume}
            </th>
            <th scope="col" className={TH}>
              {C.vehicle}
            </th>
            <th scope="col" className={TH}>
              {C.source}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {C.unitPrice}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {C.cost}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-(--table-line)">
          {batches.map((batch) => (
            <tr key={batch.batchNo}>
              <th scope="row" className={`${TD} text-ink-primary text-left font-normal`}>
                {B.batches.batchNo(batch.batchNo)}
              </th>
              <td className={NUM}>{formatNumber(batch.cartons)}</td>
              <td className={`${NUM} ${WIDE_ONLY}`}>{formatFixed(batch.volumeM3, 3)}</td>
              {batch.status === FREIGHT_ESTIMATE_STATUS.NOT_PRICED || !batch.chosen ? (
                <td colSpan={4} className={`${TD} text-warning-ink text-xs`}>
                  {B.batches.notPriced(notPricedText(batch.notPricedReason))}
                </td>
              ) : (
                <>
                  <td className={TD}>
                    <span className="text-ink-primary block">
                      {B.batches.vehicles(formatNumber(batch.chosen.vehicles), batch.chosen.name)}
                    </span>
                    {batch.chosen.lastVehicleFillPercent !== null && (
                      <span className="text-ink-tertiary block text-xs">
                        {B.batches.lastFill(formatDecimal(batch.chosen.lastVehicleFillPercent, 1))}
                      </span>
                    )}
                  </td>
                  <td className={TD}>
                    <PriceSource batch={batch} />
                  </td>
                  <td className={NUM}>{money(batch.unitPriceExclVat)}</td>
                  <td className={NUM}>{money(batch.costExclVat)}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
