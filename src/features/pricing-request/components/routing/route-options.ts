/**
 * Options of the coordinator's pickers, facts only (HOP-DONG-API §3.1): a warehouse with its projected free room and
 * whether the request fits, a producer able to print the line with its lead time and who holds the plates. Nothing is
 * chosen for them; the previous route only prefills.
 */

import { PRICING_ROUTE_LABELS as R } from "@/constants/labels-pricing-request-form";
import { formatNumber } from "@/lib/format";

import type { ComboOption } from "@/components/shared/OptionCombobox";
import type { RoutingLine, RoutingWarehouse } from "../../types";

export function warehouseOptions(warehouses: readonly RoutingWarehouse[]): ComboOption[] {
  return warehouses.map((warehouse) => {
    const fits = warehouse.fitsRequest;
    const tag = !warehouse.active
      ? R.warehouseInactive
      : fits === true
        ? R.warehouseFits
        : fits === false
          ? R.warehouseShort
          : R.warehouseUnknown;
    return {
      value: warehouse.id,
      label: warehouse.name,
      detail:
        warehouse.projectedFreeM3 == null
          ? (warehouse.address ?? undefined)
          : R.warehouseFree(formatNumber(warehouse.projectedFreeM3)),
      tag,
      keywords: [warehouse.code],
      disabled: !warehouse.active,
    };
  });
}

export function producerOptions(line: RoutingLine): ComboOption[] {
  return line.producers.map((option) => {
    const lead = option.methodLeadDays ?? option.standardLeadDays;
    const tag = option.missingAddress
      ? R.noAddress
      : option.holdsPlates
        ? R.holdsPlates
        : option.plateHeldByOther
          ? R.plateElsewhere
          : undefined;
    return {
      value: option.producer.id,
      label: option.producer.name,
      detail: R.leadDays(lead),
      tag,
      keywords: [option.producer.code],
      disabled: option.missingAddress,
    };
  });
}

export const comboText = (
  ariaLabel: string,
  placeholder: string,
  search: string,
  empty: string,
) => ({
  ariaLabel,
  placeholder,
  search,
  loading: "…",
  empty,
  failed: R.producerNone,
  retry: R.cancel,
});
