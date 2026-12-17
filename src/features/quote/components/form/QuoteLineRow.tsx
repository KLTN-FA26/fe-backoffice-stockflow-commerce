"use client";

import { Trash2 } from "lucide-react";
import { Controller } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatMoney } from "@/lib/format/money";
import { Button } from "@/components/ui/button";

import { CartonPriceCell } from "./CartonPriceCell";
import { LINE_BOX, LINE_CELL, LINE_NUM } from "./line-cell-classes";
import { LineCartonsCell, LineMissing } from "./LineCartonsCell";
import { LinePriceReference } from "./LinePriceReference";
import { QuoteLineUnits } from "./QuoteLineUnits";
import { QuoteSkuField } from "./QuoteSkuField";
import { useLinePriceCheck } from "./useLinePriceCheck";
import { useQuoteLineState } from "./useQuoteLineState";

import type { CustomerSku, QuoteFormValues } from "@/features/quote/types";
import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";

const L = QUOTE_FORM_LABELS.lines;

/**
 * Một hàng của bảng dòng hàng (GIAO-DIEN §1.2): SKU · thùng · cái · giá / thùng · kiểm giá · thành tiền · xoá. `unitsPerCarton`:
 * số BE ghi trên dòng đã lưu, không có thì của SKU riêng (R5-4) — để báo ngay giá không chia hết (F3). Mỗi ô mở đầu bằng một
 * hộp cao bằng ô nhập (`LINE_BOX`) nên chữ và ô nhập cùng một hàng, dòng phụ cùng một kiểu (chủ dự án 06/12/2026).
 */
interface QuoteLineRowProps {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  customerId: string;
  skus: readonly CustomerSku[];
  unitsPerCarton: number | null;
  /** F2: dòng của báo giá lập từ yêu cầu báo giá — SKU chỉ đọc. */
  skuLocked: boolean;
  canRemove: boolean;
  onRemove: () => void;
  /** Ô đầu dòng thay số thứ tự (báo giá bổ sung: vai trò của dòng, flow audit 2026-12-03 §6.3). */
  lead?: ReactNode;
}

export function QuoteLineRow({
  form,
  index,
  customerId,
  skus,
  unitsPerCarton,
  skuLocked,
  canRemove,
  onRemove,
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
  );
  // The suggested carton price of the line's band at its cartons (empty price asks the BE for it, ADR-0021)
  const suggestion = useLinePriceCheck(customerId, sku, String(line?.cartons ?? ""), "");
  const price = {
    suggested: suggestion.line?.suggestedCartonPrice ?? null,
    loading: suggestion.ready && suggestion.isFetching,
    failed: suggestion.isError,
  };
  const prefix = `line-${index}`;
  // Kế hoạch 2 bước 5: dòng đã chọn SKU mà còn trống số thùng / giá → nhắc ngắn ngay dưới ô.
  const chosen = !!sku;
  const noPrice = chosen && String(line?.cartonPrice ?? "").trim() === "" && !errors?.cartonPrice;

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
      </td>
      <td className={`${LINE_CELL} w-28`}>
        <LineCartonsCell
          form={form}
          index={index}
          missing={chosen && String(line?.cartons ?? "").trim() === ""}
        />
      </td>
      <td className={`${LINE_CELL} text-ink-primary w-28 text-right ${LINE_NUM}`}>
        <QuoteLineUnits units={units} unitsPerCarton={unitsPerCarton} />
      </td>
      <td className={`${LINE_CELL} w-56`}>
        <CartonPriceCell form={form} index={index} unitsPerCarton={unitsPerCarton} price={price} />
        {noPrice && <LineMissing text={QUOTE_FORM_LABELS.missing.price} />}
      </td>
      <td className={`${LINE_CELL} w-36`}>
        <div className={LINE_BOX}>
          <LinePriceReference
            customerId={customerId}
            sku={sku}
            cartons={String(line?.cartons ?? "")}
            cartonPrice={String(line?.cartonPrice ?? "")}
          />
        </div>
      </td>
      <td
        className={`${LINE_CELL} text-ink-primary w-36 text-right font-semibold whitespace-nowrap ${LINE_NUM}`}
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
