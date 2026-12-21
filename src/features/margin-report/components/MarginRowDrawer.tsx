"use client";

import { formatDate, formatDateTime } from "@/lib/format/date";
import { DetailSection } from "@/components/shared/DetailSection";
import { SlideOverPanel } from "@/components/shared/SlideOverPanel";

import { MARGIN_REPORT_LABELS } from "@/constants/labels-margin-report";
import { rowTarget } from "../selectors";

import { MarginLineBlock } from "./MarginLineBlock";
import { Money } from "./parts";

import type { MarginReportBasis } from "@/constants/quote-costing";
import type { MarginRow } from "../types";

const L = MARGIN_REPORT_LABELS;
const D = L.drawer;

const outcomeText = (outcome: string): string =>
  Object.hasOwn(D.outcomes, outcome) ? D.outcomes[outcome as keyof typeof D.outcomes] : outcome;

/** Các lần duyệt giá của lần sửa được báo cáo (mọi kết quả), cũ trước. */
function Reviews({ row }: { row: MarginRow }) {
  if (row.reviews.length === 0) return null;
  return (
    <DetailSection title={D.reviews} bare>
      <ul className="divide-y divide-(--table-line) text-[0.8125rem]">
        {row.reviews.map((review) => (
          <li key={review.reviewId} className="flex flex-col gap-0.5 py-2">
            <span className="text-ink-primary font-medium">
              {outcomeText(review.outcome)}
              {review.belowCost && ` · ${L.belowCostTag}`}
            </span>
            {review.decidedAt && (
              <span className="text-ink-secondary text-xs">
                {D.reviewLine(review.decidedByName ?? L.none, formatDateTime(review.decidedAt))}
              </span>
            )}
            {review.reason && <span className="text-ink-secondary text-xs">{review.reason}</span>}
          </li>
        ))}
      </ul>
    </DetailSection>
  );
}

/**
 * Ngăn chi tiết một dòng của báo cáo: các dòng hàng (mức đang áp, mọi mức đã gửi kèm sàn / đề xuất / vùng, ai duyệt mức
 * dưới sàn và vì sao) và các lần duyệt giá. Dữ liệu có sẵn trên dòng — không gọi thêm BE.
 */
export function MarginRowDrawer({
  row,
  basis,
  onClose,
}: {
  row: MarginRow | null;
  basis: MarginReportBasis;
  onClose: () => void;
}) {
  const target = row ? rowTarget(row, basis) : null;
  return (
    <SlideOverPanel
      open={row !== null}
      onClose={onClose}
      size="xl"
      title={D.title(target?.code ?? L.none)}
      subtitle={
        row
          ? [L.kinds[row.kind], formatDate(row.rowAt), row.customerName].filter(Boolean).join(" · ")
          : null
      }
    >
      {row?.kind === "PLATE" ? (
        <p className="text-[0.8125rem]">
          <span className="text-ink-secondary">{D.plateCost}: </span>
          <Money amount={row.plateCostBorneByCompany} />
        </p>
      ) : (
        row && (
          <div className="flex flex-col gap-4">
            <DetailSection title={D.lines} bare>
              {row.lines.length === 0 ? (
                <p className="text-ink-secondary text-sm">{D.noLines}</p>
              ) : (
                <ul className="divide-y divide-(--table-line)">
                  {row.lines.map((line) => (
                    <MarginLineBlock
                      key={`${line.quoteId ?? ""}-${line.lineNo}-${line.reversal}`}
                      line={line}
                    />
                  ))}
                </ul>
              )}
            </DetailSection>
            <Reviews row={row} />
          </div>
        )
      )}
    </SlideOverPanel>
  );
}
