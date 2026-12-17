/**
 * Hàng việc của đợt báo giá theo giá vốn (BE PR #680), dùng chung cho hồ sơ Kế toán, Quản lý kinh doanh và Điều phối sản
 * xuất. BE không có lệnh đếm riêng: mỗi hàng đếm bằng chính danh sách của màn đích (trang cỡ 1, `totalElements`).
 */
import { ADMIN_ROUTES } from "@/constants";
import { WORK_QUEUE_API as API, WORK_QUEUE_LABELS, WORK_QUEUE_LIMITS } from "@/constants/dashboard";
import {
  COST_REQUEST_PERMISSIONS,
  COST_SHEET_PERMISSIONS,
  PLATE_SET_PERMISSIONS,
} from "@/constants/permissions";

import { row } from "./work-queue-row";

import type { PermissionCode } from "@/lib/auth";
import type { WorkQueueRow } from "./work-queue-row";

const R = WORK_QUEUE_LABELS.rows;

/**
 * Hàng chờ giá vốn của Kế toán (BE `GET /cost-requests?status&overdue`; `overdue=true` = OPEN và đã tới hạn). Trang
 * "Chờ giá vốn" chỉ cần READ (BE không có VIEW_PAGE); hàng còn đòi `sales-cost-sheets:CREATE` — người nhập giá vốn, không
 * phải Sale (Sale cũng đọc được hàng chờ của khách mình).
 */
export function costRequestRows(): WorkQueueRow[] {
  const enter = [COST_REQUEST_PERMISSIONS.read, COST_SHEET_PERMISSIONS.create];
  return [
    row(
      "cost-requests-open",
      R.costRequestsOpen,
      enter,
      API.costRequests,
      { status: "OPEN" },
      ADMIN_ROUTES.costRequests.list,
    ),
    row(
      "cost-requests-overdue",
      R.costRequestsOverdue,
      enter,
      API.costRequests,
      { status: "OPEN", overdue: "true" },
      ADMIN_ROUTES.costRequests.list,
    ),
  ];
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
