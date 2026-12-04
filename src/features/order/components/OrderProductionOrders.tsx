"use client";

import { ApiError } from "@/lib/api/error";

import { isProductionForbidden } from "../errors";

import { OrderLoadError } from "./OrderLoadError";

/* ── Thông báo cấp đơn ───────────────────────────────────────────────── */

interface ProductionQueryState {
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

/**
 * Trạng thái tải đơn sản xuất ở cấp đơn — lỗi chỉ báo ở đây, KHÔNG làm hỏng trang đơn. Thiếu quyền
 * (FE biết trước, hoặc BE trả 403) → ẩn phần sản xuất; lỗi khác (5xx, mạng, dữ liệu
 * sai định dạng) → báo lỗi + Thử lại. Danh sách rỗng KHÔNG phải lỗi — từng dòng tự báo "chưa có".
 */
export function ProductionStatusNotice({
  query,
  canRead,
}: {
  query: ProductionQueryState;
  /** `production-orders:READ` — UI-only, Backend phải re-check (ProductionOrderController#list). */
  canRead: boolean;
}) {
  if (!canRead) return null;
  if (!query.isError) return null;
  if (query.error instanceof ApiError && isProductionForbidden(query.error)) {
    return null;
  }
  // Lỗi gốc (không chỉ ApiError): sai hợp đồng (ZodError) phải báo "dữ liệu sai định dạng", không
  // rơi về "không tìm thấy đơn"
  return <OrderLoadError inline error={query.error} onRetry={() => void query.refetch()} />;
}
