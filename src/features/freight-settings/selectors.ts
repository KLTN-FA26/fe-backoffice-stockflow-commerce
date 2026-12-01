/** Tham số vận chuyển — hàm thuần cho hiển thị. */

import { FREIGHT_PERCENT_DECIMALS } from "@/constants/numbers";

import { formatRatePercent } from "@/lib/format/number";

const HUNDRED = 100;
const SCALE = 10 ** FREIGHT_PERCENT_DECIMALS;

/**
 * Giá thật phải vượt ước tính gốc bao nhiêu % mới cần duyệt khi cộng dự phòng c% và ngưỡng t% (QUYET-DINH VC-12: "dự phòng
 * 10% cộng ngưỡng 10% nghĩa là giá thật phải vượt ước tính gốc khoảng 21%"): (1 + c)(1 + t) − 1, làm tròn 2 chữ số.
 */
export function combinedOverrunPercent(contingency: number, threshold: number): number {
  const combined = ((HUNDRED + contingency) * (HUNDRED + threshold)) / HUNDRED - HUNDRED;
  return Math.round(combined * SCALE) / SCALE;
}

/** "10%", "12,5%" — % BE gửi dạng số phần trăm (10 = 10%). */
export function percentText(percent: number): string {
  return formatRatePercent(percent);
}

/** Giá trị của ô % trong form từ số BE (10.5 → "10.5"). */
export function percentInput(percent: number): string {
  return String(percent);
}
