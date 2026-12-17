"use client";

import { useQuery } from "@tanstack/react-query";

import { QUOTE_PERMISSIONS } from "@/constants";
import { QUOTE_PRICE_CHECK } from "@/constants/quote-costing";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useCan } from "@/lib/auth";

import { checkLinePrices } from "../../line-price-check-api";

import type { PriceCheckFormLine } from "../../carton-price";

export const linePriceCheckKeys = {
  line: (signature: string) => [QUOTE_PRICE_CHECK.queryKey, signature] as const,
};

// ADR-0021: the BE alone works the line's band (floor, suggestion) out of the SKU's cost at this line's cartons. An
// empty price still asks (`cartonPrice` null): the answer carries the suggestion the "use suggested price" chip fills.
export function useLinePriceCheck(
  customerId: string,
  sku: string,
  cartonsText: string,
  priceText: string,
) {
  const canRead = useCan(QUOTE_PERMISSIONS.read);
  const signature = JSON.stringify([customerId, sku, cartonsText, priceText]);
  const stable = useDebouncedValue(signature, QUOTE_PRICE_CHECK.debounceMs);
  const cartons = Number(cartonsText);
  const cartonPrice = Number(priceText);
  const ready =
    canRead &&
    !!customerId &&
    !!sku &&
    cartonsText.trim() !== "" &&
    Number.isInteger(cartons) &&
    cartons > 0 &&
    (priceText.trim() === "" || (Number.isFinite(cartonPrice) && cartonPrice >= 0));
  const query = useQuery({
    queryKey: linePriceCheckKeys.line(signature),
    queryFn: ({ signal }) =>
      checkLinePrices(
        {
          customerId,
          lines: [{ sku, cartons, cartonPrice: priceText.trim() === "" ? null : cartonPrice }],
        },
        signal,
      ),
    enabled: ready && stable === signature,
    staleTime: 0,
    retry: false,
  });
  return {
    ...query,
    ready,
    line: ready && stable === signature ? query.data?.tiers[0] : undefined,
  };
}

/**
 * The whole draft's price check in ONE call (the summary card and the send button's label): the BE's verdict per line,
 * by its position in `lines` (`lineNo` counts from 1). Lines the form cannot send yet (no SKU, no whole cartons) are
 * left out by the caller.
 */
export function useQuotePriceCheck(customerId: string, lines: readonly PriceCheckFormLine[]) {
  const canRead = useCan(QUOTE_PERMISSIONS.read);
  const signature = JSON.stringify([customerId, lines]);
  const stable = useDebouncedValue(signature, QUOTE_PRICE_CHECK.debounceMs);
  const ready =
    canRead && !!customerId && lines.length > 0 && lines.length <= QUOTE_PRICE_CHECK.maxLines;
  const query = useQuery({
    queryKey: linePriceCheckKeys.line(signature),
    queryFn: ({ signal }) => checkLinePrices({ customerId, lines: [...lines] }, signal),
    enabled: ready && stable === signature,
    staleTime: 0,
    retry: false,
  });
  return ready && stable === signature ? query.data : undefined;
}
