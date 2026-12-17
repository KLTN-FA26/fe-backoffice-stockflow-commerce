"use client";

import { Controller, useWatch } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_FORM_PRICING_LABELS as PL } from "@/constants/labels-quote-form-pricing";
import { formatMoney } from "@/lib/format/money";
import {
  divisibleCartonPrices,
  legacyTiersOf,
  unitPriceOfCarton,
} from "@/features/quote/carton-price";
import { fieldA11y } from "@/components/shared/FormField";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { Button } from "@/components/ui/button";

import { LINE_SUB } from "./line-cell-classes";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";
import type { LinePriceCheck } from "./useLinePriceCheck";

const P = QUOTE_FORM_LABELS.cartonPrice;
const money = (value: number) => formatMoney(value, "VND");
const CHIP =
  "border-border-default text-ink-primary hover:bg-bg-muted h-7 rounded-(--r-sm) px-2 text-xs font-medium tabular-nums";

/**
 * Ô "Giá / thùng" của một dòng (F3, chủ dự án 03/12/2026): Sale gõ giá một thùng, dưới ô là giá một cái quy ra. Giá không
 * chia hết cho số cái / thùng thì báo ngay và đưa hai giá gần nhất chia hết để bấm chọn (BE cũng từ chối 400 kèm hai giá
 * đó). Ô trống được (ADR-0021, `QuoteService.suggestedTiers`): BE lưu giá đề xuất của khung giá ở số thùng của dòng — ô
 * nói con số đó và có nút điền nó; không có giá vốn thì dòng lưu chưa có giá (gửi bị từ chối). Giá dưới sàn cũng có nút
 * điền giá đề xuất. Dòng lập trước F3 có nhiều bậc giá: bậc giá cũ hiện chỉ đọc, nhập giá một thùng là thay hết.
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
  const [typed, sku, tiers] = useWatch({
    control,
    name: [`lines.${index}.cartonPrice`, `lines.${index}.sku`, `lines.${index}.tiers`],
  });
  const id = `line-${index}-price`;
  const error = formState.errors.lines?.[index]?.cartonPrice?.message;
  const value = /^\d+$/.test(typed ?? "") ? Number(typed) : null;
  const near = value === null ? null : divisibleCartonPrices(value, unitsPerCarton);
  const unit = value === null || near ? null : unitPriceOfCarton(value, unitsPerCarton);
  const legacy = value === null ? legacyTiersOf({ tiers }) : [];
  const pick = (next: number) =>
    setValue(`lines.${index}.cartonPrice`, String(next), {
      shouldDirty: true,
      shouldValidate: true,
    });
  const noteId = `${id}-note`;
  const belowFloor = value !== null && check.verdict === "needsApproval";
  const offerSuggestion = !!sku && legacy.length === 0 && (value === null || belowFloor);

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
            suffix="đ"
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
        <div className="mt-1 space-y-1 text-right">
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
                  className={CHIP}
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
          <p id={`${id}-error`} className="text-danger mt-1 text-right text-xs" role="alert">
            {error}
          </p>
        )
      )}
      {offerSuggestion && <Suggestion check={check} blank={value === null} onUse={pick} />}
      {legacy.length > 0 && (
        <p className="text-ink-secondary mt-1 text-right text-xs">
          {P.legacy}:{" "}
          <span className="tabular-nums">
            {legacy
              .map((tier) => `≥${tier.minQuantity} → ${money(tier.unitPrice)}/cái`)
              .join(" · ")}
          </span>{" "}
          — {P.legacyHint}
        </p>
      )}
    </div>
  );
}

/**
 * Under a blank price: what the BE will save it at (the suggestion) and a button typing it in; under a price below the
 * floor: the button only. While the first check is on its way, a short "checking"; a failed check is told in the
 * "Kiểm giá" cell, not here.
 */
function Suggestion({
  check,
  blank,
  onUse,
}: {
  check: LinePriceCheck;
  blank: boolean;
  onUse: (price: number) => void;
}) {
  if (check.status === "checking" && check.suggested === null)
    return <p className={LINE_SUB}>{P.referenceLoading}</p>;
  if (check.suggested === null)
    return blank && check.tiers ? <p className={LINE_SUB}>{PL.price.noSuggestion}</p> : null;
  const full = P.fromReference(money(check.suggested));
  const suggested = check.suggested;
  return (
    <div className="mt-1 flex flex-col items-end gap-1">
      {blank && <p className={LINE_SUB}>{PL.price.bySuggestion(money(suggested))}</p>}
      <Button
        type="button"
        variant="outline"
        className={CHIP}
        aria-label={full}
        title={full}
        onClick={() => onUse(suggested)}
      >
        {P.suggest(money(suggested))}
      </Button>
    </div>
  );
}
