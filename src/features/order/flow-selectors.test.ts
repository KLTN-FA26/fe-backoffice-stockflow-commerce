import { describe, expect, it } from "vitest";

import { nextDeliveryBatch } from "./flow-selectors";

import type { DeliveryBatch } from "./delivery-batch-api";

const batch = (seq: number, state: DeliveryBatch["state"]) => ({ seq, state }) as DeliveryBatch;

describe("nextDeliveryBatch (docs 17 §5.5)", () => {
  it("đợt sớm nhất chưa giao xong, dù BE trả theo thứ tự nào", () => {
    const batches = [batch(3, "AWAITING_STOCK"), batch(1, "DELIVERED"), batch(2, "IN_DELIVERY")];
    expect(nextDeliveryBatch(batches)?.seq).toBe(2);
  });

  it("đợt đã đóng không phải đợt tới; mọi đợt đã xong hoặc đơn không có đợt → null", () => {
    expect(nextDeliveryBatch([batch(1, "CLOSED"), batch(2, "READY")])?.seq).toBe(2);
    expect(nextDeliveryBatch([batch(1, "DELIVERED"), batch(2, "CLOSED")])).toBeNull();
    expect(nextDeliveryBatch([])).toBeNull();
  });
});
