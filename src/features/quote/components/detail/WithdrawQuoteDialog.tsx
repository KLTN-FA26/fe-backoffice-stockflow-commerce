"use client";

import { QUOTE_WITHDRAWAL_LABELS as L } from "@/constants/labels-quote-project";
import { useWithdrawQuote } from "@/features/quote/mutations";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import type { Quote } from "@/features/quote/types";

/**
 * Sale thu hồi báo giá đã gửi về nháp để sửa (flow audit 2026-12-03 §3.3; BE `POST /quotes/{id}/withdrawal`
 * {version, reason}, `sales-quotes:UPDATE`). Lý do bắt buộc — khách đọc được; BE vẫn kiểm trạng thái và hạn.
 */
export function WithdrawQuoteDialog({
  quote,
  open,
  onClose,
  onError,
}: {
  quote: Quote;
  open: boolean;
  onClose: () => void;
  onError: (error: unknown) => void;
}) {
  const withdraw = useWithdrawQuote();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={L.title}
      description={L.description}
      confirmLabel={L.confirm}
      variant="default"
      requireReason
      reasonLabel={L.reasonLabel}
      reasonMaxLength={L.reasonMax}
      loading={withdraw.isPending}
      closeOnConfirm={false}
      onConfirm={(reason) =>
        withdraw.mutate(
          { id: quote.id, version: quote.version, reason: reason ?? "" },
          { onSuccess: onClose, onError },
        )
      }
    />
  );
}
