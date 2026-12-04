/** Hàm thuần của Tổng quan sàn kho — so ngày theo `businessDate` của BE, KHÔNG theo đồng hồ máy khách (issue #364). */
import { FLOOR_SEVERITY } from "@/constants/warehouse-floor";

import type { IncomingProduction, PickTask } from "./types";

export type DueState = "late" | "today" | null;
export type FloorTone = "danger" | "warning" | "info";

/** Ngày `yyyy-MM-dd` so được bằng chuỗi. "Đến hạn" = `windowEnd == businessDate`, "Trễ" = `windowEnd < businessDate`. */
export function dueState(windowEnd: string | undefined, businessDate: string): DueState {
  if (!windowEnd) return null;
  if (windowEnd < businessDate) return "late";
  return windowEnd === businessDate ? "today" : null;
}

/** Dòng lấy hàng làm thẻ thành CRITICAL — đợt giao đến hạn hôm nay hoặc đã trễ. */
export function isPickUrgent(task: PickTask, businessDate: string): boolean {
  return dueState(task.windowEnd, businessDate) !== null;
}

/** Phiếu kiểm kê có ngày kế hoạch hôm nay hoặc đã qua — BE tính CRITICAL theo cùng mốc. */
export function isCountUrgent(plannedDate: string | undefined, businessDate: string): boolean {
  return dueState(plannedDate, businessDate) !== null;
}

/** Đơn sản xuất trễ (`LATE` / `PRODUCER_OVERDUE`) là dòng urgent; `AT_RISK` / `DUE_SOON` chỉ để biết. */
export function isProductionUrgent(item: IncomingProduction): boolean {
  return item.reason === "LATE" || item.reason === "PRODUCER_OVERDUE";
}

export function severityTone(severity: string): FloorTone {
  if (severity === FLOOR_SEVERITY.critical) return "danger";
  return severity === FLOOR_SEVERITY.warn ? "warning" : "info";
}

/** Đơn đang tạm giữ: hiện lý do, không cho "Bắt đầu lấy hàng" (BE cũng từ chối). */
export function isOnHold(task: PickTask): boolean {
  return task.orderStatus === "ON_HOLD";
}

/**
 * Việc tiếp theo của tôi: lượt cất đang dở → phiên kiểm thùng đang dở → task lấy hàng đầu tiên không bị giữ (BE đã xếp
 * PICKING trước, rồi đợt giao đến hạn sớm nhất). Không có gì → `null`.
 */
export function nextPickTask(tasks: readonly PickTask[] | undefined): PickTask | null {
  return tasks?.find((task) => !isOnHold(task)) ?? null;
}

/** Tổng thùng đã xử lý trong ca (mọi loại việc). */
export function shiftTotal(shift: Record<string, number>): number {
  return Object.values(shift).reduce((sum, n) => sum + n, 0);
}

/**
 * Kho đang dùng: lựa chọn đã lưu nếu vẫn nằm trong danh sách được phép, không thì kho đầu tiên; không có kho → `null`.
 */
export function resolveWarehouseId(
  options: readonly { id: string }[],
  stored: string | null,
): string | null {
  if (stored && options.some((option) => option.id === stored)) return stored;
  return options[0]?.id ?? null;
}
