import { afterEach, describe, expect, it } from "vitest";

import { seedDemoWalkthrough } from "./mock-demo-walkthrough";
import { liveSupplementOfOrder } from "./mock-quote-supplement";
import { mockQuotes, resetQuoteMockStore } from "./mock-quote-store";
import { WF02_SEED_ORDERS } from "./mock-contract-orders";

afterEach(() => resetQuoteMockStore());

describe("seedDemoWalkthrough", () => {
  it("opens QT-20261120-9001-BS1 on the demo order, once", () => {
    seedDemoWalkthrough();
    seedDemoWalkthrough();
    const supplement = liveSupplementOfOrder(WF02_SEED_ORDERS.demo.orderId);
    expect(supplement?.quoteNumber).toBe("QT-20261120-9001-BS1");
    expect(mockQuotes().filter((q) => q.quoteNumber.endsWith("-BS1"))).toHaveLength(1);
  });
});
