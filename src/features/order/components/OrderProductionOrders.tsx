"use client";

import { ApiError } from "@/lib/api/error";
import { Alert } from "@/components/shared/Alert";

import { isProductionForbidden } from "../errors";

import { OrderLoadError } from "./OrderLoadError";

/* ── Thông báo cấp đơn ───────────────────────────────────────────────── */

interface ProductionQueryState {
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

const NO_PRODUCTION_PERMISSION = (
  <Alert tone="info" title="Không xem được đơn sản xuất">
    Tài khoản chưa có quyền xem đơn sản xuất (production-orders:READ). Thông tin đơn khác vẫn hiển
    thị bình thường.
  </Alert>
);

/**
 * Trạng thái tải đơn sản xuất ở cấp đơn — lỗi chỉ báo ở đây, KHÔNG làm hỏng trang đơn. Thiếu quyền
 * (FE biết trước, hoặc BE trả 403) → báo không có quyền, không gọi lại; lỗi khác (5xx, mạng, dữ liệu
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
  if (!canRead) return NO_PRODUCTION_PERMISSION;
  if (!query.isError) return null;
  if (query.error instanceof ApiError && isProductionForbidden(query.error)) {
    return NO_PRODUCTION_PERMISSION;
  }
  // Lỗi gốc (không chỉ ApiError): sai hợp đồng (ZodError) phải báo "dữ liệu sai định dạng", không
  // rơi về "không tìm thấy đơn"
  return <OrderLoadError inline error={query.error} onRetry={() => void query.refetch()} />;
}
