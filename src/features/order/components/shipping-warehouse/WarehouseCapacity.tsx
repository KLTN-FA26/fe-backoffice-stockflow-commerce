import { ORDER_SHIPPING_WAREHOUSE_LABELS } from "@/constants";
import { formatFixed } from "@/lib/format/number";
import { Notice } from "@/components/shared/Notice";

import { hasCapacityWarning } from "../../shipping-warehouse-rules";

import type { ShippingWarehouseOption } from "../../shipping-warehouse-schemas";

const L = ORDER_SHIPPING_WAREHOUSE_LABELS.dialog;

// Always two decimals, so the figures of one warehouse line up ("82,96 m³" beside "7,44 m³", not "82,963" / "7,44");
// a shortage is said in words, never as a negative volume
const volume = (m3: number | null | undefined) => {
  if (m3 == null) return null;
  return m3 < 0 ? L.short(formatFixed(-m3, 2)) : L.volume(formatFixed(m3, 2));
};

/**
 * Hai số docs 17 §4.2 bước 2 đòi hiện cho Sale ở mỗi kho: tồn khả dụng (thùng, ở dòng "Có sẵn x/y thùng") và còn trống
 * dự kiến (m³) — đây là số thứ hai. Không có số (kho không đọc được bảng sức chứa) thì không hiện.
 */
export function ProjectedFree({ option }: { option: ShippingWarehouseOption }) {
  const free = option.projectedFreeM3;
  const projected = volume(free);
  if (free == null || projected === null) return null;
  if (free < 0)
    return (
      <span className="text-ink-primary block text-xs tabular-nums">
        {L.projectedShort(formatFixed(-free, 2))}
      </span>
    );
  return (
    <span className="text-ink-secondary block text-xs tabular-nums">
      {L.projectedFree}: <span className="text-ink-primary">{projected}</span>
    </span>
  );
}

/**
 * Các số còn lại của sức chứa (đơn nháp, còn trống nếu gửi hết đơn nháp, cần cho phần phải sản xuất) — để trong "Chi tiết",
 * không chen vào hai số chính (docs 06 §4.6). Số nào BE không tính được (thùng chưa có kích thước) thì không hiện.
 */
export function CapacityDetails({ option }: { option: ShippingWarehouseOption }) {
  const metrics = [
    [L.pending, volume(option.pendingM3)],
    [L.freeIfAllApproved, volume(option.freeIfAllApprovedM3)],
    [L.needed, volume(option.neededM3)],
  ].filter((metric): metric is [string, string] => metric[1] !== null);
  if (metrics.length === 0) return null;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs">
      {metrics.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-2">
          <dt className="text-ink-secondary">{label}</dt>
          <dd className="text-ink-primary tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Cảnh báo sức chứa (BR-25): phần phải sản xuất có thể không vừa chỗ trống (`exceedsProjected` / `exceedsIfAllApproved`)
 * chỉ là CẢNH BÁO — kho vẫn chọn được. Một câu duy nhất cho cả hai cờ (KE-HOACH §5.1); không nêu số m³ (Sale không được
 * xem sức chứa — QUYET-DINH B3). Luôn hiện, không giấu trong "Chi tiết".
 */
export function CapacityWarnings({ option }: { option: ShippingWarehouseOption }) {
  if (!hasCapacityWarning(option)) return null;
  return (
    <Notice tone="warning" live>
      {L.capacityWarning}
    </Notice>
  );
}
