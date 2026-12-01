/**
 * Mock routes — hồ sơ hàng tồn (BE `InventoryItemController`): danh sách, chi tiết. FE chỉ xem — logistics sửa ở
 * biến thể sản phẩm.
 * Response đúng `InventoryItemResponse` `{id, sku, version, logistics}` và `InventoryItemSummaryResponse` — mock trả
 * `{id, sku, unitOfMeasure, barcode}` như người không có quyền đọc tồn (BE #555 bỏ mọi field tồn null), nên màn danh
 * sách hiện "—" ở các cột tồn khi chạy mock. Không còn chính sách tồn để sửa (kltn-docs 01 BR-17, team plan 5-5).
 * Logistics lưu chung kho `logistics` của mock biến thể (`mock-routes-variants.ts`, khoá theo id biến thể) —
 * item và biến thể 1-1 theo SKU, id item = `item-<variantId>`.
 */
import { registerMockRoute } from "./mock-adapter";
import { fail, ok, pageOf, pathParams, queryOf } from "./mock-route-utils";
import { mockInventoryItemRows } from "./mock-routes-variants";

import type { AxiosRequestConfig } from "axios";
import type { MockLogistics } from "./mock-routes-variants";

const itemNotFound = (id: string) =>
  fail(404, "INVENTORY_ITEM_NOT_FOUND", `No inventory item ${id}`);

async function findItem(config: AxiosRequestConfig) {
  const { id = "" } = pathParams(config);
  const row = (await mockInventoryItemRows()).find((r) => r.id === id)?.row;
  return { id, row };
}

function toItem(id: string, row: MockLogistics) {
  const { skuId: _skuId, sku, version, ...logistics } = row;
  void _skuId;
  return { id, sku, version, logistics };
}

async function listItems(config: AxiosRequestConfig) {
  const query = queryOf(config);
  const page = Math.max(0, Number(query.get("page")) || 0);
  const size = Number(query.get("size")) || 20;
  const sku = query.get("sku");
  const q = query.get("q")?.trim().toLowerCase();

  const items = (await mockInventoryItemRows())
    .filter(({ row }) => {
      if (sku && row.sku !== sku) return false;
      return (
        !q || row.sku.toLowerCase().includes(q) || (row.barcode ?? "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => (a.row.sku < b.row.sku ? -1 : a.row.sku > b.row.sku ? 1 : 0))
    .map(({ id, row }) => ({
      id,
      sku: row.sku,
      unitOfMeasure: row.unitOfMeasure,
      barcode: row.barcode,
    }));
  return ok(pageOf(items, page, size));
}

export function registerInventoryItemMockRoutes(): void {
  registerMockRoute("GET", "/inventory/items", listItems);

  registerMockRoute("GET", "/inventory/items/:id", async (config) => {
    const { id, row } = await findItem(config);
    return row ? ok(toItem(id, row)) : itemNotFound(id);
  });
}
