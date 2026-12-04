import { describe, expect, it } from "vitest";

import { formatItemSort, itemSortParam, parseItemSort, sortableColumns } from "./sort";

describe("sort danh sách tồn theo SKU (BE #556: property,direction)", () => {
  it("cột → chuỗi BE, không dùng tiền tố '-'; SKU tăng dần là mặc định → trống", () => {
    expect(formatItemSort("onHand", "desc")).toBe("onHand,desc");
    expect(formatItemSort("lastMovementAt", "desc")).toBe("lastMovementAt,desc");
    expect(formatItemSort("lots", "asc")).toBe("oldestLotReceivedAt,asc");
    expect(formatItemSort("sku", "asc")).toBe("");
    expect(formatItemSort("sku", "desc")).toBe("sku,desc");
    expect(formatItemSort("atp", "desc")).toBe("");
  });

  it("đọc chuỗi URL: khoá đầu, chiều mặc định asc; trường / chiều lạ → không sort", () => {
    expect(parseItemSort("onHand,desc;sku,asc", true)).toEqual({
      column: "onHand",
      direction: "desc",
    });
    expect(parseItemSort("available", true)).toEqual({ column: "available", direction: "asc" });
    expect(parseItemSort("atp,desc", true)).toBeNull();
    expect(parseItemSort("onHand,down", true)).toBeNull();
    expect(parseItemSort("-onHand", true)).toBeNull();
  });

  it("thiếu quyền đọc tồn → chỉ sort SKU; sort tồn trên URL bị bỏ để không 403", () => {
    expect(sortableColumns(false)).toEqual(["sku"]);
    expect(itemSortParam("onHand,desc", false)).toBeUndefined();
    expect(itemSortParam("sku,desc", false)).toBe("sku,desc");
    expect(itemSortParam("onHand,desc", true)).toBe("onHand,desc");
    expect(itemSortParam("", true)).toBeUndefined();
  });
});
