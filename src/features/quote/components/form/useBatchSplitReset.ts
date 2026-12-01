"use client";

import { useEffect } from "react";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

const LINE_CARTONS = /^lines\.(\d+)\.cartons$/;

/**
 * VC-10 (14 BR-33 sửa 2026-12-01, HOP-DONG-API §1.2): new cartons on a line, or another batch count, split evenly again —
 * a typed split no longer adds up. Listens to the form's own changes (a reset or a reload passes no field name, and keeps
 * the stored split).
 */
export function useBatchSplitReset(form: UseFormReturn<QuoteFormValues>) {
  useEffect(() => {
    const subscription = form.watch((values, { name }) => {
      if (!name) return;
      const line = LINE_CARTONS.exec(name)?.[1];
      const indexes =
        line !== undefined
          ? [Number(line)]
          : name === "plannedDeliveryBatches"
            ? (values.lines ?? []).map((_, index) => index)
            : [];
      for (const index of indexes)
        if ((values.lines?.[index]?.batchCartons ?? []).length > 0)
          form.setValue(`lines.${index}.batchCartons`, [], { shouldDirty: true });
    });
    return () => subscription.unsubscribe();
  }, [form]);
}
