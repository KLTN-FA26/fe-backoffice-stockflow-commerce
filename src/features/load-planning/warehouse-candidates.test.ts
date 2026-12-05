import { describe, expect, it } from "vitest";

import { candidateFixture } from "./__fixtures__/plans";
import { mergeWarehouseCandidates } from "./warehouse-candidates";

const A = candidateFixture({ shipmentId: "a", code: "A" });
const B = candidateFixture({ shipmentId: "b", code: "B" });
const ok = (data: ReturnType<typeof candidateFixture>[]) => ({
  data,
  isPending: false,
  isError: false,
  error: null,
});
const failed = { data: undefined, isPending: false, isError: true, error: new Error("403") };
const pending = { data: undefined, isPending: true, isError: false, error: null };

describe("mergeWarehouseCandidates", () => {
  it("joins the warehouses' shipments and remembers which warehouse each came from", () => {
    const merged = mergeWarehouseCandidates(["wh-1", "wh-2"], [ok([A]), ok([B])]);
    expect(merged.data?.map((c) => c.code)).toEqual(["A", "B"]);
    expect(merged.warehouseOf.get("a")).toBe("wh-1");
    expect(merged.warehouseOf.get("b")).toBe("wh-2");
    expect(merged).toMatchObject({ isPending: false, isError: false });
  });

  it("is pending while any warehouse is still loading", () => {
    expect(mergeWarehouseCandidates(["wh-1", "wh-2"], [ok([A]), pending]).isPending).toBe(true);
  });

  it("skips a failed warehouse when another loaded; fails only when all fail", () => {
    const some = mergeWarehouseCandidates(["wh-1", "wh-2"], [failed, ok([B])]);
    expect(some.isError).toBe(false);
    expect(some.data?.map((c) => c.code)).toEqual(["B"]);
    const all = mergeWarehouseCandidates(["wh-1", "wh-2"], [failed, failed]);
    expect(all.isError).toBe(true);
    expect(all.data).toBeUndefined();
    expect(all.error).toBeInstanceOf(Error);
  });

  it("no warehouse at all is an empty list, not an error", () => {
    expect(mergeWarehouseCandidates([], [])).toMatchObject({
      data: [],
      isPending: false,
      isError: false,
    });
  });
});
