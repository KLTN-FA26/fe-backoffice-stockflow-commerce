import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_FINANCE_LABELS } from "@/constants";
import { EINVOICE_PERMISSIONS } from "@/constants/einvoice";
import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { ApiError } from "@/lib/api/error";

import {
  ACCOUNTANT_GRANTS,
  MANAGER_GRANTS,
  mockEInvoiceApi,
  SALES_GRANTS,
  renderEInvoiceScreen,
} from "../__fixtures__/screen";
import { EInvoiceRegister } from "../components/EInvoiceRegister";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/admin/invoicing/register",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const R = EINVOICE_LABELS.register;
const F = ORDER_FINANCE_LABELS;
const P = FINANCE_REPORT_LABELS.period;

const entry = (n: number, grandTotal: number) => ({
  templateCode: "1",
  symbol: "C26TAA",
  invoiceNumber: n,
  issueDate: "2026-11-10",
  type: "ORIGINAL",
  status: "ISSUED",
  adjusted: false,
  buyerName: "CÔNG TY TNHH CÀ PHÊ SÀI GÒN XƯA",
  buyerTaxCode: "0315987654",
  orderNumber: "SO-13",
  subtotal: grandTotal,
  taxTotal: 0,
  grandTotal,
  totalsByRate: [],
});

describe("EInvoiceRegister", () => {
  it("lists the period's issued invoices from the URL range, with the period total", async () => {
    const api = mockEInvoiceApi(ACCOUNTANT_GRANTS, {
      get: { "/einvoices/register": () => [entry(41, 1_000_000), entry(42, 2_000_000)] },
    });
    renderEInvoiceScreen(<EInvoiceRegister />, "?from=2026-11-01&to=2026-11-30");
    expect(await screen.findByText("1C26TAA-0000042")).toBeInTheDocument();
    const totals = screen.getByRole("region", { name: R.summary });
    const figure = (label: string) => within(totals).getByTitle(label);
    expect(figure(R.count)).toHaveTextContent(/2$/);
    expect(figure(F.netWithFees)).toHaveTextContent("3.000.000 ₫");
    expect(figure(F.total)).toHaveTextContent("3.000.000 ₫");
    expect(within(totals).queryByText(/đã bị thay thế/)).not.toBeInTheDocument();
    const params = api.get.mock.calls.find(([url]) => url === "/einvoices/register")?.[1] as {
      params: URLSearchParams;
    };
    expect(Object.fromEntries(params.params)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
  });

  it("refuses a range that ends before it starts, asking nothing", async () => {
    const api = mockEInvoiceApi(ACCOUNTANT_GRANTS, { get: { "/einvoices/register": () => [] } });
    renderEInvoiceScreen(<EInvoiceRegister />, "?from=2026-11-30&to=2026-11-01");
    expect(await screen.findByRole("alert")).toHaveTextContent(P.reversed);
    expect(api.get.mock.calls.some(([url]) => url === "/einvoices/register")).toBe(false);
  });

  it("asks for a period as long as this register allows (401 days), and refuses one day more", async () => {
    const api = mockEInvoiceApi(ACCOUNTANT_GRANTS, { get: { "/einvoices/register": () => [] } });
    const view = renderEInvoiceScreen(<EInvoiceRegister />, "?from=2025-11-01&to=2026-12-06");
    expect(await screen.findByText(R.empty)).toBeInTheDocument();
    view.unmount();
    api.get.mockClear();
    renderEInvoiceScreen(<EInvoiceRegister />, "?from=2025-11-01&to=2026-12-07");
    expect(await screen.findByRole("alert")).toHaveTextContent(P.tooLong(401));
    expect(api.get.mock.calls.some(([url]) => url === "/einvoices/register")).toBe(false);
  });

  it("tells a replaced invoice from the one in its place, and says the totals hold both", async () => {
    mockEInvoiceApi(ACCOUNTANT_GRANTS, {
      get: {
        "/einvoices/register": () => [
          { ...entry(41, 1_000_000), status: "REPLACED" },
          { ...entry(42, 1_200_000), type: "REPLACEMENT", originalReference: "1C26TAA-0000041" },
        ],
      },
    });
    renderEInvoiceScreen(<EInvoiceRegister />, "?from=2026-11-01&to=2026-11-30");
    const old = (await screen.findByText("1C26TAA-0000041")).closest("tr");
    expect(old).toHaveTextContent("Đã bị thay thế");
    const later = screen.getByText("1C26TAA-0000042").closest("tr");
    expect(later).toHaveTextContent("Của hoá đơn 1C26TAA-0000041");
    expect(screen.getByRole("region", { name: R.summary })).toHaveTextContent(
      R.includesReplaced("1"),
    );
  });

  it("a failed load says so with a way to try again, no totals of 0", async () => {
    let calls = 0;
    mockEInvoiceApi(ACCOUNTANT_GRANTS, {
      get: {
        "/einvoices/register": () => {
          if (calls++ === 0) throw new ApiError(500, "INTERNAL_ERROR", "down");
          return [entry(41, 1_000_000)];
        },
      },
    });
    renderEInvoiceScreen(<EInvoiceRegister />, "?from=2026-11-01&to=2026-11-30");
    await userEvent.click(await screen.findByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("1C26TAA-0000041")).toBeInTheDocument();
  });

  it("exports the CSV only with einvoices:EXPORT", async () => {
    globalThis.URL.createObjectURL ??= () => "blob:x";
    globalThis.URL.revokeObjectURL ??= () => {};
    const api = mockEInvoiceApi(ACCOUNTANT_GRANTS, {
      get: {
        "/einvoices/register": () => [entry(41, 1)],
        "/einvoices/register/export": () => new Blob(["x"]),
      },
    });
    const { unmount } = renderEInvoiceScreen(
      <EInvoiceRegister />,
      "?from=2026-11-01&to=2026-11-30",
    );
    await userEvent.click(await screen.findByRole("button", { name: /Xuất CSV/ }));
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        "/einvoices/register/export",
        expect.objectContaining({ responseType: "blob" }),
      ),
    );
    unmount();
    vi.restoreAllMocks();
    mockEInvoiceApi([...MANAGER_GRANTS], { get: { "/einvoices/register": () => [] } });
    renderEInvoiceScreen(<EInvoiceRegister />, "?from=2026-11-01&to=2026-11-30");
    await screen.findByText(/Không có hoá đơn/);
    expect(screen.queryByRole("button", { name: /Xuất CSV/ })).not.toBeInTheDocument();
    expect(MANAGER_GRANTS).not.toContain(EINVOICE_PERMISSIONS.export);
  });

  it("Sale (không có einvoices-all-customers:READ) không mở được bảng kê, không gọi BE (HOP-DONG-API-1 P-6)", async () => {
    const api = mockEInvoiceApi(SALES_GRANTS, { get: { "/einvoices/register": () => [] } });
    renderEInvoiceScreen(<EInvoiceRegister />, "?from=2026-11-01&to=2026-11-30");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(api.get.mock.calls.some(([url]) => url === "/einvoices/register")).toBe(false);
  });
});
