import { cn } from "cn";
import { AlertTriangle } from "lucide-react";

import { CHAT_LIST_LABELS } from "@/constants/labels-chat-workspace";

import { waitingDuration, waitingTone } from "../../selectors-workspace";

import type { ChatConversation } from "../../schemas";

/**
 * D12.1 "chờ 2 giờ": how long the customer has waited on us. Warning tone, danger when overdue (BR-09) or after 24 h
 * — then a warning icon too, so colour is never the only signal (WCAG 1.4.1).
 */
export function WaitingBadge({
  conversation,
  now,
}: {
  conversation: Pick<
    ChatConversation,
    "waitingOn" | "waitingSince" | "firstResponseOverdue" | "resolutionOverdue"
  >;
  now: number;
}) {
  const tone = waitingTone(conversation, now);
  const duration = waitingDuration(conversation, now);
  if (!tone || !duration) return null;
  const danger = tone === "danger";
  return (
    <span
      title={CHAT_LIST_LABELS.waitingAria(duration, danger)}
      className={cn(
        "inline-flex items-center gap-1 rounded-[var(--r-sm)] px-1.5 py-px font-[family-name:var(--font-mono)] text-[0.6875rem] font-medium whitespace-nowrap tabular-nums",
        danger ? "bg-danger/10 text-danger" : "bg-warning/10 text-warning-ink",
      )}
    >
      {danger && <AlertTriangle aria-hidden className="size-3" />}
      <span aria-hidden>{CHAT_LIST_LABELS.waiting(duration)}</span>
      <span className="sr-only">{CHAT_LIST_LABELS.waitingAria(duration, danger)}</span>
    </span>
  );
}
