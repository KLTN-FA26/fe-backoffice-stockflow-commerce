"use client";

import { Controller, useWatch } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { formatMoney } from "@/lib/format/money";
import { divisibleCartonPrices, unitPriceOfCarton } from "@/features/quote/carton-price";
import { fieldA11y } from "@/components/shared/FormField";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { Button } from "@/components/ui/button";

import { LINE_CHIP, LINE_SUB } from "./line-cell-classes";
import { PriceVerdict } from "./LinePriceReference";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";
import type { LinePriceCheck } from "./useLinePriceCheck";

const P = QUOTE_FORM_LABELS.cartonPrice;
const money = (value: number) => formatMoney(value, "VND");

/**
 * Ô "Giá / thùng" của một dòng (F3, chủ dự án 03/12/2026): Sale gõ giá một thùng, dưới ô là giá một cái quy ra. Giá không
 * chia hết cho số cái / thùng thì báo ngay và đưa hai giá gần nhất chia hết để bấm chọn (BE cũng từ chối 400 kèm hai giá
 * đó). Mỗi dòng đúng một giá (HOP-DONG-API 2026-12-18 §6.2, không còn bậc "từ N thùng"); giá đó đạt hay dưới sàn thì ghi
 * ngay dưới nó, nút lấy giá đề xuất đứng cạnh con số đề xuất (`SuggestedPriceCell`).
 */
export function CartonPriceCell({
  form,
  index,
  unitsPerCarton,
  check,
}: {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  unitsPerCarton: number | null;
  /** The draft check's part of this line (`useDraftPriceCheck`). */
  check: LinePriceCheck;
}) {
  const { control, formState, setValue } = form;
  const typed = useWatch({ control, name: `lines.${index}.cartonPrice` });
  const id = `line-${index}-price`;
  const error = formState.errors.lines?.[index]?.cartonPrice?.message;
  const value = /^\d+$/.test(typed ?? "") ? Number(typed) : null;
  const near = value === null ? null : divisibleCartonPrices(value, unitsPerCarton);
  const unit = value === null || near ? null : unitPriceOfCarton(value, unitsPerCarton);
  const pick = (next: number) =>
    setValue(`lines.${index}.cartonPrice`, String(next), {
      shouldDirty: true,
      shouldValidate: true,
    });
  const noteId = `${id}-note`;

  return (
    <div className="min-w-0">
      <Controller
        control={control}
        name={`lines.${index}.cartonPrice`}
        render={({ field }) => (
          <MoneyInput
            name={field.name}
            ref={field.ref}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            suffix="₫"
            className="font-sans"
            aria-label={`${P.label} dòng ${index + 1}`}
            {...fieldA11y(id, error, unit !== null || !!near)}
            aria-describedby={
              [error ? `${id}-error` : null, unit !== null || near ? noteId : null]
                .filter(Boolean)
                .join(" ") || undefined
            }
          />
        )}
      />
      {unit !== null && (
        <p id={noteId} className={LINE_SUB}>
          {P.perUnit(money(unit))}
        </p>
      )}
      {near && unitsPerCarton ? (
        <div className="space-y-1 pt-0.5 text-right">
          <p id={noteId} className="text-warning-ink text-xs" role="status">
            {P.notDivisible(unitsPerCarton.toLocaleString("vi-VN"))}
          </p>
          <div className="flex flex-wrap justify-end gap-1">
            {[near.lower, near.upper].map((option) =>
              option === null ? null : (
                <Button
                  key={option}
                  type="button"
                  variant="outline"
                  className={LINE_CHIP}
                  onClick={() => pick(option)}
                >
                  {P.pick(money(option))}
                </Button>
              ),
            )}
          </div>
        </div>
      ) : (
        error && (
          <p id={`${id}-error`} className="text-danger text-right text-xs leading-4" role="alert">
            {error}
          </p>
        )
      )}
      {!near && <PriceVerdict check={check} />}
    </div>
  );
}
