import { configure, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QUOTE_DEFAULT_VALIDITY_DAYS } from "@/constants/numbers";
import { formatDate } from "@/lib/format/date";
import { mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { QuoteDetail, QuoteEdit } from "..";
import {
  CUSTOMER,
  CUSTOMER_ID,
  QUOTE_ACCEPTED,
  QUOTE_DRAFT_PLATE_UNPRICED,
  QUOTE_ID,
} from "../__fixtures__/quote-ds02";
import { DEAL_DRAFT, DEAL_READY } from "../__fixtures__/quote-deal";
import { defaultValidUntil } from "../form-body";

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

describe("default quote validity (UX-Q2, S02-2)", () => {
  it("is today + 30 days, in Vietnam time", () => {
    expect(QUOTE_DEFAULT_VALIDITY_DAYS).toBe(30);
    expect(defaultValidUntil("2026-11-26")).toBe("2026-12-26");
    expect(defaultValidUntil("2026-12-10")).toBe("2027-01-09");
  });
});

describe("Quote line — SKU is the pricing request's (HOP-DONG-API 2026-12-18 §6.2)", () => {
  it("on a two-line draft, each SKU is read only text: no SKU box, no line to add", async () => {
    const line = DEAL_DRAFT.lines[0];
    mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => ({
          ...DEAL_DRAFT,
          lines: [
            { ...line, designName: "Ly 12oz xanh" },
            { ...line, id: "line-2", lineNo: 2, sku: "LY-16OZ-DO", designName: "Ly 16oz đỏ" },
          ],
        }),
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      },
    });
    renderScreen(<QuoteEdit id={QUOTE_ID} />, "SALES_STAFF");
    expect(await screen.findByText("Ly 16oz đỏ")).toBeInTheDocument();
    expect(screen.getByText("Ly 12oz xanh")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /Sản phẩm/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Thêm dòng/ })).toBeNull();
    expect(screen.queryByRole("textbox", { name: /Số thùng dòng/ })).toBeNull();
  });
});

describe("Quote detail — next step and send confirmation (S03-1)", () => {
  const priced = {
    ...QUOTE_DRAFT_PLATE_UNPRICED,
    // HOP-DONG-API 2026-12-18 §6.7: drawn from a costed pricing request.
    ...DEAL_READY,
    fees: QUOTE_ACCEPTED.fees,
    priced: true,
    proposed: QUOTE_ACCEPTED.proposed,
    validUntil: "2099-11-26T16:59:59Z",
  };

  it("a draft still missing prices says to enter them; a fully priced one says to check and send", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => QUOTE_DRAFT_PLATE_UNPRICED,
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      },
    });
    const first = renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    // GIAO-DIEN §2.2: the one strip says what blocks the send and leads to the editor.
    expect(await screen.findByText("Chưa nhập phí khuôn, sửa báo giá để nhập")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sửa báo giá" })).toBeInTheDocument();
    first.unmount();

    mockApi("SALES_STAFF", {
      get: { [detailUrl]: () => priced, [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    await waitFor(() => expect(screen.getByRole("button", { name: /Gửi khách/ })).toBeEnabled());
    expect(screen.queryByText("Còn thiếu giá / phí")).toBeNull();
  });

  it("the confirmation says who the quote goes to and until which day it is valid", async () => {
    mockApi("SALES_STAFF", {
      get: { [detailUrl]: () => priced, [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    await userEvent.click(await screen.findByRole("button", { name: /Gửi khách/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Gửi cho")).toBeInTheDocument();
    expect(await within(dialog).findByText("Khách hàng demo")).toBeInTheDocument();
    expect(within(dialog).getByText("Hiệu lực đến hết ngày")).toBeInTheDocument();
    // The same formatter the quote screens use, so the test follows the app's date format.
    expect(dialog.textContent).toContain(formatDate("2099-11-26T16:59:59Z"));
  });
});
