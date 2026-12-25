"use client";

import { cn } from "cn";

import { CHAT_INBOX_LABELS } from "@/constants/labels-chat";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { owedOf } from "../lifecycle";

import type { ChatCustomerOverview } from "../schemas";

/**
 * Open installments of the receivables card (S18, the mockup's `.debt .ln`): the contract on the left with its "đợt" and due
 * date on one line under it, the amount still owed at the right edge, mono tabular. An overdue line says so in words.
 */
export function OwingInstallments({
  installments,
}: {
  installments: ChatCustomerOverview["installments"];
}) {
  return (
    <ul className="text-[0.8125rem]">
      {installments.map((item) => (
        <li
          key={item.id}
          className="border-border-default flex items-baseline justify-between gap-3 border-t border-dashed py-1.5"
        >
          <div className="min-w-0">
            <div className="text-ink-primary break-all">
              {item.contractNumber ?? item.orderNumber}
            </div>
            <div
              className={cn(
                "text-xs",
                item.overdue ? "text-danger font-medium" : "text-ink-tertiary",
              )}
            >
              {[
                CHAT_INBOX_LABELS.installment(item.seq),
                item.dueDate && CHAT_INBOX_LABELS.dueOn(formatDate(item.dueDate)),
                item.overdue && CHAT_INBOX_LABELS.overdue.toLowerCase(),
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </div>
          <span className="text-ink-primary shrink-0 font-[family-name:var(--font-mono)] text-[0.8125rem] whitespace-nowrap tabular-nums">
            {formatMoney(owedOf(item), item.currency)}
          </span>
        </li>
      ))}
    </ul>
  );
}
