"use client";

import { PackageX } from "lucide-react";

import {
  DELIVERY_FAILURE_CASE_LABELS,
  DELIVERY_FAILURE_LABELS,
  ORDER_PERMISSIONS,
} from "@/constants";

import {
  canCancelWithoutCase,
  isAwaitingDecision,
  isDeliveryFailureHold,
  mayHaveDeliveryFailures,
  terminationContext,
} from "../../delivery-failure-lifecycle";
import { useOrderDeliveryFailures } from "../../delivery-failure-queries";

import { CancelUndeliveredAction } from "./CancelUndeliveredAction";
import { otherOpenCases } from "./DeliveryFailureCaseActions";
import { DeliveryFailureCaseItem } from "./DeliveryFailureCaseItem";

import type { PermissionCode } from "@/lib/auth";
import type { Order } from "../../types";

const L = DELIVERY_FAILURE_LABELS.section;

/**
 * Khối "Lô hàng hoàn về" trong chi tiết đơn (§2.B; BE `GET /orders/{id}/delivery-failures`, ca cũ nhất trước). Ca mở ngay
 * khi bên vận chuyển báo hoàn (D58), nên khối hiện khi đơn giữ vì giao thất bại hoặc có lô `DELIVERY_FAILED` / `RETURNED`. Đơn còn
 * giữ mà đã quyết vài ca → "Còn n ca chờ quyết". Lô hoàn chưa có ca → chấm dứt không cần ca (chỉ `AGREED`).
 * UI-only — Backend phải re-check (sales-orders:READ).
 */
export function OrderDeliveryFailureSection({
  order,
  can,
}: {
  order: Order;
  can: (code: PermissionCode) => boolean;
}) {
  const relevant = mayHaveDeliveryFailures(order);
  const query = useOrderDeliveryFailures(order.orderId, {
    enabled: relevant && can(ORDER_PERMISSIONS.read),
  });
  if (!relevant || !can(ORDER_PERMISSIONS.read)) return null;
  const cases = query.data ?? [];
  const withoutCase = query.isSuccess && canCancelWithoutCase(order, cases, can);
  const awaiting = cases.filter(isAwaitingDecision).length;
  const decidedSome = cases.length > awaiting;
  const uncasedContext = terminationContext(null, cases);

  return (
    <section
      aria-label={L.title}
      className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-(--card-shadow)"
    >
      <h2 className="text-ink-primary mb-3 flex items-center gap-1.5 text-sm font-semibold">
        <PackageX className="text-warning size-3.5" aria-hidden="true" /> {L.title}
      </h2>
      {query.isPending ? (
        <p className="text-ink-tertiary text-xs">{L.loading}</p>
      ) : query.isError ? (
        <p role="alert" className="text-danger text-xs">
          {L.failed}
        </p>
      ) : cases.length === 0 && !withoutCase ? (
        <p className="text-ink-tertiary text-xs">{L.none}</p>
      ) : (
        <>
          {isDeliveryFailureHold(order) && decidedSome && awaiting > 0 && (
            <p className="text-ink-secondary mb-2 text-xs">
              {DELIVERY_FAILURE_CASE_LABELS.remainingOpen(awaiting)}
            </p>
          )}
          <ul className="divide-y divide-[var(--table-line)]">
            {cases.map((failure) => (
              <DeliveryFailureCaseItem
                key={failure.caseId}
                failure={failure}
                cases={cases}
                order={order}
                can={can}
              />
            ))}
          </ul>
        </>
      )}
      {withoutCase && (
        <div className="border-border-default mt-3 space-y-2 border-t pt-3">
          <p className="text-ink-secondary text-xs">{L.uncased}</p>
          <CancelUndeliveredAction
            target={{
              orderId: order.orderId,
              orderNumber: order.orderNumber,
              context: uncasedContext,
              // Còn lô chưa có ca → `noticeAllowed` của đơn luôn false (§2.C')
              noticeAllowed: false,
              lastDay: null,
              otherCases: otherOpenCases(cases, uncasedContext.otherOpenCaseIds),
            }}
          />
        </div>
      )}
    </section>
  );
}
