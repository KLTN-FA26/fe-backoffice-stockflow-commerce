"use client";

import { ASSISTANT_LABELS, ASSISTANT_SEVERITY_LABELS } from "@/constants/labels-assistant";
import { ASSISTANT_WORK_QUEUE_LABELS as L } from "@/constants/labels-assistant-slots";

import { Skeleton } from "@/components/shared/Skeleton";

import { labelOf, safeAdminHref, sectionCount, severityTone } from "../../../selectors";
import { AssistantChip } from "../../AssistantChip";
import { AssistantLink } from "../../AssistantLink";
import { SlotLoadError } from "../SlotLoadError";
import { useVisibleWorkQueue } from "./use-visible-work-queue";

import type { WorkQueueSection } from "../../../types";

/** Một ô của dải: chấm mức độ + tên + số (section lỗi / không đếm → không số), link "Xem tất cả" khi href an toàn. */
function SectionPill({ section }: { section: WorkQueueSection }) {
  const count = sectionCount(section);
  const label = section.failed
    ? `${section.title}: ${ASSISTANT_LABELS.failedSection}`
    : count === null
      ? section.title
      : `${section.title} ${count}`;
  return (
    <li className="shrink-0" title={labelOf(ASSISTANT_SEVERITY_LABELS, section.severity)}>
      <AssistantLink href={safeAdminHref(section.href)} className="rounded-(--r-sm)">
        <AssistantChip
          tone={section.failed ? "muted" : severityTone(section.severity)}
          label={label}
        />
      </AssistantLink>
    </li>
  );
}

/**
 * Tóm tắt đầu ca trên sơ đồ kho (kế hoạch v2 §1b; contract §3.1 với `warehouse` = tiền tố mã kho của URL — "a code
 * prefix, any case"). Biến thể GỌN: một dải cao `h-8` (chấm + tên + số mỗi section), khung chờ cũng một hàng thấp, để
 * khung bản đồ (`h-[calc(100dvh-5.5rem)]`) gần như không bị đẩy xuống. Không sửa `features/warehouse-map`.
 * Ẩn hẳn (không khung bọc) khi cờ tắt / thiếu quyền / 403 / 404 `WAREHOUSE_NOT_FOUND` / không section nào.
 */
export function AssistantShiftSummary({ prefix }: { prefix: string }) {
  const { query, hidden } = useVisibleWorkQueue(prefix);
  if (hidden) return null;
  const title = L.shiftTitle(prefix);
  return (
    <section aria-label={title} className="mb-2 flex min-h-8 min-w-0 items-center gap-3">
      <h2 className="text-ink-primary shrink-0 text-[0.8125rem] font-semibold">{title}</h2>
      {query.isPending ? (
        <Skeleton aria-busy="true" aria-label={L.loading} className="h-5 w-72" />
      ) : query.isError ? (
        <SlotLoadError
          error={query.error}
          retryLabel={L.retry}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <ul className="flex min-w-0 items-center gap-1.5 overflow-x-auto">
          {query.data.sections.map((section) => (
            <SectionPill key={section.key} section={section} />
          ))}
        </ul>
      )}
    </section>
  );
}
