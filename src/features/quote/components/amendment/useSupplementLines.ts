"use client";

import { useMemo } from "react";
import { useWatch } from "react-hook-form";

import { feePlaces } from "@/lib/domain/fee-places";

import { formLineRole, orderLinesBefore } from "@/features/quote/supplement-form";
import { isSupplementQuote } from "@/features/quote/supplement-selectors";

import type { UseFormReturn } from "react-hook-form";
import type { SupplementLineRole } from "@/constants/quote-amendments";
import type { OrderLineBefore } from "@/features/quote/supplement-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

export interface SupplementLines {
  roleOf: (index: number) => SupplementLineRole;
  beforeOf: (index: number) => OrderLineBefore | undefined;
  /** Whether the line at `index` is an order line Sales removed (hidden from the table, left out of the save). */
  isRemoved: (index: number) => boolean;
  /** A KEEP line (an order line carried as it is) may be removed; a request line may not (HOP-DONG-API §6.5). */
  canRemove: (index: number) => boolean;
  removeLine: (index: number) => void;
  removed: OrderLineBefore[];
  restore: (orderLineId: string) => void;
  orderTotalBefore: number | null;
}

/**
 * Sửa báo giá bổ sung (flow audit 2026-12-03 §6.3; HOP-DONG-API 2026-12-18 §6.5): dòng thêm / đổi là của yêu cầu giá bổ
 * sung, dòng giữ là của đơn. Vai trò từng dòng theo giá đang nhập; bỏ một dòng giữ (vào `removedOrderLineIds`, giữ lại
 * được). Không thêm SKU ở đây: SKU mới đi qua yêu cầu giá. null với báo giá thường.
 */
export function useSupplementLines({
  form,
  quote,
  unitsPerCartonOf,
}: {
  form: UseFormReturn<QuoteFormValues>;
  quote?: Quote;
  unitsPerCartonOf: (sku: string) => number | null;
}): SupplementLines | null {
  const before = useMemo(() => orderLinesBefore(quote), [quote]);
  const [values, removedIds] = useWatch({
    control: form.control,
    name: ["lines", "removedOrderLineIds"],
  });
  if (!quote || !isSupplementQuote(quote)) return null;
  const removedSet = new Set(removedIds ?? []);
  const lineAt = (index: number) => values?.[index] ?? {};
  const beforeOf = (index: number) => before.get(lineAt(index).amendsOrderLineId ?? "");
  const roleOf = (index: number) =>
    formLineRole(lineAt(index), beforeOf(index), unitsPerCartonOf(lineAt(index).sku ?? ""));
  const setRemoved = (ids: string[]) =>
    form.setValue("removedOrderLineIds", ids, { shouldDirty: true });
  // What was typed on a line goes with it: a wrong figure left in a box off the page would hold the save back unsaid.
  const forgetTyped = (index: number) => {
    const { lines, plateFees } = form.getValues();
    form.resetField(`lines.${index}`);
    const offPage = (at: number) =>
      at === index || removedSet.has(lines[at]?.amendsOrderLineId ?? "");
    const { ofLine, rest } = feePlaces(lines, plateFees, offPage);
    const shown = new Set([...ofLine.values(), rest].flat());
    plateFees.forEach((_, fee) => {
      if (!shown.has(fee)) form.resetField(`plateFees.${fee}`);
    });
  };
  return {
    roleOf,
    beforeOf,
    isRemoved: (index) => removedSet.has(lineAt(index).amendsOrderLineId ?? ""),
    canRemove: (index) => !!beforeOf(index) && roleOf(index) === "KEEP",
    removeLine: (index) => {
      const id = form.getValues(`lines.${index}.amendsOrderLineId`);
      if (!id || removedSet.has(id)) return;
      forgetTyped(index);
      setRemoved([...removedSet, id]);
    },
    removed: [...removedSet].flatMap((id) => before.get(id) ?? []),
    restore: (orderLineId) => setRemoved([...removedSet].filter((id) => id !== orderLineId)),
    orderTotalBefore: quote.supplement?.orderTotalBefore ?? null,
  };
}
