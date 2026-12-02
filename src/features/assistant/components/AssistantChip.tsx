import { cn } from "cn";

import type { ReactNode } from "react";
import type { AssistantTone } from "../selectors";

const DOT: Record<AssistantTone, string> = {
  positive: "bg-dot-positive",
  warning: "bg-dot-warning",
  danger: "bg-dot-danger",
  info: "bg-dot-info",
  neutral: "bg-neutral",
  muted: "bg-muted-tone",
};

/**
 * Chip trung tính có chấm màu (mẫu `AmountMatchTag` của `bank-transaction`): `waitingOn`, lý do, cờ. Chữ màu ink, tông
 * chỉ nằm ở chấm (BO-UX-1) — không phải badge trạng thái, nên không đi qua `StatusBadge`.
 */
export function AssistantChip({
  tone = "neutral",
  label,
  className,
}: {
  tone?: AssistantTone;
  /** Chữ của chip; ReactNode để chỉ phần mã (vd tên công cụ) dùng font mono. */
  label: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "border-border-default bg-bg-subtle text-ink-secondary inline-flex items-center gap-1 rounded-(--r-sm) border px-1.5 py-px text-[0.6875rem] font-medium whitespace-nowrap",
        className,
      )}
    >
      <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", DOT[tone])} />
      {label}
    </span>
  );
}
