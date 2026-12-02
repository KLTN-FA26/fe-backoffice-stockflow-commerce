"use client";

import { ASSISTANT_WORK_QUEUE_LABELS as L } from "@/constants/labels-assistant-slots";

import { SlotLoadError } from "../SlotLoadError";
import { useVisibleWorkQueue } from "./use-visible-work-queue";
import { WorkQueueSectionCard } from "./WorkQueueSectionCard";

/** Nhịp lưới của "Việc của bạn" (`WorkQueues`) — hai khối đứng cạnh nhau đọc như một hệ thống. */
const GRID_CLASS = "grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3";

/**
 * "Việc cần xử lý (trợ lý)" trên dashboard (contract §3.1), khối cuối trang. Đang tải → chưa vẽ gì (cả khung tiêu đề):
 * kết quả có thể là 403 / không section nào (khối ẩn), nên vẽ khung chờ rồi xoá đi là nhảy layout vô ích; khối đứng cuối
 * trang nên hiện ra sau cũng không đẩy nội dung nào phía trên.
 *
 * Thẻ section là `DetailPanel` (tiêu đề `h2` cố định, không đổi cấp được) — tiêu đề khối vì vậy cũng là `h2`, cùng cấp.
 */
export function AssistantWorkQueue() {
  const { query, hidden } = useVisibleWorkQueue(null);
  if (hidden || query.isPending) return null;
  return (
    <section aria-label={L.title} className="mb-6">
      <div className="mb-3">
        <h2 className="text-ink-primary text-[0.9375rem] font-semibold">{L.title}</h2>
        <p className="text-ink-tertiary text-xs">{L.description}</p>
      </div>
      {query.isError ? (
        <SlotLoadError
          error={query.error}
          retryLabel={L.retry}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <div className={GRID_CLASS}>
          {query.data.sections.map((section) => (
            <WorkQueueSectionCard key={section.key} section={section} />
          ))}
        </div>
      )}
    </section>
  );
}
