/**
 * Trang chủ của người quản trị hệ thống — theo cách các trung tâm quản trị làm (Microsoft 365 admin center, Power
 * Platform Advisor, PatternFly aggregate status): mục cần chú ý trước, rồi trạng thái tổng của người dùng và vai trò,
 * mỗi số mở đúng danh sách đã lọc. Chỉ dùng endpoint và màn đã có: BE `GET /identity/users?status=` (ListUsersQuery:
 * ACTIVE / LOCKED / DISABLED), `GET /identity/roles` (danh sách không phân trang); màn `/admin/users` đọc `status` từ URL,
 * màn Phân quyền liệt kê đủ vai trò. Nhật ký kiểm toán (`GET /audit-logs`) có ở BE nhưng back office chưa có màn đích —
 * mục "thao tác bị từ chối", "sự kiện bảo mật", "hoạt động gần đây" chưa đưa vào.
 */
import { ADMIN_ROUTES, USER_STATUS } from "@/constants";
import { ADMIN_HOME_API, ADMIN_HOME_LABELS as L } from "@/constants/dashboard";
import { IDENTITY_PERMISSIONS } from "@/constants/permissions";

import { row } from "./work-queue-row";

import type { PermissionCode } from "@/lib/auth";
import type { WorkPlacement } from "./work-areas";
import type { PlacedRow } from "./use-work-counts";

/**
 * Quyền đặc trưng của trang chủ quản trị: sửa quyền của vai trò — chỉ người quản trị hệ thống giữ (BE
 * V20261129000100). Quyết định theo mã quyền, không theo tên vai trò. Backend phải re-check mọi lệnh.
 */
export const ADMIN_HOME_MARKER: PermissionCode = IDENTITY_PERMISSIONS.rbacApprove;

const USERS_READ = [IDENTITY_PERMISSIONS.usersRead];
export const ADMIN_LOCKED_KEY = "admin-users-locked";
const PLACE: WorkPlacement = { area: "customers", kind: "todo" };

const userRow = (key: string, label: string, status: string) => ({
  row: row(key, label, USERS_READ, ADMIN_HOME_API.users, { status }, ADMIN_ROUTES.users.list),
  placement: PLACE,
});

/**
 * "Người dùng": số tài khoản nhân viên theo trạng thái — hiện cả số 0 (đây là bảng trạng thái, không phải hàng việc).
 * Hàng "Bị khoá" cũng là mục "Tài khoản bị khoá" của "Cần chú ý" (một lệnh đếm, hai chỗ hiện).
 */
export const ADMIN_USER_ROWS: readonly PlacedRow[] = [
  userRow("admin-users-active", L.usersActive, USER_STATUS.ACTIVE),
  userRow(ADMIN_LOCKED_KEY, L.usersLocked, USER_STATUS.LOCKED),
  userRow("admin-users-disabled", L.usersDisabled, USER_STATUS.DISABLED),
];

/** "Vai trò & quyền": số vai trò — màn Phân quyền cần đọc cả vai trò lẫn ma trận quyền. */
export const ADMIN_ROLE_ROWS: readonly PlacedRow[] = [
  {
    row: row(
      "admin-roles",
      L.roleCount,
      [IDENTITY_PERMISSIONS.rolesRead, IDENTITY_PERMISSIONS.rbacRead],
      ADMIN_HOME_API.roles,
      {},
      ADMIN_ROUTES.permissions,
      { field: "items" },
    ),
    placement: PLACE,
  },
];
