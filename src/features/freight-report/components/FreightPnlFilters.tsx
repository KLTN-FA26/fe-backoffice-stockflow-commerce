"use client";

import { CUSTOMER_PERMISSIONS } from "@/constants";
import { FREIGHT_REPORT_LABELS } from "@/constants/labels-freight";

import { useCan } from "@/lib/auth/components/Can";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { FilterChip } from "@/components/backoffice/FilterSelect";
import { DatePicker } from "@/components/shared/DatePicker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

import type { FreightPnlFilterState } from "./useFreightPnlFilters";

const F = FREIGHT_REPORT_LABELS.filters;
const LABEL = "text-ink-secondary text-[0.8125rem]";

/**
 * Kỳ (từ ngày – đến ngày, giờ Việt Nam) và khách của báo cáo — mọi ô ghi lên URL với tên tham số BE. Người không đọc được
 * danh mục khách (Kế toán có, Quản lý kinh doanh có) vẫn thấy chip khách đang lọc từ link để bỏ.
 */
export function FreightPnlFilters({ s }: { s: FreightPnlFilterState }) {
  const canPickCustomer = useCan(CUSTOMER_PERMISSIONS.read);
  return (
    <div className="mb-3 flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2">
        <Label htmlFor="freight-pnl-from" className={LABEL}>
          {F.from}
        </Label>
        <DatePicker
          id="freight-pnl-from"
          quickKind="past"
          value={s.period.range.from}
          onChange={s.setFrom}
          className="h-8 w-[10.5rem]"
        />
        <Label htmlFor="freight-pnl-to" className={LABEL}>
          {F.to}
        </Label>
        <DatePicker
          id="freight-pnl-to"
          quickKind="past"
          value={s.period.range.to}
          onChange={s.setTo}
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
