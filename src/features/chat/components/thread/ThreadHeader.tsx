"use client";

import { ArrowLeft, Check, PanelRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { ADMIN_ROUTES } from "@/constants";
import { CHAT_THREAD_LABELS, CHAT_WAITING_FOR_LABELS } from "@/constants/labels-chat-workspace";

import { SalesOwnerLine } from "@/components/backoffice/SalesOwnerNotes";
import { Button } from "@/components/ui/button";

import { conversationProjectName } from "../../project-selectors";
import { shortCustomerName, shortName, statusChip } from "../../selectors-workspace";
import { ChatStatusPill } from "../ChatStatusPill";
import { QuickQuotePicker, useCanQuickQuote } from "../projects/QuickQuotePicker";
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
  quoteAllowed,
  onShowContext,
}: {
  conversation: ChatConversation;
  actions: ConversationActions;
  state: ThreadActionsState;
  meId: string | null;
  /** BR-S05: the customer is someone else's — "Nhận hội thoại" is off, with the reason as its title. */
  claimBlocked: string | null;
  /** `quoteGateOf(...).allowed` — the quick quote also needs its three permissions (`useCanQuickQuote`). */
  quoteAllowed: boolean;
  onShowContext: () => void;
}) {
  const chip = statusChip(conversation, meId);
  const canQuote = useCanQuickQuote(quoteAllowed);
  const [quoteOpen, setQuoteOpen] = useState(false);
  // Back to the list as it was filtered (its filters live on the URL)
  const search = useSearchParams().toString();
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
    <header className="border-border-default border-b px-4 py-2.5 @2xl/pane:px-6">
      <div className="flex items-center gap-2">
        <Button
          asChild
          variant="ghost"
          size="icon-sm"
          className="@3xl/ws:hidden"
          aria-label={CHAT_THREAD_LABELS.backToList}
        >
          <Link href={search ? `${ADMIN_ROUTES.chat.list}?${search}` : ADMIN_ROUTES.chat.list}>
            <ArrowLeft aria-hidden className="size-4" />
          </Link>
        </Button>
        {/* Never cut before the buttons: the name may take two lines, the buttons fold into ⋯ */}
        <h2
          title={conversation.customerName ?? undefined}
          className="text-ink-primary line-clamp-2 min-w-0 flex-1 text-[0.9375rem] leading-snug font-semibold tracking-tight [overflow-wrap:anywhere]"
        >
          {conversationProjectName(conversation)}
        </h2>
        {/* Wide pane: a header button like "Chuyển Sale"; narrow pane: an item of the ⋯ menu (same dialog) */}
        <QuickQuotePicker
          conversation={conversation}
          allowed={quoteAllowed}
          open={quoteOpen}
          onOpenChange={setQuoteOpen}
          className={`${ACTION} hidden @3xl/pane:inline-flex`}
        />
        {(actions.transfer || actions.assign) && (
          <Button
            variant="outline"
            className={`${ACTION} hidden @3xl/pane:inline-flex`}
            onClick={() => state.setDialog("transfer")}
          >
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
        <ThreadMoreMenu
          actions={actions}
          state={state}
          primary={primary?.label ?? null}
          onQuickQuote={canQuote ? () => setQuoteOpen(true) : null}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          className="@4xl/thread:hidden"
          aria-label={CHAT_THREAD_LABELS.showContext}
          onClick={onShowContext}
        >
          <PanelRight aria-hidden className="size-4" />
        </Button>
      </div>
      <div className="text-ink-tertiary mt-1 flex min-w-0 items-center gap-1.5 overflow-hidden text-xs whitespace-nowrap">
        <ChatStatusPill toneKey={chip.toneKey} label={chip.label} className="shrink-0 py-0" />
        {conversation.customerName && (
          <span className="text-ink-secondary truncate">
            {shortCustomerName(conversation.customerName)}
          </span>
        )}
        {conversation.subject && (
          <span className="text-ink-secondary truncate">{conversation.subject}</span>
        )}
        <span className="truncate">
          ·{" "}
          {conversation.assignedAgentName
            ? CHAT_THREAD_LABELS.owner(conversation.assignedAgentName)
            : CHAT_THREAD_LABELS.unassigned}
        </span>
        {conversation.status === "ESCALATED" && conversation.escalatedToName && (
          <span className="truncate">
            · {CHAT_THREAD_LABELS.escalatedTo(conversation.escalatedToName)}
          </span>
        )}
        {conversation.waitingOn === "INTERNAL" && waitingName && (
          <span className="truncate">
            · {CHAT_WAITING_FOR_LABELS.INTERNAL(shortName(waitingName) ?? waitingName)}
          </span>
        )}
        <SalesOwnerLine customerId={conversation.customerId} className="min-w-0" />
      </div>
    </header>
  );
}
