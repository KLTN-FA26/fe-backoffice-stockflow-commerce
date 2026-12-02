/**
 * Khi nào stream lỗi thì quay về lệnh hỏi thường (`POST …/messages`). Hàm thuần.
 *
 * QUAY VỀ chỉ khi stream không tới được BE hoặc đứt giữa chừng mà không có câu trả lời của BE:
 * - mạng (`ApiError` status 0 / `NETWORK_ERROR`);
 * - `ASSISTANT_STREAM_INCOMPLETE` (stream đóng trước event `answer`);
 * - `ASSISTANT_STREAM_TOO_LARGE` (BFF cắt vì một event vượt 4 MiB — lệnh hỏi thường không có giới hạn này);
 * - 5xx của BFF (vd 502 `BACKEND_UNAVAILABLE`) — trừ mã trợ lý rõ ràng (503 DISABLED / MISCONFIGURED / UNAVAILABLE);
 * - 404 (route stream không có, vd chế độ mock);
 * - `ZodError` (event của stream sai hình).
 *
 * KHÔNG quay về khi:
 * - BE đã trả mã rõ ràng (`ASSISTANT_BUSY`, `ASSISTANT_DAILY_LIMIT`, `RATE_LIMITED`, 4xx khác…): hỏi lại chỉ ra đúng
 *   lỗi đó, lại tốn lượt;
 * - BFF cắt stream vì phản hồi lộ token (`UNSAFE_UPSTREAM_RESPONSE`): sự cố bảo mật, không tự hỏi lại;
 * - người dùng tự huỷ (lỗi là `signal.reason`, không phải ApiError).
 *
 * Rủi ro hỏi hai lần: stream đứt SAU KHI BE đã nhận câu hỏi (mạng rớt, `STREAM_INCOMPLETE`, `TOO_LARGE`, 502) thì lệnh
 * hỏi thường là câu hỏi thứ hai — BE có thể trả lời hai lần và tính hai lượt. Chấp nhận theo kế hoạch v2 §1b (người
 * dùng vẫn có câu trả lời); lệnh hỏi thường có `Idempotency-Key` riêng nên bấm lại sau đó không nhân thêm.
 */
import { ASSISTANT_ERROR_CODES } from "@/constants/assistant";
import {
  ASSISTANT_STREAM_BFF_CODES,
  ASSISTANT_STREAM_CLIENT_CODES,
} from "@/constants/assistant-stream";
import { PROXY_ERROR_CODES } from "@/constants/auth";

import { ApiError } from "@/lib/api/error";

const NOT_FOUND = 404;
const SERVER_ERROR_MIN = 500;

/** Lỗi 5xx KHÔNG quay về: mã trợ lý rõ ràng, và BFF cắt vì lộ token. */
const NO_RETRY_5XX: ReadonlySet<string> = new Set([
  ASSISTANT_ERROR_CODES.disabled,
  ASSISTANT_ERROR_CODES.misconfigured,
  ASSISTANT_ERROR_CODES.unavailable,
  PROXY_ERROR_CODES.unsafeUpstreamResponse,
]);

/** Stream đứt mà không có câu trả lời của BE: quay về. */
const RETRY_CODES: ReadonlySet<string> = new Set([
  ASSISTANT_STREAM_CLIENT_CODES.network,
  ASSISTANT_STREAM_CLIENT_CODES.incomplete,
  ASSISTANT_STREAM_BFF_CODES.tooLarge,
]);

export function shouldFallBackToAsk(error: unknown): boolean {
  if (error instanceof ApiError) {
    if (NO_RETRY_5XX.has(error.code)) return false;
    if (error.status === 0 || RETRY_CODES.has(error.code)) return true;
    if (error.status === NOT_FOUND) return true;
    return error.status >= SERVER_ERROR_MIN;
  }
  return error instanceof Error && error.name === "ZodError";
}
