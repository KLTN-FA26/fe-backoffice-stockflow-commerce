"use client";

import { supplementRefusal } from "@/lib/domain/quote-supplement";

import { quoteErrorMessage } from "@/features/quote/errors";
import { isSupplementQuote } from "@/features/quote/supplement-selectors";

import { ProjectConversationAction } from "@/components/backoffice/ProjectConversationAction";
import { RequoteAction } from "@/components/backoffice/RequoteAction";
import { SupplementQuoteAction } from "@/components/backoffice/SupplementQuoteAction";

import { QuoteStaffActions } from "../detail/QuoteStaffActions";

import type { Quote } from "@/features/quote/types";

/**
 * Thao tác ở header báo giá: các nút theo vòng đời (`QuoteStaffActions`) và, trên báo giá thường đã thành đơn, "Lập báo
 * giá bổ sung" (flow audit 2026-12-03 §6.1) — tắt kèm lý do khi đơn đã qua bước hợp đồng hay đã huỷ (hợp đồng đã ký thì
 * BE trả lý do: trang báo giá không đọc hợp đồng). "Báo giá lại" trên báo giá đã chấp nhận / đã thành đơn (B3.1).
 */
export function QuoteHeaderActions({ quote }: { quote: Quote }) {
  const order = quote.convertedOrder;
  const amendable =
    quote.status === "CONVERTED" && !!order && !quote.legacy && !isSupplementQuote(quote);
  // "Báo giá lại" (BR-Q23, BE `RequoteService.fromQuote`): ACCEPTED or CONVERTED, never a legacy quote, a supplement
  // only once applied (CONVERTED). UI-only — Backend phải re-check (409 REQUOTE_SOURCE_INVALID).
  const requotable =
    (quote.status === "ACCEPTED" || quote.status === "CONVERTED") &&
    !quote.legacy &&
    (!isSupplementQuote(quote) || quote.status === "CONVERTED");
  return (
    <div className="flex flex-wrap items-start justify-end gap-2">
      <ProjectConversationAction customerId={quote.customerId} projectId={quote.projectId} />
      {amendable && order && (
        <SupplementQuoteAction
          baseQuoteId={quote.id}
          baseQuoteNumber={quote.quoteNumber}
          noProject={quote.noProject || !quote.projectId}
          refusal={supplementRefusal({ orderStatus: order.status })}
          errorMessage={(error) => quoteErrorMessage(error)}
        />
      )}
      {requotable && (
        <RequoteAction
          source={{ kind: "quote", quoteId: quote.id }}
          sourceNumber={quote.quoteNumber}
          customerId={quote.customerId}
          errorMessage={(error) => quoteErrorMessage(error)}
        />
      )}
      <QuoteStaffActions quote={quote} />
    </div>
  );
}
