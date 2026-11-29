"use client";

import { Truck } from "lucide-react";

import { QUOTE_SHIPPING_ESTIMATE_PERMISSIONS } from "@/constants/permissions";
import { QUOTE_SHIPPING_LABELS } from "@/constants/labels-quote-shipping";
import { useCan } from "@/lib/auth";
import { formatDateTime } from "@/lib/format/date";
import { useQuoteShippingEstimates } from "@/features/quote/shipping-estimate-queries";
import { DetailSection } from "@/components/shared/DetailSection";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { ShippingTotalsSummary } from "./ShippingTotalsSummary";
import { ShippingVehiclesResult } from "./ShippingVehiclesResult";

import type { QuoteShippingEstimates } from "@/features/quote/shipping-estimate-schemas";

const L = QUOTE_SHIPPING_LABELS;
const C = L.card;
const BLOCK = "border-border-default space-y-2 rounded-[var(--r-sm)] border p-3";

/**
 * "Ước lượng vận chuyển" on the quote detail (HOP-DONG-API-2 §C5 SE3, E-BO3): the latest on-demand run and the snapshot
 * taken at each send, newest first. Hidden, and nothing fetched, without `sales-quote-shipping-estimates:READ` (UI-only;
 * the BE re-checks). Staff only: the customer's quote carries none of it.
 */
export function QuoteShippingEstimateCard({ quoteId }: { quoteId: string }) {
  const allowed = useCan(QUOTE_SHIPPING_ESTIMATE_PERMISSIONS.read);
  return allowed ? <EstimateCard quoteId={quoteId} /> : null;
}

function EstimateCard({ quoteId }: { quoteId: string }) {
  const query = useQuoteShippingEstimates(quoteId, true);
  return (
    <DetailSection title={L.title} icon={Truck}>
      <div className="space-y-3">
        {query.isPending ? (
          <p role="status" className="text-ink-secondary text-[0.8125rem]">
            {C.loading}
          </p>
        ) : query.isError ? (
          <Notice tone="danger">
            <span>
              {C.failed}{" "}
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() => void query.refetch()}
              >
                {L.retry}
              </Button>
            </span>
          </Notice>
        ) : (
          <EstimateBody data={query.data} />
        )}
        <p className="text-ink-tertiary text-xs">{L.note}</p>
      </div>
    </DetailSection>
  );
}

function EstimateBody({ data }: { data: QuoteShippingEstimates }) {
  const latest = data.latestOnDemand;
  if (!latest && data.sent.length === 0)
    return <p className="text-ink-tertiary text-[0.8125rem]">{C.empty}</p>;
  return (
    <>
      {latest && (
        <section aria-label={C.latest} className={BLOCK}>
          <h3 className="text-ink-primary text-xs font-semibold">{C.latest}</h3>
          <p className="text-ink-tertiary text-xs">
            {L.vehicles.computed(formatDateTime(latest.computedAt), latest.computedByName ?? "—")}
            {" · "}
            {C.batches(latest.plannedDeliveryBatches)}
          </p>
          <ShippingTotalsSummary totals={latest.totals} />
          <ShippingVehiclesResult
            plannedDeliveryBatches={latest.plannedDeliveryBatches}
            whole={latest.whole}
            perBatch={latest.perBatch}
            perBatchTotals={latest.perBatchTotals}
          />
        </section>
      )}
      {data.sent.length > 0 && (
        <section aria-label={C.sentTitle} className="space-y-2">
          <h3 className="text-ink-primary text-xs font-semibold">{C.sentTitle}</h3>
          <ul className="space-y-2">
            {data.sent.map((snapshot) => (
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
                <ShippingTotalsSummary totals={snapshot.totals} />
                {snapshot.whole ? (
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
      )}
    </>
  );
}
