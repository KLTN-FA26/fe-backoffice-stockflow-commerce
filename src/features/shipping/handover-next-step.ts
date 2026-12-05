import { ADMIN_ROUTES, ROW_HIGHLIGHT_PARAM } from "@/constants";

/**
 * "Lô giao →" sau khi bàn giao xong (docs 09 §4.2 bước 8): danh sách lô giao, các lô trên xe vừa bàn giao được làm nổi
 * (`?highlight=<shipmentId>,…`). Dùng chung cho toast và hộp kết quả bàn giao — hộp kết quả chặn bấm ra ngoài nên nút của
 * toast chỉ bấm được sau khi đóng hộp.
 */
export function handoverShipmentsHref(shipmentIds: readonly string[]): string {
  return `${ADMIN_ROUTES.shipments.list}?${ROW_HIGHLIGHT_PARAM}=${shipmentIds.map(encodeURIComponent).join(",")}`;
}
