/**
 * HOP-DONG-API-1 §E8 — hoá đơn cho Sale (QUYET-DINH B5, F1, F5): danh sách "Khách tôi phụ trách" (mặc định TẮT ở mọi hồ sơ từ WF05), tham số URL đúng tên BE, nhật ký gọi nhà cung cấp chỉ cho người giữ `einvoice-provider-calls:READ`, nháp
 * bị chặn chỉ nói điều Sale phải bổ sung.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QUOTE_PERMISSIONS } from "@/constants";

import {
  ACCOUNTANT_GRANTS,
  MANAGER_GRANTS,
  SALES_GRANTS,
  bePage,
  detailJson,
  listItemJson,
  mockEInvoiceApi,
  renderEInvoiceScreen,
} from "../__fixtures__/screen";
import { EInvoiceDetail } from "../components/EInvoiceDetail";
import { EInvoiceList } from "../components/EInvoiceList";

import type { PermissionCode } from "@/lib/auth";
import type { Mock } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/admin/invoicing/einvoices",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

/** Sale có quyền đặc trưng của hồ sơ "Kinh doanh" (lập báo giá, §E1). */
const SALES_PROFILE: PermissionCode[] = [...SALES_GRANTS, QUOTE_PERMISSIONS.create];

const listCalls = (get: Mock) =>
  get.mock.calls
    .filter(([url]) => url === "/einvoices")
    .map(([, config]) => Object.fromEntries((config as { params: URLSearchParams }).params));

describe("Danh sách hoá đơn — Khách tôi phụ trách (§C-I I-1, §E8)", () => {
  it("hồ sơ Kinh doanh: mặc định KHÔNG lọc (WF05: mở ở 'Tất cả'), ô không được tích; tích thì gửi responsibleToMe=true", async () => {
    const api = mockEInvoiceApi(SALES_PROFILE, {
      get: { "/einvoices": () => bePage([listItemJson()]) },
    });
    renderEInvoiceScreen(<EInvoiceList />);
    expect(await screen.findByText("HDDT-0001")).toBeInTheDocument();
    const calls = listCalls(api.get);
    expect(calls.length).toBeGreaterThan(0);
    // Không có lần gọi nào gửi cờ, kể cả lúc quyền còn đang tải
    for (const call of calls) expect(call.responsibleToMe).toBeUndefined();
    const box = screen.getByRole("checkbox", { name: "Khách tôi phụ trách" });
    expect(box).not.toBeChecked();
    await userEvent.click(box);
    await waitFor(() => expect(listCalls(api.get).at(-1)?.responsibleToMe).toBe("true"));
  });

  it("URL responsibleToMe=true (link 'Việc của bạn') bật ô; bỏ tích thì gọi lại không còn tham số", async () => {
    const api = mockEInvoiceApi(SALES_PROFILE, {
      get: { "/einvoices": () => bePage([listItemJson()]) },
    });
    renderEInvoiceScreen(<EInvoiceList />, "?responsibleToMe=true");
    expect(await screen.findByText("HDDT-0001")).toBeInTheDocument();
    for (const call of listCalls(api.get)) expect(call.responsibleToMe).toBe("true");
    const box = screen.getByRole("checkbox", { name: "Khách tôi phụ trách" });
    expect(box).toBeChecked();
    await userEvent.click(box);
    await waitFor(() => expect(listCalls(api.get).at(-1)?.responsibleToMe).toBeUndefined());
  });

  it("Kế toán (đọc mọi khách): mặc định tắt, không có ô; liên kết từ 'Việc của bạn' gửi nguyên warning + responsibleToMe", async () => {
    const api = mockEInvoiceApi(ACCOUNTANT_GRANTS, {
      get: { "/einvoices": () => bePage([listItemJson()]) },
    });
    const { unmount } = renderEInvoiceScreen(<EInvoiceList />);
    expect(await screen.findByText("HDDT-0001")).toBeInTheDocument();
    expect(listCalls(api.get)[0]?.responsibleToMe).toBeUndefined();
    expect(screen.queryByRole("checkbox", { name: "Khách tôi phụ trách" })).toBeNull();
    unmount();
    api.get.mockClear();
    renderEInvoiceScreen(
      <EInvoiceList />,
      "?warning=BUYER_PROFILE_INCOMPLETE&responsibleToMe=true&status=DRAFT",
    );
    expect(await screen.findByText("HDDT-0001")).toBeInTheDocument();
    expect(listCalls(api.get)[0]).toMatchObject({
      warning: "BUYER_PROFILE_INCOMPLETE",
      responsibleToMe: "true",
      status: "DRAFT",
    });
    expect(screen.getByText(/Thiếu thông tin bên mua/)).toBeInTheDocument();
    // Ô hiện lại để tắt được bộ lọc mà liên kết đã bật
    expect(screen.getByRole("checkbox", { name: "Khách tôi phụ trách" })).toBeChecked();
  });

  it("Sales Manager (hồ sơ khác Kinh doanh): mặc định không lọc", async () => {
    const api = mockEInvoiceApi(MANAGER_GRANTS, {
      get: { "/einvoices": () => bePage([listItemJson()]) },
    });
    renderEInvoiceScreen(<EInvoiceList />);
    expect(await screen.findByText("HDDT-0001")).toBeInTheDocument();
    expect(listCalls(api.get)[0]?.responsibleToMe).toBeUndefined();
  });
});

const detailRoutes = (invoice: Record<string, unknown>) => ({
  "/einvoices/einv-1": () => invoice,
  "/einvoices/einv-1/provider-calls": () => [
    {
      provider: "SANDBOX",
      calledAt: "2026-11-10T03:00:00Z",
      durationMs: 120,
      operation: "SUBMIT",
      outcome: "ACCEPTED",
    },
  ],
  "/einvoices/einv-1/error-notices": () => [],
  "/einvoices/einv-1/corrections": () => [],
});

describe("Chi tiết hoá đơn — nhật ký gọi nhà cung cấp chỉ cho einvoice-provider-calls:READ (P-5)", () => {
  it.each([
    ["Sale", SALES_GRANTS],
    ["Sales Manager", MANAGER_GRANTS],
  ])("%s: không có thẻ nhật ký, không gọi /provider-calls", async (_who, grants) => {
    const api = mockEInvoiceApi(grants, { get: detailRoutes(detailJson()) });
    renderEInvoiceScreen(<EInvoiceDetail id="einv-1" />);
    expect(await screen.findByText("Ly giấy 8oz in logo")).toBeInTheDocument();
    expect(screen.queryByText("Nhật ký gọi nhà cung cấp")).toBeNull();
    expect(api.get.mock.calls.some(([url]) => url === "/einvoices/einv-1/provider-calls")).toBe(
      false,
    );
  });

  it("Kế toán: thấy nhật ký", async () => {
    mockEInvoiceApi(ACCOUNTANT_GRANTS, { get: detailRoutes(detailJson()) });
    renderEInvoiceScreen(<EInvoiceDetail id="einv-1" />);
    expect(await screen.findByText("Nhật ký gọi nhà cung cấp")).toBeInTheDocument();
    expect(await screen.findByText("Gửi phát hành")).toBeInTheDocument();
  });
});

describe("Nháp bị chặn — Sale chỉ thấy điều mình phải bổ sung (§E8)", () => {
  const blocked = detailJson({
    warnings: ["BUYER_PROFILE_INCOMPLETE", "BUYER_EMAIL_MISSING", "TAX_RATE_NOT_ON_CONTRACT"],
  });

  it("Sale: hồ sơ pháp lý / e-mail + liên kết tới hồ sơ khách, không có cảnh báo thuế", async () => {
    mockEInvoiceApi(
      [...SALES_GRANTS, "customer-customers:VIEW_PAGE", "customer-legal-profiles:UPDATE"],
      { get: detailRoutes(blocked) },
    );
    renderEInvoiceScreen(<EInvoiceDetail id="einv-1" />);
    expect(await screen.findByText("Cần bổ sung hồ sơ pháp lý của khách")).toBeInTheDocument();
    expect(screen.getByText(/Thiếu tên \/ MST \/ địa chỉ/)).toBeInTheDocument();
    expect(screen.getByText(/Thiếu e-mail bên mua/)).toBeInTheDocument();
    expect(screen.queryByText(/Thuế suất chưa chốt/)).toBeNull();
    const link = screen.getByRole("link", { name: "Mở hồ sơ pháp lý của khách" });
    expect(link.getAttribute("href")).toContain("/admin/customers/cust-9?legalProfile=edit");
    expect(link.getAttribute("href")).toContain(
      `returnTo=${encodeURIComponent("/admin/invoicing/einvoices/einv-1")}`,
    );
  });

  it("Kế toán: mọi cảnh báo như cũ, không có khối 'cần bổ sung'", async () => {
    mockEInvoiceApi(ACCOUNTANT_GRANTS, { get: detailRoutes(blocked) });
    renderEInvoiceScreen(<EInvoiceDetail id="einv-1" />);
    expect(await screen.findByText(/Thuế suất chưa chốt/)).toBeInTheDocument();
    expect(screen.queryByText("Cần bổ sung hồ sơ pháp lý của khách")).toBeNull();
  });
});
