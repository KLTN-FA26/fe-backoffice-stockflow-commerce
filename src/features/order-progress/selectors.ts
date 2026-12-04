/** Tiến độ đơn của khách — hàm thuần cho các ô của bảng. */

import { REPORT_ORDER_STATUS_TO_FE } from "@/constants/reporting";
import { ORDER_PROGRESS_LABELS as L } from "@/constants/labels-order-progress";
import { formatDate } from "@/lib/format/date";

import type { DelayAlertType } from "@/constants";
import type { ProgressAlert, ProgressRow } from "./types";

/** Cửa sổ giao đang có hiệu lực "dd/MM/yyyy – dd/MM/yyyy"; một đầu thiếu thì chỉ đầu còn lại. */
export function windowLabel(row: Pick<ProgressRow, "windowStart" | "windowEnd">): string {
  const start = row.windowStart ? formatDate(row.windowStart) : null;
  const end = row.windowEnd ? formatDate(row.windowEnd) : null;
  if (start && end) return start === end ? start : `${start} – ${end}`;
  return start ?? end ?? L.windowUnknown;
}

/**
 * Mã trạng thái đơn của BE (`CONFIRMED`…) → trạng thái FE (`Confirmed`…) mà `lib/status-map` dịch sang tiếng Việt — bảng
 * dùng chung ở `constants/reporting` (feature không được import feature `order`). Mã lạ → giữ nguyên.
 */
export function orderStatusOf(code: string): string {
  return REPORT_ORDER_STATUS_TO_FE[code as keyof typeof REPORT_ORDER_STATUS_TO_FE] ?? code;
}

/** Cờ trễ mà màn biết hiện (mã lạ của BE mới bị bỏ — không bịa nhãn), dạng `DelayFlags` cần. */
export function knownAlerts(
  alerts: readonly ProgressAlert[],
): { type: DelayAlertType; openedAt: string }[] {
  return alerts.flatMap((alert) =>
    alert.type === "UNKNOWN" ? [] : [{ type: alert.type, openedAt: alert.since }],
  );
}
