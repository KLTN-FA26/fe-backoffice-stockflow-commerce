"use client";

import { useMemo } from "react";
import { useWatch } from "react-hook-form";

import { EMPTY_LINE } from "@/features/quote/form-body";
import { formLineRole, orderLinesBefore, restoredLine } from "@/features/quote/supplement-form";
import { isSupplementQuote } from "@/features/quote/supplement-selectors";

import type { UseFieldArrayReturn, UseFormReturn } from "react-hook-form";
import type { SupplementLineRole } from "@/constants/quote-amendments";
import type { OrderLineBefore } from "@/features/quote/supplement-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

export interface SupplementLines {
  roleOf: (index: number) => SupplementLineRole;
  beforeOf: (index: number) => OrderLineBefore | undefined;
  removeLine: (index: number) => void;
  removed: OrderLineBefore[];
  restore: (orderLineId: string) => void;
  addLine: () => void;
  orderTotalBefore: number | null;
  shippingFeeBefore: number | null;
}

/**
 * Sửa báo giá bổ sung (flow audit 2026-12-03 §6.3): vai trò từng dòng theo giá trị đang nhập, bỏ dòng đơn (vào
 * `removedOrderLineIds`, giữ lại được), thêm SKU mới. null với báo giá thường.
 */
export function useSupplementLines({
  form,
  lines,
  quote,
  unitsPerCartonOf,
}: {
  form: UseFormReturn<QuoteFormValues>;
  lines: UseFieldArrayReturn<QuoteFormValues, "lines">;
  quote?: Quote;
  unitsPerCartonOf: (sku: string) => number | null;
}): SupplementLines | null {
  const before = useMemo(() => orderLinesBefore(quote), [quote]);
  const [values, removedIds] = useWatch({
    control: form.control,
    name: ["lines", "removedOrderLineIds"],
  });
  if (!quote || !isSupplementQuote(quote)) return null;
  const lineAt = (index: number) => values?.[index] ?? {};
  const beforeOf = (index: number) => before.get(lineAt(index).amendsOrderLineId ?? "");
  const setRemoved = (ids: string[]) =>
    form.setValue("removedOrderLineIds", ids, { shouldDirty: true });
  return {
    roleOf: (index) =>
      formLineRole(lineAt(index), beforeOf(index), unitsPerCartonOf(lineAt(index).sku ?? "")),
    beforeOf,
    removeLine: (index) => {
      const id = form.getValues(`lines.${index}.amendsOrderLineId`);
      lines.remove(index);
      if (id) setRemoved([...(form.getValues("removedOrderLineIds") ?? []), id]);
    },
    removed: (removedIds ?? []).flatMap((id) => before.get(id) ?? []),
    restore: (orderLineId) => {
      const line = before.get(orderLineId);
      if (!line) return;
      setRemoved((form.getValues("removedOrderLineIds") ?? []).filter((id) => id !== orderLineId));
      lines.append(restoredLine(line, unitsPerCartonOf(line.sku)));
    },
    addLine: () => lines.append(EMPTY_LINE),
    orderTotalBefore: quote.supplement?.orderTotalBefore ?? null,
    shippingFeeBefore: quote.supplement?.shippingFeeBefore ?? null,
  };
}
