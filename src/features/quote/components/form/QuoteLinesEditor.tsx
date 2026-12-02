"use client";

import { RotateCw } from "lucide-react";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { QuoteLineRow } from "./QuoteLineRow";
import { QuoteTotalsPreview } from "./QuoteTotalsPreview";

import type { UseFieldArrayReturn, UseFormReturn } from "react-hook-form";
import type { CustomerSku, Quote, QuoteFormValues } from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.lines;
const HEAD =
  "text-ink-primary px-3 py-2 text-left text-[0.8125rem] font-semibold whitespace-nowrap";

export interface CustomerSkusState {
  pending: boolean;
  error: boolean;
  fetching: boolean;
  retry: () => void;
}

/**
 * Mục "Dòng hàng" của form báo giá: MỘT bảng, mỗi dòng một hàng (GIAO-DIEN §1.2, kiểu dòng báo giá của Odoo), tạm tính
 * canh phải dưới bảng. Không có nút "Thêm dòng" (F2, 03/12/2026): dòng đến từ yêu cầu báo giá của khách, hoặc dòng đầu của
 * báo giá mới; BE vẫn nhận thêm dòng.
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
  thresholdPercent,
}: {
  form: UseFormReturn<QuoteFormValues>;
  lines: UseFieldArrayReturn<QuoteFormValues, "lines">;
  quote?: Quote;
  customerId: string;
  skus: readonly CustomerSku[];
  skusState: CustomerSkusState;
  unitsPerCartonOf: (sku: string) => number | null;
  /** F2: báo giá lập từ yêu cầu báo giá của khách (`useQuoteFromRequest`) — SKU từng dòng chỉ đọc. */
  skuLocked: boolean;
  thresholdPercent: number;
}) {
  const rootError = form.formState.errors.lines?.root?.message;
  return (
    <DetailPanel title={L.title} count={customerId ? lines.fields.length : undefined} flush>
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
            <table className="w-full min-w-[920px] text-sm">
              <caption className="sr-only">{L.caption}</caption>
              <thead className="bg-bg-subtle border-b border-(--table-line)">
                <tr>
                  <th scope="col" className={`${HEAD} w-10`}>
                    {L.no}
                  </th>
                  <th scope="col" className={HEAD}>
                    {QUOTE_FORM_LABELS.sku.label}
                  </th>
                  <th scope="col" className={`${HEAD} text-right`}>
                    {L.cartons}
                  </th>
                  <th scope="col" className={`${HEAD} text-right`}>
                    {L.units}
                  </th>
                  <th scope="col" className={HEAD}>
                    {`${QUOTE_FORM_LABELS.cartonPrice.label} (đ)`}
                  </th>
                  <th scope="col" className={HEAD}>
                    {L.check}
                  </th>
                  <th scope="col" className={`${HEAD} text-right`}>
                    {L.amount}
                  </th>
                  <th scope="col" className={`${HEAD} w-10`}>
                    <span className="sr-only">{L.actions}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-(--table-line)">
                {lines.fields.map((field, index) => (
                  <QuoteLineRow
                    key={field.id}
                    form={form}
                    index={index}
                    customerId={customerId}
                    skus={skus}
                    unitsPerCarton={unitsPerCartonOf(form.getValues(`lines.${index}.sku`))}
                    skuLocked={skuLocked}
                    canRemove={lines.fields.length > 1}
                    onRemove={() => lines.remove(index)}
                    thresholdPercent={thresholdPercent}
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
          <div className="border-t border-(--table-line) px-4 py-3">
            <QuoteTotalsPreview form={form} quote={quote} customerSkus={skus} />
          </div>
        </>
      )}
    </DetailPanel>
  );
}
