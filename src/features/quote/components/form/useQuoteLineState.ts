"use client";
import { useEffect } from "react";
import { useWatch } from "react-hook-form";

import { formLineAmount } from "../../carton-price";

import type { CustomerSku, QuoteFormValues } from "../../types";
import type { UseFormReturn } from "react-hook-form";

export function useQuoteLineState(
  form: UseFormReturn<QuoteFormValues>,
  index: number,
  skus: readonly CustomerSku[],
  skuLocked: boolean,
  unitsPerCarton: number | null,
  /** The BE's suggested carton price of the line (a blank price is saved at it, ADR-0021). */
  suggestedCartonPrice: number | null = null,
) {
  const { control, setValue, getValues } = form;
  const line = useWatch({ control, name: `lines.${index}` });
  const allLines = useWatch({ control, name: "lines" });
  const sku = line?.sku ?? "";
  const takenElsewhere = new Set(
    (allLines ?? []).filter((_, other) => other !== index).map((item) => item.sku),
  );
  // R6: khách chỉ có một SKU báo giá được → chọn sẵn, không bắt chọn.
  const onlySku = skus.length === 1 ? (skus[0]?.sku ?? "") : "";
  useEffect(() => {
    if (onlySku && !sku && !skuLocked) setValue(`lines.${index}.sku`, onlySku);
  }, [onlySku, sku, skuLocked, index, setValue]);
  // F3: cái / thùng vào form để zod báo ngay giá không chia hết; không làm form "đã sửa".
  useEffect(() => {
    if (getValues(`lines.${index}.unitsPerCarton`) !== unitsPerCarton)
      setValue(`lines.${index}.unitsPerCarton`, unitsPerCarton);
  }, [unitsPerCarton, index, getValues, setValue]);
  const cartons = Number(line?.cartons);
  const units = unitsPerCarton && cartons > 0 ? cartons * unitsPerCarton : null;
  const amount = line ? formLineAmount(line, unitsPerCarton, suggestedCartonPrice) : null;
  return { line, sku, takenElsewhere, units, amount };
}
