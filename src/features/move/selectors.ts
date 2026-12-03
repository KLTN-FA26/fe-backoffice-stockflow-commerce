import { PUTAWAY_DETAIL_LABELS } from "@/constants";
import {
  MOVE_CARTON_STATUS_IN_STOCK,
  MOVE_LIMITS,
  MOVE_MESSAGES,
  MOVE_STAGING_AREA_TYPE,
} from "@/constants/move";

import { formatDecimal } from "@/lib/format";

import type { SlottingSuggestionItem } from "@/components/backoffice/SlottingSuggestionList";
import type { BinSuggestion, Carton, ScannedCarton, WarehouseLayout } from "./types";

// BE `LocationId`: trim + upper case.
export function normalizeLocation(code: string): string {
  return code.trim().toUpperCase();
}

// LPN in hoa trên tem (BE `LPN-yyyyMMdd-nnnnnn`); máy quét / người gõ có thể kèm khoảng trắng hoặc chữ thường.
export function normalizeLpn(lpn: string): string {
  return lpn.trim().toUpperCase();
}

/** Warehouse prefix = the segment before the first hyphen (BE `LocationId.warehouseCode()`). */
export function warehouseOf(code: string): string {
  const normalized = normalizeLocation(code);
  const dash = normalized.indexOf(MOVE_LIMITS.warehouseSeparator);
  return dash > 0 ? normalized.slice(0, dash) : normalized;
}

/** Mã thuộc kho của tab — vị trí `HCM-…` của kho `HCM` (06 BR-10). */
export function isInWarehouse(code: string, prefix: string): boolean {
  return normalizeLocation(code).startsWith(
    `${prefix.toUpperCase()}${MOVE_LIMITS.warehouseSeparator}`,
  );
}

/**
 * Lý do một thùng vừa tra KHÔNG được vào danh sách (docs 11 §4.1 bước 1), hoặc `null`. UI-only — BE kiểm lại khi gửi:
 * - BR-05: thùng có phần giữ cho đơn (`reserved > 0`) chỉ rời vị trí bằng lấy hàng (STOCK_PACKAGE_HELD).
 * - BR-04: chỉ thùng `IN_STOCK` mới chuyển (INVALID_STOCK_PACKAGE_TRANSITION).
 * - BR-01: thùng ở kho khác kho của tab (403 OUT_OF_DATA_SCOPE / MOVE_ACROSS_WAREHOUSES).
 */
export function cartonProblem(carton: Carton, prefix: string): string | null {
  if (carton.status !== MOVE_CARTON_STATUS_IN_STOCK) {
    return MOVE_MESSAGES.notInStock(carton.lpn, carton.status);
  }
  if (carton.reserved > 0) return MOVE_MESSAGES.held(carton.lpn);
  if (!carton.locationCode || !isInWarehouse(carton.locationCode, prefix)) {
    return MOVE_MESSAGES.cartonOtherWarehouse(carton.lpn, prefix.toUpperCase());
  }
  return null;
}

/**
 * Lỗi vị trí đích của một dòng (docs 11 BR-01), hoặc `null`. Chưa nhập đích không phải lỗi để báo — dòng chỉ chưa gửi
 * được. UI-only — Backend phải re-check (WarehouseScope.requireLocation, requireMovableBetween → 422).
 */
export function destinationProblem(
  carton: ScannedCarton,
  toLocation: string,
  prefix: string,
): string | null {
  const to = normalizeLocation(toLocation);
  if (to === "") return null;
  if (warehouseOf(to) !== prefix.toUpperCase())
    return MOVE_MESSAGES.otherWarehouse(prefix.toUpperCase());
  if (carton.locationCode && normalizeLocation(carton.locationCode) === to) {
    return MOVE_MESSAGES.alreadyHere;
  }
  return null;
}

export interface MoveGroup {
  toLocation: string;
  lpns: string[];
}

/**
 * Bảng lệnh → các lệnh gửi BE: BE nhận MỘT đích cho mỗi lệnh (`MoveStockPackagesRequest.toLocation`), nên các dòng gom
 * theo đích (chuẩn hoá), giữ thứ tự xuất hiện. "Tất cả hoặc không" (docs 11 BR-07) giữ trong từng nhóm. Dòng chưa có đích
 * bị bỏ qua.
 */
export function moveGroups(
  cartons: readonly ScannedCarton[],
  destinations: Readonly<Record<string, string>>,
): MoveGroup[] {
  const groups = new Map<string, string[]>();
  for (const carton of cartons) {
    const to = normalizeLocation(destinations[carton.lpn] ?? "");
    if (to !== "") groups.set(to, [...(groups.get(to) ?? []), carton.lpn]);
  }
  return [...groups].map(([toLocation, lpns]) => ({ toLocation, lpns }));
}

/**
 * Vị trí đích gợi ý (docs 11 §4.1 bước 2): bin / khu `usable` của kho, không phải khu tập kết (BR-09), khác vị trí hiện
 * tại của mọi thùng trong danh sách. Sắp xếp, không trùng.
 */
export function destinationCodes(
  layout: WarehouseLayout | undefined,
  exclude: readonly string[] = [],
): string[] {
  if (!layout) return [];
  const skip = new Set(exclude.map(normalizeLocation));
  const places = [
    ...layout.shelves.flatMap((shelf) => shelf.levels.flatMap((level) => level.bins)),
    ...layout.areas,
  ];
  const codes = places
    .filter((place) => place.usable === true && place.locationCode)
    .filter((place) => place.type !== MOVE_STAGING_AREA_TYPE)
    .map((place) => normalizeLocation(place.locationCode ?? ""))
    .filter((code) => !skip.has(code));
  return [...new Set(codes)].sort();
}

/** Thùng đã tra → dòng của danh sách sẽ chuyển. */
export function toScanned(carton: Carton): ScannedCarton {
  return {
    lpn: normalizeLpn(carton.lpn),
    sku: carton.sku,
    lotNumber: carton.lotNumber ?? null,
    onHand: carton.onHand,
    locationCode: carton.locationCode ?? null,
  };
}

/** LPN hỏi gợi ý: chuẩn hoá, bỏ trống + trùng, sắp xếp — bỏ rồi thêm lại cùng thùng không hỏi lại BE. */
export function suggestionLpns(lpns: readonly string[]): string[] {
  return [...new Set(lpns.map(normalizeLpn).filter(Boolean))].sort();
}

const R = PUTAWAY_DETAIL_LABELS;

/**
 * Bin gợi ý → dòng của `SlottingSuggestionList`: lý do dùng nhãn của màn cất hàng (docs 05 §4.3), m³ tối đa 3 chữ số lẻ,
 * kg 1 chữ số lẻ; null = không giới hạn.
 */
export function suggestionItems(suggestions: readonly BinSuggestion[]): SlottingSuggestionItem[] {
  return suggestions.map((s) => ({
    locationCode: s.locationCode,
    reason: R.reason[s.reason],
    freeVolume: s.freeVolumeM3 == null ? null : R.cubicMeters(formatDecimal(s.freeVolumeM3, 3)),
    freeWeight: s.freeWeightKg == null ? null : R.kilograms(formatDecimal(s.freeWeightKg, 1)),
  }));
}
