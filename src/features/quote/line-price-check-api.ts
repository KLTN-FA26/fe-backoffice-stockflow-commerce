import { QUOTE_PRICE_CHECK } from "@/constants/quote-costing";

import { api } from "@/lib/api/client";

import { linePriceCheckInput, priceCheckDto } from "./line-price-check-schemas";

import type { LinePriceCheckInput } from "./line-price-check-schemas";

export async function checkLinePrices(body: LinePriceCheckInput, signal?: AbortSignal) {
  const { data } = await api.post<unknown>(
    QUOTE_PRICE_CHECK.path,
    linePriceCheckInput.parse(body),
    {
      signal,
    },
  );
  return priceCheckDto.parse(data);
}
