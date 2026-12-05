import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RECEIVABLES_REPORT_PERMISSIONS } from "@/constants/payment";
import { ACCOUNTING_REPORT_PERMISSIONS } from "@/constants/permissions";
import { addDays, todayIso } from "@/lib/date-range";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { AccountingHome, AgeingReport, CustomerLedgerReport, ReceiptsBookReport } from "..";
import { monthToDate, reportQuery, resolvePeriod } from "../selectors";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const files = vi.hoisted(() => ({
  getFile: vi.fn(async () => ({ blob: new Blob(), fileName: "x.xlsx" })),
  saveFile: vi.fn(),
}));
vi.mock("@/lib/api/file-download", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/file-download")>()),
  getFile: files.getFile,
  saveFile: files.saveFile,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  files.getFile.mockClear();
});

const READ: PermissionCode[] = [
  ACCOUNTING_REPORT_PERMISSIONS.viewPage,
  ACCOUNTING_REPORT_PERMISSIONS.read,
];
const ALL: PermissionCode[] = [...READ, ACCOUNTING_REPORT_PERMISSIONS.export];
/** Màn Công nợ phải thu của Sale (`reporting-receivables`) không mở báo cáo kế toán (BE V20270318000400). */
const SALES_RECEIVABLES: PermissionCode[] = [
  RECEIVABLES_REPORT_PERMISSIONS.viewPage,
  RECEIVABLES_REPORT_PERMISSIONS.read,
];
const CUSTOMER_ID = "66666666-0000-4000-8000-0000000000d2";

type GetSpy = { mock: { calls: unknown[][] } };
const paramsOf = (get: GetSpy, path: string) =>
  Object.fromEntries(
    (get.mock.calls.find((call) => call[0] === path)?.[1] as { params: URLSearchParams }).params,
  );
async function exportedQuery() {
  await waitFor(() => expect(files.getFile).toHaveBeenCalledTimes(1));
  const [path] = files.getFile.mock.calls[0] as unknown as [string];
  const [base, query] = path.split("?");
  return { base, query: Object.fromEntries(new URLSearchParams(query)) };
}

describe("kỳ báo cáo", () => {
  it("mặc định từ ngày 1 tháng này đến hôm nay; kỳ sau hôm nay / quá 366 ngày không gửi", () => {
    expect(monthToDate("2026-12-05")).toEqual({ from: "2026-12-01", to: "2026-12-05" });
    expect(resolvePeriod(null, null, "2026-12-05").error).toBeNull();
    expect(resolvePeriod("2026-12-01", "2026-12-06", "2026-12-05").error).toBe("future");
    expect(resolvePeriod("2025-01-01", "2026-12-05", "2026-12-05").error).toBe("tooLong");
    expect(resolvePeriod("2026-12-05", "2026-12-01", "2026-12-05").error).toBe("reversed");
    expect(reportQuery({ a: "1", b: undefined, c: "" }, { page: 2, size: 20 }).toString()).toBe(
      "a=1&page=2&size=20",
    );
  });
});

const homeJson = {
  from: "2026-12-01",
  to: "2026-12-05",
  asOf: "2026-12-05",
  cashFlow: [
    {
      currency: "VND",
      collected: 120_000_000,
      collectedCount: 7,
      expectedNext7Days: 45_000_000,
      expectedNext30Days: 210_000_000,
      beforeDeliveryWaiting: 30_000_000,
      dueCounts: { dueIncludingOverdue: 65, overdueSubset: 38 },
      periodEndTotalOwed: 900_000_000,
      reachedInPeriod: 400_000_000,
      dso: 11.25,
    },
  ],
  overdueBuckets: [
    {
      currency: "VND",
      customers: 4,
      receivable: 500_000_000,
      notYetDue: 100_000_000,
      overdue1To30: 50_000_000,
      overdue31To60: 20_000_000,
      overdue61To90: 10_000_000,
      overdueOver90: 5_000_000,
      overdue: 85_000_000,
    },
  ],
  notes: ["English text for API readers"],
};

describe("K6 — trang chủ dòng tiền của Kế toán", () => {
  it("đã thu, sẽ thu 7 / 30 ngày, chờ trước giao, '65 (38 quá hạn)', nợ cuối kỳ, DSO, tuổi nợ; không hiện ghi chú tiếng Anh", async () => {
    const { get } = mockApi(
      "ACCOUNTANT",
      { get: { "/reports/accounting/home": () => homeJson } },
      { extra: READ },
    );
    renderScreen(<AccountingHome />, "ACCOUNTANT", "?from=2026-12-01&to=2026-12-05");
    const region = await screen.findByRole("region", { name: "Dòng tiền" });
    expect(await within(region).findByText("65 (38 quá hạn)")).toBeInTheDocument();
    for (const label of [
      "Sẽ thu 7 ngày",
      "Sẽ thu 30 ngày",
      "Chờ thu trước giao",
      "Nợ cuối kỳ",
      "DSO",
      "Quá hạn",
      "> 90 ngày",
    ])
      expect(within(region).getByText(label)).toBeInTheDocument();
    expect(within(region).getByText(/^120\.000\.000/)).toBeInTheDocument();
    expect(within(region).getByText("Đã thu trong kỳ · 7 phiếu")).toBeInTheDocument();
    expect(within(region).getByText("11,3 ngày")).toBeInTheDocument();
    expect(within(region).getByText(/^85\.000\.000/)).toBeInTheDocument();
    expect(screen.queryByText(/English/)).not.toBeInTheDocument();
    expect(paramsOf(get, "/reports/accounting/home")).toEqual({
      from: "2026-12-01",
      to: "2026-12-05",
    });
  });

  it("chỉ có quyền công nợ phải thu của Sale (không `reporting-accounting`) → không hiện và không gọi BE", async () => {
    const { get } = mockApi("ACCOUNTANT", { get: {} }, { extra: SALES_RECEIVABLES });
    renderScreen(<AccountingHome />, "ACCOUNTANT");
    await waitFor(() =>
      expect(get.mock.calls.some((call) => call[0] === "/identity/me/permissions")).toBe(true),
    );
    expect(screen.queryByRole("region", { name: "Dòng tiền" })).not.toBeInTheDocument();
    expect(get.mock.calls.some((call) => call[0] === "/reports/accounting/home")).toBe(false);
  });
});

const receiptRow = {
  id: "r-1",
  receivedOn: "2026-12-02",
  reference: "PT-20261202-0001",
  customerId: CUSTOMER_ID,
  customerCode: "KH-0001",
  customerName: "Công ty Ly Giấy Xanh",
  amount: 25_000_000,
  currency: "VND",
  source: "SEPAY",
  sepayId: "92704",
  bankReference: "FT26330123456",
  lines: [
    {
      installmentId: "i-1",
      seq: 2,
      name: "Đợt 2",
      contractNumber: "HD-0001-1",
      orderNumber: "SO-0001",
      amount: 25_000_000,
    },
  ],
  recordedBy: "u-1",
  recordedByName: "Kế toán A",
  status: "RECORDED",
  voidedAt: null,
};

describe("K7 — Sổ thu tiền", () => {
  it("bảng, tổng (chỉ phiếu đã ghi) và Xuất Excel dùng ĐÚNG một bộ lọc", async () => {
    const { get } = mockApi(
      "ACCOUNTANT",
      {
        get: {
          "/reports/accounting/receipts-book": () => ({
            from: "2026-12-01",
            to: "2026-12-05",
            rows: bePage([
              receiptRow,
              {
                ...receiptRow,
                id: "r-2",
                reference: "PT-2",
                status: "VOIDED",
                voidedAt: "2026-12-03T03:00:00Z",
              },
            ]),
            totals: [{ currency: "VND", recordedCount: 1, recordedAmount: 25_000_000 }],
          }),
        },
      },
      { extra: ALL },
    );
    renderScreen(
      <ReceiptsBookReport />,
      "ACCOUNTANT",
      `?from=2026-12-01&to=2026-12-05&customerId=${CUSTOMER_ID}&status=RECORDED`,
    );
    expect(await screen.findByText("PT-20261202-0001")).toBeInTheDocument();
    expect(screen.getByText("1 phiếu đã ghi")).toBeInTheDocument();
    expect(screen.getAllByText("92704").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Kế toán A").length).toBeGreaterThan(0);
    expect(screen.getByText(/^Huỷ /)).toBeInTheDocument();
    const filter = {
      from: "2026-12-01",
      to: "2026-12-05",
      customerId: CUSTOMER_ID,
      status: "RECORDED",
    };
    expect(paramsOf(get, "/reports/accounting/receipts-book")).toEqual({
      ...filter,
      page: "0",
      size: expect.any(String),
    });
    await userEvent.click(screen.getByRole("button", { name: /Xuất Excel/ }));
    const exported = await exportedQuery();
    expect(exported.base).toBe("/reports/accounting/receipts-book/export");
    expect(exported.query).toEqual(filter);
    await waitFor(() => expect(files.saveFile).toHaveBeenCalled());
  });

  it("chỉ READ (không EXPORT) → không có nút Xuất Excel; kỳ sau hôm nay không gọi BE", async () => {
    const { get } = mockApi("ACCOUNTANT", { get: {} }, { extra: READ });
    renderScreen(
      <ReceiptsBookReport />,
      "ACCOUNTANT",
      `?from=${todayIso()}&to=${addDays(todayIso(), 1)}`,
    );
    expect(await screen.findByText("Không quá hôm nay")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Xuất Excel/ })).not.toBeInTheDocument();
    expect(get.mock.calls.some((call) => call[0] === "/reports/accounting/receipts-book")).toBe(
      false,
    );
  });
});

describe("K7 — quyền `reporting-accounting`", () => {
  it.each([
    ["Sổ thu tiền", () => <ReceiptsBookReport />],
    ["Sổ công nợ", () => <CustomerLedgerReport />],
    ["Tuổi nợ", () => <AgeingReport />],
  ])("%s: chỉ có quyền công nợ phải thu của Sale → không mở, không gọi BE", async (_name, view) => {
    const { get } = mockApi("ACCOUNTANT", { get: {} }, { extra: SALES_RECEIVABLES });
    renderScreen(view(), "ACCOUNTANT", `?customerId=${CUSTOMER_ID}`);
    await waitFor(() =>
      expect(get.mock.calls.some((call) => call[0] === "/identity/me/permissions")).toBe(true),
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(get.mock.calls.some((call) => String(call[0]).startsWith("/reports/accounting"))).toBe(
      false,
    );
  });
});

describe("K7 — Sổ công nợ theo khách", () => {
  it("chưa chọn khách → nhắc chọn, không gọi BE", async () => {
    const { get } = mockApi("ACCOUNTANT", { get: {} }, { extra: READ });
    renderScreen(<CustomerLedgerReport />, "ACCOUNTANT");
    expect(await screen.findByText("Chọn khách hàng")).toBeInTheDocument();
    // Phạm vi khác biên bản đối chiếu PDF: ghi chú ngắn ngay đầu trang
    expect(screen.getByText("Không gồm trả trước")).toBeInTheDocument();
    expect(get.mock.calls.some((call) => call[0] === "/reports/accounting/customer-ledger")).toBe(
      false,
    );
  });

  it("đầu kỳ / phát sinh / cuối kỳ, dư nợ chạy; chứng từ không tính nợ để trống nợ / có; Excel cùng bộ lọc", async () => {
    const event = (over: Record<string, unknown>) => ({
      date: "2026-12-02",
      key: "k",
      installmentId: "i-1",
      currency: "VND",
      kind: "CHARGE",
      reference: "HD-0001-1",
      contractNumber: "HD-0001-1",
      orderNumber: "SO-0001",
      seq: 2,
      name: "Sau giao",
      amount: 40_000_000,
      affectsOwed: true,
      note: null,
      ...over,
    });
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          "/reports/accounting/customer-ledger": () => ({
            customerId: CUSTOMER_ID,
            customerCode: "KH-0001",
            customerName: "Công ty Ly Giấy Xanh",
            from: "2026-12-01",
            to: "2026-12-05",
            rows: bePage([
              {
                evidence: event({ key: "c" }),
                debit: 40_000_000,
                credit: 0,
                runningBalance: 50_000_000,
              },
              {
                evidence: event({ key: "r", kind: "RECEIPT", reference: "PT-1" }),
                debit: 0,
                credit: 15_000_000,
                runningBalance: 35_000_000,
              },
              {
                evidence: event({
                  key: "s",
                  kind: "REFUND",
                  reference: "HT-1",
                  affectsOwed: false,
                }),
                debit: 0,
                credit: 0,
                runningBalance: 35_000_000,
              },
            ]),
            balances: [
              {
                currency: "VND",
                opening: 10_000_000,
                debits: 40_000_000,
                credits: 15_000_000,
                closing: 35_000_000,
              },
            ],
            undatedEvidence: [
              event({ key: "u", date: null, kind: "RECEIPT_VOIDED", reference: "PT-0" }),
            ],
            notes: ["English"],
          }),
        },
      },
      { extra: ALL },
    );
    renderScreen(
      <CustomerLedgerReport />,
      "ACCOUNTANT",
      `?customerId=${CUSTOMER_ID}&from=2026-12-01&to=2026-12-05`,
    );
    expect(await screen.findByText("Đầu kỳ")).toBeInTheDocument();
    expect(screen.getByText(/^10\.000\.000/)).toBeInTheDocument();
    expect(screen.getAllByText(/^35\.000\.000/).length).toBeGreaterThan(0);
    const refund = (await screen.findByText("Hoàn tiền")).closest("tr") as HTMLElement;
    expect(within(refund).getByText("Không tính nợ")).toBeInTheDocument();
    expect(within(refund).getAllByText("—").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Chứng từ không có ngày (1)")).toBeInTheDocument();
    expect(screen.queryByText(/English/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Xuất Excel/ }));
    const exported = await exportedQuery();
    expect(exported.base).toBe("/reports/accounting/customer-ledger/export");
    expect(exported.query).toEqual({
      customerId: CUSTOMER_ID,
      from: "2026-12-01",
      to: "2026-12-05",
    });
  });
});

describe("K7 — Tuổi nợ", () => {
  it("năm nhóm tuổi, nợ đợt ký, tổng nợ; dải tổng; Excel cùng bộ lọc khách", async () => {
    const ageing = {
      customerId: CUSTOMER_ID,
      customerCode: "KH-0001",
      customerName: "Công ty Ly Giấy Xanh",
      currency: "VND",
      notYetDue: 1_000_000,
      overdue1To30: 2_000_000,
      overdue31To60: 0,
      overdue61To90: 0,
      overdueOver90: 3_000_000,
      signingUnpaid: 4_000_000,
      signingOverdue: 4_000_000,
      totalOwed: 10_000_000,
    };
    mockApi(
      "ACCOUNTANT",
      {
        get: {
          "/reports/accounting/ageing": () => ({
            asOf: "2026-12-05",
            rows: bePage([ageing]),
            totals: [{ ...ageing, customerId: null, customerCode: null, customerName: null }],
          }),
        },
      },
      { extra: ALL },
    );
    renderScreen(<AgeingReport />, "ACCOUNTANT", `?customerId=${CUSTOMER_ID}`);
    const row = (await screen.findByText("Công ty Ly Giấy Xanh")).closest("tr") as HTMLElement;
    expect(within(row).getAllByText(/^10\.000\.000/)).toHaveLength(1);
    expect(screen.getByText("Tính đến 05/12/2026")).toBeInTheDocument();
    const headers = screen.getAllByRole("columnheader").map((th) => th.textContent ?? "");
    expect(headers).toEqual(
      expect.arrayContaining(["Chưa đến hạn", "1–30 ngày", "> 90 ngày", "Nợ đợt ký", "Tổng nợ"]),
    );
    await userEvent.click(screen.getByRole("button", { name: /Xuất Excel/ }));
    const exported = await exportedQuery();
    expect(exported.base).toBe("/reports/accounting/ageing/export");
    expect(exported.query).toEqual({ customerId: CUSTOMER_ID });
  });
});
