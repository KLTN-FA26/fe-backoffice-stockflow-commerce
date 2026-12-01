"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";

import { useAskQuestion, useStartConversation } from "../mutations";
import { assistantKeys } from "../queries";
import { askInput } from "../schemas-chat";
import { shouldFallBackToAsk } from "./stream-fallback";

import type { Answer, ToolCall } from "../types";

/**
 * Điểm cắm của bộ đọc stream (`chat/stream-client.ts`, phần stream của FE-A): `streamAsk(conversationId, text, opts)`.
 * KHÔNG gửi `Idempotency-Key` kèm stream (BE trả 400). BE không gửi chữ từng mảnh: `onText` được gọi một lần với toàn
 * văn; trong lúc chờ chỉ có event `tool` → dòng "Đang tra …". Lỗi → `shouldFallBackToAsk` quyết có hỏi thường lại không.
 */
export type StreamAsk = (
  conversationId: string,
  text: string,
  options: {
    onTool?: (event: ToolCall) => void;
    onText?: (full: string) => void;
    signal?: AbortSignal;
  },
) => Promise<Answer>;

export interface SendState {
  pending: boolean;
  /** Câu đang gửi (hiện ngay trong khung, trước khi lịch sử tải lại). */
  question: string | null;
  tools: readonly ToolCall[];
  partial: string;
  error: unknown;
}

const IDLE: SendState = { pending: false, question: null, tools: [], partial: "", error: null };

/**
 * MỘT điểm gửi câu hỏi của khung chat. Có `streamAsk` → thử stream trước (dòng "Đang tra …" theo event `tool`); stream
 * lỗi mạng / đứt / 5xx BFF / 404 / sai hình → quay về `POST …/messages` (`useAskQuestion`, xem `stream-fallback.ts`). Hỏi thường gửi `Idempotency-Key` theo `createIdempotencyAttempt`:
 * bấm lại sau lỗi bị nhả (503 / mất mạng / 409 / 429) dùng lại key; xong hoặc lỗi đã chốt → key mới. Chặn gửi đôi bằng
 * cờ trong ref (không chờ re-render). Chưa có hội thoại → mở hội thoại mới trước.
 */
export function useSendQuestion({
  streamAsk,
  onConversation,
}: {
  streamAsk?: StreamAsk;
  /** Hội thoại vừa mở cho câu hỏi đầu tiên. */
  onConversation: (conversationId: string) => void;
}) {
  const queryClient = useQueryClient();
  const ask = useAskQuestion();
  const start = useStartConversation();
  const attempt = useRef(createIdempotencyAttempt());
  const inFlight = useRef(false);
  const [state, setState] = useState<SendState>(IDLE);

  async function viaStream(stream: StreamAsk, conversationId: string, text: string) {
    const controller = new AbortController();
    const answer = await stream(conversationId, text, {
      signal: controller.signal,
      onTool: (event) => setState((s) => ({ ...s, tools: [...s.tools, event] })),
      onText: (full) => setState((s) => ({ ...s, partial: full })),
    });
    // Stream đi ngoài `useAskQuestion` → tự làm mới lịch sử + danh sách như factory của nó
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: assistantKeys.transcripts() }),
      queryClient.invalidateQueries({ queryKey: assistantKeys.conversations() }),
    ]);
    return answer;
  }

  async function viaAsk(conversationId: string, text: string) {
    const idempotencyKey = attempt.current.keyFor({ conversationId, text });
    try {
      const answer = await ask.mutateAsync({ conversationId, input: { text }, idempotencyKey });
      attempt.current.reset();
      return answer;
    } catch (error: unknown) {
      if (error instanceof ApiError) attempt.current.settle(error);
      else attempt.current.reset();
      throw error;
    }
  }

  async function send(conversationId: string | null, raw: string): Promise<Answer | null> {
    const parsed = askInput.safeParse({ text: raw });
    if (inFlight.current || !parsed.success) return null;
    inFlight.current = true;
    const { text } = parsed.data;
    setState({ ...IDLE, pending: true, question: text });
    try {
      const id = conversationId ?? (await start.mutateAsync(undefined)).id;
      if (!conversationId) onConversation(id);
      let answer: Answer;
      if (streamAsk) {
        try {
          answer = await viaStream(streamAsk, id, text);
        } catch (error: unknown) {
          if (!shouldFallBackToAsk(error)) throw error;
          setState((s) => ({ ...s, tools: [], partial: "" }));
          answer = await viaAsk(id, text);
        }
      } else {
        answer = await viaAsk(id, text);
      }
      setState(IDLE);
      return answer;
    } catch (error: unknown) {
      setState({ ...IDLE, question: text, error });
      return null;
    } finally {
      inFlight.current = false;
      // Lượt đã hỏi hôm nay (`askedToday`) đổi sau mỗi lần hỏi, kể cả khi hết lượt
      void queryClient.invalidateQueries({ queryKey: assistantKeys.capabilities() });
    }
  }

  return { ...state, send, clearError: () => setState(IDLE) };
}
