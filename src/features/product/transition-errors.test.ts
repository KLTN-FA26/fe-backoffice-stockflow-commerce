import { describe, expect, it } from "vitest";

import { PRODUCT_ERROR_MESSAGES } from "@/constants";
import { ApiError } from "@/lib/api";

import { isStaleProductError, productTransitionErrorMessage } from "./transition-errors";

describe("product transition errors", () => {
  // Docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới): xuất bản sản phẩm cần danh mục, thương hiệu, nhóm thuế — ảnh là
  // điều kiện của từng quy cách (variant-errors), không của sản phẩm.
  it.each([
    ["PRODUCT_CATEGORY_REQUIRED", /danh mục đang dùng/],
    ["PRODUCT_BRAND_REQUIRED", /Thương hiệu/],
    ["PRODUCT_DETAILS_REQUIRED", /Nhóm thuế/],
  ])("%s maps by code whatever the server text", (code, expected) => {
    expect(productTransitionErrorMessage(new ApiError(409, code, "reworded tomorrow"))).toMatch(
      expected,
    );
  });

  it("a generic CONFLICT with the old English sentence gets no special treatment", () => {
    const old = "Approve a non-empty product gallery before publishing the product";
    expect(productTransitionErrorMessage(new ApiError(409, "CONFLICT", old))).toBe(old);
    expect(productTransitionErrorMessage(new ApiError(409, "CONFLICT", "Another conflict"))).toBe(
      "Another conflict",
    );
  });

  it("unknown codes fall back to the server text, then to the generic sentence", () => {
    expect(productTransitionErrorMessage(new ApiError(409, "SOME_NEW_CODE", "Server detail"))).toBe(
      "Server detail",
    );
    expect(productTransitionErrorMessage(new ApiError(500, "INTERNAL_ERROR", ""))).toBe(
      "Không thể cập nhật trạng thái sản phẩm.",
    );
  });

  it("uses the stable backend code for a stale status", () => {
    expect(
      productTransitionErrorMessage(
        new ApiError(409, "INVALID_PRODUCT_STATUS_TRANSITION", "translated server message"),
      ),
    ).toContain("Trạng thái sản phẩm");
  });

  it.each(["FORBIDDEN", "ACCESS_DENIED", "OUT_OF_DATA_SCOPE"])(
    "%s stays a permission message",
    (code) => {
      expect(productTransitionErrorMessage(new ApiError(403, code, "Forbidden"))).toBe(
        "Bạn không có quyền thực hiện thao tác này.",
      );
    },
  );

  it("VALIDATION_FAILED distinguishes a missing unpublish / discontinue reason via fieldErrors", () => {
    expect(
      productTransitionErrorMessage(
        new ApiError(400, "VALIDATION_FAILED", "x", { reason: "must not be blank" }),
      ),
    ).toBe("Vui lòng nhập lý do (tối đa 500 ký tự).");
    expect(productTransitionErrorMessage(new ApiError(400, "VALIDATION_FAILED", "x"))).toBe(
      "Dữ liệu chuyển trạng thái không hợp lệ.",
    );
  });

  // BE Product.publish (docs 01 §5.1, chốt lại 2026-12-04): danh mục → thương hiệu → nhóm thuế, mỗi lỗi kèm field.
  it.each([
    ["PRODUCT_BRAND_REQUIRED", PRODUCT_ERROR_MESSAGES.brandRequired],
    ["PRODUCT_CATEGORY_REQUIRED", PRODUCT_ERROR_MESSAGES.categoryRequired],
    ["PRODUCT_DETAILS_REQUIRED", PRODUCT_ERROR_MESSAGES.detailsRequired],
  ])("%s → câu tiếng Việt, không lộ câu tiếng Anh của BE", (code, message) => {
    expect(productTransitionErrorMessage(new ApiError(409, code, "English server text"))).toBe(
      message,
    );
  });

  it("PRODUCT_BRAND_REQUIRED kèm fieldErrors[brandId] nêu đúng ô Thương hiệu", () => {
    const error = new ApiError(409, "PRODUCT_BRAND_REQUIRED", "x", {
      brandId: "A brand is required",
    });
    expect(productTransitionErrorMessage(error)).toMatch(/Thương hiệu/);
  });

  it("isStaleProductError: OPTIMISTIC_LOCK / INVALID_PRODUCT_STATUS_TRANSITION", () => {
    expect(isStaleProductError(new ApiError(409, "OPTIMISTIC_LOCK", "x"))).toBe(true);
    expect(isStaleProductError(new ApiError(409, "INVALID_PRODUCT_STATUS_TRANSITION", "x"))).toBe(
      true,
    );
    expect(isStaleProductError(new ApiError(409, "PRODUCT_GALLERY_REQUIRED", "x"))).toBe(false);
    expect(isStaleProductError(new ApiError(409, "PRODUCT_BRAND_REQUIRED", "x"))).toBe(false);
    expect(isStaleProductError(new Error("OPTIMISTIC_LOCK"))).toBe(false);
  });
});
