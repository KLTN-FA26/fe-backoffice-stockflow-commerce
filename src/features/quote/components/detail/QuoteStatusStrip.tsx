"use client";

import Link from "next/link";

import { QUOTE_PERMISSIONS } from "@/constants";

import { useDecidedHere } from "@/hooks/use-decided-here";
import { useCan } from "@/lib/auth";
import { formatDateTime } from "@/lib/format/date";

import {
  displayTotals,
  isExpired,
  lastChangeRequest,
  sendBlockReason,
} from "@/features/quote/selectors";
import { mergeAskBlock, mergeAsksOnPage } from "@/features/quote/supplement-selectors";

import { NoticeStrip, NoticeStripActions } from "@/components/shared/NoticeStrip";
import { Button } from "@/components/ui/button";

import { PriceReviewNotice } from "../price-review/PriceReviewNotice";
import { ConvertedOrderStrip } from "./ConvertedOrderStrip";
import { usePlateFeeFixLink } from "./PlateFeeFixLink";
import { draftNeedsPriceApproval, quoteNextStep, readyToSend } from "./QuoteNextStep";
import { WithdrawnText } from "./QuoteNotices";
import {
  ChatLink,
  EditQuoteLink,
  LINK_BUTTON,
  NewQuoteLink,
  useWaitingConversation,
} from "./strip-parts";

import type { Quote } from "@/features/quote/types";

/**
 * Whether the latest price review of the revision on screen (14 BR-10) still says something: it waits, it was approved, or
 * it is why the draft is back in Sales' hands. One rejected or withdrawn on a quote sent since is history, as in
 * `priceReviewView`: that quote waits on its customer, and the strip says so.
 */
function hasPriceReviewNotice(quote: Quote): boolean {
  const review = quote.priceReview;
  if (!review || review.revision !== quote.revision) return false;
  if (review.outcome === "PENDING") return quote.priceReviewPending;
  return review.outcome === "APPROVED" || quote.status === "DRAFT";
}

/**
 * Dải thông báo DUY NHẤT của trang báo giá (GIAO-DIEN §2.2; Fiori message strip: một dải mỗi vùng, không xếp chồng). Lấy
 * điều quan trọng nhất theo thứ tự: yêu cầu gộp chờ trả lời > giá vừa được quyết ngay trên trang này (kèm báo giá chờ
 * duyệt kế tiếp) > khách yêu cầu sửa (bản nháp sửa, kèm lý do chặn gửi) > bị chặn gửi > đã tạo đơn > duyệt giá > lý do huỷ
 * > báo giá cũ > bước tiếp theo — mỗi dải có nút đi tiếp khi có việc để làm. Nháp chỉ còn việc bấm "Gửi khách" thì người
 * có nút đó không thấy dải nào. `key` theo báo giá.
 */
export function QuoteStatusStrip({ quote }: { quote: Quote }) {
  const plateFeeFixLink = usePlateFeeFixLink(quote);
  const conversation = useWaitingConversation(quote);
  const decidedHere = useDecidedHere(quote.priceReviewPending);
  const canSend = useCan(QUOTE_PERMISSIONS.update);
  const draft = quote.status === "DRAFT";
  const ended =
    quote.status === "EXPIRED" ||
    quote.status === "CANCELLED" ||
    (quote.status === "SENT" && isExpired(quote.validUntil));

  // Q7 (owner 2026-12-04): a customer merge ask waiting blocks both sending and approving the prices — it leads the
  // strip, with the way to the ask (this page's, or the base quote's for a supplement).
  const merge = mergeAskBlock(quote);
  // The ask stands right under this strip with its answers beside it and says so itself: one strip for one matter.
  if (merge && mergeAsksOnPage(quote)) return null;
  if (merge)
    return (
      <NoticeStrip
        tone="warning"
        action={
          <Button asChild size="sm" variant="outline" className={LINK_BUTTON}>
            <Link href={merge.href}>{merge.label}</Link>
          </Button>
        }
      >
        <span id="quote-merge-blocked">{merge.reason}</span>
      </NoticeStrip>
    );
  const chatLink = <ChatLink conversationId={conversation?.id} />;
  if (decidedHere && hasPriceReviewNotice(quote))
    return <PriceReviewNotice quote={quote} action={chatLink} decidedHere />;
  const blocked = draft && !quote.priceReviewPending ? sendBlockReason(quote) : null;
  // A plate fee that cannot be decided is settled elsewhere (the plate price list, the plate set), not on the quote.
  const blockedActions = (
    <NoticeStripActions>
      {blocked && plateFeeFixLink}
      <EditQuoteLink quoteId={quote.id} />
    </NoticeStripActions>
  );
  // Bản nháp sửa: ý khách là lý do đang sửa, nên đứng đầu dải; lý do chưa gửi được (nếu có) nối ngay dưới.
  const reason = draft && !hasPriceReviewNotice(quote);
  // Flow audit §3.3: nháp Sale thu hồi — lý do thu hồi thay cho ý khách cũ.
  const withdrawn = reason && quote.revisionCause === "SALES_WITHDRAWN";
  const request = reason && !withdrawn ? lastChangeRequest(quote.history) : null;
  if (withdrawn)
    return (
      <NoticeStrip tone="info" action={blockedActions}>
        <WithdrawnText quote={quote} />
        {blocked && <span className="text-ink-secondary mt-0.5 block">{blocked}</span>}
      </NoticeStrip>
    );
  if (request)
    return (
      <NoticeStrip tone="warning" action={blockedActions}>
        <strong>
          Khách yêu cầu sửa (bản {request.revision}, {formatDateTime(request.at)}):
        </strong>{" "}
        <span className="whitespace-pre-line">{request.feedback ?? "Không ghi nội dung."}</span>
        {blocked && <span className="text-ink-secondary mt-0.5 block">{blocked}</span>}
      </NoticeStrip>
    );
  if (blocked)
    return (
      <NoticeStrip tone="warning" action={blockedActions}>
        {blocked}
      </NoticeStrip>
    );
  if (quote.status === "CHANGES_REQUESTED" && quote.customerFeedback)
    return (
      <NoticeStrip tone="warning" action={chatLink}>
        <strong>Khách yêu cầu sửa:</strong>{" "}
        <span className="whitespace-pre-line">{quote.customerFeedback}</span>
      </NoticeStrip>
    );
  if (quote.convertedOrder)
    // Đã tạo đơn đứng trước dải duyệt giá: báo giá đã thành đơn thì việc tiếp theo là hợp đồng của đơn (14 §4.3 bước 8),
    // dải "giá đã được duyệt" của bản này không còn gì để làm nên không được che lối đi đó.
    return (
      <ConvertedOrderStrip
        order={quote.convertedOrder}
        accepted={displayTotals(quote)?.total ?? null}
      />
    );
  if (hasPriceReviewNotice(quote)) return <PriceReviewNotice quote={quote} action={chatLink} />;
  if (quote.cancellationReason)
    return (
      <NoticeStrip tone="danger" action={<NewQuoteLink customerId={quote.customerId} />}>
        <strong>Lý do huỷ:</strong> {quote.cancellationReason}
      </NoticeStrip>
    );
  if (quote.legacy)
    return <NoticeStrip tone="info">Báo giá cũ, chỉ xem. Cần bán: lập báo giá mới.</NoticeStrip>;
  // Right under the button that sends it, "Sẵn sàng gửi" tells whoever has that button nothing more.
  if (canSend && readyToSend(quote)) return null;
  return (
    <NoticeStrip
      tone={draftNeedsPriceApproval(quote) ? "warning" : "info"}
      action={
        <NoticeStripActions>
          {chatLink}
          {ended && <NewQuoteLink customerId={quote.customerId} />}
        </NoticeStripActions>
      }
    >
      {quoteNextStep(quote)}
    </NoticeStrip>
  );
}
