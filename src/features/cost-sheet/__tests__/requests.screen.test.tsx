import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { AskCostButton } from "../components/AskCostButton";
import { CostRequestList } from "../components/queue/CostRequestList";
import { QuoteRequestCosting } from "../components/quote-request/QuoteRequestCosting";
import { GRANTS, QUOTE_REQUEST_ID, REQUEST_ID, request, sheet } from "./fixtures";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

const openMenu = async (sku: string) => {
  const row = (await screen.findByText(sku)).closest("tr") as HTMLElement;
  await userEvent.click(within(row).getByRole("button", { name: `Thao tác — ${sku}` }));
};

describe("Chờ giá vốn — hàng chờ", () => {
  it("opens on OPEN; filters go to the BE; a row shows the revision flag, sources, due and overdue", async () => {
    const { get } = mockApi(
      "ACCOUNTANT",
      { get: { "/cost-requests": () => bePage([request]) } },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(<CostRequestList />, "ACCOUNTANT", "?overdue=true");
    const row = (await screen.findByText(request.sku)).closest("tr") as HTMLElement;
    const call = get.mock.calls.findLast(([u]) => u === "/cost-requests");
    const params = (call?.[1] as { params: URLSearchParams }).params;
    expect(params.get("status")).toBe("OPEN");
    expect(params.get("overdue")).toBe("true");
    expect(within(row).getByText("Bản sửa của LY-12OZ-TSM")).toBeInTheDocument();
    expect(within(row).getByText(/^Yêu cầu báo giá · 40, 100 thùng · /)).toBeInTheDocument();
    expect(within(row).getByText("Quá hạn")).toBeInTheDocument();
  });

  it("?status=ALL sends no status", async () => {
    const { get } = mockApi(
      "SALES_MANAGER",
      { get: { "/cost-requests": () => bePage([request]) } },
      { extra: GRANTS.SALES_MANAGER },
    );
    renderScreen(<CostRequestList />, "SALES_MANAGER", "?status=ALL");
    await screen.findByText(request.sku);
    const call = get.mock.calls.findLast(([u]) => u === "/cost-requests");
    expect((call?.[1] as { params: URLSearchParams }).params.has("status")).toBe(false);
  });

  it("Accountant: enter / whole quote request / compare, never cancel", async () => {
    mockApi(
      "ACCOUNTANT",
      { get: { "/cost-requests": () => bePage([request]) } },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(<CostRequestList />, "ACCOUNTANT");
    await openMenu(request.sku);
    expect(await screen.findByRole("button", { name: "Nhập giá vốn" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Huỷ yêu cầu" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Nhập cả yêu cầu" }));
    expect(push).toHaveBeenCalledWith(`/admin/cost-requests/quote-requests/${QUOTE_REQUEST_ID}`);
  });

  it("'Nhập giá vốn' starts from the sheet in force plus the counts asked (a save replaces the sheet whole)", async () => {
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          "/cost-requests": () => bePage([request]),
          [`/customer-skus/${request.sku}/cost-sheets`]: () => [{ ...sheet, sku: request.sku }],
        },
      },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(<CostRequestList />, "ACCOUNTANT");
    await openMenu(request.sku);
    await userEvent.click(await screen.findByRole("button", { name: "Nhập giá vốn" }));
    const dialog = await screen.findByRole("dialog", { name: "Nhập giá vốn" });
    const counts = await within(dialog).findAllByLabelText(/— Từ số thùng$/);
    expect(counts.map((input) => (input as HTMLInputElement).value)).toEqual([
      "20",
      "40",
      "50",
      "100",
    ]);
    const costs = within(dialog).getAllByLabelText(/— Giá vốn \/ cái \(VND\)$/);
    expect(costs.map((input) => (input as HTMLInputElement).value)).toEqual([
      "1000",
      "",
      "900",
      "",
    ]);
  });

  it("Sales Staff cancel with a reason (version + reason), no entry", async () => {
    const { post } = mockApi(
      "SALES_STAFF",
      {
        get: { "/cost-requests": () => bePage([request]) },
        post: {
          [`/cost-requests/${REQUEST_ID}/cancellation`]: () => ({
            ...request,
            status: "CANCELLED",
            version: 3,
          }),
        },
      },
      { extra: GRANTS.SALES_STAFF },
    );
    renderScreen(<CostRequestList />, "SALES_STAFF");
    await openMenu(request.sku);
    expect(screen.queryByRole("button", { name: "Nhập giá vốn" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "So với mã cũ" })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Huỷ yêu cầu" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByRole("textbox"), "Khách đổi ý");
    await userEvent.click(within(dialog).getByRole("button", { name: "Huỷ yêu cầu" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`/cost-requests/${REQUEST_ID}/cancellation`, {
        version: 2,
        reason: "Khách đổi ý",
      }),
    );
  });
});

describe("Nhập giá vốn theo yêu cầu báo giá", () => {
  it("one form per SKU, each saved on its own POST with the asked counts filled", async () => {
    const second = {
      ...request,
      id: "req-2",
      sku: "LY-16OZ-XANH",
      revisionOf: undefined,
      cartons: [30],
    };
    const { post } = mockApi(
      "ACCOUNTANT",
      {
        get: {
          [`/cost-requests/by-quote-request/${QUOTE_REQUEST_ID}`]: () => [
            { request },
            {
              request: second,
              currentSheet: { ...sheet, breaks: [{ minCartons: 20, unitCost: 1000 }] },
            },
          ],
        },
        post: { "/cost-sheets": () => ({ ...sheet, id: "new-sheet", sku: second.sku }) },
      },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(<QuoteRequestCosting quoteRequestId={QUOTE_REQUEST_ID} />, "ACCOUNTANT");
    expect((await screen.findAllByText(request.sku)).length).toBeGreaterThan(0);
    const saves = screen.getAllByRole("button", { name: "Lưu giá vốn" });
    expect(saves).toHaveLength(2);
    const cost30 = screen.getByLabelText("Mức 2 — Giá vốn / cái (VND)", {
      selector: "#qr-req-2-break-1-cost",
    });
    await userEvent.type(cost30, "980");
    await userEvent.click(saves[1] as HTMLElement);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/cost-sheets", {
        sku: "LY-16OZ-XANH",
        breaks: [
          { minCartons: 20, unitCost: 1000 },
          { minCartons: 30, unitCost: 980 },
        ],
      }),
    );
    expect(post).toHaveBeenCalledTimes(1);
  });
});

describe("AskCostButton (for the quote form)", () => {
  it("posts the SKU, the counts and the quote; hidden without sales-cost-requests:CREATE", async () => {
    const { post } = mockApi(
      "SALES_STAFF",
      { post: { "/cost-requests": () => request } },
      { extra: GRANTS.SALES_STAFF },
    );
    const onAsked = vi.fn();
    const view = renderScreen(
      <AskCostButton sku="ly-12oz-xanh" cartons={[40]} quoteId="q-1" onAsked={onAsked} />,
      "SALES_STAFF",
    );
    await userEvent.click(await screen.findByRole("button", { name: "Xin giá vốn" }));
    const input = screen.getByLabelText("Số thùng cần giá");
    await userEvent.clear(input);
    await userEvent.type(input, "100, 40");
    await userEvent.click(screen.getByRole("button", { name: "Gửi" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/cost-requests", {
        sku: "LY-12OZ-XANH",
        cartons: [40, 100],
        quoteId: "q-1",
      }),
    );
    await waitFor(() => expect(onAsked).toHaveBeenCalled());
    view.unmount();
    mockApi("ACCOUNTANT", {}, { extra: GRANTS.ACCOUNTANT });
    renderScreen(<AskCostButton sku="X" />, "ACCOUNTANT");
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Xin giá vốn" })).not.toBeInTheDocument(),
    );
  });
});
