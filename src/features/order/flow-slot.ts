/**
 * Order — chỗ cắm cho các nút chuyển nhanh sang màn kho / vận chuyển của đơn (WF-04 UX-Q3): nhiệm vụ lấy hàng, trạm kiểm
 * thùng, lô giao, kế hoạch xếp xe, chuyến xe. Dữ liệu đó thuộc `fulfillment` / `shipping` / `load-planning`; feature không
 * import chéo nhau (feature-architecture.md) nên màn đơn chỉ đưa ra một khe và các dữ kiện của đơn — chỗ ghép
 * (`components/backoffice/OrderDetailWithLoadEstimate`) vẽ các nút.
 */

import type { ReactNode } from "react";

import type { OrderReadStatus } from "./types";

export interface OrderFlowSlotProps {
  orderId: string;
  status: OrderReadStatus;
}

/** Khe render hàng nút chuyển nhanh của đơn; chỗ ghép trả null nếu chưa có đích nào để mở. */
export type OrderFlowSlot = (props: OrderFlowSlotProps) => ReactNode;

/**
 * Trạng thái đơn đã có việc kho (đã ra lệnh xuất kho trở đi): trước đó chưa có nhiệm vụ / lô giao nên chỗ ghép không gọi
 * API. Đơn Awaiting Stock có thể đã có nhiệm vụ lấy trước phần đã giữ (docs 07 §4.1 bước 2).
 */
export const ORDER_FLOW_STATUSES: readonly OrderReadStatus[] = [
  "Awaiting Stock",
  "Ready to Fulfill",
  "Picking",
  "Packed",
  "Partially Fulfilled",
  "On Hold",
  "Shipped",
  "Delivery Failed",
  "Delivered",
  "Return Requested",
  "Returned",
  "Completed",
];
