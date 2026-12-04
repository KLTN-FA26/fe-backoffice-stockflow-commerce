import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/error";

import { amendmentErrorFallback, supplementRefusal } from "./quote-supplement";

describe("supplementRefusal (mirror of BE SupplementRules.refusal)", () => {
  it.each([
    [{ orderStatus: "DRAFT" }, null],
    [{ orderStatus: "Pending Contract", contractStatus: "SENT" }, null],
    [{ orderStatus: "Draft", contractStatus: null }, null],
    [{ orderStatus: "Draft", contractStatus: "CANCELLED" }, null],
    [{ orderStatus: "CANCELLED", contractStatus: "SIGNED" }, "ORDER_CANCELLED"],
    [
      { orderStatus: "Pending Contract", contractStatus: "CUSTOMER_SIGNED" },
      "CONTRACT_CUSTOMER_SIGNED",
    ],
    [{ orderStatus: "Confirmed", contractStatus: "SIGNED" }, "CONTRACT_SIGNED"],
    [{ orderStatus: "Pending Payment" }, "ORDER_NOT_DRAFT"],
  ] as const)("%o → %s", (input, expected) => {
    expect(supplementRefusal(input)).toBe(expected);
  });
});

describe("amendmentErrorFallback", () => {
  const apiError = (code: string, reason?: string) =>
    new ApiError(
      409,
      code,
      "",
      undefined,
      undefined,
      undefined,
      undefined,
      reason ? { reason } : undefined,
    );

  it.each([
    [
      apiError("QUOTE_SUPPLEMENT_NOT_ALLOWED", "ORDER_NOT_DRAFT"),
      "Đơn đã qua bước hợp đồng: không sửa bằng báo giá bổ sung được nữa.",
    ],
    [
      apiError("QUOTE_MERGE_TARGET_INVALID", "ORDER_NOT_DRAFT"),
      "Đơn đã qua bước hợp đồng: không nhận thêm sản phẩm.",
    ],
    [
      apiError("QUOTE_SUPPLEMENT_NOT_ALLOWED", "SOMETHING_NEW"),
      "Đơn không còn sửa được bằng báo giá bổ sung",
    ],
    [apiError("CONTRACT_SUPPLEMENT_OPEN"), "Đơn đang có báo giá bổ sung chưa xong: xử lý trước"],
    [apiError("ORDER_NOT_FOUND"), undefined],
    [new Error("boom"), undefined],
  ])("%s → %s", (error, expected) => {
    expect(amendmentErrorFallback(error)).toBe(expected);
  });
});
