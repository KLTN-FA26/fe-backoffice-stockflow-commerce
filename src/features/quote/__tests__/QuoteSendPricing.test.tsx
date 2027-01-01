/**
 * Sending a quote priced by band (ADR-0021, BE `QuoteService.send`): a break or a plate fee with no cost refuses the
 * send (409 QUOTE_PRICING_NOT_READY, `details.lines`) - the dialog stays and names each line; a plate fee the SKU must
 * not carry (409 QUOTE_PLATE_FEE_REORDER) goes back to the form; a plate fee below the plate floor goes to the Sales
 * Manager like a break below its floor.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PLATE_PRICE_PERMISSIONS,
  PLATE_SET_PERMISSIONS,
  QUOTE_PRICE_REVIEW_LABELS,
} from "@/constants";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { QuoteDetail } from "..";
import {
  CUSTOMER,
  CUSTOMER_ID,
  QUOTE_ACCEPTED,
  QUOTE_DRAFT_PLATE_UNPRICED,
  QUOTE_ID,
  SKU,
} from "../__fixtures__/quote-ds02";
import { RETIRED_NO_REMAKE_COST_CHECK } from "../__fixtures__/price-check-not-ready";
import { DEAL_READY } from "../__fixtures__/quote-deal";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

const detailUrl = `/quotes/${QUOTE_ID}`;
const READY = {
  ...QUOTE_DRAFT_PLATE_UNPRICED,
  fees: QUOTE_ACCEPTED.fees,
  priced: true,
  proposed: QUOTE_ACCEPTED.proposed,
  ...DEAL_READY,
};

function renderDetail(quote: object, post = {}) {
  const api = mockApi("SALES_STAFF", {
    get: {
      [detailUrl]: () => quote,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
    },
    post,
  });
  renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
  return api;
}

async function openAndConfirm(confirm: RegExp | string = "Gửi khách") {
  await userEvent.click(await screen.findByRole("button", { name: /Gửi khách/ }));
  const dialog = await screen.findByRole("dialog");
  await userEvent.click(within(dialog).getByRole("button", { name: confirm }));
  return dialog;
}

describe("Gửi báo giá theo khung giá (ADR-0021)", () => {
  it("409 QUOTE_PRICING_NOT_READY: hộp giữ nguyên, nêu từng dòng thiếu giá vốn, không về form", async () => {
    renderDetail(READY, {
      [`${detailUrl}/sending`]: () => {
        throw apiError(
          409,
          "QUOTE_PRICING_NOT_READY",
          undefined,
          "Báo giá BG-1: 2 bậc giá chưa có giá.",
          {
            lines: [
              { lineNo: 1, sku: SKU, cartons: 20, reason: "NO_COST" },
              { lineNo: 1, sku: SKU, cartons: 20, reason: "PLATE_COST_MISSING" },
              "not a line",
            ],
          },
        );
      },
    });
    const dialog = await openAndConfirm();
    expect(await within(dialog).findByText("Chưa gửi được: thiếu giá")).toBeVisible();
    expect(within(dialog).getByText("Báo giá BG-1: 2 bậc giá chưa có giá.")).toBeVisible();
    expect(within(dialog).getByText(`Dòng 1 · ${SKU} · 20 thùng: Chưa có giá vốn`)).toBeVisible();
    expect(
      within(dialog).getByText(`Dòng 1 · ${SKU} · phí khuôn: Chưa có giá khuôn`),
    ).toBeVisible();
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(2);
    expect(push).not.toHaveBeenCalled();
  });

  it("409 QUOTE_PLATE_FEE_REORDER: về form sửa để bỏ phí khuôn", async () => {
    renderDetail(READY, {
      [`${detailUrl}/sending`]: () => {
        throw apiError(409, "QUOTE_PLATE_FEE_REORDER");
      },
    });
    await openAndConfirm();
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/admin/quotes/${QUOTE_ID}/edit`));
  });

  it("phí khuôn dưới giá sàn khuôn: hộp nói chuyển duyệt giá", async () => {
    renderDetail({
      ...READY,
      priceCheck: {
        needsApproval: false,
        ready: true,
        snapshot: false,
        lines: [],
        plateFees: [
          {
            sku: SKU,
            decision: "REQUIRED",
            reason: "FIRST_MAKING",
            floorAmount: 1_500_000,
            prefillAmount: 1_500_000,
            amount: 1_000_000,
            verdict: "BELOW_FLOOR",
            needsApproval: true,
            plateStatus: "NOT_MADE",
          },
        ],
      },
    });
    // The goods pass: the fee itself says why the prices go to the Sales Manager
    const lines = within(await screen.findByRole("region", { name: /^Dòng báo giá/ }));
    expect(lines.getByText("Cần duyệt").closest("tr")).toHaveTextContent("Phí khuôn");
    await userEvent.click(screen.getByRole("button", { name: /Gửi/ }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(QUOTE_PRICE_REVIEW_LABELS.sendDialog.approvalTitle),
    ).toBeVisible();
  });

  it("kiểm giá của nháp chưa sẵn, không rõ vì sao: nút gửi khoá với lý do chung", async () => {
    renderDetail({
      ...READY,
      priceCheck: { needsApproval: false, ready: false, snapshot: false, lines: [], plateFees: [] },
    });
    expect(await screen.findByText("Chưa đủ giá vốn để gửi")).toBeVisible();
  });

  const RETIRED_NO_REMAKE_COST = RETIRED_NO_REMAKE_COST_CHECK;

  it("phí khuôn chưa quyết được (bộ ngừng dùng, chưa ai quyết làm lại): nói đúng phí khuôn, không 'dòng chưa có giá vốn', không 'Đạt'", async () => {
    renderDetail({ ...READY, priceCheck: RETIRED_NO_REMAKE_COST });
    const reason = `Phí khuôn ${SKU}: Chờ quyết làm lại`;
    expect((await screen.findAllByText(reason)).length).toBeGreaterThan(0);
    expect(screen.queryByText("Còn dòng chưa có giá vốn")).toBeNull();
    // The page's head says the reason once and never "Đạt" beside a quote that cannot be sent (the line's own tag may
    // still say its tier is fine - it is).
    expect(screen.getAllByText(reason)).toHaveLength(1);
    expect(screen.getByRole("banner")).not.toHaveTextContent("Đạt");
    expect(screen.getByRole("button", { name: /Gửi khách/ })).toBeDisabled();
  });

  it("phí khuôn chưa nhập, mọi bậc đạt (owner 21/12): nói còn thiếu gì, không 'Đạt' ở đầu trang; nút gửi khoá như trước", async () => {
    const allTiersFine = {
      ...RETIRED_NO_REMAKE_COST,
      ready: true,
      plateFees: [],
    };
    renderDetail({ ...READY, fees: QUOTE_DRAFT_PLATE_UNPRICED.fees, priceCheck: allTiersFine });
    // The gate is sendBlockReason's: the plate fee is missing, the send stays shut.
    expect(await screen.findByText("Chưa nhập phí khuôn, sửa báo giá để nhập")).toBeVisible();
    expect(screen.getByRole("banner")).not.toHaveTextContent("Đạt");
    expect(screen.getByText("Chưa nhập").closest("tr")).toHaveTextContent("Phí khuôn");
    expect(screen.getByRole("button", { name: /Gửi khách/ })).toBeDisabled();
  });

  it("phí khuôn đã nhập, mọi bậc đạt: dòng ghi 'Đạt', báo giá sẵn sàng gửi", async () => {
    renderDetail({
      ...READY,
      priceCheck: { ...RETIRED_NO_REMAKE_COST, ready: true, plateFees: [] },
    });
    const lines = within(await screen.findByRole("region", { name: /^Dòng báo giá/ }));
    expect(lines.getByText("Đạt")).toBeVisible();
    await waitFor(() => expect(screen.getByRole("button", { name: /Gửi khách/ })).toBeEnabled());
  });

  it("dòng chưa có giá vốn: dòng đó nói vậy, không ghi 'Đạt'", async () => {
    const [line] = RETIRED_NO_REMAKE_COST.lines;
    renderDetail({
      ...READY,
      priceCheck: {
        ...RETIRED_NO_REMAKE_COST,
        lines: [
          { ...line, tiers: line?.tiers.map((tier) => ({ ...tier, verdict: "NO_COST" })) ?? [] },
        ],
        plateFees: [],
      },
    });
    const lines = within(await screen.findByRole("region", { name: /^Dòng báo giá/ }));
    expect(lines.getByText("Chưa có giá vốn")).toBeVisible();
    expect(lines.queryByText("Đạt")).toBeNull();
  });

  it("Sale không có quyền bộ khuôn: không có lối mở bộ khuôn", async () => {
    renderDetail({ ...READY, priceCheck: RETIRED_NO_REMAKE_COST });
    await screen.findAllByText(`Phí khuôn ${SKU}: Chờ quyết làm lại`);
    expect(screen.queryByRole("link", { name: "Mở bộ khuôn" })).toBeNull();
  });

  it("phí khuôn chưa quyết được: ai mở được bộ khuôn có lối tới bộ khuôn của SKU", async () => {
    // The BE seed grants the Sales Manager the plate sets' page (V20270420000400); the test role table predates it.
    mockApi(
      "SALES_MANAGER",
      {
        get: {
          [detailUrl]: () => ({ ...READY, priceCheck: RETIRED_NO_REMAKE_COST }),
          [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        },
      },
      { extra: [PLATE_SET_PERMISSIONS.viewPage] },
    );
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_MANAGER");
    await screen.findAllByText(`Phí khuôn ${SKU}: Chờ quyết làm lại`);
    const link = await screen.findByRole("link", { name: "Mở bộ khuôn" });
    expect(link).toHaveAttribute("href", `/admin/plate-sets?sku=${encodeURIComponent(SKU)}`);
  });

  const NO_PRICE = {
    ...RETIRED_NO_REMAKE_COST,
    plateFees: RETIRED_NO_REMAKE_COST.plateFees.map((fee) => ({
      ...fee,
      reason: "PLATE_COST_MISSING",
      cause: "NEW_DESIGN",
      plateStatus: "NOT_MADE",
      totalPlates: 3,
      makings: [{ plateSetId: "ps-1", cause: "NEW_DESIGN", plateCount: 3 }],
    })),
  };

  it("chưa có giá trong bảng giá khuôn: lối tới bảng giá khuôn, kể cả Sale chỉ xem", async () => {
    mockApi(
      "SALES_STAFF",
      {
        get: {
          [detailUrl]: () => ({ ...READY, priceCheck: NO_PRICE }),
          [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        },
      },
      { extra: [PLATE_PRICE_PERMISSIONS.viewPage] },
    );
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    const link = await screen.findByRole("link", { name: "Mở bảng giá khuôn" });
    expect(link).toHaveAttribute("href", "/admin/plate-prices");
    expect(screen.queryByRole("link", { name: "Mở bộ khuôn" })).toBeNull();
    expect(screen.getByText("Làm mới 3 bản · Chưa có giá")).toBeVisible();
  });
});
