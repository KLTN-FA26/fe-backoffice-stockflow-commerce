/**
 * Plate fees on the quote form by the BE's plate fee check (ADR-0021, `QuoteResponse.priceCheck.plateFees`): REQUIRED
 * keeps the amount box, its floor in the goods' own "Giá sàn" column (never cost) and the plates to make; REFUSED shows a
 * read-only row and the save no longer sends the fee the BE would refuse (400 `fees[i].sku`).
 */
import { configure, screen, waitFor, within } from "@testing-library/react";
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
    const box = await screen.findByRole("textbox", {
      name: `${QUOTE_FEE_LABELS.PLATE_FEE} — ${SKU}`,
    });
    expect(box).toBeVisible();
    // Under the line of its SKU: quantity, amount with its verdict, floor, VAT and what it comes to, in the goods' columns
    const row = box.closest("tr")!;
    const cells = within(row).getAllByRole("cell");
    expect(cells[1]).toHaveTextContent("1 khoản");
    expect(cells[3]).toHaveTextContent("1.500.000");
    expect(cells[2]).toHaveTextContent("Đạt giá đề xuất");
    expect(cells.at(-1)).toHaveTextContent("1.500.000");
    expect(row.closest("tbody")).toHaveTextContent(SKU);
    expect(screen.getByText("Làm mới 3 bản × 500.000 ₫")).toBeVisible();
    expect(screen.queryByText("Bắt buộc")).toBeNull();
    expect(screen.queryByText("Làm khuôn lần đầu")).toBeNull();
    expect(screen.queryByText("Chưa làm")).toBeNull();
    expect(screen.queryByText(/giá vốn/i)).toBeNull();
  });

  it("REQUIRED để trống: hàng phí và tổng tính theo giá sàn, đúng số BE sẽ lưu", async () => {
    const user = userEvent.setup();
    renderEdit(quoteWith(plateCheck({ floorAmount: 1_200_000 })));
    const box = await screen.findByRole("textbox", {
      name: `${QUOTE_FEE_LABELS.PLATE_FEE} — ${SKU}`,
    });
    const totals = screen.getByLabelText("Tạm tính");
    expect(totals).toHaveTextContent(/Phí1\.500\.000/);
    await user.clear(box);
    expect(within(box.closest("tr")!).getAllByRole("cell").at(-1)).toHaveTextContent("1.200.000");
    expect(totals).toHaveTextContent(/Phí1\.200\.000/);
    // Typed as zero it is zero: only a blank box takes the floor
    await user.type(box, "0");
    expect(totals).toHaveTextContent(/Phí0/);
  });

  it("phí thành bắt buộc sau lần lưu cuối, nháp chưa có dòng phí: hàng chỉ đọc vẫn ghi giá sàn", async () => {
    renderEdit({ ...quoteWith(plateCheck({ amount: null, verdict: null })), fees: [] });
    const row = (await screen.findByText("Làm mới 3 bản × 500.000 ₫")).closest("tr")!;
    expect(within(row).queryByRole("textbox")).toBeNull();
    expect(within(row).getAllByRole("cell")[2]).toHaveTextContent("1.500.000");
    // As many cells as the table has columns, so the floor stands under "Giá sàn"
    const table = row.closest("table")!;
    const cells = [...row.cells].reduce((sum, cell) => sum + cell.colSpan, 0);
    expect(cells).toBe(within(table).getAllByRole("columnheader").length);
  });

  it("gõ số tiền khác lần lưu cuối: kết luận cũ không còn đứng dưới số mới", async () => {
    const user = userEvent.setup();
    renderEdit(quoteWith(plateCheck({})));
    const box = await screen.findByRole("textbox", {
      name: `${QUOTE_FEE_LABELS.PLATE_FEE} — ${SKU}`,
    });
    const row = box.closest("tr")!;
    expect(row).toHaveTextContent("Đạt giá đề xuất");
    await user.clear(box);
    await user.type(box, "900000");
    expect(row).not.toHaveTextContent("Đạt giá đề xuất");
    await user.clear(box);
    await user.type(box, "1500000");
    expect(row).toHaveTextContent("Đạt giá đề xuất");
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
    const box = screen.getByRole("textbox", { name: `${QUOTE_FEE_LABELS.PLATE_FEE} — ${SKU}` });
    const floor = within(box.closest("tr")!).getAllByRole("cell")[3];
    expect(floor).toBeEmptyDOMElement();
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
    expect(await screen.findByText("Không thu")).toBeVisible();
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
