/**
 * WF-04 #13: cột "Đơn" của danh sách task là link sang chi tiết đơn — chỉ khi người xem đọc được đơn (sales-orders:READ).
 */
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES } from "@/constants";

import { IDENTITIES, mockFulfillmentApi, renderFulfillmentScreen } from "../__fixtures__/render";
import { ORDER_ID, apiTask, bePage } from "../__fixtures__/task";
import { PickingList } from "./TaskList";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const ORDER_NUMBER = "SO-20261010-000431";

function renderAs(identity: Parameters<typeof mockFulfillmentApi>[0]) {
  mockFulfillmentApi(identity, {
    "/fulfillment/tasks": () => bePage([apiTask({ orderNumber: ORDER_NUMBER })]),
  });
  renderFulfillmentScreen(<PickingList />);
}

describe("Danh sách task — cột Đơn", () => {
  it("đọc được đơn → số đơn là link tới chi tiết đơn", async () => {
    renderAs(IDENTITIES.orderCoordinator);
    expect(await screen.findByRole("link", { name: ORDER_NUMBER })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.detail(ORDER_ID),
    );
  });

  it("không đọc được đơn (nhân viên kho) → chỉ là chữ, không link", async () => {
    renderAs(IDENTITIES.warehouseStaff);
    expect(await screen.findByText(ORDER_NUMBER)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: ORDER_NUMBER })).toBeNull();
  });
});
