import { QUOTE_SHIPPING_LABELS } from "@/constants/labels-quote-shipping";
import { formatDateTime } from "@/lib/format/date";

import { BudgetBatchTable } from "./BudgetBatchTable";
import { BudgetSummary } from "./BudgetSummary";
import { FeeDifferenceFacts } from "./FeeDifferenceFacts";
import { ShippingTotalsSummary } from "./ShippingTotalsSummary";
import { ShippingVehiclesResult } from "./ShippingVehiclesResult";

import type { QuoteShippingSnapshot } from "@/features/quote/types";

const C = QUOTE_SHIPPING_LABELS.card;
const BLOCK = "space-y-2 border-t border-(--table-line) pt-3 first:border-t-0 first:pt-0";

/** A budget snapshot (§1.8) — the others were sent before the budget and carry only totals and vehicles. */
const isBudget = (snapshot: QuoteShippingSnapshot) =>
  snapshot.method === "BUDGET" || snapshot.status !== null;

/**
 * What each send recorded, newest first (HOP-DONG-API shipping-fee-2026-12-01 §1.8, append-only): the budget with its
 * contingency, the vehicles and price sources per batch, the fee sent and its difference from the budget. Snapshots sent
 * before the budget keep their old content (totals, vehicles per type).
 */
export function SentSnapshotList({ sent }: { sent: readonly QuoteShippingSnapshot[] }) {
  if (sent.length === 0) return null;
  return (
    <section aria-label={C.sentTitle} className="space-y-2">
      <h3 className="text-ink-primary text-xs font-semibold">{C.sentTitle}</h3>
      <ul className="space-y-3">
        {sent.map((snapshot) => (
          <li key={`${snapshot.revision}-${snapshot.sentAt}`} className={BLOCK}>
            <p className="text-ink-secondary text-xs">
              {C.sent(
                snapshot.revision,
                formatDateTime(snapshot.sentAt),
                snapshot.sentByName ?? "—",
              )}
              {" · "}
              {C.batches(snapshot.plannedDeliveryBatches)}
            </p>
            {snapshot.totals && <ShippingTotalsSummary totals={snapshot.totals} />}
            {isBudget(snapshot) ? (
              <>
                <BudgetSummary figures={snapshot} />
                <FeeDifferenceFacts
                  feeLabel={C.sentFee}
                  fee={snapshot.shippingFee}
                  budget={snapshot.budget}
                  difference={snapshot.difference}
                  differencePercent={snapshot.differencePercent}
                />
                <BudgetBatchTable batches={snapshot.batches} />
              </>
            ) : snapshot.whole ? (
              <ShippingVehiclesResult
                plannedDeliveryBatches={snapshot.plannedDeliveryBatches}
                whole={snapshot.whole}
                perBatch={snapshot.perBatch}
              />
            ) : (
              <p className="text-ink-tertiary text-xs">{C.noVehicles}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
