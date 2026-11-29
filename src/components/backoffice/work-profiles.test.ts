import { afterEach, describe, expect, it } from "vitest";

import {
  WORK_PROFILE_MARKERS,
  matchingWorkProfiles,
  readStoredWorkProfile,
  resolveWorkProfile,
  storeWorkProfile,
  workProfileStorageKey,
} from "./work-profiles";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const holding =
  (...codes: PermissionCode[]) =>
  (code: PermissionCode) =>
    codes.includes(code);

describe("chọn hồ sơ công việc theo quyền đặc trưng (HOP-DONG-API-1 §E1)", () => {
  afterEach(() => window.localStorage.clear());

  it("quyền đặc trưng là mã quyền, không phải tên vai trò", () => {
    expect(WORK_PROFILE_MARKERS).toEqual({
      sales: "sales-quotes:CREATE",
      "sales-lead": "sales-quote-price-approvals:APPROVE",
      finance: "payment-receipts:CREATE",
    });
  });

  it("đúng một hồ sơ khớp → dùng hồ sơ đó, bỏ qua lựa chọn đã lưu", () => {
    const matching = matchingWorkProfiles(holding("sales-quotes:CREATE"));
    expect(matching).toEqual(["sales"]);
    expect(resolveWorkProfile(matching, "all")).toBe("sales");
  });

  it("không khớp hồ sơ nào → Tất cả chức năng", () => {
    expect(
      resolveWorkProfile(matchingWorkProfiles(holding("warehouse-warehouses:READ")), null),
    ).toBe("all");
  });

  it("khớp nhiều hồ sơ → mặc định Tất cả, theo lựa chọn đã lưu nếu còn hợp lệ", () => {
    const matching = matchingWorkProfiles(
      holding("sales-quotes:CREATE", "payment-receipts:CREATE"),
    );
    expect(matching).toEqual(["sales", "finance"]);
    expect(resolveWorkProfile(matching, null)).toBe("all");
    expect(resolveWorkProfile(matching, "finance")).toBe("finance");
    expect(resolveWorkProfile(matching, "sales-lead")).toBe("all");
  });

  it("lưu theo người dùng; giá trị lạ trong bộ nhớ → về mặc định", () => {
    storeWorkProfile("u-1", "finance");
    expect(window.localStorage.getItem(workProfileStorageKey("u-1"))).toBe("finance");
    expect(workProfileStorageKey("u-1")).toBe("stockflow.work-profile:u-1");
    expect(readStoredWorkProfile("u-1")).toBe("finance");
    expect(readStoredWorkProfile("u-2")).toBeNull();
    window.localStorage.setItem(workProfileStorageKey("u-1"), "ACCOUNTANT-ish");
    expect(readStoredWorkProfile("u-1")).toBeNull();
  });
});
