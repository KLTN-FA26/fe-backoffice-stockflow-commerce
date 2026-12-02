"use client";

import { useId, useState } from "react";
import { cn } from "cn";
import { Loader2, SendHorizontal } from "lucide-react";

import { ASSISTANT_LIMITS } from "@/constants/assistant";
import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const L = ASSISTANT_CHAT_LABELS.composer;
const MAX = ASSISTANT_LIMITS.questionMax;

/**
 * Ô hỏi trợ lý (AskRequest 1–4000 ký tự). Enter gửi, Shift+Enter xuống dòng. Đang gửi → nút khoá + spinner. Gửi lỗi →
 * giữ nguyên chữ: bấm lại là cùng nội dung, `useSendQuestion` dùng lại `Idempotency-Key`.
 */
export function ChatComposer({
  pending,
  onSend,
}: {
  pending: boolean;
  /** `true` khi đã có câu trả lời → xoá ô. */
  onSend: (text: string) => Promise<boolean>;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const length = text.trim().length;
  const tooLong = length > MAX;
  const canSend = !pending && length > 0 && !tooLong;

  const submit = async () => {
    if (!canSend) return;
    if (await onSend(text)) setText("");
  };

  return (
    <form
      className="space-y-1"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Label htmlFor={id} className="sr-only">
        {L.label}
      </Label>
      <div className="flex items-end gap-2">
        <Textarea
          id={id}
          rows={2}
          value={text}
          placeholder={L.placeholder}
          aria-invalid={tooLong}
          aria-describedby={`${id}-hint`}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void submit();
            }
          }}
          className={cn(FORM_TEXTAREA_CLASS, "max-h-40 min-h-10 flex-1 resize-none")}
        />
        <Button
          type="submit"
          size="sm"
          disabled={!canSend}
          className="h-10 shrink-0 rounded-(--r-md)"
        >
          {pending ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <SendHorizontal className="size-3.5" aria-hidden="true" />
          )}
          {pending ? L.sending : L.send}
        </Button>
      </div>
      <p
        id={`${id}-hint`}
        className={
          tooLong
            ? "text-danger text-[0.6875rem] tabular-nums"
            : "text-ink-secondary text-right text-[0.6875rem] tabular-nums"
        }
      >
        {tooLong ? L.tooLong : L.counter(length, MAX)}
      </p>
    </form>
  );
}
