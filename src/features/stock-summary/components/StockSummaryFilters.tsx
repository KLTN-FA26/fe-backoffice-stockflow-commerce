"use client";

import { CUSTOMER_PERMISSIONS, WAREHOUSE_PERMISSIONS } from "@/constants";
import { useCan } from "@/lib/auth/components/Can";
import { useWarehouseDirectory } from "@/lib/references/warehouse-options";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { FilterChip, FilterSelect } from "@/components/backoffice/FilterSelect";
import { DatePicker } from "@/components/shared/DatePicker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { STOCK_SUMMARY_LABELS } from "../labels";
import { warehouseLabel } from "../selectors";

import type { ReactNode } from "react";
import type { StockSummaryRow } from "../types";
import type { StockSummaryFilterState } from "./useStockSummaryFilters";

const F = STOCK_SUMMARY_LABELS.filters;
const LABEL = "text-ink-secondary text-[0.8125rem]";

/**
 * Danh sách kho để lọc: danh mục kho khi người xem đọc được (`warehouse-warehouses:READ`); không thì các kho đang có
 * trên trang (Kế toán / Quản lý kinh doanh không giữ quyền danh mục kho). Kho đang lọc luôn có trong danh sách.
 */
function useWarehouseChoices(rows: readonly StockSummaryRow[], current: string | null) {
  const canReadWarehouses = useCan(WAREHOUSE_PERMISSIONS.read);
  const directory = useWarehouseDirectory(canReadWarehouses);
  const options = new Map<string, string>();
  for (const w of directory.data ?? [])
    options.set(w.warehouseId, [w.code, w.name].filter(Boolean).join(" · "));
  for (const row of rows) {
    if (row.warehouseId && !options.has(row.warehouseId))
      options.set(row.warehouseId, warehouseLabel(row));
  }
  if (current && !options.has(current)) options.set(current, current.slice(0, 8));
  return [...options].map(([value, label]) => ({ value, label }));
}

/** Bộ lọc của báo cáo (§E9) — mọi ô ghi lên URL với tên tham số BE. */
export function StockSummaryFilters({
  s,
  rows,
  actions,
}: {
  s: StockSummaryFilterState;
  rows: readonly StockSummaryRow[];
  actions?: ReactNode;
}) {
  const canPickCustomer = useCan(CUSTOMER_PERMISSIONS.read);
  const warehouses = useWarehouseChoices(rows, s.warehouseId);
  return (
    <div className="mb-3 flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2">
        <Label htmlFor="stock-summary-from" className={LABEL}>
          {F.from}
        </Label>
        <DatePicker
          id="stock-summary-from"
          quickKind="past"
          value={s.period.range.from}
          onChange={s.setFrom}
          className="h-8 w-[10.5rem]"
        />
        <Label htmlFor="stock-summary-to" className={LABEL}>
          {F.to}
        </Label>
        <DatePicker
          id="stock-summary-to"
          quickKind="past"
          value={s.period.range.to}
          onChange={s.setTo}
          className="h-8 w-[10.5rem]"
        />
      </div>
      <FilterSelect
        id="stock-summary-warehouse"
        label={F.warehouse}
        allLabel={F.warehouseAll}
        value={s.warehouseId}
        options={warehouses}
        onChange={s.setWarehouseId}
      />
      {canPickCustomer ? (
        <div className="flex items-center gap-2">
          {/* The picker keeps its own (hidden) label for screen readers */}
          <span aria-hidden className={LABEL}>
            {F.customerChip}
          </span>
          <CustomerPicker
            mode="filter"
            labelHidden
            idPrefix="stock-summary"
            value={s.customerId ?? ""}
            onChange={s.setCustomerId}
          />
        </div>
      ) : (
        s.customerId && (
          <FilterChip label={F.customerChip} onClear={() => s.setCustomerId("")}>
            <CustomerName id={s.customerId} link={false} />
          </FilterChip>
        )
      )}
      <div className="flex items-center gap-2">
        <Label htmlFor="stock-summary-sku" className={LABEL}>
          {F.sku}
        </Label>
        <Input
          id="stock-summary-sku"
          value={s.skuDraft}
          placeholder={F.skuPlaceholder}
          onChange={(event) => s.setSku(event.target.value)}
          className="border-border-default bg-bg-surface h-8 w-40 font-mono"
        />
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id="stock-summary-zero"
          checked={s.includeZero}
          onCheckedChange={(checked) => s.setIncludeZero(checked === true)}
        />
        <Label htmlFor="stock-summary-zero" className={LABEL}>
          {F.includeZero}
        </Label>
      </div>
      {s.hasFilters && (
        <Button type="button" variant="ghost" size="xs" onClick={s.clear}>
          {F.clear}
        </Button>
      )}
      {actions ? <div className="ml-auto">{actions}</div> : null}
    </div>
  );
}
