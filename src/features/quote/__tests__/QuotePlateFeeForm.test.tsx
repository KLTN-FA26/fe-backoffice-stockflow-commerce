/**
 * Plate fees on the quote form by the BE's plate fee check (ADR-0021, `QuoteResponse.priceCheck.plateFees`): REQUIRED
 * keeps the amount box with its floor (labelled "Sàn", never cost) and the plates to make; REFUSED shows a read-only
 * row and the save no longer sends the fee the BE would refuse (400 `fees[i].sku`).
 */
import { configure, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QUOTE_FEE_LABELS } from "@/constants";
import { mockApi, renderScreen } from "@/test/api-screen";

import { QuoteEdit } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_ACCEPTED, QUOTE_ID, SKU } from "../__fixtures__/quote-ds02";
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
const plateCheck = (over: Record<string, unknown>) => ({
  sku: SKU,
  decision: "REQUIRED",
  reason: "FIRST_MAKING",
  floorAmount: 1_500_000,
  prefillAmount: 1_500_000,
  amount: 1_500_000,
  verdict: "AT_OR_ABOVE_SUGGESTED",
  needsApproval: false,
  plateStatus: "NOT_MADE",
  totalPlates: 3,
  makings: [
    {
      plateSetId: "77777777-0000-4000-8000-000000000007",
      cause: "NEW_DESIGN",
      plateCount: 3,
      unitPrice: 500_000,
      amount: 1_500_000,
    },
  ],
  ...over,
});
const quoteWith = (check: Record<string, unknown>) => ({
  ...DEAL_DRAFT,
  fees: QUOTE_ACCEPTED.fees,
  version: 2,
  priceCheck: { needsApproval: false, ready: true, snapshot: false, lines: [], plateFees: [check] },
});

function renderEdit(quote: object) {
  const api = mockApi("SALES_STAFF", {
    get: {
      [detailUrl]: () => quote,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      ...dealRequestRoute(),
      "/customer-skus": () => [
        {
          id: "v1",
          productId: "p1",
          sku: SKU,
          name: "Ly 12oz xanh",
          ownerCustomerId: CUSTOMER_ID,
          status: "ACTIVE",
        },
      ],
    },
    post: priceCheckRoute({ floor: 1_100_000, suggested: 1_250_000 }),
    put: { [detailUrl]: () => quote },
  });
  renderScreen(<QuoteEdit id={QUOTE_ID} />, "SALES_STAFF");
  return api;
}

describe("Phí khuôn theo kiểm phí khuôn của BE (ADR-0021)", () => {
  it("REQUIRED: ô tiền, phần việc khuôn, sàn; không nhắc lại quyết định và tình trạng", async () => {
    renderEdit(quoteWith(plateCheck({})));
    expect(
      await screen.findByRole("textbox", { name: `${QUOTE_FEE_LABELS.PLATE_FEE} — ${SKU}` }),
    ).toBeVisible();
    expect(screen.getByText(/^Sàn 1\.500\.000/)).toBeVisible();
    expect(screen.getByText("Làm mới 3 bản × 500.000 ₫")).toBeVisible();
    expect(screen.queryByText("Bắt buộc")).toBeNull();
    expect(screen.queryByText("Làm khuôn lần đầu")).toBeNull();
    expect(screen.queryByText("Chưa làm")).toBeNull();
    expect(screen.queryByText(/giá vốn/i)).toBeNull();
  });

  it("chưa có giá trong bảng giá khuôn: nói số bản và chưa có giá", async () => {
    renderEdit(
      quoteWith(
        plateCheck({
          decision: "NOT_READY",
          reason: "PLATE_COST_MISSING",
          floorAmount: null,
          prefillAmount: null,
          verdict: null,
          makings: [
            {
              plateSetId: "77777777-0000-4000-8000-000000000007",
              cause: "NEW_DESIGN",
              plateCount: 3,
            },
          ],
        }),
      ),
    );
    expect(await screen.findByText("Làm mới 3 bản · Chưa có giá")).toBeVisible();
    expect(screen.queryByText(/^Sàn/)).toBeNull();
  });

  it("BE trước bảng giá khuôn (không có makings): vẫn nói lý do", async () => {
    renderEdit(quoteWith(plateCheck({ totalPlates: undefined, makings: undefined })));
    expect(await screen.findByText("Làm khuôn lần đầu")).toBeVisible();
  });

  it("REFUSED: hàng chỉ đọc, không ô tiền; lưu không gửi phí khuôn nữa", async () => {
    const api = renderEdit(
      quoteWith(
        plateCheck({
          decision: "REFUSED",
          reason: "USABLE_SET",
          floorAmount: null,
          prefillAmount: null,
          amount: null,
          verdict: null,
          plateStatus: "IN_USE",
          keepUntil: "2027-06-30",
          makings: [],
        }),
      ),
    );
    expect(await screen.findByText("Không thu phí khuôn")).toBeVisible();
    expect(screen.getByText("Dùng lại 3 bản")).toBeVisible();
    expect(screen.getByText(/^Lưu khuôn đến .*2027/)).toBeVisible();
    expect(
      screen.queryByRole("textbox", { name: `${QUOTE_FEE_LABELS.PLATE_FEE} — ${SKU}` }),
    ).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Lưu báo giá" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const body = api.put.mock.calls[0]?.[1] as { fees: { kind: string }[] };
    expect(body.fees.some((fee) => fee.kind === "PLATE_FEE")).toBe(false);
  });
});
