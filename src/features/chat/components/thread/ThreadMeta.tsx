"use client";

import { CHAT_THREAD_LABELS, CHAT_WAITING_FOR_LABELS } from "@/constants/labels-chat-workspace";

import { hasActiveOwner, salesOwnerLine } from "@/lib/references/sales-owner-access";
import { useSalesOwner } from "@/lib/references/sales-owner-queries";

import { SalesOwnerLine } from "@/components/backoffice/SalesOwnerNotes";

import { shortCustomerName, shortName, statusChip } from "../../selectors-workspace";
import { ChatStatusPill } from "../ChatStatusPill";

import type { ChatConversation } from "../../schemas";

/**
 * The line under the thread's title: status pill naming who is waited on, customer, subject, agent, and the customer's
 * sales owner. One person is named once: the owner is left out when it only repeats the agent (the same person, nobody
 * covering — or nobody at all, which both would word the same).
 */
export function ThreadMeta({
  conversation,
  meId,
}: {
  conversation: ChatConversation;
  meId: string | null;
}) {
  const chip = statusChip(conversation, meId);
  const owner = useSalesOwner(conversation.customerId).data;
  const waitingName = conversation.waitingFor?.name;
  const agent = conversation.assignedAgentName
    ? CHAT_THREAD_LABELS.owner(conversation.assignedAgentName)
    : CHAT_THREAD_LABELS.unassigned;
  const isAgent =
    !!owner &&
    hasActiveOwner(owner) &&
    !owner.cover?.name?.trim() &&
    !!conversation.assignedAgentName &&
    owner.salesOwnerId === conversation.assignedAgentId;
  return (
    <div className="text-ink-tertiary mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
      <ChatStatusPill toneKey={chip.toneKey} label={chip.label} className="shrink-0 py-0" />
      {conversation.customerName && (
        <span className="text-ink-secondary truncate">
          {shortCustomerName(conversation.customerName)}
        </span>
      )}
      {conversation.subject && (
        <span className="text-ink-secondary truncate">{conversation.subject}</span>
      )}
      <span className="truncate">{agent}</span>
      {conversation.status === "ESCALATED" && conversation.escalatedToName && (
        <span className="truncate">
          {CHAT_THREAD_LABELS.escalatedTo(conversation.escalatedToName)}
        </span>
      )}
      {conversation.waitingOn === "INTERNAL" && waitingName && (
        <span className="truncate">
          {CHAT_WAITING_FOR_LABELS.INTERNAL(shortName(waitingName) ?? waitingName)}
        </span>
      )}
      {!isAgent && salesOwnerLine(owner) !== agent && (
        <SalesOwnerLine customerId={conversation.customerId} className="min-w-0" />
      )}
    </div>
  );
}
