import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CUSTOMER_LEGAL_PROFILE_PERMISSIONS, ORDER_PERMISSIONS } from "@/constants";
import { apiError, bePage } from "@/test/api-screen";

import { RefundDetail, RefundList } from "..";
import {
  ACCOUNTANT_GRANTS,
  SALES_GRANTS,
  mockPaymentApi,
  refundJson,
  renderPaymentScreen,
} from "../__fixtures__/screen";

const saveFile = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/file-download", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/file-download")>()),
  saveFile,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const settlement = {
  settlementId: "stl-1",
  kind: "ORDER_CANCELLED",
  collected: 12_000_000,
  closed: 0,
  reduced: 28_000_000,
  surplus: 12_000_000,
  fee: 0,
  feeCovered: 0,
  refundable: 12_000_000,
  feeOwed: 0,
  settledAt: "2026-10-25T04:00:00Z",
};
const record = {
  refundRecordId: "rfd-1",
  orderId: "ord-15",
  orderNumber: "SO-20261108-000015",
  customerId: "cust-4",
  amount: 5_000_000,
  currency: "VND",
  refundedOn: "2026-11-01",
  reference: "FT26313987654",
  status: "RECORDED",
  recordedAt: "2026-11-01T03:00:00Z",
};
const detail = (over: Record<string, unknown> = {}) =>
  refundJson({ settlements: [settlement], records: [], ...over });

describe("RefundList (docs 15 §4.5, §5.3)", () => {
  it("shows refund standing as 'Chờ hoàn' / 'Hoàn một phần' / 'Đã hoàn', with the amount still to refund", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/refunds": () =>
          bePage([
            refundJson(),
            refundJson({
              orderId: "ord-2",
              orderNumber: "SO-2",
              refundStatus: "PARTIALLY_REFUNDED",
              refunded: 4_000_000,
              remaining: 8_000_000,
            }),
            refundJson({
              orderId: "ord-3",
              orderNumber: "SO-3",
              refundStatus: "REFUNDED",
              refunded: 12_000_000,
              remaining: 0,
            }),
          ]),
      },
    });
    renderPaymentScreen(<RefundList />);
    expect(await screen.findByText("Chờ hoàn")).toBeInTheDocument();
    expect(screen.getByText("Hoàn một phần")).toBeInTheDocument();
    // "Đã hoàn" is also a column header ("Đã hoàn" = amount refunded) — pick the status cell
    const row = screen.getByText("SO-3").closest("tr")!;
    expect(within(row).getByText("Đã hoàn")).toBeInTheDocument();
  });

  it("'outstanding=true' from the URL is sent to the BE", async () => {
    const api = mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: { "/refunds": () => bePage([refundJson()]) },
    });
    renderPaymentScreen(<RefundList />, "?outstanding=true");
    await screen.findByText("Chờ hoàn");
    const query = (
      api.get.mock.calls.find(([url]) => url === "/refunds")?.[1] as {
        params: URLSearchParams;
      }
    ).params;
    expect(query.get("outstanding")).toBe("true");
  });
});

describe("RefundDetail — record a refund paid outside the system (docs 15 §4.5 step 16, BR-14)", () => {
  const routes = (post?: () => unknown, got = detail()) => ({
    get: { "/refunds/orders/ord-15": () => got },
    post: {
      "/refunds/orders/ord-15/records": post ?? (() => detail({ records: [record] })),
      "/refunds/records/rfd-1/void": () => detail(),
    },
  });

  it("explains the amount, settlements and that the transfer itself is outside the system", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, routes());
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    expect(await screen.findByText("Huỷ đơn")).toBeInTheDocument();
    expect(screen.getByText(/ngoài hệ thống/)).toBeInTheDocument();
    expect(screen.getByText("Chưa ghi nhận lần hoàn nào.")).toBeInTheDocument();
  });

  it("WF-05 Q-2 / BE-51: a carrier return reads 'Lô bên vận chuyển hoàn về' with the fees still owed; no waived shipping fee (QUYET-DINH 18/12)", async () => {
    mockPaymentApi(
      ACCOUNTANT_GRANTS,
      routes(
        undefined,
        detail({
          feeOwed: 300_000,
          settlements: [
            {
              ...settlement,
              kind: "SHIPMENT_RETURNED",
              shipmentId: "sh-1",
            },
          ],
        }),
      ),
    );
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    expect(await screen.findByText("Lô bên vận chuyển hoàn về")).toBeInTheDocument();
    expect(screen.queryByText("Phí vận chuyển được miễn")).not.toBeInTheDocument();
    expect(screen.getByText("Phí khách còn nợ")).toBeInTheDocument();
  });

  it("records an amount, date and outgoing statement reference — amount prefilled with what is left", async () => {
    const api = mockPaymentApi(ACCOUNTANT_GRANTS, routes());
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    await userEvent.click(await screen.findByRole("button", { name: "Ghi đã hoàn" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByLabelText(/Số tiền đã hoàn/)).toHaveValue("12.000.000");
    await userEvent.type(dialog.getByLabelText(/Mã tham chiếu sao kê/), "FT26313987654");
    await userEvent.click(dialog.getByRole("button", { name: "Ghi đã hoàn" }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    const [url, body] = api.post.mock.calls[0]!;
    expect(url).toBe("/refunds/orders/ord-15/records");
    expect(body).toMatchObject({ amount: 12_000_000, reference: "FT26313987654" });
  });

  it("BR-14: more than what is left to refund is refused inline", async () => {
    const api = mockPaymentApi(ACCOUNTANT_GRANTS, routes());
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    await userEvent.click(await screen.findByRole("button", { name: "Ghi đã hoàn" }));
    const dialog = within(await screen.findByRole("dialog"));
    const amount = dialog.getByLabelText(/Số tiền đã hoàn/);
    await userEvent.clear(amount);
    await userEvent.type(amount, "12000001");
    await userEvent.type(dialog.getByLabelText(/Mã tham chiếu sao kê/), "FT1");
    await userEvent.click(dialog.getByRole("button", { name: "Ghi đã hoàn" }));
    expect(await dialog.findByText("Không vượt số còn phải hoàn")).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("a BE refusal is shown in Vietnamese", async () => {
    mockPaymentApi(
      ACCOUNTANT_GRANTS,
      routes(() => {
        throw apiError(409, "REFUND_REFERENCE_IN_USE");
      }),
    );
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    await userEvent.click(await screen.findByRole("button", { name: "Ghi đã hoàn" }));
    const dialog = within(await screen.findByRole("dialog"));
    await userEvent.type(dialog.getByLabelText(/Mã tham chiếu sao kê/), "FT26313987654");
    await userEvent.click(dialog.getByRole("button", { name: "Ghi đã hoàn" }));
    expect(
      await dialog.findByText("Mã tham chiếu sao kê này đã được ghi cho một lần hoàn khác."),
    ).toBeInTheDocument();
  });

  it("BE-7: a refund refusal shows the BE's Vietnamese sentence; the FE one is the fallback", async () => {
    mockPaymentApi(
      ACCOUNTANT_GRANTS,
      routes(() => {
        throw apiError(
          409,
          "REFUND_EXCEEDS_REFUNDABLE",
          undefined,
          "Đơn SO-15 còn 5.000.000 chưa hoàn.",
        );
      }),
    );
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    await userEvent.click(await screen.findByRole("button", { name: "Ghi đã hoàn" }));
    const dialog = within(await screen.findByRole("dialog"));
    await userEvent.type(dialog.getByLabelText(/Mã tham chiếu sao kê/), "FT26313987654");
    await userEvent.click(dialog.getByRole("button", { name: "Ghi đã hoàn" }));
    expect(await dialog.findByText("Đơn SO-15 còn 5.000.000 chưa hoàn.")).toBeInTheDocument();
  });

  it("a record made wrong is voided with a reason", async () => {
    const api = mockPaymentApi(
      ACCOUNTANT_GRANTS,
      routes(
        undefined,
        detail({
          records: [record],
          refunded: 5_000_000,
          remaining: 7_000_000,
          refundStatus: "PARTIALLY_REFUNDED",
        }),
      ),
    );
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    await userEvent.click(await screen.findByRole("button", { name: "Huỷ ghi nhận" }));
    const dialog = within(await screen.findByRole("dialog"));
    await userEvent.type(dialog.getByLabelText(/Lý do huỷ ghi nhận/), "Nhập nhầm số tiền");
    await userEvent.click(dialog.getByRole("button", { name: "Huỷ ghi nhận" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/refunds/records/rfd-1/void", {
        reason: "Nhập nhầm số tiền",
      }),
    );
  });

  it("sales follows the refund but cannot record or void; nothing left to refund hides the record button", async () => {
    mockPaymentApi(SALES_GRANTS, routes(undefined, detail({ records: [record] })));
    const view = renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    await screen.findByText("FT26313987654");
    expect(screen.queryByRole("button", { name: "Ghi đã hoàn" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Huỷ ghi nhận" })).not.toBeInTheDocument();
    view.unmount();
    mockPaymentApi(
      ACCOUNTANT_GRANTS,
      routes(undefined, detail({ refundStatus: "REFUNDED", refunded: 12_000_000, remaining: 0 })),
    );
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    await screen.findByText("Huỷ đơn");
    expect(screen.queryByRole("button", { name: "Ghi đã hoàn" })).not.toBeInTheDocument();
  });
});

describe("RefundDetail: whom the money goes to, before anything is recorded (KT-24)", () => {
  const PAYEE_GRANTS = [
    ...ACCOUNTANT_GRANTS,
    ORDER_PERMISSIONS.read,
    CUSTOMER_LEGAL_PROFILE_PERMISSIONS.read,
  ];
  const payeeRoutes = (over: Record<string, () => unknown> = {}, got = detail()) => ({
    get: {
      "/refunds/orders/ord-15": () => got,
      "/orders/ord-15": () => ({ customerId: "cust-4", customerName: "Công ty An Phát" }),
      "/customers/cust-4/legal-profile": () => ({
        companyName: "Công ty TNHH An Phát",
        taxCode: "0312345678",
        bankAccount: {
          accountNumber: "0071000123456",
          bankName: "Vietcombank",
          accountHolder: "CONG TY TNHH AN PHAT",
        },
      }),
      ...over,
    },
  });
  /** The value of one fact of the profile frame. */
  const factOf = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling as HTMLElement;

  it("names the customer and their bank account on the page itself, and the way to the customer's debt", async () => {
    mockPaymentApi(PAYEE_GRANTS, payeeRoutes());
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    expect(await screen.findByText("0071000123456")).toBeInTheDocument();
    expect(factOf("Khách hàng")).toHaveTextContent("Công ty TNHH An Phát");
    expect(factOf("Tài khoản nhận")).toHaveTextContent(/Vietcombank · CONG TY TNHH AN PHAT/);
    await userEvent.click(screen.getByRole("button", { name: "Thao tác khác với hoàn tiền" }));
    expect(screen.getByRole("link", { name: "Công nợ của khách" })).toHaveAttribute(
      "href",
      "/admin/payment/receivables/cust-4",
    );
  });

  it("says why before what was done: how the amount came about stands above the records", async () => {
    mockPaymentApi(PAYEE_GRANTS, payeeRoutes({}, detail({ records: [record] })));
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    await screen.findByText("FT26313987654");
    const titles = screen.getAllByRole("heading", { level: 2 }).map((title) => title.textContent);
    expect(titles).toEqual(["Cách tính số phải hoàn", "Các lần ghi nhận đã hoàn"]);
  });

  it("a payee that could not be read is said so, with a way to try again; the amounts stay", async () => {
    let calls = 0;
    mockPaymentApi(
      PAYEE_GRANTS,
      payeeRoutes({
        "/orders/ord-15": () => {
          calls += 1;
          if (calls === 1) throw apiError(500, "INTERNAL_ERROR");
          return { customerId: "cust-4", customerName: "Công ty An Phát" };
        },
      }),
    );
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    expect(await screen.findByText(/Không tải được khách của đơn/)).toBeInTheDocument();
    expect(screen.getByText(/Không tải được tài khoản của khách/)).toBeInTheDocument();
    expect(factOf("Còn phải hoàn")).toHaveTextContent(/12\.000\.000/);
    await userEvent.click(within(factOf("Khách hàng")).getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("0071000123456")).toBeInTheDocument();
  });

  it("nothing left to refund: no account to pay into, and the order is not read for a customer already named", async () => {
    const api = mockPaymentApi(
      PAYEE_GRANTS,
      payeeRoutes(
        {},
        detail({
          refundStatus: "REFUNDED",
          refunded: 12_000_000,
          remaining: 0,
          records: [{ ...record, amount: 12_000_000, customerName: "Công ty Bao Bì An Phát" }],
        }),
      ),
    );
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    expect(await screen.findByText("Công ty Bao Bì An Phát")).toBeInTheDocument();
    expect(screen.queryByText("Tài khoản nhận")).not.toBeInTheDocument();
    expect(api.get.mock.calls.some(([url]) => url === "/orders/ord-15")).toBe(false);
  });

  it("without the right to the legal profile there is no account line, only the customer", async () => {
    mockPaymentApi([...SALES_GRANTS, ORDER_PERMISSIONS.read], payeeRoutes());
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    expect(await screen.findByText("Công ty An Phát")).toBeInTheDocument();
    expect(screen.queryByText("Tài khoản nhận")).not.toBeInTheDocument();
  });
});

describe("RefundDetail — WF-05 F-9 / Q-19 and the refund confirmation (documents #4)", () => {
  it("a SHIPMENT_RETURNED settlement shows the shipment to whoever may open it, never a waived shipping fee", async () => {
    mockPaymentApi([...SALES_GRANTS, "fulfillment-shipments:READ"], {
      get: {
        "/refunds/orders/ord-15": () =>
          detail({
            settlements: [
              {
                ...settlement,
                kind: "SHIPMENT_RETURNED",
                closed: 4_400_000,
                shipmentId: "shp-7",
              },
            ],
          }),
      },
    });
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    expect(await screen.findByRole("link", { name: "Mở lô giao" })).toHaveAttribute(
      "href",
      expect.stringContaining("/shipments/shp-7"),
    );
    expect(screen.queryByText("Phí vận chuyển được miễn")).not.toBeInTheDocument();
  });

  it("without the shipment grant the shipment row is left out", async () => {
    mockPaymentApi(SALES_GRANTS, {
      get: {
        "/refunds/orders/ord-15": () =>
          detail({
            settlements: [{ ...settlement, kind: "SHIPMENT_RETURNED", shipmentId: "shp-7" }],
          }),
      },
    });
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    await screen.findByText(/Tính lúc/);
    expect(screen.queryByRole("link", { name: "Mở lô giao" })).not.toBeInTheDocument();
  });

  it("a recorded refund prints its confirmation; a voided one does not", async () => {
    const pdf = new Blob(["%PDF"]);
    const api = mockPaymentApi(SALES_GRANTS, {
      get: {
        "/refunds/orders/ord-15": () =>
          detail({
            records: [
              record,
              { ...record, refundRecordId: "rfd-2", reference: "FT2", status: "VOIDED" },
            ],
          }),
      },
    });
    const fallback = api.get.getMockImplementation();
    if (!fallback) throw new Error("mockPaymentApi chưa cài GET");
    api.get.mockImplementation(async (url, config) =>
      url === "/refunds/records/rfd-1/confirmation"
        ? { data: pdf, headers: {} }
        : fallback(url, config),
    );
    renderPaymentScreen(<RefundDetail orderId="ord-15" />);
    const buttons = await screen.findAllByRole("button", { name: /Phiếu hoàn tiền/ });
    expect(buttons).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: /Phiếu hoàn tiền/ }));
    await waitFor(() =>
      expect(saveFile).toHaveBeenCalledWith({ blob: pdf, fileName: "Phiếu hoàn tiền.pdf" }),
    );
  });
});
