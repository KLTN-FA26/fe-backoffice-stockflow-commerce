import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { SALES_OWNER_READ } from "@/test/sales-owner-screen";

import { contractSent } from "../__fixtures__/contract";
import { apiOrder } from "../__fixtures__/order";
import {
  clickOrderDetailTab,
  mockOrderApiGet,
  ORDER_PERMISSION_SETS,
  orderAction,
  renderOrderScreen,
} from "../__fixtures__/render";

import { OrderDetail } from "./OrderDetail";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const DETAIL_PATH = `/orders/${apiOrder.orderId}`;
const OWNER_URL = `/customers/${apiOrder.customerId}/sales-owner`;

describe("OrderDetail — Sale phụ trách khách (KE-HOACH BR-S13)", () => {
  it("BR-S13: việc vận hành (huỷ, giữ đơn) không bị chặn dù khách do Sale khác phụ trách", async () => {
    const permissions: PermissionCode[] = [...ORDER_PERMISSION_SETS.salesStaff, SALES_OWNER_READ];
    mockOrderApiGet(permissions, {
      [DETAIL_PATH]: () => ({ ...apiOrder, status: "PICKING" }),
      [OWNER_URL]: () => ({
        customerId: apiOrder.customerId,
        salesOwnerId: "someone-else",
        salesOwnerName: "Trần Văn Sales",
        active: true,
        state: "ASSIGNED",
      }),
    });
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });
    expect(await orderAction("Huỷ đơn")).toBeEnabled();
    expect(await orderAction("Giữ đơn")).toBeEnabled();
    expect(screen.queryByText(/Khách này do .* phụ trách/)).not.toBeInTheDocument();
  });

  it("BR-S07: đơn đã qua hợp đồng chỉ hỏi người phụ trách khi mở tab hợp đồng, và ở đó vẫn nói đang lo thay ai", async () => {
    const permissions: PermissionCode[] = [
      ...ORDER_PERMISSION_SETS.salesStaff,
      SALES_CONTRACT_PERMISSIONS.read,
      SALES_CONTRACT_PERMISSIONS.update,
      SALES_OWNER_READ,
    ];
    const get = mockOrderApiGet(permissions, {
      [DETAIL_PATH]: () => ({ ...apiOrder, status: "PICKING" }),
      [`${DETAIL_PATH}/contract`]: () => ({
        ...contractSent,
        orderId: apiOrder.orderId,
        orderNumber: apiOrder.orderNumber,
        status: "SIGNED",
      }),
      [OWNER_URL]: () => ({
        customerId: apiOrder.customerId,
        salesOwnerId: "someone-else",
        salesOwnerName: "Trần Văn Sales",
        active: true,
        state: "ASSIGNED",
        cover: { userId: "u-test", name: "Test", until: "2099-12-05" },
      }),
    });
    const asked = () => get.mock.calls.filter(([url]) => url === OWNER_URL).length;
    await act(async () => {
      renderOrderScreen(
        <OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />,
        "?tab=delivery",
      );
    });
    // The contract itself is read with the page: its number stands in the order's head
    expect(await screen.findByText(contractSent.contractNumber)).toBeInTheDocument();
    expect(asked()).toBe(0);
    clickOrderDetailTab("Hợp đồng & thanh toán");
    expect(
      await screen.findByText("Bạn đang lo thay cho Trần Văn Sales tới 05/12/2099"),
    ).toBeInTheDocument();
    expect(asked()).toBe(1);
  });
});
