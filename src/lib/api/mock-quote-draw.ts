/**
 * The draw of a costed pricing request in the quote mock (HOP-DONG-API 2026-12-18 §6.1): the DRAFT takes the request's
 * SKUs, cartons, batches, address and project; prices are left to the reference (ADR-0021). Used by the mock route
 * `POST /pricing-requests/{id}/quote` and, through `drawMockDraft`, by the quote mock suites, so both walk one path.
 */

import { addressSnapshot, customerAddresses } from "./mock-quote-address-book";
import { MOCK_PROJECT_XANH } from "./mock-quote-project";
import { createQuote } from "./mock-quote-rules";
import { WF02_DEMO_CUSTOMER_ID, XANH_SKU, addDays, vnDay } from "./mock-quote-seed";
import { findMockQuote } from "./mock-quote-store";

import type { MockQuote, MockQuotePricingRequest } from "./mock-quote-store";

export interface MockDraftLine {
  sku: string;
  cartons: number;
  cartonPrice?: number;
  batchCartons?: number[];
}

export interface MockDraftInput {
  customerId?: string;
  projectId?: string;
  lines?: MockDraftLine[];
  requestedDeliveryDate?: string;
  plannedDeliveryBatches?: number;
  /** The request drawn; a made-up COSTED request when absent (quote suites only). */
  pricingRequest?: MockQuotePricingRequest;
  /** The warehouse of a quote from before the pricing requests: only the order's `quotedWarehouse` reads it. */
  originWarehouseId?: string | null;
}

/** Writes the DRAFT of a costed request into the quote store and returns the stored record. */
export function writeMockDraft(input: MockDraftInput = {}): MockQuote {
  const customerId = input.customerId ?? WF02_DEMO_CUSTOMER_ID;
  const quote = createQuote({
    requestId: crypto.randomUUID(),
    customerId,
    projectId: input.projectId ?? MOCK_PROJECT_XANH,
    validUntil: addDays(vnDay(), 10),
    requestedDeliveryDate: input.requestedDeliveryDate ?? addDays(vnDay(), 21),
    lines: input.lines ?? [{ sku: XANH_SKU, cartons: 60 }],
    fees: [],
  });
  const address = customerAddresses(customerId)[0];
  const stored = findMockQuote(quote.id) ?? quote;
  Object.assign(stored, {
    plannedDeliveryBatches: input.plannedDeliveryBatches ?? 1,
    deliveryAddressId: address?.addressId ?? null,
    deliveryAddress: address ? addressSnapshot(address) : null,
    ...(input.originWarehouseId === undefined
      ? {}
      : { originWarehouseId: input.originWarehouseId }),
    pricingRequest: input.pricingRequest ?? {
      id: crypto.randomUUID(),
      requestNumber: `YCG-${quote.quoteNumber}`,
      revisionNo: 1,
      status: "COSTED",
    },
  });
  return stored;
}
