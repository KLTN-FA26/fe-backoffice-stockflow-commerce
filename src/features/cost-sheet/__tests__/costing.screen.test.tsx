import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { CostingScreen } from "../components/costing/CostingScreen";
import { costs, facts, GRANTS, PRICING_REQUEST_ID } from "./fixtures";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const BASE = `/pricing-requests/${PRICING_REQUEST_ID}`;
const routes = (status = "AWAITING_COST") => ({
  [`${BASE}/costing-facts`]: () => ({ ...facts, status }),
  [`${BASE}/costs`]: () => costs,
  [`/customer-skus/${facts.lines[0]?.sku}/cost-copy-candidates`]: () => [],
});

afterEach(() => vi.restoreAllMocks());

describe("Nhập giá vốn — one pricing request (HOP-DONG-API §4)", () => {
  it("shows the facts read only; 'Sao chép thông số' copies the BE's text", async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    mockApi("ACCOUNTANT", { get: routes() }, { extra: GRANTS.ACCOUNTANT });
    renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, "ACCOUNTANT");
    expect(await screen.findByRole("region", { name: "Thông số tính giá" })).toBeInTheDocument();
    expect(screen.getAllByText(facts.customer.name).length).toBeGreaterThan(0);
    // The copy sits in the header menu: the page's one primary is "Lưu giá vốn" in the bottom bar.
    await userEvent.click(screen.getByRole("button", { name: "Thao tác khác" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sao chép thông số" }));
    expect(writeText).toHaveBeenCalledWith(facts.copyText);
    vi.unstubAllGlobals();
  });

  it("lists every active warehouse and those able to print each line, none of them chosen", async () => {
    mockApi("ACCOUNTANT", { get: routes() }, { extra: GRANTS.ACCOUNTANT });
    renderScreen(<CostingScreen pricingRequestId={PRICING_REQUEST_ID} />, "ACCOUNTANT");
    expect(await screen.findByText("Kho (3)")).toBeInTheDocument();
    expect(screen.getByText("Kho in được (2)")).toBeInTheDocument();
    // The list of all, then the line's own list with the address freight is priced from
    expect(screen.getAllByText(/Kho Hà Nội/)).toHaveLength(2);
    expect(screen.getAllByText("KCN Quang Minh")).toHaveLength(2);
    expect(screen.getAllByText(/Kho Hồ Chí Minh/)).toHaveLength(2);
    expect(screen.getAllByText(/Kho Đà Nẵng/)).toHaveLength(1);
    expect(screen.getByText(/Kịp cả hai đợt/)).toBeInTheDocument();
    expect(screen.queryByText(/Kho xuất|đã chọn/i)).not.toBeInTheDocument();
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
    const input = await screen.findByLabelText(`Giá vốn / cái — ${facts.lines[0]?.sku}`);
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
    await userEvent.click(screen.getByRole("button", { name: "Thao tác khác" }));
    expect(await screen.findByRole("button", { name: "Sao chép thông số" })).toBeInTheDocument();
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
    expect(await screen.findByRole("table", { name: "Giá vốn đã nhập" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lưu giá vốn" })).not.toBeInTheDocument();
  });
});
