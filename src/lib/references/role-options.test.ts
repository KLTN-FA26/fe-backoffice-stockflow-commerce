import { describe, expect, it } from "vitest";

import { roleDisplayName, roleLabel, roleName } from "./role-options";

import type { RoleOption } from "./role-options";

const role = (code: string, name: string, system: boolean): RoleOption => ({
  code,
  name,
  system,
  holderCount: 0,
});

describe("roleName / roleLabel", () => {
  it("a system role reads in Vietnamese, a custom role keeps the name its author typed", () => {
    expect(roleName(role("ACCOUNTANT", "Accountant", true))).toBe("Kế toán");
    expect(roleName(role("ACCOUNTANT", "Kế toán ca đêm", false))).toBe("Kế toán ca đêm");
    expect(roleName(role("NEW_SYSTEM_ROLE", "New role", true))).toBe("New role");
  });

  it("finds the role by code, and reads the code itself when the list cannot be read", () => {
    const roles = [role("SHIFT_LEAD", "Tổ trưởng ca", false)];
    expect(roleLabel(roles, "SHIFT_LEAD")).toBe("Tổ trưởng ca");
    expect(roleLabel(undefined, "SALES_STAFF")).toBe("Nhân viên kinh doanh");
  });
});

describe("roleDisplayName", () => {
  it("maps BE seed role codes to Vietnamese names", () => {
    expect(roleDisplayName("SYSTEM_ADMIN")).toBe("Quản trị hệ thống");
    expect(roleDisplayName("WAREHOUSE_STAFF")).toBe("Nhân viên kho");
    expect(roleDisplayName("ACCOUNTANT")).toBe("Kế toán");
  });

  it("turns an unknown code into readable words instead of the raw enum", () => {
    expect(roleDisplayName("SHIFT_LEAD")).toBe("Shift lead");
  });

  it("keeps an empty code as-is", () => {
    expect(roleDisplayName("")).toBe("");
  });
});
