"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Loader2 } from "lucide-react";

import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import type { SendState } from "../send";

const L = ASSISTANT_CHAT_LABELS;
/** Mode A: 120–180 ms, fade nhỏ. */
const FADE_MS = 0.15;

/**
 * Lượt đang gửi: câu vừa hỏi (chưa có trong lịch sử), từng dòng "Đang tra …" theo event `tool` của stream, chữ hiện dần
 * nếu bộ đọc stream có, và dòng "Trợ lý đang trả lời…". Tôn trọng `prefers-reduced-motion`.
 */
export function PendingTurn({ sending }: { sending: SendState }) {
  const reduce = useReducedMotion();
  if (!sending.pending || !sending.question) return null;
  const fade = reduce
    ? {}
    : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: FADE_MS } };
  return (
    <>
      <motion.li {...fade} className="flex justify-end">
        <p className="bg-bg-muted text-ink-primary max-w-[85%] rounded-(--card-radius) px-3 py-2 text-[0.8125rem] whitespace-pre-wrap">
          <span className="sr-only">{L.you}: </span>
          {sending.question}
        </p>
      </motion.li>
      <motion.li {...fade} className="space-y-1" aria-live="polite">
        {sending.tools.map((event, index) => (
          <p
            key={`${event.tool}-${index}`}
            className="text-ink-tertiary font-[family-name:var(--font-mono)] text-[0.6875rem]"
          >
            {L.lookingUp(event.tool)}
          </p>
        ))}
        {sending.partial && (
          <p className="text-ink-primary text-[0.8125rem] whitespace-pre-wrap">{sending.partial}</p>
        )}
        <p className="text-ink-secondary flex items-center gap-1.5 text-[0.75rem]">
          <Loader2 className="text-dot-info size-3.5 animate-spin" aria-hidden="true" />
          {L.thinking}
        </p>
      </motion.li>
    </>
  );
}
