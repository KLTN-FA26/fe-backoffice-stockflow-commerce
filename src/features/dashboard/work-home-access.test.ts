/**
 * Vòng kiểm 3 (P1, P2): link "Mở nhanh" và hàng việc chỉ hiện khi người xem mở được trang đích (VIEW_PAGE của trang +
 * quyền đọc), và Điều phối sản xuất thấy các hàng "Việc mẫu in" với đúng quyền seed BE.
 */
import { describe, expect, it } from "vitest";

import { PRODUCTION_ORDER_PERMISSIONS } from "@/constants/permissions";
import { BE_ROLE_SEED_GRANTS } from "@/lib/api/mock-role-seed-grants";

import { placedWorkRows, quickLinksFor } from "./work-home-rows";

import type { PermissionCode } from "@/lib/auth";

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

  it("Quản lý kinh doanh (seed BE) → mọi link 'Mở nhanh' của hồ sơ đều mở được", () => {
    const can = holder(BE_ROLE_SEED_GRANTS.SALES_MANAGER);
    for (const link of quickLinksFor("sales-lead", can))
      expect(link.permissions.every(can)).toBe(true);
    expect(quickLinksFor("sales-lead", can).length).toBeGreaterThan(0);
  });
});
