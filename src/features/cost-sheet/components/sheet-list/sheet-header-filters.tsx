"use client";

import { MARGIN_LAYERS } from "@/constants/quote-costing";
import { MARGIN_LAYER_LABELS, COST_SHEET_STATE_LABELS } from "@/constants/labels-quote-costing";
import { COST_SHEET_LIST_STATES } from "../../local-constants";
import { CUSTOMER_PERMISSIONS } from "@/constants";
import { COST_SHEET_LABELS } from "@/constants/labels-cost-sheet";
import { useCan } from "@/lib/auth/components/Can";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import {
  ColumnFilterButton,
  HeaderFilterPopover,
  HeaderOptionFilter,
} from "@/components/shared/ColumnHeaderFilter";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";

import { NOTE } from "../shared";

import type { ReactNode } from "react";
import type { CostSheetFilters } from "./useCostSheetFilters";

const L = COST_SHEET_LABELS;
const F = L.filter;
const STATE_OPTIONS = COST_SHEET_LIST_STATES.map((value) => ({
  value,
  label: COST_SHEET_STATE_LABELS[value],
}));
const LAYER_OPTIONS = MARGIN_LAYERS.map((value) => ({ value, label: MARGIN_LAYER_LABELS[value] }));

/** `GET /customers` refuses the Accountant: without the directory, the row menu filters by customer instead. */
function CustomerFilter({ filters }: { filters: CostSheetFilters }) {
  const canPick = useCan(CUSTOMER_PERMISSIONS.read);
  return (
    <HeaderFilterPopover
      label={L.col.customer.toLowerCase()}
      active={filters.customer !== ""}
      onClear={() => filters.set({ customer: null })}
      className="w-80"
    >
      <div className="px-1 pt-1">
        {canPick ? (
          <CustomerPicker
            idPrefix="cost-sheet-filter"
            mode="filter"
            value={filters.customer}
            onChange={(id) => filters.set({ customer: id || null })}
          />
        ) : (
          <p className={NOTE}>{F.customerNoPicker}</p>
        )}
      </div>
    </HeaderFilterPopover>
  );
}

/** "Hết hạn trong N ngày": whole days 0–3650, as the BE's `@Min(0)` takes. */
function ExpiringFilter({ filters }: { filters: CostSheetFilters }) {
  return (
    <HeaderFilterPopover
      label={L.col.validUntil.toLowerCase()}
      active={filters.expiring !== null}
      onClear={() => filters.set({ expiring: null })}
    >
      <div className="space-y-1 px-2 pt-1">
        <Label htmlFor="cost-sheet-expiring" className="text-ink-secondary text-xs">
          {F.expiring}
        </Label>
        <Input
          id="cost-sheet-expiring"
          inputMode="numeric"
          value={filters.expiring === null ? "" : String(filters.expiring)}
          onChange={(e) => {
            const raw = e.target.value.trim();
            if (raw === "") filters.set({ expiring: null });
            else if (/^\d{1,4}$/.test(raw)) filters.set({ expiring: Number(raw) });
          }}
          className={`${FORM_INPUT_CLASS} text-right tabular-nums`}
        />
      </div>
    </HeaderFilterPopover>
  );
}

function LayerFilter({ filters }: { filters: CostSheetFilters }) {
  return (
    <HeaderFilterPopover
      label={F.layer}
      active={filters.layer !== null || filters.own}
      onClear={() => filters.set({ layer: null, own: null })}
    >
      <div className="space-y-2 px-2 pt-1">
        <div className="flex items-center gap-2">
          <Checkbox
            id="cost-sheet-own"
            checked={filters.own}
            onCheckedChange={(checked) => filters.set({ own: checked === true ? true : null })}
          />
          <Label htmlFor="cost-sheet-own" className="text-xs">
            {F.ownBand}
          </Label>
        </div>
        {LAYER_OPTIONS.map((option) => (
          <div key={option.value} className="flex items-center gap-2">
            <Checkbox
              id={`cost-sheet-layer-${option.value}`}
              checked={filters.layer === option.value}
              onCheckedChange={(checked) =>
                filters.set({ layer: checked === true ? option.value : null })
              }
            />
            <Label htmlFor={`cost-sheet-layer-${option.value}`} className="text-xs">
              {option.label}
            </Label>
          </div>
        ))}
      </div>
    </HeaderFilterPopover>
  );
}

/** Header filters of every filterable column (backoffice-erp-ui §5), all sent to the BE. */
export function costSheetHeaderFilters(
  filters: CostSheetFilters,
  typeOptions: readonly { value: string; label: string }[],
): Partial<Record<string, ReactNode>> {
  return {
    sku: (
      <ColumnFilterButton
        label={L.col.sku}
        value={filters.sku}
        placeholder={F.sku}
        onChange={(value) => filters.set({ sku: value || null })}
      />
    ),
    customer: <CustomerFilter filters={filters} />,
    productType: (
      <HeaderOptionFilter
        label={L.col.productType.toLowerCase()}
        value={filters.type || null}
        options={typeOptions}
        onChange={(value) => filters.set({ type: value })}
        searchPlaceholder={F.typeSearch}
        emptyLabel={F.typeEmpty}
      />
    ),
    validUntil: <ExpiringFilter filters={filters} />,
    state: (
      <HeaderOptionFilter
        label={F.state}
        value={filters.state}
        options={STATE_OPTIONS}
        onChange={(value) =>
          filters.set({ state: STATE_OPTIONS.find((o) => o.value === value)?.value ?? null })
        }
        searchPlaceholder={F.state}
        emptyLabel={F.typeEmpty}
      />
    ),
    layer: <LayerFilter filters={filters} />,
  };
}
