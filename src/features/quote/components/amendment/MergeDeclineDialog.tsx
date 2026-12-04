"use client";

import { QUOTE_MERGE_LABELS as L } from "@/constants/labels-quote-amendment";
import { QUOTE_MERGE_DECLINE_REASON_MAX } from "@/constants/quote-amendments";
import { useDeclineMergeAsk } from "@/features/quote/mutations";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

/**
 * Từ chối yêu cầu gộp của khách (flow audit 2026-12-03 §4.5; BE `POST /quotes/{id}/merge-asks/{requestId}/decline`
 * {reason ≤ 500}, `sales-quotes:UPDATE`). Lý do bắt buộc — khách đọc được.
 */
export function MergeDeclineDialog({
  quoteId,
  requestId,
  onClose,
  onError,
}: {
  quoteId: string;
  /** Yêu cầu đang từ chối; null = dialog đóng. */
  requestId: string | null;
  onClose: () => void;
  onError: (error: unknown) => void;
}) {
  const decline = useDeclineMergeAsk();
  return (
    <ConfirmDialog
      open={requestId !== null}
      onOpenChange={(next) => !next && onClose()}
      title={L.declineTitle}
      description={L.declineDescription}
      confirmLabel={L.declineConfirm}
      requireReason
      reasonLabel={L.declineReason}
      reasonMaxLength={QUOTE_MERGE_DECLINE_REASON_MAX}
      loading={decline.isPending}
      closeOnConfirm={false}
      onConfirm={(reason) =>
        requestId &&
        decline.mutate(
          { quoteId, requestId, reason: reason ?? "" },
          {
            onSuccess: onClose,
            onError: (error) => {
              onClose();
              onError(error);
            },
          },
        )
      }
    />
  );
}
