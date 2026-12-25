"use client";

import { ArrowLeft, Check, PanelRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { ADMIN_ROUTES } from "@/constants";
import { CHAT_THREAD_LABELS } from "@/constants/labels-chat-workspace";

import { Button } from "@/components/ui/button";

import { conversationProjectName } from "../../project-selectors";
import { QuickQuotePicker, useCanQuickQuote } from "../projects/QuickQuotePicker";
import { ThreadMeta } from "./ThreadMeta";
import { ThreadMoreMenu } from "./ThreadMoreMenu";
import { useShown } from "./use-shown";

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
 * The thread header (§4.2, the mockup's `.th`): customer (h2) with `ThreadMeta` under it; "Chuyển Sale", the primary move
 * of the moment (Nhận / Tiếp quản / Đã giải quyết / Mở lại) and the ⋯ menu.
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
  const canQuote = useCanQuickQuote(quoteAllowed);
  const canTransfer = actions.transfer || actions.assign;
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [setBeside, besideShown] = useShown<HTMLDivElement>();
  // Back to the list as it was filtered (its filters live on the URL)
  const search = useSearchParams().toString();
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
        {/* Wide pane: header buttons; narrow pane: items of the ⋯ menu (same dialogs) — never both */}
        {(canQuote || canTransfer) && (
          <div ref={setBeside} className="hidden items-center gap-2 @3xl/pane:flex">
            <QuickQuotePicker
              conversation={conversation}
              allowed={quoteAllowed}
              open={quoteOpen}
              onOpenChange={setQuoteOpen}
              className={ACTION}
            />
            {canTransfer && (
              <Button
                variant="outline"
                className={ACTION}
                onClick={() => state.setDialog("transfer")}
              >
                {actions.assign ? CHAT_THREAD_LABELS.assign : CHAT_THREAD_LABELS.transfer}
              </Button>
            )}
          </div>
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
          beside={besideShown}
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
      <ThreadMeta conversation={conversation} meId={meId} />
    </header>
  );
}
