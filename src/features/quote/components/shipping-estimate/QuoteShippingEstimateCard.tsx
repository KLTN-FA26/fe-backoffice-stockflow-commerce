"use client";

import { Truck } from "lucide-react";

import { QUOTE_SHIPPING_ESTIMATE_PERMISSIONS } from "@/constants/permissions";
import { QUOTE_SHIPPING_LABELS } from "@/constants/labels-quote-shipping";
import { useCan } from "@/lib/auth";
import { formatDateTime } from "@/lib/format/date";
import {
  useEstimateShippingVehicles,
  useQuoteShippingEstimates,
} from "@/features/quote/shipping-estimate-queries";
import {
  estimateLineNumbers,
  overCapLineNumbers,
  overCapMessage,
  plannedBatchesOf,
  shippingEstimateErrorMessage,
  toEstimateLines,
} from "@/features/quote/shipping-estimate-rules";
import { isSalesOwnerError } from "@/lib/references/sales-owner-access";
import { DetailSection } from "@/components/shared/DetailSection";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { ShippingTotalsSummary } from "./ShippingTotalsSummary";
import { ShippingVehiclesResult } from "./ShippingVehiclesResult";
import { VehiclesRunButton } from "./VehiclesRunButton";

import type { QuoteShippingEstimates } from "@/features/quote/shipping-estimate-schemas";
import type { Quote } from "@/features/quote/types";

type CardQuote = Pick<Quote, "id" | "status" | "lines" | "plannedDeliveryBatches">;

const L = QUOTE_SHIPPING_LABELS;
const C = L.card;
const BLOCK = "border-border-default space-y-2 rounded-[var(--r-sm)] border p-3";

/**
 * "Ước lượng vận chuyển" on the quote detail (HOP-DONG-API-2 §C5 SE3, E-BO3): the latest on-demand run and the snapshot
 * taken at each send, newest first. Hidden, and nothing fetched, without `sales-quote-shipping-estimates:READ` (UI-only;
 * the BE re-checks). Staff only: the customer's quote carries none of it. The BE answers SE3 only to who may act for the
 * quote's customer (14 BR-25): another salesperson reads the quote screens' sentence, with no retry (it would only be
 * refused again).
 */
export function QuoteShippingEstimateCard({ quote }: { quote: CardQuote }) {
  const allowed = useCan(QUOTE_SHIPPING_ESTIMATE_PERMISSIONS.read);
  return allowed ? <EstimateCard quote={quote} /> : null;
}

function EstimateCard({ quote }: { quote: CardQuote }) {
  const query = useQuoteShippingEstimates(quote.id, true);
  // UI-only — the BE re-checks the code on SE2.
  const canRun = useCan(QUOTE_SHIPPING_ESTIMATE_PERMISSIONS.create);
  return (
    <DetailSection title={L.title} icon={Truck}>
      <div className="space-y-3">
        {canRun && quote.status === "DRAFT" && <RunOnSavedQuote quote={quote} />}
        {query.isPending ? (
          <p role="status" className="text-ink-secondary text-[0.8125rem]">
            {C.loading}
          </p>
        ) : query.isError && isSalesOwnerError(query.error) ? (
          <Notice tone="danger">{shippingEstimateErrorMessage(query.error)}</Notice>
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

/**
 * "Ước lượng số xe" on a saved draft (review question 1): a quote saved straight from the create form has no stored run,
 * since SE2 keeps one only with a `quoteId`, so its snapshot at sending would carry no vehicles. Run here on the draft's
 * own lines and planned batches - what the send fingerprints - the run becomes the card's latest, and sending keeps its
 * vehicles. Only a DRAFT: no other status is sent again with these lines. A run cut off in every option is not stored,
 * so the card's latest stays as it was: say so here. A line over 3000 cartons is not estimated at all (the BE refuses it).
 */
function RunOnSavedQuote({ quote }: { quote: CardQuote }) {
  const vehicles = useEstimateShippingVehicles();
  const formLines = quote.lines.map((line) => ({
    sku: line.sku,
    cartons: String(line.cartons ?? ""),
  }));
  const lines = toEstimateLines(formLines);
  const overCap = overCapLineNumbers(formLines);
  const run = () =>
    vehicles.mutate({
      quoteId: quote.id,
      plannedDeliveryBatches: plannedBatchesOf(String(quote.plannedDeliveryBatches ?? "")),
      lines,
    });
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <VehiclesRunButton
          disabled={lines.length === 0 || overCap.length > 0}
          pending={vehicles.isPending}
          onClick={run}
        />
        <span className="text-ink-tertiary text-xs">{C.runHint}</span>
      </div>
      {overCap.length > 0 && <Notice tone="warning">{overCapMessage(overCap)}</Notice>}
      {vehicles.isError && (
        <Notice tone="danger" live>
          {shippingEstimateErrorMessage(vehicles.error, estimateLineNumbers(formLines))}
        </Notice>
      )}
      {vehicles.data?.cutOff && !vehicles.isPending && (
        <Notice tone="warning" live>
          {L.vehicles.cutOff}
        </Notice>
      )}
    </div>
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
