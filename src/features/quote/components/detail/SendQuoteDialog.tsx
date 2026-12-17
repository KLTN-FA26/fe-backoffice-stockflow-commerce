"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ADMIN_ROUTES, QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import {
  isQuoteErrorCode,
  QUOTE_FREIGHT_EDIT_CODES,
  QUOTE_PRICE_MISSING_CODES,
} from "@/features/quote/errors";
import { formatDeliveryAddress, freightReadiness } from "@/features/quote/freight-selectors";
import { useSendQuote } from "@/features/quote/mutations";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import { QuoteMergeError } from "../amendment/QuoteMergeError";
import { SendReadinessList } from "../freight/SendReadinessList";
import { PricingNotReadyError, QUOTE_PRICING_NOT_READY } from "./PricingNotReadyError";

import type { Quote } from "@/features/quote/types";

/**
 * Xác nhận gửi báo giá cho khách (gửi kèm `version`); BE từ chối vì thiếu phí khuôn / giá → về form sửa để nhập; vì
 * bậc giá / phí khuôn chưa có giá vốn (409 QUOTE_PRICING_NOT_READY, ADR-0021) → hộp giữ nguyên và liệt kê các dòng.
 * 14 BR-10: kiểm tra giá của nháp (`priceCheck.needsApproval`) nói trước khi gửi rằng báo giá sẽ chuyển Quản lý kinh doanh
 * duyệt giá thay vì đến khách; BE quyết định lại lúc gửi và câu báo sau khi gửi đọc theo response (`useSendQuote`).
 * Phí vận chuyển (HOP-DONG-API shipping-fee §3.3 Q5): hộp nêu địa chỉ giao khách sẽ thấy (VC-8) và danh sách điều kiện gửi
 * — địa chỉ, kho, phụ phí, ước tính khớp báo giá; BE từ chối vì thiếu địa chỉ / kho / phụ phí → về form sửa.
 */
export function SendQuoteDialog({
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
  // Refusals answered inside the dialog: merge asks pending, or breaks / plate fees with no cost yet (ADR-0021).
  const [kept, setKept] = useState<unknown>(null);
  const router = useRouter();
  const send = useSendQuote();
  // Tổng BE đã tính cho bản nháp: Sale thấy con số khách sẽ thấy trước khi gửi.
  const total = quote.proposed?.total ?? quote.proposedTotal ?? null;
  const totalText = total != null ? `Tổng có thuế ${formatMoney(total, "VND")}. ` : "";
  // BE `QuoteService.send`: a break below its floor or a plate fee below the plate floor goes to the Sales Manager.
  const approval =
    !!quote.priceCheck?.needsApproval ||
    (quote.priceCheck?.plateFees ?? []).some((fee) => fee.needsApproval);
  const R = QUOTE_PRICE_REVIEW_LABELS.sendDialog;
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        setKept(null);
        onClose();
      }}
      title={approval ? R.approvalTitle : "Gửi báo giá cho khách?"}
      description={
        approval
          ? `${totalText}${R.approvalDescription}`
          : `${totalText}Khách thấy báo giá trong chat / trang báo giá và có thể chấp nhận hoặc yêu cầu sửa. Sau khi gửi không sửa được nội dung.`
      }
      confirmLabel={approval ? R.approvalConfirm : "Gửi khách"}
      variant="default"
      loading={send.isPending}
      closeOnConfirm={false}
      error={
        kept ? (
          <>
            <QuoteMergeError error={kept} quoteId={quote.id} />
            <PricingNotReadyError error={kept} />
          </>
        ) : undefined
      }
      onConfirm={() =>
        send.mutate(
          { id: quote.id, version: quote.version },
          {
            onSuccess: onClose,
            onError: (error) => {
              if (isQuoteErrorCode(error, ["QUOTE_MERGE_ASK_PENDING", QUOTE_PRICING_NOT_READY])) {
                setKept(error);
                return;
              }
              onClose();
              onError(error);
              // Thiếu phí khuôn / giá, phí khuôn không được tính, hay địa chỉ / kho / phụ phí → về form sửa (plan §4).
              if (
                isQuoteErrorCode(error, [...QUOTE_PRICE_MISSING_CODES, ...QUOTE_FREIGHT_EDIT_CODES])
              )
                router.push(ADMIN_ROUTES.quotes.edit(quote.id));
            },
          },
        )
      }
    >
      {/* S03-1: gửi cho ai và hiệu lực đến ngày nào — Sale kiểm lại ngay trong hộp xác nhận. */}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[0.8125rem]">
        <dt className="text-ink-secondary">{QUOTE_FORM_LABELS.send.to}</dt>
        <dd className="text-ink-primary">
          <CustomerName id={quote.customerId} link={false} />
        </dd>
        <dt className="text-ink-secondary">{QUOTE_FORM_LABELS.send.validUntil}</dt>
        <dd className="text-ink-primary tabular-nums">{formatDate(quote.validUntil)}</dd>
        {quote.deliveryAddress && (
          <>
            <dt className="text-ink-secondary">{QUOTE_FORM_LABELS.deliveryAddress.label}</dt>
            <dd className="text-ink-primary">{formatDeliveryAddress(quote.deliveryAddress)}</dd>
          </>
        )}
      </dl>
      <SendReadinessList items={freightReadiness(quote)} />
    </ConfirmDialog>
  );
}
