"use client";

import { formatMoney } from "@/lib/format/money";
import { plateChecksWithoutFee } from "@/features/quote/plate-work-selectors";
import { displayTotals } from "@/features/quote/selectors";
import { DetailPanel } from "@/components/shared/DetailPanel";

import { MONO } from "../copy";
import { QuoteFeeRows } from "./QuoteFeeRows";

import type { Quote } from "@/features/quote/types";

/**
 * Bảng phí + tổng (chưa thuế / thuế / có thuế) — số của BE (`proposed` hoặc `accepted`). Phụ phí theo thùng (pricing plan
 * §4) là dòng BE tự lập, chỉ đọc: "đơn giá / thùng × số thùng — lý do" (khách đọc lý do này). Phí khuôn kèm phần việc khuôn.
 */
export function QuoteFeesTotals({ quote }: { quote: Quote }) {
  const totals = displayTotals(quote);
  return (
    <DetailPanel title="Phí & tổng">
      {/* Compact: the fees on the left, the totals on the right of the same band (no tall empty area). */}
      <div className="grid grid-cols-1 items-start gap-x-8 gap-y-3 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {quote.fees.length === 0 && plateChecksWithoutFee(quote).length === 0 ? (
          <p className="text-ink-tertiary text-[0.8125rem]">Không có phí</p>
        ) : (
          <QuoteFeeRows quote={quote} />
        )}
        {/* Totals sit right of the amounts they add up, as on an invoice. */}
        <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 border-t border-(--table-line) pt-3 text-[0.8125rem] lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
          {totals ? (
            <>
              <dt className="text-ink-secondary">Tiền hàng</dt>
              <dd className={`text-right ${MONO}`}>{formatMoney(totals.subtotal, "VND")}</dd>
              <dt className="text-ink-secondary">Phí</dt>
              <dd className={`text-right ${MONO}`}>{formatMoney(totals.fees, "VND")}</dd>
              <dt className="text-ink-secondary">Thuế</dt>
              <dd className={`text-right ${MONO}`}>{formatMoney(totals.tax, "VND")}</dd>
              <dt className="text-ink-primary font-semibold">
                {quote.accepted ? "Tổng đã chấp nhận (có thuế)" : "Tổng có thuế"}
              </dt>
              <dd className={`text-ink-primary text-right font-semibold ${MONO}`}>
                {formatMoney(totals.total, "VND")}
              </dd>
            </>
          ) : (
            <dd className="text-ink-tertiary col-span-2">Chưa đủ giá</dd>
          )}
        </dl>
      </div>
    </DetailPanel>
  );
}
