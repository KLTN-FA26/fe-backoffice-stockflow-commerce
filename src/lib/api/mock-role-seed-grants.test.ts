import { describe, expect, it } from "vitest";

import {
  ADDRESS_SUGGESTION_PERMISSIONS,
  CUSTOMER_ADDRESS_PERMISSIONS,
  PRINT_METHOD_PERMISSIONS,
  PRODUCTION_HANDOVER_PERMISSIONS,
  WAREHOUSE_CAPACITY_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
  WORKSHOP_PERMISSIONS,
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

  it("Điều phối sản xuất thêm / sửa được xưởng, đọc được cách in để khai và kho để chọn", () => {
    const coordinator = mockGrantsOf("USER-PC-01");
    expect(coordinator.has(WORKSHOP_PERMISSIONS.create)).toBe(true);
    expect(coordinator.has(WORKSHOP_PERMISSIONS.update)).toBe(true);
    expect(coordinator.has(PRINT_METHOD_PERMISSIONS.read)).toBe(true);
    // Không đọc được danh mục kho: ô chọn kho lấy từ bảng sức chứa
    expect(coordinator.has(WAREHOUSE_PERMISSIONS.read)).toBe(false);
    expect(coordinator.has(WAREHOUSE_CAPACITY_PERMISSIONS.read)).toBe(true);
    // V20270422000400: xưởng không có địa chỉ riêng nên Điều phối thôi gọi gợi ý địa chỉ
    expect(coordinator.has(ADDRESS_SUGGESTION_PERMISSIONS.read)).toBe(false);
    expect(mockGrantsOf("USER-SM-01").has(WORKSHOP_PERMISSIONS.create)).toBe(false);
  });

  it("chỉ Điều phối sản xuất và quản trị bàn giao thùng đã in cho kho (V20270422000510)", () => {
    const handOver = PRODUCTION_HANDOVER_PERMISSIONS.create;
    expect(mockGrantsOf("USER-PC-01").has(handOver)).toBe(true);
    expect(mockGrantsOf("USER-ADMIN-01").has(handOver)).toBe(true);
    for (const id of ["USER-SALE-01", "USER-SM-01", "USER-ACC-01"])
      expect(mockGrantsOf(id).has(handOver)).toBe(false);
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
