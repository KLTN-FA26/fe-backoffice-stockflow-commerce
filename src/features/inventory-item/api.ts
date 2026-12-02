/**
 * API hồ sơ hàng tồn (BE `InventoryItemController`). Parse zod tại biên; mock adapter trả đúng hình
 * response BE nên một luồng chạy cho cả mock lẫn BE thật.
 */
import { api } from "@/lib/api/client";

import { inventoryItemDtoSchema, inventoryItemPageSchema } from "./schemas";

import type { InventoryItemListParams } from "@/lib/references/inventory-item-keys";
import type { InventoryItem, InventoryItemPage } from "./types";

export type { InventoryItemListParams };

const itemPath = (id: string) => `/inventory/items/${encodeURIComponent(id)}`;

/** `GET /inventory/items` — lọc theo `q` (SKU hoặc mã vạch, đã trim) và kho `warehouse` (prefix); `page` 0-based. */
export async function listInventoryItems(
  params: InventoryItemListParams,
  signal?: AbortSignal,
): Promise<InventoryItemPage> {
  const q = params.q?.trim();
  const { data } = await api.get<unknown>("/inventory/items", {
    params: {
      page: params.page,
      size: params.size,
      ...(q ? { q } : {}),
      ...(params.warehouse ? { warehouse: params.warehouse } : {}),
      ...(params.inStock ? { inStock: true } : {}),
      ...(params.sort ? { sort: params.sort } : {}),
    },
    signal,
  });
  return inventoryItemPageSchema.parse(data);
}

/** `GET /inventory/items/{id}` — quyền `inventory-inventory-items:READ`. */
export async function getInventoryItem(id: string, signal?: AbortSignal): Promise<InventoryItem> {
  const { data } = await api.get<unknown>(itemPath(id), { signal });
  return inventoryItemDtoSchema.parse(data);
}
