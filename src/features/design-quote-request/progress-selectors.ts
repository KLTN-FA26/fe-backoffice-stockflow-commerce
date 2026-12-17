/**
 * Tiến độ yêu cầu báo giá → ô từng bước (PURE). BE quyết trạng thái từng bước; FE không suy thứ tự hay "bước hiện tại"
 * duy nhất — mọi bước CURRENT đều hiện người giữ và từ lúc nào.
 */

import {
  PROGRESS_HOLDER_LABELS,
  PROGRESS_STEP_LABELS,
  QUOTE_REQUEST_PROGRESS_LABELS as L,
} from "@/constants/labels-progress";

import { formatDateTime } from "@/lib/format/date";

import type { QuoteRequestProgressStep } from "./progress-schemas";

export interface QuoteRequestStepView {
  key: QuoteRequestProgressStep["key"];
  label: string;
  state: QuoteRequestProgressStep["state"];
  /** Dòng nhỏ dưới tên bước, theo thứ tự hiện. */
  lines: string[];
  alert?: string;
}

/** "Sale · Nguyễn An": vai trò, kèm tên khi BE có. Vai trò lạ không hiện mã thô: chỉ còn tên (nếu có). */
export function holderText(holder: QuoteRequestProgressStep["holder"]): string | null {
  const parts = [PROGRESS_HOLDER_LABELS[holder.role], holder.userName].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

export function quoteRequestStepView(step: QuoteRequestProgressStep): QuoteRequestStepView {
  const lines: string[] = [];
  if (step.total !== null && step.total !== undefined && step.state !== "SKIPPED")
    lines.push(`${step.done ?? 0}/${step.total}`);
  if (step.state === "CURRENT") {
    const holder = holderText(step.holder);
    if (holder) lines.push(holder);
    if (step.since) lines.push(`${PROGRESS_STEP_LABELS.since} ${formatDateTime(step.since)}`);
  }
  const outcome = step.outcome ? L.outcomes[step.outcome] : undefined;
  if (outcome) lines.push(outcome);
  return {
    key: step.key,
    label: L.steps[step.key],
    state: step.state,
    lines,
    ...(step.overdue ? { alert: PROGRESS_STEP_LABELS.overdue } : {}),
  };
}
