"use client";

import { useEffect } from "react";
import { Controller, useWatch } from "react-hook-form";
import { Trash2 } from "lucide-react";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatMoney } from "@/lib/format/money";
import { formLineAmount, formLineVerdict } from "@/features/quote/carton-price";
import { FORM_INPUT_CLASS, fieldA11y } from "@/components/shared/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { CartonPriceCell } from "./CartonPriceCell";
import { LinePriceVerdictChip } from "./LinePriceVerdict";
import { QuoteSkuField } from "./QuoteSkuField";
import { useLinePriceSuggestion } from "./useLinePriceSuggestion";

import type { UseFormReturn } from "react-hook-form";
import type { CustomerSku, QuoteFormValues } from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.lines;
const NUM = "tabular-nums font-[family-name:var(--font-mono)]";
const LINE_CELL = "px-3 py-2.5 align-top";

/**
 * Một hàng của bảng dòng hàng (GIAO-DIEN §1.2): SKU · thùng · cái (tự tính) · giá / thùng · kiểm giá · thành tiền · xoá.
 * `unitsPerCarton`: số BE ghi trên dòng đã lưu, không có thì của SKU riêng (R5-4) — form giữ nó để báo ngay giá không
 * chia hết (F3).
 */
export function QuoteLineRow({
  form,
  index,
  customerId,
  skus,
  unitsPerCarton,
  skuLocked,
  canRemove,
  onRemove,
  thresholdPercent,
}: {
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
}) {
  const { register, control, formState, setValue, getValues } = form;
  const errors = formState.errors.lines?.[index];
  const line = useWatch({ control, name: `lines.${index}` });
  const allLines = useWatch({ control, name: "lines" });
  const sku = line?.sku ?? "";
  const takenElsewhere = new Set(
    (allLines ?? []).filter((_, other) => other !== index).map((item) => item.sku),
  );
  // R6: khách chỉ có một SKU báo giá được → chọn sẵn, không bắt chọn.
  const onlySku = skus.length === 1 ? (skus[0]?.sku ?? "") : "";
  useEffect(() => {
    if (onlySku && !sku && !skuLocked) setValue(`lines.${index}.sku`, onlySku);
  }, [onlySku, sku, skuLocked, index, setValue]);
  // F3: cái / thùng vào form để zod báo ngay giá không chia hết; không làm form "đã sửa".
  useEffect(() => {
    if (getValues(`lines.${index}.unitsPerCarton`) !== unitsPerCarton)
      setValue(`lines.${index}.unitsPerCarton`, unitsPerCarton);
  }, [unitsPerCarton, index, getValues, setValue]);
  const price = useLinePriceSuggestion(customerId, sku, skus);
  const cartons = Number(line?.cartons);
  const units = unitsPerCarton && cartons > 0 ? cartons * unitsPerCarton : null;
  const amount = line ? formLineAmount(line, unitsPerCarton) : null;
  const verdict =
    sku && line ? formLineVerdict(line, unitsPerCarton, price.references, thresholdPercent) : null;
  const prefix = `line-${index}`;
  const cartonsError = errors?.cartons?.message;

  return (
    <tr>
      <td className={`${LINE_CELL} text-ink-secondary ${NUM}`}>{index + 1}</td>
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
        <Input
          {...register(`lines.${index}.cartons`)}
          {...fieldA11y(`${prefix}-cartons`, cartonsError)}
          aria-label={L.cartonsOfLine(index + 1)}
          inputMode="numeric"
          className={`${FORM_INPUT_CLASS} text-right ${NUM}`}
        />
        {cartonsError && (
          <p id={`${prefix}-cartons-error`} className="text-danger mt-1 text-xs" role="alert">
            {cartonsError}
          </p>
        )}
      </td>
      <td className={`${LINE_CELL} text-ink-primary pt-4 text-right ${NUM}`}>
        {units !== null ? (
          units.toLocaleString("vi-VN")
        ) : (
          <span className="text-ink-tertiary">—</span>
        )}
        {unitsPerCarton && (
          <span className="text-ink-secondary block text-xs font-normal">
            {unitsPerCarton.toLocaleString("vi-VN")}/thùng
          </span>
        )}
      </td>
      <td className={`${LINE_CELL} w-56`}>
        <CartonPriceCell form={form} index={index} unitsPerCarton={unitsPerCarton} price={price} />
      </td>
      <td className={`${LINE_CELL} pt-4`}>
        {verdict && <LinePriceVerdictChip verdict={verdict} />}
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
