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

import type { AnsweredTurn, SendState } from "../send";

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
  sending: SendState & { turns: readonly AnsweredTurn[] };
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
      // Đang trả lời: không đọc từng dòng "Đang tra …" / từng mẩu chữ; xong thì chỉ đọc câu trả lời cuối
      aria-busy={sending.pending}
    >
      {entries.length === 0 && !sending.question && (
        <li className="text-ink-secondary text-[0.8125rem]">{L.emptyThread}</li>
      )}
      {entries.map((entry) =>
        entry.role === "USER" ? (
          <UserBubble key={entry.messageId} text={entry.text} />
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
      {/* Lượt đã trả lời mà lịch sử chưa có (đang tải lại, hoặc mock: route stream không ghi vào lịch sử mock) */}
      {sending.turns
        .filter(
          (turn) =>
            turn.conversationId === conversationId &&
            !entries.some((entry) => entry.messageId === turn.answer.messageId),
        )
        .flatMap((turn) => [
          <UserBubble key={`${turn.answer.messageId}-q`} text={turn.question} />,
          <li key={turn.answer.messageId} className="space-y-1">
            <p className="text-ink-secondary text-[0.6875rem]">{L.assistant}</p>
            <AnswerBody answer={{ ...turn.answer, text: turn.answer.answer }} onAsk={suggest} />
          </li>,
        ])}
      <PendingTurn sending={sending} />
    </ol>
  );
}

function UserBubble({ text }: { text: string }) {
  return (
    <li className="flex justify-end">
      <p className="bg-bg-muted text-ink-primary max-w-[85%] rounded-(--r-md) px-3 py-2 text-[0.8125rem] whitespace-pre-wrap">
        <span className="sr-only">{L.you}: </span>
        {text}
      </p>
    </li>
  );
}
