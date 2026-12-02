import { MOVE_LABELS } from "@/constants/move";

import { DETAIL_CARD_CLASS } from "@/components/shared/DetailSection";

import type { ReactNode } from "react";

/** Một bước của bảng lệnh — số thứ tự vì đây đúng là trình tự: có thùng rồi mới chọn đích. */
export function MoveStep({
  index,
  title,
  count,
  children,
}: {
  index: number;
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className={`${DETAIL_CARD_CLASS} space-y-4`}>
      <h2 className="text-ink-primary flex items-center gap-2 text-[0.9375rem] font-semibold">
        <span className="bg-brand text-ink-inverse inline-flex size-5 items-center justify-center rounded-full text-[0.6875rem] tabular-nums">
          {index}
        </span>
        {title}
        {count !== undefined && count > 0 && (
          <span className="text-ink-tertiary ml-auto text-xs font-normal">
            {MOVE_LABELS.cartonsCount(count)}
          </span>
        )}
      </h2>
      {children}
    </section>
  );
}
