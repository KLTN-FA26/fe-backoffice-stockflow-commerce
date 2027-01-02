/**
 * Duyệt thiết kế — mutation + invalidation map (api-conventions §2.3).
 *
 * Sau khi quyết định (docs 12 BR-03, BE `CustomerDesignRules.requireReader`): bản **đã duyệt** người duyệt vẫn đọc
 * được → tải lại dữ liệu của nó (invalidate); bản **trả lại** về nháp, chỉ khách thấy (BE 404) → bỏ khỏi cache
 * (`removeQueries`, không invalidate — invalidate sẽ tải lại và nhận 404). Rồi tải lại vòng duyệt và về vòng duyệt
 * (chi tiết vòng nếu đến từ đó). Hết giờ / mất kết nối: không biết kết quả → không gửi lại, bỏ khỏi cache như trả lại.
 *
 * Cache được dọn ở mức hook (chạy cả khi người dùng đã rời trang); chuyển trang chỉ ở callback của lần `decide` — React
 * Query bỏ callback đó khi trang chi tiết đã unmount, nên người đã sang trang khác không bị kéo về vòng duyệt.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, DESIGN_REVIEW_LABELS, DESIGN_ROUND_LABELS } from "@/constants";

import { toast } from "@/components/shared/Toast";

import { approveRound, decideDesign } from "./api";
import {
  DESIGN_PLATE_ERROR_CODES,
  DESIGN_STALE_CODES,
  isDesignErrorCode,
  isUncertainOutcome,
  roundOutcomeMessage,
} from "./errors";
import { designKeys, roundKeys } from "./queries";

import type { ApiError } from "@/lib/api/error";
import type { ApproveRoundInput, DecideDesignInput } from "./api";
import type { Design, RoundApproval } from "./types";

/**
 * Đích sau khi quyết định: vòng duyệt `?round=` nếu đến từ đó, không thì danh sách vòng duyệt — từ 01/12/2026 mọi lần
 * gửi duyệt là một vòng của dự án (docs 12 BR-19), không còn hàng đợi gửi lẻ.
 */
export function reviewReturnHref(roundId?: string | null): string {
  return roundId
    ? ADMIN_ROUTES.designReviewRounds.detail(roundId)
    : ADMIN_ROUTES.designReviewRounds.list;
}

export function useDecideDesign({ roundId }: { roundId?: string | null } = {}) {
  const queryClient = useQueryClient();
  const router = useRouter();

  const settle = (id: string, stillReadable: boolean) => {
    // Chỉ đánh dấu cũ (không tải lại ngay) — trang chi tiết sắp rời đi; mở lại thì tải bản mới.
    if (stillReadable)
      void queryClient.invalidateQueries({ queryKey: designKeys.design(id), refetchType: "none" });
    else queryClient.removeQueries({ queryKey: designKeys.design(id) });
    void queryClient.invalidateQueries({ queryKey: roundKeys.all });
  };

  const mutation = useMutation<Design, ApiError, DecideDesignInput>({
    mutationFn: decideDesign,
    onSuccess: (design, input) => {
      settle(input.id, input.approved);
      if (!input.approved) toast.success(DESIGN_REVIEW_LABELS.returned);
      else
        toast.success(
          design.customerSku
            ? `${DESIGN_REVIEW_LABELS.approvedWithSku} ${design.customerSku}`
            : DESIGN_REVIEW_LABELS.approved,
        );
    },
    onError: (error, input) => {
      if (isUncertainOutcome(error)) {
        settle(input.id, false);
        toast.warning(DESIGN_REVIEW_LABELS.slowOutcome);
        return;
      }
      // Dữ liệu đã cũ: tải lại MỌI dữ liệu của thiết kế (file, lịch sử…), không chỉ chi tiết.
      if (isDesignErrorCode(error, DESIGN_STALE_CODES)) {
        void queryClient.invalidateQueries({ queryKey: designKeys.design(input.id) });
      }
      // The plate choice refused: read what the BE offers now (the dialog stays open on it).
      if (isDesignErrorCode(error, DESIGN_PLATE_ERROR_CODES)) {
        void queryClient.invalidateQueries({ queryKey: designKeys.plateOptions(input.id) });
      }
    },
  });

  /** Gửi quyết định; về vòng duyệt chỉ khi trang chi tiết còn mở. */
  const decide = (
    input: DecideDesignInput,
    options: { onError?: (error: ApiError) => void } = {},
  ) =>
    mutation.mutate(input, {
      onSuccess: () => router.push(reviewReturnHref(roundId)),
      onError: (error) => {
        if (isUncertainOutcome(error)) router.push(reviewReturnHref(roundId));
        else options.onError?.(error);
      },
    });

  return { ...mutation, decide };
}

export type DecideDesignMutation = ReturnType<typeof useDecideDesign>;

/**
 * "Duyệt tất cả": cache chi tiết vòng được ghi bằng `round` trong response (không tải lại). Thiết kế đã duyệt người
 * duyệt vẫn đọc được (docs 12 BR-03) → tải lại dữ liệu của chúng; danh sách vòng và tổng hợp in được tải lại. Hết giờ / mất kết
 * nối: BE có thể đã duyệt xong → không gửi lại, tải lại vòng để thấy kết quả thật.
 */
export function useApproveRound(roundId: string) {
  const queryClient = useQueryClient();
  return useMutation<RoundApproval, ApiError, ApproveRoundInput>({
    mutationFn: approveRound,
    onSuccess: (result) => {
      queryClient.setQueryData(roundKeys.detail(roundId), result.round);
      for (const { designId, outcome, errorCode } of result.outcomes) {
        if (outcome === "APPROVED")
          void queryClient.invalidateQueries({
            queryKey: designKeys.design(designId),
            refetchType: "none",
          });
        else if (errorCode && (DESIGN_PLATE_ERROR_CODES as readonly string[]).includes(errorCode))
          void queryClient.invalidateQueries({ queryKey: designKeys.plateOptions(designId) });
      }
      void queryClient.invalidateQueries({ queryKey: roundKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: roundKeys.printSummaries() });
      // Thiết kế không duyệt được → toast lỗi (bảng kết quả vẫn ghi lý do từng bản): một bản thì nói luôn lý do.
      const failed = result.outcomes.filter((entry) => entry.outcome === "NOT_APPROVED");
      const [only] = failed;
      if (only) {
        toast.error(
          DESIGN_ROUND_LABELS.failedTitle(failed.length),
          failed.length === 1
            ? roundOutcomeMessage(only, DESIGN_ROUND_LABELS.failedSeeTable)
            : DESIGN_ROUND_LABELS.failedSeeTable,
        );
      }
    },
    onError: (error) => {
      if (isUncertainOutcome(error)) {
        void queryClient.invalidateQueries({ queryKey: roundKeys.all });
        toast.warning(DESIGN_ROUND_LABELS.slowOutcome);
      }
    },
  });
}
