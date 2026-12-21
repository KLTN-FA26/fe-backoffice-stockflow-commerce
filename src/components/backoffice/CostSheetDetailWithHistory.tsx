"use client";

import { CostSheetDetail } from "@/features/cost-sheet";
import { CustomerHistoryCard } from "@/features/customer-history";

import type { CostSheetCustomerHistorySlot } from "@/features/cost-sheet";

/**
 * The cost sheet detail with the customer history card of its SKU's customer (survey C6). `features/cost-sheet` does not
 * import `features/customer-history` (feature-architecture), and a slot is a function a Server Component page cannot
 * pass, so this is where the two meet. The card hides itself without `sales-customer-history:READ` (the Production
 * Coordinator reads cost sheets but not the history) and asks nothing then.
 */
const renderCustomerHistory: CostSheetCustomerHistorySlot = ({ customerId, skus }) => (
  <CustomerHistoryCard customerId={customerId} skus={skus} titled />
);

export function CostSheetDetailWithHistory({ id }: { id: string }) {
  return <CostSheetDetail id={id} customerHistorySlot={renderCustomerHistory} />;
}
