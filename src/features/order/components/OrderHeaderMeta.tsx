import { CUSTOMER_PERMISSIONS } from "@/constants";
import { ORDER_PROFILE_LABELS } from "@/constants/labels-order-profile";
import { formatDateTime } from "@/lib/format/date";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import type { PermissionCode } from "@/lib/auth";
import type { Order } from "../types";

/**
 * Whose order it is and when it was placed, under the order number (BO-UX-22). The customer opens their own page for
 * whoever may read it; an order without a customer account is named after who receives it.
 */
export function OrderHeaderMeta({
  order,
  can,
}: {
  order: Pick<Order, "customerId" | "customerName" | "customerCode" | "recipientName" | "placedAt">;
  can: (code: PermissionCode) => boolean;
}) {
  const { customerId, customerName, customerCode, recipientName, placedAt } = order;
  return (
    <>
      {customerId ? (
        <CustomerName
          id={customerId}
          name={customerName}
          code={customerCode}
          className={
            can(CUSTOMER_PERMISSIONS.read)
              ? "text-accent-text font-medium"
              : "text-ink-primary font-medium"
          }
        />
      ) : (
        recipientName && <span className="text-ink-primary font-medium">{recipientName}</span>
      )}
      {customerCode && customerName && <span className={FACT_CODE_CLASS}>{customerCode}</span>}
      <span>{ORDER_PROFILE_LABELS.placed(formatDateTime(placedAt))}</span>
    </>
  );
}
