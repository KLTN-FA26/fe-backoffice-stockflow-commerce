"use client";

import { WAREHOUSE_PERMISSIONS } from "@/constants";
import { useCan } from "@/lib/auth/components/Can";
import { useWarehouseDirectory } from "@/lib/references/warehouse-options";
import { FilterChip, FilterSelect } from "@/components/backoffice/FilterSelect";
import { DatePicker } from "@/components/shared/DatePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { LOT_TRACE_LABELS } from "../labels";

import type { Lot } from "../types";
import type { LotTraceFilterState } from "./useLotTraceFilters";

const F = LOT_TRACE_LABELS.filters;
const LABEL = "text-ink-secondary text-[0.8125rem]";

/** Kho để lọc: danh mục kho khi đọc được, không thì kho nhận của các lô trên trang; kho đang lọc luôn có mặt. */
function useWarehouseChoices(rows: readonly Lot[], current: string | null) {
  const canReadWarehouses = useCan(WAREHOUSE_PERMISSIONS.read);
  const directory = useWarehouseDirectory(canReadWarehouses);
  const options = new Map<string, string>();
  for (const w of directory.data ?? [])
    options.set(w.warehouseId, [w.code, w.name].filter(Boolean).join(" · "));
  for (const lot of rows) {
    if (lot.receivingWarehouseId && !options.has(lot.receivingWarehouseId))
      options.set(
        lot.receivingWarehouseId,
        lot.receivingWarehouseName ??
          lot.receivingWarehouseCode ??
          lot.receivingWarehouseId.slice(0, 8),
      );
  }
  if (current && !options.has(current)) options.set(current, current.slice(0, 8));
  return [...options].map(([value, label]) => ({ value, label }));
}

function TextFilter({
  id,
  label,
  placeholder,
  value,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={id} className={LABEL}>
        {label}
      </Label>
      <Input
        id={id}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 w-36 font-mono"
      />
    </div>
  );
}

/** Bộ lọc danh sách lô (§E10): SKU, mã lô, kho, ngày có biến động; đơn chỉ đến từ liên kết (chip bỏ được). */
export function LotTraceFilters({ s, rows }: { s: LotTraceFilterState; rows: readonly Lot[] }) {
  const v = s.values;
  const warehouses = useWarehouseChoices(rows, v.warehouseId);
  return (
    <div className="mb-3 flex flex-wrap items-center gap-3">
      <TextFilter
        id="lot-sku"
        label={F.sku}
        placeholder={F.skuPlaceholder}
        value={v.sku ?? ""}
        onChange={(value) => s.set("sku", value)}
      />
      <TextFilter
        id="lot-number"
        label={F.lotNumber}
        placeholder={F.lotNumberPlaceholder}
        value={v.lotNumber ?? ""}
        onChange={(value) => s.set("lotNumber", value)}
      />
      <FilterSelect
        id="lot-warehouse"
        label={F.warehouse}
        allLabel={F.warehouseAll}
        value={v.warehouseId}
        options={warehouses}
        onChange={(value) => s.set("warehouseId", value)}
      />
      <div className="flex items-center gap-2">
        <Label htmlFor="lot-from" className={LABEL}>
          {F.from}
        </Label>
        <DatePicker
          id="lot-from"
          quickKind="past"
          clearable
          value={v.from ?? ""}
          onChange={(value) => s.set("from", value)}
          className="h-8 w-[10.5rem]"
        />
        <Label htmlFor="lot-to" className={LABEL}>
          {F.to}
        </Label>
        <DatePicker
          id="lot-to"
          quickKind="past"
          clearable
          value={v.to ?? ""}
          onChange={(value) => s.set("to", value)}
          className="h-8 w-[10.5rem]"
        />
      </div>
      {v.orderId && (
        <FilterChip label={F.orderChip} onClear={() => s.set("orderId", null)}>
          <span className="font-mono" title={v.orderId}>
            {v.orderId.slice(0, 8)}
          </span>
        </FilterChip>
      )}
      {s.hasFilters && (
        <Button type="button" variant="ghost" size="xs" onClick={s.clear}>
          {F.clear}
        </Button>
      )}
    </div>
  );
}
