import { describe, expect, it } from "vitest";

import { DESIGN_LIBRARY_STATUSES } from "@/constants";

import { ROLE_PERMISSIONS } from "@/test/api-screen";

import { LIBRARY_ITEM_TRANSITIONS, libraryActions, nextLibraryStatus } from "../lifecycle";

import type { TestRole } from "@/test/api-screen";

const actionsOf = (role: TestRole) => {
  const granted: readonly string[] = ROLE_PERMISSIONS[role];
  return libraryActions((code) => granted.includes(code));
};

describe("trạng thái mẫu (docs 12 §4.13)", () => {
  it("đang ẩn ↔ đang hiện, đủ mọi trạng thái", () => {
    expect(Object.keys(LIBRARY_ITEM_TRANSITIONS).sort()).toEqual([...DESIGN_LIBRARY_STATUSES]);
    expect(nextLibraryStatus("INACTIVE")).toBe("ACTIVE");
    expect(nextLibraryStatus("ACTIVE")).toBe("INACTIVE");
  });
});

describe("quyền theo vai trò", () => {
  it("Quản lý kinh doanh làm được mọi việc", () => {
    expect(actionsOf("SALES_MANAGER")).toEqual({
      read: true,
      create: true,
      update: true,
      remove: true,
    });
  });
  it.each(["SALES_STAFF", "PRODUCTION_COORDINATOR"] as const)("%s không có quyền nào", (role) => {
    expect(actionsOf(role)).toEqual({ read: false, create: false, update: false, remove: false });
  });
});
