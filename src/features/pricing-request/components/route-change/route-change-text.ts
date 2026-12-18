import { ROUTE_CHANGE_LABELS as C } from "@/constants/labels-pricing-request-form";

import type { RouteChange } from "../../types";

/** "Kho: A → B · 2 xưởng" — what a change moves. */
export function routeChangeSummary(change: RouteChange): string {
  const parts: string[] = [];
  if (change.warehouse)
    parts.push(C.warehouseChange(change.fromRoute.warehouse.name, change.warehouse.name));
  const producers = change.lines.filter((line) => line.toProducer).length;
  if (producers > 0) parts.push(C.producerChanges(producers));
  return parts.join(" · ") || C.unchanged;
}
