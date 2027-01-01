/**
 * Flow audit 2026-12-03 §4, §6: a quote's pending merge asks (absorb / decline with a reason) and a supplementary quote's
 * before → after table, on the quote detail screen.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toast } from "@/components/shared/Toast";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { QuoteDetail } from "..";
import {
  CUSTOMER,
  CUSTOMER_ID,
  QUOTE_DRAFT_PLATE_UNPRICED,
  QUOTE_ID,
  SKU,
} from "../__fixtures__/quote-ds02";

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
const REQUEST_ID = "f2000000-0000-4000-8000-000000000009";
const SUPPLEMENT_ID = "5b000000-0000-4000-8000-000000000001";
const ORDER_LINE = "a0000000-0000-4000-8000-000000000001";
const REMOVED_LINE = "a0000000-0000-4000-8000-000000000002";
const absorptionUrl = `${detailUrl}/merge-asks/${REQUEST_ID}/absorption`;
const declineUrl = `${detailUrl}/merge-asks/${REQUEST_ID}/decline`;

const WITH_ASK = {
  ...QUOTE_DRAFT_PLATE_UNPRICED,
  pendingMergeAsks: [
    {
      requestId: REQUEST_ID,
      requestedAt: "2026-11-19T02:00:00Z",
      deliveryAddressLabel: "Kho A, 12 Nguyễn Huệ",
      lines: [
        {
          designId: "d1",
          designName: "Ly logo Tết",
          customerSku: SKU,
          cartons: 20,
          onExisting: "ADD",
          cartonsOnQuoteNow: 60,
        },
        { designId: "d2", designName: "Ly logo hè", customerSku: "LY-HE", cartons: 5 },
      ],
    },
  ],
};

function renderDetail(
  quote: unknown,
  post: Record<string, (params: unknown, body?: unknown) => unknown> = {},
  designStatus = "APPROVED",
) {
  const api = mockApi("SALES_STAFF", {
    get: {
      [detailUrl]: () => quote,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      "/design-project-quote-requests": () =>
        bePage([{ id: REQUEST_ID, lines: [{ designStatus }] }]),
    },
    post,
  });
  renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
  return api;
}

describe("Yêu cầu gộp của khách trên báo giá", () => {
  it.each(["PENDING_REVIEW", "DRAFT"])("blocks accepting a merge containing %s", async (status) => {
    const api = renderDetail(WITH_ASK, {}, status);
    const button = await screen.findByRole("button", { name: "Thêm vào báo giá" });
    await waitFor(() => expect(button).toHaveAttribute("title", "Chưa duyệt"));
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(api.post).not.toHaveBeenCalled();
  });
  it("dải 'Khách muốn thêm' nêu thiết kế, số thùng và cách gộp vào dòng đang có; Thêm gửi phiên bản đang xem", async () => {
    const api = renderDetail(WITH_ASK, { [absorptionUrl]: () => QUOTE_DRAFT_PLATE_UNPRICED });
    expect(
      await screen.findByText(
        "Khách muốn thêm: Ly logo Tết (20 thùng), Ly logo hè (5 thùng) · 25 thùng",
      ),
    ).toBeVisible();
    expect(screen.getByText(/Ly logo Tết: cộng vào 60 thùng đang có/)).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Thêm vào báo giá" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(absorptionUrl, {
        version: QUOTE_DRAFT_PLATE_UNPRICED.version,
      }),
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("gộp vào báo giá đã thành đơn → BE trả báo giá bổ sung → mở báo giá đó", async () => {
    renderDetail(WITH_ASK, {
      [absorptionUrl]: () => ({ ...QUOTE_DRAFT_PLATE_UNPRICED, id: SUPPLEMENT_ID }),
    });
    await userEvent.click(await screen.findByRole("button", { name: "Thêm vào báo giá" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(expect.stringContaining(SUPPLEMENT_ID)));
  });

  it("BE 409 QUOTE_MERGE_TARGET_INVALID theo lý do → câu tiếng Việt cụ thể", async () => {
    const toastError = vi.spyOn(toast, "error");
    renderDetail(WITH_ASK, {
      [absorptionUrl]: () => {
        throw apiError(409, "QUOTE_MERGE_TARGET_INVALID", undefined, undefined, {
          reason: "OTHER_ADDRESS",
        });
      },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Thêm vào báo giá" }));
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        "Yêu cầu giao tới địa chỉ khác với báo giá: không gộp được.",
      ),
    );
  });

  it("BE 409 QUOTE_MERGE_TARGET_INVALID lý do SENT → câu 'thu hồi trước' tiếng Việt", async () => {
    const toastError = vi.spyOn(toast, "error");
    renderDetail(WITH_ASK, {
      [absorptionUrl]: () => {
        throw apiError(409, "QUOTE_MERGE_TARGET_INVALID", undefined, undefined, {
          reason: "SENT",
        });
      },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Thêm vào báo giá" }));
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        "Báo giá đã gửi khách: thu hồi báo giá trước rồi thêm.",
      ),
    );
  });

  it.each([
    ["SENT", "Báo giá đã gửi khách: thu hồi báo giá trước rồi thêm."],
    ["ACCEPTED", "Khách đã chấp nhận báo giá: tạo đơn trước, rồi thêm bằng báo giá bổ sung."],
  ])(
    "báo giá %s: 'Thêm vào báo giá' tắt, nói việc cần làm trước; Từ chối vẫn bấm được",
    async (status, hint) => {
      renderDetail({ ...WITH_ASK, status });
      const absorbButton = await screen.findByRole("button", { name: "Thêm vào báo giá" });
      expect(absorbButton).toBeDisabled();
      expect(absorbButton).toHaveAccessibleDescription(hint);
      expect(screen.getByRole("button", { name: "Từ chối" })).toBeEnabled();
    },
  );

  it("Từ chối mở hộp lý do; gửi lý do đã nhập", async () => {
    const api = renderDetail(WITH_ASK, { [declineUrl]: () => QUOTE_DRAFT_PLATE_UNPRICED });
    await userEvent.click(await screen.findByRole("button", { name: "Từ chối" }));
    const dialog = await screen.findByRole("alertdialog").catch(() => screen.getByRole("dialog"));
    await userEvent.type(
      within(dialog).getByRole("textbox", { name: /Lý do từ chối/ }),
      "Khách đặt đơn riêng",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Từ chối yêu cầu" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(declineUrl, { reason: "Khách đặt đơn riêng" }),
    );
  });
});

describe("Báo giá bổ sung — thay đổi ngay trên tờ báo giá", () => {
  it("dòng đổi nêu số trên đơn, dòng thêm, dòng bỏ gạch ngang ở cuối; hồ sơ nêu báo giá gốc và đơn", async () => {
    const supplementQuote = {
      ...QUOTE_DRAFT_PLATE_UNPRICED,
      quoteNumber: "QT-20261119-0001-BS1",
      lines: [
        { ...QUOTE_DRAFT_PLATE_UNPRICED.lines[0], cartons: 80 },
        { ...QUOTE_DRAFT_PLATE_UNPRICED.lines[0], id: "line-add", lineNo: 2, sku: "LY-HE" },
      ],
      supplement: {
        kind: "SUPPLEMENT",
        baseQuoteNumber: "QT-20261119-0001",
        amendsOrderNumber: "SO-20261119-0001",
        baseQuoteId: "6f3b5c1e-0000-4b8f-9c0d-000000000000",
        amendsOrderId: "0b6f7c1e-4c5d-4f1a-9a77-2f3e6f1d2a10",
        supplementNo: 1,
        lines: [
          {
            lineId: QUOTE_DRAFT_PLATE_UNPRICED.lines[0].id,
            sku: SKU,
            role: "CHANGE",
            orderLineId: ORDER_LINE,
            cartonsBefore: 60,
            unitPriceBefore: 1200,
          },
          { lineId: "line-add", sku: "LY-HE", role: "ADD" },
        ],
        removals: [
          { orderLineId: REMOVED_LINE, sku: "LY-BO", cartonsBefore: 10, unitPriceBefore: 900 },
        ],
        orderTotalBefore: 79_200_000,
        amendments: [],
      },
    };
    renderDetail(supplementQuote);
    const sheet = await screen.findByRole("region", { name: "Tờ báo giá" });
    const rows = within(sheet).getAllByRole("row");
    expect(rows.map((row) => row.textContent)).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/Đổi.*Trên đơn: 60 thùng · 1\.200\s₫\/cái.*80 thùng/),
        expect.stringMatching(/LY-HE.*Thêm/),
        expect.stringMatching(/LY-BO.*Bỏ.*10 thùng.*900\s₫\/cái$/),
      ]),
    );
    expect(within(sheet).getByRole("link", { name: "QT-20261119-0001" })).toHaveAttribute(
      "href",
      "/admin/quotes/6f3b5c1e-0000-4b8f-9c0d-000000000000",
    );
    expect(within(sheet).getByText("Bổ sung cho đơn")).toBeInTheDocument();
    expect(within(sheet).getByText(/^Trước bổ sung: 79\.200\.000\s₫$/)).toBeInTheDocument();
  });
});
