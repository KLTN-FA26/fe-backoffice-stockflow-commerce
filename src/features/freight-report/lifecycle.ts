/**
 * Lãi lỗ vận chuyển không có vòng đời (báo cáo chỉ đọc, QUYET-DINH VC-15) — chỉ cổng xem theo mã quyền: trang
 * `reporting-freight-pnl:VIEW_PAGE`, số liệu `:READ` (Quản lý kinh doanh, Kế toán, Quản trị — §8 O-17). UI-only — Backend
 * phải re-check (VC-15).
 */

import { FREIGHT_REPORT_PERMISSIONS } from "@/constants/permissions";

/** Mã quyền cổng trang: cả hai phải có (cùng luật với mục menu). */
export const FREIGHT_REPORT_GATE = [
  FREIGHT_REPORT_PERMISSIONS.viewPage,
  FREIGHT_REPORT_PERMISSIONS.read,
] as const;
