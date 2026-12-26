import { CustomerProjects } from "./CustomerProjects";

import type { CustomerParts, CustomerSlots } from "@/features/customer/detail-tabs";

/**
 * What the customer asks a price for: the requests they sent (HOP-DONG-API-B §B5), what Sale asked the Manager and the
 * Accountant to price, and the projects both come from.
 */
export function CustomerRequestsTab({
  customerId,
  parts,
  slots,
}: {
  customerId: string;
  parts: CustomerParts;
  slots: CustomerSlots;
}) {
  return (
    <div className="space-y-5">
      {parts.quoteRequests && slots.quoteRequests?.(customerId)}
      {parts.pricingRequests && slots.pricingRequests?.(customerId)}
      {parts.projects && <CustomerProjects customerId={customerId} />}
    </div>
  );
}
