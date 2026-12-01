/**
 * CHỖ NỐI stream (FE-A): bộ đọc stream `./stream-client.ts` (`streamAsk`) do phần stream viết song song. Khi gộp, đổi
 * dòng dưới thành:
 *
 *   export { streamAsk as defaultStreamAsk } from "./stream-client";
 *
 * Để `undefined` → khung chat chỉ dùng lệnh hỏi thường (`POST …/messages` + `Idempotency-Key`). Chế độ mock
 * (`useIsMock()`) luôn bỏ qua stream: mock adapter không có route BFF stream.
 */
import type { StreamAsk } from "./send";

export const defaultStreamAsk: StreamAsk | undefined = undefined;
