import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { OrderShipments } from "./OrderShipments";

import type { Order } from "../types";

const LINE = "9f0e1d2c-aaaa-4bbb-8ccc-dddd00001111";

afterEach(() => vi.restoreAllMocks());

describe("Lô giao của đơn", () => {
  it("each line says how many pieces left in it, with separators and the unit", () => {
    mockApi("SALES_STAFF", { get: {} });
    renderScreen(
      <OrderShipments
        order={{
          orderId: "o-1",
          orderNumber: "SO-1",
          status: "Shipped",
          version: 1,
          lines: [{ lineId: LINE, sku: "LY-GIAY-12OZ" }] as Order["lines"],
          shipments: [
            {
              shipmentId: "s-1",
              status: "HANDED_OVER",
              handedOverAt: "2026-12-24T02:00:00Z",
              outcomeAt: null,
              failureReason: null,
              lines: [{ lineId: LINE, quantity: 20_000 }],
              lostClosable: false,
            },
          ],
        }}
      />,
      "SALES_STAFF",
    );
    const lot = within(screen.getByRole("region", { name: "Lô giao" }));
    expect(lot.getByText("LY-GIAY-12OZ").closest("li")).toHaveTextContent("LY-GIAY-12OZ20.000 cái");
  });
});
