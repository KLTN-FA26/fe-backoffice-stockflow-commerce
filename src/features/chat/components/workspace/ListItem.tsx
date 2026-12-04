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
 * The chevron sits under the avatar, in the row's bottom left corner (space the row leaves empty, so a 300 px pane loses no
 * width to it), whether it is the row's own button or a button beside a link.
 */
const CHEVRON_SLOT = "absolute bottom-2 left-4 grid size-7 place-items-center";

function Chevron({ expanded, small = false }: { expanded: boolean; small?: boolean }) {
  return (
    <ChevronDown
      aria-hidden
      className={cn(
        small ? "size-3.5" : "size-4",
        "transition-transform",
        expanded && "rotate-180",
      )}
    />
  );
}

/**
 * A customer as one row of the list. Whether it has other conversations is unknown from the loaded page (other pages,
 * other tabs, snoozed, ended; the BE row carries no per-customer count), so every customer opens onto all of them:
 * - one conversation on the page: the row is a link that opens it, and a chevron button beside it (aria-expanded) lists
 *   every conversation of the customer below;
 * - several: the row itself is that button.
 * `total` is how many are still going once the full list is in (else the page's count). The open conversation stays
 * `aria-current="page"`.
 */
export function CustomerRow({
  group,
  hrefOf,
  selectedId,
  ownerLine = null,
  expanded,
  onToggle,
  total,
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
  /** The customer's conversations still going, once all of them are loaded. */
  total?: number;
  /** The customer's conversations, rendered while `expanded`. */
  children?: ReactNode;
} & RowContext) {
  const listId = useId();
  const only = group.conversations.length === 1 ? group.conversations[0] : undefined;
  const name = group.customerName ?? undefined;
  const short = shortCustomerName(name);
  const grid = "grid w-full grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 px-2.5 py-3 text-left";
  const list = expanded && (
    <ul
      id={listId}
      aria-label={CHAT_LIST_LABELS.customerConversations(short)}
      className="border-border-default mb-1 ml-7 space-y-0.5 border-l pl-2"
    >
      {children}
    </ul>
  );
  const count = Math.max(total ?? 0, group.conversations.length);
  if (only) {
    // Once opened, the list below marks the open conversation; the row itself no longer does
    const selected = only.id === selectedId && !expanded;
    return (
      <>
        <div className="relative">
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
                  {count > 1 && (
                    <span className="text-ink-secondary text-xs">
                      {CHAT_LIST_LABELS.conversationCount(count)}
                    </span>
                  )}
                </>
              }
            />
          </Link>
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={expanded ? listId : undefined}
            aria-label={CHAT_LIST_LABELS.allConversations(short)}
            title={CHAT_LIST_LABELS.allConversations(short)}
            onClick={onToggle}
            className={cn(
              ROW,
              CHEVRON_SLOT,
              "text-ink-tertiary hover:bg-bg-muted hover:text-ink-primary",
              expanded && "text-ink-primary",
            )}
          >
            <Chevron expanded={expanded} />
          </button>
        </div>
        {list}
      </>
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
        className={cn(ROW, grid, "relative", expanded ? "bg-bg-subtle" : "hover:bg-bg-subtle")}
      >
        <CustomerSummary
          group={group}
          ownerLine={ownerLine}
          meId={meId}
          now={now}
          footer={
            <span className="text-ink-secondary text-xs">
              {CHAT_LIST_LABELS.conversationCount(count)}
            </span>
          }
        />
        <span className={cn(CHEVRON_SLOT, "text-ink-tertiary", expanded && "text-ink-primary")}>
          <Chevron expanded={expanded} />
        </span>
      </button>
      {list}
    </>
  );
}

/** "Cũ (n)": the ended conversations of an opened customer, folded (open from the start when one of them is open). */
export function OlderToggle({
  count,
  expanded,
  onToggle,
  controls,
}: {
  count: number;
  expanded: boolean;
  onToggle: () => void;
  controls: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls={expanded ? controls : undefined}
      onClick={onToggle}
      className={cn(
        ROW,
        "text-ink-secondary hover:bg-bg-subtle hover:text-ink-primary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs",
      )}
    >
      {CHAT_LIST_LABELS.older(count)}
      <Chevron expanded={expanded} small />
    </button>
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
