"use client";

import { CONTRACT_SCHEDULE_LABELS } from "@/constants/labels-contract-schedule";
import { formatMoney } from "@/lib/format/money";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { creditWarningText } from "../../sales-contract-rules";

import type { SalesContract } from "../../sales-contract-schemas";

/**
 * Cảnh báo tín dụng trên hợp đồng nháp (BE `creditWarning`, 15 BR-11 — cảnh báo, không chặn): GỬI lúc này sẽ phải chờ
 * Kế toán duyệt (BE PR #486). Hai hướng "Sửa lịch thanh toán" (mở editor) / "Gửi Kế toán duyệt" (hộp thoại gửi).
 */
export function ContractCreditWarning({
  contract,
  onEdit,
  onSend,
}: {
  contract: SalesContract;
  onEdit?: () => void;
  onSend?: () => void;
}) {
  const warning = contract.creditWarning;
  if (!warning) return null;
  const money = (amount: number) => formatMoney(amount, contract.totals.currency);
  return (
    <Notice tone="warning">
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="text-ink-primary focus-visible:ring-brand/30 rounded-(--r-sm) font-medium outline-none focus-visible:ring-2"
            >
              {warning.outcome === "OVERDUE"
                ? CONTRACT_SCHEDULE_LABELS.credit.overdue
                : CONTRACT_SCHEDULE_LABELS.credit.exceeded}
            </button>
          </TooltipTrigger>
          <TooltipContent>{creditWarningText(warning, money)}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      {warning.creditLimit != null && (
        <p className="text-ink-secondary mt-1">
          {CONTRACT_SCHEDULE_LABELS.credit.limit}: {money(warning.creditLimit)}
        </p>
      )}
      {(onEdit || onSend) && (
        <div className="mt-2 flex gap-2">
          {onEdit && (
            <Button type="button" size="sm" variant="outline" onClick={onEdit}>
              {CONTRACT_SCHEDULE_LABELS.credit.edit}
            </Button>
          )}
          {onSend && (
            <Button type="button" size="sm" variant="outline" onClick={onSend}>
              {CONTRACT_SCHEDULE_LABELS.credit.send}
            </Button>
          )}
        </div>
      )}
    </Notice>
  );
}
