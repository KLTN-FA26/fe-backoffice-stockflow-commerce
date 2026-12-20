/**
 * Thông báo tay đôi của soát luồng 03/12 (BE-API L4, L5, L6, L7) dựng từ trạng thái hiện tại của mock đơn — để hộp thư
 * mock có đủ bốn loại BE gửi: đơn đã xác nhận cần chọn kho xuất (Điều phối — người chọn kho, owner 21/12), đợt thiếu
 * hàng cần lập đơn sản xuất (Điều phối),
 * Điều phối đang chờ Sale chọn kho (Sale), đợt đủ hàng chờ xuất kho (Quản lý kho). Câu và link chép nguyên văn BE
 * (`messages_vi.properties`, `BatchStockNotices`, `OrderConfirmedNotices`). Mỗi việc một thông báo (khoá chống trùng
 * như BE), người nhận theo mã quyền. Chỉ dùng khi USE_MOCK=true.
 */

import {
  ORDER_PERMISSIONS,
  ORDER_SHIPPING_WAREHOUSE_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
} from "@/constants/permissions";
import { ADMIN_ROUTES } from "@/constants/routes";

import { finalRoundNotices } from "./mock-final-round-notices";
import { allFlowOrders, mockReleaseReadiness, mockShortBatches } from "./mock-order-flow";
import { chosenShippingOf } from "./mock-order-shipping-warehouse";
import { backendStatus } from "./mock-routes-orders-store";

import type { Notification } from "@/features/notification/types";
import type { PermissionCode } from "@/lib/auth";

export interface MockFlowNotice {
  permission: PermissionCode;
  notice: Notification;
}

/** Khoá chống trùng → (id, giờ tạo) của lần đầu — thông báo không đổi id giữa các lần đọc hộp thư. */
const posted = new Map<string, { id: string; createdAt: string }>();

export function resetFlowNoticeMockStore(): void {
  posted.clear();
}

function notice(
  recipientId: string,
  key: string,
  permission: PermissionCode,
  fields: Pick<Notification, "category" | "severity" | "title" | "body" | "link" | "sourceId">,
): MockFlowNotice {
  // BE: một dòng thông báo cho mỗi người nhận — người nhận khác có id khác
  const rowKey = `${recipientId}:${key}`;
  const first = posted.get(rowKey) ?? {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  posted.set(rowKey, first);
  return {
    permission,
    notice: {
      ...fields,
      id: first.id,
      createdAt: first.createdAt,
      sourceType: "ORDER",
      read: false,
    },
  };
}

/** Thông báo tay đôi hiện có cho một người nhận (lọc theo quyền ở hộp thư). */
export async function currentFlowNotices(recipientId: string): Promise<MockFlowNotice[]> {
  const orders = await allFlowOrders(backendStatus);
  // Người chọn kho xuất (Điều phối từ 18/12) — BE `SalesFollowUpService.CHOOSES_WAREHOUSE`
  const sales = ORDER_SHIPPING_WAREHOUSE_PERMISSIONS.update;
  const out: MockFlowNotice[] = finalRoundNotices(recipientId, notice);
  for (const order of orders) {
    // L4: ORDER_FLOW "Đơn {số} đã xác nhận — chọn kho xuất", tới Điều phối (owner 21/12)
    if (order.status === "CONFIRMED" && !chosenShippingOf(order.orderId))
      out.push(
        notice(recipientId, `confirmed:${order.orderId}`, sales, {
          category: "ORDER_FLOW",
          severity: "INFO",
          title: `Đơn ${order.orderNumber} đã xác nhận — chọn kho xuất`,
          body: `Đơn ${order.orderNumber} đã xác nhận nhưng chưa chọn kho xuất. Chọn kho xuất hàng để giữ hàng cho đơn.`,
          link: ADMIN_ROUTES.orders.detail(order.orderId),
          sourceId: order.orderId,
        }),
      );
    for (const batch of mockShortBatches(order)) {
      out.push(
        batch.awaitingShippingWarehouse
          ? // L6: Điều phối chưa lập được đơn sản xuất vì đơn chưa có kho xuất
            notice(recipientId, `awaits-warehouse:${order.orderId}`, sales, {
              category: "SALES_FOLLOW_UP",
              severity: "WARN",
              title: `Điều phối đang chờ Sale chọn kho xuất cho đơn ${order.orderNumber}`,
              body: `Điều phối sản xuất chưa lập được đơn sản xuất cho đơn ${order.orderNumber} vì đơn chưa có kho xuất (hàng sản xuất về đúng kho xuất). Vui lòng chọn kho xuất trên đơn.`,
              link: ADMIN_ROUTES.orders.detail(order.orderId),
              sourceId: order.orderId,
            })
          : // L5: link BE viết theo route của module (`/production/...`) — bell đổi sang trang Đơn sản xuất
            notice(
              recipientId,
              `batch-short:${batch.deliveryBatchId}`,
              PRODUCTION_ORDER_PERMISSIONS.create,
              {
                category: "ORDER_FLOW",
                severity: "WARN",
                title: `Đợt ${batch.seq} của đơn ${order.orderNumber} thiếu ${batch.shortCartons} thùng — cần lập đơn sản xuất`,
                body: `Đợt giao ${batch.seq} của đơn ${order.orderNumber} còn thiếu ${batch.shortCartons} thùng mà hàng đã giữ và các đơn sản xuất đang mở chưa bù đủ. Vui lòng lập đơn sản xuất cho đợt này.`,
                link: `/production/schedule?tab=batches&drawOrder=${order.orderId}&drawBatch=${batch.seq}`,
                sourceId: order.orderId,
              },
            ),
      );
    }
    // L7: đợt giữ đủ thùng, kho xuất kho được ngay
    const readiness = mockReleaseReadiness(order);
    if (readiness.releasable)
      out.push(
        notice(
          recipientId,
          `batch-releasable:${readiness.deliveryBatchId}`,
          ORDER_PERMISSIONS.release,
          {
            category: "ORDER_FLOW",
            severity: "INFO",
            title: `Đợt ${readiness.batchSeq} của đơn ${order.orderNumber} đủ hàng — chờ xuất kho`,
            body: `Đợt giao ${readiness.batchSeq} của đơn ${order.orderNumber} đã giữ đủ ${readiness.neededCartons} thùng tại kho xuất. Vui lòng xuất kho cho đợt này.`,
            link: ADMIN_ROUTES.orders.detail(order.orderId),
            sourceId: order.orderId,
          },
        ),
      );
  }
  return out;
}
