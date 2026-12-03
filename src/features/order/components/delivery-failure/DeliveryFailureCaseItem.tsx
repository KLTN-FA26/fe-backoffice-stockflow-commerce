import { DELIVERY_FAILURE_CASE_LABELS, DELIVERY_FAILURE_LABELS } from "@/constants";

import { Notice } from "@/components/shared/Notice";

import { hasOtherUndecidedCase, mayHaveMissedRide } from "../../delivery-failure-display";
import { isUndecidedCase } from "../../delivery-failure-lifecycle";

import { DeliveryFailureCaseActions } from "./DeliveryFailureCaseActions";
import { DeliveryFailureCaseFacts } from "./DeliveryFailureCaseFacts";
import { DeliveryFailureFeeFacts } from "./DeliveryFailureFeeFacts";
import { DeliveryFailureFlags, DeliveryFailureStatus } from "./DeliveryFailureStatus";

import type { PermissionCode } from "@/lib/auth";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";
import type { Order } from "../../types";

const L = DELIVERY_FAILURE_CASE_LABELS;

/**
 * Một ca hàng hoàn về trong khối của chi tiết đơn (§2.B): phiếu (hoặc "Hàng đang về kho"), trạng thái + huy hiệu quá hạn /
 * hợp đồng chưa có điều khoản và nút theo `decisionOptions` ở góc trên bên phải; dưới là thông số, phí, câu giải thích các
 * trường hợp đặc biệt (§4).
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
        {/* Nút quyết định của Sale ở góc trên bên phải thẻ (03/12/2026): không lẫn dưới các thông số. */}
        <div className="ml-auto">
          <DeliveryFailureCaseActions
            failure={failure}
            cases={cases}
            currency={order.currency}
            can={can}
          />
        </div>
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
