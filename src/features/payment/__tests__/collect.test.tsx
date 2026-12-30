/** Tab "Cần thu" of the installments page: who has to pay now, gathered by customer (owner, 29/12/2026). */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CHAT_PERMISSIONS } from "@/constants";
import { addDays } from "@/lib/date-range";
import { apiError, bePage } from "@/test/api-screen";

import { InstallmentList } from "..";
import { groupByCustomer } from "../collect";
import { todayInVietnam } from "../input-schemas";
import { installmentDtoSchema } from "../schemas";
import {
  ACCOUNTANT_GRANTS,
  SALES_GRANTS,
  installmentJson,
  mockPaymentApi,
  renderPaymentScreen,
} from "../__fixtures__/screen";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

beforeEach(() => nav.push.mockReset());
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const day = (offset: number) => addDays(todayInVietnam(), offset);
const anPhat = { customerId: "cust-9", customerName: "Công ty An Phát", customerCode: "KH-009" };
const binhMinh = {
  customerId: "cust-7",
  customerName: "Công ty Bình Minh",
  customerCode: "KH-007",
};
/** Bình Minh is late longest; An Phát has a late one, one due tomorrow and one to collect before a delivery. */
const LATE_9 = installmentJson({
  ...binhMinh,
  installmentId: "late-9",
  contractNumber: "HD-7",
  seq: 1,
  milestone: "AFTER_DELIVERY",
  dueDate: day(-9),
  overdue: true,
  outstanding: 9_000_000,
});
const LATE_2 = installmentJson({
  ...anPhat,
  installmentId: "late-2",
  contractNumber: "HD-9A",
  seq: 1,
  milestone: "ON_SIGNING",
  dueDate: day(-2),
  overdue: true,
  status: "PARTIALLY_PAID",
  amount: 8_000_000,
  paidAmount: 1_000_000,
  outstanding: 7_000_000,
});
const TOMORROW = installmentJson({
  ...anPhat,
  installmentId: "tomorrow",
  contractNumber: "HD-9B",
  seq: 1,
  milestone: "ON_SIGNING",
  dueDate: day(1),
  outstanding: 3_000_000,
});
const BEFORE = installmentJson({
  ...anPhat,
  installmentId: "before",
  contractNumber: "HD-9A",
  seq: 2,
  dueDate: undefined,
  outstanding: 4_000_000,
});

const paramsOf = (call: unknown[]) => (call[1] as { params: URLSearchParams }).params;
type Api = ReturnType<typeof mockPaymentApi>;
const calls = (api: Api) =>
  api.get.mock.calls.filter(([url]) => url === "/installments").map(paramsOf);
/** The BE's two answers: with a day (`dueBefore`), and before a delivery (`milestone`). */
const twoLists = {
  "/installments": (raw: unknown) => {
    const params = raw as URLSearchParams;
    if (params.has("dueBefore")) return bePage([LATE_9, LATE_2, TOMORROW]);
    return bePage(params.get("milestone") === "BEFORE_DELIVERY" ? [BEFORE] : []);
  },
};
const bodyRows = async () => {
  await screen.findByRole("link", { name: "Công ty An Phát" });
  return screen.getAllByRole("row").slice(1);
};

describe("groupByCustomer", () => {
  const parse = (rows: unknown[]) => rows.map((row) => installmentDtoSchema.parse(row));

  it("puts the customer late longest first, a customer's lines together by day, the one without a day last", () => {
    const rows = groupByCustomer(parse([BEFORE, TOMORROW, LATE_2, LATE_9]));
    expect(rows.map((r) => [r.installment.installmentId, r.span, r.total])).toEqual([
      ["late-9", 1, 9_000_000],
      ["late-2", 3, 14_000_000],
      ["tomorrow", 0, 14_000_000],
      ["before", 0, 14_000_000],
    ]);
  });

  it("keeps an installment held by both lists once, and never adds two currencies", () => {
    const dollars = { ...TOMORROW, installmentId: "usd", currency: "USD" };
    const rows = groupByCustomer(parse([TOMORROW, TOMORROW, dollars]));
    expect(rows.map((r) => [r.installment.installmentId, r.span, r.total])).toEqual([
      ["tomorrow", 1, 3_000_000],
      ["usd", 1, 3_000_000],
    ]);
  });
});

describe("InstallmentList — opens on 'Cần thu'", () => {
  it("asks for what is owed and due within the week, and for what is owed before a delivery", async () => {
    const api = mockPaymentApi(ACCOUNTANT_GRANTS, { get: twoLists });
    renderPaymentScreen(<InstallmentList />);
    await bodyRows();
    expect(screen.getByRole("tab", { name: "Cần thu" })).toHaveAttribute("aria-selected", "true");
    expect(calls(api).map((params) => Object.fromEntries(params))).toEqual([
      { page: "0", size: "200", sort: "dueDate,asc", owing: "true", dueBefore: day(7) },
      {
        page: "0",
        size: "200",
        sort: "createdAt,asc",
        owing: "true",
        milestone: "BEFORE_DELIVERY",
      },
    ]);
  });

  it("names each customer once beside all of the customer's lines, with their sum; days in words", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, { get: twoLists });
    renderPaymentScreen(<InstallmentList />);
    const [first, second, third, fourth] = await bodyRows();
    expect(within(first!).getByRole("link", { name: "Công ty Bình Minh" })).toHaveAttribute(
      "href",
      "/admin/payment/receivables/cust-7",
    );
    expect(within(first!).getByText("Quá hạn 9 ngày")).toBeInTheDocument();
    // One line: the amount beside it is the sum
    expect(within(first!).queryByText(/tổng/)).not.toBeInTheDocument();

    const customer = within(second!).getByRole("link", { name: "Công ty An Phát" });
    expect(customer.closest("td")).toHaveAttribute("rowspan", "3");
    expect(within(second!).getByText(/^3 đợt · tổng 14\.000\.000/)).toBeInTheDocument();
    expect(within(second!).getByText(/^7\.000\.000/)).toBeInTheDocument();
    expect(within(second!).getByText(/^Đã thu 1\.000\.000/)).toBeInTheDocument();
    expect(within(third!).getByText("Còn 1 ngày")).toBeInTheDocument();
    expect(within(fourth!).getByText("Trước giao đợt 1")).toBeInTheDocument();
    expect(screen.getAllByText("Công ty An Phát")).toHaveLength(1);
    expect(screen.getByText("4 đợt của 2 khách")).toBeInTheDocument();
  });

  it("sums the three groups apart; pressing one is a link that keeps only its installments, pressing it again shows all", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, { get: twoLists });
    const view = renderPaymentScreen(<InstallmentList />);
    await bodyRows();
    const strip = () => within(screen.getByRole("region", { name: "Tiền cần thu" }));
    const late = strip().getByRole("link", { name: /Quá hạn/ });
    expect(late).toHaveTextContent(/16\.000\.000/);
    expect(late).toHaveTextContent("2 đợt");
    expect(late).toHaveAttribute("href", "/admin/payment/installments?due=overdue");
    expect(strip().getByRole("link", { name: /trong 7 ngày/ })).toHaveTextContent(/3\.000\.000/);
    expect(strip().getByRole("link", { name: /trong 7 ngày/ })).toHaveTextContent("1 đợt");
    expect(strip().getByRole("link", { name: /trước khi giao/ })).toHaveTextContent(/4\.000\.000/);
    view.unmount();

    renderPaymentScreen(<InstallmentList />, "?due=overdue");
    const rows = await bodyRows();
    expect(rows).toHaveLength(2);
    // An Phát's own sum follows what is shown, and one line needs none
    expect(within(rows[1]!).queryByText(/tổng/)).not.toBeInTheDocument();
    // The strip still counts all three groups
    expect(strip().getByRole("link", { name: /trong 7 ngày/ })).toHaveTextContent(/3\.000\.000/);
    expect(strip().getByRole("link", { name: /Quá hạn/ })).toHaveAttribute(
      "href",
      "/admin/payment/installments",
    );
  });

  it("the accountant records a receipt from the row itself; the row opens the installment", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, { get: twoLists });
    renderPaymentScreen(<InstallmentList />);
    const rows = await bodyRows();
    await userEvent.click(within(rows[1]!).getByText("Quá hạn 2 ngày"));
    expect(nav.push).toHaveBeenCalledWith("/admin/payment/installments/late-2");
    nav.push.mockClear();
    await userEvent.click(within(rows[1]!).getByRole("button", { name: /^Lập phiếu thu HD-9A/ }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("Lập phiếu thu: Công ty An Phát");
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("sales has no receipt button and no empty column for it, and may open the customer's chat", async () => {
    mockPaymentApi([...SALES_GRANTS, CHAT_PERMISSIONS.viewPage], { get: twoLists });
    renderPaymentScreen(<InstallmentList />);
    await bodyRows();
    expect(screen.queryByRole("button", { name: /Lập phiếu thu/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Thao tác" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Mở chat" })).toHaveLength(2);
  });

  it("the search goes to both lists as search=, under its own key in the address", async () => {
    const api = mockPaymentApi(ACCOUNTANT_GRANTS, { get: twoLists });
    renderPaymentScreen(<InstallmentList />);
    await bodyRows();
    await userEvent.type(screen.getByRole("textbox", { name: /Tìm theo khách/ }), "An Phát");
    await waitFor(() =>
      expect(
        calls(api)
          .slice(-2)
          .map((params) => params.get("search")),
      ).toEqual(["An Phát", "An Phát"]),
    );
    expect(screen.getByRole("tab", { name: "Cần thu" })).toHaveAttribute("aria-selected", "true");
  });

  it("nothing to collect, and no access, each say so in words", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, { get: { "/installments": () => bePage([]) } });
    const view = renderPaymentScreen(<InstallmentList />);
    expect(await screen.findByText("Không có đợt nào cần thu")).toBeInTheDocument();
    view.unmount();
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/installments": () => {
          throw apiError(500, "INTERNAL_ERROR");
        },
      },
    });
    renderPaymentScreen(<InstallmentList />);
    expect(await screen.findByRole("button", { name: /Thử lại|Tải lại/ })).toBeInTheDocument();
    // No sum of zero while the amounts are not known
    expect(screen.queryByRole("region", { name: "Tiền cần thu" })).not.toBeInTheDocument();
    expect(screen.queryByText("Không có đợt nào cần thu")).not.toBeInTheDocument();
  });

  it("says that only the first installments are shown when the BE holds more than one page", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: { "/installments": () => ({ ...bePage([LATE_9]), totalElements: 300, hasNext: true }) },
    });
    renderPaymentScreen(<InstallmentList />);
    expect(await screen.findByText("Đang hiện 1 đợt, xem đủ ở Tất cả đợt")).toBeInTheDocument();
  });
});

describe("InstallmentList — links that name filters still open the full list", () => {
  it("?owing=true&overdue=true (home page) shows the list, and clearing the filters stays in it", async () => {
    const api = mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: { "/installments": () => bePage([LATE_9]) },
    });
    renderPaymentScreen(<InstallmentList />, "?owing=true&overdue=true");
    await screen.findByText("Công ty Bình Minh");
    const tab = screen.getByRole("tab", { name: "Tất cả đợt" });
    expect(tab).toHaveAttribute("aria-selected", "true");
    expect(calls(api)).toHaveLength(1);
    expect(Object.fromEntries(calls(api)[0]!)).toMatchObject({ owing: "true", overdue: "true" });
    await userEvent.click(screen.getByRole("button", { name: "Đặt lại" }));
    await waitFor(() => expect(calls(api).at(-1)?.has("owing")).toBe(false));
    expect(tab).toHaveAttribute("aria-selected", "true");
  });

  it("going to 'Cần thu' drops the filters of the list from the address", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, { get: twoLists });
    const updates: string[] = [];
    renderPaymentScreen(<InstallmentList />, "?view=installments&status=PAID", (event) =>
      updates.push(event.queryString),
    );
    await userEvent.click(await screen.findByRole("tab", { name: "Cần thu" }));
    await bodyRows();
    expect(updates.at(-1)).toBe("");
  });
});
