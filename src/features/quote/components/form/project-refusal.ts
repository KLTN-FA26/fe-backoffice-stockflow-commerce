import { z } from "zod";

import { ApiError } from "@/lib/api/error";
import { quoteErrorMessage } from "@/features/quote/errors";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormOutput, QuoteFormValues } from "@/features/quote/types";

/** BE 409 `QUOTE_LINE_OUTSIDE_PROJECT`: `details.skus` (SKU riêng ngoài dự án) — đọc lỏng, dữ liệu mạng. */
const outsideSchema = z.object({ skus: z.array(z.string()).default([]) });

/**
 * Flow audit 2026-12-03 §2: BE từ chối dòng có SKU không thuộc dự án của báo giá. Lỗi đặt ở ô SKU của từng dòng đó (và
 * ô dự án, để Sale thấy hai cách sửa: đổi SKU hoặc đổi dự án khi còn đổi được). Trả `true` khi đã xử lý.
 */
export function projectLineRefusal(
  error: unknown,
  form: UseFormReturn<QuoteFormValues, unknown, QuoteFormOutput>,
): boolean {
  if (!(error instanceof ApiError) || error.code !== "QUOTE_LINE_OUTSIDE_PROJECT") return false;
  const parsed = outsideSchema.safeParse(error.details ?? {});
  const outside = new Set((parsed.success ? parsed.data.skus : []).map((sku) => sku.toUpperCase()));
  const message = quoteErrorMessage(error);
  let marked = false;
  form.getValues("lines").forEach((line, index) => {
    if (!outside.has(line.sku.trim().toUpperCase())) return;
    form.setError(`lines.${index}.sku`, { type: "server", message });
    marked = true;
  });
  if (marked) form.setError("projectId", { type: "server", message });
  return marked;
}
