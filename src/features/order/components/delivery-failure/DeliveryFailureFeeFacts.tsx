import Link from "next/link";

import { DELIVERY_FAILURE_CASE_LABELS, FEE_BEARER_LABELS, REDELIVERY_LABELS } from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import { formatMoney } from "@/lib/format";

import { Notice } from "@/components/shared/Notice";

import { redeliveryFeeStateText } from "../../delivery-failure-display";

import type { PermissionCode } from "@/lib/auth";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

const L = DELIVERY_FAILURE_CASE_LABELS;

/**
 * Phí của ca (§2.B): phí giao lại đã nhập (chưa VAT → VAT → tổng; số gợi ý lúc quyết), trạng thái phí theo
 * `redeliveryFeeState` (KHÔNG tự suy), số khách đã trả phải hoàn tay (§2.L), và phí huỷ khi chấm dứt. Số gợi ý là chi phí
 * nội bộ — chỉ back-office.
 */
export function DeliveryFailureFeeFacts({
  failure,
  currency,
  laterCaseOpen,
  can,
}: {
  failure: DeliveryFailureCase;
  currency: string;
  /** Đơn còn ca khác chưa đóng: phí `DROPPED` lúc này còn có thể đổi. */
  laterCaseOpen: boolean;
  can: (code: PermissionCode) => boolean;
}) {
  const money = (amount: number) => formatMoney(amount, currency);
  const net = failure.redeliveryFeeNet;
  const state = redeliveryFeeStateText(failure, currency, laterCaseOpen);
  const terminated = failure.terminationBasis !== null;
  if (net === null && state === null && failure.redeliveryFeeRefundOwed <= 0 && !terminated) {
    return null;
  }
  const installmentHref =
    failure.redeliveryFeeState === "CHARGED" &&
    failure.feeInstallmentId &&
    can(PAYMENT_INSTALLMENT_PERMISSIONS.read)
      ? PAYMENT_ROUTES.installments.detail(failure.feeInstallmentId)
      : null;
  return (
    <div className="space-y-1.5 text-[0.8125rem]">
      {net !== null && (
        <p>
          <span className="text-ink-secondary">{L.fee}: </span>
          <span className="text-ink-primary font-mono tabular-nums">
            {L.feeValue(
              money(net),
              failure.redeliveryFeeTaxRate,
              failure.redeliveryFeeTotal === null ? null : money(failure.redeliveryFeeTotal),
            )}
          </span>
          {failure.redeliveryFeeSuggested !== null && (
            <span className="text-ink-tertiary tabular-nums">
              {` · ${L.feeSuggested(money(failure.redeliveryFeeSuggested))}`}
            </span>
          )}
        </p>
      )}
      {state && (
        <p className="text-ink-secondary">
          {state}
          {installmentHref && (
            <Link
              href={installmentHref}
              className="text-accent-text ml-2 underline-offset-2 hover:underline"
            >
              {L.feeInstallment}
            </Link>
          )}
        </p>
      )}
      {failure.redeliveryFeeRefundOwed > 0 && (
        <Notice tone="warning">{L.refundOwed(money(failure.redeliveryFeeRefundOwed))}</Notice>
      )}
      {terminated && failure.terminationBasis && (
        <p>
          <span className="text-ink-secondary">{L.termination}: </span>
          <span className="text-ink-primary">
            {REDELIVERY_LABELS.termination.bases[failure.terminationBasis]}
          </span>
          {failure.terminationFee !== null && failure.terminationFee > 0 && (
            <span className="text-ink-tertiary tabular-nums">
              {` · ${L.terminationFee(
                money(failure.terminationFee),
                failure.terminationFeeBearer
                  ? FEE_BEARER_LABELS.options[failure.terminationFeeBearer]
                  : "—",
              )}`}
            </span>
          )}
        </p>
      )}
    </div>
  );
}
