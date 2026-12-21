"use client";

import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { PRICE_CHECK_VERDICT_LABELS } from "@/constants/labels-quote-costing";
import { formatMoney } from "@/lib/format/money";
import { cn } from "@/lib/utils";

import { MONO } from "../copy";

import type { PriceCheckLine, PriceCheckTier } from "@/features/quote/types";

const S = QUOTE_PRICE_REVIEW_LABELS.section;
const TH = "px-3 py-2 font-medium";
const TD = "px-3 py-1.5 align-top";
const NUM = `${TD} text-right ${MONO}`;

const money = (value: number | null) => (value == null ? "—" : formatMoney(value, "VND"));

/** The verdict's words; a value the screen does not know yet reads "—". */
const verdictText = (tier: PriceCheckTier) =>
  tier.verdict === "UNKNOWN" ? "—" : PRICE_CHECK_VERDICT_LABELS[tier.verdict];

/** Dòng cần duyệt lên đầu bảng (bo-09), giữ thứ tự dòng trong mỗi nhóm. */
export function orderedForReview(lines: readonly PriceCheckLine[]): PriceCheckLine[] {
  return [...lines].sort(
    (a, b) => Number(b.needsApproval) - Number(a.needsApproval) || a.lineNo - b.lineNo,
  );
}

/**
 * Bảng kiểm tra giá (ADR-0021): mỗi bậc của mỗi dòng với giá sàn, giá đề xuất của khung giá (từ giá vốn — Sale không
 * thấy giá vốn) và có phải duyệt không. Số đọc nguyên từ BE (`priceCheck` của nháp, hoặc `priceReview.lines` lúc
 * gửi duyệt) — FE không tự tính. Bậc cần duyệt được tô và ghi "Cần duyệt" bằng chữ.
 */
export function PriceCheckTable({
  lines,
  approved = false,
}: {
  lines: readonly PriceCheckLine[];
  approved?: boolean;
}) {
  return (
    <div
      role="region"
      aria-label={S.caption}
      tabIndex={0}
      className="border-border-default bg-bg-surface focus-visible:ring-brand overflow-x-auto rounded-(--section-radius) border focus-visible:ring-2 focus-visible:outline-none"
    >
      <table className="w-full min-w-[720px] text-[0.8125rem]">
        <caption className="sr-only">{S.caption}</caption>
        <thead className="bg-bg-subtle text-ink-secondary border-b border-(--table-line) text-left">
          <tr>
            <th scope="col" className={TH}>
              {S.lineHeader}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {S.tierHeader}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {S.priceHeader}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {S.floorHeader}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {S.suggestedHeader}
            </th>
            <th scope="col" className={TH}>
              {S.verdictHeader}
            </th>
            <th scope="col" className={TH}>
              {S.statusHeader}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--table-line)]">
          {orderedForReview(lines).flatMap((line) =>
            line.tiers.map((tier, index) => (
              <tr
                key={`${line.lineNo}-${tier.minQuantity}`}
                className={cn(!approved && tier.needsApproval && "bg-warning/5")}
              >
                <td className={TD}>
                  {index === 0 && (
                    <>
                      <span className={`text-ink-primary block ${MONO}`}>
                        {line.lineNo}. {line.sku}
                      </span>
                      <span className="text-ink-secondary block text-xs">
                        {S.cartons(line.cartons)}
                      </span>
                    </>
                  )}
                </td>
                <td className={NUM}>≥ {tier.minQuantity}</td>
                <td className={NUM}>{money(tier.unitPrice)}</td>
                <td className={NUM}>{money(tier.floorUnitPrice)}</td>
                <td className={NUM}>{money(tier.suggestedUnitPrice)}</td>
                <td className={TD}>{verdictText(tier)}</td>
                <td className={TD}>
                  {approved && tier.needsApproval ? (
                    <span className="text-positive-ink font-medium">{S.approved}</span>
                  ) : tier.needsApproval ? (
                    <span className="text-warning-ink font-medium">{S.needsApproval}</span>
                  ) : (
                    <span className="text-ink-secondary">{S.ok}</span>
                  )}
                </td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  );
}
