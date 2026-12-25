"use client";

import { useState } from "react";
import { CheckCheck, ChevronDown, Combine } from "lucide-react";

import { CHAT_THREAD_LABELS } from "@/constants/labels-chat-workspace";
import { formatClock, formatDateTime } from "@/lib/format/date";
import { Button } from "@/components/ui/button";

import { chatErrorMessage } from "../../mutations";
import { useMergedMessages } from "../../queries-workspace";
import { chronological, isInternalNote } from "../../selectors";

import type { ChatMergedFrom } from "../../schemas";

/** The mockup's `.day`: a hairline with the day in the middle. */
export function DaySeparator({ label }: { label: string }) {
  return (
    <li className="self-stretch">
      <div
        role="separator"
        aria-label={label}
        className="text-ink-tertiary flex items-center gap-3 text-xs"
      >
        <span aria-hidden className="border-border-default flex-1 border-t" />
        <span aria-hidden>{label}</span>
        <span aria-hidden className="border-border-default flex-1 border-t" />
      </div>
    </li>
  );
}

/** D12.2: a log line inline, centred and muted (staff only). */
export function SystemEventLine({ text, at }: { text: string; at: string }) {
  return (
    <li className="border-border-default bg-bg-subtle text-ink-tertiary max-w-full self-center rounded-full border px-3 py-0.5 text-center text-xs">
      {text} · <span className="tabular-nums">{formatClock(at)}</span>
    </li>
  );
}

/** D12.3: "Khách đã xem · 09:50" under the last staff message the customer has read. */
export function SeenMarker({ at }: { at: string }) {
  return (
    <li className="text-ink-tertiary -mt-2 flex items-center gap-1 self-end text-[0.6875rem]">
      <CheckCheck aria-hidden className="size-3" />
      {CHAT_THREAD_LABELS.seen(formatClock(at))}
    </li>
  );
}

/**
 * D7: the messages of a conversation merged into this one stay where they were (`check_message_immutable`); this
 * collapsible block loads them on demand (the target's readers read its merged sources).
 */
export function MergedHistory({ source }: { source: ChatMergedFrom }) {
  const [open, setOpen] = useState(false);
  const messages = useMergedMessages(source.id, open);
  const panelId = `merged-${source.id}`;
  const subject = source.subject ?? CHAT_THREAD_LABELS.region;
  return (
    <li className="border-border-default bg-bg-subtle self-stretch rounded-[var(--r-md)] border">
      <Button
        type="button"
        variant="ghost"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="text-ink-secondary h-auto w-full justify-between gap-2 rounded-[var(--r-md)] px-3 py-2 text-left text-xs font-medium whitespace-normal"
      >
        <span className="flex items-center gap-1.5">
          <Combine aria-hidden className="size-3.5" />
          {CHAT_THREAD_LABELS.mergedHistory(subject)}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {open ? CHAT_THREAD_LABELS.mergedHistoryHide : CHAT_THREAD_LABELS.mergedHistoryShow}
          <ChevronDown aria-hidden className={open ? "size-3.5 rotate-180" : "size-3.5"} />
        </span>
      </Button>
      {open && (
        <div
          id={panelId}
          className="border-border-default space-y-1.5 border-t px-3 py-2 text-[0.8125rem]"
        >
          {messages.isPending ? (
            <p className="text-ink-tertiary text-xs">{CHAT_THREAD_LABELS.loadingOlder}</p>
          ) : messages.isError ? (
            <p className="text-danger text-xs">{chatErrorMessage(messages.error)}</p>
          ) : messages.data.items.length === 0 ? (
            <p className="text-ink-tertiary text-xs">{CHAT_THREAD_LABELS.mergedHistoryEmpty}</p>
          ) : (
            chronological(messages.data.items).map((message) => (
              <p
                key={message.id}
                className={isInternalNote(message) ? "text-warning-ink" : "text-ink-primary"}
              >
                <span className="text-ink-tertiary tabular-nums">
                  {formatDateTime(message.sentAt)} ·{" "}
                </span>
                <span className="font-medium">
                  {message.senderName ?? CHAT_THREAD_LABELS.system}:{" "}
                </span>
                {message.body ?? "—"}
              </p>
            ))
          )}
        </div>
      )}
    </li>
  );
}
