/**
 * What "Báo giá lại" tells the user (B3.1; BE `RequoteResponse`): the draft made (or found again), the SKUs that wait for
 * a cost (a cost request opened for their cartons), and the lines kept at last time's price that are now below the floor.
 * Pure text builders, so the toasts are tested without rendering.
 */

import {
  COST_REQUEST_STATUS_LABELS,
  REQUOTE_REFUSAL_LABELS,
} from "@/constants/labels-quote-costing";
import { REQUOTE_LABELS as L } from "@/constants/labels-requote";

import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import type { CostRequestStatus } from "@/constants/quote-costing";
import type { RequoteOutcome, RequoteRefusalInfo } from "@/lib/references/requote";

const statusLabel = (status: string) =>
  (COST_REQUEST_STATUS_LABELS as Readonly<Record<string, string>>)[status] ??
  COST_REQUEST_STATUS_LABELS["OPEN" satisfies CostRequestStatus];

/** "SKU-A (20, 50 thùng) · SKU-B (100 thùng)" — one entry per cost request opened. */
export function costRequestsText(requests: RequoteOutcome["openedCostRequests"]): string {
  return requests
    .map((request) =>
      request.cartons.length > 0
        ? `${request.sku} (${L.cartons(request.cartons.map(formatNumber))})`
        : `${request.sku} (${statusLabel(request.status)})`,
    )
    .join(" · ");
}

const money = (value: number | null) => (value === null ? "—" : formatMoney(value, "VND"));

/** "Dòng 1 SKU-A: 900 ₫ < sàn 950 ₫" — prices of one piece, as the BE answers them. */
export function belowFloorText(lines: RequoteOutcome["belowFloorLines"]): string {
  return lines
    .map(
      (line) =>
        `Dòng ${line.lineNo} ${line.sku}: ${money(line.unitPrice)} < sàn ${money(line.floorUnitPrice)}`,
    )
    .join(" · ");
}

/** The refusal in Vietnamese: the BE's reason label, and the SKUs no longer sold when it names them. */
export function refusalText(refusal: RequoteRefusalInfo): string {
  const reason = refusal.reason ? REQUOTE_REFUSAL_LABELS[refusal.reason] : null;
  const head = reason ? `${L.refused}: ${reason}` : L.refused;
  return refusal.skus.length > 0 ? `${head} (${refusal.skus.join(", ")})` : head;
}
