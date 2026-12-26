"use client";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { DetailPanel } from "@/components/shared/DetailPanel";

import { QuoteLineRow } from "./QuoteLineRow";
import { QuoteLinesHead } from "./QuoteLinesHead";
import { QuoteTotalsPreview } from "./QuoteTotalsPreview";

import type { ReactNode } from "react";
import type { DraftPriceCheck } from "./useLinePriceCheck";
import type { UseFieldArrayReturn, UseFormReturn } from "react-hook-form";
import type { Quote, QuoteFormValues } from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.lines;

/**
 * Mục "Dòng hàng" của form báo giá: MỘT bảng, mỗi dòng một hàng (GIAO-DIEN §1.2). Dòng, SKU và số thùng là của yêu cầu giá
 * (HOP-DONG-API 2026-12-18 §6.2): không thêm, không đổi; Sale nhập giá một thùng. Báo giá bổ sung truyền `supplement`:
 * dưới tên hàng ghi vai trò của dòng, dòng giữ bỏ được (giữ lại được), phần dưới bảng là các dòng đã bỏ.
 */
export function QuoteLinesEditor({
  form,
  lines,
  quote,
  supplement,
  progress,
  priceCheck,
}: {
  /** The price check of the whole draft (one BE call, `useDraftPriceCheck`). */
  priceCheck: DraftPriceCheck;
  form: UseFormReturn<QuoteFormValues>;
  lines: UseFieldArrayReturn<QuoteFormValues, "lines">;
  quote: Quote;
  /** "✓ Xong" / "Còn thiếu n" của phần này (kế hoạch 2). */
  progress?: ReactNode;
  supplement?: {
    /** Under the product of a line: what the supplement does with it, and the order's line before the change. */
    lead: (index: number) => ReactNode;
    hidden: (index: number) => boolean;
    canRemove: (index: number) => boolean;
    removeLine: (index: number) => void;
    footer: ReactNode;
  } | null;
}) {
  const saved = new Map(quote.lines.map((line) => [line.id, line]));
  const shown = lines.fields.filter((_, index) => !supplement?.hidden(index)).length;
  return (
    <DetailPanel title={L.title} count={shown} step={2} progress={progress} flush>
      <div className="overflow-x-auto">
        {/* Fixed layout (owner 06/12/2026): the header's widths hold, the product column takes the rest and wraps; no
            sideways scroll from 1366 px up. */}
        <table className="w-full min-w-[66rem] table-fixed text-sm">
          <caption className="sr-only">{L.caption}</caption>
          <QuoteLinesHead removable={!!supplement} />
          <tbody className="divide-y divide-(--table-line)">
            {lines.fields.map((field, index) =>
              supplement?.hidden(index) ? null : (
                <QuoteLineRow
                  key={field.id}
                  form={form}
                  index={index}
                  saved={saved.get(form.getValues(`lines.${index}.lineId`))}
                  check={priceCheck.lineAt(index)}
                  previousQuoteId={quote.requotedFrom?.quoteId}
                  lead={supplement?.lead(index)}
                  removable={!!supplement}
                  onRemove={
                    supplement?.canRemove(index) ? () => supplement.removeLine(index) : undefined
                  }
                />
              ),
            )}
          </tbody>
        </table>
      </div>
      {supplement?.footer}
      {/* px-3 like the table's cells: the totals end where the table's last column does. */}
      <div className="border-t border-(--table-line) px-3 py-3">
        <QuoteTotalsPreview
          form={form}
          quote={quote}
          suggestedOf={(index) => priceCheck.lineAt(index).suggested}
        />
      </div>
    </DetailPanel>
  );
}
