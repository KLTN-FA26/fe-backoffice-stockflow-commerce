/** Selector thuần cho trang chi tiết Đơn sản xuất — vòng đời nằm ngang và các mốc ngày. */

import { PRODUCTION_ORDER_STATUS_LABELS } from "@/constants";

import type { ProductionOrderStatus } from "@/constants";
import type { ProductionOrder } from "./types";

/** Đường chính docs 17 §5.3. `SAMPLE_PENDING` chỉ có khi đơn cần khách duyệt mẫu in (BR-24). */
const MAIN_PATH: readonly ProductionOrderStatus[] = [
  "DRAFT",
  "SENT",
  "ACCEPTED",
  "SAMPLE_PENDING",
  "IN_PRODUCTION",
  "PARTIALLY_RECEIVED",
  "RECEIVED",
];

export interface LifecycleView {
  steps: string[];
  /** Chỉ số bước hiện tại; bằng `steps.length` = đã qua hết. */
  current: number;
}

/**
 * Các bước hiện trên stepper. `PENDING_APPROVAL` (chỉ còn ở đơn cũ, BR-23 chốt lại) đứng ở bước Nháp. Huỷ / Đóng không
 * nằm trên đường chính: giữ các bước đã qua tới trạng thái trước khi dừng (theo lịch sử), thêm bước cuối là Huỷ / Đóng.
 * Đã nhập kho đủ → mọi bước đã qua.
 */
export function productionOrderLifecycle(
  order: Pick<ProductionOrder, "status" | "sampleApprovalRequired" | "history">,
): LifecycleView {
  const path = MAIN_PATH.filter(
    (status) => status !== "SAMPLE_PENDING" || order.sampleApprovalRequired,
  );
  const labels = path.map((status) => PRODUCTION_ORDER_STATUS_LABELS[status]);
  const indexOf = (status: ProductionOrderStatus | null | undefined) =>
    status === "PENDING_APPROVAL" ? 0 : path.findIndex((s) => s === status);

  if (order.status === "CANCELLED" || order.status === "CLOSED") {
    const stop = [...(order.history ?? [])]
      .sort((a, b) => b.at.localeCompare(a.at))
      .find((entry) => entry.to === order.status);
    const reached = Math.max(0, indexOf(stop?.from));
    const steps = [...labels.slice(0, reached + 1), PRODUCTION_ORDER_STATUS_LABELS[order.status]];
    return { steps, current: steps.length - 1 };
  }
  if (order.status === "RECEIVED") return { steps: labels, current: labels.length };
  return { steps: labels, current: Math.max(0, indexOf(order.status)) };
}

const DAY_MS = 86_400_000;

/** Số ngày từ `from` tới `to` (chuỗi `YYYY-MM-DD`), âm khi `to` trước `from`. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}
