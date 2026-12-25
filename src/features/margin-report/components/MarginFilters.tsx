"use client";

import { CUSTOMER_PERMISSIONS } from "@/constants";
import { useCan } from "@/lib/auth/components/Can";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { FilterChip, FilterSelect } from "@/components/backoffice/FilterSelect";
import { DatePicker } from "@/components/shared/DatePicker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

import { MARGIN_REPORT_LABELS } from "@/constants/labels-margin-report";
import { PRICE_ZONE_LABELS } from "@/constants/labels-quote-costing";
import { PRICE_ZONES } from "@/constants/quote-costing";

import type { ReactNode } from "react";
import type { FilterOption } from "../selectors";
import type { MarginFilterState } from "./useMarginFilters";

const F = MARGIN_REPORT_LABELS.filters;
const LABEL = "text-ink-secondary text-[0.8125rem]";
const ZONE_OPTIONS = PRICE_ZONES.map((zone) => ({ value: zone, label: PRICE_ZONE_LABELS[zone] }));

/**
 * Bộ lọc của báo cáo — kỳ, Sale, khách, loại in, vùng giá, chỉ dưới giá vốn; mọi ô ghi lên URL với tên tham số BE. Sale và
 * loại in lấy từ số tổng của kỳ (chỉ ai / loại nào có số liệu), nên không cần quyền danh mục người dùng hay loại in.
 */
export function MarginFilters({
  s,
  sales,
  types,
  actions,
}: {
  s: MarginFilterState;
  sales: readonly FilterOption[];
  types: readonly FilterOption[];
  actions?: ReactNode;
}) {
  const canPickCustomer = useCan(CUSTOMER_PERMISSIONS.read);
  return (
    <div className="mb-3 flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2">
        <Label htmlFor="margin-report-from" className={LABEL}>
          {F.from}
        </Label>
        <DatePicker
          id="margin-report-from"
          quickKind="past"
          value={s.period.range.from}
          onChange={s.setFrom}
          className="h-8 w-[10.5rem]"
        />
        <Label htmlFor="margin-report-to" className={LABEL}>
          {F.to}
        </Label>
        <DatePicker
          id="margin-report-to"
          quickKind="past"
          value={s.period.range.to}
          onChange={s.setTo}
          className="h-8 w-[10.5rem]"
        />
      </div>
      <FilterSelect
        id="margin-report-sales"
        label={F.sales}
        allLabel={F.salesAll}
        value={s.filter.salesUserId ?? null}
        options={sales}
        onChange={s.setSalesUserId}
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
            idPrefix="margin-report"
            value={s.filter.customerId ?? ""}
            onChange={s.setCustomerId}
          />
        </div>
      ) : (
        s.filter.customerId && (
          <FilterChip label={F.customerChip} onClear={() => s.setCustomerId("")}>
            <CustomerName id={s.filter.customerId} link={false} />
          </FilterChip>
        )
      )}
      <FilterSelect
        id="margin-report-type"
        label={F.type}
        allLabel={F.typeAll}
        value={s.filter.printProductTypeId ?? null}
        options={types}
        onChange={s.setPrintProductTypeId}
      />
      <FilterSelect
        id="margin-report-zone"
        label={F.zone}
        allLabel={F.zoneAll}
        value={s.filter.zone ?? null}
        options={ZONE_OPTIONS}
        onChange={s.setZone}
      />
      <div className="flex items-center gap-2">
        <Checkbox
          id="margin-report-below-cost"
          checked={s.filter.belowCostOnly === true}
          onCheckedChange={(checked) => s.setBelowCostOnly(checked === true)}
        />
        <Label htmlFor="margin-report-below-cost" className={LABEL}>
          {F.belowCostOnly}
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
