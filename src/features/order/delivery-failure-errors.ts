/**
 * Ca giao thất bại (P7) / đóng phần thất lạc — lỗi API → câu tiếng Việt (hợp đồng API P7 §Lỗi, WF-05). Theo `error.code`
 * và `fieldErrors[].field`, không theo message tiếng Anh.
 */

import {
  DELIVERY_FAILURE_ERROR_MESSAGES,
  FAILURE_CASE_LABELS,
  LOST_SHIPMENT_CLOSURE_LABELS,
} from "@/constants";
import { ApiError } from "@/lib/api/error";

import { evidenceUploadErrorMessage } from "./delivery-window-errors";
import {
  ORDER_STALE_ERROR_CODES,
  commonErrorView,
  fallback,
  isDeliveryFailureErrorCode,
} from "./errors";

import type { OrderErrorView, ServerFieldMap } from "./errors";
import type { FailureDecisionFormValues } from "./failure-case-input-schemas";

/** Dữ liệu trên màn đã cũ (người khác đã quyết ca / ca không còn) → đóng hộp thoại, tải lại. */
export const DELIVERY_FAILURE_STALE_CODES: readonly string[] = [
  ...ORDER_STALE_ERROR_CODES.filter((code) => code !== "CONFLICT"),
  "DELIVERY_FAILURE_INVALID_TRANSITION",
  "DELIVERY_FAILURE_CASE_NOT_FOUND",
];

/** Ghi quyết định: hướng không còn hợp / hàng chưa về / đợt sau vừa đổi → tải lại (hợp đồng API P7 §Lỗi). */
export const FAILURE_DECISION_STALE_CODES: readonly string[] = [
  ...DELIVERY_FAILURE_STALE_CODES,
  "DELIVERY_FAILURE_DECISION_NOT_ALLOWED",
  "DELIVERY_FAILURE_GOODS_NOT_RECEIVED",
  "DELIVERY_BATCH_NOT_NEXT",
];

/** Rút quyết định: kho đã release → tải lại. */
export const FAILURE_WITHDRAW_STALE_CODES: readonly string[] = [
  ...DELIVERY_FAILURE_STALE_CODES,
  "DELIVERY_FAILURE_ALREADY_RELEASED",
];

/** Lô không còn đóng được như thất lạc (người khác đã đóng / hàng đã về / đã giao) → đóng hộp thoại, tải lại. */
export const LOST_CLOSURE_STALE_CODES: readonly string[] = [
  ...ORDER_STALE_ERROR_CODES.filter((code) => code !== "CONFLICT"),
  "ORDER_SHIPMENT_NOT_LOST_CLOSABLE",
];

export type DeliveryFailureCommand = "decide" | "withdraw" | "lost-closure";

const TITLES: Readonly<Record<DeliveryFailureCommand, string>> = {
  decide: FAILURE_CASE_LABELS.dialog.failedTitle,
  withdraw: FAILURE_CASE_LABELS.withdraw.failedTitle,
  "lost-closure": LOST_SHIPMENT_CLOSURE_LABELS.failedTitle,
};

const VERBS: Readonly<Record<DeliveryFailureCommand, string>> = {
  decide: "ghi quyết định",
  withdraw: "rút quyết định",
  "lost-closure": "đóng phần thất lạc",
};

const VALIDATION_DETAIL: Readonly<Record<DeliveryFailureCommand, string>> = {
  decide: "Kiểm tra lại các ô đã nhập.",
  withdraw: FAILURE_CASE_LABELS.validation.reasonRequired,
  "lost-closure": "Kiểm tra lại ghi chú và tệp xác nhận đã đính kèm.",
};

export function deliveryFailureErrorView(
  error: ApiError,
  command: DeliveryFailureCommand,
): OrderErrorView {
  const title = TITLES[command];
  const traceId = error.traceId;
  if (isDeliveryFailureErrorCode(error.code)) {
    return { title, detail: DELIVERY_FAILURE_ERROR_MESSAGES[error.code], traceId };
  }
  if (error.code === "VALIDATION_FAILED") {
    return { title, detail: VALIDATION_DETAIL[command], traceId };
  }
  if (error.code === "FORBIDDEN") {
    // Q-12: lệnh cần APPROVE riêng — nói rõ quyền nào thay vì câu 403 chung
    if (command === "lost-closure") {
      return { title, detail: LOST_SHIPMENT_CLOSURE_LABELS.forbidden, traceId };
    }
    return { title, detail: FAILURE_CASE_LABELS.dialog.forbidden, traceId };
  }
  return commonErrorView(error, title, VERBS[command]) ?? fallback(error, title, VERBS[command]);
}

const V = FAILURE_CASE_LABELS.validation;

/** BE `DecisionRequest` → ô form. */
export const FAILURE_DECISION_FIELD_ERRORS = {
  faultGroup: { field: "faultGroup", message: V.faultGroupRequired },
  basisNote: { field: "basisNote", message: V.basisRequired },
  decision: { field: "decision", message: V.decisionRequired },
  travelsWithBatchId: { field: "travelsWithBatchId", message: V.nextBatchRequired },
  addressAmendmentId: { field: "addressAmendmentId", message: V.amendmentRequired },
  terminationBasis: { field: "terminationBasis", message: V.basisChoiceRequired },
  redeliveryFee: { field: "redeliveryFee", message: V.feeInvalid },
  cancellationFee: { field: "cancellationFee", message: V.feeInvalid },
  cancellationFeeBearer: { field: "cancellationFeeBearer", message: V.feeBearerRequired },
} as const satisfies ServerFieldMap<keyof FailureDecisionFormValues>;

export const FAILURE_WITHDRAW_FIELD_ERRORS = {
  reason: { field: "reason", message: V.reasonRequired },
} as const satisfies ServerFieldMap<"reason">;

/** BE lost-closure request → ô form. */
export const LOST_CLOSURE_FIELD_ERRORS = {
  note: { field: "note", message: LOST_SHIPMENT_CLOSURE_LABELS.noteRequired },
  evidenceUploadId: {
    field: "evidenceUploadId",
    message: LOST_SHIPMENT_CLOSURE_LABELS.evidenceRequired,
  },
} as const satisfies ServerFieldMap<"note" | "evidenceUploadId">;

/**
 * Lỗi xin đường tải tệp xác nhận thất lạc → câu Việt. Quyền và "lô không còn đóng được" nói theo lệnh này; còn lại (loại
 * tệp, dung lượng, mạng, kho lưu trữ) dùng chung câu của tải tệp bằng chứng.
 */
export function lostEvidenceUploadErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "FORBIDDEN" || error.code === "OUT_OF_DATA_SCOPE") {
      return LOST_SHIPMENT_CLOSURE_LABELS.forbidden;
    }
    if (error.code === "ORDER_SHIPMENT_NOT_LOST_CLOSABLE" || error.code === "NOT_FOUND") {
      return DELIVERY_FAILURE_ERROR_MESSAGES.ORDER_SHIPMENT_NOT_LOST_CLOSABLE;
    }
  }
  return evidenceUploadErrorMessage(error);
}
