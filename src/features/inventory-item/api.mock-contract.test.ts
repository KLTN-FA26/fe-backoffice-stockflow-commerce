/**
 * Contract test: mock adapter nói đúng hợp đồng BE `InventoryItemController` cho `/inventory/items` —
 * `api.ts` (zod parse) chạy y hệt trên mock và BE thật. Không còn `PUT .../policy` (BE team plan 5-5).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { api } from "@/lib/api/client";
import { activateMockAdapter } from "@/lib/api/mock-adapter";
import { resetUomConversionMockStore } from "@/lib/api/mock-routes-uom-conversions";
import { resetVariantMockStore } from "@/lib/api/mock-routes-variants";

import { getInventoryItem, listInventoryItems } from "./api";

beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  vi.spyOn(console, "info").mockImplementation(() => {});
  activateMockAdapter();
});
beforeEach(() => {
  resetVariantMockStore();
  resetUomConversionMockStore();
});
afterAll(() => vi.restoreAllMocks());

async function apiError(p: Promise<unknown>) {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  expect(e).toBeInstanceOf(ApiError);
  return e as ApiError;
}

const all = () => listInventoryItems({ page: 0, size: 200 });
const firstItem = async () => {
  const { items } = await all();
  return getInventoryItem(items[0]?.id ?? "");
};

describe("GET /inventory/items", () => {
  it("phân trang 0-based; dòng chỉ có id, sku, đơn vị tính, mã vạch", async () => {
    const page = await listInventoryItems({ page: 0, size: 2 });
    expect(page.items).toHaveLength(2);
    expect(page.hasNext).toBe(true);
    expect(page.page).toBe(0);
    for (const row of page.items) {
      expect(Object.keys(row).sort()).toEqual(
        ["barcode", "id", "sku", "unitOfMeasure"].filter((k) => k in row).sort(),
      );
    }
  });

  it("sắp theo SKU", async () => {
    const { items } = await all();
    const skus = items.map((i) => i.sku);
    expect(skus).toEqual([...skus].sort());
  });

  it("q khớp SKU (không phân biệt hoa thường) và mã vạch", async () => {
    const { items } = await all();
    const [first] = items;
    const withBarcode = items.find((i) => i.barcode);
    expect(first && withBarcode).toBeTruthy();
    const bySku = await listInventoryItems({
      page: 0,
      size: 50,
      q: ` ${first?.sku.toLowerCase()} `,
    });
    expect(bySku.items.map((i) => i.id)).toContain(first?.id);
    const byBarcode = await listInventoryItems({
      page: 0,
      size: 50,
      q: withBarcode?.barcode ?? "",
    });
    expect(byBarcode.items.map((i) => i.id)).toContain(withBarcode?.id);
  });
});

describe("GET /inventory/items/{id}", () => {
  it("trả id, sku, version, logistics — không còn policy / evaluation / storageClass", async () => {
    const { data } = await api.get<Record<string, unknown>>(
      `/inventory/items/${(await all()).items[0]?.id}`,
    );
    expect(Object.keys(data).sort()).toEqual(["id", "logistics", "sku", "version"]);
    const logistics = data.logistics as Record<string, unknown>;
    for (const gone of ["storageClass", "qcRequired", "requiresAdultSignature"]) {
      expect(logistics).not.toHaveProperty(gone);
    }
    const item = await firstItem();
    expect(item.version).toBe(0);
    expect(item.logistics.unitOfMeasure).toBeTruthy();
  });

  it("BE #396/#490: logistics chỉ còn đơn vị tính, mã vạch — không trả số đo, cờ xoay", async () => {
    const item = await firstItem();
    const { data } = await api.get<{ logistics: Record<string, unknown> }>(
      `/inventory/items/${item.id}`,
    );
    expect(Object.keys(data.logistics).sort()).toEqual(["barcode", "unitOfMeasure"]);
  });

  it("id lạ → INVENTORY_ITEM_NOT_FOUND", async () => {
    expect((await apiError(getInventoryItem("khong-co"))).code).toBe("INVENTORY_ITEM_NOT_FOUND");
  });
});
