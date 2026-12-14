"use client";

import { OFFSET_RECEIPT_LABELS } from "@/constants/labels-payment-credit";
import { CUSTOMER_MONEY_PERMISSIONS } from "@/constants/payment";
import { useCan } from "@/lib/auth/components/Can";
import { formatMoney } from "@/lib/format";

import { useCustomerCredit } from "../../credit-queries";
import { creditStatusLabel } from "../../credit-selectors";
import { InfoRow } from "../primitives";

/**
 * Phiếu đối trừ: khoản trừ nó dùng (BE chỉ gửi `customerCreditId` — mã khoản trừ đọc ở `GET /customer-credits/{id}`,
 * hợp đồng API P8 §E). Không có quyền đọc khoản trừ / đang tải → không hiện dòng (không bao giờ hiện id).
 */
export function OffsetCreditFact({ creditId }: { creditId: string }) {
  const canRead = useCan(CUSTOMER_MONEY_PERMISSIONS.read);
  const credit = useCustomerCredit(creditId, { enabled: canRead });
  if (!credit.data) return null;
  const c = credit.data;
  return (
    <InfoRow label={OFFSET_RECEIPT_LABELS.creditRow}>
      <span className="font-mono">{c.code}</span>
      <span className="text-ink-tertiary block text-xs">
        {`${c.sourceOrderNumber} · ${creditStatusLabel(c.status)} · còn ${formatMoney(c.remaining, c.currency)}`}
      </span>
    </InfoRow>
  );
}
