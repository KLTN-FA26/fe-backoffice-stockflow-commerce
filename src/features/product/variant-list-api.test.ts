import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";

import { getVariantById } from "./variant-list-api";

afterEach(() => vi.restoreAllMocks());

const row = {
  variantId: "v-1",
  sku: "LY-12OZ",
  name: "Ly giấy · 12oz",
  status: "PUBLISHED",
  defaultVariant: true,
  createdAt: "2026-12-01T00:00:00Z",
  lastModifiedAt: "2026-12-02T00:00:00Z",
  productId: "p-1",
  productCode: "LY",
  productName: "Ly giấy",
  productStatus: "PUBLISHED",
  productKind: "CUSTOMIZABLE",
  brandName: "Kraft Xanh",
  categoryName: "Ly giấy in logo",
};

describe("getVariantById — GET /variants/{id}", () => {
  it("đọc một quy cách theo id, kèm id sản phẩm để mở trang chi tiết", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: row });
    const found = await getVariantById("v-1");
    expect(get).toHaveBeenCalledWith("/variants/v-1", expect.anything());
    expect(found.productId).toBe("p-1");
    expect(found.sku).toBe("LY-12OZ");
  });
});
