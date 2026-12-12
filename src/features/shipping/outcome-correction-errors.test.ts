import { describe, expect, it } from "vitest";

import { OUTCOME_CORRECTION_DETAIL_MESSAGES as D, SHIPPING_ERROR_MESSAGES } from "@/constants";
import { OUTCOME_CORRECTION_ERROR_MESSAGES as E } from "@/constants/labels-shipping-outcome-correction";
import { ApiError } from "@/lib/api/error";

import { outcomeCorrectionErrorMessage } from "./outcome-correction-errors";

const apiError = (code: string, status = 409, details?: Record<string, unknown>) =>
  new ApiError(status, code, code, undefined, undefined, undefined, undefined, details);
const labels = new Map([
  ["p1", "PKG-1"],
  ["p2", "PKG-2"],
]);
const labelOf = (id: string) => labels.get(id);

describe("outcomeCorrectionErrorMessage (hợp đồng P6 §Lỗi)", () => {
  it("mỗi mã lỗi mới của P6 có câu tiếng Việt (nằm trong bảng lỗi chung của module)", () => {
    for (const code of Object.keys(E) as (keyof typeof E)[]) {
      expect(outcomeCorrectionErrorMessage(apiError(code))).toBe(E[code]);
      expect(SHIPPING_ERROR_MESSAGES[code]).toBe(E[code]);
    }
  });

  it("RETURNED_CARTON nêu mã thùng đã nhập Hàng hoàn; id lạ bị bỏ (không hiện UUID)", () => {
    const error = apiError("DELIVERY_CORRECTION_RETURNED_CARTON", 409, {
      packageIds: ["p2", "uuid-la"],
    });
    expect(outcomeCorrectionErrorMessage(error, labelOf)).toBe(
      `${E.DELIVERY_CORRECTION_RETURNED_CARTON} ${D.returnedCartons("PKG-2")}`,
    );
    expect(outcomeCorrectionErrorMessage(apiError("DELIVERY_CORRECTION_RETURNED_CARTON"))).toBe(
      E.DELIVERY_CORRECTION_RETURNED_CARTON,
    );
  });

  it("lỗi chung với nhập thay (P5) giữ cách nêu mã thùng: DELIVERY_INCIDENT_REQUIRED, OPTIMISTIC_LOCK", () => {
    const incident = apiError("DELIVERY_INCIDENT_REQUIRED", 400, { packageIds: ["p1"] });
    expect(outcomeCorrectionErrorMessage(incident, labelOf)).toContain("PKG-1");
    expect(outcomeCorrectionErrorMessage(apiError("OPTIMISTIC_LOCK"))).toBe(
      SHIPPING_ERROR_MESSAGES.OPTIMISTIC_LOCK,
    );
    expect(outcomeCorrectionErrorMessage(new Error("network"))).toBe(
      SHIPPING_ERROR_MESSAGES.generic,
    );
  });
});
