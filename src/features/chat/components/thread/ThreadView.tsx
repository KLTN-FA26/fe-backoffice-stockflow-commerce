"use client";

import { useEffect, useState } from "react";

import { CHAT_PERMISSIONS } from "@/constants";
import { CHAT_CONTEXT_PANE_LABELS, CHAT_THREAD_LABELS } from "@/constants/labels-chat-workspace";

import { useAuthStore, usePermissionChecker } from "@/lib/auth";
import { useSalesOwnerAccess } from "@/lib/references/sales-owner-queries";

import { Notice } from "@/components/shared/Notice";
import { SlideOverPanel } from "@/components/shared/SlideOverPanel";

import { allowedActions, replyBlockedReason } from "../../actions";
import { chatErrorMessage, useMarkRead } from "../../mutations";
import { useMessages } from "../../queries";
import { useEvents } from "../../queries-workspace";
import { Composer } from "../composer/Composer";
import { ReplyBlockedBanner } from "../composer/ReplyBlockedBanner";
import { ContextPane } from "../context/ContextPane";
import { DealFilterBar } from "../deals/DealFilterBar";
import { DealThreadContext, useDealThreadState } from "../deals/deal-thread";
import { ProjectMessageContext } from "../projects/message-context";
import { useInsertRequest } from "../use-composer-insert";
import { claimBlockedReason, ThreadNotices } from "./ThreadBanners";
import { ThreadDialogs } from "./ThreadDialogs";
import { ThreadHeader } from "./ThreadHeader";
import { Timeline } from "./Timeline";
import { quoteGateOf, useThreadActions } from "./use-thread-actions";

import type { ChatConversationScreenProps } from "../../assistant-slot";
import type { ChatConversation } from "../../schemas";

/**
 * Loaded thread with the existing customer context pane. Chat by deal (option A): the filter row under the notices
 * reads the thread through one deal; the thread, the composer and the dossier share the deal state.
 *
 * Marks the conversation read as messages arrive (the marker never goes back) - only while "Tất cả" shows every
 * message: the BE's read marker is one per conversation (`lastSeq`), so advancing it under a deal filter would mark
 * read the messages the filter hides. Going back to "Tất cả" marks them read then.
 */
export function ThreadView({
  data,
  assistantSlot,
}: { data: ChatConversation } & Pick<ChatConversationScreenProps, "assistantSlot">) {
  const can = usePermissionChecker();
  const meId = useAuthStore((state) => state.user?.userId ?? null);
  const id = data.id;
  const actions = allowedActions(data, meId, can);
  const deals = useDealThreadState(data, actions.reply || actions.note);
  const messages = useMessages(id, true, deals.filter);
  const events = useEvents(id, true);
  const owner = useSalesOwnerAccess(data.customerId);
  const insertion = useInsertRequest();
  const state = useThreadActions(data);
  const [contextOpen, setContextOpen] = useState(false);
  const { mutate: markRead } = useMarkRead();
  const canMarkRead = can(CHAT_PERMISSIONS.update);
  const showsAll = deals.filter === null;
  useEffect(() => {
    if (showsAll && data.unread > 0 && canMarkRead) markRead({ id, seq: data.lastSeq });
  }, [canMarkRead, data.lastSeq, data.unread, id, markRead, showsAll]);
  const claimBlocked = claimBlockedReason(owner);
  const blocked = actions.note ? replyBlockedReason(data, meId, can) : null;
  const quoteGate = quoteGateOf(data, actions, owner, can(CHAT_PERMISSIONS.update));
  const context = (
    <ContextPane
      conversation={data}
      canSend={actions.reply}
      canAttach={actions.attach}
      onAttach={() => state.setDialog("attach")}
    />
  );
  return (
    <ProjectMessageContext.Provider value={data}>
      <DealThreadContext.Provider value={deals}>
        <div className="@container/thread h-full min-h-0 w-full">
          <div className="grid h-full min-h-0 grid-cols-1 grid-rows-[minmax(0,1fr)] @4xl/thread:grid-cols-[minmax(0,1fr)_20rem]">
            <section
              aria-label={CHAT_THREAD_LABELS.region}
              className="@container/pane grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_auto_minmax(0,1fr)_auto]"
            >
              <ThreadHeader
                conversation={data}
                actions={actions}
                state={state}
                meId={meId}
                claimBlocked={claimBlocked}
                quoteAllowed={quoteGate.allowed}
                onShowContext={() => setContextOpen(true)}
              />
              <ThreadNotices
                conversation={data}
                actions={actions}
                state={state}
                owner={owner}
                claimBlocked={claimBlocked}
              />
              <div>
                <DealFilterBar />
              </div>
              {messages.isPending ? (
                <p className="text-ink-tertiary px-7 py-5 text-[0.8125rem]">
                  {CHAT_THREAD_LABELS.loading}
                </p>
              ) : messages.isError ? (
                <div className="px-7 py-5">
                  <Notice tone="danger">{chatErrorMessage(messages.error)}</Notice>
                </div>
              ) : (
                <Timeline
                  key={`${id}:${deals.filter ?? ""}`}
                  conversationId={id}
                  deal={deals.filter}
                  latest={messages.data}
                  events={events.data ?? []}
                  readMarkers={data.readMarkers}
                  mergedFrom={data.mergedFrom}
                  quoteGate={quoteGate}
                />
              )}
              <div className="border-border-default border-t">
                {assistantSlot && (
                  <div className="px-5 pt-3 @2xl/pane:px-7">
                    {assistantSlot({
                      conversationId: id,
                      canInsert: actions.reply,
                      onInsert: insertion.insert,
                    })}
                  </div>
                )}
                <Composer
                  key={id}
                  conversationId={id}
                  canReply={actions.reply}
                  canNote={actions.note}
                  canUseCanned={can(CHAT_PERMISSIONS.cannedRead)}
                  insertRequest={insertion.request}
                  banner={
                    <ReplyBlockedBanner
                      reason={blocked}
                      ownerName={data.assignedAgentName}
                      onTakeOver={state.takeOver}
                      pending={state.pending}
                    />
                  }
                />
              </div>
            </section>
            <aside
              aria-label={CHAT_CONTEXT_PANE_LABELS.region}
              className="border-border-default hidden min-h-0 overflow-y-auto border-l @4xl/thread:block"
            >
              {context}
            </aside>
            <SlideOverPanel
              open={contextOpen}
              onClose={() => setContextOpen(false)}
              title={CHAT_CONTEXT_PANE_LABELS.title}
            >
              {context}
            </SlideOverPanel>
            <ThreadDialogs conversation={data} actions={actions} state={state} />
          </div>
        </div>
      </DealThreadContext.Provider>
    </ProjectMessageContext.Provider>
  );
}
