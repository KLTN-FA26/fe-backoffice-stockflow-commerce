/**
 * Chỗ nối stream (FE-A): khung chat gửi câu hỏi qua `streamAsk` (route BFF `/api/assistant-stream`, kế hoạch v2 §1b), lỗi
 * thì quay về lệnh hỏi thường (`POST …/messages` + `Idempotency-Key`, quy tắc ở `stream-fallback.ts`). Chế độ mock cũng
 * đi stream: route trả SSE mock (`tool` → `answer`) mà không gọi mạng (quyết định 7).
 */
import { streamAsk } from "./stream-client";

import type { StreamAsk } from "./send";

export const defaultStreamAsk: StreamAsk | undefined = streamAsk;
