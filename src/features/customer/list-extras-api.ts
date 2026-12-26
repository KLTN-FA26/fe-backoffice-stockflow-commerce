/**
 * `GET /orders/sales-contacts` — Sale liên hệ gần nhất của một trang khách (audit bo-29). Khách chưa từng được gửi báo giá /
 * hợp đồng không có phần tử; `null` = không dùng được (403 / BE chưa có) → danh sách ẩn cột, không vỡ trang.
 */

import { getByCustomerIds } from "@/lib/api/by-customer-ids";

import { salesContactDtoSchema } from "./list-extras-schemas";

import type { SalesContact } from "./types";

export function listSalesContacts(
  customerIds: readonly string[],
  signal?: AbortSignal,
): Promise<Map<string, SalesContact> | null> {
  return getByCustomerIds("/orders/sales-contacts", customerIds, salesContactDtoSchema, signal);
}
