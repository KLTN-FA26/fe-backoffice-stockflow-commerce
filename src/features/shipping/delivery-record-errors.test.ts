import { describe, expect, it } from "vitest";

import {
  DELIVERY_RECORD_DETAIL_MESSAGES as D,
  DELIVERY_RECORD_ERROR_MESSAGES as E,
  DELIVERY_RECORD_SETTLED_MESSAGE,
  SHIPPING_ERROR_MESSAGES,
} from "@/constants";
import { ApiError } from "@/lib/api/error";

import { deliveryRecordErrorMessage } from "./delivery-record-errors";

const apiError = (code: string, status = 400, details?: Record<string, unknown>) =>
  new ApiError(status, code, code, undefined, undefined, undefined, undefined, details);
const labels = new Map([
  ["p1", "PKG-1"],
  ["p2", "PKG-2"],
]);
const labelOf = (id: string) => labels.get(id);

describe("deliveryRecordErrorMessage (hợp đồng P5 §Lỗi)", () => {
  it("mỗi mã lỗi P5 có câu tiếng Việt", () => {
    for (const code of Object.keys(E) as (keyof typeof E)[]) {
      expect(deliveryRecordErrorMessage(apiError(code))).toBe(E[code]);
    }
  });

  it("SHIPMENT_ALREADY_SETTLED nói mỗi lô ghi một lần (không phải câu của mốc Đã tới nơi)", () => {
    expect(deliveryRecordErrorMessage(apiError("SHIPMENT_ALREADY_SETTLED", 409))).toBe(
      DELIVERY_RECORD_SETTLED_MESSAGE,
    );
  });

  it("thiếu / thừa thùng nêu mã thùng biết được, id lạ thì bỏ (không hiện UUID)", () => {
    const error = apiError("DELIVERY_CARTONS_INCOMPLETE", 400, {
      missingPackageIds: ["p1", "p2"],
      unknownPackageIds: ["zzz"],
    });
    expect(deliveryRecordErrorMessage(error, labelOf)).toBe(
      `${E.DELIVERY_CARTONS_INCOMPLETE} ${D.cartonsMissing("PKG-1, PKG-2")}`,
    );
  });

  it("thiếu sự cố nêu các thùng; details sai dạng → câu chung", () => {
    const error = apiError("DELIVERY_INCIDENT_REQUIRED", 400, { packageIds: ["p2"] });
    expect(deliveryRecordErrorMessage(error, labelOf)).toBe(
      `${E.DELIVERY_INCIDENT_REQUIRED} ${D.incidentFor("PKG-2")}`,
    );
    const odd = apiError("DELIVERY_INCIDENT_REQUIRED", 400, { packageIds: "p2" });
    expect(deliveryRecordErrorMessage(odd, labelOf)).toBe(E.DELIVERY_INCIDENT_REQUIRED);
  });

  it("mã khác dùng bảng chung; lỗi không phải ApiError → câu chung", () => {
    expect(deliveryRecordErrorMessage(apiError("OPTIMISTIC_LOCK", 409))).toBe(
      SHIPPING_ERROR_MESSAGES.OPTIMISTIC_LOCK,
    );
    expect(deliveryRecordErrorMessage(new Error("x"))).toBe(SHIPPING_ERROR_MESSAGES.generic);
  });
});
