/**
 * Shipping — vì sao nút "Xác nhận bàn giao" đang khoá (R7: lý do nói ngay dưới nút, không chỉ ở `title`). Cùng các điều kiện
 * mà `allowedLoadActions` gate (docs 09 BR-18: bàn giao là tất cả hoặc không; SPEC 04/12/2026 §6.2): chuyến có lô, có tài xế /
 * biển số / mã vận đơn, không còn thùng cần in lại nhãn, đã in bộ chứng từ và bộ đó còn khớp chuyến, mọi đơn trên xe được
 * phép đi (BE tính lại `handoverWarnings` ở mỗi lần đọc chuyến đã đặt xe). Hàm thuần; không còn "chưa quét" / "kiện phải dỡ".
 */

import { isPackCurrent, isPackOutdated, packMissing, reprintCount } from "./handover-pack";

import type { HandoverWarning, Load } from "./types";

export type HandoverBlocker =
  | { kind: "empty" }
  /** Chưa có tên tài xế / biển số / mã vận đơn (BE 409 LOAD_DRIVER_MISSING / LOAD_PLATE_MISSING / LOAD_WAYBILL_MISSING). */
  | { kind: "driver" }
  | { kind: "plate" }
  | { kind: "waybill" }
  /** Còn `count` thùng cần in lại nhãn (`count` = 0 khi BE báo mà kiện chưa mang cờ). */
  | { kind: "reprint"; count: number }
  /** Chưa in bộ chứng từ (BE 409 LOAD_DOCUMENTS_NOT_PRINTED). */
  | { kind: "documents" }
  /** Đã in nhưng chuyến đổi sau lần in (BE 409 LOAD_DOCUMENTS_OUTDATED). */
  | { kind: "documentsOutdated" }
  | { kind: "order"; order: HandoverWarning };

type GateLoad = Pick<Load, "shipmentCount"> &
  Partial<
    Pick<
      Load,
      | "shipments"
      | "handoverWarnings"
      | "waybillNo"
      | "driverName"
      | "vehiclePlate"
      | "documentPack"
      | "missingForPack"
    >
  >;

export function handoverBlockers(load: GateLoad): HandoverBlocker[] {
  const blockers: HandoverBlocker[] = [];
  if (load.shipmentCount === 0) blockers.push({ kind: "empty" });
  for (const missing of packMissing(load)) {
    blockers.push(
      missing === "reprint" ? { kind: "reprint", count: reprintCount(load) } : { kind: missing },
    );
  }
  if (!load.documentPack) blockers.push({ kind: "documents" });
  else if (isPackOutdated(load)) blockers.push({ kind: "documentsOutdated" });
  for (const order of load.handoverWarnings ?? []) blockers.push({ kind: "order", order });
  return blockers;
}

/** Đã in bộ chứng từ khớp chuyến — mở được hộp thoại tick (còn các chặn khác thì nút vẫn khoá). */
export { isPackCurrent };
