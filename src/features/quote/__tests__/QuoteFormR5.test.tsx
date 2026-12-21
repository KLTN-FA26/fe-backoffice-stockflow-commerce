import { configure, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { QuoteCreate, QuoteEdit } from "..";
import { priceCheckRoute } from "./price-check-answer";
import {
  CUSTOMER,
  CUSTOMER_ID,
  QUOTE_ACCEPTED,
  QUOTE_DRAFT_PLATE_UNPRICED,
  QUOTE_ID,
  SKU,
} from "../__fixtures__/quote-ds02";

// The quote form now also loads the address book and warehouses (VC-7, VC-9); on a busy parallel run the default
// 5 s per test and 1 s per `findBy` are too short for the whole form to render.
vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 3_000 });

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(`customerId=${CUSTOMER_ID}`),
}));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

const detailUrl = `/quotes/${QUOTE_ID}`;
const sku = (extra: Record<string, unknown> = {}) => ({
  id: "v1",
  productId: "p1",
  sku: SKU,
  name: "Ly 12oz xanh",
  ownerCustomerId: CUSTOMER_ID,
  status: "ACTIVE",
  ...extra,
});
/** The band of the SKU at any cartons, per carton (ADR-0021). */
const PRICE_CHECK = priceCheckRoute({ floor: 1_100_000, suggested: 1_250_000 });

function renderCreate(
  skuExtra: Record<string, unknown> = {},
  post: Record<string, () => unknown> = {},
) {
  const api = mockApi("SALES_STAFF", {
    get: {
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      "/customer-skus": () => [sku(skuExtra)],
    },
    post: { ...PRICE_CHECK, ...post },
  });
  renderScreen(<QuoteCreate />, "SALES_STAFF");
  return api;
}

describe("Quote form — round 5", () => {
  it("BO-UX-3: validity and wanted delivery are date pickers (dd/MM/yyyy), not native date inputs", async () => {
    renderCreate();
    const valid = await screen.findByLabelText(/^Hiệu lực đến hết ngày/);
    // Ô gõ dd/mm/yyyy (không phải ô date gốc, không phải nút trơ)
    expect(valid.tagName).toBe("INPUT");
    expect(valid).toHaveAttribute("placeholder", "dd/mm/yyyy");
    // S02-2: filled in with today + 30 days (owner decision UX-Q2), still editable.
    expect(valid).not.toHaveValue("");
    expect(screen.getByText("Còn 30 ngày")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Giao trước ngày/).tagName).toBe("INPUT");
    expect(document.querySelector('input[type="date"]')).toBeNull();
  });

  it("BO-UX-14 / BO-UX-4 / F3: the lines table has visible column headers and the carton price is grouped", async () => {
    renderCreate({ unitsPerCarton: 1000 });
    // One valid SKU: chosen already, shown as plain text (R6).
    await screen.findByText("Ly 12oz xanh");
    const table = screen.getByRole("table", { name: "Các dòng báo giá" });
    // Kế hoạch 2 bước 5: required columns carry "*" (hidden from screen readers, which hear "(bắt buộc)").
    expect(within(table).getByRole("columnheader", { name: "Thùng (bắt buộc)" })).toBeVisible();
    // ADR-0021: the price is not required - a blank one is saved at the band's suggestion.
    expect(within(table).getByRole("columnheader", { name: "Giá / thùng (đ)" })).toBeVisible();
    expect(within(table).getByRole("columnheader", { name: "Giá sàn" })).toBeVisible();
    expect(within(table).getByRole("columnheader", { name: "Giá đề xuất" })).toBeVisible();
    // An SKU chosen with no cartons yet: a short reminder, nothing locked.
    expect(screen.getByText("Thiếu số thùng")).toBeInTheDocument();
    expect(screen.queryByText("Thiếu giá")).toBeNull();
    await userEvent.type(screen.getByRole("textbox", { name: "Số thùng dòng 1" }), "20");
    // ADR-0021: the suggested price of the band at the line's cartons.
    await userEvent.click(
      await screen.findByRole("button", { name: /Dùng giá đề xuất 1\.250\.000/ }),
    );
    expect(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" })).toHaveValue("1.250.000");
    expect(screen.queryByText("Thiếu số thùng")).toBeNull();
    expect(screen.queryByText("Thiếu giá")).toBeNull();
  });

  it("BO-UX-16: with units per carton and tax rate on the customer SKU, the total is previewed before saving", async () => {
    renderCreate({ unitsPerCarton: 1000, taxRate: 10 });
    // One valid SKU: chosen already, shown as plain text (R6).
    await screen.findByText("Ly 12oz xanh");
    await userEvent.type(screen.getByRole("textbox", { name: "Số thùng dòng 1" }), "60");
    const table = screen.getByRole("table", { name: "Các dòng báo giá" });
    expect(await within(table).findByText("60.000")).toBeInTheDocument();
    await userEvent.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1150000");
    const preview = screen.getByLabelText("Tạm tính");
    // 60 thùng × 1.150.000 ₫, VAT 10%.
    expect(await within(preview).findByText(/69\.000\.000/)).toBeInTheDocument();
    expect(within(preview).getByText(/6\.900\.000/)).toBeInTheDocument();
    expect(within(preview).getByText(/75\.900\.000/)).toBeInTheDocument();
  });

  it("BO-UX-16: without those fields (older BE) the goods amount still previews, tax waits for the save", async () => {
    renderCreate();
    // One valid SKU: chosen already, shown as plain text (R6).
    await screen.findByText("Ly 12oz xanh");
    await userEvent.type(screen.getByRole("textbox", { name: "Số thùng dòng 1" }), "60");
    const preview = screen.getByLabelText("Tạm tính");
    expect(within(preview).getByText("chưa đủ giá")).toBeInTheDocument();
    await userEvent.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1150000");
    expect(await within(preview).findByText(/69\.000\.000/)).toBeInTheDocument();
    expect(within(preview).getByText("tính khi lưu")).toBeInTheDocument();
  });

  it("GIAO-DIEN §1.2: the lines come before the shipping and fees; no 'Thêm dòng' (F2)", async () => {
    renderCreate();
    const lines = await screen.findByRole("region", { name: "Dòng hàng" });
    const freight = await screen.findByRole("region", { name: "Vận chuyển & phí" });
    expect(lines.compareDocumentPosition(freight) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const sectionSteps = () =>
      Array.from(
        document.querySelectorAll("section > header"),
        (header) => header.querySelector('[aria-hidden="true"]')?.textContent,
      ).filter(Boolean);
    expect(sectionSteps()).toEqual(["1", "2", "3", "4", "5"]);
    const batches = screen.getByLabelText(/^Số đợt giao dự kiến/);
    await userEvent.clear(batches);
    await userEvent.type(batches, "2");
    expect(sectionSteps()).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(screen.queryByRole("button", { name: /Thêm dòng/ })).toBeNull();
  });

  it("BO-UX-5: 'Bỏ thay đổi' leaves at once when nothing changed", async () => {
    renderCreate();
    await screen.findByText("Ly 12oz xanh");
    expect(screen.queryByRole("link", { name: "Huỷ" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Bỏ thay đổi" }));
    expect(push).toHaveBeenCalledWith("/admin/quotes");
  });

  it("BO-UX-5: with unsaved edits it asks first; 'Tiếp tục sửa' stays on the form", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => QUOTE_DRAFT_PLATE_UNPRICED,
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        "/customer-skus": () => [sku()],
      },
      post: PRICE_CHECK,
    });
    renderScreen(<QuoteEdit id={QUOTE_ID} />, "SALES_STAFF");
    await userEvent.type(await screen.findByRole("textbox", { name: /^Điều khoản/ }), " thêm");
    await userEvent.click(screen.getByRole("button", { name: "Bỏ thay đổi" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Bỏ các thay đổi chưa lưu?")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Tiếp tục sửa" }));
    expect(push).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Bỏ thay đổi" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Bỏ thay đổi" }),
    );
    expect(push).toHaveBeenCalledWith(`/admin/quotes/${QUOTE_ID}`);
  });

  it("BO-UX-17: a save refused by the BE is announced and takes the focus", async () => {
    const message = "Khách hàng đang tạm khoá.";
    mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => ({ ...QUOTE_DRAFT_PLATE_UNPRICED, fees: QUOTE_ACCEPTED.fees }),
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        "/customer-skus": () => [sku()],
      },
      post: PRICE_CHECK,
      put: {
        [detailUrl]: () => {
          throw apiError(409, "SOMETHING_ELSE", undefined, message);
        },
      },
    });
    renderScreen(<QuoteEdit id={QUOTE_ID} />, "SALES_STAFF");
    await userEvent.click(await screen.findByRole("button", { name: "Lưu báo giá" }));
    const alert = await screen.findByText(message);
    expect(alert.closest('[role="alert"]')).not.toBeNull();
    await waitFor(() => expect(alert.closest("[tabindex]")).toHaveFocus());
  });
});

describe("kế hoạch 2 bước 5 — lưu bị chặn đưa con trỏ tới ô thiếu đầu tiên", () => {
  it("dòng còn trống số thùng: 'Lưu nháp' → con trỏ ở ô số thùng dòng 1", async () => {
    renderCreate({ unitsPerCarton: 1000 });
    await screen.findByText("Ly 12oz xanh");
    await userEvent.click(screen.getByRole("button", { name: "Lưu nháp" }));
    const cartons = screen.getByRole("textbox", { name: "Số thùng dòng 1" });
    await waitFor(() => expect(cartons).toHaveAttribute("aria-invalid", "true"));
    await waitFor(() => expect(document.activeElement).toHaveAttribute("aria-invalid", "true"));
  });

  it("con trỏ ở ô lỗi ĐẦU TIÊN theo màn hình, không bị RHF kéo xuống ô đăng ký trước", async () => {
    renderCreate({ unitsPerCarton: 1000 });
    await screen.findByText("Ly 12oz xanh");
    await userEvent.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Số thùng dòng 1" })).toHaveAttribute(
        "aria-invalid",
        "true",
      ),
    );
    // Sau cả nhịp focus của RHF (setTimeout) con trỏ vẫn ở ô lỗi đầu tiên.
    await new Promise((resolve) => setTimeout(resolve, 20));
    const first = document.querySelector('[aria-invalid="true"]');
    expect(document.activeElement).toBe(first);
  });
});

describe("kế hoạch 2 — thứ bậc thị giác của form báo giá", () => {
  it("các phần đánh số, kèm 'Còn thiếu n' theo cùng điều kiện với dấu *", async () => {
    renderCreate({ unitsPerCarton: 1000 });
    await screen.findByText("Ly 12oz xanh");
    const lines = screen.getByRole("region", { name: "Dòng hàng" }).querySelector("header");
    // One line, its SKU chosen: cartons missing (a blank price is not, ADR-0021: the BE saves its suggestion).
    expect(lines).toHaveTextContent("Còn thiếu 1");
    await userEvent.type(screen.getByRole("textbox", { name: "Số thùng dòng 1" }), "20");
    await waitFor(() => expect(lines).toHaveTextContent("Xong"));
  });
});
