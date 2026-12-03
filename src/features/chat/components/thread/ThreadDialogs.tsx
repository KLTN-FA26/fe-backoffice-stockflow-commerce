"use client";

import { CHAT_STATUS_MENU_LABELS } from "@/constants";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import { AssignDialog } from "../AssignDialog";
import { AskInternalDialog } from "../dialogs/AskInternalDialog";
import { AttachContextDialog } from "../dialogs/AttachContextDialog";
import { EscalateDialog } from "../dialogs/EscalateDialog";
import { MergeDialog } from "../dialogs/MergeDialog";
import { SnoozeDialog } from "../dialogs/SnoozeDialog";

import type { ConversationActions } from "../../actions";
import type { ChatConversation } from "../../schemas";
import type { ThreadActionsState, ThreadDialog } from "./use-thread-actions";

/** The dialogs of the thread, mounted once; `state.dialog` says which is open. */
export function ThreadDialogs({
  conversation,
  actions,
  state,
}: {
  conversation: ChatConversation;
  actions: ConversationActions;
  state: ThreadActionsState;
}) {
  const id = conversation.id;
  const is = (name: ThreadDialog) => state.dialog === name;
  const toggle = (name: ThreadDialog) => (open: boolean) => state.setDialog(open ? name : null);
  return (
    <>
      <AssignDialog
        conversationId={id}
        currentAgentId={conversation.assignedAgentId}
        mode={actions.assign ? "assign" : "transfer"}
        open={is("transfer")}
        onOpenChange={toggle("transfer")}
      />
      <ConfirmDialog
        open={is("resolve")}
        onOpenChange={toggle("resolve")}
        title={CHAT_STATUS_MENU_LABELS.resolveTitle}
        description={CHAT_STATUS_MENU_LABELS.resolveDescription}
        confirmLabel={CHAT_STATUS_MENU_LABELS.resolveConfirm}
        variant="default"
        loading={state.pending}
        closeOnConfirm={false}
        onConfirm={state.resolve}
      />
      <AskInternalDialog
        conversation={conversation}
        open={is("askInternal")}
        onOpenChange={toggle("askInternal")}
      />
      <EscalateDialog conversationId={id} open={is("escalate")} onOpenChange={toggle("escalate")} />
      <SnoozeDialog conversationId={id} open={is("snooze")} onOpenChange={toggle("snooze")} />
      <MergeDialog conversationId={id} open={is("merge")} onOpenChange={toggle("merge")} />
      <AttachContextDialog
        conversation={conversation}
        open={is("attach")}
        onOpenChange={toggle("attach")}
      />
    </>
  );
}
