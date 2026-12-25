"use client";

import { PRODUCTION_LABELS } from "@/constants";

import { formatFixed } from "@/lib/format/number";

import { hasCapacityWarning } from "@/features/production-order/selectors";

import { Alert } from "@/components/shared/Alert";

import type { ProductionOrder } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.detail;
/** Số m³ còn thiếu; 0 (đơn vẫn vừa chỗ hiện tại) hay không tính được thì không nêu số. */
const lacking = (value: number | null | undefined) => (value ? formatFixed(value, 2) : null);

/**
 * BR-25 (docs 17 §6): thể tích Đơn sản xuất vượt còn trống dự kiến, hoặc vượt nếu gửi hết các Đơn sản xuất nháp khác về
 * cùng kho → cảnh báo, KHÔNG chặn nút nào. Hiện lúc nháp, ngay trước khi Điều phối sản xuất gửi (BE tính lại mỗi lần đọc —
 * docs 06 §4.6 bước 6, chốt lại 2026-11-20).
 */
export function CapacityWarning({ order }: { order: ProductionOrder }) {
  const capacity = order.capacity;
  if (!capacity || !hasCapacityWarning(order)) return null;
  const code = capacity.board.warehouseCode;
  return (
    <Alert tone="warning" title={L.capacityTitle}>
      <p className="tabular-nums">
        {capacity.exceedsProjected
          ? L.capacityProjected(code, lacking(capacity.shortfallM3))
          : L.capacityIfAllApproved(code)}
      </p>
    </Alert>
  );
}
