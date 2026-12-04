import { REDELIVERY_TASK_LABELS } from "@/constants";

import type { FulfillmentTask } from "@/features/fulfillment/types";

const CHIP = "rounded-[var(--r-sm)] px-1.5 py-0.5 text-xs font-medium";

/**
 * Huy hiệu task giao lại hàng hoàn (D58 §2.G): "Giao lại hàng hoàn", kèm "Đi cùng đợt n, lên xe chở đợt đó" khi giao kèm
 * đợt sau. Task thường (không `redeliveryCaseId`) → không vẽ gì. Nền trung tính, chữ ink (design-tokens: tông màu không
 * dùng cho chữ nhỏ).
 */
export function RedeliveryTaskBadge({
  task,
}: {
  task: Pick<FulfillmentTask, "redeliveryCaseId" | "travelsWithBatchSeq">;
}) {
  if (!task.redeliveryCaseId) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className={`${CHIP} bg-bg-muted text-ink-primary`}>{REDELIVERY_TASK_LABELS.badge}</span>
      {task.travelsWithBatchSeq != null && (
        <span className={`${CHIP} bg-bg-muted text-ink-secondary`}>
          {REDELIVERY_TASK_LABELS.travelsWith(task.travelsWithBatchSeq)}
        </span>
      )}
    </span>
  );
}
