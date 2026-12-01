/**
 * Khi nào stream lỗi thì quay về lệnh hỏi thường (`POST …/messages`). Hàm thuần.
 *
 * QUAY VỀ chỉ khi stream không tới được BE hoặc đứt giữa chừng mà không có câu trả lời của BE:
 * - mạng (`ApiError` status 0 / `NETWORK_ERROR`);
 * - `ASSISTANT_STREAM_INCOMPLETE` (stream đóng trước event `answer`);
 * - 5xx của BFF (502 `UNSAFE_UPSTREAM_RESPONSE`, `BACKEND_UNAVAILABLE`…) — trừ mã trợ lý rõ ràng (503 DISABLED / MISCONFIGURED);
 * - 404 (route stream không có, vd chế độ mock);
 * - `ZodError` (event của stream sai hình).
 *
 * KHÔNG quay về khi BE đã trả mã rõ ràng (`ASSISTANT_BUSY`, `ASSISTANT_DAILY_LIMIT`, `RATE_LIMITED`, 4xx khác…): hỏi
 * lại chỉ ra đúng lỗi đó, lại tốn lượt. KHÔNG quay về khi người dùng tự huỷ (lỗi là `signal.reason`, không phải ApiError).
 *
 * Rủi ro hỏi hai lần: stream đứt SAU KHI BE đã nhận câu hỏi (mạng rớt, `STREAM_INCOMPLETE`, 502) thì lệnh hỏi thường là
 * câu hỏi thứ hai — BE có thể trả lời hai lần và tính hai lượt. Chấp nhận theo kế hoạch v2 §1b (người dùng vẫn có câu
 * trả lời); lệnh hỏi thường có `Idempotency-Key` riêng nên bấm lại sau đó không nhân thêm.
 */
import { ASSISTANT_ERROR_CODES } from "@/constants/assistant";

import { ApiError } from "@/lib/api/error";

const STREAM_INCOMPLETE = "ASSISTANT_STREAM_INCOMPLETE";
const NETWORK_ERROR = "NETWORK_ERROR";
const NOT_FOUND = 404;
const SERVER_ERROR_MIN = 500;

/** Mã trợ lý rõ ràng mang status 5xx: không quay về. */
const EXPLICIT_5XX: ReadonlySet<string> = new Set([
  ASSISTANT_ERROR_CODES.disabled,
  ASSISTANT_ERROR_CODES.misconfigured,
  ASSISTANT_ERROR_CODES.unavailable,
]);

export function shouldFallBackToAsk(error: unknown): boolean {
  if (error instanceof ApiError) {
    if (error.status === 0 || error.code === NETWORK_ERROR) return true;
    if (error.code === STREAM_INCOMPLETE) return true;
    if (error.status === NOT_FOUND) return true;
    return error.status >= SERVER_ERROR_MIN && !EXPLICIT_5XX.has(error.code);
  }
  return error instanceof Error && error.name === "ZodError";
}
