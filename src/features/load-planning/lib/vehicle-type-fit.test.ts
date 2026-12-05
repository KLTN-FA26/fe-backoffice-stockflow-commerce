import { describe, expect, it } from "vitest";

import {
  estimateFit,
  fitsInOne,
  largestParcel,
  sizeMetres,
  smallestFittingType,
  orderVehicleTypes,
  sortVehicleTypes,
  vehicleTypeSize,
  vehicleTypeVolumeM3,
} from "./vehicle-type-fit";

import type { FitVehicleType } from "./vehicle-type-fit";

const type = (
  kind: string,
  code: string,
  name: string,
  payloadKg: number,
  l: number,
  w: number,
  h: number,
) =>
  ({
    vehicleTypeId: code,
    code,
    name,
    kind,
    innerLengthMm: l,
    innerWidthMm: w,
    innerHeightMm: h,
    maxPayloadKg: payloadKg,
  }) satisfies FitVehicleType;

const PICKUP = type("PICKUP", "PICKUP", "Pickup truck (xe bán tải)", 800, 1500, 1140, 500);
const T125 = type(
  "TRUCK",
  "TRUCK-1T25",
  "Box truck 1.25 t (xe tải 1,25 tấn)",
  1250,
  3100,
  1600,
  1600,
);
const T5 = type("TRUCK", "TRUCK-5T", "Box truck 5 t (xe tải 5 tấn)", 5000, 5200, 2050, 2050);
const DC20 = type("CONTAINER", "20DC", "Container 20' Dry (20DC)", 28200, 5898, 2352, 2393);

describe("vehicleTypeSize", () => {
  it("writes metres with one decimal, not 3,100 × 1,600 × 1,600", () => {
    expect(vehicleTypeSize(T125)).toBe("3,1 × 1,6 × 1,6");
  });
});

describe("orderVehicleTypes", () => {
  const all = [DC20, T5, T125, PICKUP];

  it("puts what fits one vehicle first, smallest first, so a container for 95 kg comes last", () => {
    const load = { weightKg: 95, volumeMm3: 500_000_000 };
    const ordered = orderVehicleTypes(all, load);
    expect(ordered.fitting.map((t) => t.code)).toEqual([
      "PICKUP",
      "TRUCK-1T25",
      "TRUCK-5T",
      "20DC",
    ]);
    expect(ordered.others).toEqual([]);
  });

  it("sends a type too small for one vehicle after the ones that fit", () => {
    const load = { weightKg: 95, volumeMm3: 930_000_000 };
    expect(fitsInOne(PICKUP, load)).toBe(false);
    const ordered = orderVehicleTypes(all, load);
    expect(ordered.fitting.map((t) => t.code)).toEqual(["TRUCK-1T25", "TRUCK-5T", "20DC"]);
    expect(ordered.others.map((t) => t.code)).toEqual(["PICKUP"]);
  });

  it("puts the types of the load estimate first even when one vehicle does not hold the load", () => {
    const load = { weightKg: 95, volumeMm3: 930_000_000 };
    const ordered = orderVehicleTypes(all, load, new Set(["PICKUP"]));
    expect(ordered.fitting.map((t) => t.code)[0]).toBe("PICKUP");
  });

  it("puts an estimate type first even when it is not the smallest that fits, then the other fitting types by volume", () => {
    const load = { weightKg: 95, volumeMm3: 500_000_000 };
    const ordered = orderVehicleTypes(all, load, new Set(["TRUCK-5T"]));
    expect(ordered.fitting.map((t) => t.code)).toEqual([
      "TRUCK-5T",
      "PICKUP",
      "TRUCK-1T25",
      "20DC",
    ]);
    expect(ordered.others).toEqual([]);
  });

  it("sorts by inner volume, then payload", () => {
    const sameVolumeHeavier = {
      ...T125,
      code: "TRUCK-1T25-H",
      vehicleTypeId: "h",
      maxPayloadKg: 2000,
    };
    const ordered = orderVehicleTypes([sameVolumeHeavier, T125, PICKUP], {
      weightKg: 10,
      volumeMm3: 100_000_000,
    });
    expect(ordered.fitting.map((t) => t.code)).toEqual(["PICKUP", "TRUCK-1T25", "TRUCK-1T25-H"]);
  });

  it("has no basis for a group when no shipment is chosen: payload order, nothing set apart", () => {
    const ordered = orderVehicleTypes(all, { weightKg: 0, volumeMm3: 0 });
    expect(ordered.fitting.map((t) => t.code)).toEqual([
      "PICKUP",
      "TRUCK-1T25",
      "TRUCK-5T",
      "20DC",
    ]);
    expect(ordered.others).toEqual([]);
  });
});

const CONTAINERS = [
  type("CONTAINER", "40HC", "Container 40' High Cube", 26500, 12032, 2352, 2698),
  type("CONTAINER", "40DC", "Container 40' Dry", 26700, 12032, 2352, 2393),
  type("CONTAINER", "45HC", "Container 45' High Cube", 27700, 13556, 2352, 2698),
  type("CONTAINER", "20DC", "Container 20' Dry", 28200, 5898, 2352, 2393),
];

describe("container order (VEH-FIX-0303)", () => {
  it("is smallest inner volume first, not lightest payload first: 20' Dry before the 40' and 45'", () => {
    expect(sortVehicleTypes(CONTAINERS).map((t) => t.code)).toEqual([
      "20DC",
      "40DC",
      "40HC",
      "45HC",
    ]);
  });

  it("keeps the 'phải dùng nhiều xe' group: types that cannot hold the load in one vehicle come after", () => {
    const load = { weightKg: 112, volumeMm3: 5_000_000_000 };
    const ordered = orderVehicleTypes([...CONTAINERS, PICKUP, T125], load);
    expect(ordered.fitting.map((t) => t.code)).toEqual([
      "TRUCK-1T25",
      "20DC",
      "40DC",
      "40HC",
      "45HC",
    ]);
    expect(ordered.others.map((t) => t.code)).toEqual(["PICKUP"]);
  });
});

const CARTON = { lengthMm: 600, widthMm: 400, heightMm: 500, rotatable: true };
const cartons = (n: number) => Array.from({ length: n }, () => CARTON);

describe("fitsInOne with the cartons (dimension-aware)", () => {
  it("never says a pickup holds 6–7 cartons of 60×40×50 although their total volume (0.72–0.84 m³) is under 0.855 m³", () => {
    for (const n of [6, 7]) {
      const load = {
        weightKg: n * 8.6,
        volumeMm3: n * 600 * 400 * 500,
        parcels: cartons(n),
      };
      expect(load.volumeMm3).toBeLessThan(1500 * 1140 * 500);
      expect(fitsInOne(PICKUP, load)).toBe(false);
    }
  });

  it("still says it holds the volume-only load when no cartons are known", () => {
    expect(fitsInOne(PICKUP, { weightKg: 60, volumeMm3: 840_000_000 })).toBe(true);
  });

  it("puts the pickup in 'phải dùng nhiều xe' for 13 cartons and keeps the 1.25 t truck in the fitting group", () => {
    const load = { weightKg: 111.8, volumeMm3: 13 * 600 * 400 * 500, parcels: cartons(13) };
    const ordered = orderVehicleTypes([PICKUP, T125, T5, DC20], load);
    expect(ordered.fitting.map((t) => t.code)).toEqual(["TRUCK-1T25", "TRUCK-5T", "20DC"]);
    expect(ordered.others.map((t) => t.code)).toEqual(["PICKUP"]);
  });

  it("a carton longer than the cargo space never fits, however small the total volume", () => {
    const long = { lengthMm: 2600, widthMm: 100, heightMm: 100, rotatable: true };
    expect(fitsInOne(PICKUP, { weightKg: 5, volumeMm3: 26_000_000, parcels: [long] })).toBe(false);
    expect(fitsInOne(T125, { weightKg: 5, volumeMm3: 26_000_000, parcels: [long] })).toBe(true);
  });
});

describe("sortVehicleTypes", () => {
  it("groups pickup, trucks, containers, then payload, then volume", () => {
    const smallBoxHeavy = type("TRUCK", "TRUCK-B", "B", 1250, 2000, 1500, 1500);
    const bigBox = type("TRUCK", "TRUCK-A", "A", 1250, 3100, 1600, 1600);
    const sorted = sortVehicleTypes([DC20, T5, bigBox, PICKUP, smallBoxHeavy]);
    expect(sorted.map((t) => t.code)).toEqual(["PICKUP", "TRUCK-B", "TRUCK-A", "TRUCK-5T", "20DC"]);
  });

  it("puts a light container after a heavy truck (kind first, not payload)", () => {
    const lightContainer = type("CONTAINER", "C", "C", 100, 1000, 1000, 1000);
    expect(sortVehicleTypes([lightContainer, T5]).map((t) => t.code)).toEqual(["TRUCK-5T", "C"]);
  });

  it("computes cargo volume in m3", () => {
    expect(vehicleTypeVolumeM3(T125)).toBeCloseTo(7.936, 3);
  });
});

describe("estimateFit", () => {
  it("gives null without load", () => {
    expect(estimateFit(T125, { weightKg: 0, volumeMm3: 0 })).toBeNull();
  });

  it("one vehicle: fill is the larger of volume and weight ratio, rounded", () => {
    // 3,1 × 1,6 × 1,6 = 7,936 m³; 1 000 kg of 1 250 = 80 %; volume 2 m³ = 25 %
    expect(estimateFit(T125, { weightKg: 1000, volumeMm3: 2_000_000_000 })).toEqual({
      kind: "one",
      fillPercent: 80,
    });
  });

  it("several vehicles: ceil of the larger ratio", () => {
    // weight 3 000 / 1 250 = 2,4 -> 3; volume 8 m³ / 7,936 = 1,01 -> 2
    expect(estimateFit(T125, { weightKg: 3000, volumeMm3: 8_000_000_000 })).toEqual({
      kind: "many",
      vehicles: 3,
    });
  });

  it("totals fit but a parcel does not: at least 2 vehicles", () => {
    const tooLong = { lengthMm: 4000, widthMm: 500, heightMm: 500, rotatable: false };
    expect(
      estimateFit(T125, { weightKg: 100, volumeMm3: 1_000_000_000, parcels: [tooLong] }),
    ).toEqual({ kind: "many", vehicles: 2 });
  });
});

describe("smallestFittingType", () => {
  const all = [DC20, T5, T125, PICKUP];

  it("picks the smallest inner volume that fits in one vehicle", () => {
    expect(smallestFittingType(all, { weightKg: 1000, volumeMm3: 3_000_000_000 })?.code).toBe(
      "TRUCK-1T25",
    );
  });

  it("is undefined without load or when nothing fits", () => {
    expect(smallestFittingType(all, { weightKg: 0, volumeMm3: 0 })).toBeUndefined();
    expect(smallestFittingType(all, { weightKg: 99_000, volumeMm3: 1 })).toBeUndefined();
  });
});

describe("largestParcel / sizeMetres", () => {
  it("returns the biggest parcel by volume, ignoring ones without dimensions", () => {
    const a = { lengthMm: 1000, widthMm: 500, heightMm: 500, rotatable: true };
    const b = { lengthMm: 1200, widthMm: 800, heightMm: 600, rotatable: false };
    const none = { lengthMm: 0, widthMm: 0, heightMm: 0, rotatable: false };
    expect(largestParcel([a, none, b])).toBe(b);
    expect(largestParcel([none])).toBeUndefined();
    expect(largestParcel(undefined)).toBeUndefined();
  });

  it("writes mm as metres with one decimal", () => {
    expect(sizeMetres(1200, 800, 600)).toBe("1,2 × 0,8 × 0,6");
  });
});
