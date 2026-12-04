import { describe, expect, it } from "vitest";

import { LOAD_PLAN_STATUSES } from "@/constants";

import { LAYOUT_PICKUP_KIT } from "./__fixtures__/layouts";
import {
  candidateFixture,
  planFixture,
  planWithUnplaced,
  previewFixture,
  unplacedParcel,
  vehicleOfLayout,
} from "./__fixtures__/plans";
import { buildItemTable } from "./lib/item-rows";
import {
  comparePreview,
  isFinalLoadPlan,
  isRowChanged,
  isPlanNotCalculated,
  layoutsForItemTable,
  loadPlanStatusTone,
  pickedOnTray,
  summarizePlan,
  orderIdsOf,
  productNamesByPart,
  shipmentMatches,
  totalsOf,
  unplacedLinesOf,
  unplacedParcels,
  vehiclesNeedingRecalculation,
  fillLineOptions,
  fillLinesToSend,
} from "./plan-selectors";

describe("status helpers", () => {
  it("gives every status a tone and only DISPATCHED / CANCELLED are final", () => {
    for (const status of LOAD_PLAN_STATUSES) expect(loadPlanStatusTone(status)).toBeTruthy();
    expect(LOAD_PLAN_STATUSES.filter(isFinalLoadPlan)).toEqual(["DISPATCHED", "CANCELLED"]);
  });
});

describe("isPlanNotCalculated", () => {
  const draft = { status: "DRAFT" as const, vehicles: [] };
  it("is true only for a draft with no vehicles and no calculation timestamp", () => {
    expect(isPlanNotCalculated({ ...draft, calculatedAt: null })).toBe(true);
    expect(isPlanNotCalculated({ ...draft })).toBe(true);
  });
  it("a calculated draft that placed nothing (0 vehicles) is NOT 'not calculated'", () => {
    expect(isPlanNotCalculated({ ...draft, calculatedAt: "2026-10-22T02:05:00Z" })).toBe(false);
  });
  it("a plan with vehicles, or one that is not a draft, is calculated", () => {
    const { vehicles } = planFixture();
    expect(isPlanNotCalculated({ status: "DRAFT" as const, vehicles, calculatedAt: null })).toBe(
      false,
    );
    expect(
      isPlanNotCalculated({ status: "PLANNED" as const, vehicles: [], calculatedAt: null }),
    ).toBe(false);
  });
});

describe("unplaced tray", () => {
  it("lists only parcels without a vehicle", () => {
    const plan = planWithUnplaced("NO_SPACE");
    expect(unplacedParcels(plan)).toHaveLength(1);
    expect(unplacedParcels(plan)[0].unplacedReason).toBe("NO_SPACE");
    expect(unplacedParcels(planFixture())).toEqual([]);
  });

  it("groups the tray by SKU and size so the item table shows one line per kind", () => {
    const lines = unplacedLinesOf([unplacedParcel("TOO_LARGE", 1), unplacedParcel("TOO_LARGE", 2)]);
    expect(lines).toEqual([
      {
        label: "",
        partName: "Standee quảng cáo",
        origMm: { l: 2600, w: 500, h: 500 },
        quantity: 2,
      },
    ]);
  });
});

describe("item table over BE layouts (label = parcel label code)", () => {
  it("without normalising, every parcel is its own row; with it, rows group by SKU + size", () => {
    const perLabel = LAYOUT_PICKUP_KIT.boxes.map((box, i) => ({ ...box, label: `PKG-${i}` }));
    const layout = { ...LAYOUT_PICKUP_KIT, boxes: perLabel };
    expect(buildItemTable([layout]).rows.length).toBe(perLabel.length);
    const grouped = buildItemTable(layoutsForItemTable([layout]));
    expect(grouped.rows.map((row) => [row.partName, row.loaded])).toEqual(
      expect.arrayContaining([
        ["Khay giấy", 4],
        ["Ống ly giấy", 16],
        ["Thùng ống hút", 3],
      ]),
    );
    expect(grouped.grandTotal).toBe(perLabel.length);
  });
});

describe("summaries", () => {
  it("summarizes layouts and carries the unplaced count the BE reports", () => {
    const summary = summarizePlan([LAYOUT_PICKUP_KIT], planWithUnplaced());
    expect(summary).toMatchObject({
      vehicles: 1,
      unplacedPieces: 1,
      pieces: LAYOUT_PICKUP_KIT.boxes.length,
    });
  });

  it("lists the vehicles that need recalculating", () => {
    const [vehicle] = planFixture().vehicles;
    expect(
      vehiclesNeedingRecalculation({
        vehicles: [vehicle, { ...vehicle, seq: 2, needsRecalculation: true }],
      }),
    ).toEqual([2]);
  });

  it("totals the selected shipments, leaving out parcels another plan holds", () => {
    const candidates = [
      {
        shipmentId: "a",
        orderId: "o1",
        packageCount: 10,
        packagesInOtherPlans: 2,
        weightKg: 95,
        volumeMm3: 930_000_000,
      },
      {
        shipmentId: "b",
        orderId: "o1",
        packageCount: 5,
        packagesInOtherPlans: 0,
        weightKg: 40,
        volumeMm3: 100_000_000,
      },
    ];
    expect(totalsOf(candidates, new Set(["a"]))).toEqual({
      shipments: 1,
      packages: 8,
      weightKg: 95,
      volumeMm3: 930_000_000,
    });
    expect(totalsOf(candidates, new Set(["a", "b", "zzz"]))).toEqual({
      shipments: 2,
      packages: 13,
      weightKg: 135,
      volumeMm3: 1_030_000_000,
    });
    expect(totalsOf(candidates, new Set())).toEqual({
      shipments: 0,
      packages: 0,
      weightKg: 0,
      volumeMm3: 0,
    });
  });

  it("lists each order of the chosen shipments once (one load estimate per order)", () => {
    const candidates = [
      { shipmentId: "a", orderId: "o1" },
      { shipmentId: "b", orderId: "o1" },
      { shipmentId: "c", orderId: "o2" },
    ];
    expect(orderIdsOf(candidates, new Set(["a", "b", "c"]))).toEqual(["o1", "o2"]);
    expect(orderIdsOf(candidates, new Set(["c"]))).toEqual(["o2"]);
  });
});

describe("pickedOnTray", () => {
  it("drops ticked parcels that left the tray, so they are never sent as addPackageIds", () => {
    const tray = [unplacedParcel("NO_SPACE", 1), unplacedParcel("NO_SPACE", 2)];
    const picked = new Set(["unplaced-NO_SPACE-1", "unplaced-NO_SPACE-9"]);
    expect([...pickedOnTray(picked, tray)]).toEqual(["unplaced-NO_SPACE-1"]);
    expect(pickedOnTray(picked, []).size).toBe(0);
    expect(pickedOnTray(new Set(), tray).size).toBe(0);
  });
});

describe("fillLineOptions / fillLinesToSend — hàng chèn theo dòng đơn (RTM-LPGROUP)", () => {
  const candidate = (shipmentId: string, code: string, lines: (string | null)[]) => ({
    shipmentId,
    code,
    packages: lines.map((line, i) => ({
      ...candidateFixture().packages[0],
      packageId: `${shipmentId}-${i}`,
      orderLineId: line,
      partName: `SKU-${line}`,
    })),
  });

  it("lists each order line of the chosen shipments once, with its parcel count; unknown lines are skipped", () => {
    const options = fillLineOptions(
      [candidate("s1", "S1", ["A", "A", "B", null]), candidate("s2", "S2", ["C"])],
      new Set(["s1"]),
    );
    expect(options).toEqual([
      { orderLineId: "A", shipmentCode: "S1", sku: "SKU-A", packages: 2 },
      { orderLineId: "B", shipmentCode: "S1", sku: "SKU-B", packages: 1 },
    ]);
  });

  it("sends the ticked lines of the chosen shipments with PRIORITY_FILL only", () => {
    const options = fillLineOptions([candidate("s1", "S1", ["A", "B"])], new Set(["s1"]));
    expect(fillLinesToSend("PRIORITY_FILL", new Set(["B", "GONE"]), options)).toEqual(["B"]);
    expect(fillLinesToSend("PRIORITY_FILL", new Set(), options)).toEqual([]);
    expect(fillLinesToSend("SINGLE_TYPE", new Set(["B"]), options)).toBeUndefined();
  });
});

describe("productNamesByPart (BE PR #488: productName beside the SKU)", () => {
  it("maps SKU to product name from packages[], first name wins, parcels without a name are skipped", () => {
    const names = productNamesByPart([
      { partName: "SKU-A", productName: "Ly giấy 12oz" },
      { partName: "SKU-A", productName: "khác" },
      { partName: "SKU-B", productName: undefined },
      { partName: "SKU-C", productName: null },
      { partName: "SKU-D + SKU-E", productName: "Khay + Nắp" },
    ]);
    expect(names.get("SKU-A")).toBe("Ly giấy 12oz");
    expect(names.has("SKU-B")).toBe(false);
    expect(names.has("SKU-C")).toBe(false);
    expect(names.get("SKU-D + SKU-E")).toBe("Khay + Nắp");
  });

  it("is empty for an old BE that sends no productName", () => {
    expect(productNamesByPart([{ partName: "SKU-A" }]).size).toBe(0);
  });
});

describe("shipmentMatches", () => {
  const shipment = {
    code: "SO-1-S1",
    orderNumber: "SO-1",
    customerName: "Quán Trà Sữa Mây",
    deliveryProvinceName: "Hà Nội",
  };
  it("matches the code, order number, customer name or province, ignoring case", () => {
    for (const q of ["so-1-s", "SO-1", "trà sữa", "hà nội", "  MÂY "])
      expect(shipmentMatches(shipment, q)).toBe(true);
    expect(shipmentMatches(shipment, "Đà Nẵng")).toBe(false);
    expect(shipmentMatches(shipment, "")).toBe(true);
  });
  it("still works when the BE sends no customer or province", () => {
    expect(shipmentMatches({ code: "SO-2-S1", orderNumber: undefined }, "so-2")).toBe(true);
    expect(shipmentMatches({ code: "SO-2-S1", orderNumber: undefined }, "hà nội")).toBe(false);
  });
});

describe("comparePreview (XEP-THU)", () => {
  const saved = (plan = planFixture()) => ({ plan, layouts: [LAYOUT_PICKUP_KIT] });

  it("whole plan: vehicle count, count per vehicle type, placed, unplaced, volume fill — fill equals the metrics strip", () => {
    const preview = previewFixture();
    const rows = comparePreview(saved(), preview);
    expect(rows.map((row) => row.id)).toEqual([
      "vehicles",
      "vehicleType",
      "placed",
      "unplaced",
      "volumeFill",
    ]);
    expect(rows[0]).toMatchObject({ saved: 1, preview: 2 });
    // Tên loại xe là tên hiện (không mã), số xe mỗi loại từ `vehicles`
    expect(rows[1]).toMatchObject({ name: "Pickup truck", saved: 1, preview: 2 });
    const fill = rows.find((row) => row.id === "volumeFill");
    expect(fill?.saved).toBeCloseTo(summarizePlan([LAYOUT_PICKUP_KIT], planFixture()).utilization);
    expect(fill?.preview).toBeCloseTo(summarizePlan(preview.layouts, preview.plan).utilization);
  });

  it("a vehicle type present on one side only still gets a row with 0 on the other side", () => {
    const other = { ...LAYOUT_PICKUP_KIT, seq: 1 };
    const preview = previewFixture({
      plan: planFixture({
        vehicleTypes: [
          { ...planFixture().vehicleTypes[0], vehicleTypeId: "type-2", code: "T2", name: "Xe tải" },
        ],
        vehicles: [vehicleOfLayout(other, { vehicleTypeId: "type-2" })],
      }),
    });
    const types = comparePreview(saved(), preview).filter((row) => row.id === "vehicleType");
    expect(
      types.map((row) => [row.id === "vehicleType" ? row.name : "", row.saved, row.preview]),
    ).toEqual([
      ["Pickup truck", 1, 0],
      ["Xe tải", 0, 1],
    ]);
  });

  it("saved layouts not loaded yet: the saved volume fill is null, never a made-up number", () => {
    const fill = comparePreview({ plan: planFixture(), layouts: undefined }, previewFixture()).find(
      (row) => row.id === "volumeFill",
    );
    expect(fill?.saved).toBeNull();
  });

  it("one vehicle: pieces, volume fill %, weight fill % of that vehicle, then the plan's unplaced", () => {
    const base = planFixture();
    const preview = previewFixture({
      kind: "VEHICLE",
      vehicleSeq: 1,
      plan: planFixture({
        vehicles: [vehicleOfLayout(LAYOUT_PICKUP_KIT, { packageCount: 5, volumeFillPct: 12.5 })],
        unplacedCount: 3,
      }),
    });
    const rows = comparePreview(saved(base), preview);
    expect(rows.map((row) => row.id)).toEqual([
      "vehiclePieces",
      "vehicleVolumeFill",
      "vehicleWeightFill",
      "unplaced",
    ]);
    expect(rows[0]).toMatchObject({ seq: 1, saved: base.vehicles[0].packageCount, preview: 5 });
    expect(rows[1]).toMatchObject({ saved: base.vehicles[0].volumeFillPct, preview: 12.5 });
    expect(rows[3]).toMatchObject({ saved: 0, preview: 3 });
  });

  it("one vehicle that came out empty (it left the plan) shows 0, not a dash", () => {
    const preview = previewFixture({
      kind: "VEHICLE",
      vehicleSeq: 1,
      plan: planFixture({ vehicles: [] }),
    });
    const [pieces] = comparePreview(saved(), preview);
    expect(pieces).toMatchObject({ preview: 0 });
  });

  it("isRowChanged compares what the reader sees: equal after rounding to one decimal of a percent is unchanged", () => {
    expect(isRowChanged({ id: "placed", saved: 3, preview: 4, unit: "count" })).toBe(true);
    expect(isRowChanged({ id: "placed", saved: 3, preview: 3, unit: "count" })).toBe(false);
    expect(isRowChanged({ id: "volumeFill", saved: 0.5001, preview: 0.5004, unit: "ratio" })).toBe(
      false,
    );
    expect(isRowChanged({ id: "volumeFill", saved: 0.5, preview: 0.512, unit: "ratio" })).toBe(
      true,
    );
    expect(isRowChanged({ id: "volumeFill", saved: null, preview: 0.5, unit: "ratio" })).toBe(true);
  });
});
