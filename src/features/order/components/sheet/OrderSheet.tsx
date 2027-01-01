"use client";

import { ORDER_DOCUMENT_LABELS as D } from "@/constants/labels-order-document";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";

import { DocumentFoot, DocumentHead, DocumentSheet } from "@/components/shared/DocumentSheet";

import { heldByLine } from "../../flow-selectors";
import { useOrderInstallmentsSummary } from "../../queries";
import { isPastContract } from "../../selectors";
import { OrderDeliveryColumn } from "./OrderDeliveryColumn";
import { OrderCustomerColumn, OrderPapersColumn } from "./OrderHeadColumns";
import { OrderItemsTable } from "./OrderItemsTable";
import { OrderTotals } from "./OrderTotals";

import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth";
import type { DeliverySchedule } from "../../delivery-batch-api";
import type { Order, OrderLine } from "../../types";

/**
 * The order as one business paper, in the quote's own order (owner 30/12/2026): who, where, which papers; the goods with
 * their fees; the total last, then what has been paid of it. A fact the order does not have is left out, never a dash.
 */
export function OrderSheet({
  order,
  can,
  schedule,
  contractNumber,
  renderProduction,
}: {
  order: Order;
  can: (code: PermissionCode) => boolean;
  /** The order's delivery schedule (the same query as the tab "Giao hàng"). */
  schedule: UseQueryResult<DeliverySchedule, unknown>;
  /** The contract in force; null = none yet, cancelled, or the viewer may not read contracts. */
  contractNumber: string | null;
  renderProduction?: (line: OrderLine) => ReactNode;
}) {
  // UI-only — Backend phải re-check (GET /installments/orders/{id}, payment-installments:READ)
  const payment = useOrderInstallmentsSummary(order.orderId, {
    enabled: isPastContract(order.status) && can(PAYMENT_INSTALLMENT_PERMISSIONS.read),
  });
  return (
    <DocumentSheet label={D.sheet}>
      <DocumentHead label={D.profile}>
        <OrderCustomerColumn order={order} />
        <OrderDeliveryColumn order={order} can={can} schedule={schedule} />
        <OrderPapersColumn order={order} contractNumber={contractNumber} />
      </DocumentHead>
      <section aria-label={D.lines.title} className="divide-y divide-(--table-line)">
        <OrderItemsTable
          order={order}
          held={schedule.data && heldByLine(schedule.data)}
          renderProduction={renderProduction}
        />
        {order.totalAmount !== null && (
          <DocumentFoot>
            <OrderTotals order={order} payment={payment} />
          </DocumentFoot>
        )}
      </section>
    </DocumentSheet>
  );
}
