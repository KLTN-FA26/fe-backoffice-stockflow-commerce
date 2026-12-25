import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";
import { CUSTOMER_PERMISSIONS } from "@/constants/permissions";
import { apiError, bePage } from "@/test/api-screen";

import { OrderReturnsCard, ReturnDetail, ReturnList } from "..";
import {
  ACCOUNTANT_GRANTS,
  SALES_GRANTS,
  WAREHOUSE_GRANTS,
  mockReturnApi,
  renderReturnScreen,
  returnJson,
  returnRowJson,
} from "../__fixtures__/screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("ReturnList", () => {
  it("opens on Tất cả (no status sent) and links each RMA; WF05", async () => {
    const list = vi.fn((_params: unknown) => bePage([returnRowJson()]));
    mockReturnApi(SALES_GRANTS, { get: { "/returns": (params) => list(params) } });
    renderReturnScreen(<ReturnList />);
    expect(await screen.findByRole("link", { name: "RMA-20261110-0001" })).toHaveAttribute(
      "href",
      "/admin/orders/returns/ret-1",
    );
    const params = list.mock.calls[0]?.[0] as URLSearchParams;
    expect(params.getAll("status")).toEqual([]);
    expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveAttribute("aria-selected", "true");
  });

  it("?tab=open asks the BE for the open statuses", async () => {
    const list = vi.fn((_params: unknown) => bePage([returnRowJson()]));
    mockReturnApi(SALES_GRANTS, { get: { "/returns": (params) => list(params) } });
    renderReturnScreen(<ReturnList />, "?tab=open");
    await screen.findByRole("link", { name: "RMA-20261110-0001" });
    const params = list.mock.calls[0]?.[0] as URLSearchParams;
    expect(params.getAll("status")).toEqual([
      "REQUESTED",
      "AWAITING_RETURN",
      "RECEIVED",
      "SETTLEMENT_PENDING",
    ]);
  });

  it("status filter (URL) narrows the open tab to the picked statuses on the BE", async () => {
    const list = vi.fn((_params: unknown) => bePage([returnRowJson()]));
    mockReturnApi(SALES_GRANTS, { get: { "/returns": (params) => list(params) } });
    renderReturnScreen(<ReturnList />, "?tab=open&status=REQUESTED,RESOLVED");
    await screen.findByRole("link", { name: "RMA-20261110-0001" });
    const params = list.mock.calls.at(-1)?.[0] as URLSearchParams;
    // RESOLVED is not an open status → dropped while the "Đang xử lý" tab is active
    expect(params.getAll("status")).toEqual(["REQUESTED"]);
    expect(screen.getByRole("button", { name: "Xoá Trạng thái" })).toBeInTheDocument();
  });

  it("names the customer on the row; the source is off until switched on", async () => {
    mockReturnApi([...SALES_GRANTS, CUSTOMER_PERMISSIONS.read], {
      get: {
        "/returns": () =>
          bePage([returnRowJson({ customerName: "Công ty Sao Mai", customerCode: "0312345678" })]),
      },
    });
    renderReturnScreen(<ReturnList />);
    expect(await screen.findByRole("link", { name: "Công ty Sao Mai" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.customers.detail("cus-1"),
    );
    expect(screen.queryByRole("columnheader", { name: /Nguồn/ })).toBeNull();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: UI_LABELS.listToolbar.columns }));
    await user.click(await screen.findByRole("option", { name: "Nguồn" }));
    expect(await screen.findByRole("columnheader", { name: /Nguồn/ })).toBeInTheDocument();
  });

  it("shows a refund only once it has been worked out: the server sends 0 until then", async () => {
    mockReturnApi(SALES_GRANTS, {
      get: {
        "/returns": () =>
          bePage([
            returnRowJson({ status: "RECEIVED", settlementAmount: 0 }),
            returnRowJson({
              id: "ret-2",
              rmaNumber: "RMA-20261110-0002",
              status: "RESOLVED",
              settlementAmount: 0,
            }),
            returnRowJson({
              id: "ret-3",
              rmaNumber: "RMA-20261110-0003",
              status: "SETTLEMENT_PENDING",
              settlementAmount: 1_944_000,
            }),
          ]),
      },
    });
    renderReturnScreen(<ReturnList />);
    const rowOf = async (rma: string) =>
      (await screen.findByRole("link", { name: rma })).closest("tr") as HTMLElement;
    expect(await rowOf("RMA-20261110-0001")).not.toHaveTextContent("₫");
    expect(within(await rowOf("RMA-20261110-0002")).getByText("0 ₫")).toBeInTheDocument();
    expect(within(await rowOf("RMA-20261110-0003")).getByText("1.944.000 ₫")).toBeInTheDocument();
  });

  it("reason header filter narrows the loaded page without calling the BE again", async () => {
    const list = vi.fn((_params: unknown) =>
      bePage([
        returnRowJson(),
        returnRowJson({ id: "ret-2", rmaNumber: "RMA-20261110-0002", reasonCode: "WRONG_ITEM" }),
      ]),
    );
    mockReturnApi(SALES_GRANTS, { get: { "/returns": (params) => list(params) } });
    renderReturnScreen(<ReturnList />);
    await screen.findByRole("link", { name: "RMA-20261110-0002" });
    const calls = list.mock.calls.length;
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Lọc lý do" }));
    await user.click(await screen.findByRole("option", { name: /Giao sai hàng/ }));

    expect(screen.queryByRole("link", { name: "RMA-20261110-0001" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "RMA-20261110-0002" })).toBeInTheDocument();
    expect(screen.getByText("Lý do “Giao sai hàng”")).toBeInTheDocument();
    expect(list.mock.calls.length).toBe(calls);
  });

  it("BE-23: a row with receiptDraftOpen links the warehouse to the draft being counted", async () => {
    const drafts = vi.fn((_params: unknown) =>
      bePage([
        {
          id: "gr-7",
          number: "GR-RET-0007",
          status: "DRAFT",
          warehouseId: "wh-1",
          returnRequestId: "ret-1",
          cartonCount: 1,
        },
      ]),
    );
    mockReturnApi(WAREHOUSE_GRANTS, {
      get: {
        "/returns": () =>
          bePage([returnRowJson({ status: "AWAITING_RETURN", receiptDraftOpen: true })]),
        "/goods-receipts/returns": (params) => drafts(params),
      },
    });
    renderReturnScreen(<ReturnList />);
    expect(await screen.findByRole("link", { name: /Mở phiếu nháp đang đếm/ })).toHaveAttribute(
      "href",
      "/admin/receipts/returns/gr-7",
    );
    const params = drafts.mock.calls[0]?.[0] as URLSearchParams;
    expect(params.get("returnRequestId")).toBe("ret-1");
    expect(params.getAll("status")).toEqual(["DRAFT"]);
  });

  it("BE-23: without goods-receipt read the row only says the warehouse is counting", async () => {
    mockReturnApi(SALES_GRANTS, {
      get: {
        "/returns": () =>
          bePage([returnRowJson({ status: "AWAITING_RETURN", receiptDraftOpen: true })]),
      },
    });
    renderReturnScreen(<ReturnList />);
    expect(await screen.findByText("Kho đang đếm trên phiếu nháp")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Mở phiếu nháp đang đếm/ })).toBeNull();
  });

  it("vatAdjustment=true lists resolved returns with a link to the order's e-invoices (docs 21 §4.4)", async () => {
    const list = vi.fn((_params: unknown) =>
      bePage([returnRowJson({ status: "RESOLVED", vatAdjustmentRequired: true })]),
    );
    mockReturnApi(ACCOUNTANT_GRANTS, { get: { "/returns": (params) => list(params) } });
    renderReturnScreen(<ReturnList />, "?vatAdjustment=true");
    expect(await screen.findByRole("link", { name: "Mở hoá đơn của đơn" })).toHaveAttribute(
      "href",
      expect.stringContaining("ord-1"),
    );
    const params = list.mock.calls[0]?.[0] as URLSearchParams;
    expect(params.get("vatAdjustment")).toBe("true");
    expect(params.getAll("status")).toEqual([]);
  });
});

describe("ReturnDetail — action gating by role", () => {
  it("Sales approve with per-line units and the version shown", async () => {
    const approve = vi.fn((_body: unknown) => returnJson({ status: "AWAITING_RETURN" }));
    mockReturnApi(SALES_GRANTS, {
      get: { "/returns/ret-1": () => returnJson() },
      post: { "/returns/ret-1/approval": (_p, body) => approve(body) },
    });
    renderReturnScreen(<ReturnDetail id="ret-1" />);
    await userEvent.click(await screen.findByRole("button", { name: /Duyệt/ }));
    const dialog = await screen.findByRole("dialog");
    const input = within(dialog).getByLabelText(/SL duyệt SKU-CUP-01/);
    await userEvent.clear(input);
    await userEvent.type(input, "20");
    await userEvent.click(within(dialog).getByRole("button", { name: "Duyệt" }));
    await waitFor(() =>
      expect(approve).toHaveBeenCalledWith(
        expect.objectContaining({
          version: 2,
          lines: [{ lineId: "line-1", approvedQuantity: 20 }],
        }),
      ),
    );
  });

  it("the accountant and the warehouse see no decision on a REQUESTED claim", async () => {
    for (const grants of [ACCOUNTANT_GRANTS, WAREHOUSE_GRANTS]) {
      mockReturnApi(grants, { get: { "/returns/ret-1": () => returnJson() } });
      const view = renderReturnScreen(<ReturnDetail id="ret-1" />);
      await screen.findByText("Lem mực mặt trước");
      expect(screen.queryByRole("button", { name: /Duyệt|Từ chối/ })).toBeNull();
      view.unmount();
      vi.restoreAllMocks();
    }
  });

  it("a rejection without a reason cannot be sent; BE errors stay in the dialog in Vietnamese", async () => {
    mockReturnApi(SALES_GRANTS, {
      get: { "/returns/ret-1": () => returnJson() },
      post: {
        "/returns/ret-1/rejection": () => {
          throw apiError(409, "OPTIMISTIC_LOCK");
        },
      },
    });
    renderReturnScreen(<ReturnDetail id="ret-1" />);
    await userEvent.click(await screen.findByRole("button", { name: /Từ chối/ }));
    const dialog = await screen.findByRole("dialog");
    const submit = within(dialog).getByRole("button", { name: "Từ chối" });
    expect(submit).toBeDisabled();
    await userEvent.type(within(dialog).getByRole("textbox"), "Màu nằm trong dung sai");
    await userEvent.click(submit);
    expect(await within(dialog).findByText(/Người khác vừa thay đổi/)).toBeInTheDocument();
  });

  it("a resolved return renders no mutating button", async () => {
    mockReturnApi(SALES_GRANTS, {
      get: { "/returns/ret-1": () => returnJson({ status: "RESOLVED" }) },
    });
    renderReturnScreen(<ReturnDetail id="ret-1" />);
    await screen.findByText("Lem mực mặt trước");
    expect(screen.queryByRole("button", { name: /Duyệt|Từ chối|Rút/ })).toBeNull();
  });
});

describe("OrderReturnsCard", () => {
  // Giao 14/11 10:00 giờ VN, hạn mặc định 7 ngày → hết hạn 0 giờ 22/11 giờ VN (= 2026-11-21T17:00:00Z).
  // Ghim đồng hồ để test không phụ thuộc ngày chạy; chỉ giả `Date`, giữ timer thật cho userEvent / waitFor.
  const DELIVERED_AT = "2026-11-14T03:00:00Z";
  const WINDOW_END = "2026-11-21T17:00:00Z";
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-18T03:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  const card = (status: string) => (
    <OrderReturnsCard
      orderId="ord-1"
      orderNumber="SO-1"
      status={status}
      deliveredAt={DELIVERED_AT}
      lines={[{ lineId: "ol-1", sku: "SKU-CUP-01", deliveredQuantity: 24, customPrinted: true }]}
    />
  );

  it("is not shown on an undelivered order without returns", async () => {
    const list = vi.fn(() => bePage([]));
    mockReturnApi(SALES_GRANTS, { get: { "/returns": list } });
    const view = renderReturnScreen(card("Picking"));
    await waitFor(() => expect(list).toHaveBeenCalled());
    await waitFor(() => expect(view.container).toBeEmptyDOMElement());
  });

  it("returns that could not be loaded are said, not taken for none, and can be tried again", async () => {
    let broken = true;
    mockReturnApi(SALES_GRANTS, {
      get: {
        "/returns": () => {
          if (broken) throw apiError(500, "INTERNAL_ERROR");
          return bePage([]);
        },
      },
    });
    const view = renderReturnScreen(card("Picking"));
    expect(await screen.findByText("Không tải được yêu cầu trả hàng của đơn.")).toBeInTheDocument();
    broken = false;
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(view.container).toBeEmptyDOMElement());
  });

  it("Sales open a claim for the customer with the lines chosen", async () => {
    const open = vi.fn((_body: unknown) => returnJson());
    mockReturnApi(SALES_GRANTS, {
      get: { "/returns": () => bePage([]) },
      post: { "/orders/ord-1/returns": (_p, body) => open(body) },
    });
    renderReturnScreen(card("Delivered"));
    await userEvent.click(await screen.findByRole("button", { name: /Mở yêu cầu trả hàng/ }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText(/SL trả SKU-CUP-01/), "3");
    await userEvent.click(within(dialog).getByRole("button", { name: "Mở yêu cầu" }));
    await waitFor(() =>
      expect(open).toHaveBeenCalledWith(
        expect.objectContaining({
          reasonCode: "PRINT_DEFECT",
          requestedResolution: "REFUND",
          lines: [{ orderLineId: "ol-1", quantity: 3 }],
        }),
      ),
    );
  });

  // BR-RMA-001 (docs 17 §4.10 bước 37, WF-05 TH-1): quá hạn đổi / trả, Sale nhận thay khách phải ghi lý do ngoài hạn
  it("past the return window Sales must give a late-claim reason before the claim is sent", async () => {
    vi.setSystemTime(new Date(WINDOW_END));
    const open = vi.fn((_body: unknown) => returnJson());
    mockReturnApi(SALES_GRANTS, {
      get: { "/returns": () => bePage([]) },
      post: { "/orders/ord-1/returns": (_p, body) => open(body) },
    });
    renderReturnScreen(card("Delivered"));
    await userEvent.click(await screen.findByRole("button", { name: /Mở yêu cầu trả hàng/ }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText(/SL trả SKU-CUP-01/), "3");
    await userEvent.click(within(dialog).getByRole("button", { name: "Mở yêu cầu" }));
    expect(await within(dialog).findByText(/ghi lý do nhận ngoài hạn/)).toBeInTheDocument();
    expect(open).not.toHaveBeenCalled();

    await userEvent.type(
      within(dialog).getByLabelText(/Lý do nhận ngoài hạn/),
      "Khách báo lỗi in qua điện thoại trong hạn",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Mở yêu cầu" }));
    await waitFor(() =>
      expect(open).toHaveBeenCalledWith(
        expect.objectContaining({ lateClaimReason: "Khách báo lỗi in qua điện thoại trong hạn" }),
      ),
    );
  });
});
