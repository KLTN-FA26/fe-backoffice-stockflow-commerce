/**
 * Hint beside the quote's "Kho dự kiến xuất" — query hook (owner decision 2026-12-06). Asked with the form's current
 * lines once Sales stop editing them for a beat; only for a `sales-quotes:UPDATE` holder (a Sales Manager gets 403).
 * Any failure (403, 409 CARTON_SPEC_MISSING, 429, network) shows nothing and never blocks the form: no retry, no toast.
 */

import { useQuery } from "@tanstack/react-query";

import { QUOTE_WAREHOUSE_HINT } from "@/constants";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

import { quoteKeys } from "./queries";
import { checkWarehouseAvailability } from "./warehouse-availability-api";
import { quoteWarehouseAvailabilityInputSchema } from "./warehouse-availability-schemas";
import { availabilityInput, warehouseHint } from "./warehouse-availability-selectors";

export const warehouseAvailabilityKeys = {
  all: [...quoteKeys.all, "warehouse-availability"] as const,
  lines: (key: string) => [...warehouseAvailabilityKeys.all, "lines", key] as const,
};

const NONE: ReadonlyMap<string, string> = new Map();

/** Hint per warehouse id; empty while there is nothing to ask, while loading, or on any error. */
export function useQuoteWarehouseHints(
  lines: readonly { sku?: string; cartons?: string }[] | undefined,
  enabled: boolean,
): ReadonlyMap<string, string> {
  const input = enabled ? availabilityInput(lines ?? []) : null;
  // A string, so the debounce settles on the lines' content rather than on a new array each render.
  const key = useDebouncedValue(
    input ? JSON.stringify(input) : "",
    QUOTE_WAREHOUSE_HINT.debounceMs,
  );
  const query = useQuery({
    queryKey: warehouseAvailabilityKeys.lines(key),
    queryFn: ({ signal }) =>
      checkWarehouseAvailability(
        quoteWarehouseAvailabilityInputSchema.parse(JSON.parse(key)),
        signal,
      ),
    enabled: enabled && key !== "" && input !== null,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 30_000,
  });
  if (!input || !query.data) return NONE;
  return new Map(
    query.data.warehouses.map((option) => [option.warehouseId, warehouseHint(option)]),
  );
}
