"use client";

import { useWatch } from "react-hook-form";

import { Card } from "@/components/shared/Card";

import { SendReadinessList } from "./SendReadinessList";

import type { UseFormReturn } from "react-hook-form";
import type { FreightReadinessItem } from "@/features/quote/freight-selectors";
import type { QuoteFormValues } from "@/features/quote/types";

/**
 * The send conditions of the shipping fee as the form stands (VC-7, VC-9, VC-2; HOP-DONG-API §3.3 Q5): read beside "Lưu và
 * gửi" so Sales see what the send will ask for.
 */
export function FormSendReadiness({ form }: { form: UseFormReturn<QuoteFormValues> }) {
  const [addressId, warehouseId, lines] = useWatch({
    control: form.control,
    name: ["deliveryAddressId", "originWarehouseId", "lines"],
  });
  const carton = (lines ?? []).filter((line) => (line.sku ?? "").trim() !== "");
  const items: FreightReadinessItem[] = [
    { key: "address", ok: !!addressId },
    { key: "warehouse", ok: !!warehouseId },
    {
      key: "surcharges",
      ok:
        carton.length > 0 && carton.every((line) => (line.shippingSurchargePerCarton ?? "") !== ""),
    },
  ];
  return (
    <Card>
      <SendReadinessList items={items} />
    </Card>
  );
}
