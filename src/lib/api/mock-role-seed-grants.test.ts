import { describe, expect, it } from "vitest";

import {
  ADDRESS_SUGGESTION_PERMISSIONS,
  CUSTOMER_ADDRESS_PERMISSIONS,
  PRODUCER_PERMISSIONS,
} from "@/constants/permissions";

import { getMockStaffUsers } from "./mock-adapter";
import { toBackendRoles } from "./mock-backend-roles";
import { BE_ROLE_SEED_GRANTS } from "./mock-role-seed-grants";
import { mockGrantsOf } from "./mock-user-grants";

const sorted = (codes: Iterable<string>) => [...new Set(codes)].sort();

describe("tài khoản demo nhận đúng quyền seed BE (vòng kiểm 3 — S1, P1)", () => {
  it.each([
    ["USER-SALE-01", "SALES_STAFF"],
    ["USER-SALE-02", "SALES_STAFF"],
    ["USER-SALE-03", "SALES_STAFF"],
    ["USER-SM-01", "SALES_MANAGER"],
    ["USER-PC-01", "PRODUCTION_COORDINATOR"],
  ] as const)("%s = quyền của %s, không thừa không thiếu", (userId, role) => {
    expect(sorted(mockGrantsOf(userId))).toEqual(sorted(BE_ROLE_SEED_GRANTS[role]));
  });

  it("Sale xem được sổ địa chỉ của khách (báo giá chọn địa chỉ giao)", () => {
    expect(mockGrantsOf("USER-SALE-01").has(CUSTOMER_ADDRESS_PERMISSIONS.read)).toBe(true);
  });

  it("ai thêm / sửa được đơn vị sản xuất thì gọi được gợi ý địa chỉ (địa chỉ chọn từ Goong)", async () => {
    expect(mockGrantsOf("USER-PC-01").has(ADDRESS_SUGGESTION_PERMISSIONS.read)).toBe(true);
    const editors = (await getMockStaffUsers())
      .map((user) => mockGrantsOf(user.userId))
      .filter(
        (grants) =>
          grants.has(PRODUCER_PERMISSIONS.create) || grants.has(PRODUCER_PERMISSIONS.update),
      );
    expect(editors.length).toBeGreaterThan(0);
    for (const grants of editors)
      expect(grants.has(ADDRESS_SUGGESTION_PERMISSIONS.read)).toBe(true);
  });

  it("có tài khoản Quản lý kinh doanh và Điều phối sản xuất mang đúng mã vai trò BE", async () => {
    const users = await getMockStaffUsers();
    const roleOf = (id: string) => toBackendRoles(users.find((u) => u.userId === id)?.roles ?? []);
    expect(roleOf("USER-SM-01")).toEqual(["SALES_MANAGER"]);
    expect(roleOf("USER-PC-01")).toEqual(["PRODUCTION_COORDINATOR"]);
  });

  it.each(["USER-SALE-01", "USER-SM-01", "USER-ACC-01", "USER-ADMIN-01"])(
    "%s không còn mã lãi / lỗ vận chuyển (báo cáo bỏ 05/12)",
    (userId) => {
      const grants = mockGrantsOf(userId);
      expect(grants.has("reporting-freight-pnl:VIEW_PAGE")).toBe(false);
      expect(grants.has("reporting-freight-pnl:READ")).toBe(false);
    },
  );
});
