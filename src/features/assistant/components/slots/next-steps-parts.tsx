import {
  ASSISTANT_LABELS,
  NOT_CHECKED_LABELS,
  WAITING_ON_LABELS,
} from "@/constants/labels-assistant";
import { ASSISTANT_NEXT_STEPS_LABELS as L } from "@/constants/labels-assistant-slots";

import { formatMoney } from "@/lib/format/money";

import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { assistantErrorMessage, labelOf, nextStepsState } from "../../selectors";
import { AssistantChip } from "../AssistantChip";
import { AssistantLink } from "../AssistantLink";

import type { ReactNode } from "react";
import type { Blocker, NextSteps } from "../../types";

/**
 * Chiều cao + lề của dòng gọn "Vì sao đơn chưa chạy?" (đang tải / đơn chạy bình thường / không còn chạy / lỗi): dùng
 * chung một lớp để các khối cũ của trang đơn không nhảy khi dòng đổi trạng thái (chủ dự án chốt, AI-FE-D-answers §4).
 */
export const NEXT_STEPS_LINE_CLASS = "mb-5 h-8";

const MONEY = "font-[family-name:var(--font-mono)] tabular-nums";

export function BlockerItem({ blocker, currency }: { blocker: Blocker; currency: string }) {
  return (
    <li className="space-y-1 py-2.5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <AssistantChip label={labelOf(WAITING_ON_LABELS, blocker.waitingOn)} />
        <AssistantLink
          href={blocker.href}
          className="text-ink-primary text-[0.8125rem] font-medium"
        >
          {blocker.title}
        </AssistantLink>
      </div>
      {blocker.detail && <p className="text-ink-secondary text-[0.8125rem]">{blocker.detail}</p>}
      {blocker.nextStep && (
        <p className="text-ink-primary text-[0.8125rem]">
          <span className="text-ink-tertiary">{L.nextStep}: </span>
          {blocker.nextStep}
        </p>
      )}
      {(blocker.batchSeq != null || blocker.amountDue != null) && (
        <p className="text-ink-secondary flex flex-wrap gap-x-3 text-xs">
          {blocker.batchSeq != null && <span>{L.batch(blocker.batchSeq)}</span>}
          {blocker.amountDue != null && (
            <span>
              {L.amountDue}:{" "}
              <span className={MONEY}>{formatMoney(blocker.amountDue, currency)}</span>
            </span>
          )}
        </p>
      )}
    </li>
  );
}

export function NextStepsBody({ steps, currency }: { steps: NextSteps; currency: string }) {
  const state = nextStepsState(steps);
  const unchecked = steps.notChecked
    .map((part) => labelOf(NOT_CHECKED_LABELS, part))
    .filter((label, index, all) => all.indexOf(label) === index);
  return (
    <div className="space-y-3">
      {state === "unchecked" && (
        <p className="text-ink-secondary text-[0.8125rem]">{L.status(steps.statusLabel)}</p>
      )}
      {steps.blockers.length > 0 && (
        <ul className="divide-y divide-(--table-line)">
          {steps.blockers.map((blocker, index) => (
            <BlockerItem key={`${blocker.code}-${index}`} blocker={blocker} currency={currency} />
          ))}
        </ul>
      )}
      {steps.blockersTruncated && (
        <p className="text-ink-secondary text-[0.8125rem]">{L.truncated}</p>
      )}
      {unchecked.length > 0 && (
        <p className="text-ink-tertiary text-[0.8125rem]">
          {ASSISTANT_LABELS.notChecked(unchecked.join(", "))}
        </p>
      )}
    </div>
  );
}

/** Một dòng gọn (đơn chạy bình thường / không còn chạy): không chiếm khung lớn trước thanh tab. */
export function CompactLine({ children }: { children: ReactNode }) {
  return (
    <section
      aria-label={L.title}
      className={`${NEXT_STEPS_LINE_CLASS} flex min-w-0 items-center gap-2 overflow-hidden`}
    >
      <AssistantChip label={ASSISTANT_LABELS.badge} tone="info" />
      {children}
    </section>
  );
}

/** Đang tải: giữ đúng chỗ của dòng gọn. */
export function CompactSkeleton() {
  return (
    <Skeleton
      role="status"
      aria-busy="true"
      aria-label={L.loading}
      className={`${NEXT_STEPS_LINE_CLASS} w-full max-w-md rounded-(--r-sm)`}
    />
  );
}

/** Lỗi (không phải 403): dòng gọn cùng chiều cao, câu báo theo mã + "Thử lại". */
export function CompactError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <CompactLine>
      <span role="alert" className="flex min-w-0 items-center gap-2 text-[0.8125rem]">
        <span aria-hidden className="bg-dot-danger size-2.5 shrink-0 rounded-full" />
        <span className="text-ink-primary truncate">{assistantErrorMessage(error)}</span>
        <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onRetry}>
          {L.retry}
        </Button>
      </span>
    </CompactLine>
  );
}
