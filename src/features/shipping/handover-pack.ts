/**
 * Shipping — bộ chứng từ bàn giao của một xe (SPEC 04/12/2026 §4.3, BR-37): xe còn thiếu gì trước khi in được, bộ đã in còn
 * khớp chuyến không. Hàm thuần, KHÔNG import web-only. UI-only — Backend phải re-check (409 LOAD_NOT_ASSIGNED /
 * LOAD_DRIVER_NOT_ELIGIBLE / LABEL_REPRINT_NEEDED khi in; LOAD_DOCUMENTS_* khi bàn giao).
 */

import type { Load } from "./types";

/**
 * Thứ tự dòng "Thiếu …": chưa phân xe & tài xế (BR-23), tài xế không còn hợp lệ (hợp đồng P2), nhãn in lại (08 BR-08).
 */
export type PackMissing = "notAssigned" | "driverNotEligible" | "reprint";

/** Mã `missingForPack` BE gửi khi tài xế đã phân không còn hợp lệ (hồ sơ Ngưng, lệch kho, tài khoản không active). */
export const DRIVER_NOT_ELIGIBLE_FLAG = "DRIVER_NOT_ELIGIBLE";

type PackLoad = Partial<
  Pick<Load, "driverName" | "vehiclePlate" | "shipments" | "missingForPack" | "documentPack">
>;

/** Số thùng trên xe có nhãn cần in lại (BE `needsReprint` của kiện). */
export function reprintCount(load: Pick<PackLoad, "shipments">): number {
  return (load.shipments ?? []).reduce(
    (sum, shipment) => sum + shipment.packages.filter((parcel) => parcel.needsReprint).length,
    0,
  );
}

/**
 * Xe còn thiếu gì để in bộ chứng từ. BR-23: chuyến phải có xe + tài xế — đọc biển số / tên tài xế BE chụp lại lên chuyến lúc
 * phân (q2; chuyến LOADING cũ cũng mang hai trường này). Tài xế không còn hợp lệ: cờ `DRIVER_NOT_ELIGIBLE` của BE
 * `missingForPack`. "Nhãn in lại" lấy từ kiện (hoặc cờ `REPRINT` khi BE đếm mà kiện chưa mang cờ).
 */
export function packMissing(load: PackLoad): PackMissing[] {
  const missing: PackMissing[] = [];
  const flags = load.missingForPack ?? [];
  if (!load.vehiclePlate?.trim() || !load.driverName?.trim()) missing.push("notAssigned");
  else if (flags.includes(DRIVER_NOT_ELIGIBLE_FLAG)) missing.push("driverNotEligible");
  if (reprintCount(load) > 0 || flags.includes("REPRINT")) missing.push("reprint");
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
