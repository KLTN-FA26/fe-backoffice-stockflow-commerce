"use client";

import { CONTRACT_SCHEDULE_LABELS } from "@/constants/labels-contract-schedule";
import { formatMoney } from "@/lib/format/money";
import { NoticeStrip, NoticeStripActions } from "@/components/shared/NoticeStrip";
import { Button } from "@/components/ui/button";

import { creditWarningText } from "../../sales-contract-rules";

import type { SalesContract } from "../../sales-contract-schemas";

const L = CONTRACT_SCHEDULE_LABELS.credit;

/**
 * Cảnh báo tín dụng trên hợp đồng nháp (BE `creditWarning`, 15 BR-11 — cảnh báo, không chặn): vì sao, và GỬI lúc này sẽ
 * phải chờ Kế toán duyệt (BE PR #486) — nói thẳng trên trang, không giấu trong tooltip. Hai hướng "Sửa lịch trả" (mở
 * editor) / "Gửi duyệt" (hộp thoại gửi).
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
    <NoticeStrip
      tone="warning"
      action={
        (onEdit || onSend) && (
          <NoticeStripActions>
            {onEdit && (
              <Button type="button" size="sm" variant="outline" onClick={onEdit}>
                {L.edit}
              </Button>
            )}
            {onSend && (
              <Button type="button" size="sm" variant="outline" onClick={onSend}>
                {L.send}
              </Button>
            )}
          </NoticeStripActions>
        )
      }
    >
      {creditWarningText(warning, money)} {L.waits}
    </NoticeStrip>
  );
}
