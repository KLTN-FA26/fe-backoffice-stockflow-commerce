import { describe, expect, it } from "vitest";

import { sampleQueueItemDto } from "../sample-queue-schemas";
import { sampleQueueAction } from "../sample-queue-selectors";

const row = {
  productionOrderId: "p",
  code: "PRD-1",
  status: "SAMPLE_PENDING",
  state: "NEEDS_MEDIA",
  salesOrderId: "o",
  needByDate: "2026-12-20",
  roundId: "r",
  roundNo: 2,
  skuCount: 1,
  skus: [{ productionOrderLineId: "l", sku: "SKU", hasMedia: false }],
};

describe("sample queue NEEDS_MEDIA", () => {
  it("opens the existing add dialog for exactly the round returned by BE", () => {
    const item = sampleQueueItemDto.parse(row);
    expect(item.skus[0]?.hasMedia).toBe(false);
    expect(item.skus[0]?.answer ?? null).toBeNull();
    expect(sampleQueueAction(item)).toEqual({ mode: "add", roundId: "r", label: "Thêm ảnh" });
  });
  it("future queue values remain readable without offering an action", () => {
    const item = sampleQueueItemDto.parse({ ...row, state: "FUTURE" });
    expect(sampleQueueAction(item)).toBeNull();
  });
});
