/**
 * Trạm kiểm thùng — map lỗi BE (4C-6) → câu tiếng Việt. Mã lỗi nghiệp vụ riêng (`PACK_*`, `PACKING_*`, `CARTON_*`,
 * `PACKAGE_SHIPPED`), nên khác `errors.ts` (task xuất kho chỉ có mã chung): tra theo mã.
 */

import { ZodError, z } from "zod";

import {
  CARTON_CHECK_ERROR_MESSAGES,
  CARTON_LABEL_SCAN_DETAIL_MESSAGES,
  CARTON_LABEL_SCAN_ERROR_MESSAGES,
  CARTON_CHECK_HOLD_ERROR_MESSAGES,
  CARTON_CHECK_INVALID_RESPONSE_MESSAGE,
  CARTON_CHECK_STALE_ERROR_CODES,
  CARTON_CHECK_VALIDATION_FIELD_MESSAGES,
  CARTON_NOT_CHECKED_MESSAGES,
  CARTON_SPEC_UNMEASURED_MESSAGES,
  FULFILLMENT_ERROR_MESSAGES,
  UI_LABELS,
} from "@/constants";
import { ApiError } from "@/lib/api/error";
import { parseLabelCode } from "@/lib/label-code";

import { isStaleFulfillmentError } from "./errors";

type CartonCheckErrorCode = keyof typeof CARTON_CHECK_ERROR_MESSAGES;
type LabelScanErrorCode = keyof typeof CARTON_LABEL_SCAN_ERROR_MESSAGES;
type ValidationField = keyof typeof CARTON_CHECK_VALIDATION_FIELD_MESSAGES;

/** Thao tác nào đang chạy — `CARTON_NOT_CHECKED` đổi nghĩa theo thao tác. */
export type CartonCheckErrorContext = "label" | "print" | "reprint";

const isCartonCheckCode = (code: string): code is CartonCheckErrorCode =>
  Object.hasOwn(CARTON_CHECK_ERROR_MESSAGES, code);

const isLabelScanCode = (code: string): code is LabelScanErrorCode =>
  Object.hasOwn(CARTON_LABEL_SCAN_ERROR_MESSAGES, code);

const isValidationField = (field: string): field is ValidationField =>
  Object.hasOwn(CARTON_CHECK_VALIDATION_FIELD_MESSAGES, field);

export interface CartonCheckErrorState {
  /** Tên người đang kiểm thùng đơn (từ phiên) — để câu `PACKING_TAKEN` nêu đúng người. */
  starterName?: string | null;
  context?: CartonCheckErrorContext;
  /** Mã vừa quét ở ô dưới — để câu `LABEL_VOIDED` nêu đúng số phiên bản của nhãn cũ. */
  scannedLabelCode?: string;
}

/** `details.<key>` của lỗi BE dưới dạng chuỗi không rỗng (số cũng nhận); thiếu → undefined, không bịa. */
function detailText(error: ApiError, key: string): string | undefined {
  const value: unknown = error.details?.[key];
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

/**
 * Lỗi quét nhãn vận chuyển có dữ kiện kèm theo (SPEC 02/12 §1.2): `LABEL_VOIDED` (`details.currentVersion`),
 * `LABEL_NOT_FOR_CARTON` (`details.lpn`) — nhãn của thùng khác (anh chốt 02/12: nhãn phải đúng thùng vừa quét).
 */
function labelDetailMessage(error: ApiError, state: CartonCheckErrorState): string | undefined {
  const M = CARTON_LABEL_SCAN_DETAIL_MESSAGES;
  switch (error.code) {
    case "LABEL_VOIDED": {
      const current = detailText(error, "currentVersion");
      const old = state.scannedLabelCode
        ? parseLabelCode(state.scannedLabelCode)?.version
        : undefined;
      if (current && old !== undefined) return M.LABEL_VOIDED.withVersions(String(old), current);
      return current ? M.LABEL_VOIDED.withCurrent(current) : M.LABEL_VOIDED.generic;
    }
    case "LABEL_NOT_FOR_CARTON": {
      const lpn = detailText(error, "lpn");
      return lpn ? M.LABEL_NOT_FOR_CARTON.withLpn(lpn) : M.LABEL_NOT_FOR_CARTON.generic;
    }
    default:
      return undefined;
  }
}

/** `VALIDATION_FAILED` (400): câu theo field BE nêu đầu tiên mà FE biết; không biết thì câu chung. */
function validationMessage(error: ApiError): string {
  const known = Object.keys(error.fieldErrors ?? {}).find(isValidationField);
  return known
    ? CARTON_CHECK_VALIDATION_FIELD_MESSAGES[known]
    : FULFILLMENT_ERROR_MESSAGES.VALIDATION_FAILED;
}

/** BE nêu từng SKU thiếu quy cách thùng trong `fieldErrors[{ field: "sku", message: <sku> }]` (docs 08 BR-07). */
function unmeasuredMessage(error: ApiError): string {
  const skus = (error.fieldErrorList ?? [])
    .filter((entry) => entry.field === "sku")
    .map((entry) => entry.message);
  return skus.length > 0
    ? CARTON_SPEC_UNMEASURED_MESSAGES.withSkus(skus.join(", "))
    : CARTON_SPEC_UNMEASURED_MESSAGES.generic;
}

const holdDetailsSchema = z.object({ holdReason: z.string() });

/** `PACK_ORDER_ON_HOLD`: câu theo `details.holdReason` (lý do lạ hoặc thiếu → câu chung). */
function holdMessage(error: ApiError): string {
  const parsed = holdDetailsSchema.safeParse(error.details ?? {});
  const reason = parsed.success ? parsed.data.holdReason : "";
  return Object.hasOwn(CARTON_CHECK_HOLD_ERROR_MESSAGES, reason)
    ? CARTON_CHECK_HOLD_ERROR_MESSAGES[reason as keyof typeof CARTON_CHECK_HOLD_ERROR_MESSAGES]
    : CARTON_CHECK_ERROR_MESSAGES.PACK_ORDER_ON_HOLD;
}

/** Câu tiếng Việt cho một lỗi ở trạm kiểm thùng. */
export function cartonCheckErrorMessage(error: unknown, state: CartonCheckErrorState = {}): string {
  if (error instanceof ZodError) return CARTON_CHECK_INVALID_RESPONSE_MESSAGE;
  if (!(error instanceof ApiError)) return FULFILLMENT_ERROR_MESSAGES.generic;
  if (error.code === "PACKING_TAKEN" && state.starterName) {
    return UI_LABELS.cartonCheck.notice.takenTitle(state.starterName);
  }
  if (error.code === "CARTON_NOT_CHECKED") {
    return CARTON_NOT_CHECKED_MESSAGES[state.context ?? "generic"];
  }
  const labelDetail = labelDetailMessage(error, state);
  if (labelDetail) return labelDetail;
  if (isLabelScanCode(error.code)) return CARTON_LABEL_SCAN_ERROR_MESSAGES[error.code];
  if (error.code === "CARTON_SPEC_UNMEASURED") return unmeasuredMessage(error);
  if (error.code === "PACK_ORDER_ON_HOLD") return holdMessage(error);
  if (isCartonCheckCode(error.code)) return CARTON_CHECK_ERROR_MESSAGES[error.code];
  if (error.code === "VALIDATION_FAILED") return validationMessage(error);
  if (error.code === "NETWORK_ERROR") return FULFILLMENT_ERROR_MESSAGES.NETWORK_ERROR;
  if (error.code === "FORBIDDEN") return FULFILLMENT_ERROR_MESSAGES.FORBIDDEN;
  if (error.code === "OPTIMISTIC_LOCK") return FULFILLMENT_ERROR_MESSAGES.OPTIMISTIC_LOCK;
  if (error.code === "LOCK_TIMEOUT") return FULFILLMENT_ERROR_MESSAGES.LOCK_TIMEOUT;
  if (isStaleFulfillmentError(error)) return FULFILLMENT_ERROR_MESSAGES.stale;
  return FULFILLMENT_ERROR_MESSAGES.generic;
}

/** Phiên kiểm thùng / task đã đổi ở nơi khác → tải lại phiên (và hàng chờ). */
export function isStaleCartonCheckError(error: unknown): boolean {
  // Phản hồi sai hợp đồng: BE có thể đã ghi thao tác → xem lại phiên thật
  if (error instanceof ZodError) return true;
  if (!(error instanceof ApiError)) return false;
  return (
    CARTON_CHECK_STALE_ERROR_CODES.some((code) => code === error.code) ||
    isStaleFulfillmentError(error)
  );
}
