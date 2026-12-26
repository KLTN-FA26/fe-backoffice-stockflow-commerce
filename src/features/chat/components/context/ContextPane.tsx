"use client";

import { CHAT_LIST_LABELS, CHAT_CONTEXT_PANE_LABELS as L } from "@/constants/labels-chat-workspace";
import { formatPhone } from "@/lib/format";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { EmailText } from "@/components/shared/EmailText";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { openDocuments } from "../../inbox-view";
import { chatErrorMessage } from "../../mutations";
import { useCustomerOverview } from "../../queries";
import { customerInitials } from "../../selectors-workspace";
import { ChatAvatar } from "../ChatAvatar";
import { DealDossier } from "../deals/DealDossier";
import { ProjectDossier } from "../projects/ProjectDossier";
import { ContextDocumentsCard } from "./ContextDocumentsCard";
import { OpenOrdersCard } from "./OpenOrdersCard";
import { ReceivablesCard } from "./ReceivablesCard";

import type { ChatConversation } from "../../schemas";
import type { ReactNode } from "react";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-ink-tertiary text-xs">{label}</dt>
      <dd className="text-ink-primary mt-px text-[0.8125rem] break-words">{children}</dd>
    </div>
  );
}

/**
 * The customer beside the thread (§4.2 `ContextPane`, D13, the mockup's `.ctx`): profile (name, code / MST, contact,
 * phone · e-mail), open orders, receivables, documents of the conversation. Chat by deal (owner decision 2026-12-05): the
 * dossier is grouped by deal (`DealDossier`, from the conversation's deals), for a project's conversation and a general
 * one alike; a project's conversation keeps its project dossier (`ProjectDossier`) below the deals.
 */
export function ContextPane({
  conversation,
  canSend,
  canAttach,
  onAttach,
}: {
  conversation: ChatConversation;
  canSend: boolean;
  canAttach: boolean;
  onAttach: () => void;
}) {
  const overview = useCustomerOverview(conversation.customerId);
  const data = overview.data;
  const name = data?.name ?? conversation.customerName ?? "—";
  const phone = data?.phone ? formatPhone(data.phone) : null;
  const email = data?.email;
  return (
    <div className="space-y-4 px-5 py-5">
      <h3 className="text-ink-primary text-[0.9375rem] font-semibold">{L.title}</h3>
      {overview.isPending ? (
        <div className="space-y-2" aria-hidden>
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : overview.isError ? (
        <div role="alert" className="space-y-2 text-[0.8125rem]">
          <p className="text-ink-primary">{chatErrorMessage(overview.error)}</p>
          <Button size="sm" variant="outline" onClick={() => void overview.refetch()}>
            {CHAT_LIST_LABELS.retry}
          </Button>
        </div>
      ) : data ? (
        <>
          <div className="flex items-center gap-3">
            <ChatAvatar initials={customerInitials(name)} size="lg" />
            <div className="min-w-0">
              <p className="leading-snug">
                <CustomerName
                  id={conversation.customerId}
                  name={data.name ?? conversation.customerName}
                  className="text-ink-primary font-semibold"
                />
              </p>
              <p className="text-ink-tertiary mt-0.5 font-[family-name:var(--font-mono)] text-xs">
                {data.taxCode ? L.taxCode(data.taxCode) : data.code}
              </p>
            </div>
          </div>
          <dl className="space-y-3">
            {/* A company's code is its tax code, already under its name */}
            {data.taxCode && data.code && data.code !== data.taxCode && (
              <Fact label={L.code}>{data.code}</Fact>
            )}
            {data.contactName && <Fact label={L.contact}>{data.contactName}</Fact>}
            {(phone || email) && (
              <Fact label={L.phoneEmail}>
                {phone && <span className="block tabular-nums">{phone}</span>}
                {email && <EmailText email={email} className="block" />}
              </Fact>
            )}
          </dl>
          <OpenOrdersCard
            conversation={conversation}
            orders={data.openOrders ?? openDocuments(data).orders}
          />
          <ReceivablesCard conversationId={conversation.id} overview={data} canSend={canSend} />
        </>
      ) : null}
      <DealDossier projectId={conversation.project?.id} />
      {conversation.project && (
        <ProjectDossier projectId={conversation.project.id} customerId={conversation.customerId} />
      )}
      <ContextDocumentsCard conversation={conversation} canAttach={canAttach} onAttach={onAttach} />
    </div>
  );
}
