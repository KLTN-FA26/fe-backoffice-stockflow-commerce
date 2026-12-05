import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/error";

import { quoteErrorMessage } from "./errors";
import { purchasabilityReason } from "./purchasability";

// Docs 01 BR-04 / §5.1 (chốt lại 2026-12-04, vòng đời mới): BE `Purchasability` trả 4 mã lý do.
describe("purchasabilityReason — lý do SKU của dòng không bán được (01 BR-04)", () => {
  it("bán được hoặc dòng cũ chưa có giá trị → không có lý do", () => {
    expect(purchasabilityReason("PURCHASABLE")).toBeNull();
    expect(purchasabilityReason(null)).toBeNull();
    expect(purchasabilityReason(undefined)).toBeNull();
  });

  it.each([
    ["PRODUCT_NOT_PUBLISHED", "Sản phẩm chưa xuất bản hoặc đã ngừng xuất bản"],
    ["PRODUCT_DISCONTINUED", "Sản phẩm đã ngừng kinh doanh"],
    ["VARIANT_NOT_PUBLISHED", "Quy cách (gốc) chưa xuất bản"],
    ["SKU_NOT_ACTIVE", "SKU đang bị khoá hoặc đã ngừng"],
  ])("%s → %s", (code, reason) => {
    expect(purchasabilityReason(code)).toBe(reason);
  });

  it("mã cũ đã bỏ (SOURCE_VARIANT_NOT_ACTIVE) → câu chung", () => {
    expect(purchasabilityReason("SOURCE_VARIANT_NOT_ACTIVE")).toBe("SKU không còn bán được");
  });

  it("mã BE mới mà FE chưa biết → câu chung, vẫn báo", () => {
    expect(purchasabilityReason("SOMETHING_NEW")).toBe("SKU không còn bán được");
  });
});

describe("quoteErrorMessage — SKU_NOT_SELLABLE nói lý do từng dòng", () => {
  it("nối lý do từ `fieldErrors[].code`; quy cách gốc chưa xuất bản thì nói cách gỡ", () => {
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
          code: "VARIANT_NOT_PUBLISHED",
          message: "SKU LY-12OZ-XANH ở dòng 1 không còn bán.",
        },
      ],
    );
    expect(quoteErrorMessage(error)).toBe(
      "Báo giá BG-1 có SKU không còn bán (LY-12OZ-XANH): đổi sang SKU còn bán rồi gửi lại báo giá. " +
        "SKU LY-12OZ-XANH ở dòng 1 không còn bán: Quy cách (gốc) chưa xuất bản. " +
        "Quy cách gốc được xuất bản lại thì SKU riêng bán lại được.",
    );
  });

  it("không có lý do theo dòng → giữ nguyên câu của BE", () => {
    const error = new ApiError(409, "SKU_NOT_SELLABLE", "SKU không còn hoạt động.");
    expect(quoteErrorMessage(error)).toBe("SKU không còn hoạt động.");
  });
});
