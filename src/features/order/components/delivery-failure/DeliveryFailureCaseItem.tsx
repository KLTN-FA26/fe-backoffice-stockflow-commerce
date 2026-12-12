import {
  DELIVERY_FAILURE_CASE_LABELS,
  DELIVERY_FAILURE_LABELS,
  FAILURE_CASE_LABELS,
} from "@/constants";

import { Notice } from "@/components/shared/Notice";

import { hasOtherUndecidedCase, mayHaveMissedRide } from "../../delivery-failure-display";
import { isUndecidedCase } from "../../delivery-failure-lifecycle";

import { DeliveryFailureCaseFacts } from "./DeliveryFailureCaseFacts";
import { DeliveryFailureFeeFacts } from "./DeliveryFailureFeeFacts";
import { DeliveryFailureFlags, DeliveryFailureStatus } from "./DeliveryFailureStatus";

import type { PermissionCode } from "@/lib/auth";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";
import type { Order } from "../../types";

const L = DELIVERY_FAILURE_CASE_LABELS;

/**
 * Một ca CŨ (D58, `legacy`) trong khối "Ca giao thất bại" — chỉ đọc (P7: lệnh D58 đã bỏ): phiếu (hoặc "Hàng đang về kho"),
 * trạng thái + huy hiệu, thông số, phí (kể cả phí giao lại phải hoàn tay — Kế toán xử lý ở màn hoàn phí), câu giải thích.
 */
export function DeliveryFailureCaseItem({
  failure,
  cases,
  order,
  can,
}: {
  failure: DeliveryFailureCase;
  cases: readonly DeliveryFailureCase[];
  order: Pick<Order, "status" | "currency" | "shipments">;
  can: (code: PermissionCode) => boolean;
}) {
  const open = isUndecidedCase(failure);
  return (
    <li className="space-y-2 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ink-primary font-[family-name:var(--font-mono)] text-[0.8125rem] font-medium">
          {failure.receiptNumber
            ? DELIVERY_FAILURE_LABELS.section.receipt(failure.receiptNumber)
            : L.status.awaitingReceipt}
        </span>
        <DeliveryFailureFlags failure={failure} />
        <DeliveryFailureStatus failure={failure} />
        <span className="text-ink-tertiary ml-auto text-xs">
          {FAILURE_CASE_LABELS.section.legacy}
        </span>
      </div>
      <DeliveryFailureCaseFacts failure={failure} />
      <DeliveryFailureFeeFacts
        failure={failure}
        currency={order.currency}
        laterCaseOpen={hasOtherUndecidedCase(failure, cases)}
        can={can}
      />
      {mayHaveMissedRide(failure, order) && <Notice tone="info">{L.missedRide}</Notice>}
      {open && order.status === "Return Requested" && (
        <Notice tone="info">{L.returnRequest}</Notice>
      )}
      {failure.carrierClaim && (
        <p className="text-ink-secondary text-xs">{DELIVERY_FAILURE_LABELS.section.carrierClaim}</p>
      )}
    </li>
  );
}
