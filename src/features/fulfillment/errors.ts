/**
 * Fulfillment task — map lỗi BE → câu tiếng Việt (đã thống nhất: mọi lỗi hiển thị tiếng Việt).
 *
 * BE (FulfillmentServiceImpl) không có mã lỗi riêng: chỉ `NOT_FOUND` / `CONFLICT` /
 * `VALIDATION_FAILED` kèm message tiếng Anh không ổn định. Cùng một mã mang nghĩa khác nhau theo
 * endpoint, nên câu hiển thị tra theo NGỮ CẢNH thao tác.
 */

import { FULFILLMENT_ERROR_MESSAGES, PICK_SHEET_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

type MessageKey = keyof typeof FULFILLMENT_ERROR_MESSAGES;

export type FulfillmentErrorContext =
  "create" | "assign" | "destination" | "pick" | "dispatch" | "pack" | "candidates" | "topUp";

/**
 * Lỗi trạng thái của task / đơn: BE (FulfillmentServiceImpl, PickList, PickJpaEntity) trả
 * `PICK_TASK_STATE_CONFLICT` (409) — cùng nghĩa với `CONFLICT` chung nên dùng chung câu và cùng coi là "dữ liệu
 * đã cũ".
 */
export const STATE_CONFLICT_CODE = "PICK_TASK_STATE_CONFLICT";

const BY_CONTEXT: Record<FulfillmentErrorContext, Readonly<Record<string, MessageKey>>> = {
  // 404 = không có đơn; 409 = đơn sai trạng thái; 422 = khu chờ xuất không hợp lệ (đích STAGING)
  create: {
    NOT_FOUND: "orderNotFound",
    CONFLICT: "createConflict",
    VALIDATION_FAILED: "assigneeInvalid",
    STAGING_AREA_INVALID: "STAGING_AREA_INVALID",
  },
  // 409 = pick không còn PENDING (PickJpaEntity#changeDestination); 422 = khu chờ xuất không hợp lệ (đích STAGING)
  destination: {
    CONFLICT: "destinationConflict",
    STAGING_AREA_INVALID: "STAGING_AREA_INVALID",
  },
  // 409 = pick không còn PENDING (PickJpaEntity#assign)
  assign: {
    NOT_FOUND: "notAssignee",
    CONFLICT: "assignConflict",
    VALIDATION_FAILED: "assigneeInvalid",
  },
  // 404 = không phải người được gán (kể cả quản lý kho); 409 = sai trạng thái pick / đơn đã đóng
  pick: { NOT_FOUND: "notAssignee", CONFLICT: "stale" },
  pack: { NOT_FOUND: "notAssignee", CONFLICT: "stale" },
  // Chuyển sang khu xuất hàng (quản lý kho, không cần là người được gán): 409 PICK_TASK_STATE_CONFLICT = task
  // không còn Staged; 409 PICK_ORDER_ON_HOLD = đơn đang treo; 409 PICK_AWAITING_STOCK_NOT_READY = đơn còn chờ hàng
  // (tra theo mã, `FULFILLMENT_ERROR_MESSAGES`)
  dispatch: { CONFLICT: "dispatchConflict", PICK_ORDER_ON_HOLD: "PICK_ORDER_ON_HOLD" },
  // Lấy bổ sung (docs 07 §4.3 bước 7): 409 PICK_TASK_STATE_CONFLICT = task đã huỷ / đã hoàn tất kiểm thùng
  topUp: { CONFLICT: "topUpConflict" },
  // GET /fulfillment/task-candidates: 403 FORBIDDEN (thiếu fulfillment-task-assignment:CREATE),
  // 403 OUT_OF_DATA_SCOPE (kho ngoài phạm vi), 404 WAREHOUSE_NOT_FOUND
  candidates: {
    FORBIDDEN: "candidatesForbidden",
    OUT_OF_DATA_SCOPE: "OUT_OF_DATA_SCOPE",
    WAREHOUSE_NOT_FOUND: "warehouseNotFound",
  },
};

function isMessageKey(code: string): code is MessageKey {
  return code in FULFILLMENT_ERROR_MESSAGES;
}

/** Câu tiếng Việt cho một lỗi khi thao tác với task xuất kho, theo ngữ cảnh thao tác. */
export function fulfillmentErrorMessage(error: unknown, context: FulfillmentErrorContext): string {
  if (!(error instanceof ApiError)) return FULFILLMENT_ERROR_MESSAGES.generic;
  const code = error.code === STATE_CONFLICT_CODE ? "CONFLICT" : error.code;
  const contextual = BY_CONTEXT[context][code];
  if (contextual) return FULFILLMENT_ERROR_MESSAGES[contextual];
  if (isMessageKey(code)) return FULFILLMENT_ERROR_MESSAGES[code];
  return FULFILLMENT_ERROR_MESSAGES.generic;
}

const STALE_CODES: readonly string[] = [
  "NOT_FOUND",
  "CONFLICT",
  STATE_CONFLICT_CODE,
  // Dòng đã lấy / báo thiếu / huỷ / trả về kệ ở máy khác (BE PickList)
  "PICK_LINE_NOT_OPEN",
  // Hoàn tất khi BE còn dòng chưa lấy (dòng vừa lập / phân bổ lại ở máy khác)
  "PICK_LINES_INCOMPLETE",
  "PUT_BACK_NOT_REQUIRED",
  // D58 vòng 3: dòng có thùng đã rời kho theo một lô hàng — hàng đợi put-back không còn liệt kê
  "PUT_BACK_GOODS_LEFT",
  "OPTIMISTIC_LOCK",
];

/** Lỗi do task / đơn đã đổi ở nơi khác (hoặc task bị gán cho người khác) → nên tải lại dữ liệu. */
export function isStaleFulfillmentError(error: unknown): boolean {
  return error instanceof ApiError && STALE_CODES.includes(error.code);
}

/** Lọc / thao tác theo kho nằm ngoài phạm vi kho của người gọi — BE `WarehouseScope` → 403 OUT_OF_DATA_SCOPE. */
export function isOutOfDataScope(error: unknown): boolean {
  return error instanceof ApiError && error.code === "OUT_OF_DATA_SCOPE";
}

/** Lỗi in phiếu lấy hàng → câu tiếng Việt (403 không phải người được gán / quản lý kho, 422 PICK_SHEET_EMPTY). */
export function pickSheetErrorMessage(error: unknown): string {
  const E = PICK_SHEET_LABELS.errors;
  if (!(error instanceof ApiError)) return E.generic;
  if (error.status === 403) return E.forbidden;
  return error.code === "PICK_SHEET_EMPTY" ? E.PICK_SHEET_EMPTY : error.message;
}
