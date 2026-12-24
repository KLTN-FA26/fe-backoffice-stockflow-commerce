/**
 * "Việc mẫu in" (D137) — hàm thuần cho từng dòng hàng chờ: thao tác trực tiếp của dòng và cảnh báo chờ lâu. Nút chỉ là
 * UI-only — BE kiểm lại quyền `production-orders:UPDATE` và trạng thái đơn khi mở vòng.
 */

import { SAMPLE_QUEUE, SAMPLE_QUEUE_LABELS } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import type { SampleQueueItem } from "./sample-queue-schemas";
import type { SampleUploadMode } from "./sample-skus";

const Q = SAMPLE_QUEUE_LABELS;

export interface SampleQueueAction {
  mode: SampleUploadMode;
  roundId?: string;
  label: string;
}

/**
 * Cần tải mẫu → "Tải mẫu vòng 1"; cần in lại → "Tải mẫu vòng N+1" (hộp chọn lý do in lại). Chờ khách → không có nút (việc là
 * nhắc khách qua Sale); dòng mở chi tiết để thêm ảnh hay ghi ngày gửi mẫu vật.
 */
export function sampleQueueAction(item: SampleQueueItem): SampleQueueAction | null {
  if (item.state === "NEEDS_MEDIA" && item.roundId)
    return { mode: "add", label: F.addMedia, roundId: item.roundId };
  if (item.state === "NEEDS_ROUND") return { mode: "first", label: Q.openFirst };
  if (item.state === "REPRINT_REQUESTED")
    return { mode: "reprint", label: Q.openNext((item.roundNo ?? 0) + 1) };
  return null;
}

/** Vòng chờ khách quá `SAMPLE_QUEUE.longWaitDays` ngày → tô cảnh báo. */
export const isLongWait = (item: Pick<SampleQueueItem, "state" | "daysWaiting">) =>
  item.state === "AWAITING_CUSTOMER" && item.daysWaiting > SAMPLE_QUEUE.longWaitDays;
