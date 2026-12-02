"use client";

import { Truck } from "lucide-react";

import { QUOTE_SHIPPING_LABELS as L } from "@/constants/labels-quote-shipping";
import { Card } from "@/components/shared/Card";

import { SurchargeEditor } from "./SurchargeEditor";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

/**
 * "Phí vận chuyển" of the quote form (VC-1, VC-2): the surcharge per carton of each line and the fee they make. Typed by
 * hand (decision 02/12/2026: no vehicle budget estimate). Internal: the customer only ever sees the one fee line.
 */
export function QuoteSurchargeBox({ form }: { form: UseFormReturn<QuoteFormValues> }) {
  return (
    <Card className="space-y-3">
      <section aria-labelledby="quote-shipping-title" className="space-y-3">
        <h2
          id="quote-shipping-title"
          className="text-ink-primary flex items-center gap-2 text-sm font-semibold"
        >
          <Truck className="size-3.5" aria-hidden="true" /> {L.title}
        </h2>
        <SurchargeEditor form={form} />
        <p className="text-ink-tertiary text-xs">{L.note}</p>
      </section>
    </Card>
  );
}
