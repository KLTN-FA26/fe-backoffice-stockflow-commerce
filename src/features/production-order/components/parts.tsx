"use client";

import {
  PRODUCTION_LABELS,
  PRODUCTION_ORDER_STATUS_DISPLAY,
  PRODUCTION_ORDER_STATUS_LABELS,
} from "@/constants";
import { formatDate } from "@/lib/format/date";
import { formatDeliveryWindow } from "@/lib/format/delivery-window";
import { EMPTY_CELL } from "@/components/shared/column-helpers";
import { StatusDot } from "@/components/shared/StatusDot";
import { StatusTag } from "@/components/shared/StatusTag";

import type { ProductionOrderKind, ProductionOrderStatus } from "@/constants";

/** Trạng thái Đơn sản xuất: tone theo chuỗi docs 17 §5.3 (status-map), nhãn tiếng Việt riêng của Đơn sản xuất. */
export function ProductionStatusDot({
  status,
  size = "sm",
}: {
  status: ProductionOrderStatus;
  size?: "sm" | "md";
}) {
  return (
    <StatusDot
      domain="order"
      size={size}
      status={PRODUCTION_ORDER_STATUS_DISPLAY[status]}
      label={PRODUCTION_ORDER_STATUS_LABELS[status]}
    />
  );
}

/** Đơn bù thùng hỏng / đơn giao bù; đơn thường không có nhãn. */
export const ProductionKindTag = ({ kind }: { kind: ProductionOrderKind }) =>
  kind === "STANDARD" ? null : <StatusTag>{PRODUCTION_LABELS.kind[kind]}</StatusTag>;

/**
 * Cửa sổ giao "từ – đến" (docs 14 BR-23); thiếu đầu nào hiện "—" đầu đó. Hai ngày trùng (giao chậm nhất ngày X, kế hoạch 2
 * §B) → "Chậm nhất dd/MM/yyyy".
 */
export function formatWindow(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  if (!start && !end) return EMPTY_CELL;
  if (start && end && start.slice(0, 10) === end.slice(0, 10))
    return formatDeliveryWindow(start, end);
  return `${start ? formatDate(start) : EMPTY_CELL} – ${end ? formatDate(end) : EMPTY_CELL}`;
}

/** Mã rút gọn khi không tra được tên (thiếu quyền / bản ghi đã xoá) — không đoán tên. Chỉ còn dùng ở lịch sản xuất. */
export const shortId = (id: string): string => id.slice(0, 8);

/** Dòng phụ nhỏ dưới giá trị của ô thông số (cửa sổ giao, liên hệ, còn N ngày…). */
export const FactSub = ({ children }: { children: string }) => (
  <span className="text-ink-tertiary block truncate text-xs font-normal">{children}</span>
);
