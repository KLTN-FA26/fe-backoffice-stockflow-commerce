/**
 * Tiến độ đơn → ô từng bước (PURE). BE quyết trạng thái từng bước; FE không giả định chỉ một bước CURRENT (sau bàn giao
 * hai bước có thể cùng đang làm) — mỗi bước hiện đúng điều BE gửi.
 */

import {
  ORDER_PROGRESS_LABELS as L,
  ORDER_PROGRESS_STUCK_LABELS,
  PROGRESS_STEP_LABELS,
} from "@/constants/labels-progress";
import {
  ORDER_PROGRESS_PARTY_LABELS,
  ORDER_PROGRESS_STEP_LABELS,
} from "@/constants/labels-quote-costing";

import { formatDate, formatDateTime } from "@/lib/format/date";

import type { OrderProgressBatch, OrderProgressStep } from "./order-progress-schemas";

export interface OrderProgressStepView {
  key: OrderProgressStep["key"];
  label: string;
  state: OrderProgressStep["state"];
  lines: string[];
  alert?: string;
}

/** Lý do vướng → nhãn ngắn; `HOLD_` lạ → "Đơn bị giữ", mã lạ khác → "Đang vướng" (không hiện mã thô). */
export function stuckReasonLabel(reason: string): string {
  const known = ORDER_PROGRESS_STUCK_LABELS[reason];
  if (known) return known;
  return reason.startsWith("HOLD_") ? L.holdFallback : L.stuckFallback;
}

/** "Kho · Trần Bình": vai trò, kèm tên khi BE có. Vai trò lạ: chỉ còn tên (nếu có). */
export function orderHolderText(holder: OrderProgressStep["holder"]): string | null {
  if (!holder) return null;
  const parts = [
    (ORDER_PROGRESS_PARTY_LABELS as Readonly<Record<string, string>>)[holder.role],
    holder.userName,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

export function orderStepView(step: OrderProgressStep): OrderProgressStepView {
  const lines: string[] = [];
  if (step.state === "DONE" && step.at) lines.push(formatDateTime(step.at));
  if (step.state === "CURRENT") {
    const holder = orderHolderText(step.holder);
    if (holder) lines.push(holder);
    if (step.at) lines.push(`${PROGRESS_STEP_LABELS.since} ${formatDateTime(step.at)}`);
  }
  if (step.expectedAt && step.state !== "DONE" && step.state !== "SKIPPED")
    lines.push(`${L.expected} ${formatDate(step.expectedAt)}`);
  return {
    key: step.key,
    label: ORDER_PROGRESS_STEP_LABELS[step.key],
    state: step.state,
    lines,
    ...(step.stuckReason ? { alert: stuckReasonLabel(step.stuckReason) } : {}),
  };
}

/** "20/12/2026 – 23/12/2026"; thiếu đầu nào thì chỉ đầu còn lại; không có → null. */
export function batchWindowText(batch: Pick<OrderProgressBatch, "windowStart" | "windowEnd">) {
  const ends = [batch.windowStart, batch.windowEnd].filter((d): d is string => Boolean(d));
  return ends.length > 0 ? ends.map((d) => formatDate(d)).join(" – ") : null;
}

/** Nhãn trạng thái đợt; vắng (trước khi ký, cả đơn) hoặc mã lạ → null (không hiện mã thô). */
export function batchStateLabel(state: OrderProgressBatch["state"]): string | null {
  return state ? (L.batchStates[state] ?? null) : null;
}
