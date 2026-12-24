import { describe, expect, it } from "vitest";

import { platePriceActions, platePriceRowActions } from "../lifecycle";
import { platePriceListDto } from "../schemas";
import { beingPriced, freeProductTypes, platePriceName, platePriceRows } from "../selectors";
import { CUP_PP, priceList } from "./fixtures";

const list = platePriceListDto.parse(priceList);
const [general, own, unpriced] = platePriceRows(list);

describe("dòng của bảng giá khuôn", () => {
  it("mỗi cách in một dòng, thêm một dòng cho mỗi loại sản phẩm có giá riêng", () => {
    expect(platePriceRows(list).map((row) => [platePriceName(row), row.unitPrice])).toEqual([
      ["In flexo", 500000],
      ["In flexo · Ly nhựa PET", 600000],
      ["In offset khô", null],
    ]);
  });

  it("còn loại nào chưa có giá riêng", () => {
    expect(freeProductTypes(list, "FLEXO").map((type) => type.id)).toEqual([CUP_PP]);
    expect(freeProductTypes(list, "DRY_OFFSET")).toHaveLength(2);
  });

  it("thao tác theo quyền và theo dòng", () => {
    if (!general || !own || !unpriced) throw new Error("rows missing");
    expect(platePriceRowActions(general, false, true)).toEqual([]);
    expect(platePriceRowActions(general, true, true)).toEqual(["edit", "addType", "remove"]);
    expect(platePriceRowActions(general, true, false)).toEqual(["edit", "remove"]);
    expect(platePriceRowActions(own, true, true)).toEqual(["edit", "remove"]);
    expect(platePriceRowActions(unpriced, true, true)).toEqual(["set", "addType"]);
    // UPDATE without READ opens nothing
    expect(platePriceActions((code) => code.endsWith(":UPDATE"))).toEqual({
      read: false,
      edit: false,
    });
  });

  it("đọc lại chỉ khi cách in đã có giá mà vẫn còn bộ chờ", () => {
    expect(beingPriced(list)).toBe(false);
    const methods = list.methods.map((method) => ({ ...method, waitingSets: 1 }));
    expect(beingPriced({ ...list, methods })).toBe(true);
  });
});
