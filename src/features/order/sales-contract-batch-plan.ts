/**
 * CT2 (HOP-DONG-API-2 §C2, E-BO5; QUYET-DINH C1): the quote's planned delivery batches against the contract's schedule.
 * Pure. A mismatch is a warning while drafting and at send, never a block; and the FE only ever offers EMPTY rows — it
 * never splits cartons into batches, that split is agreed with the customer.
 */

import type { ContractFormValues } from "./sales-contract-form";
import type { SalesContract } from "./sales-contract-schemas";

export interface BatchPlanMismatch {
  planned: number;
  scheduled: number;
}

/**
 * The mismatch of a saved DRAFT: the BE's `scheduleWarning` when it sends one; else, for a BE that only sends the planned
 * count, the count against the saved rows. Nothing outside DRAFT, nothing without a plan.
 */
export function contractBatchPlanMismatch(
  contract: Pick<
    SalesContract,
    "status" | "plannedDeliveryBatches" | "scheduleWarning" | "deliverySchedule"
  >,
): BatchPlanMismatch | null {
  if (contract.status !== "DRAFT") return null;
  if (contract.scheduleWarning)
    return {
      planned: contract.scheduleWarning.plannedDeliveryBatches,
      scheduled: contract.scheduleWarning.scheduledBatches,
    };
  return editedBatchPlanMismatch(contract.plannedDeliveryBatches, contract.deliverySchedule.length);
}

/** The mismatch while editing: the planned count against the rows on screen. */
export function editedBatchPlanMismatch(
  planned: number | null | undefined,
  scheduled: number,
): BatchPlanMismatch | null {
  return planned != null && planned > 0 && planned !== scheduled ? { planned, scheduled } : null;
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
