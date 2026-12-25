"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, MessageSquare, XCircle } from "lucide-react";

import { usePermissionChecker } from "@/lib/auth/components/Can";
import { useSalesOwnerAccess } from "@/lib/references/sales-owner-queries";

import { quoteRequestActions } from "../lifecycle";
import { useOpenChat, useStartQuote } from "../mutations";

import type { LucideIcon } from "lucide-react";
import type { QuoteRequestAction, QuoteRequestActionId } from "../lifecycle";
import type { ProjectQuoteRequest } from "../types";
import type { CloseRequestMutation } from "./CloseRequestDialog";

/** Icon đứng trước chữ của từng thao tác. */
export const REQUEST_ACTION_ICON: Record<QuoteRequestActionId, LucideIcon> = {
  "create-quote": FileText,
  "open-chat": MessageSquare,
  close: XCircle,
};

/**
 * Việc làm được với một yêu cầu báo giá, dùng chung cho dòng của danh sách và đầu trang chi tiết: việc nào hiện, việc nào
 * tắt do `quoteRequestActions` quyết; "Đóng" mở hộp hỏi lại (`closing`), hai việc kia chạy ngay.
 */
export function useQuoteRequestActions(row: ProjectQuoteRequest, close: CloseRequestMutation) {
  const router = useRouter();
  const can = usePermissionChecker();
  const [closing, setClosing] = useState(false);
  const navigate = (href: string) => router.push(href);
  const openChat = useOpenChat(navigate);
  const startQuote = useStartQuote(navigate);
  // BR-S12: "Lập báo giá" chỉ cho người phụ trách / người lo thay / Sales Manager khi khách đã có chủ.
  const owner = useSalesOwnerAccess(row.customerId);

  const busy = (action: QuoteRequestAction) =>
    (action.id === "open-chat" && openChat.isPending) ||
    (action.id === "create-quote" && startQuote.isPending) ||
    // One close hook for the whole list: only this row's close locks this row.
    (action.id === "close" && close.isPending && close.variables?.id === row.id);

  const run = (id: QuoteRequestActionId) => {
    if (id === "open-chat") openChat.mutate(row);
    else if (id === "create-quote") startQuote.mutate(row);
    else {
      close.reset();
      setClosing(true);
    }
  };

  return {
    actions: quoteRequestActions(row, can, owner.blockedReason),
    busy,
    run,
    closing,
    setClosing,
  };
}
