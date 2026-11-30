import { describe, expect, it } from "vitest";

import { adminCancelFormSchema, creditRejectionFormSchema } from "./form-schemas";

describe("form schemas → Input schemas (pipe)", () => {
  it("huỷ: chuỗi rỗng → bỏ field; ghi chú được trim", () => {
    expect(adminCancelFormSchema.parse({ reasonCode: "OUT_OF_STOCK", note: "  " })).toEqual({
      reasonCode: "OUT_OF_STOCK",
    });
    expect(adminCancelFormSchema.parse({ reasonCode: "CUSTOMER_REQUEST", note: " x " })).toEqual({
      reasonCode: "CUSTOMER_REQUEST",
      note: "x",
    });
  });

  it("huỷ: chưa chọn lý do / OTHER thiếu ghi chú → lỗi đúng field", () => {
    const missing = adminCancelFormSchema.safeParse({ reasonCode: "", note: "" });
    expect(missing.error?.issues[0]?.path).toEqual(["reasonCode"]);
    const other = adminCancelFormSchema.safeParse({ reasonCode: "OTHER", note: "" });
    expect(other.error?.issues[0]?.path).toEqual(["note"]);
  });

  it("từ chối: ghi chú trống → lỗi ở note", () => {
    const empty = creditRejectionFormSchema.safeParse({ note: " " });
    expect(empty.error?.issues[0]?.path).toEqual(["note"]);
  });
});
