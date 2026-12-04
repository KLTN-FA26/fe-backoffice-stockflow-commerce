"use client";

import { useWatch } from "react-hook-form";

import { Card } from "@/components/shared/Card";

import { formFreightReadiness } from "@/features/quote/freight-selectors";

import { SendReadinessList } from "./SendReadinessList";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

/**
 * The send conditions of the shipping fee as the form stands (VC-7, VC-9, VC-2; HOP-DONG-API §3.3 Q5): read beside "Lưu và
 * gửi" so Sales see what the send will ask for. `estimateReady` comes from the budget run (`useQuoteShippingBudget`).
 */
export function FormSendReadiness({
  form,
  estimateReady,
  unmeasuredSkus,
}: {
  form: UseFormReturn<QuoteFormValues>;
  estimateReady: boolean;
  unmeasuredSkus?: readonly string[];
}) {
  const [addressId, warehouseId, lines] = useWatch({
    control: form.control,
    name: ["deliveryAddressId", "originWarehouseId", "lines"],
  });
  const items = formFreightReadiness({
    deliveryAddressId: addressId,
    originWarehouseId: warehouseId,
    lines,
    estimateReady,
    unmeasuredSkus,
  });
  return (
    <Card>
      <SendReadinessList items={items} />
    </Card>
  );
}
