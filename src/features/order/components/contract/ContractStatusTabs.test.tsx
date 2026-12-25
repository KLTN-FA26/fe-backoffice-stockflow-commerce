/** The queues of the contracts list: one press filters it, a link opens on the right one, an empty queue says so. */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { CONTRACT_ESIGN_PATHS as P } from "@/constants/contract-esign";
import { todayIso } from "@/lib/date-range";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { ContractList } from "./ContractList";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockClear();
  localStorage.clear();
});

const ORDER_ID = "11111111-1111-4111-8111-111111111111";
const CUSTOMER_ID = "22222222-2222-4222-8222-222222222222";
const contract = (over: Record<string, unknown> = {}) => ({
  orderId: ORDER_ID,
  contractId: "33333333-3333-4333-8333-333333333333",
  contractNumber: "HD-2026-0007",
  orderNumber: "SO-2026-0007",
  customerId: CUSTOMER_ID,
  customerName: "Công ty Sao Mai",
  status: "SENT",
  signBy: "2027-01-05",
  totalAmount: 12_000_000,
  ...over,
});

function open(rows: unknown[], search = "", role: "SALES_STAFF" | "SALES_MANAGER" = "SALES_STAFF") {
  const lists: URLSearchParams[] = [];
  mockApi(
    role,
    {
      get: {
        [P.list]: (query) => {
          if (query instanceof URLSearchParams) lists.push(query);
          return bePage(rows);
        },
        "/customers/sales-agents": () => [],
      },
    },
    { extra: [SALES_CONTRACT_PERMISSIONS.read, "chat-conversations:VIEW_PAGE"] },
  );
  renderScreen(<ContractList />, role, search);
  return { last: () => lists.at(-1) };
}

const tab = (name: string) => screen.findByRole("tab", { name });

describe("Contracts list — queues", () => {
  it("opens on every contract; a tab sends its filter and is lit; 'Tất cả' takes it back", async () => {
    const { last } = open([contract()]);
    expect(await tab("Tất cả")).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(last()?.getAll("status")).toEqual([]));

    await userEvent.click(await tab("Chờ khách ký"));
    await waitFor(() => expect(last()?.getAll("status")).toEqual(["SENT"]));
    expect(await tab("Chờ khách ký")).toHaveAttribute("aria-selected", "true");

    // The filters of one tab never stay behind in the next
    await userEvent.click(await tab("Quá hạn ký"));
    await waitFor(() => expect(last()?.get("signByBefore")).toBe(todayIso()));
    expect(last()?.getAll("status")).toEqual([]);

    await userEvent.click(await tab("Chờ duyệt điều khoản"));
    await waitFor(() => expect(last()?.get("termsReview")).toBe("PENDING"));
    expect(last()?.has("signByBefore")).toBe(false);

    await userEvent.click(await tab("Tất cả"));
    expect(await tab("Tất cả")).toHaveAttribute("aria-selected", "true");
  });

  it.each([
    ["?status=SENT", "Chờ khách ký"],
    ["?status=CUSTOMER_SIGNED&responsibleToMe=true", "Chờ công ty ký"],
    ["?status=DRAFT", "Nháp"],
  ])("a link %s opens on '%s'", async (search, name) => {
    open([contract()], search);
    expect(await tab(name)).toHaveAttribute("aria-selected", "true");
  });

  it("a combination no tab stands for lights none; its chips tell what is on", async () => {
    open([contract()], "?status=DRAFT&termsReview=REJECTED");
    await tab("Tất cả");
    for (const shown of screen.getAllByRole("tab")) {
      expect(shown).toHaveAttribute("aria-selected", "false");
    }
    expect(screen.getByRole("button", { name: "Xoá Trạng thái" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xoá Điều khoản" })).toBeInTheDocument();
  });

  it("an empty queue has nothing waiting; an empty search did not find anything", async () => {
    open([], "?status=SENT");
    expect(await screen.findByText("Không có hợp đồng nào chờ khách ký")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bỏ bộ lọc" })).toBeNull();
    await userEvent.type(
      screen.getByPlaceholderText("Tìm theo mã hợp đồng, đơn hàng hoặc khách hàng"),
      "HD-9",
    );
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bỏ bộ lọc" })).toBeInTheDocument();
  });
});

describe("Contracts list — rows", () => {
  it("the date under the status is the one its state is about", async () => {
    open([
      contract(),
      contract({
        contractId: "44444444-4444-4444-8444-444444444444",
        contractNumber: "HD-2026-0008",
        status: "CUSTOMER_SIGNED",
        customerSignedAt: "2026-12-20T03:00:00Z",
      }),
      contract({
        contractId: "55555555-5555-4555-8555-555555555555",
        contractNumber: "HD-2026-0009",
        status: "DRAFT",
        signBy: null,
      }),
    ]);
    const row = async (code: string) =>
      (await screen.findByRole("link", { name: code })).closest("tr") as HTMLElement;
    expect(within(await row("HD-2026-0007")).getByText("Hạn ký 05/01/2027")).toBeInTheDocument();
    expect(within(await row("HD-2026-0008")).getByText("Khách ký 20/12/2026")).toBeInTheDocument();
    expect(within(await row("HD-2026-0009")).queryByText(/Hạn ký|ký \d/)).toBeNull();
    expect(screen.queryByRole("columnheader", { name: "Hạn ký" })).toBeNull();
  });

  it("the row opens the contract of its order; its menu also has the order and the customer's chat", async () => {
    open([contract()]);
    const link = await screen.findByRole("link", { name: "HD-2026-0007" });
    expect(link).toHaveAttribute("href", ADMIN_ROUTES.orders.contract(ORDER_ID));
    await userEvent.click(within(link.closest("tr") as HTMLElement).getByText("Đã gửi"));
    expect(push).toHaveBeenCalledWith(ADMIN_ROUTES.orders.contract(ORDER_ID));

    await userEvent.click(screen.getByRole("button", { name: "Thao tác với HD-2026-0007" }));
    const menu = await screen.findByRole("dialog");
    expect(within(menu).getByRole("link", { name: "Mở đơn" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.detail(ORDER_ID),
    );
    expect(within(menu).getByRole("link", { name: "Mở chat" })).toHaveAttribute(
      "href",
      `/admin/chat?customerId=${CUSTOMER_ID}`,
    );
  });

  it("'Tôi' among the owners is for who looks after customers", async () => {
    open([contract()], "", "SALES_MANAGER");
    await screen.findByRole("link", { name: "HD-2026-0007" });
    await userEvent.click(screen.getByRole("button", { name: "Bộ lọc" }));
    expect(
      await screen.findByRole("option", { name: "Sắp hết hạn ký (7 ngày)" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Tôi" })).toBeNull();
  });
});
