/**
 * Thêm / sửa / xoá kỳ thuế suất. Mọi lệnh làm mới danh sách kỳ (kỳ khác có thể đã đổi). Báo giá và hoá đơn đọc thuế suất
 * của ngày ở BE khi lập — không có cache phía FE cần làm mới.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { createTaxRatePeriod, deleteTaxRatePeriod, updateTaxRatePeriod } from "./api";
import { taxRateKeys } from "./queries";

import type { TaxRatePeriodInput } from "./types";

function useInvalidate() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: taxRateKeys.all });
}

/** `id` null → thêm kỳ; có id → sửa kỳ đó. */
export function useSaveTaxRatePeriod() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: TaxRatePeriodInput }) =>
      id ? updateTaxRatePeriod(id, input) : createTaxRatePeriod(input),
    onSettled: invalidate,
  });
}

export function useDeleteTaxRatePeriod() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: deleteTaxRatePeriod, onSettled: invalidate });
}
