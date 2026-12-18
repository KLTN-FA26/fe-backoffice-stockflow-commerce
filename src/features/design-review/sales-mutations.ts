/**
 * Hàng đợi Sale — mutation + invalidation map (api-conventions §2.3).
 *
 * Chuyển duyệt (FE-02 §B6): cache chi tiết lượt được ghi bằng `round` trong response (không tải lại). Bản đã chuyển
 * sang `PENDING_REVIEW` → hàng đợi Điều phối đổi theo (`roundKeys.all`) và dữ liệu của bản đã cũ (`designKeys.design`).
 * Hết giờ / mất kết nối: BE có thể đã chuyển xong → không gửi lại, tải lại lượt để thấy kết quả thật.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { DESIGN_RETURN_LABELS, DESIGN_SALES_REVIEW_LABELS as L } from "@/constants";

import { toast } from "@/components/shared/Toast";

import { isDesignErrorCode, isUncertainOutcome } from "./errors";
import { designKeys, roundKeys } from "./queries";
import { forwardSalesDesigns, returnSalesDesign } from "./sales-api";
import { salesRoundKeys } from "./sales-queries";
import { forwardOutcomeMessage } from "./sales-selectors";

import type { ApiError } from "@/lib/api/error";
import type { ForwardDesignsInput, ReturnSalesDesignInput } from "./sales-api";
import type { Design, SalesForward } from "./types";

export function useForwardSalesDesigns(roundId: string) {
  const queryClient = useQueryClient();
  return useMutation<SalesForward, ApiError, ForwardDesignsInput>({
    mutationFn: forwardSalesDesigns,
    onSuccess: (result) => {
      queryClient.setQueryData(salesRoundKeys.detail(roundId), result.round);
      void queryClient.invalidateQueries({ queryKey: salesRoundKeys.lists() });
      const forwarded = result.outcomes.filter((entry) => entry.outcome === "FORWARDED");
      if (forwarded.length > 0) {
        for (const { designId } of forwarded)
          void queryClient.invalidateQueries({
            queryKey: designKeys.design(designId),
            refetchType: "none",
          });
        void queryClient.invalidateQueries({ queryKey: roundKeys.all });
        toast.success(L.forwarded(forwarded.length));
      }
      // Bản không chuyển được → toast lỗi (bảng kết quả vẫn ghi lý do từng bản): một bản thì nói luôn lý do.
      const failed = result.outcomes.filter((entry) => entry.outcome === "NOT_FORWARDED");
      const [only] = failed;
      if (only)
        toast.error(
          L.failedTitle(failed.length),
          failed.length === 1 ? forwardOutcomeMessage(only, L.failedSeeTable) : L.failedSeeTable,
        );
    },
    onError: (error) => {
      if (isUncertainOutcome(error)) {
        void queryClient.invalidateQueries({ queryKey: salesRoundKeys.all });
        toast.warning(L.slowOutcome);
      }
    },
  });
}

/**
 * Sale trả lại một bản: bản về nháp, chỉ khách đọc được (BE 404 với Sale) → bỏ khỏi cache, tải lại lượt và hàng đợi.
 * Khách vừa rút / bản đã được xử lý (`DESIGN_NOT_IN_SALES_REVIEW`) hoặc dữ liệu cũ (`CONFLICT`) → tải lại lượt. Hết giờ:
 * không gửi lại, tải lại lượt.
 */
export function useReturnSalesDesign() {
  const queryClient = useQueryClient();
  const reload = () => void queryClient.invalidateQueries({ queryKey: salesRoundKeys.all });
  return useMutation<Design, ApiError, ReturnSalesDesignInput>({
    mutationFn: returnSalesDesign,
    onSuccess: (_design, input) => {
      queryClient.removeQueries({ queryKey: designKeys.design(input.designId) });
      reload();
      toast.success(DESIGN_RETURN_LABELS.returned);
    },
    onError: (error) => {
      if (isUncertainOutcome(error)) {
        reload();
        toast.warning(L.slowOutcome);
      } else if (isDesignErrorCode(error, ["DESIGN_NOT_IN_SALES_REVIEW", "CONFLICT", "NOT_FOUND"])) {
        reload();
      }
    },
  });
}
