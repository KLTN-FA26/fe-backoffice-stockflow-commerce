"use client";

import {
  PRICING_REQUEST_LABELS,
  PRICING_REQUEST_STATUS_LABELS,
} from "@/constants/labels-pricing-request";
import { PRICING_REQUEST_STATUSES } from "@/constants/quote-costing";

import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import type { PricingRequestStatus } from "../../types";
import type { PricingRequestListState } from "./usePricingRequestListState";

const L = PRICING_REQUEST_LABELS;
const F = L.filter;
const S = L.summary;

export const STATUS_OPTIONS = PRICING_REQUEST_STATUSES.map((value) => ({
  value,
  label: PRICING_REQUEST_STATUS_LABELS[value],
}));

/** Tìm theo số / khách; "Bộ lọc" là trạng thái (một giá trị); chip cho bước, hạn và phạm vi đặt từ header hoặc link. */
export function PricingRequestToolbar({ s }: { s: PricingRequestListState }) {
  const toggle = (value: PricingRequestStatus) => s.setStatus(s.status === value ? null : value);
  return (
    <ListToolbar<PricingRequestStatus, never, never>
      controlsIn="summary"
      statusInHeader
      search={s.q}
      onSearchChange={s.setQ}
      searchPlaceholder={F.search}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={s.status ? [s.status] : []}
      onToggleStatus={toggle}
      onClearStatuses={() => s.setStatus(null)}
      hasStatusFilter={s.status !== null}
      filterPanel={
        <ListFilterColumn
          title={S.status}
          searchPlaceholder={F.statusSearch}
          emptyText={F.empty}
          options={STATUS_OPTIONS}
          isChecked={(value) => value === s.status}
          onSelect={toggle}
        />
      }
      summaryItems={[
        {
          label: S.search,
          value: `“${s.q}”`,
          active: s.q.trim() !== "",
          onClear: () => s.setQ(""),
        },
        {
          label: S.status,
          value: s.status ? PRICING_REQUEST_STATUS_LABELS[s.status] : S.all,
          active: s.status !== null,
          onClear: () => s.setStatus(null),
        },
        {
          label: S.step,
          value: s.step ? L.steps[s.step] : S.all,
          active: s.step !== null,
          onClear: () => s.setStep(null),
        },
        {
          label: S.overdue,
          value: s.overdue ? F.overdueOnly : F.notOverdue,
          active: s.overdue !== null,
          onClear: () => s.setOverdue(null),
        },
        { label: S.mine, value: F.mine, active: s.mine === true, onClear: () => s.setMine(null) },
      ].filter((item) => item.active)}
      onResetAll={s.clearFilters}
      resetDisabled={!s.hasFilters}
    />
  );
}
