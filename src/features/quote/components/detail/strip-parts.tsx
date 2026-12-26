"use client";

import { FilePlus2, MessageSquare, Pencil } from "lucide-react";
import Link from "next/link";

import {
  ADMIN_ROUTES,
  CHAT_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  QUOTE_PERMISSIONS,
  QUOTE_PRICE_REVIEW_LABELS,
} from "@/constants";

import { useCan } from "@/lib/auth/components/Can";

import { useQuoteConversation } from "@/features/quote/queries";

import { DETAIL_ACTION_CLASS } from "@/components/shared/DetailSection";
import { Button } from "@/components/ui/button";

import type { QuoteConversation } from "@/features/quote/api";
import type { Quote } from "@/features/quote/types";

export const LINK_BUTTON = `${DETAIL_ACTION_CLASS.outline} w-auto shrink-0 gap-1.5`;
export const PRIMARY_LINK_BUTTON = `${DETAIL_ACTION_CLASS.primary} w-auto shrink-0 gap-1.5`;

export function EditQuoteLink({ quoteId }: { quoteId: string }) {
  const canEdit = useCan(QUOTE_PERMISSIONS.update);
  if (!canEdit) return null;
  return (
    <Button asChild size="sm" variant="outline" className={LINK_BUTTON}>
      <Link href={ADMIN_ROUTES.quotes.edit(quoteId)}>
        <Pencil className="size-3.5" aria-hidden="true" />{" "}
        {QUOTE_PRICE_REVIEW_LABELS.notice.editQuote}
      </Link>
    </Button>
  );
}

/**
 * The conversation a quote is answered in while it waits on its customer, for a reader of chats. The strip offers it as
 * the way on; when it is the quote's own, the header's menu leaves its "Mở chat" out (NV-16: one button per conversation
 * on the page).
 */
export function useWaitingConversation(quote: Quote): QuoteConversation | null {
  const canChat = useCan(CHAT_PERMISSIONS.read);
  const waitsOnCustomer = quote.status === "SENT" || quote.status === "CHANGES_REQUESTED";
  const conversation = useQuoteConversation(quote, canChat && waitsOnCustomer);
  return (waitsOnCustomer && conversation.data) || null;
}

export function ChatLink({ conversationId }: { conversationId: string | undefined }) {
  if (!conversationId) return null;
  return (
    <Button asChild size="sm" variant="outline" className={LINK_BUTTON}>
      <Link href={ADMIN_ROUTES.chat.detail(conversationId)}>
        <MessageSquare className="size-3.5" aria-hidden="true" /> Mở chat
      </Link>
    </Button>
  );
}

/** Báo giá mới bắt đầu từ một yêu cầu xin giá cho đúng khách này (HOP-DONG-API 18/12 §2.4). */
export function NewQuoteLink({ customerId }: { customerId: string }) {
  const canCreate = useCan(PRICING_REQUEST_PERMISSIONS.create);
  if (!canCreate) return null;
  return (
    <Button asChild size="sm" className={PRIMARY_LINK_BUTTON}>
      <Link href={ADMIN_ROUTES.pricingRequests.create({ customerId })}>
        <FilePlus2 className="size-3.5" aria-hidden="true" /> Xin giá mới
      </Link>
    </Button>
  );
}
