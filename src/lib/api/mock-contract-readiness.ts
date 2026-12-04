/**
 * Mock của `GET /orders/{orderId}/contract/send-readiness` (kế hoạch 2 §A, chốt 04/12): BE tách các luật của
 * `requireSendable` thành một hàm trả danh sách lý do. Mock làm y như vậy — chạy lần lượt đúng các bước kiểm của
 * `sendContract` và gom từng lần từ chối thành lý do, thay vì dừng ở lỗi đầu. Không ghi gì.
 */

import { MockRefusal } from "./mock-quote-refusal";

/** Như BE (Jackson `non_null`): không có ô thì bỏ hẳn `field`. */
interface Reason {
  code: string;
  field?: string;
  message: string;
}

/** Mã lỗi khi gửi → mã lý do của readiness (bản BE gợi ý; FE chịu được mã lạ). */
const REASON_CODE: Readonly<Record<string, string>> = {
  SALES_CONTRACT_STATUS_INVALID: "NOT_DRAFT",
  SALES_CONTRACT_ORDER_NOT_DRAFT: "ORDER_NOT_DRAFT",
  CONTRACT_TERMS_REVIEW_PENDING: "TERMS_REVIEW_PENDING",
  CONTRACT_TERMS_REVIEW_REQUIRED: "TERMS_REVIEW_REQUIRED",
  CONTRACT_MERGE_ASK_PENDING: "MERGE_ASK_PENDING",
  CONTRACT_CONTENT_STALE: "CONTENT_STALE",
};

const asRecord = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};

/** Lịch giao từ chối theo từng ô: thiếu ngày hay ngày đã qua (câu của `requireWindows`). */
const windowCode = (message: string) =>
  /quá khứ/.test(message) ? "WINDOW_PAST" : "WINDOW_MISSING";

/** Chạy một bước kiểm: qua → không lý do; bị từ chối → các lý do của lần từ chối đó (mỗi `fieldErrors[]` một lý do). */
export function readinessReasons(check: () => void): Reason[] {
  try {
    check();
    return [];
  } catch (error: unknown) {
    if (!(error instanceof MockRefusal)) throw error;
    const body = asRecord(error.response.data);
    const errorCode = typeof body.errorCode === "string" ? body.errorCode : "UNKNOWN";
    const message = typeof body.message === "string" ? body.message : errorCode;
    const fields = Array.isArray(body.fieldErrors) ? body.fieldErrors.map(asRecord) : [];
    if (fields.length === 0) return [{ code: REASON_CODE[errorCode] ?? errorCode, message }];
    return fields.map((entry) => {
      const text = typeof entry.message === "string" ? entry.message : message;
      const code = errorCode === "DELIVERY_SCHEDULE_INVALID" ? windowCode(text) : errorCode;
      return typeof entry.field === "string"
        ? { code, field: entry.field, message: text }
        : { code, message: text };
    });
  }
}
