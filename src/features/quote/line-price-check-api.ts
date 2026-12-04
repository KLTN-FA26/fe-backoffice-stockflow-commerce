import { PRICING_API } from "@/constants/pricing-settings";

import { api } from "@/lib/api/client";

import { linePriceCheckInput, priceCheckDto } from "./line-price-check-schemas";

import type { LinePriceCheckInput } from "./line-price-check-schemas";

export async function checkLinePrices(body: LinePriceCheckInput, signal?: AbortSignal) {
  const { data } = await api.post<unknown>(
    PRICING_API.priceCheck,
    linePriceCheckInput.parse(body),
    { signal },
  );
  return priceCheckDto.parse(data);
}
