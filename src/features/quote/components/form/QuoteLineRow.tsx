"use client";

import { Trash2 } from "lucide-react";
import { Controller } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatMoney } from "@/lib/format/money";
import { Button } from "@/components/ui/button";

import { CartonPriceCell } from "./CartonPriceCell";
import { LINE_BOX, LINE_CELL, LINE_NUM } from "./line-cell-classes";
import { LineCartonsCell, LineMissing } from "./LineCartonsCell";
import { FloorCell, SuggestedCell, VerdictCell } from "./LinePriceReference";
import { LinePrintComparison } from "./LinePrintComparison";
import { QuoteLineUnits } from "./QuoteLineUnits";
import { QuoteSkuField } from "./QuoteSkuField";
import { useQuoteLineState } from "./useQuoteLineState";

import type { CustomerSku, QuoteFormValues } from "@/features/quote/types";
import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { RenderAskCost } from "./LinePriceReference";
import type { LinePriceCheck } from "./useLinePriceCheck";

const L = QUOTE_FORM_LABELS.lines;

/**
 * Một hàng của bảng dòng hàng (GIAO-DIEN §1.2): SKU · thùng · cái · giá / thùng · giá sàn · giá đề xuất · kiểm giá ·
 * thành tiền · xoá. Giá sàn / đề xuất / kết luận là của kiểm giá cả bản nháp (`useDraftPriceCheck`, một lần gọi BE), theo
 * từng bậc. `unitsPerCarton`: số BE ghi trên dòng đã lưu, không có thì của SKU riêng (R5-4).
 */
interface QuoteLineRowProps {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  skus: readonly CustomerSku[];
  unitsPerCarton: number | null;
  /** F2: dòng của báo giá lập từ yêu cầu báo giá — SKU chỉ đọc. */
  skuLocked: boolean;
  canRemove: boolean;
  onRemove: () => void;
  check: LinePriceCheck;
  quoteId?: string;
  /** The quote this draft was drawn up again from (C13: its price of the same SKU). */
  previousQuoteId?: string | null;
  renderAskCost?: RenderAskCost;
  /** Ô đầu dòng thay số thứ tự (báo giá bổ sung: vai trò của dòng, flow audit 2026-12-03 §6.3). */
  lead?: ReactNode;
}

export function QuoteLineRow({
  form,
  index,
  skus,
  unitsPerCarton,
  skuLocked,
  canRemove,
  onRemove,
  check,
  quoteId,
  previousQuoteId,
  renderAskCost,
  lead,
}: QuoteLineRowProps) {
  const { formState, control } = form;
  const errors = formState.errors.lines?.[index];
  const { line, sku, takenElsewhere, units, amount } = useQuoteLineState(
    form,
    index,
    skus,
    skuLocked,
    unitsPerCarton,
    check.suggested,
  );
  const prefix = `line-${index}`;
  // Kế hoạch 2 bước 5: dòng đã chọn SKU mà còn trống số thùng → nhắc ngắn; giá trống được (BE lưu giá đề xuất), chỉ nhắc
  // khi kiểm giá nói không có giá đề xuất.
  const chosen = !!sku;
  const blankPrice = String(line?.cartonPrice ?? "").trim() === "";
  const noPrice =
    chosen && blankPrice && !errors?.cartonPrice && !!check.tiers && check.suggested === null;

  return (
    <tr>
      <td className={`${LINE_CELL} text-ink-secondary ${LINE_NUM}`}>
        {lead ?? <span className={LINE_BOX}>{index + 1}</span>}
      </td>
      {/* The table is fixed-layout: the product column takes the room left, its name cut with "…" instead of wrapping. */}
      <td className={`${LINE_CELL} min-w-0`}>
        <Controller
          control={control}
          name={`lines.${index}.sku`}
          render={({ field }) => (
            <QuoteSkuField
              id={`${prefix}-sku`}
              lineNo={index + 1}
              value={field.value ?? ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
              // BE: mỗi SKU chỉ một dòng — dòng này chỉ thấy SKU chưa dùng ở dòng khác (và SKU của chính nó).
              options={skus.filter(
                (option) => option.sku === field.value || !takenElsewhere.has(option.sku),
              )}
              readOnly={
                skus.length === 1 && (!field.value || field.value === skus[0]?.sku)
                  ? (skus[0] ?? null)
                  : null
              }
              locked={skuLocked}
              error={errors?.sku?.message}
            />
          )}
        />
        {chosen && <LinePrintComparison sku={sku} previousQuoteId={previousQuoteId} />}
      </td>
      <td className={`${LINE_CELL} w-24`}>
        <LineCartonsCell
          form={form}
          index={index}
          missing={chosen && String(line?.cartons ?? "").trim() === ""}
        />
      </td>
      <td className={`${LINE_CELL} text-ink-primary w-24 text-right ${LINE_NUM}`}>
        <QuoteLineUnits units={units} unitsPerCarton={unitsPerCarton} />
      </td>
      <td className={`${LINE_CELL} w-52`}>
        <CartonPriceCell form={form} index={index} unitsPerCarton={unitsPerCarton} check={check} />
        {noPrice && <LineMissing text={QUOTE_FORM_LABELS.missing.price} />}
      </td>
      <td className={`${LINE_CELL} w-28 text-right ${LINE_NUM}`}>
        <FloorCell check={check} />
      </td>
      <td className={`${LINE_CELL} w-28 text-right ${LINE_NUM}`}>
        <SuggestedCell check={check} />
      </td>
      <td className={`${LINE_CELL} w-36`}>
        <VerdictCell check={check} sku={sku} quoteId={quoteId} renderAskCost={renderAskCost} />
      </td>
      <td
        className={`${LINE_CELL} text-ink-primary w-32 text-right font-semibold whitespace-nowrap ${LINE_NUM}`}
      >
        <span className={`${LINE_BOX} justify-end`}>
          {amount !== null ? (
            formatMoney(amount, "VND")
          ) : (
            <span className="text-ink-tertiary font-normal">—</span>
          )}
        </span>
      </td>
      <td className={`${LINE_CELL} w-10`}>
        <div className={LINE_BOX}>
          {canRemove && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={L.remove(index + 1)}
              title={L.remove(index + 1)}
              onClick={onRemove}
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}
