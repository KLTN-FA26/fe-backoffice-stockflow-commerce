"use client";

import { useWatch } from "react-hook-form";

import { quoteProjectMissing } from "@/features/quote/form-schemas";
import { formFreightReadiness } from "@/features/quote/freight-selectors";

import type { QuoteFormValues } from "@/features/quote/types";
import type { UseFormReturn } from "react-hook-form";

const blank = (value: unknown) => String(value ?? "").trim() === "";

/**
 * Mỗi phần của form báo giá còn thiếu mấy ô (kế hoạch 2, thứ bậc thị giác): cùng điều kiện với dấu * và với "Đủ điều kiện
 * gửi khách" — khách, hiệu lực, địa chỉ giao, kho xuất; SKU / số thùng / giá của từng dòng; ước tính, kích thước thùng,
 * cước xe / thùng. Chỉ để hiện "✓ Xong" / "Còn thiếu n", không khoá gì.
 */
export function useQuoteSectionProgress(
  form: UseFormReturn<QuoteFormValues>,
  freight: { estimateReady: boolean; unmeasuredSkus?: readonly string[] },
) {
  const [customerId, validUntil, addressId, warehouseId, lines, projectId, projectOptional] =
    useWatch({
      control: form.control,
      name: [
        "customerId",
        "validUntil",
        "deliveryAddressId",
        "originWarehouseId",
        "lines",
        "projectId",
        "projectOptional",
      ],
    });
  const general =
    [customerId, validUntil, addressId, warehouseId].filter(blank).length +
    Number(quoteProjectMissing(projectId, projectOptional));
  const lineMissing = (lines ?? []).reduce(
    (sum, line) => sum + [line.sku, line.cartons, line.cartonPrice].filter(blank).length,
    0,
  );
  const freightMissing = formFreightReadiness({
    deliveryAddressId: addressId,
    originWarehouseId: warehouseId,
    lines,
    estimateReady: freight.estimateReady,
    unmeasuredSkus: freight.unmeasuredSkus,
  }).filter((item) => item.key !== "address" && item.key !== "warehouse" && !item.ok).length;
  return { general, lines: lineMissing, freight: freightMissing };
}
