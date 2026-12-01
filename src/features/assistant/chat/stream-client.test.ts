// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";

import { answerFixture } from "../__fixtures__/contract";
import { createSseParser } from "./sse-parser";
import { streamAsk } from "./stream-client";

import type { SseEvent } from "./sse-parser";

const store = vi.hoisted(() => ({ warehouseId: "WH-HCM" as string | null }));
vi.mock("@/lib/store/use-app-store", () => ({
  useAppStore: { getState: () => ({ warehouseId: store.warehouseId }) },
}));

const conversationId = "0b5c3f7e-8a51-4c0e-9d2a-3f1e6b7c8d90";
const fetchMock = vi.fn<typeof fetch>();
const event = (name: string, data: unknown) => `event:${name}\ndata:${JSON.stringify(data)}\n\n`;
const toolCall = { tool: "stock_on_hand", outcome: "OK" };

/** Stream byte theo từng mảnh; chuỗi được mã hoá trước rồi cắt theo `cuts` (vị trí byte) để cắt được giữa ký tự UTF-8. */
function sseResponse(text: string, cuts: number[] = []): Response {
  const bytes = new TextEncoder().encode(text);
  const edges = [0, ...cuts, bytes.length];
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < edges.length - 1; i += 1)
        controller.enqueue(bytes.slice(edges[i], edges[i + 1]));
      controller.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/event-stream; charset=utf-8" } });
}

beforeEach(() => {
  store.warehouseId = "WH-HCM";
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("streamAsk", () => {
  it("tool → answer: gọi onTool theo thứ tự, onText một lần với toàn văn, trả Answer", async () => {
    fetchMock.mockResolvedValueOnce(
      sseResponse(
        event("tool", toolCall) +
          event("tool", { ...toolCall, outcome: "DENIED" }) +
          event("answer", answerFixture),
      ),
    );
    const onTool = vi.fn();
    const onText = vi.fn();
    const answer = await streamAsk(conversationId, "Kho HCM còn bao nhiêu?", { onTool, onText });
    expect(answer).toMatchObject({
      messageId: answerFixture.messageId,
      answer: answerFixture.answer,
    });
    expect(onTool.mock.calls).toEqual([[toolCall], [{ ...toolCall, outcome: "DENIED" }]]);
    expect(onText).toHaveBeenCalledTimes(1);
    expect(onText).toHaveBeenCalledWith(answerFixture.answer);
  });

  it("POST cùng origin tới route BFF, không gửi Idempotency-Key", async () => {
    fetchMock.mockResolvedValueOnce(sseResponse(event("answer", answerFixture)));
    await streamAsk(conversationId, "  Hỏi  ");
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(
      `/api/assistant-stream/assistant/conversations/${conversationId}/messages/stream`,
    );
    expect(init).toMatchObject({ method: "POST", credentials: "same-origin" });
    const headers = new Headers(init?.headers);
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("X-Warehouse-Id")).toBe("WH-HCM");
    expect(headers.has("Idempotency-Key")).toBe(false);
    expect(init?.body).toBe(JSON.stringify({ text: "Hỏi" }));
  });

  it("chunk cắt giữa dòng, giữa \\r\\n và giữa ký tự UTF-8 vẫn ra đúng event", async () => {
    const text = `event:tool\r\ndata:${JSON.stringify(toolCall)}\r\n\r\n${event("answer", answerFixture)}`;
    const bytes = new TextEncoder().encode(text);
    const vietnamese = bytes.findIndex((byte) => byte >= 0x80);
    fetchMock.mockResolvedValueOnce(
      sseResponse(text, [3, 11, 12, 30, vietnamese + 1, bytes.length - 1]),
    );
    const onTool = vi.fn();
    const answer = await streamAsk(conversationId, "Hỏi", { onTool });
    expect(onTool).toHaveBeenCalledWith(toolCall);
    expect(answer.answer).toBe(answerFixture.answer);
  });

  it("event error → ApiError mang mã BE và status như lệnh hỏi thường", async () => {
    fetchMock.mockResolvedValueOnce(
      sseResponse(
        event("tool", toolCall) +
          event("error", { errorCode: "ASSISTANT_UNAVAILABLE", message: "Tạm lỗi" }),
      ),
    );
    const error = await streamAsk(conversationId, "Hỏi").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 503, code: "ASSISTANT_UNAVAILABLE", message: "Tạm lỗi" });
  });

  it("event error của BFF (token rò) → ApiError 502", async () => {
    fetchMock.mockResolvedValueOnce(
      sseResponse(event("error", { errorCode: "UNSAFE_UPSTREAM_RESPONSE", message: "x" })),
    );
    await expect(streamAsk(conversationId, "Hỏi")).rejects.toMatchObject({
      status: 502,
      code: "UNSAFE_UPSTREAM_RESPONSE",
    });
  });

  it.each([
    [
      409,
      { success: false, errorCode: "ASSISTANT_BUSY", message: "Đang bận", correlationId: "c-1" },
      "ASSISTANT_BUSY",
    ],
    [403, { code: "CSRF_REJECTED", message: "Không thể hoàn tất yêu cầu." }, "CSRF_REJECTED"],
    [502, "not json", "HTTP_502"],
  ])("JSON từ chối %i → ApiError", async (status, body, code) => {
    fetchMock.mockResolvedValueOnce(
      typeof body === "string" ? new Response(body, { status }) : Response.json(body, { status }),
    );
    const error = await streamAsk(conversationId, "Hỏi").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status, code });
  });

  it("stream đóng trước answer → ApiError ASSISTANT_STREAM_INCOMPLETE", async () => {
    fetchMock.mockResolvedValueOnce(sseResponse(event("tool", toolCall)));
    await expect(streamAsk(conversationId, "Hỏi")).rejects.toMatchObject({
      code: "ASSISTANT_STREAM_INCOMPLETE",
    });
  });

  it("answer sai hình → lỗi parse (không trả dữ liệu chưa kiểm)", async () => {
    fetchMock.mockResolvedValueOnce(sseResponse(event("answer", { answer: 1 })));
    await expect(streamAsk(conversationId, "Hỏi")).rejects.toMatchObject({ name: "ZodError" });
  });

  it("mạng lỗi → ApiError NETWORK_ERROR", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(streamAsk(conversationId, "Hỏi")).rejects.toMatchObject({
      status: 0,
      code: "NETWORK_ERROR",
    });
  });

  it("màn huỷ → ném lại lý do của màn, không phải ApiError", async () => {
    const controller = new AbortController();
    const reason = new DOMException("stopped", "AbortError");
    fetchMock.mockImplementationOnce(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );
    const pending = streamAsk(conversationId, "Hỏi", { signal: controller.signal });
    controller.abort(reason);
    await expect(pending).rejects.toBe(reason);
  });

  it("câu hỏi rỗng bị chặn trước khi gọi mạng", async () => {
    await expect(streamAsk(conversationId, "   ")).rejects.toMatchObject({ name: "ZodError" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("createSseParser", () => {
  it("bỏ chú thích / id / retry, nối nhiều dòng data, event mặc định là message", () => {
    const events: SseEvent[] = [];
    const parser = createSseParser((e) => events.push(e));
    parser.push(
      ": keep-alive\n\nid: 1\nretry: 10\ndata: a\ndata:b\n\nevent: tool\n\nevent:x\ndata:",
    );
    parser.push("1\r\r");
    expect(events).toEqual([
      { event: "message", data: "a\nb" },
      { event: "x", data: "1" },
    ]);
  });
});
