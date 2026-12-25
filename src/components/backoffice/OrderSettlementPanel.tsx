"use client";

import { ORDER_SETTLEMENT_LABELS } from "@/constants";
import { EINVOICE_PERMISSIONS } from "@/constants/einvoice";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_REFUND_PERMISSIONS } from "@/constants/payment";
import { ApiError } from "@/lib/api/error";
import { useCan } from "@/lib/auth/components/Can";
import { closingDate, completionChecks } from "@/lib/domain/order-completion";
import { formatDate } from "@/lib/format/date";
import { useEInvoices } from "@/features/einvoice";
import { dueRuleText } from "@/features/order";
import { OrderInstallmentsPanel, useOrderInstallments, useOrderRefund } from "@/features/payment";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { PanelState } from "@/components/shared/PanelState";

import {
  EstimatedCompletionPanel,
  OrderCompletionPanel,
} from "./order-settlement/OrderCompletionPanel";
import { OrderInvoicesPanel } from "./order-settlement/OrderInvoicesPanel";
import { OrderRefundPanel } from "./order-settlement/OrderRefundPanel";

import type { OrderSettlementSlotProps } from "@/features/order";

const L = ORDER_SETTLEMENT_LABELS.completion;

/**
 * Đơn KHÔNG có lịch thanh toán: BE trả 404 cho `GET /installments/orders/{id}` — BE coi là không nợ (C-7). `GET
 * /refunds/orders/{id}` chỉ trả 404 khi phần tiền chưa biết đơn này: cũng là "chưa có gì để hoàn", không phải lỗi tải.
 */
const isNoPlan = (error: unknown) => error instanceof ApiError && error.status === 404;

/** Lần giao có hoá đơn gốc / thay thế đã phát hành (docs 21 BR-01). */
const invoicedShipments = (
  rows: readonly { status: string; type: string; shipmentId?: string | null }[],
) =>
  rows
    .filter((row) => row.status === "ISSUED" && row.type !== "ADJUSTMENT" && row.shipmentId)
    .map((row) => row.shipmentId as string);

/**
 * Thanh toán, hoá đơn & hoàn tất của một đơn (WF-05 BO-10), mỗi phần một khối: các đợt của hợp đồng (docs 15 §5.2, neo
 * `#payment`), hoá đơn điện tử theo lần giao (docs 21), hoàn tiền (docs 15 §4.5) và điều kiện tự hoàn tất / tự đóng. Điều
 * kiện lấy từ khối BE tính (`settlementReadiness`, WF-05 BO-02 / F-1); chỉ khi BE chưa trả khối mới dùng ước tính dự phòng
 * (`lib/domain/order-completion`, ghi rõ là ước tính). Mỗi phần chỉ hiện khi có quyền.
 */
export function OrderSettlementPanel(props: OrderSettlementSlotProps) {
  const canInstallments = useCan(PAYMENT_INSTALLMENT_PERMISSIONS.read);
  const canInvoices = useCan(EINVOICE_PERMISSIONS.read);
  const canRefunds = useCan(PAYMENT_REFUND_PERMISSIONS.read);
  // The panel below reads the same query: one request, and the fallback conditions know what is still owed.
  const installments = useOrderInstallments(props.orderId, canInstallments);
  const invoices = useEInvoices(
    { orderId: props.orderId, page: 0, size: 50 },
    { enabled: canInvoices },
  );
  const refund = useOrderRefund(canRefunds ? props.orderId : null);
  if (!canInstallments && !canInvoices && !canRefunds) return null;

  const rows = invoices.data?.items ?? [];
  const readiness = props.settlementReadiness;
  // Dự phòng (BE chưa trả khối điều kiện): chỉ cho đơn đã giao, và chỉ khi KHÔNG có khối của BE (invariant G5)
  const checks =
    !readiness && (props.status === "Delivered" || props.status === "Return Requested")
      ? completionChecks({
          status: props.status,
          deliveredAt: props.deliveredAt,
          completedAt: props.completedAt,
          outstanding: installments.data
            ? installments.data.outstanding
            : isNoPlan(installments.error)
              ? 0
              : null,
          returnWindowDays: props.returnWindowDays,
          deliveredShipmentIds: props.deliveredShipmentIds,
          invoicedShipmentIds: invoicedShipments(rows),
          completionHeld: props.completionHeld,
        })
      : [];

  return (
    <>
      {canInstallments && (
        <div id="payment" className="scroll-mt-4">
          <OrderInstallmentsPanel
            orderId={props.orderId}
            // The due rule is the installment's own; the percent is the contract's, and only while the amount is still the
            // one it was worked out from (a split or amended installment no longer is).
            contractLineOf={(row) => ({
              dueRule: dueRuleText(row),
              percent: props.contractPlan.find(
                (line) => line.seq === row.seq && line.amount === row.amount,
              )?.percent,
            })}
          />
        </div>
      )}
      {canInvoices && (
        <OrderInvoicesPanel
          orderId={props.orderId}
          invoices={rows}
          pending={invoices.isPending}
          onRetry={invoices.isError ? () => void invoices.refetch() : undefined}
        />
      )}
      {canRefunds && refund.data && (
        <OrderRefundPanel refund={refund.data} orderId={props.orderId} status={props.status} />
      )}
      {canRefunds && refund.isError && !refund.data && !isNoPlan(refund.error) && (
        <DetailPanel title={ORDER_SETTLEMENT_LABELS.refund.title}>
          <PanelState
            failed={ORDER_SETTLEMENT_LABELS.refund.loadError}
            empty={null}
            onRetry={() => void refund.refetch()}
          />
        </DetailPanel>
      )}
      {readiness ? (
        <OrderCompletionPanel readiness={readiness} status={props.status} orderId={props.orderId} />
      ) : checks.length > 0 ? (
        <EstimatedCompletionPanel checks={checks} />
      ) : (
        props.status === "Completed" &&
        props.completedAt && (
          <DetailPanel title={L.closing}>
            <p className="text-ink-secondary text-[0.8125rem]">
              {L.closesOn(formatDate(closingDate(props.completedAt).toISOString()))}
            </p>
          </DetailPanel>
        )
      )}
    </>
  );
}
