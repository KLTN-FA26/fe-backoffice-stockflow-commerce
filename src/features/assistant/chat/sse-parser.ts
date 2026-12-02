/**
 * Bộ tách event SSE (chuẩn WHATWG "server-sent events", phần interpretation) cho stream POST — `EventSource` chỉ
 * làm được GET. Nhận chữ theo từng mảnh bất kỳ (mảnh có thể cắt giữa dòng, giữa `\r\n`), gọi `onEvent` khi gặp dòng
 * trống. Chỉ đọc `event` và `data`; dòng chú thích (`:`), `id`, `retry` bị bỏ. Event dở dang lúc kết thúc bị bỏ.
 */
export interface SseEvent {
  readonly event: string;
  readonly data: string;
}

export interface SseParser {
  push: (chunk: string) => void;
}

const DEFAULT_EVENT = "message";

export function createSseParser(onEvent: (event: SseEvent) => void): SseParser {
  let line = "";
  let carriageReturn = false;
  let eventName = "";
  let data: string[] = [];

  const dispatch = () => {
    if (data.length > 0) onEvent({ event: eventName || DEFAULT_EVENT, data: data.join("\n") });
    eventName = "";
    data = [];
  };
  const field = (raw: string) => {
    if (raw === "") return dispatch();
    if (raw.startsWith(":")) return;
    const colon = raw.indexOf(":");
    const name = colon === -1 ? raw : raw.slice(0, colon);
    const value = colon === -1 ? "" : raw.slice(colon + 1).replace(/^ /, "");
    if (name === "event") eventName = value;
    else if (name === "data") data.push(value);
  };

  return {
    push(chunk) {
      for (const char of chunk) {
        // `\r\n` cắt đôi giữa hai mảnh: `\r` đã kết thúc dòng, `\n` ngay sau nó không phải dòng trống mới.
        if (carriageReturn && char === "\n") {
          carriageReturn = false;
          continue;
        }
        carriageReturn = char === "\r";
        if (char === "\r" || char === "\n") {
          field(line);
          line = "";
        } else {
          line += char;
        }
      }
    },
  };
}
