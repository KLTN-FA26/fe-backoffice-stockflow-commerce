"use client";

import { z } from "zod";

import { ApiError } from "@/lib/api/error";

import { QUOTE_CARTON_PRICE_NOT_DIVISIBLE, quoteErrorMessage } from "@/features/quote/errors";

import type { QuoteFormOutput, QuoteFormValues } from "@/features/quote/types";
import type { UseFormReturn } from "react-hook-form";
/** BE-API F3: `details.lines[]` của 400 `QUOTE_CARTON_PRICE_NOT_DIVISIBLE` — đọc lỏng, dữ liệu mạng. */
const notDivisibleLinesSchema = z.array(
  z.object({
    index: z.number().int().min(0),
    unitsPerCarton: z.number().int().positive().nullish(),
  }),
);

/**
 * F3: BE từ chối giá một thùng không chia hết cho số cái / thùng (400, `details.lines[] {index, unitsPerCarton, lower,
 * higher}`, mỗi dòng một `fieldErrors` ở `lines[i].cartonPrice`). Form ghi số cái / thùng vào dòng để ô giá tự đưa hai giá
 * chia hết (cùng hai giá BE tính), và đặt lỗi ở ô giá của từng dòng đó. Trả `true` khi đã xử lý.
 */
export function cartonPriceRefusal(
  error: unknown,
  form: UseFormReturn<QuoteFormValues, unknown, QuoteFormOutput>,
): boolean {
  if (!(error instanceof ApiError) || error.code !== QUOTE_CARTON_PRICE_NOT_DIVISIBLE) return false;
  const parsed = notDivisibleLinesSchema.safeParse(error.details?.lines);
  const count = form.getValues("lines").length;
  const lines = (parsed.success ? parsed.data : []).filter((line) => line.index < count);
  if (lines.length === 0) return false;
  const message = quoteErrorMessage(error);
  for (const line of lines) {
    if (line.unitsPerCarton)
      form.setValue(`lines.${line.index}.unitsPerCarton`, line.unitsPerCarton);
    form.setError(`lines.${line.index}.cartonPrice`, { type: "server", message });
  }
  return true;
}
