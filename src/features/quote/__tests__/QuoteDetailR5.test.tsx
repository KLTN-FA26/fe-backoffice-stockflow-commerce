import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { QuoteDetail } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_ACCEPTED, QUOTE_ID, SKU } from "../__fixtures__/quote-ds02";
import { DEAL_READY } from "../__fixtures__/quote-deal";

import { PROJECT_ID, PROJECT_NAME } from "./project-picker";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const detailUrl = `/quotes/${QUOTE_ID}`;
const CONVERSATION_ID = "c4a70000-0000-4000-8000-000000000101";
const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 1,
  totalElements: items.length,
  totalPages: 1,
});

function renderDetail(quote: unknown, extra: Record<string, (params: unknown) => unknown> = {}) {
  const api = mockApi("SALES_STAFF", {
    get: { [detailUrl]: () => quote, [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER, ...extra },
  });
  renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
  return api;
}

describe("Quote detail — round 5", () => {
  it("BO-UX-18: a line shows its design name, its SKU and units per carton; the rate sits by the tax", async () => {
    const line = { ...QUOTE_ACCEPTED.lines[0], designName: "Ly logo Tết" };
    renderDetail({ ...QUOTE_ACCEPTED, lines: [line] });
    const table = within(await screen.findByRole("region", { name: /^Dòng báo giá/ })).getByRole(
      "table",
    );
    expect(within(table).getByText(SKU)).toBeInTheDocument();
    expect(within(table).getByText("Ly logo Tết")).toBeInTheDocument();
    expect(within(table).getByText("1.000 cái/thùng")).toBeInTheDocument();
    expect(within(table).queryByRole("columnheader", { name: "Thuế suất" })).toBeNull();
    const goods = within(table).getByText("Ly logo Tết").closest("tr");
    expect(goods).toHaveTextContent("10%6.900.000");
  });

  it("owner 30/12/2026: goods and fees in one table, the grand total the last figure of the sheet", async () => {
    renderDetail(QUOTE_ACCEPTED);
    const sheet = await screen.findByRole("region", { name: "Tờ báo giá" });
    const rows = within(within(sheet).getByRole("table")).getAllByRole("row").slice(1);
    // 60 thùng × 1.150.000 ₫, then the plate fee of the same product as one item
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("60 thùng");
    expect(rows[0]).toHaveTextContent("69.000.000");
    expect(rows[1]).toHaveTextContent("Phí khuôn");
    expect(rows[1]).toHaveTextContent("1 khoản");
    expect(rows[1]).toHaveTextContent("1.500.000");
    // Its product stands right above it: the SKU is not said again
    expect(rows[1]).not.toHaveTextContent(SKU);
    expect(sheet.textContent?.replace(/\s/g, " ")).toMatch(
      /Tổng có thuếKhách đã chấp nhận77\.550\.000 ₫$/,
    );
  });

  it("owner 30/12/2026: an old quote's own terms are still read, one without them says nothing of terms", async () => {
    renderDetail(QUOTE_ACCEPTED);
    expect(await screen.findByRole("region", { name: /^Điều khoản khác/ })).toHaveTextContent(
      "Giá đã gồm in 2 màu; giao theo đợt trong hợp đồng.",
    );
  });

  it("a quote without terms has no word of them", async () => {
    renderDetail({ ...QUOTE_ACCEPTED, terms: undefined });
    await screen.findByRole("region", { name: "Tờ báo giá" });
    expect(screen.queryByText(/Điều khoản/)).toBeNull();
  });

  it("BO-UX-20: history names who made the change when the BE sends it", async () => {
    const history = [
      { ...QUOTE_ACCEPTED.history[0], changedByName: "Trần Văn Sales" },
      ...QUOTE_ACCEPTED.history.slice(1),
    ];
    renderDetail({ ...QUOTE_ACCEPTED, history });
    // Lịch sử hiện thẳng cuối trang (không còn tab vận chuyển nội bộ, 18/12/2026).
    // Bảng lịch sử có cột "Người thực hiện"
    const table = within(await screen.findByRole("region", { name: "Lịch sử" }));
    expect(await table.findByRole("cell", { name: "Trần Văn Sales" })).toBeInTheDocument();
  });

  it("#286: customer name, sender and responder come from the quote — no customer lookup for the name", async () => {
    const api = mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => ({
          ...QUOTE_ACCEPTED,
          status: "CHANGES_REQUESTED",
          customerName: "Khách hàng demo",
          customerCode: "0399990001",
          sentAt: "2099-11-12T06:00:00Z",
          sentBy: "aa40c7cb-70b4-2d3a-f730-e2b5a217c662",
          sentByName: "Trần Văn Sales",
          respondedAt: "2099-11-13T06:00:00Z",
          respondedBy: "82c2b7d7-c0ae-51e1-4414-23e2e625febb",
          respondedByName: "Nguyễn Thị Khách",
        }),
      },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    // Once on the page: the first fact of the sheet, not in the header as well
    expect(await screen.findByRole("link", { name: "Khách hàng demo" })).toBeInTheDocument();
    expect(screen.getAllByText("Khách hàng demo")).toHaveLength(1);
    // GIAO-DIEN §2.2: the send / response marks moved to the history tab; no technical id anywhere on the page.
    expect(screen.queryByText(/aa40c7cb/)).toBeNull();
    expect(api.get.mock.calls.some(([url]) => String(url).startsWith("/customers"))).toBe(false);
  });

  it("BO-UX-19: a sent quote says who waits until when, and links the quote's conversation", async () => {
    const api = renderDetail(
      { ...QUOTE_ACCEPTED, status: "SENT", validUntil: "2099-11-26" },
      {
        "/chat/conversations": (params) =>
          (params as Record<string, string>).contextKind === "QUOTE"
            ? page([{ id: CONVERSATION_ID }])
            : page([]),
      },
    );
    expect(
      await screen.findByText("Chờ khách phản hồi trong chat, đến hết 26/11/2099."),
    ).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Mở chat" })).toHaveAttribute(
      "href",
      `/admin/chat/${CONVERSATION_ID}`,
    );
    const call = api.get.mock.calls.find((c) => c[0] === "/chat/conversations");
    expect((call?.[1] as { params: Record<string, string> }).params).toMatchObject({
      contextKind: "QUOTE",
      contextId: QUOTE_ID,
    });
  });

  it("BO-UX-19: no conversation about the quote → the customer's latest one", async () => {
    renderDetail(
      { ...QUOTE_ACCEPTED, status: "SENT", validUntil: "2099-11-26" },
      {
        "/chat/conversations": (params) =>
          (params as Record<string, string>).customerId === CUSTOMER_ID
            ? page([{ id: CONVERSATION_ID }])
            : page([]),
      },
    );
    expect(await screen.findByRole("link", { name: "Mở chat" })).toHaveAttribute(
      "href",
      `/admin/chat/${CONVERSATION_ID}`,
    );
  });

  describe("the project's own chat in the header's menu", () => {
    const waiting = {
      ...QUOTE_ACCEPTED,
      status: "SENT",
      validUntil: "2099-11-26",
      projectId: PROJECT_ID,
      projectName: PROJECT_NAME,
    };
    async function openMenu(conversations: (params: unknown) => unknown) {
      renderDetail(waiting, { "/chat/conversations": conversations });
      await screen.findByRole("link", { name: "Mở chat" });
      await userEvent.click(screen.getByRole("button", { name: "Thao tác khác với báo giá" }));
      await screen.findByRole("button", { name: "Thu hồi để sửa" });
    }

    it("stays when the strip fell back on another chat of the customer", async () => {
      await openMenu((params) =>
        (params as Record<string, string>).customerId === CUSTOMER_ID
          ? page([{ id: CONVERSATION_ID }])
          : page([]),
      );
      expect(screen.getByRole("button", { name: "Mở chat" })).toBeInTheDocument();
    });

    it("gives way when the strip opens the quote's own conversation", async () => {
      await openMenu((params) =>
        (params as Record<string, string>).contextKind === "QUOTE"
          ? page([{ id: CONVERSATION_ID }])
          : page([]),
      );
      expect(screen.queryByRole("button", { name: "Mở chat" })).toBeNull();
    });
  });

  it("BO-UX-19: an expired quote offers 'Xin giá mới' for the same customer", async () => {
    renderDetail({ ...QUOTE_ACCEPTED, status: "EXPIRED" });
    expect(await screen.findByText(/Báo giá hết hiệu lực/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xin giá mới" })).toHaveAttribute(
      "href",
      `/admin/sales/pricing-requests/new?customerId=${CUSTOMER_ID}`,
    );
  });

  it("send confirmation names the total the customer will see", async () => {
    renderDetail({ ...QUOTE_ACCEPTED, ...DEAL_READY, status: "DRAFT", accepted: undefined });
    await userEvent.click(await screen.findByRole("button", { name: /Gửi khách/ }));
    expect(
      within(await screen.findByRole("dialog")).getByText(/Tổng có thuế 77\.550\.000/),
    ).toBeInTheDocument();
  });
  // The conversion addresses (BO-UX-21, S03-2) follow VC-8 now: ConvertQuoteDialog.test.tsx.
});
