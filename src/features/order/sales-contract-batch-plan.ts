/**
 * CT2 (HOP-DONG-API-2 §C2, E-BO5; QUYET-DINH C1): the quote's planned delivery batches against the contract's schedule.
 * Pure. A mismatch is a warning while drafting and at send, never a block.
 *
 * Chốt 21/12: an order drawn from a pricing request gets its draft schedule PRE-FILLED from the request (BE
 * `ContractTerms.requestedSchedule`); the count compared is then the request's (`requestedBatchCount`) and the warning
 * reads "Khác yêu cầu". Orders from no request keep the quote's plan and its "Tạo N đợt" (EMPTY rows only).
 */

import type { ContractFormValues } from "./sales-contract-form";
import type { SalesContract } from "./sales-contract-schemas";

export interface BatchPlanMismatch {
  planned: number;
  scheduled: number;
  /** Chốt 21/12: `planned` is the pricing request's batch count, not the quote's plan. */
  fromRequest?: boolean;
}

/**
 * The mismatch of a saved DRAFT: against the pricing request's count when the order came from one; else the BE's
 * `scheduleWarning` when it sends one, or the planned count against the saved rows. Nothing outside DRAFT.
 */
export function contractBatchPlanMismatch(
  contract: Pick<
    SalesContract,
    "status" | "plannedDeliveryBatches" | "scheduleWarning" | "deliverySchedule"
  > &
    Partial<Pick<SalesContract, "requestedBatchCount">>,
): BatchPlanMismatch | null {
  if (contract.status !== "DRAFT") return null;
  if (contract.requestedBatchCount != null)
    return editedBatchPlanMismatch(
      contract.requestedBatchCount,
      contract.deliverySchedule.length,
      true,
    );
  if (contract.scheduleWarning)
    return {
      planned: contract.scheduleWarning.plannedDeliveryBatches,
      scheduled: contract.scheduleWarning.scheduledBatches,
    };
  return editedBatchPlanMismatch(contract.plannedDeliveryBatches, contract.deliverySchedule.length);
}

/** The mismatch while editing: the planned (or requested) count against the rows on screen. */
export function editedBatchPlanMismatch(
  planned: number | null | undefined,
  scheduled: number,
  fromRequest = false,
): BatchPlanMismatch | null {
  if (planned == null || planned <= 0 || planned === scheduled) return null;
  return fromRequest ? { planned, scheduled, fromRequest } : { planned, scheduled };
}

/**
 * "Tạo N dòng đợt giao": N rows with 0 cartons on every order line, for Sales to fill in. A row takes the customer's
 * suggested day of the same rank as its deadline (kế hoạch 2 §C: `windowStart = windowEnd = X`), else no window.
 */
export function emptyBatchRows(
  planned: number,
  orderLineIds: readonly string[],
  suggestedDates: readonly string[] = [],
): ContractFormValues["deliverySchedule"] {
  return Array.from({ length: planned }, (_, index) => ({
    windowStart: suggestedDates[index] ?? "",
    windowEnd: suggestedDates[index] ?? "",
    lines: orderLineIds.map((orderLineId) => ({ orderLineId, cartons: "0" })),
  }));
}
