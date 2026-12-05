"use client";

import { useWatch } from "react-hook-form";

import { QUOTE_PERMISSIONS, WAREHOUSE_PERMISSIONS } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { useCan } from "@/lib/auth";
import { useWarehouseOptions } from "@/lib/references/warehouse-options";
import { useQuoteWarehouseHints } from "@/features/quote/warehouse-availability-queries";
import { FormField } from "@/components/shared/FormField";
import { OptionCombobox } from "@/components/shared/OptionCombobox";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.originWarehouse;
const ID = "quote-origin-warehouse";
const DIRTY = { shouldDirty: true, shouldValidate: true } as const;

/**
 * VC-9 (HOP-DONG-API shipping-fee-2026-12-01 §1.7): the warehouse the goods are expected to leave from — only the start
 * of the route the budget prices . The real shipping warehouse is still chosen after the
 * contract is signed. Active warehouses only (`warehouse-warehouses:READ`, UI-only — Backend phải re-check: 404
 * WAREHOUSE_NOT_FOUND, 409 QUOTE_ORIGIN_WAREHOUSE_INACTIVE). A saved quote shows its warehouse by name even when the list
 * cannot be read.
 *
 * Owner decision 2026-12-06: the order ships from this warehouse unless Sales change it, so each warehouse carries a
 * short hint for the form's current lines — enough stock or x/y cartons, enough or short of room (BE
 * `POST /quotes/warehouse-availability`, `sales-quotes:UPDATE` only; any error shows no hint). The list keeps its order
 * and nothing is picked for Sales.
 */
export function QuoteOriginWarehouseField({
  form,
  savedName,
}: {
  form: UseFormReturn<QuoteFormValues>;
  /** `originWarehouseName` of the saved quote. */
  savedName?: string | null;
}) {
  const canRead = useCan(WAREHOUSE_PERMISSIONS.read);
  // UI-only — Backend phải re-check: both warehouse-availability endpoints are `sales-quotes:UPDATE`.
  const canAsk = useCan(QUOTE_PERMISSIONS.update);
  const warehouses = useWarehouseOptions(canRead);
  const value = useWatch({ control: form.control, name: "originWarehouseId" }) ?? "";
  const lines = useWatch({ control: form.control, name: "lines" });
  const hints = useQuoteWarehouseHints(lines, canRead && canAsk);
  const error = form.formState.errors.originWarehouseId?.message;
  const options = (warehouses.data ?? [])
    .filter((warehouse) => warehouse.active)
    .map((warehouse) => ({
      value: warehouse.warehouseId,
      label: warehouse.name,
      detail: warehouse.code,
      tag: hints.get(warehouse.warehouseId),
    }));
  const chosen = options.find((option) => option.value === value);
  const display = chosen ? chosen.label : value ? (savedName ?? "") : "";
  return (
    <FormField id={ID} label={L.label} required error={error} hint={canRead ? L.hint : L.noAccess}>
      <OptionCombobox
        openOnClick
        id={ID}
        text={{
          ariaLabel: L.label,
          placeholder: L.placeholder,
          search: L.search,
          loading: L.loading,
          empty: L.none,
          failed: L.failed,
          retry: QUOTE_FORM_LABELS.addressDialog.retry,
        }}
        displayValue={display}
        options={options}
        loading={warehouses.isPending}
        failed={warehouses.isError}
        onRetry={() => void warehouses.refetch()}
        onSelect={(next) => form.setValue("originWarehouseId", next, DIRTY)}
        onClear={() => form.setValue("originWarehouseId", "", DIRTY)}
        disabled={!canRead}
        hasError={!!error}
        describedBy={[error ? `${ID}-error` : null, `${ID}-hint`].filter(Boolean).join(" ")}
      />
    </FormField>
  );
}
