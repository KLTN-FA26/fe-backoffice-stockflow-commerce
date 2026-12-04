"use client";

import { useQuery } from "@tanstack/react-query";

import { QUOTE_PERMISSIONS } from "@/constants";
import { PRICING_KEYS, PRICING_LIMITS } from "@/constants/pricing-settings";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useCan } from "@/lib/auth";

import { checkLinePrices } from "../../line-price-check-api";

export const linePriceCheckKeys = {
  line: (signature: string) => [PRICING_KEYS.check, signature] as const,
};

// 14 BR-10 / D111: BE alone chooses reference at this line's cartons and applies the current threshold.
export function useLinePriceCheck(
  customerId: string,
  sku: string,
  cartonsText: string,
  priceText: string,
) {
  const canRead = useCan(QUOTE_PERMISSIONS.read);
  const signature = JSON.stringify([customerId, sku, cartonsText, priceText]);
  const stable = useDebouncedValue(signature, PRICING_LIMITS.debounceMs);
  const cartons = Number(cartonsText);
  const cartonPrice = Number(priceText);
  const ready =
    canRead &&
    !!customerId &&
    !!sku &&
    cartonsText.trim() !== "" &&
    priceText.trim() !== "" &&
    Number.isInteger(cartons) &&
    cartons > 0 &&
    Number.isFinite(cartonPrice) &&
    cartonPrice >= 0;
  const query = useQuery({
    queryKey: linePriceCheckKeys.line(signature),
    queryFn: ({ signal }) =>
      checkLinePrices({ customerId, lines: [{ sku, cartons, cartonPrice }] }, signal),
    enabled: ready && stable === signature,
    staleTime: 0,
    retry: false,
  });
  return {
    ...query,
    ready,
    line: ready && stable === signature ? query.data?.lines[0] : undefined,
  };
}
