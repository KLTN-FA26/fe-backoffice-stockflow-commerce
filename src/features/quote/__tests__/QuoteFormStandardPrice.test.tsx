/**
 * ADR-0021 (BE PR #680; HOP-DONG-API 2026-12-18 §6.8): dòng báo giá gợi ý giá đề xuất của khung giá (từ giá vốn,
 * `POST /quotes/price-check` theo yêu cầu giá và dòng) ở đúng số thùng của dòng; Sale bấm để dùng. Không còn ô phí vận
 * chuyển hay cước xe (chủ dự án 18/12/2026).
 */
import { configure, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { QuoteEdit } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_ID, SKU } from "../__fixtures__/quote-ds02";
import { DEAL_DRAFT, PRICING_REQUEST_ID } from "../__fixtures__/quote-deal";
import { dealRequestRoute, priceCheckRoute } from "./price-check-answer";

vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 3_000 });

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const detailUrl = `/quotes/${QUOTE_ID}`;
const LINE = { ...DEAL_DRAFT.lines[0], cartonPrice: null, tiers: [] };
const QUOTE = { ...DEAL_DRAFT, lines: [LINE] };

function setup(over: Record<string, unknown> = {}) {
  const quote = { ...QUOTE, ...over };
  const api = mockApi("SALES_STAFF", {
    get: {
      [detailUrl]: () => quote,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      ...dealRequestRoute(),
    },
    post: priceCheckRoute({ floor: 1_045_000, suggested: 1_235_000 }),
    put: { [detailUrl]: () => quote },
  });
  renderScreen(<QuoteEdit id={QUOTE_ID} />, "SALES_STAFF");
  return api;
}

describe("Quote form — giá đề xuất của khung giá", () => {
  it("gợi ý giá đề xuất một thùng của dòng; bấm để dùng, lưu gửi giá đó theo lineId", async () => {
    const api = setup();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /Dùng giá đề xuất 1\.235\.000/ }));
    await user.click(screen.getByRole("button", { name: "Lưu báo giá" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const body = api.put.mock.calls[0]?.[1] as { lines: unknown[]; fees: { kind: string }[] };
    expect(body.lines).toEqual([{ lineId: LINE.id, cartonPrice: 1_235_000 }]);
    expect(body.fees.some((entry) => entry.kind === "SHIPPING_FEE")).toBe(false);
    // the check names the REQUEST's line (matched by SKU); the save names the quote's own line
    expect(api.post).toHaveBeenCalledWith(
      "/quotes/price-check",
      {
        pricingRequestId: PRICING_REQUEST_ID,
        lines: [{ lineId: `PRL-${SKU}`, cartonPrice: null }],
      },
      expect.anything(),
    );
  });

  it("không có ô phí vận chuyển hay cước xe / thùng", async () => {
    setup();
    await screen.findByRole("textbox", { name: "Giá / thùng dòng 1" });
    expect(screen.queryByLabelText(/Cước xe/)).toBeNull();
    expect(screen.queryByText(/phí vận chuyển/i)).toBeNull();
  });

  it("S01-14: the validity keeps its red star; there is no box for terms (owner 30/12/2026)", async () => {
    setup({ terms: null });
    expect(await screen.findByLabelText(/^Hiệu lực đến .*bắt buộc/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /Điều khoản/ })).toBeNull();
    expect(screen.queryByText(/Điều khoản/)).toBeNull();
  });
});

describe("Quote form — terms an older quote still carries", () => {
  const TERMS = "Sai màu quá 5% thì in lại miễn phí.";
  const PRICED = { lines: DEAL_DRAFT.lines, terms: TERMS };

  it("they stay in sight and an untouched save sends them as they were", async () => {
    const api = setup(PRICED);
    const terms = await screen.findByRole("region", { name: /^Điều khoản khác/ });
    expect(terms).toHaveTextContent(TERMS);
    await userEvent.click(screen.getByRole("button", { name: "Lưu báo giá" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put.mock.calls[0]?.[1]).toMatchObject({ terms: TERMS });
  });

  it("'Xoá điều khoản' takes them off the quote at the save", async () => {
    const api = setup(PRICED);
    await userEvent.click(await screen.findByRole("button", { name: "Xoá điều khoản" }));
    expect(screen.queryByText(TERMS)).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Lưu báo giá" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put.mock.calls[0]?.[1]).not.toHaveProperty("terms");
  });
});
