"use client";

import { useId } from "react";
import { AlarmClock, ArrowUpCircle, AtSign, ChevronDown, Lock } from "lucide-react";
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

import type { ReactNode } from "react";
import type { ChatConversation } from "../../schemas";
import type { CustomerGroup } from "../../selectors-workspace";

const FLAG = "text-ink-tertiary size-3.5 shrink-0";
const ROW =
  "focus-visible:ring-border-strong rounded-[var(--r-md)] transition-colors focus-visible:ring-2 focus-visible:outline-none";

interface RowContext {
  meId: string | null;
  now: number;
}

function Time({ at }: { at: string | null | undefined }) {
  return (
    <span
      className="text-ink-tertiary shrink-0 pt-px text-xs whitespace-nowrap tabular-nums"
      title={at ? formatDateTime(at) : undefined}
    >
      {at ? inboxTime(at) : ""}
    </span>
  );
}

/** The unread count as a pill; the number is spoken by the row's name, so the pill itself is hidden from readers. */
function UnreadPill({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden
      className="bg-brand text-ink-inverse shrink-0 rounded-full px-1.5 text-[0.6875rem] leading-4 font-semibold tabular-nums"
    >
      {count}
    </span>
  );
}

/** "Bạn: …", a lock before an internal note; the subject when nothing was written yet. */
function Snippet({
  item,
  unread,
  meId,
}: { item: ChatConversation; unread: boolean } & Pick<RowContext, "meId">) {
  const last = item.lastMessage;
  const mine = !!last && !!meId && last.senderId === meId;
  const preview = last ? messagePreview(last) : null;
  const text = preview ?? item.subject ?? CHAT_LIST_LABELS.noPreview;
  return (
    <span
      className={cn(
        "flex min-w-0 items-center gap-1 text-[0.8125rem]",
        unread ? "text-ink-primary font-medium" : "text-ink-secondary",
      )}
    >
      {last && isInternalNote(last) && <Lock aria-hidden className="size-3 shrink-0" />}
      <span className="truncate" title={text}>
        {mine && `${CHAT_LIST_LABELS.you}: `}
        {text}
      </span>
    </span>
  );
}

/** Mention / snooze / requeued flags of any of the conversations, each with a text alternative. */
function Flags({ items }: { items: readonly ChatConversation[] }) {
  const snoozed = items.find((item) => item.snoozedUntil)?.snoozedUntil;
  return (
    <>
      {items.some((item) => item.mentioned) && (
        <AtSign role="img" aria-label={CHAT_LIST_LABELS.mentioned} className={FLAG} />
      )}
      {snoozed && (
        <AlarmClock
          role="img"
          aria-label={CHAT_LIST_LABELS.snoozedUntil(formatDateTime(snoozed))}
          className={FLAG}
        />
      )}
      {items.some((item) => item.priority) && (
        <ArrowUpCircle role="img" aria-label={CHAT_LIST_LABELS.requeued} className={FLAG} />
      )}
    </>
  );
}

function ConversationStatus({ item, meId }: { item: ChatConversation } & Pick<RowContext, "meId">) {
  const chip = statusChip(item, meId);
  return (
    <StatusDot
      domain="order"
      status={chip.toneKey}
      label={chip.label}
      className="gap-1.5 text-xs font-normal whitespace-normal"
    />
  );
}

/**
 * A customer as one row (owner feedback 2026-12-04): initials, company name (two lines rather than cut), the person who
 * wrote for it (else its code), the latest message, the unread count of all its conversations and one waiting signal —
 * the conversation the customer has waited on longest. `footer` is what differs between one and several conversations.
 */
function CustomerSummary({
  group,
  ownerLine,
  footer,
  meId,
  now,
}: {
  group: CustomerGroup;
  ownerLine: string | null;
  footer: ReactNode;
} & RowContext) {
  const unread = group.unread > 0;
  const subline = group.contactName ?? group.customerCode;
  return (
    <>
      <ChatAvatar initials={customerInitials(group.customerName)} />
      <span className="min-w-0">
        <span className="flex items-start justify-between gap-2">
          <span
            className={cn(
              "text-ink-primary line-clamp-2 text-sm leading-snug [overflow-wrap:anywhere]",
              unread ? "font-semibold" : "font-medium",
            )}
          >
            {shortCustomerName(group.customerName)}
            {unread && (
              <span className="sr-only">, {CHAT_A11Y_LABELS.unreadBadge(group.unread)}</span>
            )}
          </span>
          <Time at={group.latest.lastMessageAt} />
        </span>
        {subline && (
          <span className="text-ink-tertiary mt-0.5 block truncate text-xs" title={subline}>
            {subline}
          </span>
        )}
        <span className="mt-0.5 flex min-w-0 items-center justify-between gap-2">
          <Snippet item={group.latest} unread={unread} meId={meId} />
          <UnreadPill count={group.unread} />
        </span>
        {ownerLine && (
          <span className="text-ink-tertiary mt-0.5 block truncate text-xs">{ownerLine}</span>
        )}
        {/* The status is never cut: it wraps, and the waiting badge drops to the next line if needed */}
        <span className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
          {footer}
          <Flags items={group.conversations} />
          {group.longestWaiting && (
            <span className="ml-auto shrink-0">
              <WaitingBadge conversation={group.longestWaiting} now={now} meId={meId} />
            </span>
          )}
        </span>
      </span>
    </>
  );
}

/**
 * A customer with one conversation is a link that opens it; with several, a button (aria-expanded) that lists them
 * below it (`children`). The open conversation stays `aria-current="page"`.
 */
export function CustomerRow({
  group,
  hrefOf,
  selectedId,
  ownerLine = null,
  expanded,
  onToggle,
  children,
  meId,
  now,
}: {
  group: CustomerGroup;
  hrefOf: (id: string) => string;
  selectedId: string | null;
  /** The customer's Sales owner (sales-owner §6), when known. */
  ownerLine?: string | null;
  expanded: boolean;
  onToggle: () => void;
  /** The customer's conversations, rendered while `expanded`. */
  children?: ReactNode;
} & RowContext) {
  const listId = useId();
  const only = group.conversations.length === 1 ? group.conversations[0] : undefined;
  const name = group.customerName ?? undefined;
  const grid = "grid w-full grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 px-2.5 py-3 text-left";
  if (only) {
    const selected = only.id === selectedId;
    return (
      <Link
        href={hrefOf(only.id)}
        aria-current={selected ? "page" : undefined}
        title={name}
        className={cn(ROW, grid, selected ? "bg-bg-muted" : "hover:bg-bg-subtle")}
      >
        <CustomerSummary
          group={group}
          ownerLine={ownerLine}
          meId={meId}
          now={now}
          footer={
            <>
              <ConversationStatus item={only} meId={meId} />
              {only.project && (
                <span
                  className="text-ink-tertiary min-w-0 truncate text-xs"
                  title={conversationProjectName(only)}
                >
                  {conversationProjectName(only)}
                </span>
              )}
            </>
          }
        />
      </Link>
    );
  }
  return (
    <>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        title={name}
        onClick={onToggle}
        className={cn(ROW, grid, expanded ? "bg-bg-subtle" : "hover:bg-bg-subtle")}
      >
        <CustomerSummary
          group={group}
          ownerLine={ownerLine}
          meId={meId}
          now={now}
          footer={
            <span className="text-ink-secondary inline-flex items-center gap-1 text-xs">
              {CHAT_LIST_LABELS.conversationCount(group.conversations.length)}
              <ChevronDown
                aria-hidden
                className={cn("size-3.5 transition-transform", expanded && "rotate-180")}
              />
            </span>
          }
        />
      </button>
      {expanded && (
        <ul
          id={listId}
          aria-label={CHAT_LIST_LABELS.customerConversations(shortCustomerName(name))}
          className="border-border-default mb-1 ml-7 space-y-0.5 border-l pl-2"
        >
          {children}
        </ul>
      )}
    </>
  );
}

/**
 * One conversation of an opened customer: "Trao đổi chung" or its project's name, the latest message, the project's
 * waiting document, then its own status, flags, waiting badge and unread count.
 */
export function ConversationRow({
  item,
  href,
  selected,
  meId,
  now,
}: {
  item: ChatConversation;
  href: string;
  selected: boolean;
} & RowContext) {
  const unread = item.unread > 0;
  const latestLine = latestProjectStatus(item.latestStatus);
  return (
    <Link
      href={href}
      aria-current={selected ? "page" : undefined}
      title={conversationProjectName(item)}
      className={cn(ROW, "block px-2.5 py-2", selected ? "bg-bg-muted" : "hover:bg-bg-subtle")}
    >
      <span className="flex items-start justify-between gap-2">
        <span
          className={cn(
            "text-ink-primary line-clamp-2 text-[0.8125rem] leading-snug [overflow-wrap:anywhere]",
            unread ? "font-semibold" : "font-medium",
          )}
        >
          {conversationProjectName(item)}
          {unread && <span className="sr-only">, {CHAT_A11Y_LABELS.unreadBadge(item.unread)}</span>}
        </span>
        <Time at={item.lastMessageAt} />
      </span>
      <span className="mt-0.5 flex min-w-0 items-center justify-between gap-2">
        <Snippet item={item} unread={unread} meId={meId} />
        <UnreadPill count={item.unread} />
      </span>
      {latestLine && <span className="text-ink-secondary block text-xs">{latestLine}</span>}
      <span className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
        <ConversationStatus item={item} meId={meId} />
        <Flags items={[item]} />
        <span className="ml-auto shrink-0">
          <WaitingBadge conversation={item} now={now} meId={meId} />
        </span>
      </span>
    </Link>
  );
}
