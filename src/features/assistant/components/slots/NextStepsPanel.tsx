"use client";

import { ASSISTANT_PERMISSIONS } from "@/constants/assistant";
import {
  ASSISTANT_LABELS,
  NOT_CHECKED_LABELS,
  WAITING_ON_LABELS,
} from "@/constants/labels-assistant";
import { ASSISTANT_NEXT_STEPS_LABELS as L } from "@/constants/labels-assistant-slots";

import { formatMoney } from "@/lib/format/money";

import { ToneDot } from "@/components/shared/column-helpers";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { Skeleton } from "@/components/shared/Skeleton";

import { useAssistantGate } from "../../gate";
import { useNextSteps } from "../../queries";
import { isForbidden, labelOf, nextStepsState } from "../../selectors";
import { AssistantChip } from "../AssistantChip";
import { AssistantLink } from "../AssistantLink";
import { SlotLoadError } from "./SlotLoadError";

import type { Blocker, NextSteps } from "../../types";

const MONEY = "font-[family-name:var(--font-mono)] tabular-nums";

function BlockerItem({ blocker, currency }: { blocker: Blocker; currency: string }) {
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

function NextStepsBody({ steps, currency }: { steps: NextSteps; currency: string }) {
  const state = nextStepsState(steps);
  const unchecked = steps.notChecked
    .map((part) => labelOf(NOT_CHECKED_LABELS, part))
    .filter((label, index, all) => all.indexOf(label) === index);
  return (
    <div className="space-y-3">
      {state === "moving" && <ToneDot tone="positive" label={L.moving} />}
      {state === "notLive" && <ToneDot tone="muted" label={L.notLive(steps.statusLabel)} />}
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

/**
 * "Vì sao đơn chưa chạy?" (contract §1.1) — khe `assistantSlot` của chi tiết đơn, đặt sau các khối cũ. Gợi ý của trợ lý,
 * không đổi gì trên đơn. Phần chưa kiểm được hiện "Chưa kiểm được: …", không bao giờ "không có gì chặn".
 */
export function NextStepsPanel({
  orderNumber,
  currency = "VND",
}: {
  orderNumber: string;
  /** Tiền tệ của đơn. `amountDue` là số tiền đợt của đơn; contract §0 ghi "money whole VND numbers" → mặc định VND. */
  currency?: string;
}) {
  // Backend phải re-check: `@RequiresPermission(sales-orders:READ)` + phạm vi kho như danh sách đơn
  const enabled = useAssistantGate(ASSISTANT_PERMISSIONS.nextSteps);
  const query = useNextSteps(orderNumber, enabled);
  if (!enabled) return null;
  if (query.isError && isForbidden(query.error)) return null;
  return (
    <div className="mt-6">
      <DetailPanel title={L.title} description={L.description}>
        {query.isPending ? (
          <div aria-busy="true" aria-label={L.loading} className="space-y-2">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : query.isError ? (
          <SlotLoadError
            error={query.error}
            retryLabel={L.retry}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <NextStepsBody steps={query.data} currency={currency} />
        )}
      </DetailPanel>
    </div>
  );
}
