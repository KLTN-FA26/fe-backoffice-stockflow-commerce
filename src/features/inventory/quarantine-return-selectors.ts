/**
 * Hàm thuần của danh sách hàng hoàn đang cách ly (WF-05, docs 20 §4.4 bước 3): tìm phiếu đang chọn, đếm thùng chờ quyết,
 * đối chiếu LPN quét với LPN dự kiến của phiếu. Chỉ là đối chiếu trên màn — BE vẫn từ chối gỡ cách ly thùng không về
 * theo phiếu (`STOCK_PACKAGE_NOT_IN_RETURN`).
 */

import type {
  QuarantinedReturn,
  QuarantinedReturnCarton,
} from "./quarantine-return-schemas";

const normal = (lpn: string) => lpn.trim().toUpperCase();

export function findReturn(
  returns: readonly QuarantinedReturn[] | undefined,
  receiptId: string,
): QuarantinedReturn | null {
  if (!receiptId) return null;
  return returns?.find((entry) => entry.origin.returnReceiptId === receiptId) ?? null;
}

/** Thùng còn chờ Quản lý kho quyết (chưa gỡ cách ly, không chờ duyệt / chờ hoàn tiền). */
export function awaitingDecisionCount(entry: QuarantinedReturn): number {
  return entry.cartons.filter((carton) => carton.state === "AWAITING_DECISION").length;
}

export type ScanMatch =
  | { kind: "matched"; carton: QuarantinedReturnCarton }
  | { kind: "notActionable"; carton: QuarantinedReturnCarton }
  | { kind: "notInReturn"; lpn: string };

/**
 * LPN quét có thuộc phiếu hoàn đang chọn không (không phân biệt hoa thường). Thuộc phiếu mà đã gỡ cách ly / chờ duyệt
 * ghi giảm / chờ quyết hoàn tiền → vẫn mở được để xem, nhưng báo là không còn quyết được.
 */
export function matchScannedLpn(entry: QuarantinedReturn, scanned: string): ScanMatch {
  const lpn = normal(scanned);
  const carton = entry.cartons.find((candidate) => normal(candidate.lpn) === lpn);
  if (!carton) return { kind: "notInReturn", lpn };
  return carton.state === "AWAITING_DECISION"
    ? { kind: "matched", carton }
    : { kind: "notActionable", carton };
}
