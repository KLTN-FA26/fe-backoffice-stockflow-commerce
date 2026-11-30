/** Truy xuất lô — hàm thuần: chữ nguồn gốc, số lượng, đường dẫn chi tiết. */

import { ADMIN_ROUTES } from "@/constants";
import { STOCK_MOVEMENT_LABELS, STOCK_MOVEMENT_TYPES } from "@/constants/inventory";
import { formatNumber } from "@/lib/format/number";

import { LOT_TRACE_LABELS as L } from "./labels";

import type { Lot } from "./types";

/** Loại biến động sổ kho (BE `movementType`) bằng tiếng Việt; mã BE mới chưa có trong constants thì hiện nguyên mã. */
export function movementTypeText(type: string | null | undefined): string {
  if (!type) return "—";
  const known = STOCK_MOVEMENT_TYPES.find((value) => value === type);
  return known ? STOCK_MOVEMENT_LABELS[known] : type;
}

/**
 * Nguồn gốc (BR-22: lô = mã Đơn sản xuất): "Đơn sản xuất {mã}"; `UNTRACED` (tồn đầu kỳ, open-question C45) → "Chưa
 * truy được nguồn gốc". Không bao giờ hiện mã kỹ thuật.
 */
export function originText(lot: Pick<Lot, "origin" | "productionOrderCode" | "lotNumber">): string {
  if (lot.origin === "UNTRACED") return L.origin.untraced;
  const code = lot.productionOrderCode ?? lot.lotNumber;
  if (lot.origin === "PRODUCTION_ORDER" && code) return L.origin.productionOrder(code);
  return L.origin.unknown;
}

/** Trạng thái một lần giữ (BE `ReservationStatus`) bằng tiếng Việt; mã mới chưa biết thì hiện nguyên mã. */
export function holdStatusText(status: string): string {
  return L.holdStatus[status] ?? status;
}

/** Kho nhận của lô: tên, không có thì mã (tiền tố vị trí); BE không tra được → "—". */
export function receivingWarehouseText(
  lot: Pick<Lot, "receivingWarehouseName" | "receivingWarehouseCode">,
): string {
  return lot.receivingWarehouseName ?? lot.receivingWarehouseCode ?? "—";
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
