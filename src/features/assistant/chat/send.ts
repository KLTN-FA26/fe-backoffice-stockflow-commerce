"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";

import { invalidateAfterAnswer, useAskQuestion, useStartConversation } from "../mutations";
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

/** Một lượt đã có câu trả lời, giữ ở khung chat tới khi lịch sử (BE) có `answer.messageId`. */
export interface AnsweredTurn {
  conversationId: string;
  question: string;
  answer: Answer;
}

const ABORT_ERROR = "AbortError";

const IDLE: SendState = { pending: false, question: null, tools: [], partial: "", error: null };

/**
 * MỘT điểm gửi câu hỏi của khung chat. Có `streamAsk` → thử stream trước (dòng "Đang tra …" theo event `tool`); stream
 * lỗi mạng / đứt / 5xx BFF / 404 / sai hình → quay về `POST …/messages` (`useAskQuestion`, xem `stream-fallback.ts`).
 * Chữ đã nhận một phần (`partial`) bị xoá khi quay về: câu trả lời đầy đủ của lệnh thường THAY nó, không nhân đôi.
 * Lượt xong được giữ trong `turns` (mock: lịch sử nằm ở trình duyệt, không có câu trả lời của route stream mock).
 * Hỏi thường gửi `Idempotency-Key` theo `createIdempotencyAttempt`:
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
  const [turns, setTurns] = useState<readonly AnsweredTurn[]>([]);
  /** Stream đang chạy: huỷ khi đóng drawer (`cancel`) hoặc khi khung chat unmount. */
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function viaStream(stream: StreamAsk, conversationId: string, text: string) {
    const current = new AbortController();
    controller.current = current;
    try {
      const answer = await stream(conversationId, text, {
        signal: current.signal,
        onTool: (event) => setState((s) => ({ ...s, tools: [...s.tools, event] })),
        onText: (full) => setState((s) => ({ ...s, partial: full })),
      });
      // Stream đi ngoài `useAskQuestion` → làm mới đúng như factory của nó
      await invalidateAfterAnswer(queryClient);
      return answer;
    } finally {
      if (controller.current === current) controller.current = null;
    }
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
      setTurns((current) => [...current, { conversationId: id, question: text, answer }]);
      setState(IDLE);
      return answer;
    } catch (error: unknown) {
      // Người dùng tự huỷ (đóng drawer): không phải lỗi để báo
      const cancelled =
        typeof error === "object" &&
        error !== null &&
        "name" in error &&
        error.name === ABORT_ERROR;
      setState(cancelled ? IDLE : { ...IDLE, question: text, error });
      return null;
    } finally {
      inFlight.current = false;
      // Lượt đã hỏi hôm nay (`askedToday`) đổi sau mỗi lần hỏi, kể cả khi hết lượt
      void queryClient.invalidateQueries({ queryKey: assistantKeys.capabilities() });
    }
  }

  return {
    ...state,
    turns,
    send,
    clearError: () => setState(IDLE),
    /** Huỷ stream đang chạy (đóng drawer). Lệnh hỏi thường đã gửi thì không huỷ được. */
    cancel: () => controller.current?.abort(),
  };
}
