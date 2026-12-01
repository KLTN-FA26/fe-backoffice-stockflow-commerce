"use client";

import { MapPinned } from "lucide-react";

import { ASSISTANT_ERROR_CODES, ASSISTANT_PERMISSIONS } from "@/constants/assistant";
import { CARTON_TIMELINE_WITHHELD_LABELS, CARTON_WHERE_LABELS } from "@/constants/labels-assistant";
import { ASSISTANT_CARTON_LABELS as L } from "@/constants/labels-assistant-slots";

import { DetailSection } from "@/components/shared/DetailSection";
import { Notice } from "@/components/shared/Notice";
import { Skeleton } from "@/components/shared/Skeleton";

import { useAssistantGate } from "../../gate";
import { useCartonInvestigation } from "../../queries";
import { assistantErrorMessage, errorCodeOf, isForbidden, labelOf } from "../../selectors";
import { SlotLoadError } from "./SlotLoadError";

import type { CartonInvestigation } from "../../types";

/** Lỗi có câu riêng (contract §3.2): thùng ở kho khác (403) hoặc LPN không có (404) — báo, không ẩn. */
const EXPLAINED: readonly string[] = [
  ASSISTANT_ERROR_CODES.outOfDataScope,
  ASSISTANT_ERROR_CODES.stockPackageNotFound,
];

function WhereToLookList({ data }: { data: CartonInvestigation }) {
  return (
    <div className="space-y-2">
      {data.whereToLook.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{L.empty}</p>
      ) : (
        <ol className="divide-y divide-(--table-line)">
          {data.whereToLook.map((place, index) => (
            <li
              key={`${place.locationCode}-${index}`}
              className="flex flex-wrap items-baseline gap-x-3 py-2 text-[0.8125rem] first:pt-0 last:pb-0"
            >
              <span className="text-ink-primary font-[family-name:var(--font-mono)]">
                {place.locationCode}
              </span>
              <span className="text-ink-primary font-medium">
                {labelOf(CARTON_WHERE_LABELS, place.why)}
              </span>
              <span className="text-ink-tertiary text-xs">{place.detail}</span>
            </li>
          ))}
        </ol>
      )}
      {data.timelineWithheld != null && (
        <p className="text-ink-tertiary text-xs">
          {CARTON_TIMELINE_WITHHELD_LABELS[data.timelineWithheld]}
        </p>
      )}
    </div>
  );
}

/**
 * "Nên tìm ở đâu" (contract §3.2) — khe đầu panel chi tiết thùng. Chỉ phần `whereToLook`: lịch sử và việc đang mở đã có
 * trong panel (`CartonHistory`, `CartonWork`), không lặp lại.
 */
export function CartonWhereToLook({ lpn }: { lpn: string }) {
  // Backend phải re-check: `@RequiresPermission(inventory-stock-packages:READ)` + phạm vi kho
  const enabled = useAssistantGate(ASSISTANT_PERMISSIONS.cartonInvestigation);
  const query = useCartonInvestigation(lpn, enabled);
  if (!enabled) return null;
  const code = query.isError ? errorCodeOf(query.error) : null;
  const explained = code !== null && EXPLAINED.includes(code);
  if (query.isError && isForbidden(query.error) && !explained) return null;
  return (
    // `DetailSection` có icon: cùng nhịp với các mục khác của panel thùng (`CartonInfo`, `CartonWork`)
    <DetailSection title={L.title} icon={MapPinned}>
      <p className="text-ink-tertiary mb-2 text-xs">{L.description}</p>
      {query.isPending ? (
        <div aria-busy="true" aria-label={L.loading} className="space-y-2">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      ) : explained ? (
        <Notice tone="warning">{assistantErrorMessage(query.error)}</Notice>
      ) : query.isError ? (
        <SlotLoadError
          error={query.error}
          retryLabel={L.retry}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <WhereToLookList data={query.data} />
      )}
    </DetailSection>
  );
}
