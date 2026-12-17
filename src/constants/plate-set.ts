/**
 * Bộ khuôn — hằng số riêng của màn Bộ khuôn mà file dùng chung (P0) chưa có; import thẳng `@/constants/plate-set`.
 * Enum, nhãn, tone của BE ở `quote-costing.ts` / `labels-quote-costing.ts`; ở đây chỉ phần màn hình thêm.
 */

import { PLATE_SET_STATUS_LABELS } from "./labels-quote-costing";
import { PLATE_SET_STATUS_TONES } from "./quote-costing";

/** Trạng thái hiển thị và lọc: BE `status` của danh sách nhận thêm EXPIRED (đang dùng đã quá ngày giữ). */
export const PLATE_SET_FILTER_STATUSES = ["NOT_MADE", "IN_USE", "EXPIRED", "RETIRED"] as const;
export type PlateSetDisplayStatus = (typeof PLATE_SET_FILTER_STATUSES)[number];

export const PLATE_SET_DISPLAY_STATUS_LABELS = {
  ...PLATE_SET_STATUS_LABELS,
  EXPIRED: "Hết hạn",
} as const satisfies Record<PlateSetDisplayStatus, string>;

export const PLATE_SET_DISPLAY_STATUS_TONES = {
  ...PLATE_SET_STATUS_TONES,
  EXPIRED: "warning",
} as const satisfies Record<PlateSetDisplayStatus, string>;

/** BE `PlateSetView.plateReuse`. */
export const PLATE_REUSES = ["PER_RUN", "REUSABLE"] as const;

export const PLATE_SET_STORAGE_KEYS = {
  listConfig: "stockflow:admin:plate-sets:config",
  listColumns: "stockflow:admin:plate-sets:columns",
} as const;

/** Khoá gốc query (= resource BE `production-plate-sets`). */
export const PLATE_SET_QUERY_ROOT = "production-plate-sets";
