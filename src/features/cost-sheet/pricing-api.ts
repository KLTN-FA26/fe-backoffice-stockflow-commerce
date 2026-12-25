/**
 * Costing of one pricing request — API (HOP-DONG-API §4.1–4.3, §2.8). The facts need `production-pricing-routes:READ`,
 * the costs `sales-cost-sheets:READ`, entering and returning `sales-cost-sheets:CREATE` (the Accountant). Parsed once
 * here.
 */

import { api } from "@/lib/api/client";

import { costingFactsSchema, costingQueueSchema, pricingCostsSchema } from "./pricing-schemas";

import type { EnterCostsBody } from "./costing-input";
import type { CostingFacts, CostingQueue, PricingCosts } from "./types";

const path = (id: string, suffix: string) => `/pricing-requests/${encodeURIComponent(id)}${suffix}`;

/** "Thông số tính giá": everything the Accountant prices from, read-only, with the copy text. */
export async function getCostingFacts(id: string, signal?: AbortSignal): Promise<CostingFacts> {
  const { data } = await api.get<unknown>(path(id, "/costing-facts"), { signal });
  return costingFactsSchema.parse(data);
}

/** The costs of a COSTED / QUOTED request (never shown to Sales Staff: they hold no `sales-cost-sheets:READ`). */
export async function getPricingCosts(id: string, signal?: AbortSignal): Promise<PricingCosts> {
  const { data } = await api.get<unknown>(path(id, "/costs"), { signal });
  return pricingCostsSchema.parse(data);
}

/** The request waiting for a cost whose deadline comes first, and how many wait (`GET /pricing-requests`, §2.1). */
export async function getCostingQueueHead(signal?: AbortSignal): Promise<CostingQueue> {
  const params = { step: "COSTING", sort: "dueAt,asc", page: 0, size: 1 };
  const { data } = await api.get<unknown>("/pricing-requests", { params, signal });
  return costingQueueSchema.parse(data);
}

/** One unit cost per line, freight included: AWAITING_COST → COSTED. */
export async function enterPricingCosts(input: {
  id: string;
  body: EnterCostsBody;
}): Promise<PricingCosts> {
  const { data } = await api.post<unknown>(path(input.id, "/costs"), input.body);
  return pricingCostsSchema.parse(data);
}

/** "Trả lại Sale" from the costing step: AWAITING_COST → RETURNED. The answer is the request, which this screen reloads. */
export async function returnCosting(input: {
  id: string;
  version: number;
  reason: string;
}): Promise<void> {
  await api.post<unknown>(path(input.id, "/cost-return"), {
    version: input.version,
    reason: input.reason,
  });
}
