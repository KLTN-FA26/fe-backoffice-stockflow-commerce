import type { ReturnRequest, ReturnRow } from "../types";

/** Kho nhận của phiếu nhập theo yêu cầu trả hàng (RMA), như màn lập phiếu cần biết. */
export type RmaWarehouse =
  /** Chưa chọn yêu cầu: chưa biết kho. */
  | { kind: "PENDING" }
  /** Yêu cầu nêu kho (kho xuất của đơn — BE mở phiếu tại đó): tự điền, không cho chọn. */
  | { kind: "KNOWN"; warehouseId: string }
  /** Yêu cầu không nêu kho (BE cũ, đơn chưa rời kho): chọn tay như trước. */
  | { kind: "CHOOSE" };

/**
 * Kho của yêu cầu trả hàng đang chọn: hàng trả về đúng kho đã xuất đơn (BR-SEC-002; BE lấy kho của đơn khi lập phiếu,
 * không đọc kho người dùng chọn) — tìm trong các nguồn chọn được, rồi yêu cầu mở sẵn từ màn chi tiết.
 */
export function rmaWarehouseOf(
  returnRequestId: string,
  rows: readonly ReturnRow[],
  preselected: ReturnRequest | null,
): RmaWarehouse {
  if (!returnRequestId) return { kind: "PENDING" };
  const picked =
    rows.find((row) => row.id === returnRequestId) ??
    (preselected?.id === returnRequestId ? preselected : undefined);
  if (!picked) return { kind: "PENDING" };
  return picked.warehouseId
    ? { kind: "KNOWN", warehouseId: picked.warehouseId }
    : { kind: "CHOOSE" };
}
