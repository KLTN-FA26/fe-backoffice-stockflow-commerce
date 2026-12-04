/**
 * Khi nào một đơn còn sửa được bằng báo giá bổ sung — gương của BE `SupplementRules.refusal` (flow audit 2026-12-03
 * §6.2), cùng thứ tự kiểm. Thuần; dùng chung cho trang báo giá (trạng thái đơn đã tạo) và trang đơn (đơn + hợp đồng).
 * UI-only: FE không biết dòng nào đã giữ hàng hay thiếu phụ phí vận chuyển → BE vẫn kiểm lại (409
 * `QUOTE_SUPPLEMENT_NOT_ALLOWED` kèm `details.reason`).
 */

import {
  QUOTE_AMENDMENT_ERROR_MESSAGES,
  QUOTE_MERGE_TARGET_REASONS,
  QUOTE_SUPPLEMENT_LABELS,
} from "@/constants/labels-quote-amendment";
import { ApiError } from "@/lib/api/error";

import type { SupplementRefusalReason } from "@/constants/quote-amendments";

/** "Pending Contract" (nhãn FE) và "PENDING_CONTRACT" (mã BE) cùng là một trạng thái. */
const code = (status: string | null | undefined) =>
  (status ?? "").trim().toUpperCase().replace(/\s+/g, "_");

const AMENDABLE_ORDER = new Set(["DRAFT", "PENDING_CONTRACT"]);
const OPEN_CONTRACT = new Set(["DRAFT", "SENT", "CANCELLED"]);

/**
 * Lý do BE sẽ từ chối, hoặc null khi FE không thấy lý do. `contractStatus` undefined = không biết hợp đồng (trang báo
 * giá): bỏ qua hai luật hợp đồng; null = đơn chưa có hợp đồng.
 */
export function supplementRefusal(input: {
  orderStatus: string | null | undefined;
  contractStatus?: string | null;
}): SupplementRefusalReason | null {
  const order = code(input.orderStatus);
  if (order === "CANCELLED") return "ORDER_CANCELLED";
  if (input.contractStatus) {
    const contract = code(input.contractStatus);
    if (contract === "CUSTOMER_SIGNED") return "CONTRACT_CUSTOMER_SIGNED";
    if (!OPEN_CONTRACT.has(contract)) return "CONTRACT_SIGNED";
  }
  if (order && !AMENDABLE_ORDER.has(order)) return "ORDER_NOT_DRAFT";
  return null;
}

const BY_REASON: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  QUOTE_MERGE_TARGET_INVALID: QUOTE_MERGE_TARGET_REASONS,
  QUOTE_SUPPLEMENT_NOT_ALLOWED: QUOTE_SUPPLEMENT_LABELS.refusals,
  QUOTE_SUPPLEMENT_LINE_INVALID: QUOTE_SUPPLEMENT_LABELS.lineReasons,
};

/**
 * Câu dự phòng của lỗi gộp / báo giá bổ sung / hợp đồng chờ bổ sung khi BE không kèm câu tiếng Việt: theo
 * `details.reason` nếu biết, rồi theo mã. BE có câu thì màn hình hiện câu của BE (`serverErrorMessage`).
 */
export function amendmentErrorFallback(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const reason = error.details?.reason;
  const byReason = typeof reason === "string" ? BY_REASON[error.code]?.[reason] : undefined;
  return byReason ?? QUOTE_AMENDMENT_ERROR_MESSAGES[error.code];
}
