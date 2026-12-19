"use client";

import { useWatch } from "react-hook-form";

import type { QuoteFormValues } from "@/features/quote/types";
import type { UseFormReturn } from "react-hook-form";

const blank = (value: unknown) => String(value ?? "").trim() === "";

/**
 * Mỗi phần của form báo giá còn thiếu mấy ô (kế hoạch 2, thứ bậc thị giác): hiệu lực; giá một thùng của từng dòng
 * (EditQuote: mỗi dòng một giá). Chỉ để hiện "✓ Xong" / "Còn thiếu n", không khoá gì.
 */
export function useQuoteSectionProgress(form: UseFormReturn<QuoteFormValues>) {
  const [validUntil, lines] = useWatch({ control: form.control, name: ["validUntil", "lines"] });
  return {
    general: Number(blank(validUntil)),
    lines: (lines ?? []).filter((line) => blank(line.cartonPrice)).length,
  };
}
