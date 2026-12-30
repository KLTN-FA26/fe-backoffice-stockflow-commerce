/**
 * Mock route — SKU riêng của khách (BE `CustomerSkuController`, #491): `GET /customer-skus?customerId[&productId]` trả
 * mảng `CustomerSkuResponse`; `POST /customer-skus/{id}/blocking | activation | obsoletion` chuyển trạng thái. SKU
 * riêng chỉ sinh khi thiết kế của khách được duyệt; mock chỉ có các SKU riêng của seed demo WF-02 của BE
 * (`mock-quote-seed.ts`: `LY-GIAY-DEMO-12OZ-XANH` của "Khách hàng demo", `LY-GIAY-DEMO-12OZ-TSM` của Trà Sữa Mây) —
 * khách khác trả mảng rỗng (không bịa SKU). Kiểm `customerId` như Spring. BE #492
 * `GET /products/{productId}/customer-skus?variantId=&page=&size=`: một trang SKU riêng của mọi khách trên sản phẩm, kèm
 * tên + mã chủ SKU. `GET /customer-skus/listing` (mọi khách, lọc / sắp xếp / phân trang) và `GET /customer-skus/{id}`:
 * thêm sản phẩm, trạng thái quy cách gốc, ngày tạo.
 */
import { registerMockRoute } from "./mock-adapter";
import {
  WF02_SKUS,
  wf02CustomerSkuResponse,
  wf02CustomerSkus,
  wf02MockCustomer,
} from "./mock-quote-seed";
import {
  fail,
  isUuidText,
  ok,
  pageOf,
  pathParams,
  queryOf,
  typeMismatch,
} from "./mock-route-utils";

import type { AxiosRequestConfig } from "axios";
import type { Wf02Sku, Wf02SkuStatus } from "./mock-quote-seed";

/** Trạng thái đã đổi trong phiên mock (mặc định ACTIVE như seed). */
const statuses = new Map<string, Wf02SkuStatus>();
const statusOf = (id: string): Wf02SkuStatus => statuses.get(id) ?? "ACTIVE";

/** BE `CustomerSkuLifecycleService`: trạng thái nguồn hợp lệ của từng bước. */
const FROM: Record<Wf02SkuStatus, (current: Wf02SkuStatus) => boolean> = {
  ACTIVE: (current) => current === "BLOCKED",
  BLOCKED: (current) => current === "ACTIVE",
  OBSOLETE: (current) => current !== "OBSOLETE",
};

const transition = (to: Wf02SkuStatus) => async (config: AxiosRequestConfig) => {
  const { id } = pathParams(config);
  const sku = WF02_SKUS.find((s) => s.id === id?.toLowerCase());
  if (!sku) return fail(404, "CUSTOMER_SKU_NOT_FOUND", "Customer SKU not found");
  if (!FROM[to](statusOf(sku.id))) {
    return fail(
      409,
      "INVALID_CUSTOMER_SKU_TRANSITION",
      "This customer SKU cannot move to that status right now",
    );
  }
  statuses.set(sku.id, to);
  return ok(wf02CustomerSkuResponse(sku, to));
};

/** BE `CustomerSkuListing.drawnOn`: theo mã SKU, mỗi dòng kèm chủ SKU (tên, mã số thuế). */
async function productCustomerSkus(config: AxiosRequestConfig) {
  const { id } = pathParams(config);
  // Sản phẩm / quy cách mock dùng mã kiểu `PRD-001`, không phải UUID như BE — không kiểm kiểu id ở đây.
  if (!id) return fail(404, "PRODUCT_NOT_FOUND", "Product not found");
  const query = queryOf(config);
  const variantId = query.get("variantId");
  const rows = WF02_SKUS.filter(
    (s) =>
      s.productId === id.toLowerCase() &&
      (!variantId || s.sourceVariantId === variantId.toLowerCase()),
  )
    .slice()
    .sort((a, b) => a.sku.localeCompare(b.sku))
    .map(withOwner);
  return paged(rows, query);
}

function withOwner(s: Wf02Sku) {
  const owner = wf02MockCustomer(s.ownerCustomerId);
  return {
    ...wf02CustomerSkuResponse(s, statusOf(s.id)),
    ownerCustomerName: owner?.fullName ?? null,
    ownerCustomerCode: owner?.taxCode ?? null,
  };
}

function paged(rows: readonly unknown[], query: URLSearchParams) {
  const page = Math.max(0, Number(query.get("page") ?? 0) || 0);
  const size = Math.min(200, Math.max(1, Number(query.get("size") ?? 20) || 20));
  return ok(pageOf(rows, page, size));
}

/** BE `CustomerSkuListItemResponse`; sản phẩm của seed WF-02, cấp SKU cùng ngày với seed đó. */
const listItem = (s: Wf02Sku) => ({
  ...withOwner(s),
  createdAt: "2026-10-22T02:00:00Z",
  obsoletedAt: statusOf(s.id) === "OBSOLETE" ? "2026-12-01T02:00:00Z" : null,
  productCode: "LY-GIAY-DEMO",
  productName: "Ly giấy 2 lớp in logo",
  productStatus: "PUBLISHED",
  sourceStatus: "PUBLISHED",
});

/** BE `CustomerSkuCatalogue`: mỗi tham số một điều kiện, `q` tìm trong SKU, tên, quy cách gốc và sản phẩm. */
async function customerSkuListing(config: AxiosRequestConfig) {
  const query = queryOf(config);
  const has = (value: string | null, param: string) =>
    (value ?? "").toLowerCase().includes((query.get(param) ?? "").trim().toLowerCase());
  const day = (iso: string) => iso.slice(0, 10);
  const statusFilter = query.getAll("status");
  const [key = "", direction] = (query.get("sort") || "createdAt,desc").split(",");
  const sortValue = (row: ReturnType<typeof listItem>) =>
    String(Object.entries(row).find(([field]) => field === key)?.[1] ?? "");
  const rows = WF02_SKUS.map(listItem)
    .filter(
      (row) =>
        has(`${row.sku} ${row.name} ${row.sourceSku} ${row.productCode} ${row.productName}`, "q") &&
        has(row.sku, "sku") &&
        has(row.name, "name") &&
        has(row.sourceSku, "sourceSku") &&
        has(`${row.productCode} ${row.productName}`, "product") &&
        has(row.ownerCustomerId, "customerId") &&
        has(row.productId, "productId") &&
        (statusFilter.length === 0 || statusFilter.includes(row.status)) &&
        day(row.createdAt) >= (query.get("createdFrom") ?? "") &&
        day(row.createdAt) <= (query.get("createdTo") || "9999"),
    )
    .sort(
      (a, b) => sortValue(a).localeCompare(sortValue(b), "vi") * (direction === "desc" ? -1 : 1),
    );
  return paged(rows, query);
}

async function customerSkuById(config: AxiosRequestConfig) {
  const { id } = pathParams(config);
  if (!id || !isUuidText(id)) return typeMismatch("id", "UUID");
  const sku = WF02_SKUS.find((s) => s.id === id.toLowerCase());
  return sku ? ok(listItem(sku)) : fail(404, "CUSTOMER_SKU_NOT_FOUND", "Customer SKU not found");
}

export function registerCustomerSkuMockRoutes(): void {
  registerMockRoute("GET", "/products/:id/customer-skus", productCustomerSkus);
  registerMockRoute("GET", "/customer-skus", async (config) => {
    const customerId = queryOf(config).get("customerId");
    if (!customerId) {
      return fail(
        400,
        "VALIDATION_FAILED",
        "Required request parameter 'customerId' is not present",
      );
    }
    if (!isUuidText(customerId)) return typeMismatch("customerId", "UUID");
    return ok(
      wf02CustomerSkus(customerId, queryOf(config).get("productId")).map((s) =>
        wf02CustomerSkuResponse(s, statusOf(s.id)),
      ),
    );
  });
  // `listing` tĩnh phải khớp trước `/:id` (khớp theo thứ tự đăng ký)
  registerMockRoute("GET", "/customer-skus/listing", customerSkuListing);
  registerMockRoute("GET", "/customer-skus/:id", customerSkuById);
  registerMockRoute("POST", "/customer-skus/:id/activation", transition("ACTIVE"));
  registerMockRoute("POST", "/customer-skus/:id/blocking", transition("BLOCKED"));
  registerMockRoute("POST", "/customer-skus/:id/obsoletion", transition("OBSOLETE"));
}
