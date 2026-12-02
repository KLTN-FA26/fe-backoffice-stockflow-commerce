/**
 * Câu báo lỗi của khung chat (kế hoạch v2 §3, bảng "Lỗi"): 409 BUSY, 429 DAILY_LIMIT kèm số lượt, 429 RATE_LIMITED
 * "Thử lại sau ít phút" (không đọc `Retry-After` — BFF không chuyển header này), 503 DISABLED / MISCONFIGURED,
 * QUOTA_EXHAUSTED. Câu theo mã lấy từ `assistantErrorMessage`. Hàm thuần.
 */
import { ASSISTANT_ERROR_CODES } from "@/constants/assistant";
import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { assistantErrorMessage, errorCodeOf } from "../selectors";

import type { Capabilities } from "../types";

export function chatErrorMessage(
  error: unknown,
  capabilities: Pick<Capabilities, "askedToday" | "dailyLimit"> | undefined,
): string {
  const message = assistantErrorMessage(error);
  if (errorCodeOf(error) !== ASSISTANT_ERROR_CODES.dailyLimit || !capabilities) return message;
  return `${message} ${ASSISTANT_CHAT_LABELS.dailyLimitCount(capabilities.askedToday, capabilities.dailyLimit)}`;
}
