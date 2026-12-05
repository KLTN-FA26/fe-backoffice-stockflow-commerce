import type { CandidateShipment } from "@/features/load-planning/plan-types";

/** Mã lô → mã kho của lô (màn lập mới hỏi từng kho rồi gộp; lô tự nó không mang kho). */
export type WarehouseOfShipment = ReadonlyMap<string, string>;

/**
 * Kho các lô chờ xuất thuộc về, dùng ở màn lập kế hoạch để bỏ bước chọn kho trước: `lockedId` là kho của lô đã chọn
 * (null = chưa chọn lô nào, chưa khoá); `label` đổi mã kho thành "mã · tên".
 */
export interface ShipmentWarehouses {
  of: WarehouseOfShipment;
  lockedId: string | null;
  label: (warehouseId: string) => string;
}

/**
 * Kho đã khoá: kho của lô được chọn đầu tiên (theo thứ tự danh sách). Một kế hoạch chỉ xuất từ MỘT kho nên các lô còn
 * lại đều cùng kho; bỏ chọn hết thì mở khoá (`null`). Lô chọn mà không còn trong danh sách ứng viên thì không tính.
 */
export function lockedWarehouseId(
  candidates: readonly Pick<CandidateShipment, "shipmentId">[],
  warehouseOf: WarehouseOfShipment,
  selected: ReadonlySet<string>,
): string | null {
  const first = candidates.find((candidate) => selected.has(candidate.shipmentId));
  return (first && warehouseOf.get(first.shipmentId)) || null;
}

/** Lô chưa chọn thuộc kho khác kho đã khoá — ô tick khoá, dòng nói vì sao. Chưa khoá → không lô nào bị chặn. */
export function otherWarehouseShipmentIds(
  candidates: readonly Pick<CandidateShipment, "shipmentId">[],
  warehouseOf: WarehouseOfShipment,
  selected: ReadonlySet<string>,
  lockedId: string | null,
): ReadonlySet<string> {
  if (lockedId === null) return new Set();
  return new Set(
    candidates
      .filter(
        (candidate) =>
          !selected.has(candidate.shipmentId) && warehouseOf.get(candidate.shipmentId) !== lockedId,
      )
      .map((candidate) => candidate.shipmentId),
  );
}

/**
 * Kho mà "Chọn tất cả" lấy: kho đã khoá, chưa khoá thì kho của lô đầu danh sách (`ordered` đã sắp theo giờ sẵn sàng) —
 * không bao giờ chọn lô của hai kho một lúc.
 */
export function selectAllWarehouseId(
  ordered: readonly Pick<CandidateShipment, "shipmentId">[],
  warehouseOf: WarehouseOfShipment,
  lockedId: string | null,
): string | null {
  const first = ordered[0];
  return lockedId ?? (first ? (warehouseOf.get(first.shipmentId) ?? null) : null);
}

/** Chỉ giữ các lô thuộc kho `warehouseId`; `null` (chưa có kho nào để so) giữ nguyên danh sách. */
export function inWarehouse<T extends { shipmentId: string }>(
  items: readonly T[],
  warehouseOf: WarehouseOfShipment,
  warehouseId: string | null,
): T[] {
  return warehouseId === null
    ? [...items]
    : items.filter((item) => warehouseOf.get(item.shipmentId) === warehouseId);
}
