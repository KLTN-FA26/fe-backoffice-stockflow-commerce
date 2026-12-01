"use client";

import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { formatDateTime } from "@/lib/format/date";

import { Notice } from "@/components/shared/Notice";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { useTranscript } from "../../queries";
import { assistantErrorMessage } from "../../selectors";
import { AnswerBody } from "./AnswerBody";
import { AnswerFeedback } from "./AnswerFeedback";
import { PendingTurn } from "./PendingTurn";

import type { SendState } from "../send";

const L = ASSISTANT_CHAT_LABELS;

/**
 * Lịch sử một hội thoại (mảng, không phân trang — BE `GET …/messages`) + lượt đang gửi. Câu của người dùng bên phải,
 * câu trả lời bên trái kèm 👍/👎 khi được hỏi (`canAsk`).
 */
export function ChatThread({
  conversationId,
  enabled,
  canAsk,
  sending,
  onAsk,
}: {
  conversationId: string | null;
  enabled: boolean;
  canAsk: boolean;
  sending: SendState;
  onAsk: (question: string) => void;
}) {
  const transcript = useTranscript(conversationId, enabled);
  if (conversationId && transcript.isPending) {
    return (
      <div role="status" aria-busy="true" aria-label={L.thinking} className="space-y-3">
        <Skeleton className="ml-auto h-8 w-2/3" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }
  if (transcript.isError) {
    return (
      <Notice tone="danger" live>
        {assistantErrorMessage(transcript.error)}{" "}
        <Button
          variant="link"
          size="sm"
          className="h-auto p-0"
          onClick={() => void transcript.refetch()}
        >
          {L.retry}
        </Button>
      </Notice>
    );
  }
  const entries = transcript.data ?? [];
  const suggest = canAsk && !sending.pending ? onAsk : undefined;
  return (
    // Câu trả lời mới được đọc cho trình đọc màn hình (thêm dòng vào danh sách, không đọc lại cả lịch sử)
    <ol
      className="space-y-3"
      aria-label={L.conversations}
      aria-live="polite"
      aria-relevant="additions"
    >
      {entries.length === 0 && !sending.question && (
        <li className="text-ink-secondary text-[0.8125rem]">{L.emptyThread}</li>
      )}
      {entries.map((entry) =>
        entry.role === "USER" ? (
          <li key={entry.messageId} className="flex justify-end">
            <p className="bg-bg-muted text-ink-primary max-w-[85%] rounded-(--r-md) px-3 py-2 text-[0.8125rem] whitespace-pre-wrap">
              <span className="sr-only">{L.you}: </span>
              {entry.text}
            </p>
          </li>
        ) : (
          <li key={entry.messageId} className="space-y-1">
            <p className="text-ink-secondary text-[0.6875rem]">
              {L.assistant} · {formatDateTime(entry.at)}
            </p>
            <AnswerBody answer={entry} onAsk={suggest} />
            {canAsk && conversationId && (
              <AnswerFeedback conversationId={conversationId} entry={entry} />
            )}
          </li>
        ),
      )}
      <PendingTurn sending={sending} />
    </ol>
  );
}
