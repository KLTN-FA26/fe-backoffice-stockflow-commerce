"use client";

import {
  ADMIN_ROUTES,
  CHAT_CONTEXT_LABELS,
  ORDER_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";
import { CHAT_CONTEXT_PANE_LABELS as L } from "@/constants/labels-chat-workspace";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { Button } from "@/components/ui/button";

import { contextStatusLabel } from "../../selectors";

import { ContextSection } from "./ContextSection";

import type { PermissionCode } from "@/lib/auth";
import type { ChatConversation } from "../../schemas";

/** Where a context document opens, with the page's VIEW_PAGE (AUTH-8); other kinds show the label only. */
function contextLink(
  kind: string,
  refId: string,
): { href: string; permission: PermissionCode } | null {
  if (kind === "QUOTE")
    return { href: ADMIN_ROUTES.quotes.detail(refId), permission: QUOTE_PERMISSIONS.viewPage };
  if (kind === "ORDER")
    return { href: ADMIN_ROUTES.orders.detail(refId), permission: ORDER_PERMISSIONS.viewPage };
  return null;
}

/** §4.2 `ContextDocumentsCard`: the documents the conversation is about, and "Gắn chứng từ" (S13). */
export function ContextDocumentsCard({
  conversation,
  canAttach,
  onAttach,
}: {
  conversation: ChatConversation;
  canAttach: boolean;
  onAttach: () => void;
}) {
  return (
    <ContextSection
      title={L.documents}
      action={
        canAttach && (
          <Button
            variant="ghost"
            size="sm"
            className="text-accent-text h-6 px-1.5 text-xs"
            onClick={onAttach}
          >
            {L.attach}
          </Button>
        )
      }
    >
      {conversation.contexts.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{L.noDocuments}</p>
      ) : (
        <ul className="space-y-1.5 text-[0.8125rem]">
          {conversation.contexts.map((context) => {
            const link = contextLink(context.kind, context.refId);
            const label = context.label ?? "";
            return (
              <li key={context.id} className="flex flex-wrap items-baseline gap-x-1.5">
                <span className="text-ink-tertiary text-xs">
                  {CHAT_CONTEXT_LABELS[context.kind] ?? ""}
                </span>
                {link ? (
                  <PermittedLink
                    permission={link.permission}
                    href={link.href}
                    className="text-accent-text font-[family-name:var(--font-mono)] hover:underline"
                    plainClassName="font-[family-name:var(--font-mono)]"
                  >
                    {label}
                  </PermittedLink>
                ) : (
                  <span className="text-ink-primary font-[family-name:var(--font-mono)]">
                    {label}
                  </span>
                )}
                {context.status && (
                  <span className="text-ink-tertiary text-xs">
                    · {contextStatusLabel(context.kind, context.status)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </ContextSection>
  );
}
