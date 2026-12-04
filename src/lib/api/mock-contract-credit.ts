/** Contract credit review state is attached to existing contracts; resetting the contracts resets reviews too. */
import { findWf02Order } from "./mock-contract-orders";
import { mockOrderSupplements } from "./mock-order-amendments";
import { WF02_USERS, wf02Customer } from "./mock-quote-seed";

import type { creditWarningOf, MockContract } from "./mock-contract-store";

type Warning = NonNullable<ReturnType<typeof creditWarningOf>>;
const reviews = new WeakMap<MockContract, { id: string; warning: Warning; submittedAt: string }>();

/** The figures accounting approved before the contract was sent (BE `ContractCreditReviews.approved`). */
const approvals = new WeakMap<MockContract, Warning>();

export const mockCreditPending = (contract: MockContract) => reviews.has(contract);
export const clearMockCredit = (contract: MockContract) => reviews.delete(contract);

/** Accounting approved the pending review: its figures are kept for the check at signing. */
export function approveMockCredit(contract: MockContract) {
  const review = reviews.get(contract);
  if (review) approvals.set(contract, review.warning);
  reviews.delete(contract);
}

/**
 * BE `SalesContractService.placeSigned` + `ContractCreditFigures.noWorseThan`: a contract accounting approved before it
 * was sent is not held at signing for a check no worse than the approved one (no overdue then, or the same, and no more
 * owed). The mock has no overdue amount, so "worse" is OVERDUE where the approval was not, or more owed.
 */
export function mockCreditApprovedNoWorse(
  contract: MockContract,
  check: Pick<Warning, "exposure" | "afterDelivery"> & { outcome: string },
): boolean {
  const approved = approvals.get(contract);
  if (!approved) return false;
  if (check.outcome === "OVERDUE" && approved.outcome !== "OVERDUE") return false;
  return check.exposure + check.afterDelivery <= approved.exposure + approved.afterDelivery;
}

export function requestMockCredit(contract: MockContract, warning: Warning) {
  if (!reviews.has(contract)) {
    reviews.set(contract, {
      id: crypto.randomUUID(),
      warning,
      submittedAt: new Date().toISOString(),
    });
    contract.version += 1;
  }
}

export function mockCreditRow(contract: MockContract) {
  const review = reviews.get(contract);
  const order = findWf02Order(contract.orderId);
  if (!review || !order) return null;
  return {
    reviewId: review.id,
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    contractId: contract.id,
    contractNumber: contract.contractNumber,
    contractVersion: contract.version,
    customerId: order.customerId,
    customer: {
      customerId: order.customerId,
      name: wf02Customer(order.customerId)?.buyer.name ?? "",
      code: null,
    },
    checkOutcome: review.warning.outcome,
    creditLimit: review.warning.creditLimit,
    exposure: review.warning.exposure,
    afterDelivery: review.warning.afterDelivery,
    overdueAmount: null,
    submittedBy: WF02_USERS.sales,
    submittedAt: review.submittedAt,
    openSupplement: mockOrderSupplements(order).openSupplement,
  };
}
