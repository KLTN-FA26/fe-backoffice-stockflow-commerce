import {
  DELIVERY_FAILURE_CASE_LABELS,
  DELIVERY_FAILURE_LABELS,
  ORDER_DELIVERY_FAILURE_LABELS,
} from "@/constants";
import { StatusDot } from "@/components/shared/StatusDot";

import { deliveryFailureCaseDisplay } from "../../delivery-failure-display";

import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

/**
 * Trạng thái ca (§2.B): tone theo status-map, nhãn riêng của lô hàng hoàn về — theo `status` + `awaitingReceipt` /
 * `awaitingDecision` / `releasedAt` / `closure`; không thêm trạng thái mới vào status-map.
 */
export function DeliveryFailureStatus({
  failure,
}: {
  failure: Pick<
    DeliveryFailureCase,
    | "status"
    | "closure"
    | "awaitingReceipt"
    | "awaitingDecision"
    | "releasedAt"
    | "failureReason"
    | "legacy"
  >;
}) {
  const display = deliveryFailureCaseDisplay(failure);
  return <StatusDot domain="shipment" status={display.tone} label={display.label} />;
}

const CHIP = "rounded-[var(--r-sm)] px-1.5 py-0.5 text-xs font-medium";

/** Huy hiệu "Quá hạn" (đỏ) / "HĐ chưa có điều khoản" (trung tính) — cùng kiểu chip "Trễ" của lịch giao. */
export function DeliveryFailureFlags({
  failure,
}: {
  failure: Pick<DeliveryFailureCase, "overdue" | "contractHasFailedDeliveryClause" | "status">;
}) {
  const L = DELIVERY_FAILURE_CASE_LABELS;
  const open = failure.status === "OPEN";
  return (
    <>
      {open && failure.overdue && (
        <span
          className={`${CHIP} text-danger bg-[color-mix(in_srgb,var(--danger)_12%,transparent)]`}
        >
          {L.overdue}
        </span>
      )}
      {open && !failure.contractHasFailedDeliveryClause && (
        <span className={`${CHIP} bg-bg-muted text-ink-secondary`}>{L.noClause}</span>
      )}
    </>
  );
}

/** Lý do giao thất bại (BE `DeliveryFailureReason`); mã lạ → "Không rõ". */
export function failureReasonLabel(reason: DeliveryFailureCase["failureReason"]): string {
  return reason === "UNKNOWN"
    ? DELIVERY_FAILURE_LABELS.statusLabels.UNKNOWN
    : ORDER_DELIVERY_FAILURE_LABELS[reason];
}
