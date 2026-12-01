import { REDELIVERY_LABELS } from "@/constants";
import { formatMoney } from "@/lib/format";

import { decisionLastDay } from "../../delivery-failure-display";
import {
  allowedDeliveryFailureActions,
  terminationContext,
} from "../../delivery-failure-lifecycle";

import { CancelUndeliveredAction } from "./CancelUndeliveredAction";
import { RedeliveryDecisionAction } from "./RedeliveryDecisionAction";
import { WithdrawRedeliveryAction } from "./WithdrawRedeliveryAction";

import type { PermissionCode } from "@/lib/auth";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";
import type { OtherOpenCase } from "./TerminationFields";

const T = REDELIVERY_LABELS.termination;

/** Nhãn ca khác trong hộp thoại chấm dứt: phiếu nhập hàng hoàn, hoặc "hàng đang về" khi chưa có phiếu. */
export function otherOpenCases(
  cases: readonly DeliveryFailureCase[],
  ids: readonly string[],
): OtherOpenCase[] {
  return cases
    .filter((other) => ids.includes(other.caseId))
    .map((other) => ({
      caseId: other.caseId,
      label: other.receiptNumber ? T.otherCase(other.receiptNumber) : T.otherCaseInTransit,
    }));
}

/**
 * Phí của chuyến giao lại trước khi ca này mở trên hàng của chuyến đó (§4 "Chuyến giao lại lại hoàn về"): ca cũ có
 * `redeliveryShipmentId` = lô của ca này và phí còn chờ / bỏ tạm → nguyên nhân ghi ở ca này sẽ chốt phí đó.
 */
function previousTripFee(
  failure: DeliveryFailureCase,
  cases: readonly DeliveryFailureCase[],
  currency: string,
): string | null {
  const previous = cases.find(
    (other) =>
      other.redeliveryShipmentId === failure.shipmentId &&
      other.redeliveryFeeTotal !== null &&
      (other.redeliveryFeeState === "PENDING" || other.redeliveryFeeState === "DROPPED"),
  );
  return previous?.redeliveryFeeTotal != null
    ? formatMoney(previous.redeliveryFeeTotal, currency)
    : null;
}

/**
 * Nút trên một ca theo `decisionOptions` của BE + quyền (`allowedDeliveryFailureActions`, §2.B) — không rải điều kiện vòng
 * đời trong JSX. UI-only — Backend phải re-check.
 */
export function DeliveryFailureCaseActions({
  failure,
  cases,
  currency,
  can,
}: {
  failure: DeliveryFailureCase;
  /** Mọi ca của đơn — cho `otherCauses` và phí chuyến trước. */
  cases: readonly DeliveryFailureCase[];
  currency: string;
  can: (code: PermissionCode) => boolean;
}) {
  const actions = allowedDeliveryFailureActions(failure, can);
  if (actions.length === 0) return null;
  const context = terminationContext(failure, cases);
  const allowNextBatch = actions.includes("redeliver-with-next-batch");
  const previousFee = previousTripFee(failure, cases, currency);
  return (
    <div className="flex flex-wrap gap-2">
      {actions.includes("redeliver-own-trip") && (
        <RedeliveryDecisionAction
          failure={failure}
          mode="OWN_TRIP"
          allowNextBatch={allowNextBatch}
          previousFee={previousFee}
        />
      )}
      {allowNextBatch && (
        <RedeliveryDecisionAction
          failure={failure}
          mode="WITH_NEXT_BATCH"
          allowNextBatch
          previousFee={previousFee}
        />
      )}
      {actions.includes("withdraw") && <WithdrawRedeliveryAction target={failure} />}
      {actions.includes("terminate") && (
        <CancelUndeliveredAction
          compact
          target={{
            orderId: failure.orderId,
            orderNumber: failure.orderNumber,
            caseId: failure.caseId,
            context,
            noticeAllowed: failure.noticeAllowed,
            lastDay: decisionLastDay(failure.decisionDueAt),
            otherCases: otherOpenCases(cases, context.otherOpenCaseIds),
          }}
        />
      )}
    </div>
  );
}
