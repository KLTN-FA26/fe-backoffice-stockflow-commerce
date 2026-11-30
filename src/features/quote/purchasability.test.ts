import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/error";

import { quoteErrorMessage } from "./errors";
import { purchasabilityReason } from "./purchasability";

describe("purchasabilityReason — lý do SKU của dòng không bán được (01 BR-04)", () => {
  it("bán được hoặc dòng cũ chưa có giá trị → không có lý do", () => {
    expect(purchasabilityReason("PURCHASABLE")).toBeNull();
    expect(purchasabilityReason(null)).toBeNull();
    expect(purchasabilityReason(undefined)).toBeNull();
  });

  it("quy cách gốc bị khoá (BE #492) tách khỏi SKU bị khoá", () => {
    expect(purchasabilityReason("SOURCE_VARIANT_NOT_ACTIVE")).toBe("Quy cách gốc đang bị khoá");
    expect(purchasabilityReason("VARIANT_NOT_ACTIVE")).toBe("SKU đang bị khoá hoặc đã ngừng");
  });

  it("mã BE mới mà FE chưa biết → câu chung, vẫn báo", () => {
    expect(purchasabilityReason("SOMETHING_NEW")).toBe("SKU không còn bán được");
  });
});

describe("quoteErrorMessage — SKU_NOT_SELLABLE nói lý do từng dòng", () => {
  it("nối lý do từ `fieldErrors[].code`; quy cách gốc bị khoá thì nói cách gỡ", () => {
    const error = new ApiError(
      409,
      "SKU_NOT_SELLABLE",
      "Báo giá BG-1 có SKU không còn bán (LY-12OZ-XANH): đổi sang SKU còn bán rồi gửi lại báo giá.",
      undefined,
      undefined,
      undefined,
      [
        {
          field: "lines[0].sku",
          code: "SOURCE_VARIANT_NOT_ACTIVE",
          message: "SKU LY-12OZ-XANH ở dòng 1 không còn bán.",
        },
      ],
    );
    expect(quoteErrorMessage(error)).toBe(
      "Báo giá BG-1 có SKU không còn bán (LY-12OZ-XANH): đổi sang SKU còn bán rồi gửi lại báo giá. " +
        "SKU LY-12OZ-XANH ở dòng 1 không còn bán: Quy cách gốc đang bị khoá. " +
        "Quy cách gốc được kích hoạt lại thì SKU riêng bán lại được.",
    );
  });

  it("không có lý do theo dòng → giữ nguyên câu của BE", () => {
    const error = new ApiError(409, "SKU_NOT_SELLABLE", "SKU không còn hoạt động.");
    expect(quoteErrorMessage(error)).toBe("SKU không còn hoạt động.");
  });
});
