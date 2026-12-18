/**
 * "Báo giá lại" on the order header (B3.1, BR-Q23; BE `RequoteService.fromOrder`): an item of the "⋯" menu for any order
 * not cancelled, to holders of `sales-quotes:CREATE`; it sends `fromOrderId` and opens the new draft.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_PERMISSIONS, QUOTE_PERMISSIONS } from "@/constants";
import { api } from "@/lib/api/client";
import "@/test/jsdom-popover";

import { apiOrder } from "../__fixtures__/order";
import { mockOrderApiGet, orderActionOrNull, renderOrderScreen } from "../__fixtures__/render";
import { OrderActionCard } from "../components/OrderActionCard";
import { toOrder } from "../order-mapper";

import type { PermissionCode } from "@/lib/auth";
import type { OrderDto } from "../types";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

const SALES: PermissionCode[] = [
  ORDER_PERMISSIONS.viewPage,
  ORDER_PERMISSIONS.read,
  QUOTE_PERMISSIONS.create,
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
  it("order not cancelled, Sales: in the menu; confirming sends fromOrderId and opens the draft", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({
      data: { quote: { id: "q-new", quoteNumber: "QT-20261218-0002" } },
    });
    renderCard(apiOrder, SALES);
    // RequoteAction reads the permissions itself (useCan): wait for them
    let item: HTMLElement | null = null;
    await waitFor(async () => {
      item = await orderActionOrNull("Báo giá lại");
      expect(item).not.toBeNull();
    });
    await userEvent.click(item as unknown as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(`Báo giá lại từ ${apiOrder.orderNumber}`)).toBeVisible();
    await userEvent.click(within(dialog).getByRole("button", { name: "Lập nháp" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/quotes/q-new"));
    expect(post).toHaveBeenCalledWith("/quotes/requotes", {
      fromOrderId: apiOrder.orderId,
      requestId: expect.any(String),
      customerId: apiOrder.customerId,
    });
  });

  it("a cancelled order: not offered (BE refuses CANCELLED)", async () => {
    renderCard({ ...apiOrder, status: "CANCELLED" }, SALES);
    await permissionsSettled();
    expect(await orderActionOrNull("Báo giá lại")).toBeNull();
  });

  it("without sales-quotes:CREATE (Accountant, Sales Manager): not offered", async () => {
    renderCard(apiOrder, READ_ONLY);
    await permissionsSettled();
    expect(await orderActionOrNull("Báo giá lại")).toBeNull();
  });
});
