import { describe, expect, it } from "vitest";

import { codesOf, companionsToAdd, missingCompanions, planRideWarnings } from "./ride-together";

import type { CandidateShipment, PlanDetail } from "./plan-types";

const candidate = (shipmentId: string, ridesWithShipmentIds: string[] = []) =>
  ({ shipmentId, code: `SH-${shipmentId}`, ridesWithShipmentIds }) as unknown as CandidateShipment;

// Rider R (hàng giao lại kèm đợt 3) ↔ hai lô của đợt 3: B1, B2
const CANDIDATES = [
  candidate("R", ["B1", "B2"]),
  candidate("B1", ["R"]),
  candidate("B2", ["R"]),
  candidate("X"),
];

describe("companionsToAdd / missingCompanions — chọn lô ở màn lập kế hoạch (§2.H)", () => {
  it("chọn rider → chọn luôn các lô của đợt chưa chọn; bỏ chọn / lô thường → không kéo theo", () => {
    expect(companionsToAdd(CANDIDATES, new Set(), "R")).toEqual(["B1", "B2"]);
    expect(companionsToAdd(CANDIDATES, new Set(["B1"]), "R")).toEqual(["B2"]);
    expect(companionsToAdd(CANDIDATES, new Set(["R"]), "R")).toEqual([]);
    expect(companionsToAdd(CANDIDATES, new Set(), "X")).toEqual([]);
  });

  it("lô đang chọn mà không lô đi cùng nào được chọn → cảnh báo", () => {
    expect(missingCompanions(CANDIDATES, new Set(["R", "X"]))).toEqual([
      { code: "SH-R", companions: ["SH-B1", "SH-B2"] },
    ]);
    expect(missingCompanions(CANDIDATES, new Set(["R", "B2"]))).toEqual([]);
  });

  it("codesOf bỏ id không biết (không hiện UUID)", () => {
    expect(codesOf(["B1", "zzz"], CANDIDATES)).toEqual(["SH-B1"]);
  });
});

describe("planRideWarnings — chi tiết kế hoạch (§2.H)", () => {
  const plan = (
    shipments: { id: string; rides: string[] }[],
    placed: [string, number | null][],
  ): Pick<PlanDetail, "shipments" | "packages"> =>
    ({
      shipments: shipments.map(({ id, rides }) => ({
        shipmentId: id,
        code: `SH-${id}`,
        ridesWithShipmentIds: rides,
      })),
      packages: placed.map(([shipmentId, vehicleSeq]) => ({ shipmentId, vehicleSeq })),
    }) as unknown as Pick<PlanDetail, "shipments" | "packages">;
  const RIDER = { id: "R", rides: ["B1", "B2"] };
  const B1 = { id: "B1", rides: ["R"] };
  const B2 = { id: "B2", rides: ["R"] };

  it("đợt trải hai xe, rider trên một xe có đợt → KHÔNG cảnh báo", () => {
    expect(
      planRideWarnings(
        plan(
          [RIDER, B1, B2],
          [
            ["R", 1],
            ["B1", 1],
            ["B2", 2],
          ],
        ),
      ),
    ).toEqual([]);
  });

  it("rider nằm xe không chở lô nào của đợt → cảnh báo rider (và lô đợt tách rời)", () => {
    const warnings = planRideWarnings(
      plan(
        [RIDER, B1, B2],
        [
          ["R", 3],
          ["B1", 1],
          ["B2", 2],
        ],
      ),
    );
    expect(warnings.map((w) => [w.kind, w.code])).toEqual([
      ["apart", "SH-R"],
      ["apart", "SH-B1"],
      ["apart", "SH-B2"],
    ]);
  });

  it("kế hoạch không có lô nào của đợt → 'not-in-plan'", () => {
    expect(planRideWarnings(plan([RIDER], [["R", 1]]))).toEqual([
      { kind: "not-in-plan", code: "SH-R", companions: [] },
    ]);
  });

  it("chưa tính xếp xe (không thùng nào có xe) → chỉ xét có trong kế hoạch, chưa xét chung xe", () => {
    expect(
      planRideWarnings(
        plan(
          [RIDER, B1],
          [
            ["R", null],
            ["B1", null],
          ],
        ),
      ),
    ).toEqual([]);
  });
});
