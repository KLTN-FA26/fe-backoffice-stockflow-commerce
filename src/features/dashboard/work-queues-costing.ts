/**
 * Hàng việc của đợt báo giá theo giá vốn (BE PR #680), dùng chung cho hồ sơ Kế toán, Quản lý kinh doanh và Điều phối sản
 * xuất. BE không có lệnh đếm riêng: mỗi hàng đếm bằng chính danh sách của màn đích (trang cỡ 1, `totalElements`).
 */
import { ADMIN_ROUTES } from "@/constants";
import { WORK_QUEUE_API as API, WORK_QUEUE_LABELS, WORK_QUEUE_LIMITS } from "@/constants/dashboard";
import {
  COST_SHEET_PERMISSIONS,
  PLATE_SET_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  PRICING_ROUTE_PERMISSIONS,
  ROUTE_CHANGE_PERMISSIONS,
} from "@/constants/permissions";

import { row } from "./work-queue-row";

import type { PermissionCode } from "@/lib/auth";
import type { WorkQueueRow } from "./work-queue-row";

const R = WORK_QUEUE_LABELS.rows;

const pricing = (
  key: string,
  label: string,
  permissions: readonly PermissionCode[],
  params: Record<string, string>,
  route: string,
) => row(key, label, permissions, API.pricingRequests, params, route, { linkParams: params });

/**
 * Yêu cầu xin giá (HOP-DONG-API §2.1) theo người giữ bước: Điều phối SX chọn xưởng & kho (`step=ROUTING`), Kế toán tính
 * giá vốn (`step=COSTING`, người nhập giá vốn: `sales-cost-sheets:CREATE`), Sale lập báo giá từ yêu cầu đã có giá hoặc
 * sửa yêu cầu bị trả lại. Đếm bằng chính danh sách của màn đích (trang cỡ 1).
 */
export function pricingRoutingRows(): WorkQueueRow[] {
  const route = [PRICING_ROUTE_PERMISSIONS.read, PRICING_ROUTE_PERMISSIONS.update];
  const list = ADMIN_ROUTES.pricingRoutes.list;
  return [
    pricing("pricing-awaiting-route", R.pricingAwaitingRoute, route, { step: "ROUTING" }, list),
    pricing(
      "pricing-route-overdue",
      R.pricingRouteOverdue,
      route,
      { step: "ROUTING", overdue: "true" },
      list,
    ),
  ];
}

export function pricingCostingRows(): WorkQueueRow[] {
  const enter = [PRICING_REQUEST_PERMISSIONS.read, COST_SHEET_PERMISSIONS.create];
  const list = ADMIN_ROUTES.pricingRequests.list;
  return [
    pricing("pricing-awaiting-cost", R.pricingAwaitingCost, enter, { step: "COSTING" }, list),
    pricing(
      "pricing-cost-overdue",
      R.pricingCostOverdue,
      enter,
      { step: "COSTING", overdue: "true" },
      list,
    ),
    routeChangeRow(
      "route-changes-to-cost",
      R.routeChangesToCost,
      ROUTE_CHANGE_PERMISSIONS.update,
      "REQUESTED",
    ),
  ];
}

export function pricingSalesRows(): WorkQueueRow[] {
  const draw = [PRICING_REQUEST_PERMISSIONS.read, PRICING_REQUEST_PERMISSIONS.create];
  const list = ADMIN_ROUTES.pricingRequests.list;
  return [
    pricing(
      "pricing-costed",
      R.pricingCosted,
      draw,
      { status: "COSTED", responsibleToMe: "true" },
      list,
    ),
    pricing(
      "pricing-returned",
      R.pricingReturned,
      draw,
      { status: "RETURNED", responsibleToMe: "true" },
      list,
    ),
  ];
}

/** Đổi phương án (HOP-DONG-API §5): Kế toán tính `REQUESTED`, QLKD duyệt `AWAITING_APPROVAL`. */
export function routeChangeRow(
  key: string,
  label: string,
  permission: PermissionCode,
  status: "REQUESTED" | "AWAITING_APPROVAL",
): WorkQueueRow {
  return row(
    key,
    label,
    [ROUTE_CHANGE_PERMISSIONS.read, permission],
    API.routeChanges,
    { status },
    ADMIN_ROUTES.routeChanges.list,
    { linkParams: { status } },
  );
}

/**
 * Giá vốn sắp hết hạn (BE `GET /cost-sheets?expiringWithinDays=N`: bảng đang hiệu lực, `validUntil` từ hôm nay tới
 * hôm nay + N). Màn "Giá vốn & khung giá" giữ lọc này ở khoá URL `expiring`. `extra` = quyền làm việc của hàng theo hồ sơ.
 */
export function costSheetsExpiringRow(extra: readonly PermissionCode[] = []): WorkQueueRow {
  const days = String(WORK_QUEUE_LIMITS.costSheetExpiringDays);
  return row(
    "cost-sheets-expiring",
    R.costSheetsExpiring,
    [COST_SHEET_PERMISSIONS.viewPage, COST_SHEET_PERMISSIONS.read, ...extra],
    API.costSheets,
    { expiringWithinDays: days },
    ADMIN_ROUTES.costSheets.list,
    { linkParams: { expiring: days } },
  );
}

/**
 * Khuôn sắp hết hạn (BE `GET /plate-sets?expiringWithinDays=N`: IN_USE chưa hết hạn, `keep_until` ≤ hôm nay + N). Màn
 * "Bộ khuôn" giữ lọc ở khoá URL `expiring`. Đòi cả UPDATE — người gia hạn / làm lại khuôn (Điều phối sản xuất).
 */
export function plateSetsExpiringRow(): WorkQueueRow {
  const days = String(WORK_QUEUE_LIMITS.plateSetExpiringDays);
  return row(
    "plate-sets-expiring",
    R.plateSetsExpiring,
    [PLATE_SET_PERMISSIONS.viewPage, PLATE_SET_PERMISSIONS.read, PLATE_SET_PERMISSIONS.update],
    API.plateSets,
    { expiringWithinDays: days },
    ADMIN_ROUTES.plateSets.list,
    { linkParams: { expiring: days } },
  );
}
