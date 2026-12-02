// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AUTH_COOKIE_NAME, LONG_RUNNING_TIMEOUT_MS } from "@/constants/auth";

import { answerDto } from "@/features/assistant/schemas-chat";

import { assistantStreamHandler } from "./assistant-stream";

const flags = vi.hoisted(() => ({ ui: true, mock: false }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/config", () => ({
  get IS_MOCK() {
    return flags.mock;
  },
  get IS_ASSISTANT_UI() {
    return flags.ui;
  },
}));

const credential = "server-session-fixture";
const origin = "https://backoffice.example.com";
const conversationId = "0b5c3f7e-8a51-4c0e-9d2a-3f1e6b7c8d90";
const paths = ["assistant", "conversations", conversationId, "messages", "stream"];
const question = JSON.stringify({ text: "Kho HCM còn bao nhiêu?" });
const fetchMock = vi.fn<typeof fetch>();

function request(
  method = "POST",
  extra: Record<string, string> = {},
  body: string | null = question,
) {
  return new NextRequest(`${origin}/api/assistant-stream/${paths.join("/")}`, {
    method,
    headers: {
      Origin: origin,
      Cookie: `${AUTH_COOKIE_NAME}=${credential}`,
      "Content-Type": "application/json",
      ...extra,
    },
    body: ["GET", "HEAD"].includes(method) ? null : body,
  });
}
interface Upstream {
  response: Response;
  cancelled: () => boolean;
  fail: (reason: unknown) => void;
}
/** BE SSE trả theo từng chunk đã cho; giữ stream mở khi `open`, để test ngắt / hết giờ. */
function sse(chunks: string[], open = false): Upstream {
  const encoder = new TextEncoder();
  let cancelled = false;
  let controllerRef: ReadableStreamDefaultController<Uint8Array> | undefined;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controllerRef = controller;
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      if (!open) controller.close();
    },
    cancel() {
      cancelled = true;
    },
  });
  return {
    response: new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } }),
    cancelled: () => cancelled,
    fail: (reason) => controllerRef?.error(reason),
  };
}
const event = (name: string, data: unknown) => `event:${name}\ndata:${JSON.stringify(data)}\n\n`;
const toolEvent = event("tool", { tool: "stock_on_hand", outcome: "OK" });
const answerEvent = event("answer", { messageId: "m-1", answer: "Kho HCM còn 10." });
const errorOf = (code: string) =>
  event("error", { errorCode: code, message: "Không thể hoàn tất yêu cầu." });
const forwardedInit = () => {
  const init = fetchMock.mock.calls[0]?.[1];
  if (!init) throw new Error("fetch was not called");
  return init;
};

beforeEach(() => {
  flags.ui = true;
  flags.mock = false;
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("API_URL", "http://backend.example.com/api/v1");
  vi.stubEnv("APP_ORIGIN", "");
  fetchMock.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("assistantStreamHandler — chuyển stream", () => {
  it("chuyển nguyên event tool rồi answer, header SSE không nén, gọi đúng BE", async () => {
    fetchMock.mockResolvedValueOnce(sse([toolEvent, answerEvent]).response);
    const response = await assistantStreamHandler(
      request("POST", { "X-Warehouse-Id": "WH-HCM", "Idempotency-Key": "retry-1" }),
      paths,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/event-stream; charset=utf-8");
    expect(response.headers.get("Cache-Control")).toBe("no-cache, no-transform");
    expect(response.headers.get("Content-Encoding")).toBeNull();
    expect(await response.text()).toBe(toolEvent + answerEvent);

    expect(fetchMock.mock.calls[0]?.[0].toString()).toBe(
      `http://backend.example.com/api/v1/assistant/conversations/${conversationId}/messages/stream`,
    );
    const init = forwardedInit();
    const headers = new Headers(init.headers);
    expect(init.method).toBe("POST");
    expect(init.redirect).toBe("manual");
    expect(init.cache).toBe("no-store");
    expect(headers.get("Authorization")).toBe(`Bearer ${credential}`);
    expect(headers.get("Accept")).toBe("text/event-stream, application/json");
    expect(headers.get("Accept-Language")).toBe("vi");
    expect(headers.get("X-Warehouse-Id")).toBe("WH-HCM");
    // BE trả 400 nếu nhận Idempotency-Key trên stream.
    expect(headers.has("Idempotency-Key")).toBe(false);
    expect(headers.has("Cookie")).toBe(false);
    expect(new TextDecoder().decode(init.body as Uint8Array)).toBe(question);
  });

  it("chờ BE tối đa 120 s (LONG_RUNNING_TIMEOUT_MS), không phải 15 s", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockResolvedValueOnce(sse([answerEvent]).response);
    await (await assistantStreamHandler(request(), paths)).text();
    expect(timeout).toHaveBeenCalledWith(LONG_RUNNING_TIMEOUT_MS);
  });

  it("chuẩn hoá CRLF, kể cả \\r\\n bị cắt giữa hai chunk, không tạo event giả", async () => {
    fetchMock.mockResolvedValueOnce(
      sse(["event:tool\r", '\ndata:{"tool":"t","outcome":"OK"}\r\n\r', "\n"]).response,
    );
    const response = await assistantStreamHandler(request(), paths);
    expect(await response.text()).toBe('event:tool\ndata:{"tool":"t","outcome":"OK"}\n\n');
  });
});

describe("assistantStreamHandler — quét token rò trên từng event", () => {
  const unsafe = errorOf("UNSAFE_UPSTREAM_RESPONSE");

  it("token trong một event: giữ event trước, cắt stream, gửi event error, huỷ BE", async () => {
    const upstream = sse(
      [toolEvent, event("answer", { answer: `lộ ${credential}` }), answerEvent],
      true,
    );
    fetchMock.mockResolvedValueOnce(upstream.response);
    const text = await (await assistantStreamHandler(request(), paths)).text();
    expect(text).toBe(toolEvent + unsafe);
    expect(text).not.toContain(credential);
    expect(upstream.cancelled()).toBe(true);
    expect(forwardedInit().signal?.aborted).toBe(true);
  });

  it("token vắt qua hai chunk vẫn bị bắt", async () => {
    const half = credential.length / 2;
    fetchMock.mockResolvedValueOnce(
      sse([
        toolEvent + `event:answer\ndata:{"answer":"${credential.slice(0, half)}`,
        `${credential.slice(half)}"}\n\n`,
      ]).response,
    );
    const text = await (await assistantStreamHandler(request(), paths)).text();
    expect(text).toBe(toolEvent + unsafe);
    expect(text).not.toContain(credential.slice(half));
  });

  it("token viết thoát \\uXXXX trong JSON và khoá accessToken cũng bị chặn", async () => {
    const escaped = `\\u${credential.charCodeAt(0).toString(16).padStart(4, "0")}${credential.slice(1)}`;
    fetchMock
      .mockResolvedValueOnce(sse([`event:answer\ndata:{"answer":"${escaped}"}\n\n`]).response)
      .mockResolvedValueOnce(sse([event("answer", { accessToken: "x" })]).response);
    expect(await (await assistantStreamHandler(request(), paths)).text()).toBe(unsafe);
    expect(await (await assistantStreamHandler(request(), paths)).text()).toBe(unsafe);
  });

  it("token trong data không phải JSON, hoặc trong event chưa trọn → cắt ngay", async () => {
    fetchMock
      .mockResolvedValueOnce(sse([toolEvent, `event:x\ndata:lộ ${credential}\n\n`]).response)
      .mockResolvedValueOnce(
        sse([toolEvent, `event:answer\ndata:{"a":"${credential}`], true).response,
      );
    expect(await (await assistantStreamHandler(request(), paths)).text()).toBe(toolEvent + unsafe);
    expect(await (await assistantStreamHandler(request(), paths)).text()).toBe(toolEvent + unsafe);
  });

  it("phần chưa thành event quá giới hạn → cắt stream bằng mã riêng (không phải lộ token)", async () => {
    fetchMock.mockResolvedValueOnce(
      sse([`data:${"x".repeat(4 * 1024 * 1024 + 1)}`], true).response,
    );
    expect(await (await assistantStreamHandler(request(), paths)).text()).toBe(
      errorOf("ASSISTANT_STREAM_TOO_LARGE"),
    );
  });
});

describe("assistantStreamHandler — hết giờ, BE lỗi, client ngắt", () => {
  const unavailable = errorOf("BACKEND_UNAVAILABLE");

  it("hết thời gian chờ giữa chừng → event error rồi đóng", async () => {
    const clock = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(clock.signal);
    const upstream = sse([toolEvent], true);
    fetchMock.mockImplementationOnce(async (_url, init) => {
      init?.signal?.addEventListener("abort", () => upstream.fail(init.signal?.reason));
      return upstream.response;
    });
    const response = await assistantStreamHandler(request(), paths);
    const reader = response.body?.getReader();
    const first = await reader?.read();
    expect(new TextDecoder().decode(first?.value)).toBe(toolEvent);
    clock.abort(new DOMException("timeout", "TimeoutError"));
    const rest = await reader?.read();
    expect(new TextDecoder().decode(rest?.value)).toBe(unavailable);
    expect((await reader?.read())?.done).toBe(true);
  });

  it("BE ngắt giữa chừng → event error", async () => {
    const upstream = sse([toolEvent], true);
    fetchMock.mockResolvedValueOnce(upstream.response);
    const response = await assistantStreamHandler(request(), paths);
    setTimeout(() => upstream.fail(new Error("reset")), 0);
    expect(await response.text()).toBe(toolEvent + unavailable);
  });

  it("hết giờ trước khi BE trả header → 502 BACKEND_UNAVAILABLE", async () => {
    fetchMock.mockRejectedValueOnce(new DOMException("timeout", "TimeoutError"));
    const response = await assistantStreamHandler(request(), paths);
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ code: "BACKEND_UNAVAILABLE" });
  });

  it("trình duyệt ngắt (huỷ stream) → huỷ request lên BE", async () => {
    const upstream = sse([toolEvent], true);
    fetchMock.mockResolvedValueOnce(upstream.response);
    const response = await assistantStreamHandler(request(), paths);
    const reader = response.body?.getReader();
    await reader?.read();
    await reader?.cancel();
    expect(forwardedInit().signal?.aborted).toBe(true);
    expect(upstream.cancelled()).toBe(true);
  });
});

describe("assistantStreamHandler — trình duyệt ngắt request", () => {
  it("request.signal bị huỷ → tín hiệu của lệnh lên BE cũng bị huỷ", async () => {
    const browser = new AbortController();
    const aborting = new NextRequest(`${origin}/api/assistant-stream/${paths.join("/")}`, {
      method: "POST",
      headers: {
        Origin: origin,
        Cookie: `${AUTH_COOKIE_NAME}=${credential}`,
        "Content-Type": "application/json",
      },
      body: question,
      signal: browser.signal,
    });
    fetchMock.mockResolvedValueOnce(sse([toolEvent], true).response);
    await assistantStreamHandler(aborting, paths);
    expect(forwardedInit().signal?.aborted).toBe(false);
    browser.abort();
    expect(forwardedInit().signal?.aborted).toBe(true);
  });
});

describe("assistantStreamHandler — chế độ mock (USE_MOCK)", () => {
  it("trả SSE mock: event tool rồi answer đúng hình answerDto, không gọi mạng", async () => {
    flags.mock = true;
    const response = await assistantStreamHandler(request(), paths);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/event-stream; charset=utf-8");
    const text = await response.text();
    const events = text
      .trim()
      .split(/\n\n/)
      .map((block) => ({
        name: /^event:(.*)$/m.exec(block)?.[1],
        data: JSON.parse(/^data:(.*)$/m.exec(block)?.[1] ?? "null") as unknown,
      }));
    expect(events.map((e) => e.name)).toEqual(["tool", "answer"]);
    expect(answerDto.safeParse(events[1]?.data).success).toBe(true);
    expect(JSON.stringify(events[1]?.data)).toContain("Kho HCM còn bao nhiêu?");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("mock vẫn giữ kiểm tra: thiếu phiên → 401, sai origin → 403", async () => {
    flags.mock = true;
    expect((await assistantStreamHandler(request("POST", { Cookie: "" }), paths)).status).toBe(401);
    expect(
      (await assistantStreamHandler(request("POST", { Origin: "https://evil.example.com" }), paths))
        .status,
    ).toBe(403);
  });
});

describe("assistantStreamHandler — từ chối trước khi gọi BE", () => {
  it("Origin khác hoặc thiếu Origin → 403 CSRF_REJECTED, không gọi BE", async () => {
    const refusedHeaders: Record<string, string>[] = [
      { Origin: "https://evil.example.com" },
      { "Sec-Fetch-Site": "cross-site" },
    ];
    for (const extra of refusedHeaders) {
      const response = await assistantStreamHandler(request("POST", extra), paths);
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ code: "CSRF_REJECTED" });
    }
    const noOrigin = new NextRequest(`${origin}/api/assistant-stream/x`, {
      method: "POST",
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${credential}` },
      body: question,
    });
    expect((await assistantStreamHandler(noOrigin, paths)).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [["assistant", "conversations", conversationId, "messages"]],
    [["orders"]],
    [["assistant", "conversations", "not-a-uuid-at-all-but-36-characters", "messages", "stream"]],
    // 36 ký tự hex + gạch nhưng sai nhóm 8-4-4-4-12
    [["assistant", "conversations", "0b5c3f7e8a51-4c0e-9d2a-3f1e-6b7c8d90", "messages", "stream"]],
    [["assistant/conversations", conversationId, "messages", "stream"]],
    [["assistant", "conversations", conversationId, "messages", "stream", ".."]],
    [["identity", "auth", "login"]],
    [[]],
  ])("đường dẫn lạ %j → 400 INVALID_BACKEND_PATH", async (bad) => {
    const response = await assistantStreamHandler(request(), bad);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "INVALID_BACKEND_PATH" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["GET", "PUT", "PATCH", "DELETE"])("method %s → 405, Allow: POST", async (method) => {
    const response = await assistantStreamHandler(request(method), paths);
    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("POST");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cờ trợ lý tắt → 404, không gọi BE", async () => {
    flags.ui = false;
    const response = await assistantStreamHandler(request(), paths);
    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("không có phiên → 401 và xoá cookie", async () => {
    const response = await assistantStreamHandler(request("POST", { Cookie: "" }), paths);
    expect(response.status).toBe(401);
    expect(response.cookies.get(AUTH_COOKIE_NAME)).toMatchObject({ value: "", maxAge: 0 });
  });

  it("body quá 32 KiB → 413", async () => {
    const response = await assistantStreamHandler(
      request("POST", {}, JSON.stringify({ text: "x".repeat(33 * 1024) })),
      paths,
    );
    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("assistantStreamHandler — JSON từ chối trước khi stream bắt đầu", () => {
  it.each([
    [409, "ASSISTANT_BUSY"],
    [429, "ASSISTANT_DAILY_LIMIT"],
    [503, "ASSISTANT_DISABLED"],
    [400, "VALIDATION_FAILED"],
  ])("%i %s chuyển nguyên status + body", async (status, errorCode) => {
    const body = { success: false, errorCode, message: "Thông báo của BE", correlationId: "c-1" };
    fetchMock.mockResolvedValueOnce(Response.json(body, { status }));
    const response = await assistantStreamHandler(request(), paths);
    expect(response.status).toBe(status);
    expect(response.headers.get("Content-Type")).toContain("application/json");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(body);
  });

  it("JSON mang token → 502 UNSAFE_UPSTREAM_RESPONSE; 401 → xoá cookie", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ message: credential }, { status: 409 }))
      .mockResolvedValueOnce(Response.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 }));
    const leaked = await assistantStreamHandler(request(), paths);
    expect(leaked.status).toBe(502);
    expect(await leaked.json()).toMatchObject({ code: "UNSAFE_UPSTREAM_RESPONSE" });
    const expired = await assistantStreamHandler(request(), paths);
    expect(expired.status).toBe(401);
    expect(expired.cookies.get(AUTH_COOKIE_NAME)).toMatchObject({ value: "", maxAge: 0 });
  });
});
