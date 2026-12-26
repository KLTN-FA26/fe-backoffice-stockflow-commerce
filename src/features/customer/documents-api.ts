/**
 * Báo giá của một khách (UI/UX bo-30): danh sách BE lọc theo `customerId`, mới nhất trước (thứ tự mặc định của BE).
 * Quyền: `sales-quotes:READ` — trang gọi chỉ khi có.
 */

import { api } from "@/lib/api/client";

import { customerQuotePageSchema } from "./documents-schemas";

import type { PaginatedResponse } from "@/lib/api/query-factory";
import type { CustomerQuoteRow } from "./types";

export interface CustomerDocumentsParams {
  customerId: string;
  /** Trang đánh số từ 0 (BE `PageResponse`). */
  page: number;
  size: number;
}

const paramsOf = ({ customerId, page, size }: CustomerDocumentsParams) =>
  new URLSearchParams({ customerId, page: String(Math.max(0, page)), size: String(size) });

export async function listCustomerQuotes(
  params: CustomerDocumentsParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<CustomerQuoteRow>> {
  const { data } = await api.get<unknown>("/quotes", { params: paramsOf(params), signal });
  return customerQuotePageSchema.parse(data);
}
