/**
 * Chốt 21/12 (BE `ContractTerms.requestedSchedule`, `ContractView.requestedBatchCount`) cho mock: hợp đồng nháp của đơn
 * đến từ yêu cầu xin giá được điền sẵn lịch giao theo các đợt của yêu cầu (số thùng từng dòng mỗi đợt, ngày khách xin
 * cho từng đợt). Chỉ khi yêu cầu còn khớp đúng đơn (mỗi dòng đơn một dòng yêu cầu, Σ thùng = thùng dòng đơn); không
 * khớp hoặc đơn không từ yêu cầu → `null`, lập như cũ (1 đợt). Mock nối dòng theo SKU (dòng đơn mock không giữ id dòng
 * yêu cầu).
 */

import { schedule } from "./mock-contract-terms";
import { mockPricingRequests } from "./mock-pricing-request-store";
import { findMockQuote } from "./mock-quote-store";

import type { Wf02Order } from "./mock-contract-orders";
import type { MockBatch } from "./mock-contract-terms";
import type { MockPricingRequest } from "./mock-pricing-request-store";

function requestOf(order: Wf02Order): MockPricingRequest | null {
  const requestId = findMockQuote(order.sourceQuoteId ?? "")?.pricingRequest?.id;
  if (!requestId) return null;
  return mockPricingRequests().find((request) => request.id === requestId) ?? null;
}

const batchCountOf = (request: MockPricingRequest) =>
  typeof request.batchCount === "number" ? request.batchCount : 1;

/** `ContractView.requestedBatchCount`: số đợt của yêu cầu xin giá; null khi đơn không từ yêu cầu. */
export function requestedBatchCountOf(order: Wf02Order): number | null {
  const request = requestOf(order);
  return request ? batchCountOf(request) : null;
}

/** Lịch giao điền sẵn theo yêu cầu xin giá; null khi không có yêu cầu hoặc yêu cầu không còn khớp đơn. */
export function requestedSchedule(order: Wf02Order): MockBatch[] | null {
  const request = requestOf(order);
  if (!request) return null;
  const batches = batchCountOf(request);
  const used = new Set<string>();
  const perBatch: { orderLineId: string; cartons: number }[][] = Array.from(
    { length: batches },
    () => [],
  );
  for (const line of order.lines) {
    const asked = request.lines.find((row) => row.sku === line.sku);
    const split = asked?.batchCartons ?? [];
    const sum = split.reduce((total, cartons) => total + cartons, 0);
    if (!asked || used.has(asked.id) || split.length !== batches || sum !== line.cartons)
      return null;
    used.add(asked.id);
    split.forEach((cartons, k) => {
      if (cartons > 0) perBatch[k]!.push({ orderLineId: line.lineId, cartons });
    });
  }
  if (used.size !== request.lines.length) return null;
  const dates = Array.isArray(request.deliveryDates)
    ? request.deliveryDates.filter((day): day is string => typeof day === "string")
    : [];
  const first =
    (typeof request.requestedDeliveryDate === "string" ? request.requestedDeliveryDate : null) ??
    order.lines
      .map((line) => line.requestedDeliveryDate)
      .filter((day): day is string => day !== null)
      .sort()[0] ??
    null;
  try {
    return schedule(
      order,
      perBatch.map((lines, k) => {
        const day = dates[k] ?? (k === 0 ? first : null);
        return { windowStart: day, windowEnd: day, lines };
      }),
    );
  } catch {
    return null;
  }
}
