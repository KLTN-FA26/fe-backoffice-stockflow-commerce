import { describe, expect, it } from "vitest";

import {
  activeIncidentPackageIds,
  cartonTally,
  needsCartons,
  needsIncident,
  shipmentByPackage,
  uncoveredIncidentPackages,
} from "./delivery-record-selectors";

describe("delivery-record-selectors (docs 09 §4.3, BR-52, BR-53)", () => {
  it("needsCartons: có ngoại lệ, hoặc thất bại vì khách từ chối cả lô", () => {
    expect(needsCartons("DELIVERED_WITH_EXCEPTIONS", undefined)).toBe(true);
    expect(needsCartons("FAILED", "REFUSED")).toBe(true);
    expect(needsCartons("FAILED", "CUSTOMER_ABSENT")).toBe(false);
    expect(needsCartons("DELIVERED", undefined)).toBe(false);
    expect(needsCartons(undefined, undefined)).toBe(false);
  });

  it("needsIncident: thùng thiếu, hoặc từ chối vì ướt / rách / móp; sai hàng thì không", () => {
    expect(needsIncident({ packageId: "a", outcome: "MISSING" })).toBe(true);
    for (const reason of ["WET", "TORN", "CRUSHED"]) {
      expect(needsIncident({ packageId: "a", outcome: "REFUSED", refusalReason: reason })).toBe(
        true,
      );
    }
    expect(needsIncident({ packageId: "a", outcome: "REFUSED", refusalReason: "WRONG_ITEM" })).toBe(
      false,
    );
    expect(needsIncident({ packageId: "a", outcome: "RECEIVED" })).toBe(false);
  });

  it("uncoveredIncidentPackages: trừ thùng trong sự cố nháp và sự cố đã có, giữ thứ tự thùng", () => {
    const cartons = [
      { packageId: "a", outcome: "MISSING" },
      { packageId: "b", outcome: "REFUSED", refusalReason: "TORN" },
      { packageId: "c", outcome: "MISSING" },
    ];
    expect(uncoveredIncidentPackages(cartons, [])).toEqual(["a", "b", "c"]);
    expect(uncoveredIncidentPackages(cartons, [{ packageIds: ["b"] }], ["c"])).toEqual(["a"]);
  });

  it("activeIncidentPackageIds bỏ sự cố đã huỷ; cartonTally đếm theo kết quả", () => {
    expect(
      activeIncidentPackageIds([
        { packages: [{ packageId: "a" }] },
        { cancelledAt: "2026-12-11T01:00:00Z", packages: [{ packageId: "b" }] },
      ]),
    ).toEqual(["a"]);
    expect(
      cartonTally([
        { packageId: "a", outcome: "RECEIVED" },
        { packageId: "b", outcome: "REFUSED" },
        { packageId: "c", outcome: "MISSING" },
        { packageId: "d", outcome: "RECEIVED" },
      ]),
    ).toEqual({ received: 2, refused: 1, missing: 1 });
  });

  it("shipmentByPackage: thùng → lô của nó", () => {
    const map = shipmentByPackage([
      { shipmentId: "S1", packages: [{ packageId: "a" }, { packageId: "b" }] },
      { shipmentId: "S2", packages: [{ packageId: "c" }] },
    ]);
    expect([...map]).toEqual([
      ["a", "S1"],
      ["b", "S1"],
      ["c", "S2"],
    ]);
  });
});
