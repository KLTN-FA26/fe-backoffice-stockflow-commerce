/**
 * The quote form on the price band model (ADR-0021, BE PR #680): a blank price is saved at the band's suggestion and
 * the form says so; a SKU with no cost still saves, reads "Chưa có giá vốn" and offers the page's "Xin giá vốn"; a price
 * below the floor offers the suggestion and sends for review.
 */
import { configure, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { QuoteCreate } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_DRAFT_PLATE_UNPRICED, SKU } from "../__fixtures__/quote-ds02";
import { priceCheckRoute } from "./price-check-answer";
import { pickProject, projectRoutes } from "./project-picker";

import type { RenderAskCost } from "..";

vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 3_000 });

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(`customerId=${CUSTOMER_ID}`),
}));

afterEach(() => vi.restoreAllMocks());

const SKU_ROW = {
  id: "v1",
  productId: "p1",
  sku: SKU,
  name: "Ly 12oz xanh",
  ownerCustomerId: CUSTOMER_ID,
  status: "ACTIVE",
  unitsPerCarton: 1000,
};

function renderCreate(
  band: { floor: number; suggested: number } | null,
  renderAskCost?: RenderAskCost,
) {
  const api = mockApi("SALES_STAFF", {
    get: {
      ...projectRoutes(),
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      "/customer-skus": () => [SKU_ROW],
    },
    post: { "/quotes": () => QUOTE_DRAFT_PLATE_UNPRICED, ...priceCheckRoute(band) },
  });
  renderScreen(<QuoteCreate renderAskCost={renderAskCost} />, "SALES_STAFF");
  return api;
}

const summary = () => screen.getByRole("complementary", { name: "Tóm tắt báo giá" });
const saves = (api: ReturnType<typeof mockApi>) =>
  api.post.mock.calls.filter(([url]) => url === "/quotes");

describe("Quote form — giá theo khung giá (ADR-0021)", () => {
  it("ô giá trống: nói giá đề xuất BE sẽ lưu, tạm tính theo đó; lưu không gửi giá", async () => {
    const user = userEvent.setup();
    const api = renderCreate({ floor: 1_100_000, suggested: 1_250_000 });
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    await user.type(screen.getByRole("textbox", { name: "Số thùng dòng 1" }), "20");
    expect(await screen.findByText(/Theo đề xuất 1\.250\.000/)).toBeVisible();
    // Floor and suggested of the break, as the BE sent them.
    const row = screen.getByRole("textbox", { name: "Số thùng dòng 1" }).closest("tr");
    expect(row).toHaveTextContent("1.100.000");
    expect(within(summary()).getByText("1/1 dòng đạt giá")).toBeInTheDocument();
    expect(screen.getByText("Tiền hàng").nextSibling).toHaveTextContent("25.000.000");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(saves(api)).toHaveLength(1));
    const body = saves(api)[0]?.[1] as { lines: Record<string, unknown>[] };
    expect(body.lines[0]).not.toHaveProperty("cartonPrice");
    expect(body.lines[0]).not.toHaveProperty("tiers");
  });

  it("SKU chưa có giá vốn: kết luận, Xin giá vốn của trang, nhắc thiếu giá; vẫn lưu nháp được", async () => {
    const user = userEvent.setup();
    const renderAskCost = vi.fn<RenderAskCost>((args) => (
      <button type="button">{`Xin giá vốn ${args.sku}`}</button>
    ));
    const api = renderCreate(null, renderAskCost);
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    await user.type(screen.getByRole("textbox", { name: "Số thùng dòng 1" }), "20");
    expect(await screen.findByText("Chưa có giá vốn")).toBeVisible();
    expect(screen.getByRole("button", { name: `Xin giá vốn ${SKU}` })).toBeVisible();
    expect(renderAskCost).toHaveBeenLastCalledWith(
      expect.objectContaining({ sku: SKU, cartons: [20] }),
    );
    expect(within(summary()).getByText("1 dòng chưa có giá vốn")).toBeInTheDocument();
    expect(screen.getByText("Thiếu giá")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(saves(api)).toHaveLength(1));
  });

  it("giá dưới sàn: nút dùng giá đề xuất; gửi thành gửi duyệt giá", async () => {
    const user = userEvent.setup();
    renderCreate({ floor: 1_100_000, suggested: 1_250_000 });
    await screen.findByText("Ly 12oz xanh");
    await user.type(screen.getByRole("textbox", { name: "Số thùng dòng 1" }), "20");
    await user.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1000000");
    expect(await screen.findByText("Dưới giá sàn")).toBeVisible();
    expect(screen.getByRole("button", { name: "Lưu và gửi duyệt giá" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: /Dùng giá đề xuất 1\.250\.000/ }));
    expect(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" })).toHaveValue("1.250.000");
    expect(await screen.findByText("Đạt giá đề xuất")).toBeVisible();
  });
});
