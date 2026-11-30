"use client";

import { useState } from "react";
import { useWatch } from "react-hook-form";
import { RotateCw, Truck } from "lucide-react";

import { QUOTE_SHIPPING_ESTIMATE_PERMISSIONS } from "@/constants/permissions";
import {
  QUOTE_SHIPPING_ESTIMATE_DEBOUNCE_MS,
  QUOTE_SHIPPING_LABELS as L,
} from "@/constants/labels-quote-shipping";
import { useCan } from "@/lib/auth";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  estimateLineNumbers,
  overCapLineNumbers,
  overCapMessage,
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
import { VehiclesRunButton } from "./VehiclesRunButton";

import type { UseFormReturn } from "react-hook-form";
import type { ShippingEstimateLine } from "@/features/quote/shipping-estimate-schemas";
import type { QuoteFormValues } from "@/features/quote/types";

type Props = { form: UseFormReturn<QuoteFormValues>; quoteId?: string };

/**
 * Sales shipping estimate beside the quote's fees (HOP-DONG-API-2 §C5, E-BO2; QUYET-DINH C4): cartons, m³ and kg follow
 * the lines at once (SE1, 400 ms after the last change), "Ước lượng số xe" runs the load planner per vehicle type (SE2).
 * Internal reference only — never on the quote PDF, never for the customer. Hidden, and no request made, without
 * `sales-quote-shipping-estimates:CREATE` (UI-only; the BE re-checks the code on SE1 / SE2). A line over 3000 cartons is
 * not estimated (the BE refuses it): the box names it and sends nothing until it is brought down.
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
  const overCap = overCapLineNumbers(formLines);
  const blocked = overCap.length > 0;
  const totals = useShippingTotals(lines, !blocked);
  const vehicles = useEstimateShippingVehicles();
  const [ranFor, setRanFor] = useState<string | null>(null);
  // The form line of each request line, as of the last run: a 400 on `lines[i]` names the line the user sees.
  const [ranLineNos, setRanLineNos] = useState<number[]>([]);
  const planned = plannedBatchesOf(batches);
  const run = () => {
    const runKey = `${key}|${planned}`;
    setRanFor(runKey);
    setRanLineNos(estimateLineNumbers(formLines));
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
        {blocked ? (
          <Notice tone="warning" live>
            {overCapMessage(overCap)}
          </Notice>
        ) : lines.length === 0 ? (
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
        <VehiclesRunButton
          disabled={lines.length === 0 || blocked}
          pending={vehicles.isPending}
          onClick={run}
        />
        {vehicles.isError && (
          <Notice tone="danger" live>
            {shippingEstimateErrorMessage(vehicles.error, ranLineNos)}
          </Notice>
        )}
        {result && !vehicles.isPending && (
          <>
            {ranFor !== `${key}|${planned}` && (
              <p className="text-warning-ink text-xs">{L.vehicles.stale}</p>
            )}
            {result.cutOff && (
              <Notice tone="warning" live>
                {L.vehicles.cutOff}
              </Notice>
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
