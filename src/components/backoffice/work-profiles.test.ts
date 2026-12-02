import { describe, expect, it } from "vitest";

import { WORK_PROFILE_MARKERS, matchingWorkProfiles, resolveWorkProfile } from "./work-profiles";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const holding =
  (...codes: PermissionCode[]) =>
  (code: PermissionCode) =>
    codes.includes(code);

describe("chọn hồ sơ công việc theo quyền đặc trưng (HOP-DONG-API-1 §E1)", () => {
  it("quyền đặc trưng là mã quyền, không phải tên vai trò", () => {
    expect(WORK_PROFILE_MARKERS).toEqual({
      sales: "sales-quotes:CREATE",
      "sales-lead": "sales-quote-price-approvals:APPROVE",
      finance: "payment-receipts:CREATE",
      warehouse: "reporting-warehouse-floor:VIEW_PAGE",
    });
  });

  it("đúng một hồ sơ khớp → dùng hồ sơ đó", () => {
    const matching = matchingWorkProfiles(holding("sales-quotes:CREATE"));
    expect(matching).toEqual(["sales"]);
    expect(resolveWorkProfile(matching)).toBe("sales");
  });

  it("chỉ giữ quyền xem sàn kho → hồ sơ Kho", () => {
    const matching = matchingWorkProfiles(holding("reporting-warehouse-floor:VIEW_PAGE"));
    expect(matching).toEqual(["warehouse"]);
    expect(resolveWorkProfile(matching)).toBe("warehouse");
  });

  it("không khớp hồ sơ nào → Tất cả chức năng", () => {
    expect(resolveWorkProfile(matchingWorkProfiles(holding("warehouse-warehouses:READ")))).toBe(
      "all",
    );
  });

  it("khớp nhiều hồ sơ (vd quản trị) → luôn Tất cả chức năng, không có ô chọn bố cục", () => {
    const matching = matchingWorkProfiles(
      holding(
        "sales-quotes:CREATE",
        "payment-receipts:CREATE",
        "reporting-warehouse-floor:VIEW_PAGE",
      ),
    );
    expect(matching).toEqual(["sales", "finance", "warehouse"]);
    expect(resolveWorkProfile(matching)).toBe("all");
  });
});
