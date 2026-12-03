"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES } from "@/constants";
import { CHAT_REOPEN_LABELS } from "@/constants/labels-chat-actions";
import { CHAT_THREAD_LABELS } from "@/constants/labels-chat-workspace";
import { useAuthStore } from "@/lib/auth";
import { toast } from "@/components/shared/Toast";

import { isEnded } from "../../lifecycle";
import { useChangeStatus, useChatFailure, useClaimConversation } from "../../mutations";
import { useReopen, useTakeOver, useUnsnooze } from "../../mutations-workspace";

import type { SalesOwnerAccess } from "@/lib/references/sales-owner-access";
import type { ConversationActions } from "../../actions";
import type { ChatConversation } from "../../schemas";

/** The thread's dialogs; one open at a time. */
export type ThreadDialog =
  "transfer" | "resolve" | "askInternal" | "escalate" | "snooze" | "merge" | "attach" | null;

/**
 * The commands of the thread header and its ⋯ menu: the ones that run at once (claim, take over, wait for the
 * customer, resume, unsnooze, reopen) and the dialog that is open. Errors are toasted in the BE's Vietnamese words.
 */
export function useThreadActions(conversation: ChatConversation) {
  const router = useRouter();
  const meId = useAuthStore((state) => state.user?.userId ?? null);
  const failure = useChatFailure();
  const [dialog, setDialog] = useState<ThreadDialog>(null);
  const claim = useClaimConversation();
  const change = useChangeStatus();
  const takeOver = useTakeOver();
  const unsnooze = useUnsnooze();
  const reopen = useReopen();
  const onError = (error: unknown) => toast.error(failure(error));
  const id = conversation.id;
  return {
    dialog,
    setDialog,
    pending:
      claim.isPending ||
      change.isPending ||
      takeOver.isPending ||
      unsnooze.isPending ||
      reopen.isPending,
    claim: () => claim.mutate({ id }, { onError }),
    // D6.3 "Tiếp quản" = the existing assignment with the supervisor's own id
    takeOver: () => meId && takeOver.mutate({ id, agentId: meId }, { onError }),
    waitCustomer: () => change.mutate({ id, status: "WAITING_ON_CUSTOMER" }, { onError }),
    resume: () => change.mutate({ id, status: "ACTIVE" }, { onError }),
    resolve: () =>
      change.mutate({ id, status: "RESOLVED" }, { onError, onSuccess: () => setDialog(null) }),
    unsnooze: () => unsnooze.mutate({ id }, { onError }),
    // D9: inside the window the same conversation comes back; past it a continuation opens — go there
    reopen: () =>
      reopen.mutate(
        { id },
        {
          onError,
          onSuccess: (next) => {
            toast.success(next.id === id ? CHAT_REOPEN_LABELS.done : CHAT_REOPEN_LABELS.continued);
            if (next.id !== id) router.push(ADMIN_ROUTES.chat.detail(next.id));
          },
        },
      ),
  };
}

export type ThreadActionsState = ReturnType<typeof useThreadActions>;

/** BR-S12: a quote from a request card only for the customer's owner / cover / Sales Manager (UI-only, BE re-checks). */
export function quoteGateOf(
  conversation: Pick<ChatConversation, "status">,
  actions: Pick<ConversationActions, "reply">,
  owner: Pick<SalesOwnerAccess, "mayAct" | "blockedReason">,
  canUpdate: boolean,
) {
  return {
    allowed: actions.reply && owner.mayAct,
    hint: !canUpdate
      ? CHAT_THREAD_LABELS.readOnly
      : isEnded(conversation.status)
        ? CHAT_THREAD_LABELS.ended
        : owner.blockedReason,
  };
}
