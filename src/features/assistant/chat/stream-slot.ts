/**
 * Chỗ nối stream (FE-A): khung chat gửi câu hỏi qua `streamAsk` (route BFF `/api/assistant-stream`, kế hoạch v2 §1b), lỗi
 * thì quay về lệnh hỏi thường (`POST …/messages` + `Idempotency-Key`, quy tắc ở `stream-fallback.ts`). Chế độ mock
 * (`useIsMock()`) luôn bỏ qua stream: mock adapter không có route BFF stream.
 */
import { streamAsk } from "./stream-client";

import type { StreamAsk } from "./send";

export const defaultStreamAsk: StreamAsk | undefined = streamAsk;
