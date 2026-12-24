/** Hàm thuần của hồ sơ tài xế — nhãn hiển thị và dòng nhật ký (không bao giờ hiện id — backoffice-erp-ui B17b). */

import { DRIVER_STATUS_LABELS, DRIVER_STATUSES, UI_LABELS } from "@/constants";
import { formatPhone } from "@/lib/format";

import type { WarehouseOption } from "@/lib/references/warehouse-options";
import type { Driver, DriverCandidate, DriverChange } from "./types";

const H = UI_LABELS.driver.historyDialog;

const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");

/** Tên hiển thị: họ tên của tài khoản, thiếu thì tên đăng nhập. */
export function driverDisplayName(d: Pick<Driver, "fullName" | "username">): string {
  return d.fullName?.trim() || d.username;
}

/** Nhãn kho "mã · tên" (thiếu thì phần còn lại). */
export function driverWarehouseLabel(d: Pick<Driver, "warehouseCode" | "warehouseName">): string {
  return join(d.warehouseCode, d.warehouseName);
}

/** Cảnh báo trên dòng: hồ sơ lệch kho (không phân chuyến được), tài khoản đăng nhập bị khoá / ngưng. */
export function driverFlags(d: Pick<Driver, "warehouseMismatch" | "userActive">) {
  return { mismatch: d.warehouseMismatch, userInactive: !d.userActive };
}

/**
 * Kho chuyển tới được (q5): kho đang hoạt động mà Admin đã gán cho tài khoản, trừ kho hiện tại. Rỗng → phải nhờ System
 * Admin gán kho trước. UI-only — BE re-check (DRIVER_WAREHOUSE_NOT_ASSIGNED).
 */
export function transferTargets(
  d: Pick<Driver, "warehouseId" | "assignedWarehouseIds">,
  active: readonly WarehouseOption[],
): WarehouseOption[] {
  const assigned = new Set(d.assignedWarehouseIds);
  return active.filter((w) => w.warehouseId !== d.warehouseId && assigned.has(w.warehouseId));
}

/** Một dòng chọn tài khoản: tên đậm, tên đăng nhập là dòng phụ. */
export function candidateOption(c: DriverCandidate) {
  return {
    value: c.userId,
    label: c.fullName?.trim() || c.username,
    detail: c.username,
    keywords: [c.username, c.fullName ?? ""],
  };
}

const isDriverStatus = (status: string): status is Driver["status"] =>
  (DRIVER_STATUSES as readonly string[]).includes(status);

const statusLabel = (status: string): string =>
  isDriverStatus(status) ? DRIVER_STATUS_LABELS[status] : status;

/**
 * Chi tiết một dòng nhật ký: chuyển kho ghi "từ kho → kho" và lý do; còn lại ghi hạng bằng, điện thoại, kho, trạng thái,
 * ghi chú sau thay đổi (+ lý do khi Ngưng).
 */
export function driverChangeDetail(c: DriverChange): string {
  const reason = c.reason ? `${H.reason}: ${c.reason}` : undefined;
  if (c.kind === "TRANSFERRED") {
    return join(H.fromTo(c.fromWarehouseCode ?? "", c.warehouseCode ?? ""), reason);
  }
  return join(
    `${H.license} ${c.licenseClass}`,
    formatPhone(c.phone),
    c.warehouseCode,
    statusLabel(c.status),
    c.note,
    reason,
  );
}
