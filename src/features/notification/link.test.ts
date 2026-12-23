import { describe, expect, it } from "vitest";

import { ADMIN_ROUTES } from "@/constants";

import { toSafeNotificationPath } from "./link";

// Exact link BE InstallmentOverdueNotificationListener builds (order detail).
const BE_OVERDUE_LINK = "/admin/orders/0e380000-0000-4000-8000-000000000201";

describe("toSafeNotificationPath — strict root-relative /admin policy (SCRUM-147)", () => {
  it.each([
    [BE_OVERDUE_LINK, BE_OVERDUE_LINK],
    ["/admin/orders?status=ON_HOLD", "/admin/orders?status=ON_HOLD"],
    ["/admin", "/admin"],
    ["/admin/orders#line-2", "/admin/orders#line-2"],
    // WF-05 BO-11: BE invoicing / production notifications link their route, relative to /admin
    [
      "/invoicing/einvoices/0e380000-0000-4000-8000-000000000301",
      "/admin/invoicing/einvoices/0e380000-0000-4000-8000-000000000301",
    ],
    [
      "/invoicing/einvoices?orderId=0e380000-0000-4000-8000-000000000201",
      "/admin/invoicing/einvoices?orderId=0e380000-0000-4000-8000-000000000201",
    ],
    ["/production/orders/p-1", ADMIN_ROUTES.productionOrders.detail("p-1")],
    // Bàn giao thùng đã in: kho mở thẳng phiếu nhập cần đếm
    ["/procurement/goods-receipts/gr-1", ADMIN_ROUTES.receipts.detail("gr-1")],
    // Soát luồng L5: "Đợt … thiếu … thùng" (BE `BatchStockNotices`) mở hộp Lập của đợt trên trang Đơn sản xuất
    [
      "/production/schedule?tab=batches&drawOrder=0e380000-0000-4000-8000-000000000201&drawBatch=1",
      `${ADMIN_ROUTES.productionOrders.list}?tab=batches&drawOrder=0e380000-0000-4000-8000-000000000201&drawBatch=1`,
    ],
    // Xe được chuyển tới kho (docs 09 BR-48): mở trang xe với nhật ký của xe đó
    ["/fulfillment/vehicles?vehicleId=v-1", `${ADMIN_ROUTES.vehicles}?vehicleId=v-1`],
    // Tài xế được chuyển tới kho (P1 q5): mở trang tài xế với nhật ký của hồ sơ đó
    ["/fulfillment/drivers?driverId=d-1", `${ADMIN_ROUTES.drivers}?driverId=d-1`],
    // HOP-DONG-API 18/12 §13: a pricing request's notice, as the contract and as the BE listener write it
    ["/sales/pricing-requests/pr-1", ADMIN_ROUTES.pricingRequests.detail("pr-1")],
    ["/admin/pricing-requests/pr-1", ADMIN_ROUTES.pricingRequests.detail("pr-1")],
    ["/production/pricing-routes/pr-1", ADMIN_ROUTES.pricingRoutes.detail("pr-1")],
  ])("keeps the canonical in-app path %s", (raw, expected) => {
    expect(toSafeNotificationPath(raw)).toBe(expected);
  });

  it.each([
    ["absolute URL", "https://evil.test/admin"],
    ["same-origin absolute URL", "http://localhost:3000/admin/orders"],
    ["scheme", "javascript:alert(1)"],
    ["data scheme", "data:text/html,<script>alert(1)</script>"],
    ["protocol-relative", "//evil.test/admin"],
    ["backslash host", "/\\evil.test"],
    ["backslash inside", "/admin\\..\\..\\evil"],
    ["tab bypass (parser strips → //evil)", "/\t/evil.test"],
    ["newline bypass", "/\n/evil.test"],
    ["carriage return", "/admin/\r/x"],
    ["NUL", "/admin/\u0000"],
    ["DEL", "/admin/\u007f"],
    ["space", "/admin/ orders"],
    ["fullwidth solidus look-alike", "/／evil.test"],
    ["non-ASCII", "/admin/đơn-hàng"],
    ["relative path", "admin/orders"],
    ["empty", ""],
    ["dot segments leaving /admin", "/admin/../login"],
    ["encoded slash", "/admin/%2F%2Fevil.test"],
    ["encoded backslash", "/admin/%5Cevil.test"],
    ["encoded dot segment", "/admin/%2e%2e/login"],
    ["outside the back-office", "/login"],
    ["a goods-receipt route that is no receipt", "/procurement/goods-receipts/gr-1/lines"],
    ["prefix look-alike", "/administrator"],
    ["section look-alike", "/invoicingx/einvoices"],
    ["dot segments into a section", "/invoicing/../login"],
    ["storefront API", "/api/backend/identity/me"],
    ["oversized", `/admin/${"a".repeat(2100)}`],
  ])("rejects %s", (_, raw) => {
    expect(toSafeNotificationPath(raw)).toBeNull();
  });
});

// Audit r3 EINV-6 (BE r3b): the e-invoice notices now name the back-office customer page, or the invoice's own page when
// there is no customer; the old "/customers/{id}" led nowhere and still does.
describe("toSafeNotificationPath — e-invoice notices (audit r3 EINV-6)", () => {
  const customer = "0193a1b2-0000-7000-8000-000000000001";
  const invoice = "0193a1b2-0000-7000-8000-000000000002";
  it("opens the customer's page and the invoice's page as the BE writes them", () => {
    expect(toSafeNotificationPath(`/admin/customers/${customer}`)).toBe(
      ADMIN_ROUTES.customers.detail(customer),
    );
    expect(toSafeNotificationPath(`/invoicing/einvoices/${invoice}`)).toBe(
      `${ADMIN_ROUTES.home}/invoicing/einvoices/${invoice}`,
    );
  });

  it("the old link shape is still refused (it is not a back-office path)", () => {
    expect(toSafeNotificationPath(`/customers/${customer}`)).toBeNull();
  });
});

describe("toSafeNotificationPath — quote follow-up notices (HOP-DONG-API-A §2)", () => {
  it("opens the quote's back-office page as the BE writes it", () => {
    const quote = "0193a2b4-1c2d-7e3f-8a9b-0c1d2e3f4a5b";
    expect(toSafeNotificationPath(`/admin/quotes/${quote}`)).toBe(`/admin/quotes/${quote}`);
  });

  it("the customer's storefront link never reaches the back-office router", () => {
    expect(toSafeNotificationPath("/account/quotes/q-1")).toBeNull();
  });
});
