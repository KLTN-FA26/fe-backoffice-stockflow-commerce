import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, CHAT_PERMISSIONS, ORDER_PERMISSIONS } from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { apiError, bePage } from "@/test/api-screen";

import { InstallmentDetail, OrderInstallmentsView } from "..";
import {
  ACCOUNTANT_GRANTS,
  PAGE_ONLY_GRANTS,
  SALES_GRANTS,
  installmentJson,
  mockPaymentApi,
  renderPaymentScreen,
} from "../__fixtures__/screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const signing = installmentJson({
  installmentId: "inst-1",
  seq: 1,
  name: "Đặt cọc",
  milestone: "ON_SIGNING",
  deliveryBatchSeq: undefined,
  paidAmount: 20_000_000,
  outstanding: 0,
  status: "PAID",
});
const batch1 = installmentJson();
const batch2 = installmentJson({
  installmentId: "inst-3",
  seq: 3,
  name: "Trả trước khi nhận đợt giao 2",
  deliveryBatchSeq: 2,
  reachedAt: undefined,
  status: "NOT_DUE",
});

const orderView = (over: Record<string, unknown> = {}) => ({
  orderId: "ord-13",
  orderNumber: "SO-20261108-000013",
  contractNumber: "HD-20261108-000013-1",
  paymentStatus: "PARTIALLY_PAID",
  total: 70_000_000,
  paid: 20_000_000,
  outstanding: 50_000_000,
  onSigningPaid: true,
  beforeDeliveryUnpaid: 50_000_000,
  dueBeforeHandover: 50_000_000,
  currency: "VND",
  installments: [signing, batch1, batch2],
  ...over,
});

describe("OrderInstallmentsView — an order's installments and handover blocking (docs 15 §5.2, BR-07, BR-08)", () => {
  const routes = (view = orderView()) => ({ get: { "/installments/orders/ord-13": () => view } });

  it("summarises the order's payment status and what must be paid before the goods leave", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, routes());
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    expect(await screen.findByText("Thanh toán một phần")).toBeInTheDocument();
    expect(screen.getByText(/^Phải thu trước khi bàn giao/)).toHaveTextContent(/50\.000\.000/);
  });

  it("nothing to collect first while goods still have to leave: said, so nobody holds the truck", async () => {
    const after = installmentJson({
      installmentId: "inst-4",
      seq: 2,
      name: "Trả sau giao",
      milestone: "AFTER_DELIVERY",
      status: "NOT_DUE",
      reachedAt: undefined,
    });
    mockPaymentApi(
      ACCOUNTANT_GRANTS,
      routes(orderView({ dueBeforeHandover: 0, installments: [signing, after] })),
    );
    const view = renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    expect(await screen.findByText("Không phải thu thêm trước khi bàn giao")).toBeInTheDocument();
    view.unmount();
    // Everything delivered: there is no handover left to speak of
    mockPaymentApi(
      ACCOUNTANT_GRANTS,
      routes(
        orderView({ dueBeforeHandover: 0, installments: [signing, { ...after, status: "DUE" }] }),
      ),
    );
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    await screen.findByRole("table");
    expect(screen.queryByText(/trước khi bàn giao/)).not.toBeInTheDocument();
  });

  it("leads to the receipts of the order and to what its customer owes, for whoever may open them", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, routes());
    const view = renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    expect(await screen.findByRole("link", { name: "Phiếu thu của đơn" })).toHaveAttribute(
      "href",
      expect.stringContaining("SO-20261108-000013"),
    );
    expect(screen.getByRole("link", { name: "Công nợ của khách" })).toHaveAttribute(
      "href",
      "/admin/payment/receivables/cust-9",
    );
    view.unmount();
    mockPaymentApi(Object.values(PAYMENT_INSTALLMENT_PERMISSIONS), routes());
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    await screen.findByRole("table");
    expect(screen.queryByText("Phiếu thu của đơn")).not.toBeInTheDocument();
    expect(screen.queryByText("Công nợ của khách")).not.toBeInTheDocument();
  });

  it("the money columns read as one sum, with the order's total under each of them", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, routes());
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    const table = await screen.findByRole("table", { name: "Đợt thanh toán" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual(["Đợt", "Trạng thái", "Hạn trả", "Số tiền", "Đã thu", "Còn phải thu", "Thao tác"]);
    const totals = within(within(table).getByRole("row", { name: /^Cộng/ }));
    expect(totals.getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
      "",
      "",
      expect.stringMatching(/^70\.000\.000/),
      expect.stringMatching(/^20\.000\.000/),
      expect.stringMatching(/^50\.000\.000/),
      "",
    ]);
  });

  it("P8 (docs 15 BR-37): an installment a reduction took money off shows Số tiền and Đã giảm, the last row the total", async () => {
    const reduced = installmentJson({ reducedAmount: 3_000_000, outstanding: 22_000_000 });
    mockPaymentApi(
      ACCOUNTANT_GRANTS,
      routes(
        orderView({
          total: 67_000_000,
          outstanding: 47_000_000,
          installments: [signing, reduced, batch2],
        }),
      ),
    );
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    const table = await screen.findByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Đã giảm" })).toBeInTheDocument();
    // Once on its row, once in the sum: 70 less 3 reduced less 20 paid leaves the 47 the BE says is owed.
    expect(screen.getAllByText(/^3\.000\.000/)).toHaveLength(2);
    const totals = within(table).getByRole("row", { name: /^Cộng/ });
    expect(totals).toHaveTextContent(/70\.000\.000.*3\.000\.000.*20\.000\.000.*47\.000\.000/);
  });

  it("a cancelled installment among live ones is left out of the sum, and the row says so", async () => {
    mockPaymentApi(
      ACCOUNTANT_GRANTS,
      routes(
        orderView({
          total: 45_000_000,
          outstanding: 25_000_000,
          installments: [signing, batch1, { ...batch2, status: "CANCELLED", outstanding: 0 }],
        }),
      ),
    );
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    const totals = await screen.findByRole("row", { name: /^Cộng, trừ đợt đã huỷ/ });
    expect(totals).toHaveTextContent(/45\.000\.000/);
  });

  it("the fee the company bears is told only when there is one (D50)", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, routes(orderView({ feeBorneByCompany: 1_200_000 })));
    const view = renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    expect(await screen.findByText(/^Phí do công ty chịu/)).toHaveTextContent(/1\.200\.000/);
    view.unmount();
    mockPaymentApi(ACCOUNTANT_GRANTS, routes(orderView({ feeBorneByCompany: 0 })));
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    await screen.findByRole("table");
    expect(screen.queryByText(/Phí do công ty chịu/)).toBeNull();
  });

  it("no installment reduced → the table keeps its short columns, no Đã giảm", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, routes());
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    const table = await screen.findByRole("table");
    expect(within(table).queryByRole("columnheader", { name: "Đã giảm" })).toBeNull();
    expect(screen.queryByText("Đã giảm")).toBeNull();
  });

  it("a batch-tied BEFORE_DELIVERY installment names its delivery batch; each unpaid one flags the handover block", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, routes());
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    await screen.findByText("Đợt giao 2");
    expect(screen.getByText("Đợt giao 1")).toBeInTheDocument();
    expect(screen.getAllByText("Đang chặn bàn giao")).toHaveLength(2);
  });

  it("accountant can record a receipt on a payable row; sales sees the same rows without the button", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        ...routes().get,
        "/installments": () => ({
          items: [],
          page: 0,
          size: 200,
          totalElements: 0,
          totalPages: 0,
          hasNext: false,
          hasPrevious: false,
        }),
      },
    });
    const view = renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    await screen.findByText("Đợt giao 2");
    // Due (batch 1) and Not Due (batch 2, paid early allowed) take money; the paid deposit does not
    expect(screen.getAllByRole("button", { name: /^Thao tác với đợt / })).toHaveLength(2);
    await userEvent.click(screen.getAllByRole("button", { name: /^Thao tác với đợt / })[0]!);
    await userEvent.click(await screen.findByRole("button", { name: "Lập phiếu thu" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    view.unmount();
    mockPaymentApi(SALES_GRANTS, routes());
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    await screen.findByText("Đợt giao 2");
    expect(screen.queryByRole("button", { name: /^Thao tác với / })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Lập phiếu thu/ })).not.toBeInTheDocument();
  });

  it("when every installment is cancelled: only what the customer paid, no total / outstanding (WF-02 26)", async () => {
    const cancelled = [signing, batch1, batch2].map((row) => ({ ...row, status: "CANCELLED" }));
    mockPaymentApi(
      ACCOUNTANT_GRANTS,
      routes(orderView({ paymentStatus: undefined, installments: cancelled, outstanding: 0 })),
    );
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    expect(await screen.findByText("Mọi đợt đã huỷ")).toBeInTheDocument();
    expect(screen.getByText(/^Khách đã trả/)).toHaveTextContent(/20\.000\.000/);
    expect(screen.queryByRole("row", { name: /^Cộng/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/^Phải thu trước khi bàn giao/)).not.toBeInTheDocument();
  });

  it("a cancellation fee still owed keeps the total and outstanding", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, routes(orderView({ paymentStatus: "UNPAID" })));
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    expect(await screen.findByRole("row", { name: /^Cộng/ })).toHaveTextContent(/50\.000\.000/);
  });

  it("BO-UX-42: one order — contract, order and customer are not repeated on every row; they stand once above it", async () => {
    mockPaymentApi([...ACCOUNTANT_GRANTS, ORDER_PERMISSIONS.viewPage], routes());
    const view = renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    await screen.findByText("Đợt giao 2");
    const headers = screen.getAllByRole("columnheader").map((cell) => cell.textContent);
    expect(headers).not.toContain("Hợp đồng");
    expect(headers).not.toContain("Đơn hàng");
    expect(headers).not.toContain("Khách hàng");
    // Đơn và hợp đồng chỉ còn một lần, ở dải thông tin trên bảng
    expect(screen.getAllByText("HD-20261108-000013-1")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "SO-20261108-000013" })).toBeInTheDocument();
    // Tên đợt dẫn tới chi tiết đợt (thay link ở cột hợp đồng đã bỏ)
    expect(screen.getByRole("link", { name: /Đặt cọc/ })).toHaveAttribute(
      "href",
      "/admin/payment/installments/inst-1",
    );
    view.unmount();
    // AUTH-8: người không mở được trang đơn thì số đơn, số hợp đồng chỉ là chữ
    mockPaymentApi(ACCOUNTANT_GRANTS, routes());
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    expect(await screen.findByText("SO-20261108-000013")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "SO-20261108-000013" })).not.toBeInTheDocument();
  });

  it("a missing order explains that no installments exist for it", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/installments/orders/ord-x": () => {
          throw apiError(404, "INSTALLMENT_NOT_FOUND");
        },
      },
    });
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-x" />);
    expect(await screen.findByText("Đơn này chưa có đợt thanh toán")).toBeInTheDocument();
  });

  it("no read permission: told so, nothing requested", async () => {
    const api = mockPaymentApi(PAGE_ONLY_GRANTS, routes());
    renderPaymentScreen(<OrderInstallmentsView orderId="ord-13" />);
    expect(await screen.findByText(/chưa có quyền xem đợt thanh toán/)).toBeInTheDocument();
    expect(api.get.mock.calls.some(([url]) => String(url).startsWith("/installments"))).toBe(false);
  });
});

describe("InstallmentDetail — the receipts that paid an installment, voided ones included", () => {
  const detail = installmentJson({
    paidAmount: 5_000_000,
    outstanding: 20_000_000,
    status: "PARTIALLY_PAID",
    receipts: [
      {
        receiptId: "rcp-1",
        reference: "FT26313123456",
        receivedOn: "2026-11-10",
        amount: 5_000_000,
        status: "RECORDED",
        recordedAt: "2026-11-10T03:00:00Z",
      },
      {
        receiptId: "rcp-0",
        reference: "FT26311999333",
        receivedOn: "2026-11-09",
        amount: 5_000_000,
        status: "VOIDED",
        recordedAt: "2026-11-09T03:00:00Z",
      },
    ],
  });
  const routes = { get: { "/installments/inst-2": () => detail } };

  it("shows milestone, tied batch, the transfer reference the customer writes, and each receipt with its status", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, routes);
    renderPaymentScreen(<InstallmentDetail id="inst-2" />);
    expect(await screen.findByText("HD-20261108-000013-1 DOT2")).toBeInTheDocument();
    expect(screen.getByText("Đợt giao 1")).toBeInTheDocument();
    const recorded = screen.getByRole("link", { name: "FT26313123456" }).closest("li")!;
    expect(within(recorded).getByText("Đã ghi nhận")).toBeInTheDocument();
    const voided = screen.getByRole("link", { name: "FT26311999333" }).closest("li")!;
    expect(within(voided).getByText("Đã huỷ")).toBeInTheDocument();
  });

  it("documents #5: only the recorded receipt row offers its payment confirmation, sales included", async () => {
    mockPaymentApi(SALES_GRANTS, routes);
    renderPaymentScreen(<InstallmentDetail id="inst-2" />);
    const recorded = (await screen.findByText("FT26313123456")).closest("li") as HTMLElement;
    expect(
      within(recorded).getByRole("button", { name: /Phiếu xác nhận thanh toán/ }),
    ).toBeInTheDocument();
    const voided = screen.getByText("FT26311999333").closest("li") as HTMLElement;
    expect(
      within(voided).queryByRole("button", { name: /Phiếu xác nhận thanh toán/ }),
    ).not.toBeInTheDocument();
  });

  // HOP-DONG-API-1 §E11: mã phiếu chỉ là link với người mở được trang phiếu thu (payment-receipts:VIEW_PAGE)
  it("sales (no payment-receipts:VIEW_PAGE) sees the receipt reference as text, never a link into a 403 page", async () => {
    mockPaymentApi(SALES_GRANTS, routes);
    renderPaymentScreen(<InstallmentDetail id="inst-2" />);
    expect(await screen.findByText("FT26313123456")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "FT26313123456" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "FT26311999333" })).not.toBeInTheDocument();
  });

  it("who may read chats reaches the customer's conversation from the installment", async () => {
    const api = mockPaymentApi([...SALES_GRANTS, CHAT_PERMISSIONS.read], {
      get: { ...routes.get, "/chat/conversations": () => bePage([{ id: "cv-1" }]) },
    });
    renderPaymentScreen(<InstallmentDetail id="inst-2" />);
    expect(await screen.findByRole("link", { name: "Mở chat" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.chat.detail("cv-1"),
    );
    const lookup = api.get.mock.calls.find(([url]) => url === "/chat/conversations");
    expect((lookup?.[1] as { params: URLSearchParams }).params.get("customerId")).toBe("cust-9");
  });

  it("a Paid installment offers no receipt button; a payable one does for the accountant only", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, routes);
    const view = renderPaymentScreen(<InstallmentDetail id="inst-2" />);
    expect(await screen.findByRole("button", { name: "Lập phiếu thu" })).toBeInTheDocument();
    view.unmount();
    mockPaymentApi(SALES_GRANTS, routes);
    const salesView = renderPaymentScreen(<InstallmentDetail id="inst-2" />);
    await screen.findByText("HD-20261108-000013-1 DOT2");
    expect(screen.queryByRole("button", { name: "Lập phiếu thu" })).not.toBeInTheDocument();
    salesView.unmount();
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/installments/inst-2": () =>
          installmentJson({ status: "PAID", outstanding: 0, paidAmount: 25_000_000, receipts: [] }),
      },
    });
    renderPaymentScreen(<InstallmentDetail id="inst-2" />);
    await screen.findByText("Chưa có phiếu thu nào cho đợt này.");
    expect(screen.queryByRole("button", { name: "Lập phiếu thu" })).not.toBeInTheDocument();
  });
});
