"use client";

import { createContext, useContext, useState } from "react";

import { CHAT_PERMISSIONS } from "@/constants";
import { useAuthStore, usePermissionChecker } from "@/lib/auth";

import { useConversationDeals } from "../../queries";
import { mayTagMessage } from "../../selectors-deal";

import type { DealFilter } from "../../selectors-deal";
import type { ChatConversation, ChatDeal, ChatDeals, ChatMessage } from "../../schemas";

/**
 * Chat by deal, option A: what the thread, the composer and the dossier share about deals.
 * - `filter`: "Tất cả" (null), a deal key, or `DESIGN`. Thread-local view state, not on the URL: the inbox's links carry
 *   the whole query string to the next conversation, where another conversation's deal would be a 404.
 * - `dropped`: "×" on the composer's "Gắn: <deal>" chip, for the message being typed only (reset when it is sent or
 *   the filter changes).
 * - `reply`: the message "Trả lời" quotes; the reply joins its deal.
 * - `jump`: a `seq` to scroll to (a quote block, a request of the dossier); the timeline loads older pages until there.
 */
export interface DealThread {
  /** The deals are known (or cannot be read): before that, "not in a deal" would be a guess. */
  ready: boolean;
  deals: readonly ChatDeal[];
  summary: Pick<ChatDeals, "total" | "design"> | null;
  filter: DealFilter;
  setFilter: (filter: DealFilter) => void;
  dropped: boolean;
  dropTag: () => void;
  reply: ChatMessage | null;
  quote: (message: ChatMessage) => void;
  dropReply: () => void;
  /** "Trả lời" is offered: the composer may write (a reply or a note). */
  canQuote: boolean;
  mayTag: (message: ChatMessage) => boolean;
  jump: number | null;
  jumpTo: (seq: number) => void;
  /** The timeline reached the target, or it cannot be reached here: under a filter the search goes on in "Tất cả". */
  jumpDone: (found: boolean) => void;
  /** The message typed was sent: its reply and its "×" were for it only. */
  sent: () => void;
}

export const DealThreadContext = createContext<DealThread | undefined>(undefined);

export const useDealThread = () => useContext(DealThreadContext);

interface State {
  id: string;
  filter: DealFilter;
  dropped: boolean;
  reply: ChatMessage | null;
  jump: number | null;
}

const initial = (id: string): State => ({
  id,
  filter: null,
  dropped: false,
  reply: null,
  jump: null,
});

/** The thread's deal state, reset whenever another conversation is shown. */
export function useDealThreadState(conversation: ChatConversation, canWrite: boolean): DealThread {
  const id = conversation.id;
  const can = usePermissionChecker();
  const meId = useAuthStore((s) => s.user?.userId ?? null);
  const query = useConversationDeals(id, can(CHAT_PERMISSIONS.read));
  const [held, setHeld] = useState<State>(() => initial(id));
  const state = held.id === id ? held : initial(id);
  const update = (patch: Partial<State>) =>
    setHeld((current) => ({ ...(current.id === id ? current : initial(id)), ...patch }));
  return {
    ready: !query.isLoading,
    deals: query.data?.deals ?? [],
    summary: query.data ? { total: query.data.total, design: query.data.design } : null,
    filter: state.filter,
    setFilter: (filter) => update({ filter, dropped: false }),
    dropped: state.dropped,
    dropTag: () => update({ dropped: true }),
    reply: state.reply,
    quote: (message) => update({ reply: message }),
    dropReply: () => update({ reply: null }),
    canQuote: canWrite,
    mayTag: (message) => mayTagMessage(conversation, message, meId, can),
    jump: state.jump,
    jumpTo: (seq) => update({ jump: seq }),
    jumpDone: (found) =>
      update(found || state.filter === null ? { jump: null } : { filter: null, dropped: false }),
    sent: () => update({ reply: null, dropped: false }),
  };
}
