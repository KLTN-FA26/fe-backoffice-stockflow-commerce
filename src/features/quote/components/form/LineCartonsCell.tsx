"use client";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { fieldA11y, FORM_INPUT_CLASS } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import type { QuoteFormValues } from "@/features/quote/types";
import type { UseFormReturn } from "react-hook-form";

const NUM = "tabular-nums font-[family-name:var(--font-mono)]";

/** Ô số thùng của một dòng báo giá; dòng đã chọn SKU mà còn trống thì nhắc "Thiếu số thùng" (kế hoạch 2 bước 5). */
export function LineCartonsCell({
  form,
  index,
  missing,
}: {
  form: UseFormReturn<QuoteFormValues>;
  index: number;
  missing: boolean;
}) {
  const prefix = `line-${index}`;
  const error = form.formState.errors.lines?.[index]?.cartons?.message;
  return (
    <>
      <Input
        {...form.register(`lines.${index}.cartons`)}
        {...fieldA11y(`${prefix}-cartons`, error)}
        aria-label={QUOTE_FORM_LABELS.lines.cartonsOfLine(index + 1)}
        inputMode="numeric"
        className={`${FORM_INPUT_CLASS} text-right ${NUM}`}
      />
      {error ? (
        <p
          id={`${prefix}-cartons-error`}
          className="text-danger mt-1 text-right text-xs"
          role="alert"
        >
          {error}
        </p>
      ) : (
        missing && <LineMissing text={QUOTE_FORM_LABELS.missing.cartons} />
      )}
    </>
  );
}

/** Nhắc 1–3 chữ dưới ô số còn trống của dòng (canh phải theo ô) — không khoá gì. */
export function LineMissing({ text }: { text: string }) {
  return <p className="text-warning-ink mt-1 text-right text-xs">{text}</p>;
}
