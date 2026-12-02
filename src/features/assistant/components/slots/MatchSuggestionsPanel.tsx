"use client";

import { Link2 } from "lucide-react";

import { ASSISTANT_LIMITS, ASSISTANT_PERMISSIONS } from "@/constants/assistant";
import { MATCH_REASON_LABELS } from "@/constants/labels-assistant";
import { ASSISTANT_MATCH_LABELS as L } from "@/constants/labels-assistant-slots";

import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { DetailPanel } from "@/components/shared/DetailPanel";
import { Notice } from "@/components/shared/Notice";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { useAssistantGate } from "../../gate";
import { useMatchSuggestions } from "../../queries";
import { isForbidden, labelOf, matchReasonTone } from "../../selectors";
import { AssistantChip } from "../AssistantChip";
import { AssistantLink } from "../AssistantLink";
import { SlotLoadError } from "./SlotLoadError";

import type { MatchSuggestion } from "../../types";

const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

/** Đợt người dùng chọn: `customerId` null khi BE chưa trả (trước BE-1) → hộp gán mở không chọn sẵn khách. */
export interface MatchPick {
  customerId: string | null;
  installmentId: string;
}

function SuggestionItem({
  suggestion,
  onPick,
}: {
  suggestion: MatchSuggestion;
  onPick: (pick: MatchPick) => void;
}) {
  return (
    <li className="flex flex-wrap items-start gap-3 py-2.5 text-[0.8125rem] first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-ink-primary">
          <AssistantLink href={suggestion.href} className={MONO}>
            {suggestion.contractNumber}
          </AssistantLink>{" "}
          · {suggestion.label}
        </p>
        <p className="text-ink-tertiary text-xs">
          {suggestion.customerName && <>{suggestion.customerName} · </>}
          <span className={MONO}>{suggestion.orderNumber}</span>
          {suggestion.dueDate && <> · {L.due(formatDate(suggestion.dueDate))}</>}
        </p>
        <div className="flex flex-wrap gap-1">
          {suggestion.reasons.map((reason, index) => (
            <AssistantChip
              key={`${reason ?? "other"}-${index}`}
              tone={matchReasonTone(reason)}
              label={labelOf(MATCH_REASON_LABELS, reason)}
            />
          ))}
        </div>
      </div>
      <div className="flex flex-col items-end gap-1">
        <span className={`${MONO} text-ink-primary whitespace-nowrap`}>
          {/* Contract §0 "money whole VND numbers": DTO gợi ý khớp không mang tiền tệ → VND */}
          {formatMoney(suggestion.amountDue, "VND")}
        </span>
        <span className="text-ink-tertiary text-xs">
          {L.scoreLabel} <span className={MONO}>{L.score(suggestion.score)}</span>
        </span>
      </div>
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={L.pickLabel(suggestion.contractNumber, suggestion.label)}
        className="h-(--action-h) rounded-(--action-radius)"
        onClick={() =>
          onPick({
            customerId: suggestion.customerId ?? null,
            installmentId: suggestion.installmentId,
          })
        }
      >
        <Link2 className="size-3.5" aria-hidden="true" /> {L.pick}
      </Button>
    </li>
  );
}

/**
 * Gợi ý khớp của trợ lý (contract §2.1) — khe dưới "Đợt có thể khớp" của giao dịch chờ xử lý. Tối đa 3, điểm + lý do;
 * `ambiguous` → cảnh báo kiểm kỹ. "Chọn" chỉ mở hộp gán có sẵn của màn (Kế toán vẫn tự gán, ADR-0015).
 */
export function MatchSuggestionsPanel({
  transactionId,
  onPick,
}: {
  transactionId: string;
  onPick: (pick: MatchPick) => void;
}) {
  // Backend phải re-check: `@RequiresPermission(payment-bank-transactions:READ)`
  const enabled = useAssistantGate(ASSISTANT_PERMISSIONS.matchSuggestions);
  const query = useMatchSuggestions(transactionId, enabled);
  if (!enabled) return null;
  if (query.isError && isForbidden(query.error)) return null;
  const suggestions = query.data?.suggestions.slice(0, ASSISTANT_LIMITS.matchSuggestions) ?? [];
  return (
    <DetailPanel
      title={L.title}
      count={query.isSuccess ? suggestions.length : undefined}
      description={L.description}
    >
      {query.isPending ? (
        <div role="status" aria-busy="true" aria-label={L.loading}>
          <Skeleton className="h-16" />
        </div>
      ) : query.isError ? (
        <SlotLoadError
          error={query.error}
          retryLabel={L.retry}
          onRetry={() => void query.refetch()}
        />
      ) : suggestions.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{L.empty}</p>
      ) : (
        <div className="space-y-3">
          {query.data.ambiguous && <Notice tone="warning">{L.ambiguous}</Notice>}
          <ul className="divide-y divide-(--table-line)">
            {suggestions.map((suggestion) => (
              <SuggestionItem
                key={suggestion.installmentId}
                suggestion={suggestion}
                onPick={onPick}
              />
            ))}
          </ul>
        </div>
      )}
    </DetailPanel>
  );
}
