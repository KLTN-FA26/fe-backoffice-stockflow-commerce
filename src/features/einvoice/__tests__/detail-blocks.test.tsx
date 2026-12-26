/** The blocks under the invoice's header: totals under the lines, and a call that failed never reads as "none". */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_FINANCE_LABELS } from "@/constants";
import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { ApiError } from "@/lib/api/error";

import {
  ACCOUNTANT_GRANTS,
  detailJson,
  listItemJson,
  mockEInvoiceApi,
  openInvoiceActions,
  renderEInvoiceScreen,
} from "../__fixtures__/screen";
import { EInvoiceDetail } from "../components/EInvoiceDetail";

import type { RouteTable } from "../__fixtures__/screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/admin/invoicing/einvoices/einv-1",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const D = EINVOICE_LABELS.detail;
const F = ORDER_FINANCE_LABELS;
const issued = (over: Record<string, unknown> = {}) =>
  detailJson({ status: "ISSUED", hasFiles: true, symbol: "C26TAA", invoiceNumber: 42, ...over });
const down = () => {
  throw new ApiError(500, "INTERNAL_ERROR", "down");
};

function open(invoice: Record<string, unknown>, over: RouteTable = {}) {
  const api = mockEInvoiceApi(ACCOUNTANT_GRANTS, {
    get: {
      "/einvoices/einv-1": () => invoice,
      "/einvoices/einv-1/provider-calls": () => [],
      "/einvoices/einv-1/error-notices": () => [],
      "/einvoices/einv-1/corrections": () => [],
      ...over,
    },
  });
  renderEInvoiceScreen(<EInvoiceDetail id="einv-1" />);
  return api;
}

describe("the invoice's lines and what they add up to", () => {
  it("shows the three totals under the lines, the one rate under the tax, and the amount in words", async () => {
    open(detailJson());
    const lines = await screen.findByRole("region", { name: D.lines });
    const figure = (label: string) => within(lines).getByText(label).closest("div");
    expect(figure(F.net)).toHaveTextContent("15.600.000 ₫");
    expect(figure(F.tax)).toHaveTextContent("1.248.000 ₫");
    expect(figure(F.tax)).toHaveTextContent("Thuế suất 8%");
    expect(figure(F.total)).toHaveTextContent("16.848.000 ₫");
    expect(within(lines).getByText(/^Bằng chữ: Mười sáu triệu/)).toBeInTheDocument();
  });

  it("two rates: one tax amount for each; a fee line names the figure before tax for both", async () => {
    const [goods] = detailJson().lines;
    open(
      detailJson({
        lines: [
          goods,
          { ...goods, id: "line-2", lineNo: 2, kind: "FEE", sku: null, itemName: "Phí khuôn" },
        ],
        totalsByRate: [
          { taxRate: 8, amount: 15_600_000, taxAmount: 1_248_000 },
          { taxRate: 10, amount: 1_000_000, taxAmount: 100_000 },
        ],
      }),
    );
    const lines = await screen.findByRole("region", { name: D.lines });
    expect(within(lines).getByText(F.netWithFees)).toBeInTheDocument();
    expect(within(lines).getByText(/^8%:/)).toHaveTextContent("8%: 1.248.000 ₫ trên 15.600.000 ₫");
    expect(within(lines).getByText(/^10%:/)).toHaveTextContent("10%: 100.000 ₫ trên 1.000.000 ₫");
  });
});

describe("a call that failed is said, never shown as none", () => {
  it("the provider's log: the failure with a way to try again, not “Chưa gọi nhà cung cấp lần nào”", async () => {
    let calls = 0;
    open(detailJson(), {
      "/einvoices/einv-1/provider-calls": () => (calls++ === 0 ? down() : []),
    });
    expect(await screen.findByText(D.providerCallsFailed)).toBeInTheDocument();
    expect(screen.queryByText(D.providerCallsEmpty)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText(D.providerCallsEmpty)).toBeInTheDocument();
  });

  it("the error notices say so; with none the block is not drawn", async () => {
    open(issued(), { "/einvoices/einv-1/error-notices": down });
    expect(await screen.findByText(D.errorNoticesFailed)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: D.corrections })).not.toBeInTheDocument();
  });

  it("the corrections say so, and the two actions that depend on them wait in the menu with the reason", async () => {
    let calls = 0;
    open(issued(), {
      "/einvoices/einv-1/corrections": () =>
        calls++ === 0 ? down() : [listItemJson({ id: "einv-9", type: "ADJUSTMENT" })],
    });
    expect(await screen.findByText(D.correctionsFailed)).toBeInTheDocument();
    const menu = await openInvoiceActions();
    const adjust = menu.getByRole("button", { name: /^Lập điều chỉnh/ });
    expect(adjust).toBeDisabled();
    expect(menu.getByRole("button", { name: /^Lập thay thế/ })).toBeDisabled();
    expect(menu.getAllByText(EINVOICE_LABELS.actions.correctionsUnread)).toHaveLength(2);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("link", { name: "HDDT-0001" })).toBeInTheDocument();
    expect(
      (await openInvoiceActions()).getByRole("button", { name: "Lập điều chỉnh" }),
    ).toBeEnabled();
  });

  it("a file refused from the menu says why under the button", async () => {
    open(issued(), {
      "/einvoices/einv-1/files/XML": () => {
        throw new ApiError(409, "EINVOICE_FILES_NOT_READY", "not ready");
      },
    });
    const menu = await openInvoiceActions();
    await userEvent.click(menu.getByRole("button", { name: "Tải XML" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tải PDF" })).toBeEnabled();
  });
});
