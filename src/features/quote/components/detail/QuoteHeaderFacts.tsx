"use client";

import { differenceInCalendarDays, parseISO } from "date-fns";

import { ADMIN_ROUTES, ORDER_PERMISSIONS, QUOTE_PERMISSIONS } from "@/constants";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { REQUOTE_LABELS } from "@/constants/labels-requote";
import { useCan } from "@/lib/auth/components/Can";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { useOrderNumber } from "@/lib/references/requote";
import { todayVn } from "@/features/quote/form-schemas";
import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants/labels-quote-price-review";
import { useQuote } from "@/features/quote/queries";
import {
  displayedPriceCheck,
  displayTotals,
  isExpired,
  pricingNotReadyReason,
} from "@/features/quote/selectors";
import { QUOTE_FORM_PRICING_LABELS } from "@/constants/labels-quote-form-pricing";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";

import { MONO } from "../copy";
import { LinePriceVerdictChip } from "../form/LinePriceVerdict";
import { lineFigures } from "./QuoteLinesTable";

import type { ReactNode } from "react";
import type { Quote } from "@/features/quote/types";

function Fact({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      {label && <span className="text-ink-secondary">{label}</span>}
      <span className="text-ink-primary font-medium">{children}</span>
    </span>
  );
}

/**
 * Kiểm giá của bản đang xem (`displayedPriceCheck`): chưa đủ giá vốn, đã duyệt, cần duyệt, đạt, hoặc không có gì để báo.
 * A draft whose live check is not ready (a line with no cost, or a plate fee that cannot be decided) cannot be sent, so it
 * never reads "Đạt" nor "Đã duyệt", whatever its lines' tiers say.
 */
function priceVerdict(quote: Quote): "notReady" | "approved" | "ok" | "needsApproval" | null {
  if (quote.status === "DRAFT" && pricingNotReadyReason(quote.priceCheck)) return "notReady";
  const { approved, lines } = displayedPriceCheck(quote);
  if (approved) return "approved";
  if (!lines.length) return null;
  return lines.some((line) => line.needsApproval) ? "needsApproval" : "ok";
}

const LINK = "text-accent-text hover:underline";

/**
 * B3.1 (BE `Quotes.RequotedFromView`): "Báo giá lại từ <số>" linking back to the source. The view carries only ids, so
 * the number is read from the source (`GET /quotes/{id}`, or `GET /orders/{id}` with `sales-orders:READ`); until then, or
 * without that right, the fact names the kind of source.
 */
function RequotedFromFact({ from }: { from: NonNullable<Quote["requotedFrom"]> }) {
  const canReadOrder = useCan(ORDER_PERMISSIONS.read);
  const source = useQuote(from.quoteId);
  const order = useOrderNumber(from.orderId, canReadOrder);
  const target = from.quoteId
    ? {
        permission: QUOTE_PERMISSIONS.viewPage,
        href: ADMIN_ROUTES.quotes.detail(from.quoteId),
        label: source.data?.quoteNumber ?? REQUOTE_LABELS.sourceQuote,
      }
    : from.orderId
      ? {
          permission: ORDER_PERMISSIONS.viewPage,
          href: ADMIN_ROUTES.orders.detail(from.orderId),
          label: order.data ?? REQUOTE_LABELS.sourceOrder,
        }
      : null;
  if (!target) return null;
  return (
    <Fact label={REQUOTE_LABELS.fact}>
      <PermittedLink permission={target.permission} href={target.href} className={LINK}>
        <span className={MONO}>{target.label}</span>
      </PermittedLink>
    </Fact>
  );
}

/**
 * Dữ kiện chính ở header báo giá (GIAO-DIEN §2.2; Fiori header ≤ 5 cặp nhãn – giá trị, Salesforce highlights panel):
 * khách · tổng có thuế · hiệu lực (còn N ngày) · số thùng · kết quả kiểm giá. Số của BE, FE không tự tính.
 */
export function QuoteHeaderFacts({ quote }: { quote: Quote }) {
  const totals = displayTotals(quote);
  const cartons = quote.lines.reduce((sum, line) => sum + (lineFigures(line).cartons ?? 0), 0);
  const expired = quote.status === "SENT" && isExpired(quote.validUntil);
  const validDay = new Date(quote.validUntil).toLocaleDateString("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
  });
  const daysLeft = differenceInCalendarDays(parseISO(validDay), parseISO(todayVn()));
  const open = quote.status === "DRAFT" || quote.status === "SENT";
  const verdict = priceVerdict(quote);
  return (
    <span className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
      <Fact>
        {/* #286: tên / mã khách BE kèm sẵn → không tra `GET /customers/{id}` khi đã có tên */}
        <CustomerName id={quote.customerId} name={quote.customerName} code={quote.customerCode} />
      </Fact>
      <Fact label={quote.accepted ? "Tổng đã chấp nhận" : "Tổng có thuế"}>
        <span className={MONO}>{totals ? formatMoney(totals.total, "VND") : "—"}</span>
      </Fact>
      <Fact label="Hiệu lực đến">
        <span className={expired ? "text-danger" : "tabular-nums"}>
          {formatDate(quote.validUntil)}
          {expired
            ? " — Hết hiệu lực"
            : open && daysLeft > 0
              ? ` (${QUOTE_FORM_LABELS.validity.daysLeft(daysLeft).toLowerCase()})`
              : ""}
        </span>
      </Fact>
      <Fact label="Số thùng">
        <span className={MONO}>{cartons.toLocaleString("vi-VN")}</span>
      </Fact>
      {verdict && (
        <Fact label="Giá">
          {verdict === "notReady" ? (
            <span title={pricingNotReadyReason(quote.priceCheck) ?? undefined}>
              <LinePriceVerdictChip
                verdict="noPrice"
                label={QUOTE_FORM_PRICING_LABELS.headerNotReady}
              />
            </span>
          ) : verdict === "approved" ? (
            <span className="text-positive-ink text-xs font-medium">
              {QUOTE_PRICE_REVIEW_LABELS.section.approved}
            </span>
          ) : (
            <LinePriceVerdictChip verdict={verdict} />
          )}
        </Fact>
      )}
      {quote.requotedFrom && <RequotedFromFact from={quote.requotedFrom} />}
    </span>
  );
}
