/**
 * Quyền demo phải theo luật chép quyền của migration V20270130000100 (HOP-DONG-API-1 §B2, QUYET-DINH F3): mọi người
 * giữ mã cũ thì có mã mới, trừ Sale (và khách). Sale nhận diện theo id tài khoản demo — file test, không phải gate.
 */
import { describe, expect, it } from "vitest";

import { DESIGN_QUOTE_REQUEST_PERMISSIONS } from "@/constants/permissions";

import { MOCK_USER_GRANTS } from "./mock-user-grants";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const isSales = (userId: string) => userId.startsWith("USER-SALE-");

/** [mã cũ, mã mới] của bảng §B2 bước 2 (các hàng "every role holding X, except SALES_STAFF, CUSTOMER"). */
const COPY_RULES: readonly (readonly [PermissionCode, PermissionCode])[] = [
  ["product-products:CREATE", "product-taxonomy:CREATE"],
  ["product-products:UPDATE", "product-taxonomy:UPDATE"],
  ["product-products:UPDATE", "catalog-listings:UPDATE"],
  ["einvoices:READ", "einvoices-all-customers:READ"],
  ["einvoices:UPDATE", "einvoice-provider-calls:READ"],
  // `production-orders:READ` → `production-dispatch:READ` không kiểm ở đây: cột "Expected system holders" của §B2
  // (PC, SM, WM, SA) không gồm Điều phối đơn dù vai trò này giữ `production-orders:READ` — chờ chốt.
];

describe("MOCK_USER_GRANTS theo seed quyền của BE", () => {
  it.each(COPY_RULES)("giữ %s ⇒ có %s (trừ Sale)", (from, to) => {
    const missing = Object.entries(MOCK_USER_GRANTS)
      .filter(([userId, grants]) => !isSales(userId) && grants.includes(from))
      .filter(([, grants]) => !grants.includes(to))
      .map(([userId]) => userId);
    expect(missing).toEqual([]);
  });

  // Baseline V20261111000000 + V20270130000100 (§3.5): VIEW_PAGE / READ / UPDATE cho SALES_STAFF và SYSTEM_ADMIN
  // (SALES_MANAGER chỉ VIEW_PAGE + READ — tài khoản USER-SM-01, vòng kiểm 3); CREATE là của khách nên không nhân viên nào giữ.
  it.each(Object.values(DESIGN_QUOTE_REQUEST_PERMISSIONS))(
    "%s: đúng Sale, Quản lý kinh doanh (xem) và System Admin",
    (code) => {
      const holders = Object.entries(MOCK_USER_GRANTS)
        .filter(([, grants]) => grants.includes(code))
        .map(([userId]) => userId)
        .sort();
      const manager = code === DESIGN_QUOTE_REQUEST_PERMISSIONS.update ? [] : ["USER-SM-01"];
      expect(holders).toEqual(
        ["USER-ADMIN-01", "USER-SALE-01", "USER-SALE-02", "USER-SALE-03", ...manager].sort(),
      );
    },
  );

  it("không nhân viên nào giữ design-quote-requests:CREATE (khách hỏi giá ở storefront)", () => {
    const holders = Object.entries(MOCK_USER_GRANTS).filter(([, grants]) =>
      grants.includes("design-quote-requests:CREATE"),
    );
    expect(holders).toEqual([]);
  });

  it("Sale giữ product-products:CREATE/UPDATE nhưng không nhận mã danh mục / storefront", () => {
    for (const [userId, grants] of Object.entries(MOCK_USER_GRANTS).filter(([id]) => isSales(id))) {
      expect(grants, userId).not.toContain("product-taxonomy:CREATE");
      expect(grants, userId).not.toContain("catalog-listings:UPDATE");
    }
  });
});
