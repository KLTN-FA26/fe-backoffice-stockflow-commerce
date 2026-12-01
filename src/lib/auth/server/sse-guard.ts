import "server-only";

import { ASSISTANT_STREAM_EVENTS } from "@/constants/assistant";
import { ASSISTANT_STREAM_BFF_CODES, ASSISTANT_STREAM_LIMITS } from "@/constants/assistant-stream";
import { BFF_ERROR_MESSAGE, PROXY_ERROR_CODES } from "@/constants/auth";

import { containsCredential } from "./handlers";

/** Một event SSE đầy đủ, theo đúng dạng Spring `SseEmitter` ghi (`event:` rồi `data:`, kết thúc bằng dòng trống). */
export function sseErrorEvent(errorCode: string): string {
  const data = JSON.stringify({ errorCode, message: BFF_ERROR_MESSAGE });
  return `event:${ASSISTANT_STREAM_EVENTS.error}\ndata:${data}\n\n`;
}

/** Nội dung `data` của một khối event (các dòng `data:` nối bằng `\n`, bỏ một dấu cách đầu như chuẩn SSE). */
function eventData(block: string): string {
  return block
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice("data:".length).replace(/^ /, ""))
    .join("\n");
}

/**
 * Event có mang phiên đăng nhập không: chuỗi token nguyên văn ở bất kỳ đâu trong khối, hoặc — sau khi parse JSON của
 * `data` — token viết thoát (`\u…`) hay khoá `accessToken`/`refreshToken`. Cùng phép kiểm với `backendProxyHandler`.
 */
export function eventLeaksCredential(block: string, token: string): boolean {
  if (block.includes(token)) return true;
  try {
    return containsCredential(JSON.parse(eventData(block)), token);
  } catch {
    return false;
  }
}

/**
 * Chuyển stream SSE của BE sang trình duyệt **từng event một, sau khi đã quét**. Chỉ event đã trọn (gặp dòng trống)
 * mới được chuyển; phần đuôi chưa trọn được giữ lại và nối với chunk sau, nên token bị cắt đôi giữa hai chunk vẫn bị
 * bắt khi event đó trọn. Gặp token, phần chờ quá `pendingEventChars`, hoặc lỗi đọc (hết thời gian chờ, BE ngắt) → gửi
 * một event `error` mã BFF rồi đóng, và huỷ request lên BE (`abortUpstream`). Event dở dang lúc BE đóng bị bỏ (chuẩn
 * SSE cũng bỏ).
 */
export function guardEventStream(
  upstream: ReadableStream<Uint8Array> | null,
  token: string,
  abortUpstream: () => void,
): ReadableStream<Uint8Array> {
  const reader = upstream?.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let pending = "";
  // `\r` cuối chunk có thể là nửa đầu của `\r\n`: chờ chunk sau mới chuẩn hoá, không tạo dòng trống giả.
  let carriageReturn = false;
  let finished = false;
  let forwarded = 0;

  const stop = () => {
    finished = true;
    abortUpstream();
    void reader?.cancel().catch(() => undefined);
  };
  const fail = (controller: ReadableStreamDefaultController<Uint8Array>, code: string) => {
    if (finished) return;
    controller.enqueue(encoder.encode(sseErrorEvent(code)));
    controller.close();
    stop();
  };
  /** Tách các event đã trọn; trả về false khi phải cắt stream. */
  const forwardComplete = (controller: ReadableStreamDefaultController<Uint8Array>): boolean => {
    let boundary = pending.indexOf("\n\n");
    while (boundary !== -1) {
      const block = pending.slice(0, boundary);
      pending = pending.slice(boundary + 2);
      if (eventLeaksCredential(block, token)) {
        fail(controller, PROXY_ERROR_CODES.unsafeUpstreamResponse);
        return false;
      }
      controller.enqueue(encoder.encode(`${block}\n\n`));
      forwarded += 1;
      boundary = pending.indexOf("\n\n");
    }
    // Phần chưa trọn: token nguyên văn đã có thì cắt ngay, không đợi hết event.
    if (pending.includes(token)) {
      fail(controller, PROXY_ERROR_CODES.unsafeUpstreamResponse);
      return false;
    }
    if (pending.length > ASSISTANT_STREAM_LIMITS.pendingEventChars) {
      fail(controller, ASSISTANT_STREAM_BFF_CODES.tooLarge);
      return false;
    }
    return true;
  };

  return new ReadableStream<Uint8Array>({
    // Đọc tới khi có ít nhất một event để chuyển (hoặc kết thúc): `pull` trả về mà không enqueue thì stream không gọi lại.
    async pull(controller) {
      if (!reader) return fail(controller, PROXY_ERROR_CODES.backendUnavailable);
      while (!finished) {
        const before = forwarded;
        let read: ReadableStreamReadResult<Uint8Array>;
        try {
          read = await reader.read();
        } catch {
          return fail(controller, PROXY_ERROR_CODES.backendUnavailable);
        }
        if (finished) return;
        if (read.done) {
          finished = true;
          controller.close();
          return;
        }
        let text = (carriageReturn ? "\r" : "") + decoder.decode(read.value, { stream: true });
        carriageReturn = text.endsWith("\r");
        if (carriageReturn) text = text.slice(0, -1);
        pending += text.replace(/\r\n?/g, "\n");
        if (!forwardComplete(controller)) return;
        if (forwarded !== before) return;
      }
    },
    cancel() {
      if (!finished) stop();
    },
  });
}
