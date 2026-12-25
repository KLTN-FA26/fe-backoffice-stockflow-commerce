import { Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CUSTOMER_PERMISSIONS } from "@/constants";
import { BANK_TRANSACTION_PERMISSIONS } from "@/constants/bank-transaction";
import { EINVOICE_PERMISSIONS } from "@/constants/einvoice";
import { REPORTING_PERMISSIONS, SHIPMENT_PERMISSIONS } from "@/constants/permissions";
import { todayIso } from "@/lib/date-range";
import { startOfWeek } from "@/lib/finance-period";
import { ApiError } from "@/lib/api/error";
import {
  PAYMENT_INSTALLMENT_PERMISSIONS,
  PAYMENT_RECEIPT_PERMISSIONS,
  RECEIVABLES_REPORT_PERMISSIONS,
} from "@/constants/payment";

import {
  ContractPaymentsView,
  CustomerDebtView,
  FinanceHomeBlocks,
  FinanceOverviewView,
  InstallmentDrillList,
  VehicleCostDrillList,
} from "..";

import {
  ACCOUNTANT_FINANCE,
  FINANCE_READ,
  INSTALLMENT_ROW,
  OVERVIEW,
  RECEIVABLE_ROW,
  bePageOf,
  mockFinanceApi,
  signIn,
} from "./finance-fixtures";

import type { PermissionCode } from "@/lib/auth";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/admin",
}));
// Biểu đồ chạy ở trình duyệt, không ở jsdom (ResponsiveContainer không có kích thước)
vi.mock("next/dynamic", () => ({
  default: () => {
    const Stub = () => <div data-testid="chart" />;
    return Stub;
  },
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  nav.push.mockReset();
});

function renderScreen(ui: React.ReactElement, searchParams = "") {
  signIn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NuqsTestingAdapter searchParams={searchParams} hasMemory>
        <Suspense fallback={<div>loading</div>}>{ui}</Suspense>
      </NuqsTestingAdapter>
    </QueryClientProvider>,
  );
}

const hrefOf = (name: RegExp) => screen.getByRole("link", { name }).getAttribute("href") ?? "";
const query = (href: string) => Object.fromEntries(new URL(href, "http://x").searchParams);
const TODAY = todayIso();
const MONTH_START = `${TODAY.slice(0, 7)}-01`;
/** The accountant also opens the pages the figures lead to. */
const WITH_PAGES: PermissionCode[] = [
  ...ACCOUNTANT_FINANCE,
  PAYMENT_RECEIPT_PERMISSIONS.viewPage,
  EINVOICE_PERMISSIONS.viewPage,
];

const overviewRoutes = {
  "/reports/finance/overview": () => OVERVIEW,
  "/reports/receivables": () => ({
    rows: bePageOf([
      { ...RECEIVABLE_ROW },
      {
        customerId: "c-2",
        customerCode: "KH-007",
        customerName: "Trà Sữa Mây",
        receivable: 21_100_000,
        exposure: 33_100_000,
      },
    ]),
  }),
  "/reports/sales-daily": () => [],
  "/reports/top-products": () => [],
  "/reports/order-status-counts": () => [],
};

describe("Tổng quan tài chính", () => {
  it("năm ô số: rút gọn ở trên, đầy đủ nhỏ bên dưới, mỗi ô mở danh sách các dòng của nó", async () => {
    mockFinanceApi(WITH_PAGES, overviewRoutes);
    renderScreen(<FinanceOverviewView />);
    const open = await screen.findByRole("link", { name: /Phải thu còn lại/ });
    expect(open).toHaveTextContent("242,7 triệu");
    expect(open).toHaveTextContent(/242\.700\.000\s?₫/);
    expect(open).not.toHaveTextContent(/\btr\b/);
    expect(open.getAttribute("href")).toBe("/admin/reports/finance/installments?set=OPEN");
    expect(screen.getByText("Không gồm đợt ký")).toBeInTheDocument();
    expect(hrefOf(/^Công nợ quá hạn/)).toBe(
      "/admin/reports/finance/installments?set=OVERDUE_RECEIVABLE",
    );
    expect(query(hrefOf(/^Đã thu trong kỳ/))).toEqual({
      status: "RECORDED",
      receivedFrom: MONTH_START,
      receivedTo: TODAY,
    });
    expect(query(hrefOf(/Doanh thu theo HĐ điện tử/))).toEqual({
      status: "ISSUED",
      issuedFrom: MONTH_START,
      issuedTo: TODAY,
    });
    expect(hrefOf(/^Chi thuê xe/)).toContain("/admin/reports/finance/vehicle-costs?from=");
    expect(screen.getByRole("link", { name: /Doanh thu theo HĐ điện tử/ })).toHaveTextContent(
      "38,1 triệu",
    );
  });

  it("không có mô tả dưới ô và không so kỳ trước", async () => {
    mockFinanceApi(ACCOUNTANT_FINANCE, overviewRoutes);
    renderScreen(<FinanceOverviewView />);
    await screen.findByRole("link", { name: /Phải thu còn lại/ });
    expect(screen.queryByText(/so kỳ trước/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/so với kỳ trước/i)).not.toBeInTheDocument();
  });

  it("gọi BE với kỳ mặc định Tháng này; chọn Tuần này gọi lại với thứ Hai đầu tuần", async () => {
    const api = mockFinanceApi(ACCOUNTANT_FINANCE, overviewRoutes);
    renderScreen(<FinanceOverviewView />);
    await screen.findByRole("link", { name: /Phải thu còn lại/ });
    expect(api.calls("/reports/finance/overview")[0]).toEqual({ from: MONTH_START, to: TODAY });
    await userEvent.click(screen.getByRole("radio", { name: "Tuần này" }));
    await waitFor(() =>
      expect(api.calls("/reports/finance/overview").at(-1)).toEqual({
        from: startOfWeek(TODAY),
        to: TODAY,
      }),
    );
  });

  it("kỳ lấy từ URL dùng chung mọi khối (cả Doanh số)", async () => {
    const api = mockFinanceApi([...ACCOUNTANT_FINANCE, REPORTING_PERMISSIONS.read], overviewRoutes);
    renderScreen(<FinanceOverviewView />, "?period=custom&from=2026-11-01&to=2026-11-30");
    await screen.findByRole("link", { name: /Phải thu còn lại/ });
    expect(api.calls("/reports/finance/overview")[0]).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
    });
    await waitFor(() =>
      expect(api.calls("/reports/sales-daily")[0]).toEqual({
        from: "2026-11-01",
        to: "2026-11-30",
      }),
    );
  });

  it("kỳ tuỳ chọn quá 366 ngày: báo lỗi, không gọi BE", async () => {
    const api = mockFinanceApi(ACCOUNTANT_FINANCE, overviewRoutes);
    renderScreen(<FinanceOverviewView />, "?period=custom&from=2025-01-01&to=2026-12-05");
    expect(await screen.findByRole("alert")).toHaveTextContent(/tối đa 366 ngày/i);
    expect(api.calls("/reports/finance/overview")).toHaveLength(0);
  });

  it("tuổi nợ đủ 5 nhóm, mỗi dòng bấm sang các đợt của nhóm đó (không gộp 61–90 với trên 90)", async () => {
    mockFinanceApi(ACCOUNTANT_FINANCE, overviewRoutes);
    renderScreen(<FinanceOverviewView />);
    const section = await screen.findByRole("region", { name: "Tuổi nợ theo số tiền" });
    const links = within(section).getAllByRole("link");
    expect(links.map((link) => query(link.getAttribute("href") ?? "").set)).toEqual([
      "NOT_YET_DUE",
      "OVERDUE_1_30",
      "OVERDUE_31_60",
      "OVERDUE_61_90",
      "OVERDUE_OVER_90",
    ]);
    expect(within(section).getByRole("link", { name: /61–90 ngày/ })).toHaveTextContent(
      /10\.000\.000/,
    );
    expect(within(section).getByRole("link", { name: /Trên 90 ngày/ })).toHaveTextContent(
      /5\.000\.000/,
    );
  });

  it("top khách: % hạn mức = dư nợ / hạn mức, để trống khi chưa có hạn mức; bấm khách → công nợ của khách", async () => {
    const api = mockFinanceApi(ACCOUNTANT_FINANCE, overviewRoutes);
    renderScreen(<FinanceOverviewView />);
    const section = await screen.findByRole("region", { name: "Top khách theo dư nợ" });
    expect(api.calls("/reports/receivables")[0]).toMatchObject({
      sort: "exposure,desc",
      size: "5",
    });
    const limited = await within(section).findByRole("link", { name: /Lẩu Thái Phố/ });
    expect(limited).toHaveTextContent("50% hạn mức");
    expect(limited.getAttribute("href")).toBe("/admin/payment/receivables/c-1");
    const unlimited = within(section).getByRole("link", { name: /Trà Sữa Mây/ });
    expect(unlimited).not.toHaveTextContent("hạn mức");
  });

  it("hoá đơn điện tử: mỗi số mở danh sách hoá đơn với bộ lọc trên URL", async () => {
    mockFinanceApi(WITH_PAGES, overviewRoutes);
    renderScreen(<FinanceOverviewView />);
    const section = await screen.findByRole("region", { name: "Hoá đơn điện tử" });
    const stuck = within(section).getByRole("link", { name: /^Đang gửi quá 30 phút\s*1$/ });
    expect(query(stuck.getAttribute("href") ?? "")).toEqual({
      status: "SUBMITTING",
      submittedBefore: "2026-12-05T02:30:00Z",
    });
    expect(
      query(
        within(section)
          .getByRole("link", { name: /^Bị từ chối\s*2$/ })
          .getAttribute("href") ?? "",
      ),
    ).toEqual({ status: "REJECTED" });
    expect(
      query(
        within(section)
          .getByRole("link", { name: /^Phát hành trễ trong kỳ\s*3$/ })
          .getAttribute("href") ?? "",
      ),
    ).toMatchObject({ warning: "ISSUED_LATE" });
    expect(
      query(
        within(section)
          .getByRole("link", { name: /^Lỗi chữ ký\s*1$/ })
          .getAttribute("href") ?? "",
      ),
    ).toEqual({ warning: "SIGNATURE_INVALID" });
  });

  it("who may not open receipts or invoices reads the figures without a link to a refusal", async () => {
    mockFinanceApi(FINANCE_READ, overviewRoutes);
    renderScreen(<FinanceOverviewView />);
    expect(await screen.findByRole("link", { name: /^Phải thu còn lại/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Chi thuê xe/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Đã thu trong kỳ/ })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Doanh thu theo HĐ điện tử/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Đã thu trong kỳ")).toBeInTheDocument();
    const invoices = screen.getByRole("region", { name: "Hoá đơn điện tử" });
    expect(within(invoices).getByText("Bị từ chối")).toBeInTheDocument();
    expect(within(invoices).queryAllByRole("link")).toHaveLength(0);
  });

  it("khối Doanh số chỉ có khi có reporting-reports:READ; thiếu thì không gọi BE", async () => {
    const withoutSales = mockFinanceApi(ACCOUNTANT_FINANCE, overviewRoutes);
    renderScreen(<FinanceOverviewView />);
    await screen.findByRole("link", { name: /Phải thu còn lại/ });
    expect(screen.queryByRole("region", { name: "Doanh số" })).not.toBeInTheDocument();
    expect(withoutSales.calls("/reports/sales-daily")).toHaveLength(0);
    expect(withoutSales.calls("/reports/top-products")).toHaveLength(0);
    cleanup();
    vi.restoreAllMocks();
    const withSales = mockFinanceApi(
      [...ACCOUNTANT_FINANCE, REPORTING_PERMISSIONS.read],
      overviewRoutes,
    );
    renderScreen(<FinanceOverviewView />);
    expect(await screen.findByRole("region", { name: "Doanh số" })).toBeInTheDocument();
    await waitFor(() => expect(withSales.calls("/reports/sales-daily")).toHaveLength(1));
    // Không còn thẻ tổng "so kỳ trước" của Doanh số
    expect(withSales.calls("/reports/summary")).toHaveLength(0);
  });

  it("thiếu reporting-finance:READ: trang bị chặn và KHÔNG gọi /reports/finance/overview", async () => {
    const api = mockFinanceApi(["reporting-finance:VIEW_PAGE"], overviewRoutes);
    renderScreen(<FinanceOverviewView />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(/reporting-finance:READ/)).not.toBeInTheDocument();
    expect(api.calls("/reports/finance/overview")).toHaveLength(0);
  });

  it("lỗi tải: báo + Thử lại, tuyệt đối không hiện 0 ₫ giả", async () => {
    let fail = true;
    mockFinanceApi(ACCOUNTANT_FINANCE, {
      ...overviewRoutes,
      "/reports/finance/overview": () => {
        if (fail) throw new ApiError(500, "INTERNAL", "boom");
        return OVERVIEW;
      },
    });
    renderScreen(<FinanceOverviewView />);
    expect(await screen.findByText(/Không tải được số liệu/)).toBeInTheDocument();
    expect(screen.queryByText(/0\s?₫/)).not.toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("link", { name: /Phải thu còn lại/ })).toBeInTheDocument();
  });
});

describe("'Việc của bạn' của Kế toán: bốn ô tiền + Cần xử lý hôm nay", () => {
  const BANK = {
    id: "b-1",
    amount: 45_000_000,
    currency: "VND",
    content: "TT HD 0412 HUONGVIET",
    gateway: "Vietcombank",
    transactionAt: "2026-12-04T02:12:00Z",
    receivedAt: "2026-12-04T02:12:05Z",
  };
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const homeRoutes = {
    "/reports/finance/overview": () => OVERVIEW,
    "/bank-transactions": () => bePageOf([BANK]),
    "/reports/finance/installments": () => ({
      rows: bePageOf([INSTALLMENT_ROW]),
      totals: { amount: 30_833_000, items: 1, customers: 1 },
    }),
    "/einvoices": () =>
      bePageOf([
        {
          id: "e-1",
          code: "0001289",
          customerId: "c-1",
          buyerName: "Trà Sữa Mây",
          grandTotal: 20_000_000,
          rejectionCode: "MST_SAI",
          issueDueAt: "2026-12-05T16:59:59Z",
          overdue: true,
        },
      ]),
    "/customers/payment-schedules": () =>
      bePageOf(
        [2, 9, 5, 1].map((days) => ({
          customerId: `s-${days}`,
          customerName: `Khách chờ ${days} ngày`,
          schedule: {
            setAt: daysAgo(days),
            installments: [
              { milestone: "ON_SIGNING", percent: 30, dueDays: 3 },
              { milestone: "AFTER_DELIVERY", percent: 70, dueDays: 30 },
            ],
          },
        })),
      ),
    "/credit-requests": () =>
      bePageOf([
        {
          id: "r-1",
          customerId: "c-9",
          customerName: "Bún Bò Cô Ba",
          requestedLimit: 200_000_000,
          requestedTermDays: 45,
          submittedAt: daysAgo(6),
          recommendedAt: daysAgo(4),
        },
      ]),
  };
  const GRANTS: PermissionCode[] = [
    ...FINANCE_READ,
    "payment-bank-transactions:READ",
    "einvoices:READ",
  ];
  const APPROVER: PermissionCode[] = [
    ...GRANTS,
    "customer-payment-schedules:READ",
    "customer-payment-schedules:APPROVE",
    "customer-credit-requests:READ",
    "customer-credit-requests:APPROVE",
  ];

  it("bốn ô: Quá hạn · Đến hạn 7 ngày · Đã nhận chưa khớp đợt · Đã thu trong kỳ, mỗi ô là link", async () => {
    mockFinanceApi(GRANTS, homeRoutes);
    renderScreen(<FinanceHomeBlocks />);
    const section = await screen.findByRole("region", { name: "Tiền cần theo dõi" });
    expect(within(section).getAllByRole("link")).toHaveLength(4);
    expect(within(section).getByRole("link", { name: /^Quá hạn/ })).toHaveTextContent(
      "263,1 triệu",
    );
    expect(
      within(section)
        .getByRole("link", { name: /^Quá hạn/ })
        .getAttribute("href"),
    ).toBe("/admin/reports/finance/installments?set=OVERDUE");
    // Trang Công nợ phải thu ghi 85.700.000: ô này nói luôn phần chênh là các đợt ký (chủ dự án duyệt 25/12)
    expect(
      within(section).getByRole("link", {
        name: /^Quá hạn: 263\.145\.000\s₫, Trong đó đợt ký 177\.445\.000\s₫$/,
      }),
    ).toHaveTextContent(/Trong đó đợt ký 177\.445\.000\s₫/);
    expect(within(section).getByRole("link", { name: /^Đến hạn 7 ngày tới/ })).toHaveTextContent(
      "1,25 tỷ",
    );
    expect(
      within(section)
        .getByRole("link", { name: /^Đến hạn 7 ngày tới/ })
        .getAttribute("href"),
    ).toBe("/admin/reports/finance/installments?set=DUE_SOON");
    expect(
      query(
        within(section)
          .getByRole("link", { name: /chưa khớp đợt/ })
          .getAttribute("href") ?? "",
      ).status,
    ).toBe("RECEIVED,NEEDS_REVIEW");
    expect(
      query(
        within(section)
          .getByRole("link", { name: /^Đã thu trong kỳ/ })
          .getAttribute("href") ?? "",
      ),
    ).toMatchObject({ status: "RECORDED", receivedTo: TODAY });
  });

  it("BE #646 gửi thêm dueNext30 / dueOrOverdue / dso: trang chủ vẫn đúng bốn ô (chủ dự án duyệt 23/12)", async () => {
    const added = {
      ...OVERVIEW,
      dueNext30: { amount: 2_400_000_000, items: 9, customers: 5, days: 30 },
      dueOrOverdue: { amount: 1_513_145_000, items: 14, customers: 6 },
      dso: { days: 42.5, raised: { amount: 900_000_000, count: 12 }, periodDays: 5 },
    };
    mockFinanceApi(GRANTS, { ...homeRoutes, "/reports/finance/overview": () => added });
    renderScreen(<FinanceHomeBlocks />);
    const section = await screen.findByRole("region", { name: "Tiền cần theo dõi" });
    expect(within(section).getAllByRole("link")).toHaveLength(4);
    expect(within(section).queryByText(/Dự kiến 30 ngày|Cần đòi|DSO/)).not.toBeInTheDocument();
  });

  it("Cần xử lý hôm nay: tiền về chưa gán · đợt quá hạn nhất (tối đa 3) · hoá đơn bị từ chối", async () => {
    const api = mockFinanceApi(GRANTS, homeRoutes);
    renderScreen(<FinanceHomeBlocks />);
    const block = await screen.findByRole("region", { name: "Cần xử lý hôm nay" });
    await within(block).findByText("Đã nhận, chưa khớp đợt");
    expect(within(block).getByText("Đợt quá hạn")).toBeInTheDocument();
    expect(within(block).getByText("HĐ điện tử bị từ chối")).toBeInTheDocument();
    expect(api.calls("/reports/finance/installments")[0]).toMatchObject({
      set: "OVERDUE",
      size: "3",
      sort: "daysOverdue,desc",
    });
    expect(api.calls("/bank-transactions")[0]).toMatchObject({ status: "RECEIVED,NEEDS_REVIEW" });
    expect(api.calls("/einvoices")[0]).toMatchObject({ status: "REJECTED" });
    expect(within(block).getByRole("link", { name: /^Đã nhận, chưa khớp đợt/ })).toHaveAttribute(
      "href",
      "/admin/payment/bank-transactions/b-1",
    );
  });

  it("không có việc nào: 'Không có việc cần xử lý'", async () => {
    mockFinanceApi(GRANTS, {
      ...homeRoutes,
      "/bank-transactions": () => bePageOf([]),
      "/reports/finance/installments": () => ({
        rows: bePageOf([]),
        totals: { amount: 0, items: 0, customers: 0 },
      }),
      "/einvoices": () => bePageOf([]),
    });
    renderScreen(<FinanceHomeBlocks />);
    expect(await screen.findByText("Không có việc cần xử lý")).toBeInTheDocument();
  });

  it("mỗi việc một dòng: khách, nội dung, số tiền, thời gian đứng ở cột riêng", async () => {
    mockFinanceApi(GRANTS, homeRoutes);
    renderScreen(<FinanceHomeBlocks />);
    const block = await screen.findByRole("region", { name: "Cần xử lý hôm nay" });
    const table = await within(block).findByRole("table", { name: "Cần xử lý hôm nay" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((head) => head.textContent),
    ).toEqual(["Việc", "Khách hàng", "Nội dung", "Số tiền", "Thời gian"]);
    const row = (kind: string) => within(table).getByText(kind).closest("tr") as HTMLElement;
    // Giao dịch chưa nhận ra khách thì để trống, không đoán
    expect(within(row("Đã nhận, chưa khớp đợt")).getByText("—")).toBeInTheDocument();
    expect(row("Đã nhận, chưa khớp đợt")).toHaveTextContent("“TT HD 0412 HUONGVIET” · Vietcombank");
    expect(row("Đợt quá hạn")).toHaveTextContent("Công ty TNHH Lẩu Thái Phố");
    expect(row("Đợt quá hạn")).toHaveTextContent("SO-20261102-000014 · Đợt 2 · sau giao");
    expect(row("Đợt quá hạn")).toHaveTextContent("30.833.000 ₫");
    expect(within(row("Đợt quá hạn")).getByText("Quá hạn 63 ngày")).toHaveClass("text-danger");
    expect(row("HĐ điện tử bị từ chối")).toHaveTextContent(
      "Số 0001289 · Nhà cung cấp từ chối (MST_SAI)",
    );
    expect(row("HĐ điện tử bị từ chối")).toHaveTextContent("Quá hạn phát hành");
  });

  it("lịch thanh toán chờ duyệt và đề nghị cấp hạn mức: việc chờ lâu nhất trước, còn lại dẫn sang danh sách", async () => {
    const api = mockFinanceApi(APPROVER, homeRoutes);
    renderScreen(<FinanceHomeBlocks />);
    const block = await screen.findByRole("region", { name: "Cần xử lý hôm nay" });
    await within(block).findAllByText("Lịch thanh toán chờ duyệt");
    const kinds = within(block)
      .getAllByRole("link", { name: /^(Đã nhận|Đợt quá|HĐ|Lịch thanh toán|Đề nghị)/ })
      .map((link) => [link.textContent, link.getAttribute("href")]);
    expect(kinds).toEqual([
      ["Đã nhận, chưa khớp đợt", "/admin/payment/bank-transactions/b-1"],
      ["Đợt quá hạn", "/admin/payment/installments/i-1"],
      ["HĐ điện tử bị từ chối", "/admin/invoicing/einvoices/e-1"],
      ["Lịch thanh toán chờ duyệt", "/admin/customers/s-9#payment-schedule"],
      ["Lịch thanh toán chờ duyệt", "/admin/customers/s-5#payment-schedule"],
      ["Lịch thanh toán chờ duyệt", "/admin/customers/s-2#payment-schedule"],
      ["Đề nghị cấp hạn mức", "/admin/payment/credit-requests/r-1"],
    ]);
    expect(within(block).getByText("Khách chờ 9 ngày").closest("tr")).toHaveTextContent(
      "Trả sau giao 70%, hạn 30 ngày",
    );
    expect(within(block).getByText("Chờ 9 ngày")).toBeInTheDocument();
    // Đếm từ lúc Sale cho ý kiến (đề nghị tới tay Kế toán), không phải lúc khách gửi
    expect(within(block).getByText("Bún Bò Cô Ba").closest("tr")).toHaveTextContent(
      "Kỳ hạn 45 ngày200.000.000 ₫Chờ 4 ngày",
    );
    expect(within(block).getByText("Lịch thanh toán chờ duyệt: hiện 3 trên 4")).toBeInTheDocument();
    expect(
      within(block).getByRole("link", { name: "Xem tất cả: Lịch thanh toán chờ duyệt" }),
    ).toHaveAttribute("href", "/admin/payment/payment-schedules?awaitingApproval=true");
    expect(within(block).queryByRole("link", { name: /^Xem tất cả: Đề nghị/ })).toBeNull();
    expect(api.calls("/customers/payment-schedules")).toEqual([
      { awaitingApproval: "true", page: "0", size: "50" },
    ]);
    expect(api.calls("/credit-requests")).toEqual([
      { status: "PENDING_APPROVAL", page: "0", size: "50" },
    ]);
  });

  it("chỉ đọc được mà không duyệt được thì không phải việc của người xem: không hiện, không gọi BE", async () => {
    const api = mockFinanceApi(
      [...GRANTS, "customer-payment-schedules:READ", "customer-credit-requests:READ"],
      homeRoutes,
    );
    renderScreen(<FinanceHomeBlocks />);
    const block = await screen.findByRole("region", { name: "Cần xử lý hôm nay" });
    await within(block).findByText("Đợt quá hạn");
    expect(within(block).queryByText("Lịch thanh toán chờ duyệt")).not.toBeInTheDocument();
    expect(api.calls("/customers/payment-schedules")).toHaveLength(0);
    expect(api.calls("/credit-requests")).toHaveLength(0);
  });

  it("một nguồn lỗi: nêu tên + Thử lại, các việc khác vẫn còn, không kết luận 'Không có việc'", async () => {
    let failing = true;
    mockFinanceApi(GRANTS, {
      ...homeRoutes,
      "/bank-transactions": () => {
        if (failing) throw new ApiError(500, "INTERNAL", "boom");
        return bePageOf([BANK]);
      },
    });
    renderScreen(<FinanceHomeBlocks />);
    const block = await screen.findByRole("region", { name: "Cần xử lý hôm nay" });
    expect(await within(block).findByRole("alert")).toHaveTextContent(
      "Đã nhận, chưa khớp đợt: không tải được.",
    );
    expect(within(block).getByText("Đợt quá hạn")).toBeInTheDocument();
    expect(screen.queryByText("Không có việc cần xử lý")).not.toBeInTheDocument();
    failing = false;
    await userEvent.click(
      within(block).getByRole("button", { name: "Thử lại: Đã nhận, chưa khớp đợt" }),
    );
    expect(
      await within(block).findByRole("link", { name: /^Đã nhận, chưa khớp đợt/ }),
    ).toBeInTheDocument();
    expect(within(block).queryByRole("alert")).not.toBeInTheDocument();
  });

  it("mọi nguồn đều lỗi: không có bảng trống, chỉ còn các câu báo lỗi", async () => {
    const boom = () => {
      throw new ApiError(500, "INTERNAL", "boom");
    };
    mockFinanceApi(FINANCE_READ, { ...homeRoutes, "/reports/finance/installments": boom });
    renderScreen(<FinanceHomeBlocks />);
    const block = await screen.findByRole("region", { name: "Cần xử lý hôm nay" });
    expect(await within(block).findByRole("alert")).toHaveTextContent("Đợt quá hạn");
    expect(within(block).queryByRole("table")).not.toBeInTheDocument();
    expect(within(block).queryByText("Không có việc cần xử lý")).not.toBeInTheDocument();
  });

  it("thiếu reporting-finance:READ: ẩn hết và không gọi BE", async () => {
    const api = mockFinanceApi(["payment-bank-transactions:READ"], homeRoutes);
    renderScreen(<FinanceHomeBlocks />);
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(screen.queryByRole("region", { name: "Tiền cần theo dõi" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Cần xử lý hôm nay" })).not.toBeInTheDocument();
    expect(api.calls("/reports/finance/overview")).toHaveLength(0);
    expect(api.calls("/bank-transactions")).toHaveLength(0);
  });

  it("thiếu quyền giao dịch ngân hàng / hoá đơn: nguồn đó bỏ qua, không gọi BE", async () => {
    const api = mockFinanceApi(FINANCE_READ, homeRoutes);
    renderScreen(<FinanceHomeBlocks />);
    const block = await screen.findByRole("region", { name: "Cần xử lý hôm nay" });
    await within(block).findByText("Đợt quá hạn");
    expect(api.calls("/bank-transactions")).toHaveLength(0);
    expect(api.calls("/einvoices")).toHaveLength(0);
  });
});

describe("Thanh toán theo hợp đồng", () => {
  const ROW = {
    contractId: "k-1",
    contractNumber: "HD-2026-0412",
    orderId: "o-1",
    orderNumber: "SO-20261201-000003",
    customerId: "c-1",
    customerName: "Công ty TNHH Lẩu Thái Phố",
    signedOn: "2026-11-20",
    status: "SIGNED",
    currency: "VND",
    value: 69_000_000,
    paid: 23_000_000,
    owed: 46_000_000,
    overdue: 7_570_800,
    notYetDue: 38_429_200,
    reduced: 0,
  };
  const routes = {
    "/reports/finance/contracts": () => ({
      rows: bePageOf([ROW]),
      totals: {
        contracts: 1,
        value: 69_000_000,
        paid: 23_000_000,
        owed: 46_000_000,
        overdue: 7_570_800,
        notYetDue: 38_429_200,
        reduced: 0,
      },
    }),
  };

  it("bốn ô: giá trị · đã thanh toán · còn nợ (kèm quá hạn đầy đủ) · chưa quá hạn, chỉ là con số; gọi BE theo kỳ", async () => {
    const api = mockFinanceApi(FINANCE_READ, routes);
    renderScreen(<ContractPaymentsView />);
    const tiles = await screen.findByRole("region", { name: "Thanh toán theo hợp đồng" });
    expect(tiles).toHaveTextContent(/Giá trị HĐ đã ký\s*69 triệu/);
    expect(tiles).toHaveTextContent(/Đã thanh toán\s*23 triệu/);
    expect(tiles).toHaveTextContent(/Còn nợ\s*46 triệu/);
    expect(tiles).toHaveTextContent(/Quá hạn 7\.570\.800\s?₫/);
    expect(tiles).toHaveTextContent(/Chưa quá hạn\s*38,4 triệu/);
    expect(within(tiles).queryAllByRole("link")).toHaveLength(0);
    expect(api.calls("/reports/finance/contracts")[0]).toMatchObject({
      from: MONTH_START,
      to: TODAY,
    });
  });

  it("bảng: số đầy đủ, thanh tiến độ; bấm dòng → các đợt còn nợ của hợp đồng", async () => {
    mockFinanceApi(FINANCE_READ, routes);
    renderScreen(<ContractPaymentsView />);
    const row = (await screen.findByText("HD-2026-0412")).closest("tr") as HTMLElement;
    expect(within(row).getByText(/69\.000\.000\s?₫/)).toBeInTheDocument();
    expect(within(row).getByText(/7\.570\.800\s?₫/)).toBeInTheDocument();
    expect(within(row).getByText("33%")).toBeInTheDocument();
    await userEvent.click(within(row).getByText(/46\.000\.000/));
    expect(nav.push).toHaveBeenCalledWith(
      "/admin/reports/finance/installments?set=OPEN&contractId=k-1",
    );
  });

  it("đổi kỳ → về trang 1: kỳ mới có thể không có trang đang xem", async () => {
    const api = mockFinanceApi(FINANCE_READ, routes);
    renderScreen(<ContractPaymentsView />, "?page=3");
    await screen.findByText("HD-2026-0412");
    expect(api.calls("/reports/finance/contracts")[0]).toMatchObject({ page: "2" });
    await userEvent.click(screen.getByRole("radio", { name: "Quý này" }));
    await waitFor(() =>
      expect(api.calls("/reports/finance/contracts").at(-1)).toMatchObject({ page: "0" }),
    );
  });

  it("thiếu reporting-finance:READ: không gọi BE", async () => {
    const api = mockFinanceApi(["reporting-finance:VIEW_PAGE"], routes);
    renderScreen(<ContractPaymentsView />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(/reporting-finance:READ/)).not.toBeInTheDocument();
    expect(api.calls("/reports/finance/contracts")).toHaveLength(0);
  });
});

describe("Danh sách đợt đứng sau một con số", () => {
  const routes = {
    "/reports/finance/installments": () => ({
      rows: bePageOf([
        INSTALLMENT_ROW,
        { ...INSTALLMENT_ROW, id: "i-2", blocksHandover: true, daysOverdue: 0 },
      ]),
      totals: { amount: 61_666_000, items: 2, customers: 1 },
    }),
  };

  /** Who works with installments as well: the accountant. */
  const WITH_INSTALLMENTS: PermissionCode[] = [
    ...FINANCE_READ,
    PAYMENT_INSTALLMENT_PERMISSIONS.viewPage,
  ];

  it("mở không lọc = Phải thu còn lại (Tất cả), không sort ép (mới cập nhật trước); tổng khớp ô", async () => {
    const api = mockFinanceApi(FINANCE_READ, routes);
    renderScreen(<InstallmentDrillList />);
    await screen.findAllByText("SO-20261102-000014");
    expect(api.calls("/reports/finance/installments")[0]).toMatchObject({ set: "OPEN" });
    expect(api.calls("/reports/finance/installments")[0]).not.toHaveProperty("sort");
    expect(screen.getByText(/61\.666\.000\s?₫/)).toBeInTheDocument();
    // The words of the main list of installments, so the same row is not called two things
    expect(screen.getByText("Quá hạn 63 ngày")).toBeInTheDocument();
    expect(screen.getByText("Đang chặn bàn giao")).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader").map((head) => head.textContent)).toEqual([
      "Hợp đồng · đơn",
      "Trạng thái",
      "Khách hàng",
      "Đợt",
      "Hạn trả",
      "Còn phải thu",
      "Thao tác",
    ]);
  });

  it("nhóm Quá hạn có đường sang Đợt thanh toán cùng bộ lọc; nhóm khác và một hợp đồng thì không", async () => {
    mockFinanceApi(WITH_INSTALLMENTS, routes);
    const { unmount } = renderScreen(<InstallmentDrillList />, "?set=OVERDUE&customerId=c-1");
    expect(await screen.findByRole("link", { name: "Mở trong Đợt thanh toán" })).toHaveAttribute(
      "href",
      "/admin/payment/installments?owing=true&overdue=true&customerId=c-1",
    );
    unmount();
    renderScreen(<InstallmentDrillList />, "?set=OVERDUE&contractId=k-1");
    await screen.findAllByText("SO-20261102-000014");
    expect(screen.queryByRole("link", { name: "Mở trong Đợt thanh toán" })).not.toBeInTheDocument();
  });

  it("không được mở Đợt thanh toán: tên đợt chỉ để đọc, bấm dòng không đi đâu", async () => {
    mockFinanceApi(FINANCE_READ, routes);
    renderScreen(<InstallmentDrillList />, "?set=OVERDUE");
    await userEvent.click((await screen.findAllByText("SO-20261102-000014"))[0] as HTMLElement);
    expect(nav.push).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: /Đợt/ })).not.toBeInTheDocument();
  });

  it("?set=OVERDUE_31_60&customerId=…&contractId=… gửi đúng tham số; bấm dòng → chi tiết đợt", async () => {
    const api = mockFinanceApi(WITH_INSTALLMENTS, routes);
    renderScreen(<InstallmentDrillList />, "?set=OVERDUE_31_60&customerId=c-1&contractId=k-1");
    await screen.findAllByText("SO-20261102-000014");
    expect(api.calls("/reports/finance/installments")[0]).toMatchObject({
      set: "OVERDUE_31_60",
      customerId: "c-1",
      contractId: "k-1",
    });
    // Each of the two rows names its contract
    expect(screen.getAllByText("HD-2026-0377")).toHaveLength(2);
    await userEvent.click(screen.getAllByText("SO-20261102-000014")[0] as HTMLElement);
    expect(nav.push).toHaveBeenCalledWith("/admin/payment/installments/i-1");
  });

  it("tên khách mở trang khách; công nợ của khách ở menu của dòng", async () => {
    mockFinanceApi([...FINANCE_READ, CUSTOMER_PERMISSIONS.read], routes);
    renderScreen(<InstallmentDrillList />);
    const link = (await screen.findAllByRole("link", { name: /Lẩu Thái Phố/ }))[0];
    expect(link?.getAttribute("href")).toBe("/admin/customers/c-1");
    const row = link?.closest("tr") as HTMLElement;
    await userEvent.click(within(row).getByRole("button", { name: /^Thao tác/ }));
    expect(await screen.findByRole("link", { name: "Công nợ của khách" })).toHaveAttribute(
      "href",
      "/admin/payment/receivables/c-1",
    );
  });

  it("thiếu quyền: không gọi BE", async () => {
    const api = mockFinanceApi(["reporting-finance:VIEW_PAGE"], routes);
    renderScreen(<InstallmentDrillList />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(/reporting-finance:READ/)).not.toBeInTheDocument();
    expect(api.calls("/reports/finance/installments")).toHaveLength(0);
  });
});

describe("Chi thuê xe", () => {
  const TRIP = {
    loadId: "l-1",
    code: "LD-20261201-0001",
    dispatchedAt: "2026-12-01T03:10:00Z",
    vehiclePlate: "51C-482.17",
    driverName: "Nguyễn Văn Hậu",
    price: 1_850_000,
    result: "DELIVERY_FAILED",
    orders: [{ orderId: "o-1", orderNumber: "SO-1", customerId: "c-1", customerName: "Khách A" }],
  };
  const routes = {
    "/reports/finance/vehicle-costs": () => ({
      rows: bePageOf([
        TRIP,
        // One of our own vehicles: the BE leaves the price out
        { ...TRIP, loadId: "l-2", code: "LD-20261202-0001", price: undefined, orders: [] },
      ]),
      totals: { amount: 1_850_000, trips: 2 },
    }),
  };
  const PERIOD = "?from=2026-12-01&to=2026-12-05";

  it("danh sách chuyến theo kỳ trên URL, giá thuê đầy đủ, bấm dòng → chuyến xe", async () => {
    const api = mockFinanceApi([...FINANCE_READ, SHIPMENT_PERMISSIONS.viewPage], routes);
    renderScreen(<VehicleCostDrillList />, PERIOD);
    const row = (await screen.findByText("LD-20261201-0001")).closest("tr") as HTMLElement;
    expect(api.calls("/reports/finance/vehicle-costs")[0]).toMatchObject({
      from: "2026-12-01",
      to: "2026-12-05",
    });
    expect(within(row).getByText(/1\.850\.000\s?₫/)).toBeInTheDocument();
    expect(within(row).getByText("Giao thất bại")).toBeInTheDocument();
    expect(within(row).getByRole("link", { name: "LD-20261201-0001" })).toHaveAttribute(
      "href",
      "/admin/loads/l-1",
    );
    await userEvent.click(within(row).getByText("51C-482.17"));
    expect(nav.push).toHaveBeenCalledWith("/admin/loads/l-1");
  });

  it("chuyến không có giá thuê: nói rõ, không giả 0 ₫, và cả danh sách vẫn mở được", async () => {
    mockFinanceApi(FINANCE_READ, routes);
    renderScreen(<VehicleCostDrillList />, PERIOD);
    const row = (await screen.findByText("LD-20261202-0001")).closest("tr") as HTMLElement;
    expect(within(row).getByText("Không có giá thuê")).toBeInTheDocument();
    expect(within(row).queryByText(/₫/)).not.toBeInTheDocument();
    expect(screen.getByText(/Tổng không gồm chuyến không có giá thuê/)).toBeInTheDocument();
  });

  it("Kế toán không mở được chuyến xe: mã là chữ thường, bấm dòng không dẫn đi đâu", async () => {
    mockFinanceApi(FINANCE_READ, routes);
    renderScreen(<VehicleCostDrillList />, PERIOD);
    const row = (await screen.findByText("LD-20261201-0001")).closest("tr") as HTMLElement;
    expect(within(row).queryByRole("link", { name: "LD-20261201-0001" })).not.toBeInTheDocument();
    await userEvent.click(within(row).getByText("51C-482.17"));
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("kỳ chọn được ngay trên trang: không có gì trên URL → Tháng này", async () => {
    const api = mockFinanceApi(FINANCE_READ, routes);
    renderScreen(<VehicleCostDrillList />);
    await screen.findByText("LD-20261201-0001");
    expect(screen.getByRole("radio", { name: "Tháng này" })).toBeChecked();
    expect(api.calls("/reports/finance/vehicle-costs")[0]).toMatchObject({
      from: MONTH_START,
      to: TODAY,
    });
  });
});

describe("Công nợ một khách", () => {
  const PAGE_GRANTS: PermissionCode[] = [...ACCOUNTANT_FINANCE, PAYMENT_RECEIPT_PERMISSIONS.read];
  const routes = {
    "/reports/receivables": () => ({ rows: bePageOf([RECEIVABLE_ROW]) }),
    "/reports/finance/installments": (params: unknown) => {
      const set = (params as URLSearchParams).get("set");
      const amount = set === "OPEN" ? 100_000_000 : set === "OVERDUE" ? 30_833_000 : 7_570_800;
      return {
        rows: bePageOf(set === "OPEN" ? [INSTALLMENT_ROW] : []),
        totals: { amount, items: 1, customers: 1 },
      };
    },
    "/payment-receipts": () =>
      bePageOf([
        {
          receiptId: "r-1",
          reference: "FT2633870021",
          receivedOn: "2026-12-04",
          amount: 13_000_000,
          currency: "VND",
          status: "RECORDED",
          bankTransaction: {
            id: "b-2",
            providerTransactionId: "92704537",
            bankReference: "FT2633870021",
            gateway: "MBBank",
          },
        },
        {
          receiptId: "r-2",
          reference: "TM-0042",
          receivedOn: "2026-11-28",
          amount: 10_000_000,
          currency: "VND",
          status: "RECORDED",
        },
      ]),
  };

  it("đầu trang: tên, MST, hạn mức, dư nợ tính hạn mức và % hạn mức", async () => {
    mockFinanceApi(PAGE_GRANTS, routes);
    renderScreen(<CustomerDebtView customerId="c-1" />);
    expect(await screen.findByText("Công ty TNHH Lẩu Thái Phố")).toBeInTheDocument();
    expect(screen.getByText("0318800259")).toBeInTheDocument();
    expect(screen.getByText(/120\.000\.000\s?₫/)).toBeInTheDocument();
    expect(screen.getByText(/60\.000\.000\s?₫/)).toBeInTheDocument();
    expect(screen.getByText(/50% hạn mức/)).toBeInTheDocument();
  });

  it("khách chưa có hạn mức: 'Chưa cấp hạn mức', không % ", async () => {
    mockFinanceApi(PAGE_GRANTS, {
      ...routes,
      "/reports/receivables": () => ({
        rows: bePageOf([{ ...RECEIVABLE_ROW, creditLimit: undefined }]),
      }),
    });
    renderScreen(<CustomerDebtView customerId="c-1" />);
    expect(await screen.findByText("Chưa cấp hạn mức")).toBeInTheDocument();
    expect(screen.queryByText(/% hạn mức/)).not.toBeInTheDocument();
  });

  it("tuổi nợ của khách đủ 5 nhóm tách riêng, mỗi nhóm bấm sang đợt của khách ở nhóm đó", async () => {
    mockFinanceApi(PAGE_GRANTS, routes);
    renderScreen(<CustomerDebtView customerId="c-1" />);
    const section = await screen.findByRole("region", { name: "Tuổi nợ của khách" });
    await within(section).findAllByRole("link");
    const links = within(section).getAllByRole("link");
    expect(links).toHaveLength(5);
    expect(within(section).getByRole("link", { name: /61–90 ngày/ })).toHaveTextContent(
      /3\.000\.000/,
    );
    expect(within(section).getByRole("link", { name: /Trên 90 ngày/ })).toHaveTextContent(
      /2\.000\.000/,
    );
    expect(query(links[0]?.getAttribute("href") ?? "")).toEqual({
      set: "NOT_YET_DUE",
      customerId: "c-1",
    });
  });

  it("thanh dư nợ: quá hạn / đến hạn 7 ngày tới (số đầy đủ, mỗi phần bấm được)", async () => {
    mockFinanceApi(PAGE_GRANTS, routes);
    renderScreen(<CustomerDebtView customerId="c-1" />);
    const bar = await screen.findByRole("figure", { name: "Cơ cấu dư nợ" });
    await waitFor(() => expect(within(bar).getAllByRole("link")).toHaveLength(2));
    expect(within(bar).getByRole("link", { name: /Quá hạn/ })).toHaveTextContent(/30\.833\.000/);
    expect(
      query(
        within(bar)
          .getByRole("link", { name: /Đến hạn 7 ngày tới/ })
          .getAttribute("href") ?? "",
      ),
    ).toEqual({ set: "DUE_SOON", customerId: "c-1" });
  });

  it("đợt chưa thu sắp theo hạn tăng dần (gọi set=OPEN&customerId, sort dueDate,asc)", async () => {
    const api = mockFinanceApi(PAGE_GRANTS, routes);
    renderScreen(<CustomerDebtView customerId="c-1" />);
    await screen.findByText("Đợt 2 · sau giao");
    const open = api.calls("/reports/finance/installments").find((params) => params.set === "OPEN");
    expect(open).toMatchObject({ customerId: "c-1", sort: "dueDate,asc" });
  });

  it("tiền đã thu kèm SePay: ID giao dịch · mã tham chiếu · ngân hàng; phiếu lập tay ghi rõ", async () => {
    mockFinanceApi([...PAGE_GRANTS, BANK_TRANSACTION_PERMISSIONS.viewPage], routes);
    renderScreen(<CustomerDebtView customerId="c-1" />);
    const link = await screen.findByRole("link", { name: /92704537 · FT2633870021/ });
    expect(link.getAttribute("href")).toBe("/admin/payment/bank-transactions/b-2");
    expect(screen.getByText("MBBank")).toBeInTheDocument();
    expect(screen.getByText("Lập tay")).toBeInTheDocument();
  });

  it("a viewer who may not open the pages behind the rows reads them as text", async () => {
    mockFinanceApi(PAGE_GRANTS, routes);
    renderScreen(<CustomerDebtView customerId="c-1" />);
    expect(await screen.findByText(/92704537 · FT2633870021/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /92704537/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "TM-0042" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Đợt 2 · sau giao" })).not.toBeInTheDocument();
  });

  it("mỗi khối theo quyền của nó: thiếu quyền phiếu thu → không gọi /payment-receipts", async () => {
    const api = mockFinanceApi(ACCOUNTANT_FINANCE, routes);
    renderScreen(<CustomerDebtView customerId="c-1" />);
    await screen.findByText("Công ty TNHH Lẩu Thái Phố");
    expect(api.calls("/payment-receipts")).toHaveLength(0);
    expect(screen.queryByText("Tiền đã thu (kèm dữ liệu SePay)")).not.toBeInTheDocument();
  });

  it("khách không còn nợ sau giao: nói rõ, không giả số 0", async () => {
    mockFinanceApi(PAGE_GRANTS, {
      ...routes,
      "/reports/receivables": () => ({ rows: bePageOf([]) }),
    });
    renderScreen(<CustomerDebtView customerId="c-1" />);
    expect(await screen.findByText("Khách không còn nợ sau giao hàng")).toBeInTheDocument();
    // The report has no row to read the limit from: not known is not "not granted"
    expect(screen.queryByText("Chưa cấp hạn mức")).not.toBeInTheDocument();
  });

  it("a customer without debt is named from their own record", async () => {
    mockFinanceApi([...PAGE_GRANTS, CUSTOMER_PERMISSIONS.read], {
      ...routes,
      "/reports/receivables": () => ({ rows: bePageOf([]) }),
      "/customers/c-1": () => ({
        customerId: "c-1",
        fullName: "Trà Sữa Mây",
        email: "may@example.test",
        status: "ACTIVE",
      }),
    });
    renderScreen(<CustomerDebtView customerId="c-1" />);
    expect(await screen.findByRole("heading", { name: "Trà Sữa Mây" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở trang khách" })).toHaveAttribute(
      "href",
      "/admin/customers/c-1",
    );
  });

  it("a failed report says so once and never reads as a missing limit or a settled debt", async () => {
    mockFinanceApi(PAGE_GRANTS, {
      ...routes,
      "/reports/receivables": () => {
        throw new ApiError(500, "INTERNAL_ERROR", "boom");
      },
    });
    renderScreen(<CustomerDebtView customerId="c-1" />);
    const aging = await screen.findByRole("region", { name: "Tuổi nợ của khách" });
    expect(within(aging).getByRole("alert")).toHaveTextContent("Thử lại");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.queryByText("Chưa cấp hạn mức")).not.toBeInTheDocument();
    expect(screen.queryByText("Khách không còn nợ sau giao hàng")).not.toBeInTheDocument();
  });

  it("Sales, who may not open the finance report, reads the groups and goes on to the installments owed", async () => {
    const api = mockFinanceApi(
      [
        RECEIVABLES_REPORT_PERMISSIONS.viewPage,
        RECEIVABLES_REPORT_PERMISSIONS.read,
        PAYMENT_INSTALLMENT_PERMISSIONS.viewPage,
      ],
      {
        ...routes,
        "/reports/receivables": () => ({
          rows: bePageOf([{ ...RECEIVABLE_ROW, signingOverdue: 13_365_000 }]),
        }),
      },
    );
    renderScreen(<CustomerDebtView customerId="c-1" />);
    const aging = await screen.findByRole("region", { name: "Tuổi nợ của khách" });
    expect(within(aging).getByText("61–90 ngày")).toBeInTheDocument();
    const links = within(aging).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/admin/payment/installments?owing=true&customerId=c-1",
      "/admin/payment/installments?milestone=ON_SIGNING&owing=true&overdue=true&customerId=c-1",
    ]);
    expect(links[1]).toHaveTextContent(/13\.365\.000/);
    expect(api.calls("/reports/finance/installments")).toHaveLength(0);
  });

  it("more installments and receipts than the page shows: how many there are and the way to all of them", async () => {
    mockFinanceApi([...PAGE_GRANTS, PAYMENT_RECEIPT_PERMISSIONS.viewPage], {
      ...routes,
      "/reports/finance/installments": () => ({
        rows: { ...bePageOf([INSTALLMENT_ROW]), totalElements: 34 },
        totals: { amount: 100_000_000, items: 34, customers: 1 },
      }),
      "/payment-receipts": () => ({
        ...bePageOf([
          {
            receiptId: "r-1",
            reference: "TM-0042",
            receivedOn: "2026-11-28",
            amount: 10_000_000,
            currency: "VND",
            status: "RECORDED",
          },
        ]),
        totalElements: 12,
      }),
    });
    renderScreen(<CustomerDebtView customerId="c-1" />);
    expect(await screen.findByRole("link", { name: "Xem tất cả 34 đợt" })).toHaveAttribute(
      "href",
      "/admin/reports/finance/installments?set=OPEN&customerId=c-1",
    );
    expect(await screen.findByRole("link", { name: "Xem tất cả 12 phiếu thu" })).toHaveAttribute(
      "href",
      "/admin/payment/receipts?customerId=c-1",
    );
  });

  it("everything is on the page: no link to a list of the same rows", async () => {
    mockFinanceApi([...PAGE_GRANTS, PAYMENT_RECEIPT_PERMISSIONS.viewPage], routes);
    renderScreen(<CustomerDebtView customerId="c-1" />);
    await screen.findByText("Đợt 2 · sau giao");
    expect(screen.queryByRole("link", { name: /Xem tất cả/ })).not.toBeInTheDocument();
  });
});
