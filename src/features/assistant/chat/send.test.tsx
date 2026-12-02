import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API } from "@/constants/assistant";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { answerFixture } from "../__fixtures__/contract";
import { answerDto } from "../schemas-chat";
import { useSendQuestion } from "./send";

import type { ReactNode } from "react";
import type { StreamAsk } from "./send";

const CONV = "018f0000-0000-7000-8000-000000000070";
const ANSWER = answerDto.parse(answerFixture);

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const askCount = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.filter(([url]) => url === ASSISTANT_API.messages(CONV)).length;

afterEach(() => vi.restoreAllMocks());

describe("useSendQuestion", () => {
  it("chặn gửi đôi: hai lần gửi liền nhau chỉ một lệnh", async () => {
    let release: (value: { data: unknown }) => void = () => undefined;
    const post = vi.spyOn(api, "post").mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    const { result } = renderHook(() => useSendQuestion({ onConversation: () => undefined }), {
      wrapper,
    });
    let first: Promise<unknown> = Promise.resolve();
    let second: unknown;
    await act(async () => {
      first = result.current.send(CONV, "Câu hỏi");
      second = await result.current.send(CONV, "Câu hỏi");
    });
    expect(second).toBeNull();
    expect(askCount(post)).toBe(1);
    await act(async () => {
      release({ data: answerFixture });
      await first;
    });
    expect(result.current.pending).toBe(false);
  });

  it("câu rỗng hoặc quá 4000 ký tự không gửi", async () => {
    const post = vi.spyOn(api, "post");
    const { result } = renderHook(() => useSendQuestion({ onConversation: () => undefined }), {
      wrapper,
    });
    await act(async () => {
      await result.current.send(CONV, "   ");
      await result.current.send(CONV, "x".repeat(4001));
    });
    expect(post).not.toHaveBeenCalled();
  });

  it("stream được: hiện từng dòng tra, không gọi lệnh hỏi thường, không gửi key kèm stream", async () => {
    const post = vi.spyOn(api, "post");
    let finish: () => void = () => undefined;
    const streamAsk = vi.fn<StreamAsk>(async (_id, _text, { onTool }) => {
      onTool?.({ tool: "getStockLevels", outcome: "OK" });
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      return ANSWER;
    });
    const { result } = renderHook(
      () => useSendQuestion({ streamAsk, onConversation: () => undefined }),
      { wrapper },
    );
    let pending: Promise<unknown> = Promise.resolve();
    await act(async () => {
      pending = result.current.send(CONV, "Còn bao nhiêu CUP-A?");
    });
    expect(result.current.pending).toBe(true);
    expect(result.current.tools.map((t) => t.tool)).toEqual(["getStockLevels"]);
    let answer: unknown;
    await act(async () => {
      finish();
      answer = await pending;
    });
    expect(answer).toEqual(ANSWER);
    expect(streamAsk).toHaveBeenCalledWith(CONV, "Còn bao nhiêu CUP-A?", expect.any(Object));
    expect(askCount(post)).toBe(0);
  });

  it.each([
    ["mất mạng", new ApiError(0, "NETWORK_ERROR", "network")],
    ["stream đứt trước câu trả lời", new ApiError(502, "ASSISTANT_STREAM_INCOMPLETE", "cut")],
    ["502 của BFF", new ApiError(502, "BACKEND_UNAVAILABLE", "down")],
    ["event quá 4 MiB", new ApiError(502, "ASSISTANT_STREAM_TOO_LARGE", "big")],
    ["404 (route stream không có)", new ApiError(404, "NOT_FOUND", "none")],
    ["event sai hình", Object.assign(new Error("bad"), { name: "ZodError" })],
  ])("stream lỗi (%s) → quay về lệnh hỏi thường (có Idempotency-Key)", async (_name, failure) => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: answerFixture });
    const streamAsk = vi.fn<StreamAsk>(async () => {
      throw failure;
    });
    const { result } = renderHook(
      () => useSendQuestion({ streamAsk, onConversation: () => undefined }),
      { wrapper },
    );
    await act(async () => {
      await result.current.send(CONV, "Còn bao nhiêu CUP-A?");
    });
    expect(askCount(post)).toBe(1);
    expect(post.mock.calls[0][2]).toMatchObject({
      headers: { "Idempotency-Key": expect.any(String) },
    });
    expect(result.current.error).toBeNull();
  });

  it.each([
    ["409 ASSISTANT_BUSY", new ApiError(409, "ASSISTANT_BUSY", "busy")],
    ["429 ASSISTANT_DAILY_LIMIT", new ApiError(429, "ASSISTANT_DAILY_LIMIT", "limit")],
    ["429 RATE_LIMITED", new ApiError(429, "RATE_LIMITED", "slow")],
    ["429 ASSISTANT_QUOTA_EXHAUSTED", new ApiError(429, "ASSISTANT_QUOTA_EXHAUSTED", "quota")],
    ["503 ASSISTANT_DISABLED", new ApiError(503, "ASSISTANT_DISABLED", "off")],
    ["503 ASSISTANT_MISCONFIGURED", new ApiError(503, "ASSISTANT_MISCONFIGURED", "bad")],
    ["400 khác", new ApiError(400, "VALIDATION_FAILED", "bad")],
    ["BFF cắt vì lộ token", new ApiError(502, "UNSAFE_UPSTREAM_RESPONSE", "unsafe")],
  ])("stream lỗi rõ ràng (%s) → không hỏi lại, báo lỗi", async (_name, failure) => {
    const post = vi.spyOn(api, "post");
    const streamAsk = vi.fn<StreamAsk>(async () => {
      throw failure;
    });
    const { result } = renderHook(
      () => useSendQuestion({ streamAsk, onConversation: () => undefined }),
      { wrapper },
    );
    await act(async () => {
      await result.current.send(CONV, "Còn bao nhiêu CUP-A?");
    });
    expect(askCount(post)).toBe(0);
    expect(result.current.error).toBe(failure);
  });

  it("chưa có hội thoại → mở hội thoại mới rồi hỏi", async () => {
    const onConversation = vi.fn();
    const post = vi.spyOn(api, "post").mockImplementation(async (url: string) =>
      url === ASSISTANT_API.conversations
        ? {
            data: {
              id: CONV,
              messageCount: 0,
              createdAt: "2026-12-02T02:00:00Z",
            },
          }
        : { data: answerFixture },
    );
    const { result } = renderHook(() => useSendQuestion({ onConversation }), { wrapper });
    await act(async () => {
      await result.current.send(null, "Câu đầu");
    });
    expect(onConversation).toHaveBeenCalledWith(CONV);
    expect(askCount(post)).toBe(1);
  });

  it("người dùng tự huỷ (AbortError) → không hỏi lại, không báo lỗi", async () => {
    const post = vi.spyOn(api, "post");
    const streamAsk = vi.fn<StreamAsk>(async () => {
      throw new DOMException("aborted", "AbortError");
    });
    const { result } = renderHook(
      () => useSendQuestion({ streamAsk, onConversation: () => undefined }),
      { wrapper },
    );
    await act(async () => {
      await result.current.send(CONV, "Còn bao nhiêu CUP-A?");
    });
    expect(askCount(post)).toBe(0);
    expect(result.current.error).toBeNull();
    expect(result.current.pending).toBe(false);
  });

  it("cancel() huỷ stream đang chạy qua signal", async () => {
    let seen: AbortSignal | undefined;
    const streamAsk = vi.fn<StreamAsk>(
      (_id, _text, { signal }) =>
        new Promise((_resolve, reject) => {
          seen = signal;
          signal?.addEventListener("abort", () => reject(signal.reason));
        }),
    );
    const { result } = renderHook(
      () => useSendQuestion({ streamAsk, onConversation: () => undefined }),
      { wrapper },
    );
    let pending: Promise<unknown> = Promise.resolve();
    await act(async () => {
      pending = result.current.send(CONV, "Còn bao nhiêu CUP-A?");
    });
    await act(async () => {
      result.current.cancel();
      await pending;
    });
    expect(seen?.aborted).toBe(true);
    expect(result.current.error).toBeNull();
  });
});
