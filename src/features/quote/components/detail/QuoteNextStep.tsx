import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatDate } from "@/lib/format/date";
import { isExpired } from "@/features/quote/selectors";

import type { Quote } from "@/features/quote/types";

/**
 * A priced draft that sending would put up for price approval (some price below the floor, `priceCheck.needsApproval`):
 * its next step is "Gửi duyệt giá", not sending to the customer, so it never reads "Sẵn sàng gửi".
 */
export function draftNeedsPriceApproval(quote: Quote): boolean {
  return (
    quote.status === "DRAFT" &&
    !quote.priceReviewPending &&
    !!quote.priced &&
    (quote.priceCheck?.needsApproval ?? false)
  );
}

/** A priced draft with nothing left to settle: its one next step is the send button itself. */
export function readyToSend(quote: Quote): boolean {
  return (
    quote.status === "DRAFT" &&
    !quote.priceReviewPending &&
    !!quote.priced &&
    !draftNeedsPriceApproval(quote)
  );
}

/** Một dòng "việc tiếp theo" theo trạng thái (BO-UX-19): ai đang chờ ai, đến khi nào. */
export function quoteNextStep(quote: Quote): string {
  const expired = quote.status === "SENT" && isExpired(quote.validUntil);
  if (expired) return "Đã quá hạn hiệu lực, khách không chấp nhận được nữa. Xin giá mới.";
  if (quote.status === "DRAFT" && quote.priceReviewPending)
    return QUOTE_PRICE_REVIEW_LABELS.nextStep.pending;
  switch (quote.status) {
    case "DRAFT":
      // Theo trạng thái thật (`priced` do BE tính): đã đủ giá và phí thì chỉ còn kiểm lại rồi gửi.
      if (draftNeedsPriceApproval(quote)) return QUOTE_PRICE_REVIEW_LABELS.nextStep.needsApproval;
      return quote.priced
        ? QUOTE_FORM_LABELS.nextStep.readyToSend
        : QUOTE_FORM_LABELS.nextStep.needPrices;
    case "SENT":
      return `Chờ khách phản hồi trong chat, đến hết ${formatDate(quote.validUntil)}.`;
    case "CHANGES_REQUESTED":
      return "Khách yêu cầu sửa. Mở bản sửa, điều chỉnh rồi gửi lại.";
    case "ACCEPTED":
      return "Khách đã chấp nhận. Tạo đơn để lập hợp đồng.";
    case "CONVERTED":
      return "Đã tạo đơn. Lập hợp đồng ở trang đơn.";
    case "EXPIRED":
      return "Báo giá hết hiệu lực. Xin giá mới nếu khách vẫn cần.";
    case "CANCELLED":
      return "Báo giá đã huỷ. Xin giá mới nếu khách vẫn cần.";
  }
}
