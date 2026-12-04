import { describe, expect, it } from "vitest";

import { unplacedParcel } from "../__fixtures__/plans";

import { groupUnplacedParcels } from "./unplaced-groups";

describe("groupUnplacedParcels", () => {
  it("13 identical parcels become one group with the count and the total weight", () => {
    const parcels = Array.from({ length: 13 }, (_, i) => ({
      ...unplacedParcel("NO_SPACE", i + 1),
      weightKg: 8.6,
    }));
    const groups = groupUnplacedParcels(parcels);
    expect(groups).toHaveLength(1);
    expect(groups[0].parcels.map((p) => p.packageId)).toEqual(parcels.map((p) => p.packageId));
    expect(groups[0].weightKg).toBe(8.6);
    expect(groups[0].totalWeightKg).toBeCloseTo(111.8, 5);
  });

  it("differences in description, size, weight or reason keep rows apart; first-seen order is kept", () => {
    const base = unplacedParcel("NO_SPACE", 1);
    const parcels = [
      base,
      { ...unplacedParcel("NO_SPACE", 2), productName: "Ly giấy" },
      { ...unplacedParcel("NO_SPACE", 3), heightMm: 400 },
      { ...unplacedParcel("NO_SPACE", 4), weightKg: 31 },
      unplacedParcel("TOO_LARGE", 5),
      unplacedParcel("NO_SPACE", 6),
    ];
    const groups = groupUnplacedParcels(parcels);
    expect(groups.map((g) => g.parcels.map((p) => p.labelCode))).toEqual([
      ["PKG-U1", "PKG-U6"],
      ["PKG-U2"],
      ["PKG-U3"],
      ["PKG-U4"],
      ["PKG-U5"],
    ]);
  });

  it("a missing reason (not calculated yet) is its own group, not merged with a real reason", () => {
    const none = { ...unplacedParcel("NO_SPACE", 1), unplacedReason: null };
    const groups = groupUnplacedParcels([none, unplacedParcel("NO_SPACE", 2)]);
    expect(groups.map((g) => g.reason)).toEqual([null, "NO_SPACE"]);
  });
});
