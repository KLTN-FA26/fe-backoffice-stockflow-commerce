import { describe, expect, it } from "vitest";

import { MOVE_MESSAGES } from "@/constants/move";

import { PUTAWAY_DETAIL_LABELS } from "@/constants";

import {
  cartonProblem,
  destinationCodes,
  destinationProblem,
  isInWarehouse,
  moveGroups,
  normalizeLpn,
  suggestionItems,
  suggestionLpns,
  toScanned,
  warehouseOf,
} from "./selectors";

import type { Carton, ScannedCarton, WarehouseLayout } from "./types";

const carton = (patch: Partial<Carton> = {}): Carton => ({
  lpn: "LPN-20261111-000001",
  sku: "SOFA-3S-GREY",
  lotNumber: null,
  onHand: 1,
  reserved: 0,
  status: "IN_STOCK",
  locationCode: "HCM-A01-2-B",
  ...patch,
});

describe("location / LPN helpers", () => {
  it("warehouse prefix is the segment before the first hyphen (BE LocationId.warehouseCode)", () => {
    expect(warehouseOf(" hcm-a01-1-a ")).toBe("HCM");
    expect(warehouseOf("HCMONLY")).toBe("HCMONLY");
    expect(isInWarehouse("hcm-a01", "HCM")).toBe(true);
    expect(isInWarehouse("HCMX-A01", "HCM")).toBe(false);
  });

  it("normalizes a scanned LPN", () => {
    expect(normalizeLpn("  lpn-1 ")).toBe("LPN-1");
  });
});

describe("cartonProblem (docs 11 §4.1 bước 1)", () => {
  it("a free carton in stock in the tab warehouse may be added", () => {
    expect(cartonProblem(carton(), "HCM")).toBeNull();
  });

  it("BR-05: a carton held for an order is refused", () => {
    expect(cartonProblem(carton({ reserved: 1 }), "HCM")).toBe(
      MOVE_MESSAGES.held("LPN-20261111-000001"),
    );
  });

  it("BR-04: only an IN_STOCK carton moves", () => {
    expect(cartonProblem(carton({ status: "RECEIVING" }), "HCM")).toBe(
      MOVE_MESSAGES.notInStock("LPN-20261111-000001", "RECEIVING"),
    );
  });

  it("BR-01: a carton of another warehouse (or nowhere) is refused", () => {
    const other = MOVE_MESSAGES.cartonOtherWarehouse("LPN-20261111-000001", "HCM");
    expect(cartonProblem(carton({ locationCode: "HN-A01-1-A" }), "hcm")).toBe(other);
    expect(cartonProblem(carton({ locationCode: null }), "HCM")).toBe(other);
  });
});

describe("destinationProblem — một dòng của bảng lệnh", () => {
  const row = toScanned(carton());
  it("no destination yet is not an error to show, the row just cannot be sent", () => {
    expect(destinationProblem(row, "  ", "HCM")).toBeNull();
  });
  it("BR-01: the destination must be in the tab warehouse", () => {
    expect(destinationProblem(row, "hn-pack01", "hcm")).toBe(MOVE_MESSAGES.otherWarehouse("HCM"));
  });
  it("BR-01 + BE requireMovableBetween: not where the carton already is (422)", () => {
    expect(destinationProblem(row, " hcm-a01-2-b", "HCM")).toBe(MOVE_MESSAGES.alreadyHere);
  });
  it("a usable code of the warehouse passes; an unverified carton only checks the warehouse", () => {
    expect(destinationProblem(row, "HCM-PACK01", "HCM")).toBeNull();
    const unverified: ScannedCarton = {
      lpn: "LPN-3",
      sku: null,
      lotNumber: null,
      onHand: null,
      locationCode: null,
    };
    expect(destinationProblem(unverified, "HCM-A01-2-B", "HCM")).toBeNull();
  });
});

describe("moveGroups — một lệnh BE cho mỗi vị trí đích (docs 11 BR-07)", () => {
  it("groups rows by normalized destination, in the order first seen; rows without one are left out", () => {
    const rows = ["L1", "L2", "L3", "L4"].map((lpn) => toScanned(carton({ lpn })));
    expect(
      moveGroups(rows, { L1: "hcm-pack01", L2: "HCM-A02-1-A", L3: " HCM-PACK01 ", L4: "" }),
    ).toEqual([
      { toLocation: "HCM-PACK01", lpns: ["L1", "L3"] },
      { toLocation: "HCM-A02-1-A", lpns: ["L2"] },
    ]);
  });
});

describe("destinationCodes (docs 11 §4.1 bước 2)", () => {
  const layout: WarehouseLayout = {
    shelves: [
      {
        levels: [
          {
            bins: [
              { locationCode: "hcm-a01-1-b", usable: true },
              { locationCode: "HCM-A01-1-C", usable: false },
              { locationCode: "HCM-A01-2-B", usable: true },
            ],
          },
        ],
      },
    ],
    areas: [
      { locationCode: "HCM-PACK01", usable: true, type: "PACKING" },
      // BR-09: khu tập kết không phải đích chuyển tay
      { locationCode: "HCM-STG01", usable: true, type: "STAGING" },
      { locationCode: null, usable: null },
    ],
  };

  it("usable bins and areas, without STAGING, sorted", () => {
    expect(destinationCodes(layout)).toEqual(["HCM-A01-1-B", "HCM-A01-2-B", "HCM-PACK01"]);
  });

  it("leaves out the current location of the chosen cartons", () => {
    expect(destinationCodes(layout, ["hcm-a01-2-b"])).toEqual(["HCM-A01-1-B", "HCM-PACK01"]);
  });

  it("no layout → no suggestions", () => {
    expect(destinationCodes(undefined)).toEqual([]);
  });
});

describe("bin suggestions (BE #412)", () => {
  it("asks with normalized, deduped, sorted LPNs — remove + re-add is the same question", () => {
    expect(suggestionLpns([" lpn-2", "LPN-1", "lpn-2", ""])).toEqual(["LPN-1", "LPN-2"]);
  });

  it("rows use the putaway reason labels; null free room stays null (unlimited)", () => {
    expect(
      suggestionItems([
        {
          locationCode: "HCM-A01-2-B",
          reason: "SAME_SKU",
          freeVolumeM3: 0.1234,
          freeWeightKg: 12.25,
        },
        {
          locationCode: "HCM-A01-3-A",
          reason: "OTHER_SKU",
          freeVolumeM3: null,
          freeWeightKg: null,
        },
      ]),
    ).toEqual([
      {
        locationCode: "HCM-A01-2-B",
        reason: PUTAWAY_DETAIL_LABELS.reason.SAME_SKU,
        freeVolume: "0,123 m³",
        freeWeight: "12,3 kg",
      },
      {
        locationCode: "HCM-A01-3-A",
        reason: PUTAWAY_DETAIL_LABELS.reason.OTHER_SKU,
        freeVolume: null,
        freeWeight: null,
      },
    ]);
  });
});
