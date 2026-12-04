import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/error";

import { receiptErrorMessage } from "./errors";

describe("receiving refusal uses backend localization", () => {
  it.each([
    "Đơn sản xuất chưa gửi cho đơn vị sản xuất.",
    "Đơn sản xuất đã nhận đủ hàng.",
    "Điều phối sản xuất tải vòng mẫu 1 lên để khách duyệt.",
  ])("keeps the exact BE message: %s", (message) => {
    expect(receiptErrorMessage(new ApiError(409, "PRODUCTION_ORDER_NOT_RECEIVABLE", message))).toBe(
      message,
    );
  });
});
