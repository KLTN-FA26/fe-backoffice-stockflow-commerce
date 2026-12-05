"use client";

/**
 * Chat — STOMP events into the React Query cache (FE fix list A.3, BE `ChatBroadcaster` / `ChatTopics` /
 * `ChatEvent`). One socket for the whole back office (`lib/realtime`); these hooks only listen on it.
 *
 * | Destination                               | Event                                   | Cache                                |
 * | ----------------------------------------- | --------------------------------------- | ------------------------------------ |
 * | `/topic/chat.inbox`                       | `conversation.updated`, `data: null`    | inbox + badge refetched (C-6: no content) |
 * | `/user/queue/chat`                        | `conversation.updated` (staff row)      | inbox row replaced by id; inbox + badge refetched |
 * | `/user/queue/chat`                        | `message.created` (an @mention)         | badge refetched, toast               |
 * | `/topic/chat.conversations.{id}[.staff]`  | `message.created` / `message.updated`   | message upserted by id; detail refetched (new one) |
 * | `/topic/chat.conversations.{id}`          | `conversation.updated` (customer's row) | detail, log, questions refetched     |
 * | `/user/queue/chat`                        | `internal-request.updated` (§3.3)       | questions + scope counts refetched   |
 *
 * The BE pushes best effort (a failed push is dropped), so a reconnect refetches what this screen shows, and polling
 * stays as a slow safety net (`queries.ts`).
 */

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { z } from "zod";

import { ADMIN_ROUTES, CHAT_REALTIME_LABELS } from "@/constants";
import { useAuthStore } from "@/lib/auth";
import { useChatSocketStatus, useChatSubscription } from "@/lib/realtime";
import { toast } from "@/components/shared/Toast";

import { getConversation } from "./api";
import { updateInboxMessage } from "./inbox-message-cache";
import { chatKeys } from "./queries";
import {
  isStale,
  knownDealIn,
  leavesScope,
  replaceInboxRow,
  replaceMessageInPages,
  scopeOfInboxKey,
  sortOfInboxKey,
  upsertMessage,
} from "./realtime-cache";
import { useCoalescedInvalidate, useOnReconnect } from "./realtime-hooks";
import { chatConversationSchema, chatMessageSchema } from "./schemas";

import type { InboxPage, MessagePages } from "./realtime-cache";
import type { ChatConversation, ChatMessagePage } from "./schemas";

export const CHAT_DESTINATIONS = {
  inbox: "/topic/chat.inbox",
  userQueue: "/user/queue/chat",
  conversation: (id: string) => `/topic/chat.conversations.${id}`,
  staff: (id: string) => `/topic/chat.conversations.${id}.staff`,
} as const;

/** BE `ChatEvent`: one envelope, switched on `type`. */
const chatEventSchema = z.object({
  type: z.string(),
  conversationId: z.string().nullish(),
  data: z.unknown(),
});

/** Whether that conversation is the page open now (its messages arrive on screen; no toast needed). */
function reading(conversationId: string): boolean {
  return window.location.pathname === ADMIN_ROUTES.chat.detail(conversationId);
}

/**
 * The staff's queue and their own queue, wherever they are in the back office: the inbox rows and the menu badge stay
 * current, and an @mention tells them (unless they are reading that conversation already).
 */
export function useStaffChatRealtime(enabled: boolean) {
  const queryClient = useQueryClient();
  const meId = useAuthStore((state) => state.user?.userId);
  const invalidate = useCoalescedInvalidate();
  const live = useChatSocketStatus();
  const refresh = () => {
    invalidate(chatKeys.inboxes());
    invalidate(chatKeys.unread(), true);
    invalidate(chatKeys.counts(), true);
  };
  const onEvent = (raw: unknown) => {
    const event = chatEventSchema.safeParse(raw);
    if (!event.success) return;
    if (event.data.type === "conversation.updated") {
      const row = chatConversationSchema.safeParse(event.data.data);
      if (row.success) {
        // Apply before replacement: replacement already contains the new lastSeq.
        if (row.data.lastMessage)
          updateInboxMessage(
            queryClient,
            row.data.lastMessage,
            row.data.lastMessage.senderId === meId,
          );
        for (const query of queryClient.getQueryCache().findAll({ queryKey: chatKeys.inboxes() })) {
          const sort = sortOfInboxKey(query.queryKey);
          const leaves = leavesScope(scopeOfInboxKey(query.queryKey), row.data, meId);
          queryClient.setQueryData<InboxPage | ChatConversation[]>(query.queryKey, (page) => {
            const next = Array.isArray(page)
              ? replaceInboxRow({ items: page }, row.data, sort)?.items
              : replaceInboxRow(page, row.data, sort);
            const held = (Array.isArray(page) ? page : page?.items)?.find(
              (c) => c.id === row.data.id,
            );
            // A frame older than what the tab holds moves nothing, and removes nothing.
            if (!next || !leaves || !held || isStale(held, row.data)) return next;
            // Left this tab: gone at once; the refetch below sets the count right.
            const items = (Array.isArray(next) ? next : next.items).filter(
              (c) => c.id !== row.data.id,
            );
            return Array.isArray(next) ? items : { ...next, items };
          });
        }
      }
      refresh();
    } else if (event.data.type === "internal-request.updated") {
      // CHAT-HOP-DONG §3.3: to the asker and the person asked — their lists, the bar of that thread, the counts
      invalidate(chatKeys.requests());
      invalidate(chatKeys.counts(), true);
      if (event.data.conversationId)
        invalidate(chatKeys.conversationRequests(event.data.conversationId), true);
    } else if (event.data.type === "message.created") {
      // On the person's own queue a staff message is a note that mentions them (`StaffChatService.note`).
      invalidate(chatKeys.unread(), true);
      const message = chatMessageSchema.safeParse(event.data.data);
      if (message.success)
        updateInboxMessage(queryClient, message.data, message.data.senderId === meId);
      refresh();
      if (message.success && !reading(message.data.conversationId)) {
        toast.info(
          CHAT_REALTIME_LABELS.mentioned(message.data.senderName),
          message.data.body ?? undefined,
        );
      }
    }
  };
  useChatSubscription(enabled ? CHAT_DESTINATIONS.inbox : null, onEvent);
  useChatSubscription(enabled ? CHAT_DESTINATIONS.userQueue : null, onEvent);
  useOnReconnect(live, () => {
    if (enabled) refresh();
  });
}

/**
 * The open conversation: its messages (both topics: customer-visible and staff-only) and its detail. Subscribe only
 * once the GET found it (`enabled`): the BE answers a SUBSCRIBE to an unknown conversation by closing the socket.
 */
export function useConversationRealtime(id: string, enabled: boolean) {
  const queryClient = useQueryClient();
  const meId = useAuthStore((state) => state.user?.userId);
  const invalidate = useCoalescedInvalidate();
  const live = useChatSocketStatus();
  const catchUp = () => {
    invalidate(chatKeys.conversation(id), true);
    invalidate(chatKeys.messages(id), true);
  };
  const onEvent = (raw: unknown) => {
    const event = chatEventSchema.safeParse(raw);
    if (!event.success || (event.data.conversationId && event.data.conversationId !== id)) return;
    const { type, data } = event.data;
    if (type === "message.created" || type === "message.updated") {
      const parsed = chatMessageSchema.safeParse(data);
      if (!parsed.success) return catchUp();
      // A customer-visible push carries the customer's view of its deal (null for one not sent yet): keep the deal any
      // read of this conversation already holds for it
      const known = parsed.data.deal
        ? null
        : knownDealIn(
            queryClient
              .getQueriesData({ queryKey: chatKeys.messages(id) })
              .map(([, cached]) => cached),
            parsed.data.id,
          );
      const message = { data: known ? { ...parsed.data, deal: known } : parsed.data };
      if (type === "message.created")
        updateInboxMessage(queryClient, message.data, message.data.senderId === meId);
      queryClient.setQueryData<ChatMessagePage>(chatKeys.messages(id), (page) =>
        upsertMessage(page, message.data),
      );
      // Chat by deal: a page read through one deal, and the deal counts, come from the BE (its filter decides)
      invalidate(chatKeys.dealPages(id));
      invalidate(chatKeys.deals(id), true);
      if (type === "message.updated") {
        for (const key of [chatKeys.older(id), chatKeys.gap(id)]) {
          queryClient.setQueryData<MessagePages>(key, (pages) =>
            replaceMessageInPages(pages, message.data),
          );
        }
      } else {
        // lastSeq / unread (mark read), and a first answer moves the status.
        invalidate(chatKeys.conversation(id), true);
      }
    } else if (type === "conversation.updated") {
      // The customer's view of it: the detail (buttons, nextStatuses) comes from the staff GET only; D12.2 the log
      // lines of the move, and the thread's internal questions
      invalidate(chatKeys.conversation(id), true);
      invalidate(chatKeys.events(id), true);
      invalidate(chatKeys.conversationRequests(id), true);
    }
    // `message.read`, `typing`: nothing on this screen shows them.
  };
  // C-7: after the BE closed the socket for access (4001/4002) both topics come back only if the GET still finds the
  // conversation; a 404 shows the "no longer yours" notice instead of a refused SUBSCRIBE.
  const stillReadable = useCallback(async () => {
    try {
      await queryClient.fetchQuery({
        queryKey: chatKeys.conversation(id),
        queryFn: ({ signal }) => getConversation(id, signal),
        staleTime: 0,
      });
      return true;
    } catch {
      return false;
    }
  }, [id, queryClient]);
  useChatSubscription(enabled ? CHAT_DESTINATIONS.conversation(id) : null, onEvent, stillReadable);
  useChatSubscription(enabled ? CHAT_DESTINATIONS.staff(id) : null, onEvent, stillReadable);
  useOnReconnect(live, () => {
    if (enabled) catchUp();
  });
}
