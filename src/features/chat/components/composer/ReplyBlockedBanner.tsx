"use client";

import { CHAT_THREAD_LABELS } from "@/constants/labels-chat-workspace";
import { Button } from "@/components/ui/button";

/** Above the composer when the viewer may not reply: why, and the one button that changes it (D6.3 "Tiếp quản"). */
export function ReplyBlockedBanner({
  reason,
  ownerName,
  onTakeOver,
  pending,
}: {
  reason: "takeOver" | "claim" | "notYours" | "ended" | null;
  ownerName: string | null | undefined;
  onTakeOver: () => void;
  pending: boolean;
}) {
  if (!reason) return null;
  const text =
    reason === "takeOver"
      ? CHAT_THREAD_LABELS.takeOverHint
      : reason === "claim"
        ? CHAT_THREAD_LABELS.claimHint
        : reason === "ended"
          ? CHAT_THREAD_LABELS.ended
          : CHAT_THREAD_LABELS.notYours(ownerName ?? null);
  return (
    <div className="border-border-default bg-bg-subtle text-ink-secondary mb-1.5 flex flex-wrap items-center gap-2 rounded-[var(--r-md)] border px-3 py-1 text-xs">
      <span className="flex-1">{text}</span>
      {reason === "takeOver" && (
        <Button
          size="sm"
          className="h-6 rounded-[var(--r-md)] text-xs"
          disabled={pending}
          onClick={onTakeOver}
        >
          {CHAT_THREAD_LABELS.takeOver}
        </Button>
      )}
    </div>
  );
}
