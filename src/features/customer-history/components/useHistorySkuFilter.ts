import { parseAsArrayOf, parseAsString, useQueryState } from "nuqs";

import { CUSTOMER_HISTORY_MAX_SKUS } from "@/constants/labels-customer-history";

/** URL key of the SKU filter (state-persistence: filters live in the URL; own key, beside the tab's other filters). */
export const HISTORY_SKU_PARAM = "historySku";
const LIST = parseAsArrayOf(parseAsString).withDefault([]);

/**
 * The SKUs asked of the BE (`skus`, the only filter it takes). Empty = its default (the 50 sold most recently). At most
 * `CUSTOMER_HISTORY_MAX_SKUS`: more is 400 at the BE, so a further pick is ignored.
 */
export function useHistorySkuFilter() {
  const [skus, setSkus] = useQueryState(HISTORY_SKU_PARAM, LIST);
  return {
    skus,
    toggle: (sku: string) =>
      void setSkus((current) =>
        current.includes(sku)
          ? current.filter((s) => s !== sku)
          : current.length >= CUSTOMER_HISTORY_MAX_SKUS
            ? current
            : [...current, sku],
      ),
    clear: () => void setSkus(null),
  };
}

export type HistorySkuFilter = ReturnType<typeof useHistorySkuFilter>;
