import { describe, expect, it } from "vitest";

import { adminCancelFormSchema, creditRejectionFormSchema } from "./form-schemas";

describe("form schemas → Input schemas (pipe)", () => {
  it("huỷ: chuỗi rỗng → bỏ field; % nhập chuỗi → số", () => {
    expect(
      adminCancelFormSchema.parse({ reasonCode: "OUT_OF_STOCK", note: "  ", retainedPercent: "" }),
    ).toEqual({ reasonCode: "OUT_OF_STOCK" });
    expect(
      adminCancelFormSchema.parse({
        reasonCode: "CUSTOMER_REQUEST",
        note: "x",
        // 0% không phải phí — % > 0 cần bên chịu phí (HOP-DONG-API-2 §C7), form huỷ không có ô đó
        retainedPercent: "0",
      }),
    ).toEqual({ reasonCode: "CUSTOMER_REQUEST", note: "x", retainedPercent: 0 });
  });

  it("huỷ: chưa chọn lý do / OTHER thiếu ghi chú → lỗi đúng field", () => {
    const missing = adminCancelFormSchema.safeParse({
      reasonCode: "",
      note: "",
      retainedPercent: "",
    });
    expect(missing.error?.issues[0]?.path).toEqual(["reasonCode"]);
    const other = adminCancelFormSchema.safeParse({
      reasonCode: "OTHER",
      note: "",
      retainedPercent: "",
    });
    expect(other.error?.issues[0]?.path).toEqual(["note"]);
  });

  it("từ chối: ghi chú trống → lỗi ở note", () => {
    const empty = creditRejectionFormSchema.safeParse({ note: " " });
    expect(empty.error?.issues[0]?.path).toEqual(["note"]);
  });
});
