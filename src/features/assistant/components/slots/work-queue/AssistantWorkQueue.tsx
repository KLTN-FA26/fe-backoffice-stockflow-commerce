"use client";

import { ASSISTANT_ERROR_CODES, ASSISTANT_PERMISSIONS } from "@/constants/assistant";
import { ASSISTANT_WORK_QUEUE_LABELS as L } from "@/constants/labels-assistant-slots";

import { Skeleton } from "@/components/shared/Skeleton";

import { useAssistantGate } from "../../../gate";
import { useWorkQueue } from "../../../queries";
import { errorCodeOf, isForbidden } from "../../../selectors";
import { SlotLoadError } from "../SlotLoadError";
import { WorkQueueSectionCard } from "./WorkQueueSectionCard";

/** Nhịp lưới của "Việc của bạn" (`WorkQueues`) — hai khối đứng cạnh nhau đọc như một hệ thống. */
const GRID_CLASS = "grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3";

/**
 * Hàng việc của trợ lý (contract §3.1): dashboard ("Việc cần xử lý") và tóm tắt đầu ca của một kho (`warehouse` = tiền
 * tố mã kho trên URL sơ đồ kho — contract: "a code prefix, any case"). Cờ `ASSISTANT_UI` tắt hoặc thiếu quyền → không
 * render, không gọi mạng. 403 → ẩn; kho lạ / không được giao (404 `WAREHOUSE_NOT_FOUND`) → ẩn; không section nào → ẩn.
 */
export function AssistantWorkQueue({ warehouse = null }: { warehouse?: string | null }) {
  // Backend phải re-check: `@RequiresPermission(assistant-conversations:READ)`, mỗi section theo quyền màn của nó
  const enabled = useAssistantGate(ASSISTANT_PERMISSIONS.conversationsRead);
  const query = useWorkQueue(warehouse, enabled);
  if (!enabled) return null;
  if (query.isError) {
    if (isForbidden(query.error)) return null;
    if (errorCodeOf(query.error) === ASSISTANT_ERROR_CODES.warehouseNotFound) return null;
  }
  if (query.isSuccess && query.data.sections.length === 0) return null;

  const title = warehouse ? L.shiftTitle(warehouse) : L.title;
  return (
    <section aria-label={title} className="mb-6">
      <div className="mb-3">
        <h2 className="text-ink-primary text-[0.9375rem] font-semibold">{title}</h2>
        <p className="text-ink-tertiary text-xs">{L.description}</p>
      </div>
      {query.isPending ? (
        <div aria-busy="true" aria-label={L.loading} className={GRID_CLASS}>
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-40 rounded-(--card-radius)" />
          ))}
        </div>
      ) : query.isError ? (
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

/**
 * Tóm tắt đầu ca trên sơ đồ kho (kế hoạch v2 §1b): cùng hàng việc, lọc theo kho của URL. Bọc `surface-soft` riêng vì
 * đứng ngoài khung trang bản đồ (không sửa `features/warehouse-map`). Cờ tắt / thiếu quyền → không có cả khung bọc.
 */
export function AssistantShiftSummary({ prefix }: { prefix: string }) {
  // Backend phải re-check (như `AssistantWorkQueue`)
  const enabled = useAssistantGate(ASSISTANT_PERMISSIONS.conversationsRead);
  if (!enabled) return null;
  return (
    <div className="surface-soft surface-compact empty:hidden">
      <AssistantWorkQueue warehouse={prefix} />
    </div>
  );
}
