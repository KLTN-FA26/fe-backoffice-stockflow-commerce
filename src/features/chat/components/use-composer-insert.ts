"use client";

import { useState } from "react";

import type { ComposerInsertRequest } from "../assistant-slot";

/**
 * Màn hội thoại giữ yêu cầu "Đưa vào ô nhập" (kế hoạch v2 §1b): mỗi lần chèn là một `id` mới (sinh trong thao tác bấm,
 * không trong render), để `Composer` biết đây là lần chèn mới dù chữ trùng lần trước.
 */
export function useInsertRequest() {
  const [request, setRequest] = useState<ComposerInsertRequest | null>(null);
  const insert = (text: string) => setRequest({ id: crypto.randomUUID(), text });
  return { request, insert };
}

/**
 * Phía `Composer`: mỗi `id` mới chèn đúng một lần; cùng `id` (render lại, mount lại với yêu cầu cũ) không gọi lại.
 * Đổi state ngay trong render theo mẫu "điều chỉnh state khi prop đổi" của React — không cần `useEffect` (tránh nháy một
 * khung với chữ cũ). Không truyền `request` → không làm gì: ô soạn y như cũ.
 */
export function useComposerInsert(
  request: ComposerInsertRequest | null | undefined,
  canReply: boolean,
  composer: {
    setMode: (mode: "reply") => void;
    setText: (text: string) => void;
    setClientMessageId: (id: string) => void;
  },
) {
  // Yêu cầu đã có lúc mount coi như đã chèn: mount lại (đổi hội thoại, mất / có lại quyền) không chèn lần nữa
  const [seen, setSeen] = useState<string | null>(request?.id ?? null);
  if (request && request.id !== seen) {
    setSeen(request.id);
    // Như câu trả lời mẫu: sang trả lời khách, thay chữ, tin mới (id yêu cầu là UUID mới). Không được trả lời → bỏ qua
    if (canReply) {
      composer.setMode("reply");
      composer.setText(request.text);
      composer.setClientMessageId(request.id);
    }
  }
}
