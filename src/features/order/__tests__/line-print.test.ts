/** FE-02 §B9 (BO-15): `lines[].print` của `GET /orders/{id}` phải đi qua mapper sang model, vắng → null. */

import { describe, expect, it } from "vitest";

import { apiOrder } from "../__fixtures__/order";
import { toOrder } from "../order-mapper";

const PRINT = {
  methodCode: "SCREEN",
  methodName: "In lụa",
  layout: "ONE_SIDE",
  colourCount: 2,
  plateCount: 3,
  minOrderQuantity: 1000,
  leadTimeDays: null,
  belowMinimum: true,
};

describe("Dòng đơn — mapper giữ print", () => {
  it("DTO có print → model có print; vắng → null", () => {
    const lines = apiOrder.lines.map((line) => ({ ...line, print: PRINT }));
    expect(toOrder({ ...apiOrder, lines }).lines[0]?.print).toMatchObject({
      methodName: "In lụa",
      belowMinimum: true,
    });
    expect(toOrder(apiOrder).lines[0]?.print).toBeNull();
  });
});
