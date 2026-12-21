import { useQuery } from "@tanstack/react-query";

import { listTaxRatePeriods } from "./api";

export const taxRateKeys = { all: ["tax-rate-periods"] as const };

/** Nhóm thuế + mọi kỳ (ít dòng, không phân trang). */
export function useTaxRatePeriods(enabled = true) {
  return useQuery({
    queryKey: taxRateKeys.all,
    queryFn: ({ signal }) => listTaxRatePeriods(signal),
    enabled,
  });
}
