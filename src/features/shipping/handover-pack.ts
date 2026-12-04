/**
 * Shipping — bộ chứng từ bàn giao của một xe (SPEC 04/12/2026 §4.3, BR-37): xe còn thiếu gì trước khi in được, bộ đã in còn
 * khớp chuyến không. Hàm thuần, KHÔNG import web-only (mobile chép nguyên). UI-only — Backend phải re-check
 * (409 LOAD_DRIVER_MISSING / LOAD_PLATE_MISSING / LOAD_WAYBILL_MISSING / LABEL_REPRINT_NEEDED khi in; LOAD_DOCUMENTS_* khi bàn giao).
 */

import type { Load } from "./types";

/** Thứ tự dòng "Thiếu …" (SPEC §6.2): tài xế, biển số, mã vận đơn, nhãn in lại. */
export type PackMissing = "driver" | "plate" | "waybill" | "reprint";

type PackLoad = Partial<
  Pick<
    Load,
    "driverName" | "vehiclePlate" | "waybillNo" | "shipments" | "missingForPack" | "documentPack"
  >
>;

/** Số thùng trên xe có nhãn cần in lại (BE `needsReprint` của kiện). */
export function reprintCount(load: Pick<PackLoad, "shipments">): number {
  return (load.shipments ?? []).reduce(
    (sum, shipment) => sum + shipment.packages.filter((parcel) => parcel.needsReprint).length,
    0,
  );
}

/**
 * Xe còn thiếu gì để in bộ chứng từ. Tài xế / biển số / mã vận đơn đọc từ chính chuyến; "nhãn in lại" lấy từ kiện (hoặc cờ
 * `REPRINT` của BE `missingForPack` khi BE đếm mà kiện chưa mang cờ).
 */
export function packMissing(load: PackLoad): PackMissing[] {
  const missing: PackMissing[] = [];
  if (!load.driverName?.trim()) missing.push("driver");
  if (!load.vehiclePlate?.trim()) missing.push("plate");
  if (!load.waybillNo?.trim()) missing.push("waybill");
  if (reprintCount(load) > 0 || (load.missingForPack ?? []).includes("REPRINT")) {
    missing.push("reprint");
  }
  return missing;
}

/** Alias dùng ở cổng thao tác: các thứ còn thiếu = những gì chặn nút "In bộ chứng từ". */
export const packBlockers = packMissing;

/** Bộ chứng từ đã in và còn khớp chuyến (`documentPack.current`). */
export function isPackCurrent(load: Pick<PackLoad, "documentPack">): boolean {
  return !!load.documentPack && load.documentPack.current;
}

/** Bộ đã in nhưng chuyến đổi sau lần in → phải in lại (BR-37, XUAT4-INLAI). */
export function isPackOutdated(load: Pick<PackLoad, "documentPack">): boolean {
  return !!load.documentPack && !load.documentPack.current;
}

/**
 * Trang chuyến không có phiên bản thùng để gọi `label-reprint` → đưa tới trạm đóng gói của đơn, in lại nhãn ở đó (đường dẫn
 * có sẵn từ dòng "In lại" ở bảng kiện).
 */
export const reprintHref = (taskId: string): string =>
  `/admin/packing/${encodeURIComponent(taskId)}`;
