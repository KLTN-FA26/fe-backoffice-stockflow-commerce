"use client";

import { RotateCw } from "lucide-react";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { QuoteLineRow } from "./QuoteLineRow";
import { QuoteLinesHead } from "./QuoteLinesHead";
import { QuoteTotalsPreview } from "./QuoteTotalsPreview";

import type { ReactNode } from "react";
import type { RenderAskCost } from "./LinePriceReference";
import type { DraftPriceCheck } from "./useLinePriceCheck";
import type { UseFieldArrayReturn, UseFormReturn } from "react-hook-form";
import type { CustomerSku, Quote, QuoteFormValues } from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.lines;

export interface CustomerSkusState {
  pending: boolean;
  error: boolean;
  fetching: boolean;
  retry: () => void;
}

/**
 * Mục "Dòng hàng" của form báo giá: MỘT bảng, mỗi dòng một hàng (GIAO-DIEN §1.2, kiểu dòng báo giá của Odoo), tạm tính
 * canh phải dưới bảng. Không có nút "Thêm dòng" (F2, 03/12/2026): dòng đến từ yêu cầu báo giá của khách, hoặc dòng đầu của
 * báo giá mới; BE vẫn nhận thêm dòng. Báo giá bổ sung (flow audit 2026-12-03 §6.3) truyền `supplement`: ô đầu dòng ghi vai
 * trò, bỏ dòng đơn qua `removeLine` (giữ lại được), phần dưới bảng thêm SKU / dòng đã bỏ.
 */
export function QuoteLinesEditor({
  form,
  lines,
  quote,
  customerId,
  skus,
  skusState,
  unitsPerCartonOf,
  skuLocked,
  supplement,
  progress,
  priceCheck,
  renderAskCost,
}: {
  /** The price check of the whole draft (one BE call, `useDraftPriceCheck`). */
  priceCheck: DraftPriceCheck;
  /** "Xin giá vốn" of a line with no cost: filled by the page (P3's button); nothing renders without it. */
  renderAskCost?: RenderAskCost;
  form: UseFormReturn<QuoteFormValues>;
  lines: UseFieldArrayReturn<QuoteFormValues, "lines">;
  quote?: Quote;
  customerId: string;
  skus: readonly CustomerSku[];
  skusState: CustomerSkusState;
  unitsPerCartonOf: (sku: string) => number | null;
  /** F2: báo giá lập từ yêu cầu báo giá của khách (`useQuoteFromRequest`) — SKU từng dòng chỉ đọc. */
  skuLocked: boolean;
  /** "✓ Xong" / "Còn thiếu n" của phần này (kế hoạch 2). */
  progress?: ReactNode;
  supplement?: {
    lead: (index: number) => ReactNode;
    /** Dòng giữ / đổi một dòng đơn: SKU cố định. */
    skuLocked: (index: number) => boolean;
    removeLine: (index: number) => void;
    footer: ReactNode;
  } | null;
}) {
  const rootError = form.formState.errors.lines?.root?.message;
  return (
    <DetailPanel
      title={L.title}
      count={customerId ? lines.fields.length : undefined}
      step={2}
      progress={progress}
      flush
    >
      {!customerId ? (
        <p className="text-ink-secondary p-4 text-sm">{L.needCustomer}</p>
      ) : skusState.error ? (
        <div className="p-4">
          <Notice tone="danger" live>
            <span className="flex flex-wrap items-center gap-2">
              {QUOTE_FORM_LABELS.skuLoad.failed}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1.5"
                disabled={skusState.fetching}
                onClick={skusState.retry}
              >
                <RotateCw
                  className={`size-3.5 ${skusState.fetching ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                {QUOTE_FORM_LABELS.skuLoad.retry}
              </Button>
            </span>
          </Notice>
        </div>
      ) : !skusState.pending && skus.length === 0 ? (
        <div className="p-4">
          <Notice tone="warning">{L.noSkus}</Notice>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            {/* Fixed layout (owner 06/12/2026): the header's widths hold, the product column takes the rest. */}
            <table className="w-full min-w-[1180px] table-fixed text-sm">
              <caption className="sr-only">{L.caption}</caption>
              <QuoteLinesHead wideLead={!!supplement} />
              <tbody className="divide-y divide-(--table-line)">
                {lines.fields.map((field, index) => (
                  <QuoteLineRow
                    key={field.id}
                    form={form}
                    index={index}
                    skus={skus}
                    check={priceCheck.lineAt(index)}
                    quoteId={quote?.id}
                    previousQuoteId={quote?.requotedFrom?.quoteId}
                    renderAskCost={renderAskCost}
                    unitsPerCarton={unitsPerCartonOf(form.getValues(`lines.${index}.sku`))}
                    skuLocked={skuLocked || !!supplement?.skuLocked(index)}
                    canRemove={lines.fields.length > 1}
                    onRemove={() =>
                      supplement ? supplement.removeLine(index) : lines.remove(index)
                    }
                    lead={supplement?.lead(index)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          {rootError && (
            <p className="text-danger px-4 pt-2 text-xs" role="alert">
              {rootError}
            </p>
          )}
          {supplement?.footer}
          {/* px-3 like the table's cells: the totals end where the table's last column does. */}
          <div className="border-t border-(--table-line) px-3 py-3">
            <QuoteTotalsPreview
              form={form}
              quote={quote}
              customerSkus={skus}
              suggestedOf={(index) => priceCheck.lineAt(index).suggested}
            />
          </div>
        </>
      )}
    </DetailPanel>
  );
}
