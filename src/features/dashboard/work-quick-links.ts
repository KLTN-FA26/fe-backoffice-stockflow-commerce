/** Dòng "Mở nhanh" dưới lưới việc: vài danh sách thường dùng; link ẩn khi người xem thiếu quyền trang đích. */
import { ADMIN_ROUTES } from "@/constants";
import { WORK_QUEUE_LABELS } from "@/constants/dashboard";
import {
  GOODS_RECEIPT_PERMISSIONS,
  PLATE_SET_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
} from "@/constants/permissions";

import type { PermissionCode } from "@/lib/auth";
import type { WorkHomeProfile } from "./work-queues";

export interface WorkQuickLink {
  key: string;
  label: string;
  href: string;
  /**
   * Mọi mã trang đích cần: quyền mở trang (cổng `PermissionBoundary` của trang) + quyền đọc danh sách. Thiếu mã nào thì link
   * ẩn — trang chủ không dẫn tới trang 403 (vòng kiểm 3, P1: "Mở nhanh: Đơn sản xuất" chỉ kiểm READ, trang cần VIEW_PAGE).
   * UI-only, BE kiểm lại.
   */
  permissions: readonly PermissionCode[];
}

const L = WORK_QUEUE_LABELS.quickLinks;

/** Danh sách có cổng VIEW_PAGE: link cần cả mở trang lẫn đọc. */
const page = (
  key: keyof typeof L,
  href: string,
  codes: { viewPage: PermissionCode; read: PermissionCode },
): WorkQuickLink => ({ key, label: L[key], href, permissions: [codes.viewPage, codes.read] });

/**
 * Three to five lists for warehouse and production, whose menu is a drill-down. Sales, the sales manager and accounting
 * have a flat menu beside the page with every one of their lists, so a second row of links would only repeat it.
 */
export const WORK_QUICK_LINKS: Record<WorkHomeProfile, readonly WorkQuickLink[]> = {
  sales: [],
  "sales-lead": [],
  finance: [],
  operations: [
    page("receipts", ADMIN_ROUTES.receipts.list, GOODS_RECEIPT_PERMISSIONS),
    page("shipments", ADMIN_ROUTES.shipments.list, SHIPMENT_PERMISSIONS),
    page("loads", ADMIN_ROUTES.loads.list, SHIPMENT_PERMISSIONS),
    page("productionOrders", ADMIN_ROUTES.productionOrders.list, PRODUCTION_ORDER_PERMISSIONS),
    page("plateSets", ADMIN_ROUTES.plateSets.list, PLATE_SET_PERMISSIONS),
  ],
};
