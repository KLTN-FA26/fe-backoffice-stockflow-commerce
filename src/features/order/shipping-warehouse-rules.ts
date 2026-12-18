/**
 * Kho xuất của đơn — luật hiển thị / gating khớp BE (docs 17 §4.2 bước 2-3, BR-22), pure.
 *
 * UI-only — Backend phải re-check: `PUT /orders/{id}/shipping-warehouse` (`@RequiresPermission
 * sales-order-shipping-warehouses:UPDATE`, `Order#chooseShippingWarehouse`: chỉ đơn của hợp đồng ở CONFIRMED hoặc
 * AWAITING_STOCK; đổi sang kho khác bị 409 `ORDER_SHIPPING_WAREHOUSE_LOCKED` khi đã giữ hàng hoặc đã có Đơn sản xuất gửi đi).
 */

import { ORDER_SHIPPING_WAREHOUSE_PERMISSIONS } from "@/constants";

import type { PermissionCode } from "@/lib/auth";
import type {
  ShippingCoverage,
  ShippingLineCoverage,
  ShippingWarehouseOption,
} from "./shipping-warehouse-schemas";
import type { Order, OrderReadStatus } from "./types";

/**
 * BE `Order#chooseShippingWarehouse`: đơn Đã xác nhận (Sale chọn kho) hoặc Đang chờ hàng (Đơn sản xuất đã gửi — chọn lại
 * để giữ phần hàng vừa về). Các trạng thái khác BE trả 409 ORDER_SHIPPING_WAREHOUSE_NOT_ALLOWED.
 */
export const SHIPPING_WAREHOUSE_STATUSES: readonly OrderReadStatus[] = [
  "Confirmed",
  "Awaiting Stock",
];

export interface ShippingWarehouseControl {
  /** Có thấy thẻ "Kho xuất" + tình trạng giữ hàng (`sales-order-shipping-warehouses:READ`). */
  readonly canRead: boolean;
  /** Có nút chọn / đổi kho (`sales-order-shipping-warehouses:UPDATE`). */
  readonly canChoose: boolean;
}

/** `null` = không hiện thẻ (đơn ở bước khác, hoặc không có quyền đọc lẫn ghi). */
export function shippingWarehouseControl(
  order: Pick<Order, "status">,
  can: (code: PermissionCode) => boolean,
): ShippingWarehouseControl | null {
  if (!SHIPPING_WAREHOUSE_STATUSES.includes(order.status)) return null;
  const canChoose = can(ORDER_SHIPPING_WAREHOUSE_PERMISSIONS.update);
  const canRead = can(ORDER_SHIPPING_WAREHOUSE_PERMISSIONS.read);
  return canRead || canChoose ? { canRead: canRead || canChoose, canChoose } : null;
}

/**
 * HOP-DONG-API-L6 §F(2): đơn theo phương án đã khoá mà Đã xác nhận chưa có kho xuất (lần chọn tự động lúc xác nhận không
 * làm được — kho của phương án ngừng hoạt động) → người có quyền chọn tay được, chỉ trường hợp này. Chưa biết kho
 * (`warehouseId` undefined — đang tải / lỗi) thì không mở. BE kiểm lại (409 ORDER_SHIPPING_WAREHOUSE_FROM_ROUTE).
 */
export function routeOrderNeedsWarehouse(
  order: Pick<Order, "status">,
  warehouseId: string | null | undefined,
): boolean {
  return order.status === "Confirmed" && warehouseId === null;
}

export interface CartonTotals {
  readonly cartons: number;
  readonly held: number;
  readonly short: number;
}

export function cartonTotals(lines: readonly ShippingLineCoverage[]): CartonTotals {
  return lines.reduce<CartonTotals>(
    (sum, line) => ({
      cartons: sum.cartons + line.cartons,
      held: sum.held + line.heldCartons,
      short: sum.short + line.shortCartons,
    }),
    { cartons: 0, held: 0, short: 0 },
  );
}

export type HoldOutcome = "full" | "partial" | "none";

/**
 * Kết quả giữ hàng của đơn ở kho xuất: đủ (BE `fullyHeld`) / một phần (giữ k < N thùng) / chưa giữ được thùng nào
 * (phần thiếu được giữ tiếp khi hàng nhập kho — docs 17 §4.2 bước 3).
 */
export function holdOutcome(coverage: Pick<ShippingCoverage, "fullyHeld" | "lines">): HoldOutcome {
  if (coverage.fullyHeld) return "full";
  return cartonTotals(coverage.lines).held > 0 ? "partial" : "none";
}

/**
 * Đã có hàng giữ ở kho xuất → không đổi sang kho khác (docs 17 §4.2 bước 2, BR-22). Chưa biết tình trạng giữ hàng
 * (`undefined`) thì không khoá: BE là bên quyết (409 `ORDER_SHIPPING_WAREHOUSE_LOCKED`).
 */
export function isWarehouseLocked(coverage: ShippingCoverage | undefined): boolean {
  return !!coverage?.warehouseId && cartonTotals(coverage.lines).held > 0;
}

/**
 * Kho chọn sẵn khi mở hộp thoại: kho của báo giá khi nó còn trong danh sách (còn hoạt động — quyết định chủ dự án
 * 2026-12-06: kho báo giá là kho xuất, phí đã tính theo nó), không thì kho đầu danh sách — BE đã xếp theo gợi ý (docs 17
 * §4.2 bước 2, KE-HOACH §5.1 "kho đứng đầu gắn nhãn Gợi ý"). Đơn đã có kho xuất (đang đổi kho) thì không chọn sẵn — đổi là
 * việc Sale chủ động. Sale vẫn phải bấm "Chọn kho và giữ hàng".
 */
export function defaultWarehouseId(
  warehouses: readonly ShippingWarehouseOption[],
  chosenWarehouseId: string | null | undefined,
  quotedWarehouseId?: string | null,
): string {
  if (chosenWarehouseId) return "";
  const quoted = warehouses.find((w) => w.warehouseId === quotedWarehouseId);
  return quoted?.warehouseId ?? warehouses[0]?.warehouseId ?? "";
}

/**
 * Tên kho báo giá khi Sale đang chọn một kho khác nó — để nhắc "Phí đã tính theo kho X" (quyết định chủ dự án
 * 2026-12-06; không cần lý do, phí không đổi). `null` khi chưa chọn gì, đơn không có kho báo giá, hoặc chọn đúng kho đó.
 */
export function quotedWarehouseMismatch(
  quoted: { warehouseId: string; warehouseName: string } | null | undefined,
  warehouseId: string,
): string | null {
  if (!quoted || !warehouseId || quoted.warehouseId === warehouseId) return null;
  return quoted.warehouseName;
}

/** Có cảnh báo sức chứa (một câu duy nhất — BR-25, chỉ cảnh báo). */
export const hasCapacityWarning = (option: ShippingWarehouseOption): boolean =>
  option.exceedsProjected || option.exceedsIfAllApproved;

/**
 * Chọn một kho khác kho gợi ý (đầu danh sách) trong khi kho gợi ý đang có sẵn hàng của đơn → hỏi xác nhận trước khi gửi,
 * vì số thùng đó sẽ không dùng cho đơn này (KE-HOACH §5.1, HOP-DONG-API-1 §E5). Trả kho gợi ý khi cần hỏi, không thì `null`.
 * Chọn đúng kho của báo giá thì không hỏi: đó là kho đã thoả với khách và tính phí (quyết định chủ dự án 2026-12-06).
 */
export function recommendedStockSkipped(
  warehouses: readonly ShippingWarehouseOption[],
  warehouseId: string,
  quotedWarehouseId?: string | null,
): ShippingWarehouseOption | null {
  const first = warehouses[0];
  if (!first || first.warehouseId === warehouseId || first.availableCartons <= 0) return null;
  if (quotedWarehouseId && warehouseId === quotedWarehouseId) return null;
  return first;
}
