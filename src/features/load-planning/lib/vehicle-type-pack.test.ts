import { describe, expect, it } from "vitest";

import { parcelsFitOneVehicle, selectedParcels } from "./vehicle-type-pack";

import type { CargoSpace, LoadParcel } from "./vehicle-type-pack";

const PICKUP: CargoSpace = { innerLengthMm: 1500, innerWidthMm: 1140, innerHeightMm: 500 };
const CARTON: LoadParcel = { lengthMm: 600, widthMm: 400, heightMm: 500, rotatable: true };
const many = (n: number, parcel: LoadParcel = CARTON) => Array.from({ length: n }, () => parcel);

describe("parcelsFitOneVehicle", () => {
  it("no parcels (nothing chosen / old BE) → nothing to refuse", () => {
    expect(parcelsFitOneVehicle([], PICKUP)).toBe(true);
  });

  it("a few cartons that really fit a pickup are accepted (4 as 2 columns × 2 rows)", () => {
    expect(parcelsFitOneVehicle(many(4), PICKUP)).toBe(true);
    expect(parcelsFitOneVehicle(many(1), PICKUP)).toBe(true);
  });

  it("6 and 7 cartons 60×40×50 are not accepted for a pickup (needs more rows than 1.5 m)", () => {
    expect(parcelsFitOneVehicle(many(6), PICKUP)).toBe(false);
    expect(parcelsFitOneVehicle(many(7), PICKUP)).toBe(false);
  });

  it("a carton that cannot turn keeps its placing orientation: too tall for a low space even if it could lie flat", () => {
    const tall = { lengthMm: 300, widthMm: 300, heightMm: 800, rotatable: false };
    expect(parcelsFitOneVehicle([tall], PICKUP)).toBe(false);
    expect(parcelsFitOneVehicle([{ ...tall, rotatable: true }], PICKUP)).toBe(true);
  });

  it("a non-rotatable carton is not swapped length ↔ width to squeeze in", () => {
    const space: CargoSpace = { innerLengthMm: 500, innerWidthMm: 1000, innerHeightMm: 500 };
    const wide = { lengthMm: 800, widthMm: 400, heightMm: 400, rotatable: false };
    expect(parcelsFitOneVehicle([wide], space)).toBe(false);
    expect(parcelsFitOneVehicle([{ ...wide, rotatable: true }], space)).toBe(true);
  });

  it("different cartons share the length of the vehicle: their sections add up", () => {
    const space: CargoSpace = { innerLengthMm: 1000, innerWidthMm: 600, innerHeightMm: 500 };
    const a = { lengthMm: 600, widthMm: 600, heightMm: 500, rotatable: false };
    const b = { lengthMm: 300, widthMm: 600, heightMm: 500, rotatable: false };
    expect(parcelsFitOneVehicle([a, b], space)).toBe(true); // 600 + 300 ≤ 1000
    expect(parcelsFitOneVehicle([a, b, b, b], space)).toBe(false); // 600 + 900 > 1000
  });

  it("the cargo door must let each carton through in the orientation used", () => {
    const door: CargoSpace = { ...PICKUP, doorWidthMm: 300, doorHeightMm: 300 };
    expect(parcelsFitOneVehicle([CARTON], door)).toBe(false);
    expect(
      parcelsFitOneVehicle([{ ...CARTON, lengthMm: 250, widthMm: 250, heightMm: 250 }], door),
    ).toBe(true);
  });

  it("parcels without measurements are skipped instead of deciding the answer", () => {
    expect(parcelsFitOneVehicle([{ ...CARTON, heightMm: 0 }], PICKUP)).toBe(true);
  });
});

describe("selectedParcels", () => {
  it("collects the cartons of the chosen shipments only, and tolerates a candidate without parcels", () => {
    const candidates = [
      { shipmentId: "a", packages: [CARTON, CARTON] },
      { shipmentId: "b", packages: [CARTON] },
      { shipmentId: "c" },
    ];
    expect(selectedParcels(candidates, new Set(["a", "c"]))).toHaveLength(2);
    expect(selectedParcels(candidates, new Set())).toEqual([]);
  });
});
