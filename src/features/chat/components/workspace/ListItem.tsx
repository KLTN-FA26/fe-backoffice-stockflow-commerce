"use client";

import { AlarmClock, ArrowUpCircle, AtSign, Lock } from "lucide-react";
import Link from "next/link";

import { CHAT_A11Y_LABELS } from "@/constants";
import { CHAT_LIST_LABELS } from "@/constants/labels-chat-workspace";

import { formatDateTime } from "@/lib/format/date";
import { cn } from "@/lib/utils";

import { StatusDot } from "@/components/shared/StatusDot";

import { inboxTime, messagePreview } from "../../inbox-view";
import { conversationProjectName, latestProjectStatus } from "../../project-selectors";
import { isInternalNote } from "../../selectors";
import { customerInitials, shortCustomerName, statusChip } from "../../selectors-workspace";
import { ChatAvatar } from "../ChatAvatar";
import { WaitingBadge } from "./WaitingBadge";

import type { ChatConversation } from "../../schemas";

const FLAG = "text-ink-tertiary size-3.5 shrink-0";

/**
 * One inbox row (§4.2 `ListItem`, the mockup's `.it`): initials avatar, customer, last message (bold when unread), a
 * pill saying who is waited on, time, waiting badge, unread dot. Mention / snooze / requeued flags carry a text
 * alternative. The selected row is `aria-current` and `bg-bg-muted`.
 */
export function ListItem({
  item,
  href,
  selected,
  ownerLine = null,
  meId,
  now,
}: {
  item: ChatConversation;
  href: string;
  selected: boolean;
  /** The customer's Sales owner (sales-owner §6), when known. */
  ownerLine?: string | null;
  meId: string | null;
  now: number;
}) {
  const unread = item.unread > 0;
  const last = item.lastMessage;
  const mine = !!last && !!meId && last.senderId === meId;
  const preview = last ? messagePreview(last) : null;
  const chip = statusChip(item, meId);
  const latestLine = latestProjectStatus(item.latestStatus);
  return (
    <Link
      href={href}
      aria-current={selected ? "page" : undefined}
      title={item.customerName ?? undefined}
      className={cn(
        "focus-visible:ring-border-strong grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 rounded-[var(--r-md)] px-2.5 py-3 transition-colors focus-visible:ring-2 focus-visible:outline-none",
        selected ? "bg-bg-muted" : "hover:bg-bg-subtle",
      )}
    >
      <ChatAvatar initials={customerInitials(item.customerName)} />
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          {/* Owner feedback 2026-12-03: the name may take two lines rather than be cut */}
          <span
            className={cn(
              "text-ink-primary line-clamp-2 text-sm leading-snug [overflow-wrap:anywhere]",
              unread ? "font-semibold" : "font-medium",
            )}
          >
            {conversationProjectName(item)}
            {unread && (
              <span className="sr-only">, {CHAT_A11Y_LABELS.unreadBadge(item.unread)}</span>
            )}
          </span>
          <span
            className="text-ink-tertiary shrink-0 pt-px text-xs whitespace-nowrap tabular-nums"
            title={item.lastMessageAt ? formatDateTime(item.lastMessageAt) : undefined}
          >
            {item.lastMessageAt ? inboxTime(item.lastMessageAt) : ""}
          </span>
        </div>
        <p
          className={cn(
            "text-ink-tertiary mt-0.5 truncate text-xs",
            unread ? "font-semibold" : "font-medium",
          )}
        >
          {shortCustomerName(item.customerName)}
        </p>
        {latestLine && <p className="text-ink-secondary text-xs">{latestLine}</p>}
        <p
          className={cn(
            "mt-0.5 flex min-w-0 items-center gap-1 text-[0.8125rem]",
            unread ? "text-ink-primary font-medium" : "text-ink-secondary",
          )}
        >
          {last && isInternalNote(last) && <Lock aria-hidden className="size-3 shrink-0" />}
          <span className="truncate">
            {mine && `${CHAT_LIST_LABELS.you}: `}
            {preview ?? item.subject ?? CHAT_LIST_LABELS.noPreview}
          </span>
        </p>
        {ownerLine && <p className="text-ink-tertiary mt-0.5 truncate text-xs">{ownerLine}</p>}
        {/* Review: the status is never cut — it wraps, and the waiting badge drops to the next line if needed */}
        <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
          <StatusDot
            domain="order"
            status={chip.toneKey}
            label={chip.label}
            className="gap-1.5 text-xs font-normal whitespace-normal"
          />
          {item.mentioned && (
            <AtSign role="img" aria-label={CHAT_LIST_LABELS.mentioned} className={FLAG} />
          )}
          {item.snoozedUntil && (
            <AlarmClock
              role="img"
              aria-label={CHAT_LIST_LABELS.snoozedUntil(formatDateTime(item.snoozedUntil))}
              className={FLAG}
            />
          )}
          {item.priority && (
            <ArrowUpCircle role="img" aria-label={CHAT_LIST_LABELS.requeued} className={FLAG} />
          )}
          <span className="ml-auto shrink-0">
            <WaitingBadge conversation={item} now={now} />
          </span>
        </div>
      </div>
    </Link>
  );
}
