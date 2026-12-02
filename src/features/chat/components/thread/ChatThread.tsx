"use client";

import { useEffect } from "react";
import Link from "next/link";

import { ADMIN_ROUTES, CHAT_PERMISSIONS } from "@/constants";
import { CHAT_READ_SCOPE_LABELS } from "@/constants/labels-chat";
import { CHAT_LIST_LABELS, CHAT_THREAD_LABELS } from "@/constants/labels-chat-workspace";
import { usePermissionChecker } from "@/lib/auth";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { Button } from "@/components/ui/button";

import { chatErrorMessage, isConversationGone, useMarkRead } from "../../mutations";
import { useConversation } from "../../queries";
import { useConversationRealtime } from "../../realtime";

import { ThreadSkeleton } from "./ThreadSkeleton";
import { ThreadView } from "./ThreadView";

import type { ReactNode } from "react";
import type { ChatConversationScreenProps } from "../../assistant-slot";

/**
 * The thread pane + customer context of the workspace (§4.1): `/admin/chat/{id}`. Loads the conversation, marks it
 * read as messages arrive (the marker never goes back), listens on its socket topics, names the breadcrumb.
 */
export function ChatThread({ id, assistantSlot }: ChatConversationScreenProps) {
  const can = usePermissionChecker();
  const canRead = can(CHAT_PERMISSIONS.read);
  const conversation = useConversation(id, canRead);
  const gone = conversation.isError && isConversationGone(conversation.error);
  useConversationRealtime(id, conversation.isSuccess);
  const { mutate: markRead } = useMarkRead();
  const lastSeq = conversation.data?.lastSeq ?? 0;
  const unread = conversation.data?.unread ?? 0;
  useBreadcrumbLabel(
    id,
    conversation.data?.customerName ?? conversation.data?.subject ?? undefined,
  );
  useEffect(() => {
    if (unread > 0 && can(CHAT_PERMISSIONS.update)) markRead({ id, seq: lastSeq });
  }, [can, id, lastSeq, markRead, unread]);

  if (!canRead) return <Centered>{CHAT_THREAD_LABELS.readOnly}</Centered>;
  if (conversation.isPending) return <ThreadSkeleton />;
  if (gone)
    // C-2 (QUYET-DINH A2): not readable = not there; retrying changes nothing → the way back only
    return (
      <Centered>
        {CHAT_READ_SCOPE_LABELS.notFound}.{" "}
        <Link
          href={ADMIN_ROUTES.chat.list}
          className="text-accent-text font-medium hover:underline"
        >
          {CHAT_READ_SCOPE_LABELS.backToInbox}
        </Link>
      </Centered>
    );
  if (conversation.isError)
    return (
      <Centered>
        {chatErrorMessage(conversation.error)}{" "}
        <Button size="sm" variant="outline" onClick={() => void conversation.refetch()}>
          {CHAT_LIST_LABELS.retry}
        </Button>
      </Centered>
    );
  return <ThreadView data={conversation.data} assistantSlot={assistantSlot} />;
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="text-ink-secondary m-auto max-w-md px-6 py-10 text-center text-[0.8125rem]"
    >
      {children}
    </div>
  );
}
