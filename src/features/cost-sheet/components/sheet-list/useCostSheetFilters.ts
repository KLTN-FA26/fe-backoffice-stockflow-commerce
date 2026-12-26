"use client";

import { STORAGE_KEYS } from "@/constants/storage-keys";
import { COST_SHEET_LIST_STATES, MARGIN_LAYERS } from "@/constants/quote-costing";
import {
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";

import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

import type { ListCostSheetParams } from "../../api";

/** URL keys (state persistence: F5 and a shared link keep the filters); BE params of `GET /cost-sheets`. */
const PARSERS = {
  customer: parseAsString.withDefault(""),
  sku: parseAsString.withDefault(""),
  type: parseAsString.withDefault(""),
  state: parseAsStringLiteral(COST_SHEET_LIST_STATES),
  expiring: parseAsInteger,
  own: parseAsBoolean.withDefault(false),
  layer: parseAsStringLiteral(MARGIN_LAYERS),
  /** `?request=<pricingRequestId>`: the sheets entered for one pricing request (HOP-DONG-API §4.4). */
  request: parseAsString.withDefault(""),
};

export const COST_SHEET_COLUMN_KEYS = [
  "sku",
  "state",
  "customer",
  "productType",
  "pricingRequest",
  "unitCost",
  "band",
  "validUntil",
  "layer",
  "enteredAt",
  "actions",
] as const;
export type CostSheetColumn = (typeof COST_SHEET_COLUMN_KEYS)[number];
const LOCKED: readonly CostSheetColumn[] = ["sku", "actions"];
/**
 * "Nhập lúc" and "Khung" are off by default (the column menu turns them on): the list fits 1440 px with the status in
 * view, and the prices the band gives say more than its name, the same one on almost every row.
 */
const HIDDEN: readonly CostSheetColumn[] = ["enteredAt", "layer"];
const DEFAULTS: readonly CostSheetColumn[] = COST_SHEET_COLUMN_KEYS.filter(
  (column) => !HIDDEN.includes(column),
);
/** Joined the list on 25/12/2026: a stored choice of columns from before then shows it too. */
const ADDED: readonly CostSheetColumn[] = ["band"];

/** Filters of the sheets list, every one sent to the BE (server-paged); a change goes back to page 1. */
export function useCostSheetFilters(onChange: () => void) {
  const [values, setValues] = useQueryStates(PARSERS);
  const sku = useDebouncedValue(values.sku, 300).trim();
  const columns = useColumnVisibility(STORAGE_KEYS.adminCostSheetsColumns, COST_SHEET_COLUMN_KEYS, {
    defaults: DEFAULTS,
    locked: LOCKED,
    added: ADDED,
  });
  const hasFilters = Boolean(
    values.customer ||
    values.sku.trim() ||
    values.type ||
    values.state ||
    values.expiring !== null ||
    values.own ||
    values.layer ||
    values.request,
  );
  const params: Omit<ListCostSheetParams, "page" | "size" | "sort"> = {
    customerId: values.customer || undefined,
    sku: sku || undefined,
    printProductTypeId: values.type || undefined,
    state: values.state ?? undefined,
    expiringWithinDays: values.expiring ?? undefined,
    hasOwnBand: values.own ? true : undefined,
    layer: values.layer ?? undefined,
    pricingRequestId: values.request || undefined,
  };
  return {
    ...values,
    params,
    columns,
    hasFilters,
    set: (next: Partial<{ [K in keyof typeof PARSERS]: (typeof values)[K] | null }>) => {
      void setValues(next);
      onChange();
    },
    clear: () => {
      void setValues(null);
      onChange();
    },
  };
}

export type CostSheetFilters = ReturnType<typeof useCostSheetFilters>;
