/**
 * "Báo giá lại" on the order header (B3.1, BR-Q23; HOP-DONG-API 18/12 §2.4): an item of the "⋯" menu for any order not
 * cancelled, to holders of `sales-pricing-requests:CREATE`; it opens the pricing request create screen with
 * `fromOrderId`.
 */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, ORDER_PERMISSIONS, PRICING_REQUEST_PERMISSIONS } from "@/constants";
import "@/test/jsdom-popover";

import { apiOrder } from "../__fixtures__/order";
import {
  mockOrderApiGet,
  ORDER_MORE_ACTIONS,
  orderActionOrNull,
  renderOrderScreen,
} from "../__fixtures__/render";
import { OrderActionCard } from "../components/OrderActionCard";
import { toOrder } from "../order-mapper";

import type { PermissionCode } from "@/lib/auth";
import type { OrderDto } from "../types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
});

const SALES: PermissionCode[] = [
  ORDER_PERMISSIONS.viewPage,
  ORDER_PERMISSIONS.read,
  PRICING_REQUEST_PERMISSIONS.create,
];
/** The card decides from its `can` prop: when it offers nothing, RequoteAction is never mounted. */
async function permissionsSettled() {
  await waitFor(() =>
    expect(screen.getByRole("region", { name: "Thao tác đơn" })).toBeInTheDocument(),
  );
}
const READ_ONLY: PermissionCode[] = [ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.read];

function renderCard(dto: OrderDto, permissions: PermissionCode[]) {
  mockOrderApiGet(permissions, {});
  const can = (code: PermissionCode) => permissions.includes(code);
  renderOrderScreen(<OrderActionCard order={toOrder(dto)} can={can} />);
}

describe("OrderActionCard — Báo giá lại", () => {
  it("order not cancelled, Sales: in the menu, a link to the create screen with fromOrderId", async () => {
    renderCard(apiOrder, SALES);
    await permissionsSettled();
    fireEvent.click(screen.getByRole("button", { name: ORDER_MORE_ACTIONS }));
    expect(await screen.findByRole("link", { name: "Báo giá lại" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.pricingRequests.create({ fromOrderId: apiOrder.orderId }),
    );
  });

  it("a cancelled order: not offered (BE refuses CANCELLED)", async () => {
    renderCard({ ...apiOrder, status: "CANCELLED" }, SALES);
    await permissionsSettled();
    expect(await orderActionOrNull("Báo giá lại")).toBeNull();
  });

  it("without sales-pricing-requests:CREATE: not offered", async () => {
    renderCard(apiOrder, READ_ONLY);
    await permissionsSettled();
    expect(await orderActionOrNull("Báo giá lại")).toBeNull();
  });
});
