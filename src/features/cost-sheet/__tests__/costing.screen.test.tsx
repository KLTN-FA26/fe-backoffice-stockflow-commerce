import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { CostingScreen } from "../components/costing/CostingScreen";
import { costs, facts, GRANTS, PRICING_REQUEST_ID } from "./fixtures";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const BASE = `/pricing-requests/${PRICING_REQUEST_ID}`;
const DONE = COSTING_LABELS.entry.done;
const routes = (status = "AWAITING_COST") => ({
  [`${BASE}/costing-facts`]: () => ({ ...facts, status }),
  [`${BASE}/costs`]: () => costs,
  [`/customer-skus/${facts.lines[0]?.sku}/cost-copy-candidates`]: () => [],
});

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

describe("Nhập giá vốn — one pricing request (HOP-DONG-API §4)", () => {
  it("shows the facts read only; 'Sao chép thông số' copies the BE's text", async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    mockApi("ACCOUNTANT", { get: routes() }, { extra: GRANTS.ACCOUNTANT });
    renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, "ACCOUNTANT");
    expect(await screen.findByRole("region", { name: "Thông số tính giá" })).toBeInTheDocument();
    // The customer once, in the header, opening its page
    expect(screen.getByRole("link", { name: facts.customer.name })).toHaveAttribute(
      "href",
      `/admin/customers/${facts.customer.id}`,
    );
    expect(screen.getAllByText(facts.customer.name)).toHaveLength(1);
    // The first step of pricing outside the system is on the page, not behind the menu
    await userEvent.click(screen.getByRole("button", { name: "Sao chép thông số" }));
    expect(writeText).toHaveBeenCalledWith(facts.copyText);
    vi.unstubAllGlobals();
  });

  it("lists the warehouses able to print the whole request, not every active one, none of them chosen", async () => {
    mockApi("ACCOUNTANT", { get: routes() }, { extra: GRANTS.ACCOUNTANT });
    renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, "ACCOUNTANT");
    expect(await screen.findByText("Kho in được cả yêu cầu (2)")).toBeInTheDocument();
    expect(screen.getByText("Kho in được (2)")).toBeInTheDocument();
    // The table, then the line's own list with the address freight is priced from
    expect(screen.getAllByText(/Kho Hà Nội/)).toHaveLength(2);
    expect(screen.getAllByText("KCN Quang Minh")).toHaveLength(2);
    expect(screen.getAllByText(/Kho Hồ Chí Minh/)).toHaveLength(2);
    // Active, but it cannot print the order: an address freight must not be priced from
    expect(screen.queryByText(/Kho Đà Nẵng/)).not.toBeInTheDocument();
    expect(screen.getByText(/Kịp cả hai đợt/)).toBeInTheDocument();
    expect(screen.queryByText(/Kho xuất|đã chọn/i)).not.toBeInTheDocument();
  });

  it("a warehouse printing only some of the lines is not one the order can leave from", async () => {
    const [line] = facts.lines;
    const [hanoi, hcm] = line.warehouses;
    const lines = [line, { ...line, lineId: "line-2", lineNo: 2, sku: "SKU-2", warehouses: [hcm] }];
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          ...routes(),
          [`${BASE}/costing-facts`]: () => ({ ...facts, lines }),
          "/customer-skus/SKU-2/cost-copy-candidates": () => [],
        },
      },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, "ACCOUNTANT");
    const table = await screen.findByRole("region", { name: "Kho in được cả yêu cầu (1)" });
    expect(within(table).getByText(hcm.name)).toBeInTheDocument();
    expect(within(table).queryByText(hanoi.name)).not.toBeInTheDocument();
  });

  it("'Lần trước' is this SKU's own cost: a product never costed shows none, whatever its cup cost elsewhere", async () => {
    const [line] = facts.lines;
    const sheet = (sku: string, unitCost: number) => ({
      sheetId: `sheet-${sku}`,
      sku,
      customerSkuId: `id-${sku}`,
      customerId: "c-other",
      revisedBy: false,
      sameCustomer: false,
      state: "VALID",
      validFrom: "2026-12-28",
      validUntil: "2027-12-28",
      breaks: [{ minCartons: 1, unitCost }],
    });
    const lines = [line, { ...line, lineId: "line-2", lineNo: 2, sku: "SKU-MOI" }];
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          ...routes(),
          [`${BASE}/costing-facts`]: () => ({ ...facts, lines }),
          [`/customer-skus/${line.sku}/cost-copy-candidates`]: () => [
            sheet("SKU-KHACH-KHAC", 990),
            sheet(line.sku, 790),
          ],
          "/customer-skus/SKU-MOI/cost-copy-candidates": () => [sheet(line.sku, 790)],
        },
      },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, "ACCOUNTANT");
    const hint = await screen.findByRole("button", { name: `Dùng giá lần trước cho ${line.sku}` });
    expect(hint).toHaveTextContent(/790/);
    expect(
      screen.queryByRole("button", { name: "Dùng giá lần trước cho SKU-MOI" }),
    ).not.toBeInTheDocument();
  });

  it("a line no warehouse prints says so; a design with no print method shows no method", async () => {
    const [line] = facts.lines;
    const bare = { ...line, printMethodCode: undefined, printMethodName: undefined };
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          ...routes(),
          [`${BASE}/costing-facts`]: () => ({ ...facts, lines: [{ ...bare, warehouses: [] }] }),
        },
      },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, "ACCOUNTANT");
    expect(await screen.findByText("Kho in được (0)")).toBeInTheDocument();
    expect(screen.getByText("Chưa có kho")).toBeInTheDocument();
    expect(screen.queryByText("Cách in")).not.toBeInTheDocument();
  });

  it("Accountant: one unit cost per line, sent with the facts' version", async () => {
    const { post } = mockApi(
      "ACCOUNTANT",
      { get: routes(), post: { [`${BASE}/costs`]: () => costs } },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, "ACCOUNTANT");
    const input = await screen.findByLabelText(`Giá vốn / cái của ${facts.lines[0]?.sku}`);
    await userEvent.type(input, "1250");
    const save = screen.getByRole("button", { name: "Lưu giá vốn" });
    await waitFor(() => expect(save).toBeEnabled());
    await userEvent.click(save);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${BASE}/costs`, {
        version: facts.version,
        lines: [{ lineId: "line-1", unitCost: 1250 }],
      }),
    );
  });

  it("Accountant: 'Trả lại Sale' needs a reason and sends it with the version", async () => {
    const { post } = mockApi(
      "ACCOUNTANT",
      { get: routes(), post: { [`${BASE}/cost-return`]: () => ({ status: "RETURNED" }) } },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, "ACCOUNTANT");
    await userEvent.click(await screen.findByRole("button", { name: "Thao tác khác" }));
    await userEvent.click(await screen.findByRole("button", { name: "Trả lại Sale" }));
    const dialog = (await screen.findByLabelText(/Lý do/)).closest("[role=dialog]") as HTMLElement;
    const confirm = within(dialog).getByRole("button", { name: "Trả lại Sale" });
    expect(confirm).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/Lý do/), "Thiếu file in");
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${BASE}/cost-return`, {
        version: facts.version,
        reason: "Thiếu file in",
      }),
    );
  });

  it("the coordinator reads the facts, with no entry and no return; Sales never see them", async () => {
    mockApi("PRODUCTION_COORDINATOR", { get: routes() }, { extra: GRANTS.PRODUCTION_COORDINATOR });
    const view = renderScreen(
      <CostingScreen pricingRequestId={PRICING_REQUEST_ID} />,
      "PRODUCTION_COORDINATOR",
    );
    expect(await screen.findByRole("region", { name: "Thông số tính giá" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lưu giá vốn" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sao chép thông số" })).toBeInTheDocument();
    // Nothing else to do here: no menu that would open empty
    expect(screen.queryByRole("button", { name: "Thao tác khác" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Trả lại Sale" })).not.toBeInTheDocument();
    view.unmount();
    // HOP-DONG-API 20/12 §11: not SALES_MANAGER any more - the facts are the costing's
    for (const role of ["SALES_MANAGER", "SALES_STAFF"] as const) {
      mockApi(role, { get: routes() }, { extra: GRANTS[role] });
      const other = renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, role);
      await waitFor(() =>
        expect(screen.queryByRole("region", { name: "Thông số tính giá" })).not.toBeInTheDocument(),
      );
      expect(screen.queryByText("Kho in được (2)")).not.toBeInTheDocument();
      other.unmount();
    }
  });

  it("a costed request shows the costs entered, no entry form", async () => {
    mockApi("ACCOUNTANT", { get: routes("COSTED") }, { extra: GRANTS.ACCOUNTANT });
    renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, "ACCOUNTANT");
    const table = await screen.findByRole("table", { name: "Giá vốn đã nhập" });
    expect(within(table).getByRole("link", { name: "LY-12OZ-TSM" })).toHaveAttribute(
      "href",
      `/admin/cost-sheets/${costs.lines[0]?.costSheetId}`,
    );
    expect(screen.queryByRole("button", { name: "Lưu giá vốn" })).not.toBeInTheDocument();
    // Costed some time ago, by whoever: the way on is only for who has just done it here
    expect(screen.queryByText(DONE.costed)).not.toBeInTheDocument();
  });

  it("the entry comes right after the frame; batches, warehouses and print facts follow", async () => {
    mockApi("ACCOUNTANT", { get: routes() }, { extra: GRANTS.ACCOUNTANT });
    renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, "ACCOUNTANT");
    const input = await screen.findByLabelText(`Giá vốn / cái của ${facts.lines[0]?.sku}`);
    const batches = screen.getByRole("region", { name: "Theo đợt (2)" });
    for (const later of [
      batches,
      screen.getByText("Kho in được cả yêu cầu (2)"),
      screen.getByText("Kho in được (2)"),
    ])
      expect(input.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Each batch with its date, which the frame does not repeat
    expect(within(batches).getByText("10/01/2027")).toBeInTheDocument();
    expect(within(batches).getByText("10/02/2027")).toBeInTheDocument();
    expect(screen.getAllByText("10/01/2027")).toHaveLength(1);
  });

  it("delivered at once: the date stands in the frame and there is no table of one batch", async () => {
    const once = {
      ...facts,
      batchCount: 1,
      deliveryDates: ["2027-01-10"],
      batches: [{ batchNo: 1, cartons: 100, volumeM3: 13.1, weightKg: 950 }],
    };
    mockApi(
      "ACCOUNTANT",
      { get: { ...routes(), [`${BASE}/costing-facts`]: () => once } },
      { extra: GRANTS.ACCOUNTANT },
    );
    renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, "ACCOUNTANT");
    const frame = await screen.findByRole("region", { name: "Thông số tính giá" });
    expect(within(frame).getByText("10/01/2027")).toBeInTheDocument();
    expect(screen.queryByText("Theo đợt (1)")).not.toBeInTheDocument();
  });

  it("'Quay lại' opens the requests still waiting for a cost, not the whole list", async () => {
    mockApi("ACCOUNTANT", { get: routes() }, { extra: GRANTS.ACCOUNTANT });
    renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, "ACCOUNTANT");
    await userEvent.click(await screen.findByRole("button", { name: "Quay lại" }));
    expect(push).toHaveBeenCalledWith("/admin/sales/pricing-requests?step=COSTING");
  });
});

/** The queue row as `GET /pricing-requests` sends it, as much as the strip reads. */
const waiting = (id: string, requestNumber: string) => ({ id, requestNumber, revisionNo: 1 });

/** Enters the cost of the only line and saves; the request is COSTED from then on, `queue` is what still waits. */
async function saveCost(queue: () => unknown) {
  let status = "AWAITING_COST";
  const { get } = mockApi(
    "ACCOUNTANT",
    {
      get: {
        ...routes(),
        [`${BASE}/costing-facts`]: () => ({ ...facts, status }),
        "/pricing-requests": queue,
      },
      post: {
        [`${BASE}/costs`]: () => {
          status = "COSTED";
          return costs;
        },
      },
    },
    { extra: GRANTS.ACCOUNTANT },
  );
  renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, "ACCOUNTANT");
  await userEvent.type(
    await screen.findByLabelText(`Giá vốn / cái của ${facts.lines[0]?.sku}`),
    "1250",
  );
  expect(screen.queryByText(DONE.costed)).not.toBeInTheDocument();
  const save = screen.getByRole("button", { name: "Lưu giá vốn" });
  await waitFor(() => expect(save).toBeEnabled());
  await userEvent.click(save);
  expect(await screen.findByText(DONE.costed)).toBeInTheDocument();
  return get;
}

describe("Nhập giá vốn — the next request after one is dealt with", () => {
  it("saved: the way on to the request whose deadline comes first, with how many wait", async () => {
    const get = await saveCost(() => ({
      ...bePage([waiting("pr-next", "YCG-20261221-0007")], 0, 1),
      totalElements: 3,
    }));
    const next = await screen.findByRole("link", { name: /YCG-20261221-0007/ });
    expect(next).toHaveAttribute("href", "/admin/cost-sheets/pricing-requests/pr-next");
    expect(next).toHaveTextContent("3");
    expect(get).toHaveBeenCalledWith(
      "/pricing-requests",
      expect.objectContaining({
        params: { step: "COSTING", sort: "dueAt,asc", page: 0, size: 1 },
      }),
    );
  });

  it("saved the last one: says the queue is empty", async () => {
    await saveCost(() => bePage([], 0, 1));
    expect(await screen.findByText("Hết yêu cầu chờ giá vốn.")).toBeInTheDocument();
  });

  it("the queue cannot be read: the result is still told, with no way on", async () => {
    await saveCost(() => {
      throw new Error("down");
    });
    expect(screen.queryByRole("link", { name: /Kế tiếp/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Hết yêu cầu chờ giá vốn.")).not.toBeInTheDocument();
  });
});
