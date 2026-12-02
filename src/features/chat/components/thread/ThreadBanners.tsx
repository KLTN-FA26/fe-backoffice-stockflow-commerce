"use client";

import Link from "next/link";
import { AlarmClock, Combine } from "lucide-react";

import { ADMIN_ROUTES, SALES_OWNER_ACCESS_LABELS } from "@/constants";
import { CHAT_THREAD_LABELS } from "@/constants/labels-chat-workspace";
import { formatDateTime } from "@/lib/format/date";
import { SalesOwnerAccessNote } from "@/components/backoffice/SalesOwnerNotes";
import { Button } from "@/components/ui/button";

import { InternalRequestsBar } from "./InternalRequestsBar";

import type { SalesOwnerAccess } from "@/lib/references/sales-owner-access";
import type { ConversationActions } from "../../actions";
import type { ChatConversation } from "../../schemas";
import type { ThreadActionsState } from "./use-thread-actions";

const BAR =
  "border-border-default flex min-h-7 flex-wrap items-center gap-2 border-b px-4 py-0.5 text-xs @2xl/pane:px-6";

/** D7 merged source (staff) and D8 the viewer's own snooze: one line each above the timeline. */
export function ThreadBanners({
  conversation,
  onUnsnooze,
}: {
  conversation: ChatConversation;
  onUnsnooze: (() => void) | null;
}) {
  return (
    <>
      {conversation.mergedIntoId && (
        <div role="status" className={`${BAR} bg-bg-subtle text-ink-primary`}>
          <Combine aria-hidden className="text-ink-tertiary size-3.5" />
          <span className="flex-1">{CHAT_THREAD_LABELS.mergedInto}</span>
          <Link
            href={ADMIN_ROUTES.chat.detail(conversation.mergedIntoId)}
            className="text-accent-text font-medium hover:underline"
          >
            {CHAT_THREAD_LABELS.openMergeTarget}
          </Link>
        </div>
      )}
      {conversation.snoozedUntil && conversation.snoozedByMe && (
        <div role="status" className={`${BAR} bg-bg-subtle text-ink-primary`}>
          <AlarmClock aria-hidden className="text-ink-tertiary size-3.5" />
          <span className="flex-1">
            {CHAT_THREAD_LABELS.snoozedBanner(formatDateTime(conversation.snoozedUntil))}
          </span>
          {onUnsnooze && (
            <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={onUnsnooze}>
              {CHAT_THREAD_LABELS.unsnooze}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

/** BR-S05: the customer is someone else's — "Nhận hội thoại" is off with this reason; `null` when claimable. */
export function claimBlockedReason(
  owner: Pick<SalesOwnerAccess, "known" | "owned" | "mine" | "ownerName">,
): string | null {
  if (!owner.known || !owner.owned || owner.mine) return null;
  return owner.ownerName
    ? SALES_OWNER_ACCESS_LABELS.claimOwned(owner.ownerName)
    : SALES_OWNER_ACCESS_LABELS.claimOwnedUnnamed;
}

/**
 * Everything between the header and the timeline: merged / snoozed lines, the open internal questions, the claim note
 * (BR-S05: claiming an unowned customer's conversation makes you their owner) and the cover note (sales-owner §6).
 */
export function ThreadNotices({
  conversation,
  actions,
  state,
  owner,
  claimBlocked,
}: {
  conversation: ChatConversation;
  actions: ConversationActions;
  state: ThreadActionsState;
  owner: SalesOwnerAccess;
  claimBlocked: string | null;
}) {
  const claimNote =
    claimBlocked ??
    (owner.known && !owner.owned ? SALES_OWNER_ACCESS_LABELS.claimMakesOwner : null);
  return (
    <div>
      <ThreadBanners
        conversation={conversation}
        onUnsnooze={actions.unsnooze ? state.unsnooze : null}
      />
      <InternalRequestsBar
        conversationId={conversation.id}
        enabled={
          !!conversation.openInternalRequests || conversation.status === "WAITING_ON_INTERNAL"
        }
      />
      {actions.claim && claimNote && (
        <p className={`${BAR} text-ink-secondary text-xs`}>{claimNote}</p>
      )}
      {owner.coverNote && (
        <div className="px-4 pt-1.5 @2xl/pane:px-6">
          <SalesOwnerAccessNote access={{ blockedReason: null, coverNote: owner.coverNote }} />
        </div>
      )}
    </div>
  );
}
