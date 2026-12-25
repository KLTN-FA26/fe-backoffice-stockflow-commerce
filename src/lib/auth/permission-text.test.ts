import { describe, expect, it } from "vitest";

import {
  describePermission,
  permissionActionName,
  permissionGroupName,
  permissionResourceName,
} from "./permission-text";

describe("describePermission (trang 403 nói cần quyền gì)", () => {
  it("resource quen + hành động → tiếng Việt", () => {
    expect(describePermission("production-orders:VIEW_PAGE")).toBe("Đơn sản xuất — mở trang");
    expect(describePermission("sales-quote-price-approvals:APPROVE")).toBe(
      "Duyệt giá báo giá — duyệt",
    );
  });
  it("resource lạ giữ mã gốc để quản trị tra ở trang Phân quyền", () => {
    expect(describePermission("resource-moi:READ")).toBe("resource-moi — xem");
    expect(describePermission("constructor:READ")).toBe("constructor — xem");
  });
});

describe("tên quyền ở trang Phân quyền", () => {
  it("nhóm, đối tượng và hành động có tên tiếng Việt", () => {
    expect(permissionGroupName("Procurement")).toBe("Nhập kho");
    expect(permissionResourceName("identity-rbac", "Permission matrix")).toBe("Phân quyền");
    expect(permissionActionName("VIEW_PAGE", "Open page")).toBe("Mở trang");
    expect(permissionActionName("EXPORT", "Export")).toBe("Xuất file");
  });
  it("mã BE mới thêm giữ tên BE gửi", () => {
    expect(permissionGroupName("New group")).toBe("New group");
    expect(permissionResourceName("resource-moi", "New resource")).toBe("New resource");
    expect(permissionActionName("ARCHIVE", "Archive")).toBe("Archive");
  });
});
