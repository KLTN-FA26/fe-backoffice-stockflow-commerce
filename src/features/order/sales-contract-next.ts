import { ADMIN_ROUTES } from "@/constants";

import { useContractList } from "./sales-contract-esign-queries";

import type { QueueItem } from "@/components/backoffice/NextInQueue";

/** The contract list's own filters of what waits for the Sales Manager: terms to approve, the company to sign. */
const QUEUES = {
  terms: { termsReview: "PENDING" },
  signing: { status: ["CUSTOMER_SIGNED"] },
} as const;

/**
 * The next contract waiting in the same queue once the one of `orderId` was dealt with: `undefined` while it is read or
 * when it cannot be, `null` when none is left.
 */
export function useNextContract(
  queue: keyof typeof QUEUES,
  orderId: string,
  enabled: boolean,
): QueueItem | null | undefined {
  const { data } = useContractList({ ...QUEUES[queue], page: 0, size: 1 }, enabled);
  if (!enabled || !data) return undefined;
  const row = data.items[0];
  if (!row) return null;
  // The answer read before this decision, still being read again
  if (!row.orderId || !row.contractNumber || row.orderId === orderId) return undefined;
  return {
    code: row.contractNumber,
    href: ADMIN_ROUTES.orders.contract(row.orderId),
    waiting: data.totalElements,
  };
}
