/**
 * Where a BE refusal of a quote save lands on the form (pure): a field error's body path → the form path, and the codes
 * that belong to one field.
 */

import type { Path } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

/** `lines[2].cartons` (BE) → `lines.2.cartons` (react-hook-form). */
export function toFormPath(field: string): string {
  return field.replace(/\[(\d+)\]/g, ".$1");
}

/**
 * A BE field of the body → the form's: `fees[i]` are the plate fees in order (form-body.ts; no shipping fee is sent any
 * more, VC-1); `batches[k]` is a batch left empty (§1.2 rule 3) — shown on the batch count, as the form shows it;
 * `lines[i].amendsOrderLineId` (a supplement line) — on the line's SKU.
 */
export function bodyFieldPath(field: string): string | null {
  const fee = /^fees\[(\d+)\]/.exec(field);
  if (fee) return `plateFees.${fee[1]}.amount`;
  // Flow audit 2026-12-03 §6: `QUOTE_SUPPLEMENT_LINE_INVALID` nêu dòng đơn mà dòng trỏ tới — hiện ở ô SKU của dòng.
  const amends = /^lines\[(\d+)\]\.amendsOrderLineId$/.exec(field);
  if (amends) return `lines.${amends[1]}.sku`;
  return /^batches\[\d+\]$/.test(field) ? "plannedDeliveryBatches" : null;
}

/** Refusals that belong to one field of the form (HOP-DONG-API shipping-fee §3.3 Q1 for the address / warehouse ones). */
export const FIELD_BY_CODE: Readonly<Record<string, Path<QuoteFormValues>>> = {
  CUSTOMER_NOT_ACTIVE: "customerId",
  ADDRESS_NOT_FOUND: "deliveryAddressId",
  QUOTE_DELIVERY_ADDRESS_INCOMPLETE: "deliveryAddressId",
  WAREHOUSE_NOT_FOUND: "originWarehouseId",
  QUOTE_ORIGIN_WAREHOUSE_INACTIVE: "originWarehouseId",
  // Flow audit 2026-12-03 §2: báo giá mới phải có dự án; dự án đã gắn thì cố định.
  QUOTE_PROJECT_REQUIRED: "projectId",
  QUOTE_PROJECT_FIXED: "projectId",
};
