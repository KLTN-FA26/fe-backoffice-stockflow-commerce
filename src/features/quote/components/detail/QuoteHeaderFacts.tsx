"use client";

import { differenceInCalendarDays, parseISO } from "date-fns";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { todayVn } from "@/features/quote/form-schemas";
import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants/labels-quote-price-review";
import { displayedPriceCheck, displayTotals, isExpired } from "@/features/quote/selectors";
import { CustomerName } from "@/components/backoffice/CustomerName";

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

/** Kiểm giá của bản đang xem (`displayedPriceCheck`): đã duyệt, cần duyệt, đạt, hoặc không có gì để báo. */
function priceVerdict(quote: Quote): "approved" | "ok" | "needsApproval" | null {
  const { approved, lines } = displayedPriceCheck(quote);
  if (approved) return "approved";
  if (!lines.length) return null;
  return lines.some((line) => line.needsApproval) ? "needsApproval" : "ok";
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
          {verdict === "approved" ? (
            <span className="text-positive-ink text-xs font-medium">
              {QUOTE_PRICE_REVIEW_LABELS.section.approved}
            </span>
          ) : (
            <LinePriceVerdictChip verdict={verdict} />
          )}
        </Fact>
      )}
    </span>
  );
}
