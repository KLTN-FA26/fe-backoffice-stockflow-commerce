/**
 * Vòng kiểm 3 (P1, P2): link "Mở nhanh" và hàng việc chỉ hiện khi người xem mở được trang đích (VIEW_PAGE của trang +
 * quyền đọc), và Điều phối sản xuất thấy các hàng "Việc mẫu in" với đúng quyền seed BE.
 */
import { describe, expect, it } from "vitest";

import { PRODUCTION_ORDER_PERMISSIONS } from "@/constants/permissions";
import { BE_ROLE_SEED_GRANTS } from "@/lib/api/mock-role-seed-grants";

import { placedWorkRows, quickLinksFor } from "./work-home-rows";
import { workQueueHref } from "./work-queue-row";

import type { PermissionCode } from "@/lib/auth";

/** Mã của Kế toán trong seed BE V20270420000400 (mock grants chưa có bản đủ của vai trò này). */
const ACCOUNTANT_COSTING = [
  "sales-cost-sheets:VIEW_PAGE",
  "sales-cost-sheets:READ",
  "sales-cost-sheets:CREATE",
  "sales-margin-policies:VIEW_PAGE",
  "sales-margin-policies:READ",
  "production-plate-sets:VIEW_PAGE",
  "production-plate-sets:READ",
  "sales-pricing-requests:VIEW_PAGE",
  "sales-pricing-requests:READ",
  "reporting-margins:VIEW_PAGE",
  "reporting-margins:READ",
] as const;

const holder = (codes: readonly string[]) => (code: PermissionCode) => codes.includes(code);

describe("trang chủ không dẫn tới trang 403", () => {
  it("READ + UPDATE đơn sản xuất (không VIEW_PAGE) → không có link 'Đơn sản xuất', nhưng có hàng mẫu in", () => {
    // Trang "Việc mẫu in" chỉ cần production-orders:READ như BE ProductionSampleQueueController — mở được, không 403
    const can = holder([PRODUCTION_ORDER_PERMISSIONS.read, PRODUCTION_ORDER_PERMISSIONS.update]);
    expect(quickLinksFor("operations", can).map((l) => l.key)).not.toContain("productionOrders");
    expect(placedWorkRows("operations", "2026-12-04", can).map((p) => p.row.key)).toContain(
      "sample-needs-round",
    );
  });

  it("Điều phối sản xuất (seed BE) → link 'Đơn sản xuất' và ba hàng 'Việc mẫu in'", () => {
    const can = holder(BE_ROLE_SEED_GRANTS.PRODUCTION_COORDINATOR);
    expect(quickLinksFor("operations", can).map((l) => l.key)).toContain("productionOrders");
    const keys = placedWorkRows("operations", "2026-12-04", can).map((p) => p.row.key);
    expect(keys).toEqual(
      expect.arrayContaining(["sample-needs-round", "sample-reprint", "sample-awaiting-customer"]),
    );
  });

  it("ba hồ sơ có menu phẳng riêng không lặp lại danh sách của menu ở 'Mở nhanh'", () => {
    for (const profile of ["sales", "sales-lead", "finance"] as const)
      expect(quickLinksFor(profile, () => true)).toEqual([]);
  });

  it("khách cần giao: có quyền xem bảng phân công thì mở trang đó, không thì mở danh sách khách như trước", () => {
    const opens = (codes: readonly string[]) =>
      placedWorkRows("sales-lead", "2026-12-25", holder(codes)).map(({ row }) =>
        workQueueHref(row),
      );
    expect(opens(["customer-sales-owners:UPDATE", "sales-workload:READ"])).toEqual([
      "/admin/sales/assignment?salesOwnerState=NEEDS_ASSIGNMENT",
      "/admin/sales/assignment?salesOwnerState=UNASSIGNED",
    ]);
    expect(opens(["customer-sales-owners:UPDATE"])).toEqual([
      "/admin/customers?salesOwnerState=NEEDS_ASSIGNMENT",
      "/admin/customers?salesOwnerState=UNASSIGNED",
    ]);
  });

  it("đợt xin giá: Kế toán thấy yêu cầu chờ giá vốn + giá vốn sắp hết hạn; Sale không", () => {
    const accountant = holder(ACCOUNTANT_COSTING);
    expect(placedWorkRows("finance", "2026-12-18", accountant).map((p) => p.row.key)).toEqual(
      expect.arrayContaining([
        "pricing-awaiting-cost",
        "pricing-cost-overdue",
        "cost-sheets-expiring",
      ]),
    );
    // Sale đọc được hàng chờ của khách mình nhưng không nhập giá vốn
    const sales = holder(BE_ROLE_SEED_GRANTS.SALES_STAFF);
    const salesKeys = placedWorkRows("finance", "2026-12-18", sales).map((p) => p.row.key);
    expect(salesKeys).not.toContain("pricing-awaiting-cost");
    expect(salesKeys).not.toContain("cost-sheets-expiring");
  });

  it("đợt giá vốn (seed BE): Quản lý kinh doanh thấy giá vốn sắp hết hạn", () => {
    const manager = holder(BE_ROLE_SEED_GRANTS.SALES_MANAGER);
    expect(placedWorkRows("sales-lead", "2026-12-18", manager).map((p) => p.row.key)).toContain(
      "cost-sheets-expiring",
    );
  });

  it("đợt giá vốn (seed BE): khuôn sắp hết hạn cho Điều phối sản xuất, không cho người chỉ xem khuôn", () => {
    const coordinator = holder(BE_ROLE_SEED_GRANTS.PRODUCTION_COORDINATOR);
    expect(placedWorkRows("operations", "2026-12-18", coordinator).map((p) => p.row.key)).toContain(
      "plate-sets-expiring",
    );
    expect(quickLinksFor("operations", coordinator).map((l) => l.key)).toContain("plateSets");
    // Kế toán xem được bộ khuôn (VIEW_PAGE + READ) nhưng không gia hạn / làm lại (UPDATE)
    const accountant = holder(ACCOUNTANT_COSTING);
    expect(
      placedWorkRows("operations", "2026-12-18", accountant).map((p) => p.row.key),
    ).not.toContain("plate-sets-expiring");
    expect(quickLinksFor("operations", accountant).map((l) => l.key)).toContain("plateSets");
  });
});
