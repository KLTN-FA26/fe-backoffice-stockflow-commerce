import { CYCLE_COUNT_LINE_STATE } from "@/constants/cycle-count";
import { STOCK_ADJUSTMENT_STATUS } from "@/constants/statuses";

import { textIncludes } from "@/lib/text-match";

import type { CYCLE_COUNT_TRIGGERS } from "@/constants/cycle-count";
import type { CycleCountLine, CycleCountSummary } from "./cycle-count-types";

type LineState = (typeof CYCLE_COUNT_LINE_STATE)[keyof typeof CYCLE_COUNT_LINE_STATE];

export type LineVariance = "shortage" | "surplus" | "none";

/** Kết quả đếm của một dòng: chưa đếm (`found` vắng), thùng có mặt, hoặc không thấy. */
export function lineState(line: CycleCountLine): LineState {
  if (line.found === true) return CYCLE_COUNT_LINE_STATE.PRESENT;
  if (line.found === false) return CYCLE_COUNT_LINE_STATE.MISSING;
  return CYCLE_COUNT_LINE_STATE.PENDING;
}

export function countProgress(lines: readonly CycleCountLine[]) {
  return { counted: lines.filter((line) => line.found != null).length, total: lines.length };
}

// Docs 20 §4.2 c7: nộp khi mọi dòng đã đếm; một phiếu không có dòng nào thì chưa có gì để nộp.
export function isFullyCounted(lines: readonly CycleCountLine[]): boolean {
  return lines.length > 0 && lines.every((line) => line.found != null);
}

/**
 * Chênh lệch của dòng: sổ có thùng mà không thấy = thiếu; sổ không có mà thấy (thùng `Lost` tìm lại) = thừa
 * (docs 20 §4.2 c8). `null` khi người đếm không được thấy sổ (kiểm mù, BR-07) hoặc dòng chưa đếm —
 * không bao giờ suy từ chỗ khác.
 */
export function lineVariance(line: CycleCountLine): LineVariance | null {
  if (line.booked == null || line.found == null) return null;
  if (line.booked && !line.found) return "shortage";
  if (!line.booked && line.found) return "surplus";
  return "none";
}

export function showsBooks(lines: readonly CycleCountLine[]): boolean {
  return lines.some((line) => line.booked != null);
}

/**
 * Dòng đếm lại được (docs 20 §4.2 d11): điều chỉnh của dòng bị từ chối, không còn khoản nào chờ duyệt, và dòng chưa
 * được gửi đi đếm lại (`recountRequired`) — BE từ chối các dòng còn lại.
 */
export function recountableLines(lines: readonly CycleCountLine[]): CycleCountLine[] {
  return lines.filter((line) => {
    const statuses = (line.adjustments ?? []).map((adjustment) => adjustment.status);
    return (
      !line.recountRequired &&
      statuses.includes(STOCK_ADJUSTMENT_STATUS.REJECTED) &&
      !statuses.includes(STOCK_ADJUSTMENT_STATUS.PENDING_APPROVAL)
    );
  });
}

/** Lọc trên trang đang xem — BE `GET /inventory/cycle-counts` không có tham số mã / nguồn / ngày (backoffice-erp-ui A5). */
export interface CycleCountPageFilters {
  code: string;
  trigger: (typeof CYCLE_COUNT_TRIGGERS)[number] | null;
  /** `YYYY-MM-DD`, rỗng = không giới hạn. */
  from: string;
  to: string;
}

export function filterCycleCountsOnPage(
  rows: readonly CycleCountSummary[],
  filters: CycleCountPageFilters,
): CycleCountSummary[] {
  const code = filters.code.trim();
  return rows.filter((row) => {
    if (code && !textIncludes(row.countNumber, code)) return false;
    if (filters.trigger && row.triggerType !== filters.trigger) return false;
    const day = row.plannedDate?.slice(0, 10) ?? "";
    if (filters.from && (!day || day < filters.from)) return false;
    if (filters.to && (!day || day > filters.to)) return false;
    return true;
  });
}

export interface LineFilters {
  location: string;
  lpn: string;
  sku: string;
  lot: string;
  state: string;
}

/** Lọc dòng phiếu ở FE — BE trả cả phiếu, không có tham số lọc dòng (backoffice-erp-ui A5). */
export function filterLines(lines: readonly CycleCountLine[], f: LineFilters) {
  return lines.filter(
    (line) =>
      textIncludes(line.locationCode, f.location) &&
      textIncludes(line.lpn, f.lpn) &&
      textIncludes(line.sku, f.sku) &&
      textIncludes(line.lotNumber, f.lot) &&
      (!f.state || lineState(line) === f.state),
  );
}
