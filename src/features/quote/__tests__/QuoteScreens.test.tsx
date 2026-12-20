import { configure, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toast } from "@/components/shared/Toast";
import { useBreadcrumbLabelStore } from "@/lib/store/use-breadcrumb-labels";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { QuoteDetail, QuoteEdit, QuoteList } from "..";
import {
  CUSTOMER,
  CUSTOMER_ID,
  ORDER_ID,
  QUOTE_ACCEPTED,
  QUOTE_DRAFT_PLATE_UNPRICED,
  QUOTE_ID,
  QUOTE_ROW,
  SKU,
} from "../__fixtures__/quote-ds02";
import { DEAL_DRAFT, DEAL_READY, QUOTE_ACCEPTED_WITH_ADDRESS } from "../__fixtures__/quote-deal";
import { dealRequestRoute, priceCheckRoute } from "./price-check-answer";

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
const priced = {
  ...QUOTE_DRAFT_PLATE_UNPRICED,
  // HOP-DONG-API shipping-fee §1.7–§1.8: address, warehouse, surcharges, a matching estimate.
  ...DEAL_READY,
  fees: QUOTE_ACCEPTED.fees,
  priced: true,
  proposed: QUOTE_ACCEPTED.proposed,
};

const revisionDraft = {
  ...QUOTE_DRAFT_PLATE_UNPRICED,
  revision: 2,
  sentAt: "2099-11-12T06:00:00Z",
  history: [
    { revision: 1, toStatus: "DRAFT", changedAt: "2099-11-12T03:00:00Z" },
    { revision: 1, fromStatus: "DRAFT", toStatus: "SENT", changedAt: "2099-11-12T06:00:00Z" },
    {
      revision: 1,
      fromStatus: "SENT",
      toStatus: "CHANGES_REQUESTED",
      reason: "Giảm giá 5%",
      changedAt: "2099-11-13T03:00:00Z",
    },
    {
      revision: 2,
      fromStatus: "CHANGES_REQUESTED",
      toStatus: "DRAFT",
      changedAt: "2099-11-14T03:00:00Z",
    },
  ],
};

/** "Huỷ báo giá" là việc nguy hiểm → nằm trong menu "⋯" của header đối tượng (backoffice-erp-ui B10). */
const MORE = "Thao tác khác với báo giá";
async function openCancel(name: string) {
  await userEvent.click(await screen.findByRole("button", { name: MORE }));
  await userEvent.click(await screen.findByRole("button", { name }));
}
/** Có mục huỷ `name` trong menu "⋯" không (menu luôn có — ít nhất "Tải PDF"). */
async function cancelVisible(name: string): Promise<boolean> {
  await userEvent.click(await screen.findByRole("button", { name: MORE }));
  await screen.findByRole("button", { name: "Tải PDF" });
  return screen.queryByRole("button", { name }) !== null;
}

describe("Quote list", () => {
  it("real rows, Vietnamese status, status filter as repeated params (page 0-based)", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { "/quotes": () => bePage([QUOTE_ROW]), [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER },
    });
    renderScreen(<QuoteList />, "SALES_STAFF", "?status=CONVERTED");
    expect(await screen.findByRole("link", { name: "QT-20261120-9001" })).toHaveAttribute(
      "href",
      detailUrl.replace("/quotes", "/admin/quotes"),
    );
    expect(await screen.findAllByText("Đã tạo đơn")).not.toHaveLength(0);
    const call = api.get.mock.calls.find((c) => c[0] === "/quotes")?.[1] as {
      params: URLSearchParams;
    };
    expect(call.params.getAll("status")).toEqual(["CONVERTED"]);
    expect(call.params.get("page")).toBe("0");
  });
});

describe("Quote detail", () => {
  it("TC-F03-02: shows BE line total, fee and total with tax", async () => {
    mockApi("SALES_STAFF", {
      get: { [detailUrl]: () => QUOTE_ACCEPTED, [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    const table = within(await screen.findByRole("region", { name: /^Dòng báo giá/ })).getByRole(
      "table",
    );
    expect(within(table).getByText(SKU)).toBeInTheDocument();
    expect(within(table).getAllByText(/69\.000\.000/)).not.toHaveLength(0);
    expect(screen.getAllByText(/1\.500\.000/)).not.toHaveLength(0);
    expect(screen.getAllByText(/77\.550\.000/)).not.toHaveLength(0);
  });

  it.each([{ fees: 0 }, {}])(
    "báo giá có dòng chưa giá vẫn mở được (proposed %j)",
    async (proposed) => {
      mockApi("SALES_STAFF", {
        get: {
          [detailUrl]: () => ({ ...QUOTE_DRAFT_PLATE_UNPRICED, proposed }),
          [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        },
      });
      renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
      expect(await screen.findByText(/Chưa đủ giá/)).toBeInTheDocument();
      expect(screen.queryByText(/Dữ liệu trả về không đúng định dạng/)).not.toBeInTheDocument();
    },
  );

  it("DRAFT with an unpriced plate fee: send is blocked with the reason", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => QUOTE_DRAFT_PLATE_UNPRICED,
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    expect(await screen.findByRole("button", { name: /Gửi khách/ })).toBeDisabled();
    expect(screen.getByText("Chưa nhập phí khuôn — sửa báo giá để nhập")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tạo đơn" })).not.toBeInTheDocument();
  });

  it("DRAFT send posts {version}; a BE refusal shows its Vietnamese message", async () => {
    const message = "Báo giá QT-20261120-9001 đã hết hiệu lực.";
    const api = mockApi("SALES_STAFF", {
      get: { [detailUrl]: () => priced, [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER },
      post: {
        [`${detailUrl}/sending`]: () => {
          throw apiError(409, "QUOTE_EXPIRED", undefined, message);
        },
      },
    });
    const toastError = vi.spyOn(toast, "error");
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    await userEvent.click(await screen.findByRole("button", { name: /Gửi khách/ }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Gửi khách" }),
    );
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${detailUrl}/sending`, { version: 0 }),
    );
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(message));
  });

  it("LC-3: cancelling a draft warns that a quote request it came from will close", async () => {
    mockApi("SALES_STAFF", {
      get: { [detailUrl]: () => priced, [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    await openCancel("Huỷ báo giá");
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(
        /Nếu nháp này lập từ yêu cầu báo giá của khách, huỷ sẽ đóng yêu cầu đó\. Chỉ sai giá hay số thùng thì sửa nháp thay vì huỷ\./,
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Huỷ báo giá" })).toBeDisabled();
  });

  it("stale version (409 OPTIMISTIC_LOCK) → 'đã tải lại' and refetch", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { [detailUrl]: () => priced, [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER },
      post: {
        [`${detailUrl}/sending`]: () => {
          throw apiError(409, "OPTIMISTIC_LOCK");
        },
      },
    });
    const toastError = vi.spyOn(toast, "error");
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    await userEvent.click(await screen.findByRole("button", { name: /Gửi khách/ }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Gửi khách" }),
    );
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("Dữ liệu vừa thay đổi, đã tải lại."),
    );
    await waitFor(() =>
      expect(api.get.mock.calls.filter((c) => c[0] === detailUrl).length).toBeGreaterThan(1),
    );
  });

  it("TC-F04-01: ACCEPTED → Tạo đơn posts conversion and goes to the order's contract", async () => {
    const converted = {
      ...QUOTE_ACCEPTED,
      status: "CONVERTED",
      version: 3,
      convertedOrder: {
        orderId: ORDER_ID,
        orderNumber: "SO-20261120-900001",
        status: "DRAFT",
        total: 77550000,
      },
    };
    const api = mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => QUOTE_ACCEPTED_WITH_ADDRESS,
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        [`/customers/${CUSTOMER_ID}/addresses`]: () => [],
      },
      post: { [`${detailUrl}/conversion`]: () => converted },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    await userEvent.click(await screen.findByRole("button", { name: "Tạo đơn" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(/Đơn chưa giữ hàng; bước tiếp theo là lập hợp đồng/),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Tạo đơn" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${detailUrl}/conversion`, { version: 2 }),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/admin/orders/${ORDER_ID}#contract`));
  });
  it("báo giá đã tạo đơn, giá đã được duyệt: dải đầu trang dẫn tới hợp đồng của đơn", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => ({
          ...QUOTE_ACCEPTED,
          status: "CONVERTED",
          version: 3,
          convertedOrder: {
            orderId: ORDER_ID,
            orderNumber: "SO-20261120-900001",
            status: "DRAFT",
            total: 77550000,
          },
          priceReview: {
            id: "review-1",
            revision: QUOTE_ACCEPTED.revision,
            outcome: "APPROVED",
            submittedAt: "2026-11-20T01:00:00Z",
            decidedAt: "2026-11-20T02:00:00Z",
            lines: [],
          },
        }),
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    expect(await screen.findByRole("link", { name: "Hợp đồng" })).toHaveAttribute(
      "href",
      `/admin/orders/${ORDER_ID}#contract`,
    );
    expect(screen.getByRole("link", { name: "Mở đơn" })).toHaveAttribute(
      "href",
      `/admin/orders/${ORDER_ID}`,
    );
  });
  it("SKU_NOT_SELLABLE khi tạo đơn: câu BE hiện đúng một lần, không nối thêm câu của FE", async () => {
    const message =
      "Báo giá QT-20261120-9001 có SKU không còn bán (LY-X): huỷ báo giá kèm lý do rồi lập báo giá mới.";
    mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => QUOTE_ACCEPTED_WITH_ADDRESS,
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        [`/customers/${CUSTOMER_ID}/addresses`]: () => [],
      },
      post: {
        [`${detailUrl}/conversion`]: () => {
          throw apiError(409, "SKU_NOT_SELLABLE", undefined, message);
        },
      },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    await userEvent.click(await screen.findByRole("button", { name: "Tạo đơn" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Tạo đơn" }));
    await within(dialog).findByText(/lập báo giá mới/);
    expect(within(dialog).getAllByText(/lập báo giá mới/)).toHaveLength(1);
    expect(dialog.textContent).not.toContain("Huỷ báo giá (ghi lý do)");
  });

  it.each([
    ["every line PURCHASABLE", ["PURCHASABLE"], false],
    ["lines without purchasability (old data)", [undefined], false],
    ["one line no longer sold", ["PURCHASABLE", "PRODUCT_INACTIVE"], true],
  ])("BE-14: ACCEPTED shows the SKU cancel button only when %s", async (_name, values, shown) => {
    const line = QUOTE_ACCEPTED.lines[0]!;
    mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => ({
          ...QUOTE_ACCEPTED,
          lines: values.map((purchasability, index) => ({
            ...line,
            id: `line-${index}`,
            lineNo: index + 1,
            purchasability,
          })),
        }),
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    await screen.findByRole("button", { name: "Tạo đơn" });
    expect(await cancelVisible("Huỷ báo giá đã chấp nhận")).toBe(shown);
  });

  it.each([
    ["ACTIVE", false],
    ["BLOCKED", true],
    ["INACTIVE", true],
  ])("LC-2: ACCEPTED, every SKU sold, customer %s → cancel button %s", async (status, shown) => {
    mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => QUOTE_ACCEPTED,
        [`/customers/${CUSTOMER_ID}`]: () => ({ ...CUSTOMER, status }),
      },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    await screen.findByRole("button", { name: "Tạo đơn" });
    await screen.findAllByText(CUSTOMER.fullName);
    expect(await cancelVisible("Huỷ báo giá đã chấp nhận")).toBe(shown);
  });

  it("LC-2: the cancel dialog of an accepted quote names both reasons and needs a reason", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => QUOTE_ACCEPTED,
        [`/customers/${CUSTOMER_ID}`]: () => ({ ...CUSTOMER, status: "BLOCKED" }),
      },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    await openCancel("Huỷ báo giá đã chấp nhận");
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/khách không còn hoạt động/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Huỷ báo giá" })).toBeDisabled();
  });

  it("QD-16: an accepted legacy quote cannot become an order but can be cancelled, even for an ACTIVE customer", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => ({ ...QUOTE_ACCEPTED, legacy: true }),
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    expect(
      await screen.findByText(/Báo giá cũ — chỉ xem\. Cần bán: lập báo giá mới/),
    ).toBeInTheDocument();
    await openCancel("Huỷ báo giá đã chấp nhận");
    expect(screen.queryByRole("button", { name: "Tạo đơn" })).not.toBeInTheDocument();
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Báo giá cũ .* không tạo đơn được/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Huỷ báo giá" })).toBeDisabled();
  });

  it("DRAFT có dòng chưa có nhóm thuế: chặn gửi và nêu dòng", async () => {
    const line = { ...priced.lines[0], taxClass: undefined, taxRate: undefined };
    mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => ({ ...priced, lines: [line] }),
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    expect(await screen.findByRole("button", { name: /Gửi khách/ })).toBeDisabled();
    expect(screen.getByText(/Dòng 1 .*chưa có nhóm thuế/)).toBeInTheDocument();
  });

  it("bản nháp sửa hiện 'Khách yêu cầu sửa' lấy từ lịch sử (BE đã xoá customerFeedback)", async () => {
    mockApi("SALES_STAFF", {
      get: { [detailUrl]: () => revisionDraft, [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER },
    });
    renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
    expect(await screen.findByText(/Khách yêu cầu sửa/)).toBeInTheDocument();
    expect(screen.getByText(/Khách yêu cầu sửa/).parentElement).toHaveTextContent("Giảm giá 5%");
  });
});

describe("Quote form (edit of a draft drawn from a costed pricing request, HOP-DONG-API 2026-12-18 §6.2)", () => {
  /** The drawn draft, its line unpriced (as an old multi-break one reads). */
  const unpriced = {
    ...DEAL_DRAFT,
    lines: [{ ...DEAL_DRAFT.lines[0], cartonPrice: null, tiers: [] }],
  };
  const renderEdit = (quote: unknown = DEAL_DRAFT) => {
    const api = mockApi("SALES_STAFF", {
      get: {
        [detailUrl]: () => quote,
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        ...dealRequestRoute(),
      },
      post: priceCheckRoute({ floor: 1_000_000, suggested: 1_150_000 }),
      put: { [detailUrl]: () => quote },
    });
    renderScreen(<QuoteEdit id={QUOTE_ID} />, "SALES_STAFF");
    return api;
  };

  it("SKU and cartons are the request's, read only; the suggested price fills the box; no 'Thêm dòng'", async () => {
    renderEdit(unpriced);
    const user = userEvent.setup();
    expect(await screen.findByRole("table", { name: "Các dòng báo giá" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /Sản phẩm \(SKU riêng\)/ })).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Số thùng dòng 1" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Thêm dòng/ })).toBeNull();
    await user.click(await screen.findByRole("button", { name: /Dùng giá đề xuất 1\.150\.000/ }));
    expect(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" })).toHaveValue("1.150.000");
    expect(screen.getByText(/≈ 1\.150.*\/cái/)).toBeInTheDocument();
  });

  it("WF-02 audit: names the quote in the breadcrumb", async () => {
    renderEdit();
    await screen.findByRole("table", { name: "Các dòng báo giá" });
    expect(useBreadcrumbLabelStore.getState().labels[QUOTE_ID]).toBe(DEAL_DRAFT.quoteNumber);
  });

  it("WF-02 A3: the form previews goods, fees, tax by the saved rates and the total with tax", async () => {
    renderEdit();
    const preview = await screen.findByLabelText("Tạm tính");
    // 60 thùng × 1.150.000 ₫; phí khuôn chưa nhập; thuế 10% theo dòng đã lưu.
    expect(within(preview).getByText(/69\.000\.000/)).toBeInTheDocument();
    expect(within(preview).getByText(/6\.900\.000/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Phí khuôn \/ bản in/), "1500000");
    // + 1.500.000 phí và 150.000 thuế của phí (thuế suất phí đã lưu).
    expect(await within(preview).findByText(/77\.550\.000/)).toBeInTheDocument();
    expect(within(preview).getByText(/7\.050\.000/)).toBeInTheDocument();
  });

  it("trang sửa bản nháp sửa hiện 'Khách yêu cầu sửa' và nội dung", async () => {
    renderEdit({ ...revisionDraft, ...DEAL_READY });
    expect(await screen.findByText(/Khách yêu cầu sửa/)).toBeInTheDocument();
    expect(screen.getByText("Giảm giá 5%")).toBeInTheDocument();
  });

  it("F3: a carton price not divisible by the units per carton is flagged at once with the two nearest prices", async () => {
    renderEdit(unpriced);
    const user = userEvent.setup();
    const price = await screen.findByRole("textbox", { name: "Giá / thùng dòng 1" });
    await user.type(price, "1234567");
    expect(screen.getByText("Chưa chia hết cho 1.000 cái/thùng")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Dùng 1\.234\.000/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Dùng 1\.235\.000/ }));
    expect(price).toHaveValue("1.235.000");
    expect(screen.queryByText("Chưa chia hết cho 1.000 cái/thùng")).toBeNull();
  });

  it("a carton price of 0 is refused at the line, with no save", async () => {
    const api = renderEdit(unpriced);
    await userEvent.type(await screen.findByRole("textbox", { name: "Giá / thùng dòng 1" }), "0");
    await userEvent.click(screen.getByRole("button", { name: "Lưu báo giá" }));
    expect(await screen.findByText("Giá một thùng là số nguyên VND ≥ 1")).toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalled();
  });
});
