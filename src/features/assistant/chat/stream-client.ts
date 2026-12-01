/**
 * Hỏi trợ lý qua stream (kế hoạch v2 §1b "Chữ hiện dần", FE-6): `fetch` POST tới route BFF riêng
 * `ASSISTANT_STREAM.base`, đọc `ReadableStream` và tách SSE (không dùng `EventSource` vì là POST). Event parse bằng zod
 * ngay tại đây (BE `AssistantController.askStreaming`): `tool` → `onTool`, `answer` → kết quả, `error` → `ApiError`.
 *
 * - KHÔNG gửi `Idempotency-Key` (BE trả 400): stream không lưu, không phát lại.
 * - Không có token CSRF riêng — giống axios `api`: request cùng origin, trình duyệt tự gắn `Origin`, BFF kiểm
 *   `isSameOrigin`. Header gửi kèm như axios: `Content-Type: application/json` và `X-Warehouse-Id` khi đã chọn kho.
 * - Mọi lỗi (JSON từ chối 4xx/5xx, event `error`, mạng, stream đứt trước `answer`) → `ApiError`; dữ liệu sai hình →
 *   `ZodError`. Màn gọi tự quay về lệnh hỏi thường khi hàm này ném lỗi. Riêng khi `signal` của màn bị huỷ, hàm ném
 *   lại đúng `signal.reason` (không phải `ApiError`) để màn biết là người dùng dừng, không quay về.
 * - BE gửi chữ của câu trả lời một lần trong event `answer` (không gửi từng mảnh): `onText` nhận toàn văn đó đúng một
 *   lần; hiệu ứng chữ hiện dần là việc của giao diện.
 */
import { z } from "zod";

import { ASSISTANT_API, ASSISTANT_STREAM, ASSISTANT_STREAM_EVENTS } from "@/constants/assistant";
import {
  ASSISTANT_STREAM_CLIENT_CODES,
  ASSISTANT_STREAM_DEFAULT_ERROR_STATUS,
  ASSISTANT_STREAM_ERROR_STATUS,
  ASSISTANT_STREAM_HTTP,
} from "@/constants/assistant-stream";
import { LONG_RUNNING_TIMEOUT_MS } from "@/constants/auth";
import { ASSISTANT_STREAM_MESSAGES } from "@/constants/labels-assistant-stream";

import { ApiError } from "@/lib/api/error";
import { useAppStore } from "@/lib/store/use-app-store";

import { answerDto, askInput, streamErrorEventDto, streamToolEventDto } from "../schemas-chat";
import { createSseParser } from "./sse-parser";

import type { Answer, ToolCall } from "../types";
import type { SseEvent } from "./sse-parser";

export interface StreamAskOptions {
  onTool?: (toolCall: ToolCall) => void;
  onText?: (partial: string) => void;
  signal?: AbortSignal;
}

/** Body lỗi JSON: BE `ApiResponse` (`errorCode`, `correlationId`) hoặc lỗi BFF (`code`). */
const errorBodyDto = z
  .object({
    errorCode: z.string(),
    code: z.string(),
    message: z.string(),
    correlationId: z.string(),
    traceId: z.string(),
  })
  .partial();

const networkError = () =>
  new ApiError(
    0,
    ASSISTANT_STREAM_CLIENT_CODES.network,
    ASSISTANT_STREAM_MESSAGES[ASSISTANT_STREAM_CLIENT_CODES.network],
  );

async function errorFromResponse(response: Response): Promise<ApiError> {
  const json: unknown = await response.json().catch(() => null);
  const body = errorBodyDto.safeParse(json);
  const data = body.success ? body.data : {};
  return new ApiError(
    response.status,
    data.errorCode ?? data.code ?? `HTTP_${response.status}`,
    data.message ?? ASSISTANT_STREAM_MESSAGES.GENERIC,
    undefined,
    data.correlationId ?? data.traceId,
  );
}

function errorFromEvent(data: string): ApiError {
  const event = streamErrorEventDto.parse(JSON.parse(data));
  return new ApiError(
    ASSISTANT_STREAM_ERROR_STATUS[event.errorCode] ?? ASSISTANT_STREAM_DEFAULT_ERROR_STATUS,
    event.errorCode,
    event.message,
  );
}

async function readAnswer(
  body: ReadableStream<Uint8Array>,
  opts: StreamAskOptions,
  aborted: () => unknown,
): Promise<Answer> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let answer: Answer | undefined;
  let failure: unknown;
  const onEvent = ({ event, data }: SseEvent) => {
    if (failure) return;
    try {
      if (event === ASSISTANT_STREAM_EVENTS.tool)
        opts.onTool?.(streamToolEventDto.parse(JSON.parse(data)));
      else if (event === ASSISTANT_STREAM_EVENTS.answer) answer = answerDto.parse(JSON.parse(data));
      else if (event === ASSISTANT_STREAM_EVENTS.error) failure = errorFromEvent(data);
    } catch (error: unknown) {
      failure = error;
    }
  };
  const parser = createSseParser(onEvent);
  try {
    for (;;) {
      let read: ReadableStreamReadResult<Uint8Array>;
      try {
        read = await reader.read();
      } catch {
        throw aborted() ?? networkError();
      }
      if (read.done) break;
      parser.push(decoder.decode(read.value, { stream: true }));
      if (failure) throw failure;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  if (!answer)
    throw new ApiError(
      ASSISTANT_STREAM_DEFAULT_ERROR_STATUS,
      ASSISTANT_STREAM_CLIENT_CODES.incomplete,
      ASSISTANT_STREAM_MESSAGES[ASSISTANT_STREAM_CLIENT_CODES.incomplete],
    );
  opts.onText?.(answer.answer);
  return answer;
}

export async function streamAsk(
  conversationId: string,
  text: string,
  opts: StreamAskOptions = {},
): Promise<Answer> {
  const input = askInput.parse({ text });
  const controller = new AbortController();
  const { signal } = opts;
  const forward = () => controller.abort(signal?.reason);
  if (signal?.aborted) throw signal.reason;
  signal?.addEventListener("abort", forward, { once: true });
  // Như axios cho lệnh chạy lâu: chờ tối đa 120 s (BFF cũng cắt ở mốc này và gửi event `error`).
  const timer = setTimeout(() => controller.abort(), LONG_RUNNING_TIMEOUT_MS);
  // Màn huỷ → ném lại lý do của màn; hết giờ / mạng → `ApiError`.
  const aborted = () => (signal?.aborted ? signal.reason : undefined);
  try {
    const headers = new Headers({
      "Content-Type": "application/json",
      Accept: ASSISTANT_STREAM_HTTP.eventStreamType,
    });
    const warehouseId = useAppStore.getState().warehouseId;
    if (warehouseId) headers.set("X-Warehouse-Id", warehouseId);
    let response: Response;
    try {
      response = await fetch(
        `${ASSISTANT_STREAM.base}/${ASSISTANT_API.streamPath(conversationId)}`,
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers,
          body: JSON.stringify(input),
          signal: controller.signal,
        },
      );
    } catch {
      throw aborted() ?? networkError();
    }
    const contentType = response.headers.get("Content-Type")?.toLowerCase() ?? "";
    if (!response.ok || !contentType.startsWith(ASSISTANT_STREAM_HTTP.eventStreamType))
      throw await errorFromResponse(response);
    if (!response.body) throw networkError();
    return await readAnswer(response.body, opts, aborted);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forward);
  }
}
