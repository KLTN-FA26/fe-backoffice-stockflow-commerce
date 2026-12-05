import { describe, expect, it } from "vitest";

import { VIEWER_PALETTE } from "@/constants";

import {
  boxColorKey,
  buildBoxColorMap,
  cartonSizeCm,
  hoverTags,
  legendRows,
  orderByPackage,
  parcelNames,
} from "./box-colors";
import { colorOf } from "./palette";

import type { ColoredBox } from "./box-colors";

const box = (ref: string, l: number, w: number, h: number, partName = "SKU-A"): ColoredBox => ({
  ref,
  partName,
  origMm: { l, w, h },
});

const orders = orderByPackage(
  [
    { packageId: "p1", shipmentId: "s1" },
    { packageId: "p2", shipmentId: "s1" },
    { packageId: "p3", shipmentId: "s2" },
    { packageId: "p4", shipmentId: "s3" },
  ],
  [
    { shipmentId: "s1", orderNumber: "SO-2" },
    { shipmentId: "s2", orderNumber: "SO-1" },
    { shipmentId: "s3", orderNumber: null },
  ],
);
const boxes = [
  box("p1", 800, 600, 600),
  box("p2", 800, 600, 600),
  box("p3", 600, 400, 500),
  box("p4", 600, 400, 500),
];

describe("orderByPackage", () => {
  it("maps package -> order number through its shipment, skipping unknown orders", () => {
    expect([...orders.entries()]).toEqual([
      ["p1", "SO-2"],
      ["p2", "SO-2"],
      ["p3", "SO-1"],
    ]);
  });
});

describe("cartonSizeCm / boxColorKey", () => {
  it("writes the nominal size in cm", () => {
    expect(cartonSizeCm({ l: 800, w: 600, h: 600 })).toBe("80 × 60 × 60");
  });

  it("is order + nominal size, so rotation does not matter", () => {
    expect(boxColorKey(boxes[0], orders)).toBe("SO-2|800x600x600");
    expect(boxColorKey(boxes[3], orders)).toBe("|600x400x500");
  });
});

describe("buildBoxColorMap", () => {
  it("gives different colours to different order or carton, the same to the same key", () => {
    const map = buildBoxColorMap(boxes, orders);
    expect(colorOf(map, "SKU-A", "p1")).toBe(colorOf(map, "SKU-A", "p2"));
    const colours = new Set(boxes.map((b) => colorOf(map, b.partName, b.ref)));
    expect(colours.size).toBe(3);
  });

  it("same carton in two orders -> two colours; same order, two cartons -> two colours", () => {
    const sameCarton = [box("p1", 800, 600, 600), box("p3", 800, 600, 600)];
    const map = buildBoxColorMap(sameCarton, orders);
    expect(colorOf(map, "SKU-A", "p1")).not.toBe(colorOf(map, "SKU-A", "p3"));
    const sameOrder = [box("p1", 800, 600, 600), box("p2", 600, 400, 500)];
    const map2 = buildBoxColorMap(sameOrder, orders);
    expect(colorOf(map2, "SKU-A", "p1")).not.toBe(colorOf(map2, "SKU-A", "p2"));
  });

  it("is stable: independent of box order, drawn from the fixed palette, sorted by key", () => {
    const a = buildBoxColorMap(boxes, orders);
    const b = buildBoxColorMap([...boxes].reverse(), orders);
    for (const x of boxes)
      expect(colorOf(a, x.partName, x.ref)).toBe(colorOf(b, x.partName, x.ref));
    // keys sort: "" < "SO-1|…" < "SO-2|…"
    expect(colorOf(a, "SKU-A", "p4")).toBe(VIEWER_PALETTE[0]);
    expect(colorOf(a, "SKU-A", "p3")).toBe(VIEWER_PALETTE[1]);
    expect(colorOf(a, "SKU-A", "p1")).toBe(VIEWER_PALETTE[2]);
  });

  it("still answers by SKU name for the old lookups", () => {
    const map = buildBoxColorMap(boxes, orders);
    expect(colorOf(map, "SKU-A")).toBe(VIEWER_PALETTE[0]);
  });
});

describe("legendRows", () => {
  const names = parcelNames([
    { packageId: "p1", lpn: "LPN-0002", labelCode: "SO-2-B1" },
    { packageId: "p2", lpn: "LPN-0001", labelCode: "SO-2-B2" },
    { packageId: "p3", lpn: null, labelCode: "SO-1-B1" },
  ]);

  it("one row per (order, carton) with count, colour, sorted codes (LPN, else label code)", () => {
    const map = buildBoxColorMap(boxes, orders);
    const rows = legendRows(boxes, orders, map, names);
    expect(rows.map((r) => [r.order, r.cartonCm, r.packages])).toEqual([
      ["", "60 × 40 × 50", 1],
      ["SO-1", "60 × 40 × 50", 1],
      ["SO-2", "80 × 60 × 60", 2],
    ]);
    expect(rows[2].codes).toEqual(["LPN-0001", "LPN-0002"]);
    expect(rows[1].codes).toEqual(["SO-1-B1"]);
    expect(rows[2].color).toBe(colorOf(map, "SKU-A", "p1"));
    expect(rows[0].partName).toBe("SKU-A");
  });

  it("works without package names", () => {
    const rows = legendRows(boxes, orders, buildBoxColorMap(boxes, orders));
    expect(rows.every((r) => r.codes.length === 0)).toBe(true);
  });
});

describe("hoverTags", () => {
  it("joins LPN and order, leaving out what is unknown", () => {
    const tags = hoverTags(
      parcelNames([{ packageId: "p1", lpn: "LPN-1", labelCode: "X" }]),
      orders,
    );
    expect(tags.get("p1")).toBe("LPN-1 · SO-2");
    expect(tags.get("p3")).toBe("SO-1");
  });
});
