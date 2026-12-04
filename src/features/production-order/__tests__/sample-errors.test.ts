/**
 * Sample round refusals (BE `ErrorCode.SAMPLE_ROUND_LINE_NOT_FOUND` 404, `SAMPLE_ROUND_ANSWERED`): a Vietnamese
 * sentence, and a SKU gone from the round counts as stale data — the rounds reload.
 */
import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/error";

import { isStaleProductionOrderError, productionOrderErrorMessage } from "../errors";

describe("lỗi vòng mẫu in", () => {
  it("SAMPLE_ROUND_LINE_NOT_FOUND → câu tiếng Việt, là dữ liệu cũ (tải lại)", () => {
    const error = new ApiError(
      404,
      "SAMPLE_ROUND_LINE_NOT_FOUND",
      "This SKU is not in the print sample round",
    );
    expect(productionOrderErrorMessage(error)).toBe(
      "SKU này không còn trong vòng mẫu in — đã tải lại vòng mẫu.",
    );
    expect(isStaleProductionOrderError(error)).toBe(true);
  });

  it("SAMPLE_ROUND_ANSWERED → khách đã trả lời SKU / vòng, không thêm ảnh", () => {
    expect(productionOrderErrorMessage(new ApiError(409, "SAMPLE_ROUND_ANSWERED", "x"))).toBe(
      "Khách đã trả lời SKU / vòng này — không thêm ảnh được nữa.",
    );
  });
});
