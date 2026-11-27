/**
 * Mock route — SKU riêng của khách (BE `CustomerSkuController`, #491): `GET /customer-skus?customerId[&productId]` trả
 * mảng `CustomerSkuResponse`; `POST /customer-skus/{id}/blocking | activation | obsoletion` chuyển trạng thái. SKU
 * riêng chỉ sinh khi thiết kế của khách được duyệt; mock chỉ có các SKU riêng của seed demo WF-02 của BE
 * (`mock-quote-seed.ts`: `LY-GIAY-DEMO-12OZ-XANH` của "Khách hàng demo", `LY-GIAY-DEMO-12OZ-TSM` của Trà Sữa Mây) —
 * khách khác trả mảng rỗng (không bịa SKU). Kiểm `customerId` như Spring.
 */
import { registerMockRoute } from "./mock-adapter";
import { WF02_SKUS, wf02CustomerSkuResponse, wf02CustomerSkus } from "./mock-quote-seed";
import { fail, isUuidText, ok, pathParams, queryOf, typeMismatch } from "./mock-route-utils";

import type { AxiosRequestConfig } from "axios";
import type { Wf02SkuStatus } from "./mock-quote-seed";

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

export function registerCustomerSkuMockRoutes(): void {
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
  registerMockRoute("POST", "/customer-skus/:id/activation", transition("ACTIVE"));
  registerMockRoute("POST", "/customer-skus/:id/blocking", transition("BLOCKED"));
  registerMockRoute("POST", "/customer-skus/:id/obsoletion", transition("OBSOLETE"));
}
