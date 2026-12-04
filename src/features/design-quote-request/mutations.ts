/**
 * Mutation của hộp yêu cầu báo giá dự án. Đóng yêu cầu: tải lại danh sách của chính nó và hội thoại chat (thẻ chat của
 * khách đổi trạng thái).
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { DESIGN_QUOTE_REQUEST_LABELS as COPY } from "@/constants";

import { ApiError } from "@/lib/api/error";
import { serverErrorMessage } from "@/lib/api/error-message";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { isSalesOwnerError, salesOwnerErrorMessage } from "@/lib/references/sales-owner-access";
import { salesOwnerAccessKeys } from "@/lib/references/sales-owner-queries";

import { toast } from "@/components/shared/Toast";

import { openChatAbout, startQuoteFromRequest } from "./actions";
import { closeProjectQuoteRequest } from "./api";
import { projectQuoteRequestKeys } from "./queries";

import type { Navigate } from "./actions";
import type { ProjectQuoteRequest } from "./types";

/** Root query của chat và báo giá (feature không import chéo → `QUERY_ROOTS`, có test đối chiếu key factory). */
const CHAT_ROOT = QUERY_ROOTS.chat;
const QUOTES_ROOT = QUERY_ROOTS.quotes;

/**
 * Đóng yêu cầu thất bại: 409 `QUOTE_REQUEST_MERGE_PENDING` (khách xin gộp yêu cầu vào một báo giá) nói việc cần làm;
 * còn lại câu của BE, không có thì câu chung.
 */
export function closeRequestErrorMessage(error: unknown): string {
  return serverErrorMessage(
    error,
    { QUOTE_REQUEST_MERGE_PENDING: COPY.closeMergePending },
    COPY.closeFailed,
  );
}

/** Đóng một yêu cầu không lập báo giá: lý do bắt buộc, khách đọc được (BE #451). */
export interface CloseRequestInput {
  id: string;
  reason: string;
}

export function useCloseProjectQuoteRequest() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, CloseRequestInput>({
    mutationFn: ({ id, reason }) => closeProjectQuoteRequest(id, reason),
    onSuccess: () => {
      toast.success(COPY.closed);
      void queryClient.invalidateQueries({ queryKey: projectQuoteRequestKeys.all });
      void queryClient.invalidateQueries({ queryKey: CHAT_ROOT });
    },
  });
}

export function useOpenChat(navigate: Navigate) {
  return useMutation<void, Error, ProjectQuoteRequest>({
    mutationFn: (row) => openChatAbout(row, navigate),
    onError: () => toast.error("Không tìm được hội thoại. Thử lại sau."),
  });
}

/**
 * Lỗi lập báo giá (BE `QuoteFromRequestController`): câu riêng cho hai mã 409, còn lại (403/404…) câu chung / của BE.
 * Hai mã 409 chỉ xảy ra khi danh sách đã cũ (nút chỉ bật ở dòng OPEN, đủ điều kiện) → tải lại để dòng đổi theo.
 */
const START_QUOTE_ERRORS: Readonly<Record<string, string>> = {
  DESIGN_NOT_APPROVED: COPY.quoteNotApproved,
  DESIGN_QUOTE_REQUEST_CLOSED: COPY.quoteRequestClosed,
};

/**
 * BE #451: lập báo giá dự án khi còn dòng chưa duyệt → 409 `DESIGN_NOT_APPROVED` kèm `details.designIds`; câu báo nêu
 * tên các thiết kế đó (lấy từ dòng của yêu cầu), không chỉ nói chung chung.
 */
function startQuoteErrorMessage(error: Error, row: ProjectQuoteRequest): string {
  // BR-S12: khách có Sale phụ trách khác.
  const owned = salesOwnerErrorMessage(error);
  if (owned) return owned;
  if (error instanceof ApiError && error.code === "DESIGN_NOT_APPROVED") {
    const ids = Array.isArray(error.details?.designIds) ? error.details.designIds : [];
    const names = row.lines
      .filter((line) => ids.includes(line.designId))
      .map((line) => line.designName);
    if (names.length > 0) return COPY.quoteNotApprovedNamed(names.join(", "));
  }
  return serverErrorMessage(error, START_QUOTE_ERRORS);
}

/**
 * Lập báo giá thành công: yêu cầu đã được BE đóng, thẻ chat đổi trạng thái, có thêm báo giá nháp → tải lại danh sách
 * yêu cầu, chat và báo giá.
 */
export function useStartQuote(navigate: Navigate) {
  const queryClient = useQueryClient();
  return useMutation<void, Error, ProjectQuoteRequest>({
    mutationFn: (row) => startQuoteFromRequest(row, navigate),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: projectQuoteRequestKeys.all });
      void queryClient.invalidateQueries({ queryKey: CHAT_ROOT });
      void queryClient.invalidateQueries({ queryKey: QUOTES_ROOT });
    },
    onError: (error, row) => {
      toast.error(startQuoteErrorMessage(error, row));
      // Người phụ trách đã đổi so với màn đang hiện → tải lại người phụ trách của khách (nút "Lập báo giá" tắt theo).
      if (isSalesOwnerError(error))
        void queryClient.invalidateQueries({ queryKey: salesOwnerAccessKeys.one(row.customerId) });
      if (error instanceof ApiError && error.code in START_QUOTE_ERRORS)
        void queryClient.invalidateQueries({ queryKey: projectQuoteRequestKeys.all });
    },
  });
}
