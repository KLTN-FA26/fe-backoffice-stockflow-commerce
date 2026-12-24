"use client";

import { useCancelQuote } from "@/features/quote/mutations";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import type { Quote } from "@/features/quote/types";

/**
 * Huỷ báo giá — lý do bắt buộc (BE `QuoteRequests.Cancellation`, 1–500 ký tự). Nháp: BE không trả nháp có lập từ yêu cầu
 * báo giá hay không, nên câu cảnh báo đóng yêu cầu luôn hiện, viết có điều kiện (LC-3).
 */
export function CancelQuoteDialog({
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
  const cancel = useCancelQuote();
  const accepted = quote.status === "ACCEPTED";
  const acceptedDescription = quote.legacy
    ? "Báo giá cũ này không tạo đơn được. Khách vẫn muốn mua thì lập báo giá mới theo SKU của khách."
    : "Chỉ huỷ được khi có SKU không còn bán hoặc khách ngừng hoạt động. Khách vẫn muốn mua thì lập báo giá mới.";
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={accepted ? "Huỷ báo giá đã chấp nhận?" : "Huỷ báo giá nháp?"}
      description={
        accepted
          ? acceptedDescription
          : "Huỷ rồi không khôi phục được, yêu cầu báo giá của khách nếu có cũng bị đóng. Chỉ sai giá hay số thùng thì sửa nháp."
      }
      confirmLabel="Huỷ báo giá"
      requireReason
      reasonLabel="Lý do huỷ"
      reasonMaxLength={500}
      loading={cancel.isPending}
      closeOnConfirm={false}
      onConfirm={(reason) =>
        cancel.mutate(
          { id: quote.id, version: quote.version, reason: reason ?? "" },
          { onSuccess: onClose, onError },
        )
      }
    />
  );
}
