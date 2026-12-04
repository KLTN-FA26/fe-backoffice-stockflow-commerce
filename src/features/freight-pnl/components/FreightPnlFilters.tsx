"use client";

import { CUSTOMER_PERMISSIONS } from "@/constants";
import { FREIGHT_PNL_LABELS } from "@/constants/labels-freight-pnl";
import { useCan } from "@/lib/auth/components/Can";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { FilterChip } from "@/components/backoffice/FilterSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import type { FreightPnlFilterState } from "./useFreightPnlFilters";

const F = FREIGHT_PNL_LABELS.filters;
const LABEL = "text-ink-secondary text-[0.8125rem]";

/** Bộ lọc của báo cáo: kỳ theo tháng và khách — mọi ô ghi lên URL. */
export function FreightPnlFilters({ s }: { s: FreightPnlFilterState }) {
  const canPickCustomer = useCan(CUSTOMER_PERMISSIONS.read);
  return (
    <div className="mb-3 flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2">
        <Label htmlFor="freight-pnl-from" className={LABEL}>
          {F.fromMonth}
        </Label>
        <Input
          id="freight-pnl-from"
          type="month"
          value={s.period.months.from}
          onChange={(event) => s.setFromMonth(event.target.value)}
          className="h-8 w-[10.5rem]"
        />
        <Label htmlFor="freight-pnl-to" className={LABEL}>
          {F.toMonth}
        </Label>
        <Input
          id="freight-pnl-to"
          type="month"
          value={s.period.months.to}
          onChange={(event) => s.setToMonth(event.target.value)}
          className="h-8 w-[10.5rem]"
        />
      </div>
      {canPickCustomer ? (
        <CustomerPicker
          mode="filter"
          idPrefix="freight-pnl"
          value={s.customerId ?? ""}
          onChange={s.setCustomerId}
        />
      ) : (
        s.customerId && (
          <FilterChip label={F.customerChip} onClear={() => s.setCustomerId("")}>
            <CustomerName id={s.customerId} link={false} />
          </FilterChip>
        )
      )}
      {s.hasFilters && (
        <Button type="button" variant="ghost" size="xs" onClick={s.clear}>
          {F.clear}
        </Button>
      )}
    </div>
  );
}
