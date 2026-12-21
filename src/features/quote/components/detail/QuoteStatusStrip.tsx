"use client";

import Link from "next/link";
import { FilePlus2, FileSignature, MessageSquare, Pencil } from "lucide-react";

import {
  ADMIN_ROUTES,
  CHAT_PERMISSIONS,
  PLATE_SET_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  QUOTE_PERMISSIONS,
  QUOTE_PRICE_APPROVAL_PERMISSIONS,
} from "@/constants";
import { useAuthStore } from "@/lib/auth";
import { useCan } from "@/lib/auth/components/Can";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { useQuoteConversationId } from "@/features/quote/queries";
import { QUOTE_FORM_PRICING_LABELS } from "@/constants/labels-quote-form-pricing";
import {
  isExpired,
  isPriceReviewSubmitter,
  lastChangeRequest,
  notReadyPlateFees,
  sendBlockReason,
} from "@/features/quote/selectors";
import { mergeAskBlock } from "@/features/quote/supplement-selectors";
import { DETAIL_ACTION_CLASS } from "@/components/shared/DetailSection";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { MONO } from "../copy";
import { WithdrawnText } from "./QuoteNotices";
import { PriceReviewNotice } from "../price-review/PriceReviewNotice";
import { draftNeedsPriceApproval, quoteNextStep } from "./QuoteNextStep";

import type { ReactNode } from "react";
import type { Quote } from "@/features/quote/types";

const LINK_BUTTON = `${DETAIL_ACTION_CLASS.outline} w-auto shrink-0 gap-1.5`;

/** Thông báo một dòng kèm nút đi tiếp bên phải (Atlassian section message: cảnh báo luôn có lối đi tiếp). */
function Strip({
  tone,
  action,
  children,
}: {
  tone: "info" | "warning" | "positive" | "danger";
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Notice
      tone={tone}
      className="items-center text-sm [&>div]:flex [&>div]:w-full [&>div]:flex-wrap [&>div]:items-center [&>div]:justify-between [&>div]:gap-2"
    >
      <span className="min-w-0">{children}</span>
      {action}
    </Notice>
  );
}

/** Bản sửa đang chờ / bị từ chối / vừa được duyệt giá của chính bản đang xem (14 BR-10). */
function hasPriceReviewNotice(quote: Quote): boolean {
  const review = quote.priceReview;
  if (!review || review.revision !== quote.revision) return false;
  return review.outcome !== "PENDING" || quote.priceReviewPending;
}

/**
 * Dải thông báo DUY NHẤT của trang báo giá (GIAO-DIEN §2.2; Fiori message strip: một dải mỗi vùng, không xếp chồng). Lấy
 * điều quan trọng nhất theo thứ tự: khách yêu cầu sửa (bản nháp sửa, kèm lý do chặn gửi) > bị chặn gửi > đã tạo đơn > duyệt giá > lý do huỷ > báo giá cũ >
 * bước tiếp theo — mỗi dải có nút đi tiếp khi có việc để làm.
 */
export function QuoteStatusStrip({ quote }: { quote: Quote }) {
  const canChat = useCan(CHAT_PERMISSIONS.read);
  const canCreate = useCan(PRICING_REQUEST_PERMISSIONS.create);
  const canEdit = useCan(QUOTE_PERMISSIONS.update);
  const canOpenPlateSets = useCan(PLATE_SET_PERMISSIONS.viewPage);
  const meId = useAuthStore((state) => state.user?.userId ?? null);
  // Bốn mắt: người gửi duyệt không duyệt được, dù có quyền (14 BR-10)
  const canApprovePrice =
    useCan(QUOTE_PRICE_APPROVAL_PERMISSIONS.approve) && !isPriceReviewSubmitter(quote, meId);
  const waitsOnCustomer = quote.status === "SENT" || quote.status === "CHANGES_REQUESTED";
  const conversation = useQuoteConversationId(quote, canChat && waitsOnCustomer);
  const draft = quote.status === "DRAFT";
  const ended =
    quote.status === "EXPIRED" ||
    quote.status === "CANCELLED" ||
    (quote.status === "SENT" && isExpired(quote.validUntil));

  const editLink = canEdit && (
    <Button asChild size="sm" variant="outline" className={LINK_BUTTON}>
      <Link href={ADMIN_ROUTES.quotes.edit(quote.id)}>
        <Pencil className="size-3.5" aria-hidden="true" /> Sửa báo giá
      </Link>
    </Button>
  );
  const chatLink = conversation.data && (
    <Button asChild size="sm" variant="outline" className={LINK_BUTTON}>
      <Link href={ADMIN_ROUTES.chat.detail(conversation.data)}>
        <MessageSquare className="size-3.5" aria-hidden="true" /> Mở hội thoại
      </Link>
    </Button>
  );
  const newQuoteLink = ended && canCreate && (
    // Báo giá mới bắt đầu từ một yêu cầu xin giá cho đúng khách này (HOP-DONG-API 18/12 §2.4).
    <Button asChild size="sm" className={`${DETAIL_ACTION_CLASS.primary} w-auto shrink-0 gap-1.5`}>
      <Link href={ADMIN_ROUTES.pricingRequests.create({ customerId: quote.customerId })}>
        <FilePlus2 className="size-3.5" aria-hidden="true" /> Lập báo giá mới
      </Link>
    </Button>
  );

  // Q7 (owner 2026-12-04): a customer merge ask waiting blocks both sending and approving the prices — it leads the
  // strip, with the way to the ask (this page's, or the base quote's for a supplement).
  const merge = mergeAskBlock(quote);
  if (merge)
    return (
      <Strip
        tone="warning"
        action={
          <Button asChild size="sm" variant="outline" className={LINK_BUTTON}>
            <Link href={merge.href}>{merge.label}</Link>
          </Button>
        }
      >
        <span id="quote-merge-blocked">{merge.reason}</span>
      </Strip>
    );
  const blocked = draft && !quote.priceReviewPending ? sendBlockReason(quote) : null;
  // A plate fee that cannot be decided is entered on the plate set, not on the quote: the way there for whoever may open it
  // (`production-plate-sets:VIEW_PAGE`); one SKU opens its sets, several the list.
  const plateSkus = draft
    ? [...new Set(notReadyPlateFees(quote.priceCheck).map((fee) => fee.sku))]
    : [];
  const plateSetLink = blocked && canOpenPlateSets && plateSkus.length > 0 && (
    <Button asChild size="sm" variant="outline" className={LINK_BUTTON}>
      <Link
        href={
          plateSkus.length === 1
            ? ADMIN_ROUTES.plateSets.ofSku(plateSkus[0] ?? "")
            : ADMIN_ROUTES.plateSets.list
        }
      >
        {QUOTE_FORM_PRICING_LABELS.send.openPlateSet}
      </Link>
    </Button>
  );
  const blockedActions = plateSetLink ? (
    <span className="flex shrink-0 gap-2">
      {plateSetLink}
      {editLink}
    </span>
  ) : (
    editLink
  );
  // Bản nháp sửa: ý khách là lý do đang sửa, nên đứng đầu dải; lý do chưa gửi được (nếu có) nối ngay dưới.
  const reason = draft && !hasPriceReviewNotice(quote);
  // Flow audit §3.3: nháp Sale thu hồi — lý do thu hồi thay cho ý khách cũ.
  const withdrawn = reason && quote.revisionCause === "SALES_WITHDRAWN";
  const request = reason && !withdrawn ? lastChangeRequest(quote.history) : null;
  if (withdrawn)
    return (
      <Strip tone="info" action={blockedActions}>
        <WithdrawnText quote={quote} />
        {blocked && <span className="text-ink-secondary mt-0.5 block">{blocked}</span>}
      </Strip>
    );
  if (request)
    return (
      <Strip tone="warning" action={blockedActions}>
        <strong>
          Khách yêu cầu sửa (bản {request.revision}, {formatDateTime(request.at)}):
        </strong>{" "}
        <span className="whitespace-pre-line">{request.feedback ?? "Không ghi nội dung."}</span>
        {blocked && <span className="text-ink-secondary mt-0.5 block">{blocked}</span>}
      </Strip>
    );
  if (blocked)
    return (
      <Strip tone="warning" action={blockedActions}>
        {blocked}
      </Strip>
    );
  if (quote.status === "CHANGES_REQUESTED" && quote.customerFeedback)
    return (
      <Strip tone="warning" action={chatLink}>
        <strong>Khách yêu cầu sửa:</strong>{" "}
        <span className="whitespace-pre-line">{quote.customerFeedback}</span>
      </Strip>
    );
  if (quote.convertedOrder)
    // Đã tạo đơn đứng trước dải duyệt giá: báo giá đã thành đơn thì việc tiếp theo là hợp đồng của đơn (14 §4.3 bước 8),
    // dải "giá đã được duyệt" của bản này không còn gì để làm nên không được che lối đi đó.
    return (
      <Strip
        tone="positive"
        action={
          <span className="flex shrink-0 gap-2">
            <Button asChild size="sm" variant="outline" className={LINK_BUTTON}>
              <Link href={ADMIN_ROUTES.orders.detail(quote.convertedOrder.orderId)}>Mở đơn</Link>
            </Button>
            <Button
              asChild
              size="sm"
              className={`${DETAIL_ACTION_CLASS.primary} w-auto shrink-0 gap-1.5`}
            >
              <Link href={ADMIN_ROUTES.orders.contract(quote.convertedOrder.orderId)}>
                <FileSignature className="size-3.5" aria-hidden="true" /> Hợp đồng
              </Link>
            </Button>
          </span>
        }
      >
        Đã tạo đơn <span className={MONO}>{quote.convertedOrder.orderNumber}</span> —{" "}
        <span className={MONO}>{formatMoney(quote.convertedOrder.total, "VND")}</span>. Bước tiếp
        theo: lập và ký hợp đồng trên đơn.
      </Strip>
    );
  if (hasPriceReviewNotice(quote)) return <PriceReviewNotice quote={quote} />;
  if (quote.cancellationReason)
    return (
      <Strip tone="danger" action={newQuoteLink}>
        <strong>Lý do huỷ:</strong> {quote.cancellationReason}
      </Strip>
    );
  if (quote.legacy)
    return <Strip tone="info">Báo giá cũ — chỉ xem. Cần bán: lập báo giá mới.</Strip>;
  return (
    <Strip
      tone={draftNeedsPriceApproval(quote) ? "warning" : "info"}
      action={
        chatLink || newQuoteLink ? (
          <span className="flex shrink-0 gap-2">
            {chatLink}
            {newQuoteLink}
          </span>
        ) : undefined
      }
    >
      {quoteNextStep(quote, canApprovePrice)}
    </Strip>
  );
}
