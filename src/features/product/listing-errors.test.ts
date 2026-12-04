import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/error";

import { listingErrorMessage } from "./listing-errors";

describe("listingErrorMessage — lỗi cửa hàng của quy cách bằng tiếng Việt", () => {
  it("BR-19: a variant with no published image of its own says so in Vietnamese, not the BE's English", () => {
    const error = new ApiError(
      409,
      "PRODUCT_GALLERY_REQUIRED",
      "The variant needs a published image of its own to go on the storefront",
    );
    const message = listingErrorMessage(error);
    expect(message).toContain("chưa có ảnh nào được xuất bản");
    expect(message).not.toContain("variant");
  });
});
