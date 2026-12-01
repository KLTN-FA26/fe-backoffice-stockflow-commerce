"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Calculator, Loader2 } from "lucide-react";

import { REDELIVERY_LABELS } from "@/constants";
import { newIdempotencyKey } from "@/lib/api/idempotency";
import { formatMoney } from "@/lib/format";

import { Button } from "@/components/ui/button";

import { useSuggestRedeliveryFee } from "../../delivery-failure-mutations";
import { orderKeys } from "../../queries";
import { FEE_SUGGESTION_STALE_CODES, feeSuggestionErrorMessage } from "../../redelivery-errors";

import { RedeliverySuggestionDetails } from "./RedeliverySuggestionDetails";

import type {
  RedeliveryFeeSuggestion as Suggestion,
  RedeliveryMode,
} from "../../redelivery-schemas";

const L = REDELIVERY_LABELS.suggestion;

/**
 * Gợi ý phí giao lại (§2.D): chỉ gọi khi Sale bấm "Gợi ý phí" (lệnh chạy vài giây và GHI một dòng mỗi lần gọi) — không tự
 * gọi khi mở hộp thoại hay đổi cách giao. Số gợi ý đặt CẠNH ô phí, không tự điền; "Dùng số này" do Sale bấm. `amount`
 * null không phải lỗi: hiện lý do. Nơi dùng đặt `key` theo cách giao để đổi cách giao là bỏ gợi ý cũ.
 */
export function RedeliveryFeeSuggestion({
  orderId,
  caseId,
  mode,
  nextBatchId,
  locked,
  onSeen,
  onUse,
}: {
  orderId: string;
  caseId: string;
  mode: RedeliveryMode;
  nextBatchId: string | null;
  /** Ô phí bị khoá ở 0 → không cho "Dùng số này". */
  locked: boolean;
  /** Gợi ý đã xem (cùng cách giao + cùng đợt) → `feeSuggestionId` gửi kèm quyết định. */
  onSeen: (suggestionId: string) => void;
  onUse: (amount: number) => void;
}) {
  const mutation = useSuggestRedeliveryFee();
  const queryClient = useQueryClient();
  const [result, setResult] = useState<Suggestion | null>(null);
  const [error, setError] = useState<string | null>(null);

  const suggest = () => {
    if (mutation.isPending) return;
    setError(null);
    mutation.mutate(
      {
        orderId,
        caseId,
        mode,
        // BẮT BUỘC với giao kèm đợt sau (thiếu → 409 DELIVERY_BATCH_NOT_NEXT)
        travelsWithBatchId: mode === "WITH_NEXT_BATCH" ? (nextBatchId ?? undefined) : undefined,
        idempotencyKey: newIdempotencyKey(),
      },
      {
        onSuccess: (suggestion) => {
          setResult(suggestion);
          onSeen(suggestion.suggestionId);
        },
        onError: (failure) => {
          setError(feeSuggestionErrorMessage(failure));
          // Ca không còn chờ quyết / đợt đã đổi → tải lại ca + đơn để nút và hộp thoại theo dữ liệu mới
          if (FEE_SUGGESTION_STALE_CODES.includes(failure.code)) {
            void queryClient.invalidateQueries({ queryKey: orderKeys.all });
          }
        },
      },
    );
  };

  const amount = result?.amount ?? null;
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={mutation.isPending}
          aria-busy={mutation.isPending || undefined}
          onClick={suggest}
        >
          {mutation.isPending ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Calculator className="text-dot-info size-3.5" aria-hidden="true" />
          )}
          {mutation.isPending ? L.pending : L.button}
        </Button>
        {result && amount !== null && (
          <>
            <span className="text-ink-primary font-mono text-[0.8125rem] tabular-nums">
              {L.amount(formatMoney(amount, result.currency))}
            </span>
            {!locked && (
              <Button type="button" variant="ghost" size="sm" onClick={() => onUse(amount)}>
                {L.use}
              </Button>
            )}
          </>
        )}
      </div>
      {result && amount === null && (
        <p className="text-ink-secondary text-xs">
          {result.notPricedBecause && result.notPricedBecause !== "UNKNOWN"
            ? L.notPriced[result.notPricedBecause]
            : L.notPricedFallback}
        </p>
      )}
      {result && <p className="text-ink-tertiary text-xs">{L.returnLegHint}</p>}
      {result && <RedeliverySuggestionDetails suggestion={result} />}
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
