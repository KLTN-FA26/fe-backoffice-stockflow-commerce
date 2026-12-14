import { FAILURE_CASE_LABELS } from "@/constants";

import { DeliveryFailureStatus } from "../delivery-failure/DeliveryFailureStatus";

import type { ReactNode } from "react";
import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

const S = FAILURE_CASE_LABELS.section;
const CHIP = "rounded-[var(--r-sm)] px-1.5 py-0.5 text-xs font-medium";

/** Tên ca người dùng biết: mã shipment, không có thì mã đơn (không hiện id kỹ thuật — backoffice-erp-ui 17b). */
export function failureCaseTitle(
  failure: Pick<DeliveryFailureCase, "shipmentCode" | "orderNumber">,
): string {
  return failure.shipmentCode ? S.shipment(failure.shipmentCode) : failure.orderNumber;
}

/**
 * Đầu một ca P7: mã shipment, đợt, trạng thái (§5.7), huy hiệu "Quá hạn trả lời" khi ca còn chờ quyết; nút của Sale ở góc
 * phải cùng hàng (`actions`).
 */
export function FailureCaseHeader({
  failure,
  actions,
}: {
  failure: DeliveryFailureCase;
  actions: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-ink-primary font-[family-name:var(--font-mono)] text-[0.8125rem] font-medium">
        {failureCaseTitle(failure)}
      </span>
      {failure.deliveryBatchSeq !== null && (
        <span className="text-ink-secondary text-xs">{S.batch(failure.deliveryBatchSeq)}</span>
      )}
      <DeliveryFailureStatus failure={failure} />
      {failure.status === "OPEN" && failure.overdue && (
        <span
          className={`${CHIP} text-danger bg-[color-mix(in_srgb,var(--danger)_12%,transparent)]`}
        >
          {FAILURE_CASE_LABELS.overdue}
        </span>
      )}
      <div className="ml-auto">{actions}</div>
    </div>
  );
}
