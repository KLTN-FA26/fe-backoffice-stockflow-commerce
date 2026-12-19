import { describe, expect, it } from "vitest";

import { ROUTE_CHANGE_NOT_ALLOWED_REASONS } from "@/constants/labels-pricing-request-form";
import { ApiError } from "@/lib/api/error";

import { pricingErrorMessage } from "../errors";

const refusal = (reason?: unknown) =>
  new ApiError(
    409,
    "ROUTE_CHANGE_NOT_ALLOWED",
    "Pricing request YCG-1 is AWAITING_ROUTE",
    undefined,
    undefined,
    undefined,
    undefined,
    reason === undefined ? undefined : { reason },
  );

describe("ROUTE_CHANGE_NOT_ALLOWED by details.reason (as the live BE answers)", () => {
  it.each(["NOT_COSTED", "ALREADY_OPEN", "NOTHING_CHANGES", "STATE"])(
    "%s has its own sentence",
    (reason) => {
      expect(pricingErrorMessage(refusal(reason))).toBe(ROUTE_CHANGE_NOT_ALLOWED_REASONS[reason]);
    },
  );

  it("an unknown or missing reason keeps the code's sentence, never the BE's English", () => {
    for (const error of [refusal("SOMETHING_NEW"), refusal()]) {
      expect(pricingErrorMessage(error)).toBe("Không đổi được phương án lúc này.");
    }
  });
});

describe("Chốt 19/12: a warehouse move asked while stock is held at the old warehouse", () => {
  it("the ask form says why, in Vietnamese", () => {
    const locked = new ApiError(
      409,
      "ORDER_SHIPPING_WAREHOUSE_LOCKED",
      "Order SO-1 holds stock at its shipping warehouse",
    );
    expect(pricingErrorMessage(locked)).toBe("Đơn đã giữ hàng ở kho cũ.");
  });
});
