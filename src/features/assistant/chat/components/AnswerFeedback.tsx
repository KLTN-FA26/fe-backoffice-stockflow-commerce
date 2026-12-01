"use client";

import { useState } from "react";
import { cn } from "cn";
import { ThumbsDown, ThumbsUp } from "lucide-react";

import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { Button } from "@/components/ui/button";

import { useRateAnswer } from "../../mutations";
import { assistantErrorMessage } from "../../selectors";
import { FeedbackDialog } from "./FeedbackDialog";

import type { FeedbackInput, TranscriptEntry } from "../../types";

const L = ASSISTANT_CHAT_LABELS.feedback;

/**
 * 👍 / 👎 cho một câu trả lời (`assistant-conversations:CREATE`, component cha đã gate). 👍 gửi ngay; 👎 mở hộp góp ý
 * (≤ 500 ký tự) ở lớp `--z-dialog-on-drawer`. Đánh giá hiện tại lấy từ lịch sử (`feedback`), lịch sử tự làm mới.
 */
export function AnswerFeedback({
  conversationId,
  entry,
}: {
  conversationId: string;
  entry: Pick<TranscriptEntry, "messageId" | "feedback">;
}) {
  const rate = useRateAnswer();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  const submit = (input: FeedbackInput, onDone?: () => void) =>
    rate.mutate(
      { conversationId, messageId: entry.messageId, input },
      {
        onSuccess: () => {
          setSaved(true);
          onDone?.();
        },
      },
    );

  const button = (verdict: "UP" | "DOWN") => {
    const Icon = verdict === "UP" ? ThumbsUp : ThumbsDown;
    const active = entry.feedback === verdict;
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={verdict === "UP" ? L.up : L.down}
        aria-pressed={active}
        disabled={rate.isPending}
        onClick={() => (verdict === "UP" ? submit({ verdict }) : setDialogOpen(true))}
        className={cn("text-ink-secondary", active && "bg-bg-muted text-ink-primary")}
      >
        <Icon className="size-3.5" aria-hidden="true" />
      </Button>
    );
  };

  return (
    <div className="flex items-center gap-1">
      {button("UP")}
      {button("DOWN")}
      {saved && !rate.isError && (
        <span role="status" className="text-ink-secondary text-[0.6875rem]">
          {L.saved}
        </span>
      )}
      {rate.isError && !dialogOpen && (
        <span role="alert" className="text-danger text-[0.6875rem]">
          {assistantErrorMessage(rate.error)}
        </span>
      )}
      <FeedbackDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        isPending={rate.isPending}
        error={rate.isError ? assistantErrorMessage(rate.error) : null}
        onSubmit={(reason) => submit({ verdict: "DOWN", reason }, () => setDialogOpen(false))}
      />
    </div>
  );
}
