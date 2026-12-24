"use client";

import { SAMPLE_QUEUE_LABELS } from "@/constants";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { ListFilterSection, ListToolbar } from "@/components/shared/ListToolbar";

import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { SampleQueueListState } from "./useSampleQueueState";

const Q = SAMPLE_QUEUE_LABELS;
const ALL = Q.allOption;

/**
 * Bộ lọc "Việc mẫu in" (Mode A, thanh cấu hình kiểu Vercel): nút "Bộ lọc" mở ô Khách hàng (lọc, mọi trạng thái); chip của
 * bộ lọc đang bật.
 */
export function SampleQueueToolbar({ state }: { state: SampleQueueListState }) {
  const items: ListSummaryItem[] = [
    {
      label: Q.customerFilter,
      value: state.customerId ? <CustomerName id={state.customerId} link={false} /> : ALL,
      active: state.customerId !== null,
      onClear: () => state.setCustomerId(null),
    },
  ];
  return (
    <ListToolbar<string, string, string>
      controlsIn="summary"
      filterPanel={
        <ListFilterSection title={Q.customerFilter}>
          <CustomerPicker
            idPrefix="sample-queue"
            value={state.customerId ?? ""}
            onChange={(id) => state.setCustomerId(id || null)}
            mode="filter"
            labelHidden
          />
        </ListFilterSection>
      }
      hasPanelFilter={state.hasFilters}
      onClearPanelFilters={state.reset}
      summaryItems={items.filter((item) => item.active)}
      onResetAll={state.reset}
      resetDisabled={!state.hasFilters}
    />
  );
}
