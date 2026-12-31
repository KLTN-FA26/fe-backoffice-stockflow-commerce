/**
 * The quote form on the price band model (ADR-0021, BE PR #680; HOP-DONG-API 2026-12-18 §6.2): each line of the drawn
 * draft is priced per carton; a blank price offers the band's suggestion and is refused on save; a SKU with no cost reads
 * "Chưa có giá vốn"; a price below the floor offers the suggestion and sends for review.
 */
import { configure, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { mockApi, renderScreen } from "@/test/api-screen";

import { QuoteEdit } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_ID } from "../__fixtures__/quote-ds02";
import { DEAL_DRAFT } from "../__fixtures__/quote-deal";
import { dealRequestRoute, priceCheckRoute } from "./price-check-answer";

vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 3_000 });

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const detailUrl = `/quotes/${QUOTE_ID}`;
const priceBox = () => screen.getByRole("textbox", { name: "Giá / thùng dòng 1" });

function renderEdit(band: { floor: number; suggested: number } | null, cartonPrice: number | null) {
  // A null price reads blank only with no saved break (one break reads as the carton price).
  const line = { ...DEAL_DRAFT.lines[0], cartonPrice, ...(cartonPrice ? {} : { tiers: [] }) };
  const quote = { ...DEAL_DRAFT, lines: [line] };
  const api = mockApi("SALES_STAFF", {
    get: {
      [detailUrl]: () => quote,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      ...dealRequestRoute(),
    },
    post: priceCheckRoute(band),
    put: { [detailUrl]: () => quote },
  });
  renderScreen(<QuoteEdit id={QUOTE_ID} />, "SALES_STAFF");
  return api;
}

const saves = (api: ReturnType<typeof mockApi>) =>
  api.put.mock.calls.filter(([url]) => url === detailUrl);

describe("Quote form — giá theo khung giá (ADR-0021)", () => {
  it("ô giá trống: giá sàn và nút giá đề xuất ở dòng; lưu đòi nhập giá", async () => {
    const user = userEvent.setup();
    const api = renderEdit({ floor: 1_100_000, suggested: 1_250_000 }, null);
    expect(
      await screen.findByRole("button", { name: /Dùng giá đề xuất 1\.250\.000/ }),
    ).toBeVisible();
    expect(priceBox().closest("tr")).toHaveTextContent("1.100.000");
    await user.click(screen.getByRole("button", { name: "Lưu báo giá" }));
    expect(await screen.findByText(QUOTE_FORM_LABELS.missing.priceRequired)).toBeVisible();
    expect(saves(api)).toHaveLength(0);
  });

  it("SKU chưa có giá vốn: kết luận ở dòng và nhắc cạnh tổng tiền; có giá thì vẫn lưu nháp được", async () => {
    const user = userEvent.setup();
    const api = renderEdit(null, 1_150_000);
    expect(await screen.findByText("Chưa có giá vốn")).toBeVisible();
    expect(screen.getByText("1 dòng chưa có giá vốn")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Lưu báo giá" }));
    await waitFor(() => expect(saves(api)).toHaveLength(1));
    const body = saves(api)[0]?.[1] as { lines: Record<string, unknown>[] };
    expect(body.lines[0]).toEqual({ lineId: DEAL_DRAFT.lines[0].id, cartonPrice: 1_150_000 });
  });

  it("giá dưới sàn: nút dùng giá đề xuất; gửi thành gửi duyệt giá", async () => {
    const user = userEvent.setup();
    renderEdit({ floor: 1_100_000, suggested: 1_250_000 }, null);
    await user.type(await screen.findByRole("textbox", { name: "Giá / thùng dòng 1" }), "1000000");
    // Said under the price it is about, never beside the suggestion
    const verdict = await screen.findByText("Dưới giá sàn");
    expect(verdict).toBeVisible();
    expect(within(verdict.closest("td")!).getByRole("textbox")).toBe(priceBox());
    expect(screen.getByRole("button", { name: "Lưu và gửi duyệt giá" })).toBeVisible();
    // A price that does not divide by the pack is measured too: the line says it, not only the count by the totals
    await user.clear(priceBox());
    await user.type(priceBox(), "1000001");
    expect(await screen.findByText(/Chưa chia hết/)).toBeVisible();
    expect(await screen.findByText("Dưới giá sàn")).toBeVisible();
    await user.click(screen.getByRole("button", { name: /Dùng giá đề xuất 1\.250\.000/ }));
    expect(priceBox()).toHaveValue("1.250.000");
    expect(await screen.findByText("Đạt giá đề xuất")).toBeVisible();
  });
});
