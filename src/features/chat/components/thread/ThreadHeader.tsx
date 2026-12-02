"use client";

import { ArrowLeft, Check, PanelRight } from "lucide-react";
import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { CHAT_THREAD_LABELS, CHAT_WAITING_FOR_LABELS } from "@/constants/labels-chat-workspace";
import { SalesOwnerLine } from "@/components/backoffice/SalesOwnerNotes";
import { Button } from "@/components/ui/button";

import {
  customerInitials,
  personInitials,
  shortCustomerName,
  shortName,
  statusChip,
} from "../../selectors-workspace";
import { ChatAvatar } from "../ChatAvatar";
import { ChatStatusPill } from "../ChatStatusPill";

import { ThreadMoreMenu } from "./ThreadMoreMenu";

import type { ConversationActions } from "../../actions";
import type { ChatConversation } from "../../schemas";
import type { ThreadActionsState } from "./use-thread-actions";

interface Primary {
  label: string;
  run: () => void;
  icon?: boolean;
  blocked?: string | null;
}

const ACTION = "h-8 rounded-[var(--r-md)] px-3 text-[0.8125rem]";

/**
 * The thread header (§4.2, the mockup's `.th`): customer (h2), subject, owner, status pill naming who is waited on;
 * "Chuyển Sale", the primary move of the moment (Nhận / Tiếp quản / Đã giải quyết / Mở lại) and the ⋯ menu.
 */
export function ThreadHeader({
  conversation,
  actions,
  state,
  meId,
  claimBlocked,
  onShowContext,
}: {
  conversation: ChatConversation;
  actions: ConversationActions;
  state: ThreadActionsState;
  meId: string | null;
  /** BR-S05: the customer is someone else's — "Nhận hội thoại" is off, with the reason as its title. */
  claimBlocked: string | null;
  onShowContext: () => void;
}) {
  const chip = statusChip(conversation, meId);
  const waitingName = conversation.waitingFor?.name;
  const primary: Primary | null = actions.claim
    ? { label: CHAT_THREAD_LABELS.claim, run: state.claim, blocked: claimBlocked }
    : actions.takeOver
      ? { label: CHAT_THREAD_LABELS.takeOver, run: state.takeOver }
      : actions.resolve
        ? { label: CHAT_THREAD_LABELS.resolve, run: () => state.setDialog("resolve"), icon: true }
        : actions.reopen
          ? { label: CHAT_THREAD_LABELS.reopen, run: state.reopen }
          : null;
  return (
    <header className="border-border-default flex flex-wrap items-start gap-x-4 gap-y-3 border-b px-5 pt-4 pb-3.5 @2xl/pane:px-7">
      <Button
        asChild
        variant="ghost"
        size="icon-sm"
        className="lg:hidden"
        aria-label={CHAT_THREAD_LABELS.backToList}
      >
        <Link href={ADMIN_ROUTES.chat.list}>
          <ArrowLeft aria-hidden className="size-4" />
        </Link>
      </Button>
      <ChatAvatar
        initials={customerInitials(conversation.customerName)}
        className="hidden @2xl/pane:inline-grid"
      />
      <div className="min-w-0 flex-1">
        <h2
          title={conversation.customerName ?? undefined}
          className="text-ink-primary truncate text-[1.1875rem] leading-tight font-semibold tracking-tight"
        >
          {shortCustomerName(conversation.customerName) || conversation.subject}
        </h2>
        {conversation.subject && (
          <p className="text-ink-secondary mt-0.5 truncate text-[0.8125rem]">
            {conversation.subject}
          </p>
        )}
        <p className="text-ink-tertiary mt-2 flex flex-wrap items-center gap-1.5 text-xs">
          {conversation.assignedAgentName ? (
            <>
              <ChatAvatar initials={personInitials(conversation.assignedAgentName)} size="xs" />
              {CHAT_THREAD_LABELS.owner(conversation.assignedAgentName)}
            </>
          ) : (
            CHAT_THREAD_LABELS.unassigned
          )}
          {conversation.status === "ESCALATED" && conversation.escalatedToName && (
            <span>· {CHAT_THREAD_LABELS.escalatedTo(conversation.escalatedToName)}</span>
          )}
          {conversation.waitingOn === "INTERNAL" && waitingName && (
            <span>· {CHAT_WAITING_FOR_LABELS.INTERNAL(shortName(waitingName) ?? waitingName)}</span>
          )}
        </p>
        <SalesOwnerLine customerId={conversation.customerId} className="mt-1" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ChatStatusPill toneKey={chip.toneKey} label={chip.label} />
        {(actions.transfer || actions.assign) && (
          <Button variant="outline" className={ACTION} onClick={() => state.setDialog("transfer")}>
            {actions.assign ? CHAT_THREAD_LABELS.assign : CHAT_THREAD_LABELS.transfer}
          </Button>
        )}
        {primary && (
          <Button
            className={ACTION}
            disabled={state.pending || !!primary.blocked}
            title={primary.blocked ?? undefined}
            onClick={primary.run}
          >
            {primary.icon && <Check aria-hidden className="size-3.5" />}
            {primary.label}
          </Button>
        )}
        <ThreadMoreMenu actions={actions} state={state} primary={primary?.label ?? null} />
        <Button
          variant="outline"
          size="icon"
          className="rounded-[var(--r-md)] @4xl/thread:hidden"
          aria-label={CHAT_THREAD_LABELS.showContext}
          onClick={onShowContext}
        >
          <PanelRight aria-hidden className="size-4" />
        </Button>
      </div>
    </header>
  );
}
