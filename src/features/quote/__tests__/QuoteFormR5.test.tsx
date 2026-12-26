/**
 * Round 5 and plan 2 of the quote form, on the edit form of a draft drawn from a costed pricing request (HOP-DONG-API
 * 2026-12-18 §6.2): date picker, column headers, the preview, the section order, leaving, a refused save, and the focus on
 * the first missing box.
 */
import { configure, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { QuoteEdit } from "..";
import { dealRequestRoute, priceCheckRoute } from "./price-check-answer";
import { CUSTOMER, CUSTOMER_ID, QUOTE_ACCEPTED, QUOTE_ID } from "../__fixtures__/quote-ds02";
import { DEAL_DRAFT, PRICING_REQUEST_ID } from "../__fixtures__/quote-deal";

vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 3_000 });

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
/** The band of the SKU at any cartons, per carton (ADR-0021). */
const PRICE_CHECK = priceCheckRoute({ floor: 1_100_000, suggested: 1_250_000 });

/** The drawn draft; `blank` leaves its line unpriced (an old multi-break draft reads so too). */
function renderEdit(
  over: Record<string, unknown> = {},
  put: Record<string, () => unknown> = {},
  blank = false,
) {
  const quote = {
    ...DEAL_DRAFT,
    ...(blank ? { lines: [{ ...DEAL_DRAFT.lines[0], cartonPrice: null, tiers: [] }] } : {}),
    ...over,
  };
  const api = mockApi("SALES_STAFF", {
    get: {
      [detailUrl]: () => quote,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      ...dealRequestRoute(),
    },
    post: PRICE_CHECK,
    put: { [detailUrl]: () => quote, ...put },
  });
  renderScreen(<QuoteEdit id={QUOTE_ID} />, "SALES_STAFF");
  return api;
}

describe("Quote form — round 5", () => {
  it("BO-UX-3: validity is a date picker (dd/MM/yyyy); the wanted delivery is the request's, read only", async () => {
    renderEdit();
    const valid = await screen.findByLabelText(/^Hiệu lực đến hết ngày/);
    expect(valid.tagName).toBe("INPUT");
    expect(valid).toHaveAttribute("placeholder", "dd/mm/yyyy");
    expect(valid).not.toHaveValue("");
    expect(screen.queryByLabelText(/^Giao trước ngày/)).toBeNull();
    expect(document.querySelector('input[type="date"]')).toBeNull();
  });

  it("BO-UX-14 / F3: the lines table has visible column headers; the price is the one required box", async () => {
    renderEdit({}, {}, true);
    const table = await screen.findByRole("table", { name: "Các dòng báo giá" });
    expect(
      within(table).getByRole("columnheader", { name: "Giá / thùng (₫) (bắt buộc)" }),
    ).toBeVisible();
    expect(within(table).getByRole("columnheader", { name: "Giá sàn" })).toBeVisible();
    expect(within(table).getByRole("columnheader", { name: "Giá đề xuất" })).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Số thùng dòng 1" })).toBeNull();
    await userEvent.click(
      await screen.findByRole("button", { name: /Dùng giá đề xuất 1\.250\.000/ }),
    );
    expect(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" })).toHaveValue("1.250.000");
  });

  it("BO-UX-16: the preview works the goods, the tax by the saved rate and the total", async () => {
    renderEdit();
    const preview = await screen.findByLabelText("Tạm tính");
    // 60 thùng × 1.150.000 ₫, VAT 10%.
    expect(await within(preview).findByText(/69\.000\.000/)).toBeInTheDocument();
    expect(within(preview).getByText(/6\.900\.000/)).toBeInTheDocument();
    expect(within(preview).getByText(/75\.900\.000/)).toBeInTheDocument();
  });

  it("GIAO-DIEN §1.2: request facts, lines, fees, batches, terms in that order; no freight, no 'Thêm dòng'", async () => {
    renderEdit();
    const lines = await screen.findByRole("region", { name: "Dòng hàng" });
    const fees = screen.getByRole("region", { name: "Phí" });
    expect(lines.compareDocumentPosition(fees) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const steps = Array.from(
      document.querySelectorAll("section > header"),
      (header) => header.querySelector('[aria-hidden="true"]')?.textContent,
    ).filter(Boolean);
    expect(steps).toEqual(["1", "2", "3", "4", "5"]);
    expect(screen.queryByRole("region", { name: /Vận chuyển/ })).toBeNull();
    expect(screen.queryByLabelText(/Kho dự kiến xuất/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Thêm dòng/ })).toBeNull();
  });

  it("the request number opens the request in a new tab: the address and batches are changed there", async () => {
    renderEdit();
    const link = await screen.findByRole("link", { name: /YCG-2099-0001/ });
    expect(link).toHaveAttribute("href", `/admin/sales/pricing-requests/${PRICING_REQUEST_ID}`);
    // Same tab would drop the prices typed here.
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("BO-UX-5: 'Bỏ thay đổi' leaves at once when nothing changed", async () => {
    renderEdit();
    await userEvent.click(await screen.findByRole("button", { name: "Bỏ thay đổi" }));
    expect(push).toHaveBeenCalledWith(`/admin/quotes/${QUOTE_ID}`);
  });

  it("BO-UX-5: with unsaved edits it asks first; 'Tiếp tục sửa' stays on the form", async () => {
    renderEdit();
    await userEvent.type(await screen.findByRole("textbox", { name: /^Điều khoản/ }), " thêm");
    await userEvent.click(screen.getByRole("button", { name: "Bỏ thay đổi" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Bỏ các thay đổi chưa lưu?")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Tiếp tục sửa" }));
    expect(push).not.toHaveBeenCalled();
  });

  it("BO-UX-17: a save refused by the BE is announced and takes the focus", async () => {
    const message = "Khách hàng đang tạm khoá.";
    renderEdit(
      { fees: QUOTE_ACCEPTED.fees },
      {
        [detailUrl]: () => {
          throw apiError(409, "SOMETHING_ELSE", undefined, message);
        },
      },
    );
    await userEvent.click(await screen.findByRole("button", { name: "Lưu báo giá" }));
    const alert = await screen.findByText(message);
    expect(alert.closest('[role="alert"]')).not.toBeNull();
    await waitFor(() => expect(alert.closest("[tabindex]")).toHaveFocus());
  });
});

describe("kế hoạch 2 bước 5 — lưu bị chặn đưa con trỏ tới ô thiếu đầu tiên", () => {
  it("dòng còn trống giá: 'Lưu' → con trỏ ở ô giá dòng 1", async () => {
    renderEdit({}, {}, true);
    await userEvent.click(await screen.findByRole("button", { name: "Lưu báo giá" }));
    const price = screen.getByRole("textbox", { name: "Giá / thùng dòng 1" });
    await waitFor(() => expect(price).toHaveAttribute("aria-invalid", "true"));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(document.activeElement).toBe(document.querySelector('[aria-invalid="true"]'));
  });
});

describe("kế hoạch 2 — thứ bậc thị giác của form báo giá", () => {
  it("phần dòng hàng kèm 'Còn thiếu n' theo cùng điều kiện với dấu *", async () => {
    renderEdit({}, {}, true);
    const lines = (await screen.findByRole("region", { name: "Dòng hàng" })).querySelector(
      "header",
    );
    expect(lines).toHaveTextContent("Còn thiếu 1");
    await userEvent.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1200000");
    await waitFor(() => expect(lines).toHaveTextContent("Xong"));
  });
});
