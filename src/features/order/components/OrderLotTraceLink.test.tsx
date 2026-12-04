/**
 * "Truy xuất lô" trên trang đơn (HOP-DONG-API-1 §E5): link sang `/admin/inventory/lots?orderId=` chỉ cho người có
 * `inventory-lot-traces:VIEW_PAGE` (Sale giữ mã này — KE-HOACH §2.5); người khác không thấy link.
 */
import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES } from "@/constants";
import { LOT_TRACE_PERMISSIONS } from "@/constants/permissions";

import { OrderDetail } from "./OrderDetail";

import { DETAIL_PATH, HISTORY_PATH } from "../__fixtures__/detail";
import { apiOrder, apiOrderAt } from "../__fixtures__/order";
import {
  mockOrderApiGet,
  openOrderDetailTabInFile,
  ORDER_PERMISSION_SETS,
  renderOrderScreen,
} from "../__fixtures__/render";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

openOrderDetailTabInFile("delivery");

async function renderOrder(permissions: readonly PermissionCode[], status = "READY_TO_FULFILL") {
  mockOrderApiGet(permissions, {
    [DETAIL_PATH]: () => apiOrderAt(status as Parameters<typeof apiOrderAt>[0]),
    [HISTORY_PATH]: () => [],
  });
  await act(async () => {
    renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
  });
  await screen.findByRole("heading", { name: apiOrder.orderNumber });
}

const LOT_TRACE = [LOT_TRACE_PERMISSIONS.viewPage, LOT_TRACE_PERMISSIONS.read];

describe("Truy xuất lô trên trang đơn — gate inventory-lot-traces:VIEW_PAGE", () => {
  it("Sale (có VIEW_PAGE) → link sang màn lô, điền sẵn orderId", async () => {
    await renderOrder([...ORDER_PERMISSION_SETS.salesStaff, ...LOT_TRACE]);
    expect(await screen.findByRole("link", { name: /Truy xuất lô/ })).toHaveAttribute(
      "href",
      `${ADMIN_ROUTES.lots.list}?orderId=${apiOrder.orderId}`,
    );
  });

  it.each([
    ["quản lý kho (không có mã lô)", ORDER_PERMISSION_SETS.warehouseManager],
    ["người chỉ đọc đơn", ORDER_PERMISSION_SETS.readOnly],
  ])("%s → không có link", async (_name, permissions) => {
    await renderOrder(permissions);
    expect(screen.queryByRole("link", { name: /Truy xuất lô/ })).not.toBeInTheDocument();
  });

  it("đơn chưa qua hợp đồng (Nháp) → chưa có lô để truy, không có link", async () => {
    await renderOrder([...ORDER_PERMISSION_SETS.salesStaff, ...LOT_TRACE], "DRAFT");
    expect(screen.queryByRole("link", { name: /Truy xuất lô/ })).not.toBeInTheDocument();
  });
});
