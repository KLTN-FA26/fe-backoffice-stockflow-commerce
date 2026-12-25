import { ORDER_DELIVERY_FAILURE_LABELS } from "@/constants";
import { ORDER_PROFILE_LABELS as L } from "@/constants/labels-order-profile";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { formatDateTime } from "@/lib/format/date";
import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "@/components/shared/fact-classes";
import {
  fillRowSpan,
  LifecycleSteps,
  ProfileFact,
  ProfileFrame,
} from "@/components/shared/ObjectPage";

import { useOrderInstallmentsSummary } from "../queries";
import { isPastContract } from "../selectors";
import { canChangeShippingAddress } from "../shipping-address";

import {
  contractCell,
  quoteCell,
  recipientCell,
  totalCell,
  warehouseCell,
} from "./order-profile-cells";
import { collectedCell, nextDeliveryCell } from "./order-profile-loaded-cells";
import { OrderShippingAddressAction } from "./OrderShippingAddressAction";
import { useOrderLifecycle } from "./useOrderLifecycle";

import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { PermissionCode } from "@/lib/auth";
import type { DeliverySchedule } from "../delivery-batch-api";
import type { Order } from "../types";
import type { ProfileCell } from "./order-profile-cells";

interface OrderInfoCardProps {
  order: Order;
  can: (code: PermissionCode) => boolean;
  /** Lịch giao của đơn (cùng query với bảng dòng hàng và tab Giao hàng). */
  schedule: UseQueryResult<DeliverySchedule, unknown>;
  /** Số hợp đồng đang hiệu lực; null = chưa có, đã huỷ, hoặc người xem không đọc được hợp đồng. */
  contractNumber: string | null;
}

/** Mốc thời gian vòng đời đơn (BE PR #133) — chỉ hiện mốc đã có. */
const MILESTONES = [
  ["releasedAt", L.released],
  ["packedAt", L.checked],
  ["shippedAt", L.handedOver],
  ["deliveredAt", L.delivered],
  ["completedAt", L.completed],
  ["closedAt", L.closed],
] as const satisfies readonly (readonly [keyof Order, string])[];

function Milestone({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className={FACT_LABEL_CLASS}>{label}</dt>
      <dd className={FACT_VALUE_CLASS}>{children}</dd>
    </div>
  );
}

/** Các mốc đã qua và lý do giao thất bại; chưa có mốc nào thì không vẽ chân khung. */
function orderMilestones(order: Order): ReactNode {
  const reached = MILESTONES.flatMap(([key, label]) => {
    const at = order[key];
    return at ? [{ key, label, at }] : [];
  });
  const failure = order.deliveryFailureReason;
  if (reached.length === 0 && !failure) return undefined;
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-1.5">
      {reached.map(({ key, label, at }) => (
        <Milestone key={key} label={label}>
          {formatDateTime(at)}
        </Milestone>
      ))}
      {failure && (
        <Milestone label={L.deliveryFailed}>
          {failure === "UNKNOWN" ? L.unknownReason : ORDER_DELIVERY_FAILURE_LABELS[failure]}
        </Milestone>
      )}
    </dl>
  );
}

/**
 * Khung hồ sơ đơn (backoffice-erp-ui B11): vòng đời ở đầu khung, rồi điều hay hỏi nhất về một đơn theo thứ tự: tiền (tổng,
 * đã thu), giao (đợt tới, kho xuất, người nhận), chứng từ (báo giá, hợp đồng), địa chỉ. Ô không có gì để nói thì bỏ, địa
 * chỉ lấp phần còn lại của hàng. Khách và ngày đặt ở đầu trang; cuối khung là các mốc đã qua.
 */
export function OrderInfoCard({ order, can, schedule, contractNumber }: OrderInfoCardProps) {
  const flow = useOrderLifecycle(order, can);
  // UI-only — Backend phải re-check (GET /installments/orders/{id}, payment-installments:READ)
  const payment = useOrderInstallmentsSummary(order.orderId, {
    enabled: isPastContract(order.status) && can(PAYMENT_INSTALLMENT_PERMISSIONS.read),
  });
  const cells = [
    totalCell(order),
    collectedCell(payment, order.status === "Cancelled"),
    nextDeliveryCell(schedule),
    warehouseCell(order),
    recipientCell(order),
    quoteCell(order),
    contractCell(contractNumber),
  ].filter((cell): cell is ProfileCell => cell !== null);
  return (
    <ProfileFrame
      label={L.frame}
      // An order cancelled before anything happened has the one step the page header already names
      head={
        flow.steps.length > 1 && (
          <LifecycleSteps
            label={L.lifecycle}
            steps={flow.steps}
            current={flow.current}
            alerts={flow.alerts}
            endTone={flow.endTone}
          />
        )
      }
      footer={orderMilestones(order)}
    >
      {cells.map(({ label, value }) => (
        <ProfileFact key={label} label={label}>
          {value}
        </ProfileFact>
      ))}
      <ProfileFact label={L.address} span={fillRowSpan(cells.length)}>
        <span className="block">{order.shippingAddressText ?? L.empty}</span>
        {/* Ẩn từ thùng đầu tiên dán nhãn (08 BR-04). UI-only — Backend phải re-check (BR-16, ORDER_ADDRESS_LOCKED) */}
        {canChangeShippingAddress(order, can) && (
          <span className="mt-0.5 block font-normal">
            <OrderShippingAddressAction order={order} />
          </span>
        )}
      </ProfileFact>
    </ProfileFrame>
  );
}
