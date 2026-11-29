"use client";

import { useState } from "react";
import { useWatch } from "react-hook-form";
import { LoaderCircle, RotateCw, Truck } from "lucide-react";

import { QUOTE_SHIPPING_ESTIMATE_PERMISSIONS } from "@/constants/permissions";
import {
  QUOTE_SHIPPING_ESTIMATE_DEBOUNCE_MS,
  QUOTE_SHIPPING_LABELS as L,
} from "@/constants/labels-quote-shipping";
import { useCan } from "@/lib/auth";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  plannedBatchesOf,
  shippingEstimateErrorMessage,
  toEstimateLines,
} from "@/features/quote/shipping-estimate-rules";
import {
  useEstimateShippingVehicles,
  useShippingTotals,
} from "@/features/quote/shipping-estimate-queries";
import { Card } from "@/components/shared/Card";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { ShippingTotalsSummary } from "./ShippingTotalsSummary";
import { ShippingVehiclesResult } from "./ShippingVehiclesResult";

import type { UseFormReturn } from "react-hook-form";
import type { ShippingEstimateLine } from "@/features/quote/shipping-estimate-schemas";
import type { QuoteFormValues } from "@/features/quote/types";

type Props = { form: UseFormReturn<QuoteFormValues>; quoteId?: string };

/**
 * Sales shipping estimate beside the quote's fees (HOP-DONG-API-2 §C5, E-BO2; QUYET-DINH C4): cartons, m³ and kg follow
 * the lines at once (SE1, 400 ms after the last change), "Ước lượng số xe" runs the load planner per vehicle type (SE2).
 * Internal reference only — never on the quote PDF, never for the customer. Hidden, and no request made, without
 * `sales-quote-shipping-estimates:CREATE` (UI-only; the BE re-checks the code on SE1 / SE2).
 */
export function QuoteShippingEstimateBox(props: Props) {
  const allowed = useCan(QUOTE_SHIPPING_ESTIMATE_PERMISSIONS.create);
  return allowed ? <EstimateBox {...props} /> : null;
}

function EstimateBox({ form, quoteId }: Props) {
  const [formLines, batches] = useWatch({
    control: form.control,
    name: ["lines", "plannedDeliveryBatches"],
  });
  // A primitive key: the debounce waits for typing to stop, whatever object identity the form hands out.
  const key = useDebouncedValue(
    JSON.stringify(toEstimateLines(formLines)),
    QUOTE_SHIPPING_ESTIMATE_DEBOUNCE_MS,
  );
  const lines = JSON.parse(key) as ShippingEstimateLine[];
  const totals = useShippingTotals(lines, true);
  const vehicles = useEstimateShippingVehicles();
  const [ranFor, setRanFor] = useState<string | null>(null);
  const planned = plannedBatchesOf(batches);
  const run = () => {
    const runKey = `${key}|${planned}`;
    setRanFor(runKey);
    vehicles.mutate({ quoteId, plannedDeliveryBatches: planned, lines });
  };
  const result = vehicles.data;

  return (
    <Card className="space-y-3">
      <section aria-labelledby="quote-shipping-estimate-title" className="space-y-3">
        <h2
          id="quote-shipping-estimate-title"
          className="text-ink-primary flex items-center gap-2 text-sm font-semibold"
        >
          <Truck className="size-3.5" aria-hidden="true" /> {L.title}
        </h2>
        {lines.length === 0 ? (
          <p className="text-ink-tertiary text-[0.8125rem]">{L.noLines}</p>
        ) : totals.isError ? (
          <Notice tone="danger">
            <span>
              {L.failed}{" "}
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() => void totals.refetch()}
              >
                <RotateCw className="size-3" aria-hidden="true" /> {L.retry}
              </Button>
            </span>
          </Notice>
        ) : totals.data ? (
          <ShippingTotalsSummary totals={totals.data} />
        ) : (
          <p role="status" className="text-ink-secondary text-[0.8125rem]">
            {L.loading}
          </p>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={lines.length === 0 || vehicles.isPending}
          onClick={run}
        >
          {vehicles.isPending ? (
            <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Truck className="size-3.5" aria-hidden="true" />
          )}{" "}
          {vehicles.isPending ? L.vehicles.running : L.vehicles.button}
        </Button>
        {vehicles.isError && (
          <Notice tone="danger" live>
            {shippingEstimateErrorMessage(vehicles.error)}
          </Notice>
        )}
        {result && !vehicles.isPending && (
          <>
            {ranFor !== `${key}|${planned}` && (
              <p className="text-warning-ink text-xs">{L.vehicles.stale}</p>
            )}
            <ShippingVehiclesResult
              plannedDeliveryBatches={result.plannedDeliveryBatches}
              whole={result.whole}
              perBatch={result.perBatch}
              perBatchTotals={result.perBatchTotals}
            />
          </>
        )}
        <p className="text-ink-tertiary text-xs">{L.note}</p>
      </section>
    </Card>
  );
}
