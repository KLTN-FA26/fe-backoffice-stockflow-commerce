import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getEffectiveRules, listVariantRules } from "./rules-api";
import { printMethodKeys } from "./queries";

/** Dưới gốc `product-print-methods`: mọi thay đổi cách in / ma trận / ngoại lệ làm mới kết quả tra. */
export const ruleKeys = {
  all: [...printMethodKeys.all, "rules"] as const,
  effective: (sku: string) => [...printMethodKeys.all, "rules", "effective", sku] as const,
  exceptions: (variantId: string) => [...printMethodKeys.all, "rules", "exceptions", variantId] as const,
};

export function useEffectiveRules(sku: string) {
  return useQuery({
    queryKey: ruleKeys.effective(sku),
    queryFn: ({ signal }) => getEffectiveRules(sku, signal),
    ...QUERY_TIMES.detail,
    enabled: Boolean(sku),
    retry: false,
  });
}

export function useVariantRules(variantId: string | undefined) {
  return useQuery({
    queryKey: ruleKeys.exceptions(variantId ?? ""),
    queryFn: ({ signal }) => listVariantRules(variantId ?? "", signal),
    ...QUERY_TIMES.list,
    enabled: Boolean(variantId),
  });
}
