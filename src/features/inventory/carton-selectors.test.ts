import { describe, expect, it } from "vitest";

import {
  cartonLocationHref,
  isOpenTaskType,
  lpnOfStockRows,
  openTaskHref,
} from "./carton-selectors";

const ID = "0e380000-0000-4000-8000-000000000003";

describe("openTaskHref — việc đang làm trên thùng (docs 20 BR-10) mở trong tab Kho", () => {
  it.each([
    ["PUTAWAY", `/admin/warehouse-map/HCM/putaway/${ID}`],
    ["PICK", `/admin/warehouse-map/HCM/picking/${ID}`],
    // BE gửi id của task lấy hàng cho kiểm thùng — trạm kiểm thùng mở theo đúng id đó
    ["CARTON_CHECK", `/admin/warehouse-map/HCM/packing/${ID}`],
    ["CYCLE_COUNT", `/admin/warehouse-map/HCM/cycle-counts/${ID}`],
  ])("%s → %s", (type, href) => {
    expect(openTaskHref({ type, id: ID }, "HCM")).toBe(href);
  });

  it("loại việc lạ hoặc thiếu mã kho → không có link (chỉ hiện nhãn)", () => {
    expect(openTaskHref({ type: "NEW_TASK", id: ID }, "HCM")).toBeNull();
    expect(openTaskHref({ type: "PICK", id: ID }, null)).toBeNull();
  });

  it("isOpenTaskType chỉ nhận loại BE khai báo", () => {
    expect(isOpenTaskType("CYCLE_COUNT")).toBe(true);
    expect(isOpenTaskType("NEW_TASK")).toBe(false);
  });
});

describe("cartonLocationHref — vị trí của thùng trên Danh sách vị trí", () => {
  it("mở danh sách vị trí của kho, lọc sẵn đúng mã", () => {
    expect(cartonLocationHref("HCM", "HCM-A01-2-B")).toBe(
      "/admin/warehouse-map/HCM/locations?code=HCM-A01-2-B",
    );
  });

  it("thiếu kho hoặc vị trí → null", () => {
    expect(cartonLocationHref(null, "HCM-A01-2-B")).toBeNull();
    expect(cartonLocationHref("HCM", null)).toBeNull();
  });
});

describe("lpnOfStockRows — mỗi dòng tồn (một thùng, ADR-0011) một LPN", () => {
  const AT = "2026-10-03T02:00:00Z";
  const row = (
    id: string,
    over: Partial<{ locationCode: string; status: string; onHand: number }> = {},
  ) => ({
    stockItemId: id,
    locationCode: "BDG-QC01",
    lotNumber: "PRD-1",
    status: "QUARANTINE",
    receivedAt: AT,
    onHand: 300,
    ...over,
  });
  const carton = (
    lpn: string,
    over: Partial<{ locationCode: string; sku: string; stockStatuses: string[] }> = {},
  ) => ({
    lpn,
    sku: "HOPM-BBH",
    locationCode: "BDG-QC01",
    lotNumber: "PRD-1",
    stockStatuses: ["QUARANTINE"],
    receivedAt: AT,
    onHand: 300,
    ...over,
  });

  it("ba dòng giống nhau cùng vị trí + lô → ba LPN khác nhau, không lặp", () => {
    const map = lpnOfStockRows(
      [row("r1"), row("r2"), row("r3")],
      [carton("L1"), carton("L2"), carton("L3")],
      "HOPM-BBH",
    );
    expect([map.get("r1"), map.get("r2"), map.get("r3")]).toEqual(["L1", "L2", "L3"]);
  });

  it("ghép theo vị trí và trạng thái tồn; bỏ thùng SKU khác; thiếu thùng → dòng không có LPN", () => {
    const map = lpnOfStockRows(
      [row("r1"), row("r2", { locationCode: "BDG-A01-1-A", status: "AVAILABLE" }), row("r3")],
      [
        carton("L9", { sku: "HOPM-NUD" }),
        carton("LA", { locationCode: "BDG-A01-1-A", stockStatuses: ["AVAILABLE"] }),
        carton("L1"),
      ],
      "hopm-bbh",
    );
    expect(map.get("r1")).toBe("L1");
    expect(map.get("r2")).toBe("LA");
    expect(map.has("r3")).toBe(false);
  });
});
