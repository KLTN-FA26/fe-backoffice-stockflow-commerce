/**
 * Khoá query hồ sơ hàng tồn (BE `/inventory/items`) dùng chung giữa `features/inventory-item` và các module
 * khác (ô chọn SKU, màn biến thể) — đặt ở `lib/` để không import chéo feature.
 */

/** Tham số danh sách `GET /inventory/items`; `page` 0-based. */
export interface InventoryItemListParams {
  page: number;
  size: number;
  /** Tìm theo SKU hoặc mã vạch. */
  q?: string;
  /**
   * Prefix kho: mọi số tồn chỉ tính ở kho đó (BE #555). Cần `inventory-stock-items:READ` — thiếu quyền mà gửi thì BE 403.
   */
  warehouse?: string;
  /** true → chỉ SKU còn hàng (tồn > 0). Cần `inventory-stock-items:READ` — thiếu quyền mà gửi thì BE 403. */
  inStock?: boolean;
  /** `property,direction` (nối `;`) — sku, onHand, available, lastMovementAt, oldestLotReceivedAt (BE #556). */
  sort?: string;
}

export const inventoryItemKeys = {
  all: ["inventory-items"] as const,
  lists: () => [...inventoryItemKeys.all, "list"] as const,
  list: (params: InventoryItemListParams) => [...inventoryItemKeys.all, "list", params] as const,
  detail: (id: string) => [...inventoryItemKeys.all, "detail", id] as const,
};
