"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";

import { CHAT_CONTEXT_PANE_LABELS as L } from "@/constants/labels-chat-workspace";
import { formatMoney } from "@/lib/format/money";
import { Button } from "@/components/ui/button";

import { OwingInstallments } from "../OwingInstallments";
import { TransferDetailsDialog } from "../TransferDetailsDialog";

import { ContextSection } from "./ContextSection";

import type { ChatCustomerOverview } from "../../schemas";

/**
 * D13 "Công nợ khách hàng": the BE's receivable standing over ALL open items (never summed here — the installment list
 * is capped at 10), the overdue part in words, the open installments, and "Gửi thông tin chuyển khoản" (S18).
 */
export function ReceivablesCard({
  conversationId,
  overview,
  canSend,
}: {
  conversationId: string;
  overview: ChatCustomerOverview;
  canSend: boolean;
}) {
  const [open, setOpen] = useState(false);
  const receivable = overview.receivable;
  const owing = overview.installments;
  const nothing = (!receivable || receivable.outstanding <= 0) && owing.length === 0;
  return (
    <ContextSection title={L.receivables}>
      {nothing ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{L.noReceivable}</p>
      ) : (
        <>
          {receivable && (
            <div>
              <p className="text-ink-tertiary text-xs">{L.outstanding}</p>
              <p className="text-ink-primary mt-0.5 font-[family-name:var(--font-mono)] text-[1.625rem] leading-tight font-bold tracking-tight tabular-nums">
                {formatMoney(receivable.outstanding, receivable.currency)}
              </p>
              <p className="text-ink-tertiary mt-1 text-xs">{L.openCount(receivable.openCount)}</p>
              {receivable.overdue > 0 && (
                <p className="text-danger mt-1 flex items-center gap-1 text-xs font-medium">
                  <AlertTriangle aria-hidden className="size-3" />
                  {L.overdue(formatMoney(receivable.overdue, receivable.currency))}
                </p>
              )}
            </div>
          )}
          <OwingInstallments installments={owing} />
          {canSend && owing.length > 0 && (
            <Button
              variant="outline"
              className="h-9 w-full rounded-[var(--r-md)]"
              onClick={() => setOpen(true)}
            >
              {L.sendTransfer}
            </Button>
          )}
        </>
      )}
      <TransferDetailsDialog
        conversationId={conversationId}
        installments={owing}
        open={open}
        onOpenChange={setOpen}
      />
    </ContextSection>
  );
}
