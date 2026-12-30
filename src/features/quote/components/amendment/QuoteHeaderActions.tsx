"use client";

import { supplementRefusal } from "@/lib/domain/quote-supplement";

import { quoteErrorMessage } from "@/features/quote/errors";
import { isSupplementQuote } from "@/features/quote/supplement-selectors";

import { ProjectConversationAction } from "@/components/backoffice/ProjectConversationAction";
import { RequoteAction } from "@/components/backoffice/RequoteAction";
import { SupplementQuoteAction } from "@/components/backoffice/SupplementQuoteAction";

import { QuoteStaffActions } from "../detail/QuoteStaffActions";
import { useWaitingConversation } from "../detail/strip-parts";

import type { Quote } from "@/features/quote/types";

/**
 * Thao tác ở header báo giá: các nút theo vòng đời (`QuoteStaffActions`) và trong menu của nó, trên báo giá thường đã
 * thành đơn, "Lập báo giá bổ sung" (flow audit 2026-12-03 §6.1) — tắt kèm lý do khi đơn đã qua bước hợp đồng hay đã huỷ
 * (hợp đồng đã ký thì BE trả lý do: trang báo giá không đọc hợp đồng). "Báo giá lại" trên báo giá đã chấp nhận / đã thành
 * đơn (B3.1). Both are done now and then, so they stand in the menu as on the order's page: the one filled button of the
 * page is the next step (owner 30/12/2026).
 */
export function QuoteHeaderActions({ quote }: { quote: Quote }) {
  const order = quote.convertedOrder;
  // The strip below the header opens the same conversation while the quote waits on its customer: not offered twice. A
  // strip that fell back on the customer's latest chat may be about another project, so the project's own stays here.
  const stripHasChat = useWaitingConversation(quote)?.aboutQuote === true && !quote.legacy;
  const amendable =
    quote.status === "CONVERTED" && !!order && !quote.legacy && !isSupplementQuote(quote);
  // "Báo giá lại" (BR-Q23, BE `RequoteService.fromQuote`): ACCEPTED or CONVERTED, never a legacy quote, a supplement
  // only once applied (CONVERTED). UI-only — Backend phải re-check (409 REQUOTE_SOURCE_INVALID).
  const requotable =
    (quote.status === "ACCEPTED" || quote.status === "CONVERTED") &&
    !quote.legacy &&
    (!isSupplementQuote(quote) || quote.status === "CONVERTED");
  return (
    <QuoteStaffActions
      quote={quote}
      menuExtra={
        <>
          {amendable && order && (
            <SupplementQuoteAction
              baseQuoteId={quote.id}
              noProject={quote.noProject || !quote.projectId}
              refusal={supplementRefusal({ orderStatus: order.status })}
              errorMessage={(error) => quoteErrorMessage(error)}
            />
          )}
          {requotable && <RequoteAction source={{ kind: "quote", quoteId: quote.id }} />}
          {!stripHasChat && (
            <ProjectConversationAction
              customerId={quote.customerId}
              projectId={quote.projectId}
              asMenuItem
            />
          )}
        </>
      }
    />
  );
}
