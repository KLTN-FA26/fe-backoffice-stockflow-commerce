import { beforeAll, describe, expect, it } from "vitest";

import { customerSkuItemSchema, customerSkuPageSchema } from "@/features/customer-sku/schemas";

import { resolveMockRoute } from "./mock-adapter";
import { TSM_SKU, WF02_SKUS, WF02_TSM_CUSTOMER_ID, XANH_SKU } from "./mock-quote-seed";
import { registerCustomerSkuMockRoutes } from "./mock-routes-customer-skus";

import type { AxiosRequestConfig } from "axios";

beforeAll(registerCustomerSkuMockRoutes);

async function call(url: string, params: Record<string, string> = {}) {
  const match = resolveMockRoute("GET", url);
  if (!match) throw new Error(`Không có route ${url}`);
  const config = {
    url,
    params: new URLSearchParams(params),
    _mockParams: match.params,
  } as AxiosRequestConfig;
  return match.handler(config);
}
const listed = async (params: Record<string, string>) =>
  customerSkuPageSchema
    .parse((await call("/customer-skus/listing", params)).data)
    .items.map((item) => item.sku);

describe("GET /customer-skus/listing (BE CustomerSkuCatalogue)", () => {
  it("mọi khách; lọc theo khách, chữ, trạng thái, ngày; sắp xếp", async () => {
    expect(await listed({ sort: "sku,asc" })).toEqual([XANH_SKU, TSM_SKU].sort());
    expect(await listed({ sort: "sku,desc" })).toEqual([XANH_SKU, TSM_SKU].sort().reverse());
    expect(await listed({ customerId: WF02_TSM_CUSTOMER_ID })).toEqual([TSM_SKU]);
    expect(await listed({ sku: XANH_SKU.toLowerCase() })).toEqual([XANH_SKU]);
    expect(await listed({ status: "BLOCKED" })).toEqual([]);
    expect(await listed({ createdTo: "2020-01-01" })).toEqual([]);
  });
});

describe("GET /customer-skus/{id}", () => {
  it("trả SKU kèm sản phẩm; id không có → 404", async () => {
    const [first] = WF02_SKUS;
    const item = customerSkuItemSchema.parse((await call(`/customer-skus/${first?.id}`)).data);
    expect([item.sku, item.productStatus]).toEqual([first?.sku, "PUBLISHED"]);
    expect((await call("/customer-skus/00000000-0000-4000-8000-000000000000")).status).toBe(404);
  });
});
