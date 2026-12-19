import { describe, expect, it } from "vitest";

import { CUSTOMER_FAULT_FEE_LABELS as L } from "@/constants";

describe("Chốt 19/12: no fee is entered on a cancelled order", () => {
  it("the 409 has its own sentence and reloads the list (the row has left it)", () => {
    expect(L.errors.ORDER_FEE_ENTRY_ORDER_CANCELLED).toContain("Đơn đã hủy");
    expect(L.staleCodes).toContain("ORDER_FEE_ENTRY_ORDER_CANCELLED");
  });
});
