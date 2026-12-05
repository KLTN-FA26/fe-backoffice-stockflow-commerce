"use client";

import { Trash2 } from "lucide-react";
import { Controller } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatMoney } from "@/lib/format/money";
import { Button } from "@/components/ui/button";

import { CartonPriceCell } from "./CartonPriceCell";
import { LineCartonsCell, LineMissing } from "./LineCartonsCell";
import { LinePriceReference } from "./LinePriceReference";
import { QuoteLineUnits } from "./QuoteLineUnits";
import { QuoteSkuField } from "./QuoteSkuField";
import { useLinePriceSuggestion } from "./useLinePriceSuggestion";
import { useQuoteLineState } from "./useQuoteLineState";

import type { CustomerSku, QuoteFormValues } from "@/features/quote/types";
import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";

const L = QUOTE_FORM_LABELS.lines;
const NUM = "tabular-nums font-[family-name:var(--font-mono)]";
const LINE_CELL = "px-3 py-2.5 align-top";

/**
 * Một hàng của bảng dòng hàng (GIAO-DIEN §1.2): SKU · thùng · cái · giá / thùng · kiểm giá · thành tiền · xoá. `unitsPerCarton`:
 * số BE ghi trên dòng đã lưu, không có thì của SKU riêng (R5-4) — để báo ngay giá không chia hết (F3).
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
  thresholdPercent: number;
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
  const price = useLinePriceSuggestion(customerId, sku, skus);
  const prefix = `line-${index}`;
  // Kế hoạch 2 bước 5: dòng đã chọn SKU mà còn trống số thùng / giá → nhắc ngắn ngay dưới ô.
  const chosen = !!sku;
  const noPrice = chosen && String(line?.cartonPrice ?? "").trim() === "" && !errors?.cartonPrice;

  return (
    <tr>
      <td className={`${LINE_CELL} text-ink-secondary ${NUM}`}>{lead ?? index + 1}</td>
      <td className={`${LINE_CELL} min-w-56`}>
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
      <td className={`${LINE_CELL} text-ink-primary pt-4 text-right ${NUM}`}>
        <QuoteLineUnits units={units} unitsPerCarton={unitsPerCarton} />
      </td>
      <td className={`${LINE_CELL} w-56`}>
        <CartonPriceCell form={form} index={index} unitsPerCarton={unitsPerCarton} price={price} />
        {noPrice && <LineMissing text={QUOTE_FORM_LABELS.missing.price} />}
      </td>
      <td className={`${LINE_CELL} w-40 pt-4`}>
        <LinePriceReference
          customerId={customerId}
          sku={sku}
          cartons={String(line?.cartons ?? "")}
          cartonPrice={String(line?.cartonPrice ?? "")}
        />
      </td>
      <td className={`${LINE_CELL} text-ink-primary pt-4 text-right font-semibold ${NUM}`}>
        {amount !== null ? (
          formatMoney(amount, "VND")
        ) : (
          <span className="text-ink-tertiary font-normal">—</span>
        )}
      </td>
      <td className={`${LINE_CELL} w-10 pt-3`}>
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
      </td>
    </tr>
  );
}
