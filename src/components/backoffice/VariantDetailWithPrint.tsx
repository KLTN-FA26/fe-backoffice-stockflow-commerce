"use client";

import { VariantPrintSection } from "@/features/print-method";
import { VariantDetailById } from "@/features/product/components/variants/VariantDetailById";

/**
 * Lớp ghép trang chi tiết quy cách: `product` không import `print-method` (feature-architecture.md) và hàm không truyền
 * được từ Server Component của `page.tsx`, nên component client này đưa mục "Quy cách in" vào trang.
 */
export function VariantDetailWithPrint({ variantId }: { variantId: string }) {
  return (
    <VariantDetailById
      variantId={variantId}
      printSlot={(target) => <VariantPrintSection {...target} />}
    />
  );
}
