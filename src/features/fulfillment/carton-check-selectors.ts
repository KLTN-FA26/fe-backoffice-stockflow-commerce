/**
 * Trạm kiểm thùng — selectors thuần, derive từ phiên kiểm thùng BE trả về (không side effect).
 */

import { CARTON_STATUS } from "@/constants";
import { textIncludes } from "@/lib/text-match";

import type { Carton, CartonCheckQueueRow, CartonCheckSession } from "./carton-check-types";

const byNumber = (a: Carton, b: Carton) => a.packageNo - b.packageNo;

/** Thùng theo số thứ tự. */
export function sortedCartons(session: Pick<CartonCheckSession, "cartons">): Carton[] {
  return [...session.cartons].sort(byNumber);
}

/** Thùng đã bị loại (hư hỏng, hoặc đơn huỷ) — nằm trong hàng chờ cất lại. */
export function removedCartons(session: Pick<CartonCheckSession, "cartons">): Carton[] {
  return sortedCartons(session).filter((carton) => carton.status === CARTON_STATUS.REMOVED);
}

const sameLpn = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Thùng của phiên có LPN này (BE nhận mọi kiểu chữ hoa / thường). */
export function findCarton(
  session: Pick<CartonCheckSession, "cartons">,
  lpn: string,
): Carton | undefined {
  return session.cartons.find((carton) => sameLpn(carton.lpn, lpn));
}

/** Thùng còn đang tính vào đơn: chưa bị loại. */
export const isLiveCarton = (carton: Pick<Carton, "status">): boolean =>
  carton.status !== CARTON_STATUS.REMOVED && carton.status !== "Unknown";

/**
 * Số cái của dòng trong các thùng còn tính vào đơn (chưa loại, đã vào shipment hay chưa) — đúng cách BE `CartonCheck.unitsOf`
 * đếm "đã đủ chưa" (BE-1, 04/12/2026). `labeledUnits` của BE chỉ đếm thùng Labeled nên trước "Đã kiểm thùng" luôn 0: không dùng.
 */
export function lineCartonUnits(
  session: Pick<CartonCheckSession, "cartons">,
  orderLineId: string,
): number {
  return session.cartons
    .filter((carton) => isLiveCarton(carton) && carton.orderLineId === orderLineId)
    .reduce((sum, carton) => sum + carton.quantity, 0);
}

/** Dòng còn thiếu so với đợt giao: `units` = số cái đang có trong thùng. */
export interface MissingLine {
  orderLineId: string;
  sku: string;
  units: number;
  wantedUnits: number;
}

export interface CompletionReadiness {
  /** Thùng phải in (lại) nhãn trước: nhãn kiểu cũ, hoặc phiên bản nhãn hiện tại chưa in (BE `LABEL_REPRINT_NEEDED`). */
  needsReprint: Carton[];
  /** Thùng nhận thêm, chưa có nhãn (BE `LABEL_NOT_PRINTED`) — in nhãn thùng mới. */
  unlabeled: Carton[];
  /** Thùng chưa loại chưa vào shipment — "Đã kiểm thùng" gom thành shipment mới. */
  toShip: Carton[];
  /** Dòng chưa đủ số cái trong thùng: chỉ giao được một phần (có ghi chú, đơn phải cho phép). */
  missing: MissingLine[];
  /** Bộ mẫu in đã in ít nhất một lần (`printSet` của phiên). */
  printed: boolean;
  /** Mẫu in đã cũ (BE `printSetStale`, `PACK_PRINT_SET_STALE`): tạo lại mẫu in trước (anh chốt 05/12/2026). */
  stale: boolean;
  canFull: boolean;
  canPartial: boolean;
}

/**
 * Điều kiện "Đã kiểm thùng" (BE `CartonCheck.complete`, docs 08 §4.4 bước 8, BE-1 04/12/2026), theo thứ tự BE: bộ mẫu in đã
 * in một lần; mọi thùng chưa loại chưa vào shipment có nhãn và nhãn hiện tại đã in; có ít nhất một thùng; thiếu so với
 * dòng đơn của đợt giao thì chỉ giao một phần kèm ghi chú. Không ai quét thùng. BE vẫn là nơi quyết (409
 * `PACK_PRINT_SET_NOT_PRINTED` / `LABEL_NOT_PRINTED` / `LABEL_REPRINT_NEEDED` / `PACK_PRINT_SET_STALE` / `PACK_NOTHING_TO_SHIP` /
 * `PACKING_INCOMPLETE` / `PACK_PARTIAL_NOT_ALLOWED`).
 */
export function completionReadiness(session: CartonCheckSession): CompletionReadiness {
  const toShip = sortedCartons(session).filter(
    (carton) => isLiveCarton(carton) && !carton.shipmentId,
  );
  const unlabeled = toShip.filter((carton) => carton.labelVersion === 0);
  const needsReprint = toShip.filter((carton) => carton.labelVersion > 0 && carton.needsReprint);
  const missing = session.lines.flatMap((line): MissingLine[] => {
    const units = lineCartonUnits(session, line.orderLineId);
    return line.wantedUnits > 0 && units < line.wantedUnits
      ? [{ orderLineId: line.orderLineId, sku: line.sku, units, wantedUnits: line.wantedUnits }]
      : [];
  });
  const printed = !!session.printSet;
  const stale = printed && session.printSetStale;
  const ready =
    printed && !stale && unlabeled.length === 0 && needsReprint.length === 0 && toShip.length > 0;
  return {
    needsReprint,
    unlabeled,
    toShip,
    missing,
    printed,
    stale,
    canFull: ready && missing.length === 0,
    canPartial: ready && missing.length > 0,
  };
}

/** Lọc chữ trên header cột của hàng chờ kiểm thùng — BE `GET /fulfillment/packing-queue` không có tham số tìm. */
export interface QueuePageFilters {
  order: string;
  picker: string;
  starter: string;
  /** Ô tìm chính — khớp số đơn, số nhiệm vụ, người lấy hoặc người kiểm. */
  q?: string;
}

/** Lọc trên trang đang xem (backoffice-erp-ui A5): số đơn (hoặc id), tên người lấy, tên người kiểm; bỏ dấu. */
export function filterQueueOnPage(
  rows: readonly CartonCheckQueueRow[],
  filters: QueuePageFilters,
): CartonCheckQueueRow[] {
  const order = filters.order.trim();
  const picker = filters.picker.trim();
  const starter = filters.starter.trim();
  const q = (filters.q ?? "").trim();
  return rows.filter(
    (row) =>
      // Ô tìm chính: số đơn, số nhiệm vụ, người lấy, người kiểm
      (!q ||
        textIncludes(row.orderNumber, q) ||
        textIncludes(row.taskNumber, q) ||
        textIncludes(row.pickerName, q) ||
        textIncludes(row.startedByName, q)) &&
      (!order || textIncludes(row.orderNumber, order) || textIncludes(row.orderId, order)) &&
      (!picker || textIncludes(row.pickerName, picker)) &&
      (!starter || textIncludes(row.startedByName, starter)),
  );
}
