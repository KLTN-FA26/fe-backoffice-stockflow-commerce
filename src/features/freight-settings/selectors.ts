/** Tham số vận chuyển — hàm thuần cho hiển thị. */

import { formatRatePercent } from "@/lib/format/number";

/** "10%", "12,5%" — % BE gửi dạng số phần trăm (10 = 10%). */
export function percentText(percent: number): string {
  return formatRatePercent(percent);
}

/** Giá trị của ô % trong form từ số BE (10.5 → "10.5"). */
export function percentInput(percent: number): string {
  return String(percent);
}
