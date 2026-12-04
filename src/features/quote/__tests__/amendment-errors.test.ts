/**
 * Pricing round 2 item 7: the merge / supplement refusals read in Vietnamese with the next step. The BE's own sentence
 * wins when it sends one; the FE sentence stands in when it does not (message = code).
 */
import { describe, expect, it } from "vitest";

import { quoteErrorMessage } from "../errors";
import { ApiError } from "@/lib/api/error";

const refusal = (code: string, details?: Record<string, unknown>, message = code) =>
  new ApiError(409, code, message, undefined, undefined, undefined, undefined, details);

describe("Lỗi gộp yêu cầu / báo giá bổ sung", () => {
  it("QUOTE_MERGE_ASK_PENDING nêu số yêu cầu gộp đang chờ (details.pendingMergeAsks)", () => {
    const message = quoteErrorMessage(refusal("QUOTE_MERGE_ASK_PENDING", { pendingMergeAsks: 2 }));
    expect(message).toMatch(/\(2 yêu cầu gộp đang chờ\)\.$/);
    expect(message).not.toContain("QUOTE_MERGE_ASK_PENDING");
    const fromBe = refusal(
      "QUOTE_MERGE_ASK_PENDING",
      { pendingMergeAsks: 1 },
      "Còn yêu cầu gộp chưa trả lời.",
    );
    expect(quoteErrorMessage(fromBe)).toBe(
      "Còn yêu cầu gộp chưa trả lời (1 yêu cầu gộp đang chờ).",
    );
  });

  it("QUOTE_MERGE_ASK_PENDING không có số → không thêm ngoặc", () => {
    expect(quoteErrorMessage(refusal("QUOTE_MERGE_ASK_PENDING"))).not.toMatch(
      /yêu cầu gộp đang chờ\)/,
    );
  });

  it("CONTRACT_SUPPLEMENT_IN_PREPARATION → câu tiếng Việt có bước tiếp theo", () => {
    expect(quoteErrorMessage(refusal("CONTRACT_SUPPLEMENT_IN_PREPARATION"))).toMatch(
      /^Đơn đang có báo giá bổ sung chưa xong: gửi báo giá bổ sung/,
    );
  });
});
