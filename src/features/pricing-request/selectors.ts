/**
 * Pure readings of a pricing request for the screens: its number with the revision, who holds it, where the status strip
 * stands, an even split of cartons over batches, and the form ⇄ request body mapping (HOP-DONG-API §2).
 */

import {
  PRICING_REQUEST_HOLDER_LABELS,
  PRICING_REQUEST_LABELS,
  PRICING_REQUEST_STATUS_LABELS,
} from "@/constants/labels-pricing-request";
import { PRICING_REQUEST_FLOW } from "@/constants/quote-costing";

import type { CostingFacts } from "@/features/cost-sheet";

import type { PricingRequestBody } from "./api";
import type { PricingRequestFormValues } from "./input-schemas";
import type { PricingRequest, PricingRequestDraft, PricingRequestStatus } from "./types";

export const requestLabel = (request: { requestNumber: string; revisionNo: number }) =>
  PRICING_REQUEST_LABELS.revision(request.requestNumber, request.revisionNo);

export const holderOf = (status: PricingRequestStatus): string | null =>
  PRICING_REQUEST_HOLDER_LABELS[status];

/** The step the strip stands on: the flow index, past the end once quoted; a side exit stands where it left. */
export function stripPosition(request: Pick<PricingRequest, "status" | "returned" | "costed">): {
  current: number;
  endTone?: "danger" | "muted";
  alert?: { index: number; text: string };
} {
  const index = PRICING_REQUEST_FLOW.indexOf(
    request.status as (typeof PRICING_REQUEST_FLOW)[number],
  );
  if (request.status === "QUOTED") return { current: PRICING_REQUEST_FLOW.length };
  if (index >= 0) return { current: index };
  const at = request.returned?.from === "COSTING" ? 1 : request.costed ? 2 : 0;
  const text = PRICING_REQUEST_STATUS_LABELS[request.status];
  if (request.status === "RETURNED") return { current: at, alert: { index: at, text } };
  return { current: at, endTone: "muted", alert: { index: at, text } };
}

/** The warehouses printing every line: one of them prints and ships the whole order (ADR-0023), else none can take it. */
export function warehousesPrintingAll(
  lines: readonly Pick<CostingFacts["lines"][number], "warehouses">[],
): CostingFacts["warehouses"] {
  const [first, ...rest] = lines;
  if (!first) return [];
  return first.warehouses.filter((warehouse) =>
    rest.every((line) => line.warehouses.some((other) => other.id === warehouse.id)),
  );
}

/** `cartons` spread over `batches`, the remainder on the first ones: 10 over 3 → 4, 3, 3. */
export function evenSplit(cartons: number, batches: number): number[] {
  if (batches <= 0) return [];
  const base = Math.floor(cartons / batches);
  const rest = cartons - base * batches;
  return Array.from({ length: batches }, (_, index) => base + (index < rest ? 1 : 0));
}

/**
 * Each batch's delivery date as the form shows it, one slot per batch: with several batches the first one IS the
 * requested delivery date (BE `PricingRequest.requireDates`: "the first delivery date is the requested delivery date"),
 * so the form keeps one value for both and never a second copy that could differ.
 */
export function batchDates(
  form: Pick<PricingRequestFormValues, "batchCount" | "requestedDeliveryDate" | "deliveryDates">,
): string[] {
  return Array.from({ length: form.batchCount }, (_, at) =>
    at === 0 ? (form.requestedDeliveryDate ?? "") : (form.deliveryDates[at] ?? ""),
  );
}

/** Resize every line's batch split to `batches`, spreading again only a line whose split no longer fits. */
export function resizeBatches(
  lines: readonly PricingRequestFormValues["lines"][number][],
  batches: number,
) {
  return lines.map((line) =>
    line.batchCartons.length === batches
      ? line
      : { ...line, batchCartons: evenSplit(line.cartons, batches) },
  );
}

export function formFromDraft(draft: PricingRequestDraft): PricingRequestFormValues {
  const batchCount = Math.max(1, draft.batchCount);
  return {
    customerId: draft.customerId,
    deliveryAddressId: draft.deliveryAddressId ?? "",
    batchCount,
    // One value for "requested" and batch 1 (batchDates): a prefill naming only the dates starts from the first.
    requestedDeliveryDate: draft.requestedDeliveryDate ?? draft.deliveryDates[0] ?? null,
    deliveryDates: draft.deliveryDates,
    salesNote: "",
    revisionReason: null,
    belowMoqNote: "",
    lines: draft.lines.map((line) => ({
      sku: line.sku,
      designId: line.designId ?? null,
      productName: line.productName ?? line.designName ?? null,
      unitsPerCarton: line.unitsPerCarton,
      amendsOrderLineId: line.amendsOrderLineId ?? null,
      moq: line.moq ?? null,
      cartons: line.cartons,
      batchCartons:
        line.batchCartons.length === batchCount
          ? line.batchCartons
          : evenSplit(line.cartons, batchCount),
    })),
  };
}

/**
 * The customer's own batch count (§10 `desiredBatchCount`) as the starting batch count of the confirm form: the lines are
 * split again evenly and dates past it dropped. Absent or out of range → the prefill's figures unchanged.
 */
export function withDesiredBatches(
  form: PricingRequestFormValues,
  desired: number | null,
  maxBatches: number,
): PricingRequestFormValues {
  if (!desired || desired < 1 || desired > maxBatches || desired === form.batchCount) return form;
  return {
    ...form,
    batchCount: desired,
    lines: resizeBatches(form.lines, desired),
    deliveryDates: form.deliveryDates.slice(0, desired),
  };
}

export function formFromRequest(request: PricingRequest): PricingRequestFormValues {
  return {
    customerId: request.customerId,
    deliveryAddressId: request.deliveryAddress.addressId,
    batchCount: request.batchCount,
    requestedDeliveryDate: request.requestedDeliveryDate ?? request.deliveryDates[0] ?? null,
    deliveryDates: request.deliveryDates,
    salesNote: request.salesNote ?? "",
    revisionReason: "",
    belowMoqNote: request.belowMoqNote ?? "",
    lines: request.lines.map((line) => ({
      sku: line.sku,
      designId: line.designId ?? null,
      productName: line.productName ?? line.designName ?? null,
      unitsPerCarton: line.unitsPerCarton,
      amendsOrderLineId: line.amendsOrderLineId ?? null,
      moq: null,
      cartons: line.cartons,
      batchCartons: line.batchCartons,
    })),
  };
}

export function bodyFromForm(form: PricingRequestFormValues): PricingRequestBody {
  return {
    batchCount: form.batchCount,
    requestedDeliveryDate: form.requestedDeliveryDate || null,
    // The schema keeps the filled dates a prefix (no gap), so dropping the blanks keeps each date on its batch.
    deliveryDates: batchDates(form).filter(Boolean),
    deliveryAddressId: form.deliveryAddressId,
    salesNote: form.salesNote.trim() || null,
    belowMoqNote: form.belowMoqNote.trim() || null,
    lines: form.lines.map((line) => ({
      sku: line.sku,
      designId: line.designId,
      cartons: line.cartons,
      batchCartons: line.batchCartons.slice(0, form.batchCount),
      amendsOrderLineId: line.amendsOrderLineId,
    })),
  };
}
