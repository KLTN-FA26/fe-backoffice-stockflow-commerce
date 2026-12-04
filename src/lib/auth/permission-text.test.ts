import { describe, expect, it } from "vitest";

import { describePermission } from "./permission-text";

describe("describePermission (trang 403 nói cần quyền gì)", () => {
  it("resource quen + hành động → tiếng Việt", () => {
    expect(describePermission("production-orders:VIEW_PAGE")).toBe("Đơn sản xuất — mở trang");
    expect(describePermission("sales-quote-price-approvals:APPROVE")).toBe(
      "Duyệt giá báo giá — duyệt",
    );
  });
  it("resource lạ giữ mã gốc để quản trị tra ở trang Phân quyền", () => {
    expect(describePermission("platform-audit-logs:READ")).toBe("platform-audit-logs — xem");
  });
});
