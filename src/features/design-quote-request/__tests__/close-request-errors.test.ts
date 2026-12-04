/** Pricing round 2 item 7: closing a request whose merge is still asked says what to do instead. */
import { describe, expect, it } from "vitest";

import { closeRequestErrorMessage } from "../mutations";
import { ApiError } from "@/lib/api/error";

describe("Đóng yêu cầu báo giá thất bại", () => {
  it("409 QUOTE_REQUEST_MERGE_PENDING → trả lời yêu cầu gộp trước", () => {
    expect(
      closeRequestErrorMessage(
        new ApiError(409, "QUOTE_REQUEST_MERGE_PENDING", "Request has a pending merge"),
      ),
    ).toMatch(/đang chờ gộp vào báo giá: thêm vào báo giá hoặc từ chối gộp/);
  });

  it("lỗi không phải ApiError → câu chung", () => {
    expect(closeRequestErrorMessage(new Error("network"))).toBe(
      "Không đóng được yêu cầu. Thử lại.",
    );
  });
});
