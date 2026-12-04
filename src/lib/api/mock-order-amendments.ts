import { contractEsignState, contractEsignView } from "./mock-contract-esign";
import { orderTotal } from "./mock-contract-orders";
import { mockInstallments, outstandingOf } from "./mock-payment-store";
import { appliedAmendmentsOf, pendingMergeAskCount } from "./mock-quote-amendment-store";
import { liveSupplementOfOrder } from "./mock-quote-supplement";
import { mockGrantsOf } from "./mock-user-grants";

import type { Wf02Order } from "./mock-contract-orders";
import type { MockContract } from "./mock-contract-store";

export function mockOrderSupplements(order: Wf02Order) {
  const open = liveSupplementOfOrder(order.orderId);
  return {
    signingInstallmentsPaid: !mockInstallments().some(
      (i) =>
        i.orderId === order.orderId &&
        i.milestone === "ON_SIGNING" &&
        !i.cancelled &&
        outstandingOf(i) > 0,
    ),
    amendments: appliedAmendmentsOf(order.sourceQuoteId ?? "").map(({ quoteNumber, ...a }) => ({
      ...a,
      supplementNumber: quoteNumber,
    })),
    openSupplement: open
      ? {
          quoteId: open.id,
          quoteNumber: open.quoteNumber,
          status: open.status,
          visibleToCustomer: !!open.sentAt,
        }
      : null,
  };
}
/**
 * BE `OrderResponse.withoutMoney`: an amendment's totals are money, omitted (Jackson `non_null`) for a reader without
 * `payment-installments:READ`. The mock strips only them; the rest of the order is left as the mock builds it.
 */
export async function withAmendmentMoneyFor<T extends { amendments: object[] }>(
  response: T,
): Promise<T> {
  const { useAuthStore } = await import("@/lib/auth/auth-store");
  if (mockGrantsOf(useAuthStore.getState().user?.userId ?? "").has("payment-installments:READ"))
    return response;
  return {
    ...response,
    amendments: response.amendments.map((a) => {
      const { totalBefore: _before, totalAfter: _after, ...rest } = a as Record<string, unknown>;
      return rest;
    }),
  };
}
/**
 * BE `SalesContract.contentMismatches`: what of the schedule and the plan no longer fits the order. UNSCHEDULED_LINES — a
 * line whose cartons over the batches are not its own, a batch line of a line gone, or an empty batch;
 * PLAN_TOTAL_MISMATCH — the installments do not add up to the order's total with tax.
 */
export function contractMismatchesOf(contract: MockContract, order: Wf02Order): string[] {
  const mismatches: string[] = [];
  const scheduled = new Map<string, number>();
  for (const batch of contract.schedule)
    for (const line of batch.lines)
      scheduled.set(line.orderLineId, (scheduled.get(line.orderLineId) ?? 0) + line.cartons);
  if (
    contract.schedule.some((batch) => batch.lines.length === 0) ||
    order.lines.some((l) => scheduled.get(l.lineId) !== l.cartons) ||
    [...scheduled.keys()].some((id) => !order.lines.some((l) => l.lineId === id))
  )
    mismatches.push("UNSCHEDULED_LINES");
  if (contract.plan.reduce((sum, p) => sum + p.amount, 0) !== orderTotal(order))
    mismatches.push("PLAN_TOTAL_MISMATCH");
  return mismatches;
}

export function mockContractSupplements(contract: MockContract, order: Wf02Order) {
  // BE `SalesContracts.OpenSupplement(quoteId, quoteNumber, visibleToCustomer)`: no status on the contract's view.
  const open = mockOrderSupplements(order).openSupplement;
  const openSupplement = open
    ? {
        quoteId: open.quoteId,
        quoteNumber: open.quoteNumber,
        visibleToCustomer: open.visibleToCustomer,
      }
    : null;
  const mismatches = contract.status === "DRAFT" ? contractMismatchesOf(contract, order) : [];
  const mergeAskPending =
    (contract.status === "DRAFT" || contract.status === "SENT") &&
    pendingMergeAskCount(order.sourceQuoteId ?? "") > 0;
  return {
    mergeAskPending,
    supplementInPreparation: !!openSupplement && !openSupplement.visibleToCustomer,
    openSupplement,
    canSign: contractEsignView(contract).canSign && !openSupplement && !mergeAskPending,
    contentStaleSince: mismatches.length
      ? (contractEsignState(contract).contentStaleSince ?? null)
      : null,
    contentMismatches: contract.status === "DRAFT" ? mismatches : null,
  };
}
