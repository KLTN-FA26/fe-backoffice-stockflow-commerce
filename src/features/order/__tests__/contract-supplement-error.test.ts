/** Pricing round 2 item 7: signing while a supplementary quote is open reads as the next step, not the BE sentence. */
import { describe, expect, it } from "vitest";

import { contractErrorMessage } from "../sales-contract-mutations";
import { ApiError } from "@/lib/api/error";

describe("Hợp đồng — báo giá bổ sung đang soạn", () => {
  it("409 CONTRACT_SUPPLEMENT_IN_PREPARATION → câu tiếng Việt", () => {
    expect(
      contractErrorMessage(
        new ApiError(409, "CONTRACT_SUPPLEMENT_IN_PREPARATION", "Supplement in preparation"),
      ),
    ).toMatch(/^Đơn đang có báo giá bổ sung chưa xong/);
  });
});
