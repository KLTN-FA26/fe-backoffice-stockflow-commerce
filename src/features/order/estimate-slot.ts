/**
 * Order — chỗ cắm cho "Ước tính xếp xe" (SCRUM-287 F3).
 *
 * Feature không import chéo nhau (feature-architecture.md): ngăn kéo ước tính nằm ở `features/load-planning`,
 * còn màn đơn chỉ biết một khe `estimateSlot` do chỗ ghép (`components/backoffice/OrderDetailWithLoadEstimate`)
 * truyền vào — đúng kiểu "prop drilling qua page" của luật.
 */

import type { ReactNode } from "react";

import type { OrderReadStatus } from "./types";

export interface OrderEstimateSlotProps {
  /**
   * Chỗ đặt: `release-dialog` = nút ước tính trong hộp thoại xuất kho (kho đang chọn trong hộp thoại); `order-card` = thẻ
   * "Xếp xe" ở tab Giao hàng — đọc tình trạng ước tính của đơn ở kho xuất hiện tại (HOP-DONG-API-1 §E5, W-5).
   */
  placement: "release-dialog" | "order-card";
  orderId: string;
  orderNumber: string;
  /**
   * Kho sẽ xuất hàng, khi đơn CHƯA release (hộp thoại release): BE bắt buộc `warehouseId` cho đơn CONFIRMED.
   * `null` với đơn đã release (BE dùng kho của đơn) hoặc khi chưa chọn kho.
   */
  warehouseId: string | null;
  /** Đơn đã release: không cần kho. false = CONFIRMED, cần kho. */
  released: boolean;
  /**
   * Dòng của đơn: ô "Hàng chèn" của chế độ "Ưu tiên + hàng chèn" (RTM-LPGROUP, docs 09 §4.0 gắn ước tính với các chế
   * độ của §4.2). Vắng = ngăn kéo không có ô tick.
   */
  lines?: readonly { lineId: string; sku: string; quantity: number }[];
}

/** Khe render nút / ngăn kéo ước tính; chỗ ghép trả null nếu không có gì để hiện. */
export type OrderEstimateSlot = (props: OrderEstimateSlotProps) => ReactNode;

/**
 * Trạng thái đơn có thẻ "Xếp xe" (HOP-DONG-API-1 §E5): Đã xác nhận, Đang chờ hàng (chưa release — ước tính theo kho xuất
 * Sale đã chọn), Sẵn sàng thực hiện, Đang lấy hàng, Đã đóng gói, Giao một phần (phần còn lại). Đơn chưa có kho xuất thì
 * BE trả 409 LOAD_ESTIMATE_WAREHOUSE_NOT_CHOSEN và thẻ ẩn.
 */
export const ORDER_ESTIMATE_CARD_STATUSES: readonly OrderReadStatus[] = [
  "Confirmed",
  "Awaiting Stock",
  "Ready to Fulfill",
  "Picking",
  "Packed",
  "Partially Fulfilled",
];

/** Hai trạng thái chưa release trong số trên: ước tính mới phải gửi kèm kho xuất của đơn. */
export const ORDER_ESTIMATE_UNRELEASED_STATUSES: readonly OrderReadStatus[] = [
  "Confirmed",
  "Awaiting Stock",
];
