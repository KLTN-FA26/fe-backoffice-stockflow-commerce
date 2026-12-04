"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  CHAT_CONTEXT_LABELS,
  ORDER_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";
import {
  CHAT_INTERNAL_REQUEST_LABELS as L,
  CHAT_INTERNAL_REQUEST_STATUS_LABELS,
  CHAT_INTERNAL_REQUEST_TONE_KEY,
} from "@/constants/labels-chat-actions";
import { formatDateTime } from "@/lib/format/date";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { StatusDot } from "@/components/shared/StatusDot";
import { Button } from "@/components/ui/button";

import { AnswerForm } from "./AnswerForm";

import type { PermissionCode } from "@/lib/auth";
import type { InternalRequest } from "../../schemas";

function documentLink(
  kind: string,
  refId: string,
): { href: string; permission: PermissionCode } | null {
  if (kind === "ORDER")
    return { href: ADMIN_ROUTES.orders.detail(refId), permission: ORDER_PERMISSIONS.viewPage };
  if (kind === "QUOTE")
    return { href: ADMIN_ROUTES.quotes.detail(refId), permission: QUOTE_PERMISSIONS.viewPage };
  if (kind === "PRODUCTION_ORDER")
    return {
      href: ADMIN_ROUTES.productionOrders.detail(refId),
      permission: PRODUCTION_ORDER_PERMISSIONS.viewPage,
    };
  return null;
}

/** The question, its facts and the answer (or the answer form for the person asked). */
export function RequestView({ request }: { request: InternalRequest }) {
  const context = request.context;
  const link = context ? documentLink(context.kind, context.refId) : null;
  const contextLabel = context
    ? `${CHAT_CONTEXT_LABELS[context.kind] ?? ""} ${context.label ?? ""}`.trim()
    : null;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <DetailPanel
        title={L.detailTitle}
        actions={
          <StatusDot
            domain="order"
            status={CHAT_INTERNAL_REQUEST_TONE_KEY[request.status]}
            label={CHAT_INTERNAL_REQUEST_STATUS_LABELS[request.status]}
          />
        }
      >
        <p className="text-ink-primary text-[0.9375rem] leading-relaxed whitespace-pre-line">
          {request.question}
        </p>
        <div className="border-border-default mt-4 border-t pt-4">
          <FactGrid columns={2}>
            <Fact label={L.askedBy}>{request.askedBy.name ?? "—"}</Fact>
            <Fact label={L.askedAt}>{formatDateTime(request.askedAt)}</Fact>
            <Fact label={L.customer}>
              {request.customerName ?? "—"}
              {request.customerCode && (
                <span className="text-ink-tertiary ml-1.5 font-[family-name:var(--font-mono)] text-xs">
                  {request.customerCode}
                </span>
              )}
            </Fact>
            {contextLabel && (
              <Fact label={L.document}>
                {link ? (
                  <PermittedLink
                    permission={link.permission}
                    href={link.href}
                    className="text-accent-text hover:underline"
                  >
                    {contextLabel}
                  </PermittedLink>
                ) : (
                  contextLabel
                )}
              </Fact>
            )}
          </FactGrid>
        </div>
      </DetailPanel>
      <DetailPanel
        title={L.answer}
        actions={
          request.canOpenConversation && (
            <Button asChild variant="outline" size="sm" className="rounded-(--action-radius)">
              <Link href={ADMIN_ROUTES.chat.detail(request.conversationId)}>
                {L.openConversation}
              </Link>
            </Button>
          )
        }
      >
        {request.status === "ANSWERED" ? (
          <div className="space-y-1">
            <p className="text-ink-primary text-[0.875rem] whitespace-pre-line">{request.answer}</p>
            {request.answeredAt && (
              <p className="text-ink-tertiary text-xs">
                {L.answeredAt(formatDateTime(request.answeredAt))}
              </p>
            )}
          </div>
        ) : request.status === "WITHDRAWN" ? (
          <p className="text-ink-secondary text-[0.8125rem]">
            {(request.withdrawnReason && L.withdrawnReasons[request.withdrawnReason]) ?? ""}{" "}
            {request.withdrawnAt && L.withdrawnAt(formatDateTime(request.withdrawnAt))}
          </p>
        ) : request.canAnswer ? (
          <AnswerForm requestId={request.id} />
        ) : (
          <p className="text-ink-tertiary text-[0.8125rem]">
            {CHAT_INTERNAL_REQUEST_STATUS_LABELS.OPEN}
          </p>
        )}
        {!request.canOpenConversation && request.canAnswer && (
          <p className="text-ink-tertiary mt-3 text-xs">{L.noConversationAccess}</p>
        )}
      </DetailPanel>
    </div>
  );
}
