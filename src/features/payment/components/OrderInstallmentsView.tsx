"use client";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { InlineFacts } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { useOrderInstallments } from "../queries";

import { ORDER_INSTALLMENTS_COPY } from "./copy";
import { OrderInstallmentsPanel } from "./OrderInstallmentsPanel";
import { CodeLink } from "./primitives";

const C = PAYMENT_LABELS.columns;

function OrderInstallmentsContent({ orderId }: { orderId: string }) {
  const canRead = useCan(PAYMENT_INSTALLMENT_PERMISSIONS.read);
  const query = useOrderInstallments(orderId, canRead);
  useBreadcrumbLabel(orderId, query.data?.orderNumber);
  const back = { href: PAYMENT_ROUTES.installments.list };
  if (!canRead)
    return (
      <LoadErrorState error={null} kind="no-read" copy={ORDER_INSTALLMENTS_COPY} back={back} />
    );
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={ORDER_INSTALLMENTS_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="detail" />;
  const order = query.data;
  const customer = order.installments[0];
  return (
    <div className="surface-soft surface-compact">
      <h1 className="sr-only">{`${PAYMENT_LABELS.order.summary} ${order.orderNumber}`}</h1>
      <InlineFacts
        label={PAYMENT_LABELS.order.summary}
        facts={[
          [
            C.order,
            <CodeLink
              key="order"
              fact
              href={ADMIN_ROUTES.orders.payment(order.orderId)}
              permission={ORDER_PERMISSIONS.viewPage}
            >
              {order.orderNumber}
            </CodeLink>,
          ],
          [
            C.contract,
            <CodeLink
              key="contract"
              fact
              href={ADMIN_ROUTES.orders.contract(order.orderId)}
              permission={ORDER_PERMISSIONS.viewPage}
            >
              {order.contractNumber}
            </CodeLink>,
          ],
          [
            C.customer,
            customer && (
              <CustomerName
                key="customer"
                id={customer.customerId}
                name={customer.customerName}
                code={customer.customerCode}
              />
            ),
          ],
        ]}
      />
      <OrderInstallmentsPanel orderId={orderId} />
    </div>
  );
}

/**
 * The installments of one order for a viewer who cannot open the order itself: whoever can is taken to the order's payment
 * section instead (`components/backoffice/OrderPaymentEntry`), where the same table stands beside the contract and invoices.
 */
export function OrderInstallmentsView({ orderId }: { orderId: string }) {
  return (
    <PermissionBoundary permissions={[PAYMENT_INSTALLMENT_PERMISSIONS.viewPage]}>
      <OrderInstallmentsContent orderId={orderId} />
    </PermissionBoundary>
  );
}
