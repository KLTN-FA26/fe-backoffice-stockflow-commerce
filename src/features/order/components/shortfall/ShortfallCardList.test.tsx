import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, QUOTE_PERMISSIONS } from "@/constants";

import {
  ORDER_PERMISSION_SETS,
  mockOrderApiGet,
  renderOrderScreen,
} from "../../__fixtures__/render";
import { ShortfallCardList } from "./ShortfallCardList";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

const LIST_PATH = "/orders/shortfall-cards";
const SALES = [...ORDER_PERMISSION_SETS.salesStaff, QUOTE_PERMISSIONS.create];

const card = (patch: Record<string, unknown> = {}) => ({
  cardId: "card-1",
  code: "GT-20261201-0001",
  orderId: "o-1",
  orderNumber: "SO-20261101-000001",
  shipmentId: "s-1",
  shipmentCode: "SH-20261130-0001",
  deliveredOn: "2026-11-30",
  status: "ANSWERED",
  missingCartons: 3,
  aboveThreshold: false,
  options: [{ choice: "REDUCE", available: true }],
  choice: "REDUCE",
  ...patch,
});
const WAITING = card({
  cardId: "card-2",
  orderId: "o-2",
  orderNumber: "SO-20261101-000002",
  shipmentCode: "SH-20261201-0002",
  status: "SENT",
  missingCartons: 5,
  choice: undefined,
  chooseDueOn: "2026-12-05",
});

type Params = { status: string; responsibleToMe?: boolean };

async function open(searchParams = "", cards: readonly { status: string }[] = [card(), WAITING]) {
  const spy = mockOrderApiGet(SALES, {
    [LIST_PATH]: () => {
      const { status } = (spy.mock.calls.at(-1)?.[1] as { params: Params }).params;
      return cards.filter((row) => row.status === status);
    },
  });
  await act(async () => {
    renderOrderScreen(<ShortfallCardList />, searchParams);
  });
  return spy;
}

const asked = (spy: Awaited<ReturnType<typeof open>>) =>
  spy.mock.calls
    .filter(([url]) => url === LIST_PATH)
    .map(([, config]) => (config as { params: Params }).params);

describe("Thẻ giao thiếu", () => {
  it("two tabs, each telling how many cards wait there; opens on what is ready to carry out", async () => {
    await open();
    const ready = await screen.findByRole("tab", { name: /Chờ thực hiện/ });
    expect(ready).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(ready).toHaveTextContent("1"));
    expect(screen.getByRole("tab", { name: /Chờ chọn hướng/ })).toHaveTextContent("1");
    expect(await screen.findByText("Bớt")).toBeInTheDocument();
    expect(screen.queryByText("SO-20261101-000002")).toBeNull();
  });

  it("the other tab shows the date to choose by; a card opens its block on the order, the number the order", async () => {
    await open();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("tab", { name: /Chờ chọn hướng/ }));
    const table = await screen.findByRole("table");
    expect(await within(table).findByText("05/12/2026")).toBeInTheDocument();
    expect(within(table).getByRole("link", { name: "Giao thiếu 5 thùng" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.shortfallCardsOf("o-2"),
    );
    expect(within(table).getByRole("link", { name: "SO-20261101-000002" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.detail("o-2"),
    );
    await user.click(within(table).getByText("05/12/2026"));
    expect(push).toHaveBeenCalledWith(ADMIN_ROUTES.orders.shortfallCardsOf("o-2"));
  });

  it("opens on every customer; 'Khách của tôi' narrows both tabs", async () => {
    const spy = await open();
    await screen.findByText("SO-20261101-000001");
    expect(asked(spy).every((params) => params.responsibleToMe === undefined)).toBe(true);
    await userEvent.setup().click(await screen.findByRole("switch", { name: "Khách của tôi" }));
    await waitFor(() =>
      expect(
        asked(spy)
          .filter((params) => params.responsibleToMe)
          .map((params) => params.status)
          .toSorted(),
      ).toEqual(["ANSWERED", "SENT"]),
    );
  });

  it("tells an empty queue from a search that finds nothing", async () => {
    await open("?status=SENT", [card()]);
    expect(await screen.findByText("Không có thẻ nào chờ chọn hướng")).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: /Chờ thực hiện/ }));
    await screen.findByText("SO-20261101-000001");
    await user.type(screen.getByRole("textbox", { name: /Tìm theo mã đơn/ }), "999");
    expect(await screen.findByText("Không có thẻ nào khớp ô tìm hoặc bộ lọc.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bỏ bộ lọc" }));
    expect(await screen.findByText("SO-20261101-000001")).toBeInTheDocument();
  });
});
