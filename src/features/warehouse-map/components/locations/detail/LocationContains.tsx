"use client";

import { STOCK_PACKAGE_PERMISSIONS, WAREHOUSE_LOCATION_LABELS as L } from "@/constants";
import { useCan } from "@/lib/auth";
import { formatNumber } from "@/lib/format";

import { useLocationSummary } from "@/features/warehouse-map/queries";

const D = L.detail;

/**
 * Một câu "Đang chứa N SKU, N thùng, N cái" — tính từ chính dữ liệu bảng hàng (`location-summary`, React Query dùng
 * chung khoá nên không gọi thêm). Trống / chưa đọc được hàng thì không hiện (khoang hàng đã nói).
 */
export function LocationContains({ code, enabled }: { code: string; enabled: boolean }) {
  const canRead = useCan(STOCK_PACKAGE_PERMISSIONS.read) && enabled;
  const { data } = useLocationSummary(code, canRead);
  if (!data || data.length === 0) return null;
  const skus = new Set(data.map((line) => line.sku)).size;
  const cartons = data.reduce((sum, line) => sum + line.wholeCartons, 0);
  const units = data.reduce((sum, line) => sum + line.totalUnits, 0);
  const num = (value: number) => (
    <strong className="text-ink-primary font-[family-name:var(--font-display)] text-lg font-semibold tabular-nums">
      {formatNumber(value)}
    </strong>
  );
  return (
    <p className="text-ink-secondary flex flex-wrap items-baseline gap-x-2 text-sm">
      <span>{D.contains}</span>
      {num(skus)} <span>{D.containsSku},</span>
      {num(cartons)} <span>{D.containsCartons},</span>
      {num(units)} <span>{D.containsUnits}</span>
    </p>
  );
}
