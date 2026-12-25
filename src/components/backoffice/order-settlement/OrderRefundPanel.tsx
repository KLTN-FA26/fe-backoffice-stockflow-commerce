"use client";

import Link from "next/link";
import { Info } from "lucide-react";

import { ORDER_SETTLEMENT_LABELS, SETTLEMENT_READINESS_LABELS } from "@/constants";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { formatMoney } from "@/lib/format";
import { OrderPayablesSection } from "@/features/payment";
import { DetailPanel } from "@/components/shared/DetailPanel";

import type { useOrderRefund } from "@/features/payment";

const L = ORDER_SETTLEMENT_LABELS.refund;
const R = SETTLEMENT_READINESS_LABELS;

type RefundView = NonNullable<ReturnType<typeof useOrderRefund>["data"]>;

/**
 * Money that goes back to the customer (docs 15 §4.5): shown when there is something to refund, when the customer still
 * owes a fee (`feeOwed`, SF money M-4), or when the order says "Hoàn tiền một phần" and nothing was in fact refunded (audit
 * r2 M-6, data from before BE-45). There is no waived shipping fee any more: the price includes it (QUYET-DINH 18/12).
 */
export function OrderRefundPanel({
  refund,
  orderId,
  status,
}: {
  refund: RefundView;
  orderId: string;
  status: string;
}) {
  const owed = refund.feeOwed ?? 0;
  const nothingWentBack = status === "Partially Refunded" && refund.refunded === 0;
  if (refund.refundable <= 0 && owed <= 0 && !nothingWentBack) return null;
  const summary = [
    refund.refundable > 0 ? null : R.nothingToRefund,
    owed > 0 ? L.feeOwed(formatMoney(owed, refund.currency)) : null,
  ].filter(Boolean);
  return (
    <DetailPanel
      title={L.title}
      actions={
        <Link
          className="text-accent-text text-[0.8125rem] font-medium hover:underline"
          href={PAYMENT_ROUTES.refunds.ofOrder(orderId)}
        >
          {L.open}
        </Link>
      }
    >
      <div className="space-y-3 text-[0.8125rem]">
        {summary.length > 0 && <p className="text-ink-secondary">{summary.join(" · ")}</p>}
        {/* P8 (BR-39, docs 15 §5.2): four figures, then each amount owed with the customer's choice (Sale, TT-11) */}
        {refund.refundable > 0 && <OrderPayablesSection orderId={orderId} />}
        {nothingWentBack && (
          <p className="text-ink-secondary flex gap-1.5">
            <Info className="text-ink-tertiary mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {R.noRefundDespiteStatus}
          </p>
        )}
      </div>
    </DetailPanel>
  );
}
