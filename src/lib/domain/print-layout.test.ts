import { describe, expect, it } from "vitest";

import { layoutName, printLayoutName } from "./print-layout";

const LAYOUTS = ["ONE_SIDE", "TWO_SIDES", "FULL_WRAP"];

describe("layoutName: theo hình dạng của loại sản phẩm in", () => {
  it("ly, túi nói theo số mặt; hộp nói rõ in mặt nào", () => {
    expect(layoutName("CUP", "ONE_SIDE")).toBe("Một mặt");
    expect(layoutName("BAG", "FULL_WRAP")).toBe("Quấn quanh thân");
    expect(LAYOUTS.map((layout) => layoutName("BOX", layout))).toEqual([
      "Mặt nắp",
      "Mặt nắp và mặt trước",
      "Cả sáu mặt",
    ]);
  });

  it("kiểu vùng in lạ hiện nguyên mã, không rõ hình dạng thì đọc như ly và túi", () => {
    expect(layoutName("BOX", "SPIRAL")).toBe("SPIRAL");
    expect(layoutName(null, "TWO_SIDES")).toBe("Hai mặt");
  });
});

describe("printLayoutName: theo loại model BE gửi kèm bản thiết kế", () => {
  it("hộp đọc như hộp, mọi loại khác và bản cũ không có loại model đọc như trước", () => {
    expect(LAYOUTS.map((layout) => printLayoutName(layout, "parametric-box"))).toEqual([
      "Mặt nắp",
      "Mặt nắp và mặt trước",
      "Cả sáu mặt",
    ]);
    expect(printLayoutName("FULL_WRAP", "parametric-cup")).toBe("Quấn quanh thân");
    expect(printLayoutName("ONE_SIDE", undefined)).toBe("Một mặt");
  });
});
