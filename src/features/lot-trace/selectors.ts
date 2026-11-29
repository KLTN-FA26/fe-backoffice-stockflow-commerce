/** Truy xuất lô — hàm thuần: chữ nguồn gốc, số lượng, đường dẫn chi tiết. */

import { ADMIN_ROUTES } from "@/constants";
import { formatNumber } from "@/lib/format/number";

import { LOT_TRACE_LABELS as L } from "./labels";

import type { Lot } from "./types";

/**
 * Nguồn gốc (BR-22: lô = mã Đơn sản xuất): "Đơn sản xuất {mã}"; `UNTRACED` (tồn đầu kỳ, open-question C45) → "Chưa
 * truy được nguồn gốc". Không bao giờ hiện mã kỹ thuật.
 */
export function originText(lot: Pick<Lot, "origin" | "productionOrderCode" | "lotNumber">): string {
  if (lot.origin === "UNTRACED") return L.origin.untraced;
  if (lot.origin === "PRODUCTION_ORDER")
    return L.origin.productionOrder(lot.productionOrderCode ?? lot.lotNumber);
  return L.origin.unknown;
}

/** "1.200 cái"; số BE không gửi → "—". */
export function unitsText(n: number | null | undefined): string {
  return n == null ? "—" : L.units(formatNumber(n));
}

/** Chi tiết lô, giữ kho đang lọc (BE `GET /inventory/lots/{id}?warehouseId`). */
export function lotDetailHref(lotId: string, warehouseId?: string | null): string {
  const base = ADMIN_ROUTES.lots.detail(encodeURIComponent(lotId));
  return warehouseId ? `${base}?warehouseId=${encodeURIComponent(warehouseId)}` : base;
}
