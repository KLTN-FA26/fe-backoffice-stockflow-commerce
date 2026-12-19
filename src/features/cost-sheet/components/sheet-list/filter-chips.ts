import { COST_SHEET_STATE_LABELS, MARGIN_LAYER_LABELS } from "@/constants/labels-quote-costing";
import { COST_SHEET_LABELS } from "@/constants/labels-cost-sheet";

import type { CostSheet } from "../../types";
import type { CostSheetFilters } from "./useCostSheetFilters";

const L = COST_SHEET_LABELS;
const S = L.summary;

const chip = (active: boolean, label: string, value: string, onClear: () => void) =>
  active ? [{ label, value, active: true, onClear }] : [];

/** The list's active filters as summary chips, each named from the rows on screen when it can be. */
export function filterChips(
  filters: CostSheetFilters,
  rows: readonly CostSheet[],
  typeOptions: readonly { value: string; label: string }[],
) {
  return [
    ...chip(!!filters.sku.trim(), S.sku, `“${filters.sku.trim()}”`, () =>
      filters.set({ sku: null }),
    ),
    ...chip(
      !!filters.customer,
      S.customer,
      rows.find((s) => s.customerId === filters.customer)?.customerName ?? S.filtered,
      () => filters.set({ customer: null }),
    ),
    ...chip(
      !!filters.type,
      S.type,
      typeOptions.find((o) => o.value === filters.type)?.label ?? "",
      () => filters.set({ type: null }),
    ),
    ...chip(
      !!filters.state,
      S.state,
      filters.state ? COST_SHEET_STATE_LABELS[filters.state] : "",
      () => filters.set({ state: null }),
    ),
    ...chip(filters.expiring !== null, S.expiring, L.days(String(filters.expiring ?? "")), () =>
      filters.set({ expiring: null }),
    ),
    ...chip(filters.own, S.own, S.yes, () => filters.set({ own: null })),
    ...chip(
      !!filters.request,
      S.request,
      rows.find((s) => s.pricingRequestId === filters.request)?.pricingRequestNumber ?? S.filtered,
      () => filters.set({ request: null }),
    ),
    ...chip(!!filters.layer, S.layer, filters.layer ? MARGIN_LAYER_LABELS[filters.layer] : "", () =>
      filters.set({ layer: null }),
    ),
  ];
}
