"use client";

import { SAMPLE_QUEUE_LABELS } from "@/constants";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";

import type { HeaderFilterOption } from "@/components/shared/ColumnHeaderFilter";
import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { SampleQueueListState } from "./useSampleQueueState";

const Q = SAMPLE_QUEUE_LABELS;
const ALL = Q.allOption;

/**
 * Bộ lọc "Việc mẫu in" (Mode A, thanh cấu hình kiểu Vercel): nút "Bộ lọc" mở cột Đơn vị sản xuất (chỉ khi người xem có
 * `production-dispatch:READ` — `producers` null) và ô Khách hàng (lọc, mọi trạng thái); chip của bộ lọc đang bật.
 */
export function SampleQueueToolbar({
  state,
  producers,
}: {
  state: SampleQueueListState;
  producers: HeaderFilterOption[] | null;
}) {
  const producerLabel = (id: string) => producers?.find((p) => p.value === id)?.label ?? id;
  const items: ListSummaryItem[] = [
    {
      label: Q.producerFilter,
      value: state.producerId ? producerLabel(state.producerId) : ALL,
      active: state.producerId !== null,
      onClear: () => state.setProducerId(null),
    },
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
        <>
          {producers && producers.length > 0 && (
            <ListFilterColumn
              title={Q.producerFilter}
              searchPlaceholder={Q.optionSearch}
              emptyText={Q.optionEmpty}
              options={producers}
              isChecked={(option) => option === state.producerId}
              onSelect={(option) =>
                state.setProducerId(option === state.producerId ? null : option)
              }
            />
          )}
          <section aria-label={Q.customerFilter} className="min-w-0 px-5 py-3">
            <CustomerPicker
              idPrefix="sample-queue"
              value={state.customerId ?? ""}
              onChange={(id) => state.setCustomerId(id || null)}
              mode="filter"
            />
          </section>
        </>
      }
      hasPanelFilter={state.hasFilters}
      onClearPanelFilters={state.reset}
      summaryItems={items.filter((item) => item.active)}
      onResetAll={state.reset}
      resetDisabled={!state.hasFilters}
    />
  );
}
